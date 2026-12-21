import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  RotateCcw,
  PlusCircle,
  AlertTriangle,
  Headphones,
  CheckCircle2,
  Bot,
  User,
  Edit3,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import {
  BrowserSpeechRecognition,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../utils/speech';
import { AppSpeechSettings, Conversation, ConversationMessage } from '../types';

interface VoiceAssistantProps {
  activeConversationId: string | null;
  onSelectConversationId: (id: string) => void;
  speechSettings: AppSpeechSettings;
}

const BOOKING_STEPS = [
  '1. Welcome',
  '2. Ask Assistance',
  '3. Department',
  '4. Preferred Date',
  '5. Preferred Time',
  '6. Patient Name',
  '7. Summary',
  '8. Confirm Details',
  '9. Corrections',
  '10. Simulated Booking',
];

const QUICK_PROMPTS = [
  'I need a Cardiology appointment tomorrow',
  '10 AM',
  'Actually, I want Neurology',
  'Aarav Sharma',
  'Yes, confirm',
  'I want an Astrology appointment',
];

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  activeConversationId,
  onSelectConversationId,
  speechSettings,
}) => {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [lastInputType, setLastInputType] = useState<'text' | 'voice'>('text');
  const [isListening, setIsListening] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [autoSendVoice, setAutoSendVoice] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const sttSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    if (activeConversationId) {
      loadConversation(activeConversationId);
    } else {
      startNewConversation();
    }
    return () => {
      stopSpeaking();
      recognitionRef.current?.abort();
    };
  }, [activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function loadConversation(id: string) {
    try {
      const data = await apiFetch<{ conversation: Conversation; messages: ConversationMessage[] }>(
        `/api/conversations/${id}`
      );
      setConversation(data.conversation);
      setMessages(data.messages);
      setApiNotice(null);
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  }

  async function startNewConversation() {
    stopSpeaking();
    setSpeechError(null);
    setApiNotice(null);
    try {
      const data = await apiFetch<{ conversation: Conversation; messages: ConversationMessage[] }>(
        '/api/conversations',
        {
          method: 'POST',
          body: JSON.stringify({
            title: `Hospital Demo ${new Date().toLocaleTimeString()}`,
            mode: speechSettings.forceDemoMode ? 'demo' : 'gemini',
          }),
        }
      );
      setConversation(data.conversation);
      setMessages(data.messages);
      onSelectConversationId(data.conversation.id);

      const welcomeMsg = data.messages[0]?.content;
      if (welcomeMsg && !isMuted && ttsSupported) {
        speakText(welcomeMsg, {
          rate: speechSettings.ttsRate,
          pitch: speechSettings.ttsPitch,
          voiceName: speechSettings.ttsVoiceName,
        });
      }
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : 'Failed to start new conversation.');
    }
  }

  async function sendMessage(textOverride?: string, inputTypeOverride?: 'text' | 'voice') {
    const text = (textOverride ?? inputText).trim();
    if (!text) {
      setSpeechError('Empty input: please speak or type a message before sending.');
      return;
    }
    if (!conversation || isSending) return;

    stopSpeaking();
    setSpeechError(null);
    setIsSending(true);
    const usedType = inputTypeOverride ?? lastInputType;

    try {
      const data = await apiFetch<{
        conversation: Conversation;
        messages: ConversationMessage[];
        assistantSource: 'gemini' | 'demo';
        geminiError: { code: string; message: string } | null;
      }>(`/api/conversations/${conversation.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          content: text,
          inputType: usedType,
          forceDemo: speechSettings.forceDemoMode,
        }),
      });

      setConversation(data.conversation);
      setMessages(data.messages);
      setInputText('');
      setLastInputType('text');

      if (data.geminiError) {
        setApiNotice(data.geminiError.message);
      } else if (data.assistantSource === 'demo') {
        setApiNotice('Demo Mode active: responses are generated by the local rule engine (not Gemini).');
      } else {
        setApiNotice(null);
      }

      const lastMsg = data.messages[data.messages.length - 1];
      if (lastMsg && lastMsg.sender === 'assistant' && !isMuted && ttsSupported) {
        speakText(lastMsg.content, {
          rate: speechSettings.ttsRate,
          pitch: speechSettings.ttsPitch,
          voiceName: speechSettings.ttsVoiceName,
        });
      }
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  }

  function startListening() {
    if (!sttSupported) {
      setSpeechError('Browser Speech Recognition is not supported here. Please use the text input fallback.');
      return;
    }
    stopSpeaking(); // Handle user interruption cleanly
    setSpeechError(null);

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = speechSettings.sttLang || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }
      setInputText(transcript);
      setLastInputType('voice');
      if (isFinal && autoSendVoice && transcript.trim()) {
        setIsListening(false);
        sendMessage(transcript, 'voice');
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'no-speech') {
        setSpeechError('No speech detected. Please speak clearly into your microphone or type manually.');
      } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError('Microphone permission denied. Please allow mic access in browser settings or use text input.');
      } else if (event.error === 'aborted') {
        // User stopped manually
      } else {
        setSpeechError(`Speech recognition error: ${event.error}. You can retry or use text input.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function repeatLastAssistantMessage() {
    const lastAi = [...messages].reverse().find((m) => m.sender === 'assistant');
    if (!lastAi) return;
    if (!ttsSupported) {
      setSpeechError('Text-to-Speech (SpeechSynthesis) is not supported in this browser.');
      return;
    }
    speakText(lastAi.content, {
      rate: speechSettings.ttsRate,
      pitch: speechSettings.ttsPitch,
      voiceName: speechSettings.ttsVoiceName,
    });
  }

  async function triggerSimulatedHumanAssistance() {
    if (!conversation) return;
    try {
      const data = await apiFetch<{ conversation: Conversation; messages: ConversationMessage[] }>(
        `/api/conversations/${conversation.id}/human-assistance`,
        { method: 'POST' }
      );
      setConversation(data.conversation);
      setMessages(data.messages);
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : 'Failed to trigger simulated human assistance.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Hospital Voice AI Assistant</h2>
          <p className="text-xs text-slate-500">
            Training Simulation — CityCare Training Hospital (Fictional Data Only) | Session:{' '}
            <span className="font-mono text-slate-700">{conversation?.id || '...'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              if (nextMuted) stopSpeaking();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border ${
              isMuted
                ? 'bg-slate-100 text-slate-600 border-slate-300'
                : 'bg-blue-50 text-blue-700 border-blue-200'
            }`}
            title={ttsSupported ? 'Toggle Text-to-Speech' : 'TTS unsupported in this browser'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? 'Muted' : 'Voice On'}
          </button>
          <button
            onClick={repeatLastAssistantMessage}
            disabled={!ttsSupported}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            Repeat AI
          </button>
          <button
            onClick={startNewConversation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            <PlusCircle className="w-4 h-4" />
            New Conversation
          </button>
        </div>
      </div>

      {/* Notices */}
      {apiNotice && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-lg text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{apiNotice}</span>
        </div>
      )}

      {speechError && (
        <div className="flex items-start justify-between gap-2 bg-red-50 border border-red-200 text-red-800 px-4 py-2.5 rounded-lg text-sm">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{speechError}</span>
          </div>
          <button onClick={() => setSpeechError(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {!sttSupported && (
        <div className="bg-slate-100 border border-slate-300 text-slate-700 px-4 py-2 rounded-lg text-xs">
          Browser Speech Recognition (`SpeechRecognition`) is not supported in this browser. Use the manual text input fallback below (recommended browsers for voice: Chrome or Edge).
        </div>
      )}

      {/* Main Grid: Chat + Context Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chat Panel */}
        <div className="lg:col-span-2 flex flex-col bg-white rounded-xl border border-slate-200 shadow-sm h-[600px]">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender !== 'user' && (
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white'
                      : msg.sender === 'system'
                      ? 'bg-amber-50 border border-amber-200 text-amber-900'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <div className="mt-1 flex items-center gap-2 text-[10px] opacity-75">
                    <span>{msg.sender === 'user' ? `Input: ${msg.input_type}` : `Source: ${msg.source}`}</span>
                  </div>
                </div>
                {msg.sender === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Simulated Human Assistance Banner */}
          {conversation && (conversation.failure_count >= 2 || conversation.human_assistance_triggered === 1) && (
            <div className="mx-4 mb-2 p-3 bg-orange-50 border border-orange-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-orange-900">
                <strong>Need help?</strong> Repeated unclear inputs detected. You can trigger a{' '}
                <em>Simulated Human Assistance</em> handoff (training demo only — no real agent is contacted).
              </div>
              <button
                onClick={triggerSimulatedHumanAssistance}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-medium hover:bg-orange-700"
              >
                <Headphones className="w-3.5 h-3.5" />
                Simulated Human Assistance
              </button>
            </div>
          )}

          {/* Voice + Text Input Bar */}
          <div className="border-t border-slate-200 p-3 bg-slate-50 rounded-b-xl space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 px-1">
              <span className="flex items-center gap-1">
                <Edit3 className="w-3 h-3" />
                Recognized speech appears below — you can edit or retry before sending.
              </span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendVoice}
                  onChange={(e) => setAutoSendVoice(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Auto-send voice
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startListening}
                disabled={!sttSupported}
                className={`p-3 rounded-xl font-medium transition-colors shrink-0 ${
                  isListening
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40'
                }`}
                title={isListening ? 'Stop Listening' : 'Speak using Microphone'}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  setLastInputType('text');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={
                  isListening
                    ? 'Listening... speak now'
                    : 'Speak with mic or type your message (text fallback)...'
                }
                className="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={isSending}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {isSending ? 'Sending...' : 'Send'}
              </button>
            </div>

            {/* Quick Test Prompts */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="text-[11px] text-slate-500 flex items-center gap-1 mr-1">
                <Sparkles className="w-3 h-3" /> Quick test inputs:
              </span>
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendMessage(qp, 'text')}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel: Live Context & 10-Step Flow */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
            <h3 className="font-semibold text-slate-900 text-sm border-b border-slate-100 pb-2">
              Extracted Booking Context
            </h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Department:</dt>
                <dd className="font-medium text-slate-900">{conversation?.booking_department || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Date:</dt>
                <dd className="font-medium text-slate-900">{conversation?.booking_date || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Time:</dt>
                <dd className="font-medium text-slate-900">{conversation?.booking_time || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Patient (Fictional):</dt>
                <dd className="font-medium text-slate-900">{conversation?.patient_name || '—'}</dd>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                <dt className="text-slate-500">Simulated Status:</dt>
                <dd>
                  {conversation?.booking_confirmed ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed (Demo)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      In Progress (Step {conversation?.current_step || 1}/10)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-2">
            <h3 className="font-semibold text-slate-900 text-sm border-b border-slate-100 pb-2">
              10-Step Booking Flow
            </h3>
            <ul className="space-y-1 text-xs">
              {BOOKING_STEPS.map((label, idx) => {
                const stepNum = idx + 1;
                const current = conversation?.current_step || 1;
                const done = conversation?.booking_confirmed ? true : stepNum < current;
                const active = !conversation?.booking_confirmed && stepNum === current;
                return (
                  <li
                    key={label}
                    className={`px-2.5 py-1.5 rounded-md flex items-center justify-between ${
                      active
                        ? 'bg-blue-50 text-blue-800 font-semibold border border-blue-200'
                        : done
                        ? 'text-emerald-700 bg-emerald-50/50'
                        : 'text-slate-500'
                    }`}
                  >
                    <span>{label}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
