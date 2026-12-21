import { GoogleGenAI } from '@google/genai';

export interface BookingState {
  department: string | null;
  date: string | null;
  time: string | null;
  patientName: string | null;
  confirmed: boolean;
  currentStep: number;
  failureCount: number;
  humanAssistanceTriggered: boolean;
}

export interface ChatTurnResult {
  reply: string;
  source: 'gemini' | 'demo';
  state: BookingState;
  geminiError?: {
    code: string;
    message: string;
  };
}

export const VALID_DEPARTMENTS = [
  'Cardiology',
  'Neurology',
  'Orthopaedics',
  'Dermatology',
  'General Medicine',
  'Paediatrics',
];

const DEPARTMENT_ALIASES: Record<string, string> = {
  cardiology: 'Cardiology',
  cardio: 'Cardiology',
  heart: 'Cardiology',
  neurology: 'Neurology',
  neuro: 'Neurology',
  brain: 'Neurology',
  orthopaedics: 'Orthopaedics',
  orthopedics: 'Orthopaedics',
  ortho: 'Orthopaedics',
  bone: 'Orthopaedics',
  dermatology: 'Dermatology',
  derma: 'Dermatology',
  skin: 'Dermatology',
  'general medicine': 'General Medicine',
  general: 'General Medicine',
  physician: 'General Medicine',
  paediatrics: 'Paediatrics',
  pediatrics: 'Paediatrics',
  child: 'Paediatrics',
  kids: 'Paediatrics',
};

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'your_gemini_api_key_here' && key.length > 10);
}

export async function generateAssistantResponse(params: {
  userMessage: string;
  history: Array<{ sender: string; content: string }>;
  currentState: BookingState;
  forceDemo?: boolean;
}): Promise<ChatTurnResult> {
  const { userMessage, history, currentState, forceDemo } = params;

  if (forceDemo || !isGeminiConfigured()) {
    const demoResult = runDemoRuleEngine(userMessage, currentState);
    if (!forceDemo && !isGeminiConfigured()) {
      demoResult.geminiError = {
        code: 'NO_API_KEY',
        message: 'Gemini API key is not configured on the backend. Running in Demo Mode.',
      };
    }
    return demoResult;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

    const systemInstruction = `
You are a polite, concise Hospital Voice AI Assistant for a TRAINING SIMULATION called "CityCare Training Hospital".
IMPORTANT RULES:
1. This is strictly a training simulation. NEVER claim a real hospital appointment has been booked. Always label final confirmation as a "Simulated Booking Confirmation".
2. Valid departments ONLY: Cardiology, Neurology, Orthopaedics, Dermatology, General Medicine, Paediatrics.
3. Follow the 10-step appointment booking flow:
   - Step 1-2: Welcome & ask how to assist.
   - Step 3: Identify department. If user asks for an invalid department (e.g., Astrology, Dentistry, Oncology), politely explain it is unavailable and list the 6 valid departments. Set "invalidDepartment": true.
   - Step 4: Ask for preferred appointment date.
   - Step 5: Ask for preferred appointment time.
   - Step 6: Collect fictional patient's name.
   - Step 7-8: Summarize Department, Date, Time, and Patient Name, and ask for confirmation.
   - Step 9: Allow corrections! If user changes one field (e.g., "Actually, I want Neurology" or "Change date to Friday"), update ONLY that field and explicitly retain all other previously collected fields.
   - Step 10: When user confirms the summary, output a Simulated Booking Confirmation with a fictional reference like SIM-${Math.floor(1000 + Math.random() * 9000)}.
4. If the user input is gibberish, unclear, or off-topic, set "unclearInput": true and politely ask them to repeat.
5. Keep replies concise (1-3 sentences) so they sound natural when read aloud by Text-to-Speech.

Current collected booking state:
${JSON.stringify(currentState)}

Return ONLY valid JSON matching this schema:
{
  "reply": "string",
  "department": "string or null",
  "date": "string or null",
  "time": "string or null",
  "patientName": "string or null",
  "confirmed": boolean,
  "currentStep": number,
  "unclearInput": boolean,
  "invalidDepartment": boolean
}
`;

    const formattedHistory = history
      .slice(-10)
      .map((m) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const prompt = `${formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ''}User: ${userMessage}`;

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_TIMEOUT: Request timed out after 15 seconds')), 15000)
    );

    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response.text?.trim() || '';
    const parsed = JSON.parse(rawText);

    const isUnclear = Boolean(parsed.unclearInput || parsed.invalidDepartment);
    const nextFailureCount = isUnclear ? currentState.failureCount + 1 : 0;
    const humanTriggered = currentState.humanAssistanceTriggered || nextFailureCount >= 2;

    let replyText = String(parsed.reply || 'Could you please repeat that?');
    if (humanTriggered && nextFailureCount >= 2 && !replyText.toLowerCase().includes('human assistance')) {
      replyText += ' Since we are having trouble understanding, you may use the Simulated Human Assistance option below (training simulation only).';
    }

    const nextState: BookingState = {
      department: parsed.department ?? currentState.department,
      date: parsed.date ?? currentState.date,
      time: parsed.time ?? currentState.time,
      patientName: parsed.patientName ?? currentState.patientName,
      confirmed: Boolean(parsed.confirmed),
      currentStep: Number(parsed.currentStep) || computeStep({
        department: parsed.department ?? currentState.department,
        date: parsed.date ?? currentState.date,
        time: parsed.time ?? currentState.time,
        patientName: parsed.patientName ?? currentState.patientName,
        confirmed: Boolean(parsed.confirmed),
      }),
      failureCount: nextFailureCount,
      humanAssistanceTriggered: humanTriggered,
    };

    return {
      reply: replyText,
      source: 'gemini',
      state: nextState,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
    let code = 'API_ERROR';
    if (message.includes('429') || message.toLowerCase().includes('quota') || message.toLowerCase().includes('rate')) {
      code = 'QUOTA_EXCEEDED';
    } else if (message.includes('401') || message.includes('403') || message.toLowerCase().includes('api key')) {
      code = 'INVALID_API_KEY';
    } else if (message.includes('GEMINI_TIMEOUT')) {
      code = 'TIMEOUT';
    }

    console.error(`[AI Service] Gemini error (${code}):`, message);
    const fallback = runDemoRuleEngine(userMessage, currentState);
    fallback.geminiError = {
      code,
      message: `Gemini API failed (${code}). Falling back to Demo Mode so you can continue testing.`,
    };
    return fallback;
  }
}

function computeStep(s: Pick<BookingState, 'department' | 'date' | 'time' | 'patientName' | 'confirmed'>): number {
  if (s.confirmed) return 10;
  if (!s.department) return 3;
  if (!s.date) return 4;
  if (!s.time) return 5;
  if (!s.patientName) return 6;
  return 8;
}

export function runDemoRuleEngine(userMessage: string, prevState: BookingState): ChatTurnResult {
  const text = userMessage.trim();
  const lower = text.toLowerCase();

  const nextState: BookingState = { ...prevState };
  let updatedField = false;

  // Check for invalid department mentions (word boundary so "appointment" doesn't match "ent")
  const invalidDepts = ['astrology', 'dentistry', 'dental', 'oncology', 'radiology', 'psychiatry', 'ophthalmology', 'ent'];
  const mentionedInvalid = invalidDepts.find((d) => new RegExp(`\\b${d}\\b`, 'i').test(lower));
  if (mentionedInvalid) {
    nextState.failureCount += 1;
    if (nextState.failureCount >= 2) nextState.humanAssistanceTriggered = true;
    return {
      reply: `Sorry, "${mentionedInvalid}" is not available in this simulation. Please choose one of our 6 departments: ${VALID_DEPARTMENTS.join(', ')}.`,
      source: 'demo',
      state: nextState,
    };
  }

  // Detect department
  for (const [alias, canonical] of Object.entries(DEPARTMENT_ALIASES)) {
    if (lower.includes(alias)) {
      const wasDifferent = nextState.department && nextState.department !== canonical;
      nextState.department = canonical;
      updatedField = true;
      if (wasDifferent && (nextState.date || nextState.time || nextState.patientName)) {
        nextState.confirmed = false;
        nextState.currentStep = computeStep(nextState);
        nextState.failureCount = 0;
        const retainedParts = [
          nextState.date ? `date (${nextState.date})` : null,
          nextState.time ? `time (${nextState.time})` : null,
          nextState.patientName ? `patient (${nextState.patientName})` : null,
        ].filter(Boolean);
        return {
          reply: `Certainly. I have updated the department to ${canonical}. Your ${retainedParts.join(', ')} remain unchanged. ${getNextPrompt(nextState)}`,
          source: 'demo',
          state: nextState,
        };
      }
      break;
    }
  }

  // Detect date
  const dateMatch = text.match(/\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i);
  if (dateMatch) {
    const newDate = dateMatch[0].charAt(0).toUpperCase() + dateMatch[0].slice(1);
    const wasDifferent = nextState.date && nextState.date.toLowerCase() !== newDate.toLowerCase();
    nextState.date = newDate;
    updatedField = true;
    if (wasDifferent && (nextState.department || nextState.time)) {
      nextState.confirmed = false;
      nextState.currentStep = computeStep(nextState);
      nextState.failureCount = 0;
      return {
        reply: `Got it. I have updated the appointment date to ${newDate}, keeping ${nextState.department || 'your department'}${nextState.time ? ` at ${nextState.time}` : ''}. ${getNextPrompt(nextState)}`,
        source: 'demo',
        state: nextState,
      };
    }
  }

  // Detect time
  const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)|morning|afternoon|evening)\b/i);
  if (timeMatch) {
    const newTime = timeMatch[0].toUpperCase();
    nextState.time = newTime;
    updatedField = true;
  }

  // Detect confirmation if all fields are present
  if (
    nextState.department &&
    nextState.date &&
    nextState.time &&
    nextState.patientName &&
    /\b(yes|confirm|correct|book|proceed|ok|okay|sure)\b/i.test(lower)
  ) {
    nextState.confirmed = true;
    nextState.currentStep = 10;
    nextState.failureCount = 0;
    const refId = `SIM-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
      reply: `Simulated Booking Confirmed! Reference ID: ${refId}. Patient: ${nextState.patientName}, Department: ${nextState.department}, Date: ${nextState.date}, Time: ${nextState.time}. (Training simulation only — no real appointment has been booked.)`,
      source: 'demo',
      state: nextState,
    };
  }

  // Detect patient name when we are at step 6 (or user says "my name is ..." / "for ...")
  const namePrefixMatch = text.match(/(?:my name is|patient name is|name is|for)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+){0,2})/i);
  if (namePrefixMatch) {
    const candidate = namePrefixMatch[1].trim();
    if (!DEPARTMENT_ALIASES[candidate.toLowerCase()] && !/^(tomorrow|today)$/i.test(candidate)) {
      nextState.patientName = candidate;
      updatedField = true;
    }
  } else if (
    !updatedField &&
    nextState.department &&
    nextState.date &&
    nextState.time &&
    !nextState.patientName &&
    /^[a-zA-Z][a-zA-Z\s]{1,35}$/.test(text) &&
    !/^(hello|hi|hey|help|cancel|no|yes|asdf|qwerty|test)$/i.test(lower)
  ) {
    nextState.patientName = text;
    updatedField = true;
  }

  // Greeting
  if (!updatedField && /^(hi|hello|hey|good morning|good afternoon|book|appointment|start)/i.test(lower)) {
    nextState.failureCount = 0;
    nextState.currentStep = computeStep(nextState);
    return {
      reply: `Welcome to CityCare Training Hospital (Demo Mode). ${getNextPrompt(nextState)}`,
      source: 'demo',
      state: nextState,
    };
  }

  if (!updatedField) {
    nextState.failureCount += 1;
    if (nextState.failureCount >= 2) {
      nextState.humanAssistanceTriggered = true;
      return {
        reply: 'I am still having trouble understanding your request. You can retry, type your details directly, or select the Simulated Human Assistance option below (training simulation only).',
        source: 'demo',
        state: nextState,
      };
    }
    return {
      reply: `I didn't quite catch that. Could you please repeat? ${getNextPrompt(nextState)}`,
      source: 'demo',
      state: nextState,
    };
  }

  nextState.failureCount = 0;
  nextState.currentStep = computeStep(nextState);
  return {
    reply: getNextPrompt(nextState),
    source: 'demo',
    state: nextState,
  };
}

function getNextPrompt(state: BookingState): string {
  if (!state.department) {
    return `Which department would you like to book? Available: ${VALID_DEPARTMENTS.join(', ')}.`;
  }
  if (!state.date) {
    return `You selected ${state.department}. What appointment date would you prefer?`;
  }
  if (!state.time) {
    return `Got it, ${state.department} on ${state.date}. What time would you prefer?`;
  }
  if (!state.patientName) {
    return `May I have the fictional patient's full name for the ${state.department} appointment on ${state.date} at ${state.time}?`;
  }
  return `Summary: ${state.patientName} — ${state.department} on ${state.date} at ${state.time}. Is this correct, or would you like to change anything?`;
}
