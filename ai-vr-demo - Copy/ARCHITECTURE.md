# System Architecture – Voice AI & IVR Testing Demo

## 1. High-Level Architecture

```
+-------------------------------------------------------------------+
|                  Browser (React + Vite + Tailwind)                |
|                                                                   |
|  [Web Speech API: STT] ---> [Voice AI Assistant UI]               |
|  [Web Speech API: TTS] <--- [Audio & Chat State]                  |
|  [Web Audio API DTMF]  ---> [IVR Keypad Simulation]               |
|  [Testing Dashboard]   ---> [Scenarios, Cases, Defects, Reports]  |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON (Vite proxy /api)
                                  v
+-------------------------------------------------------------------+
|                  Backend (Node.js + Express + TS)                 |
|                                                                   |
|  /api/conversations ---> [AI Service] ---> [Google Gemini API]    |
|                              | (if unavailable/quota/offline)     |
|                              +-----------> [Demo Rule Engine]     |
|  /api/testing       ---> [Scenarios, Cases, Audio, Eval, Defects] |
|  /api/settings      ---> [Status & Demo Reset]                    |
+---------------------------------+---------------------------------+
                                  | better-sqlite3 (WAL mode)
                                  v
+-------------------------------------------------------------------+
|               Local SQLite (hospital_voice_ai.db)                 |
|  conversations, conversation_messages, test_scenarios,            |
|  test_cases, test_executions, test_results, defects,              |
|  audio_test_records, ivr_test_logs                                |
+-------------------------------------------------------------------+
```

## 2. End-to-End Flow: User Speech to AI Response

1. **Speech Capture (Browser STT):**
   The learner clicks the Microphone button. `SpeechRecognition` captures audio and produces interim/final text in the editable input box. If unsupported or denied, the learner uses the manual text fallback.
2. **Request to Backend (`POST /api/conversations/:id/messages`):**
   The frontend sends `{ content, inputType, forceDemo }` to Express.
3. **Persistence of User Turn:**
   Express saves the user message in `conversation_messages` and loads the conversation history + current `BookingState` (`department`, `date`, `time`, `patientName`, `confirmed`, `currentStep`, `failureCount`) from SQLite.
4. **AI Processing (`aiService.ts`):**
   - If `GEMINI_API_KEY` is configured and Demo Mode is off, the backend calls Gemini (`@google/genai`) with a 15-second timeout and structured JSON output schema so both the natural-language reply and updated booking state are returned.
   - If Gemini is unconfigured, times out, or returns a quota/network error, the backend logs the error and runs `runDemoRuleEngine()` — returning `source: 'demo'` and a `geminiError` notice so the UI transparently informs the learner.
5. **State Update & Response:**
   Express saves the assistant message and updated booking state in SQLite and returns the updated conversation to the frontend.
6. **Speech Output (Browser TTS):**
   If unmuted, `window.speechSynthesis` speaks the AI response aloud. If the user interrupts by clicking the mic or sending a new message, `speechSynthesis.cancel()` stops playback immediately.
