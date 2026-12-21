import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw, Volume2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { isSpeechSynthesisSupported, speakText } from '../utils/speech';
import { AppSpeechSettings } from '../types';

interface SettingsProps {
  speechSettings: AppSpeechSettings;
  onUpdateSettings: (next: AppSpeechSettings) => void;
}

export const Settings: React.FC<SettingsProps> = ({ speechSettings, onUpdateSettings }) => {
  const [backendStatus, setBackendStatus] = useState<{
    geminiConfigured: boolean;
    model: string;
    simulationOnly: boolean;
  } | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ geminiConfigured: boolean; model: string; simulationOnly: boolean }>('/api/settings/status')
      .then(setBackendStatus)
      .catch(() => {});

    if (isSpeechSynthesisSupported()) {
      const load = () => setVoices(window.speechSynthesis.getVoices());
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  }, []);

  async function handleResetDemo() {
    if (!confirm('Reset SQLite database to the initial sample training records?')) return;
    const res = await apiFetch<{ message: string }>('/api/settings/reset-demo', { method: 'POST' });
    setResetMsg(res.message);
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Application Settings</h2>
        <p className="text-xs text-slate-500">
          Configure local speech preferences, Demo/Offline Mode, and inspect backend Gemini status.
        </p>
      </div>

      {/* Gemini API Backend Status */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-sm text-slate-900">Backend AI Configuration</h3>
        {backendStatus ? (
          <div className="flex items-start gap-2.5 text-sm">
            {backendStatus.geminiConfigured ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            )}
            <div>
              <div className="font-medium text-slate-900">
                {backendStatus.geminiConfigured
                  ? `Gemini API Key Configured (Model: ${backendStatus.model})`
                  : 'Gemini API Key Not Configured — Running in Demo Mode'}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                API keys are stored only in `backend/.env` and never exposed to the browser.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Checking backend status...</p>
        )}

        <label className="flex items-center gap-2 pt-2 border-t border-slate-100 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={speechSettings.forceDemoMode}
            onChange={(e) => onUpdateSettings({ ...speechSettings, forceDemoMode: e.target.checked })}
          />
          Force Demo / Offline Mode (use local rule engine instead of Gemini API)
        </label>
      </div>

      {/* Speech Settings */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-sm text-slate-900">Speech Recognition (STT) & Synthesis (TTS)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">STT Language</label>
            <select
              value={speechSettings.sttLang}
              onChange={(e) => onUpdateSettings({ ...speechSettings, sttLang: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="en-US">English (US)</option>
              <option value="en-IN">English (India)</option>
              <option value="en-GB">English (UK)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">TTS Voice</label>
            <select
              value={speechSettings.ttsVoiceName}
              onChange={(e) => onUpdateSettings({ ...speechSettings, ttsVoiceName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">Default Browser Voice</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              TTS Speed: {speechSettings.ttsRate}x
            </label>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={speechSettings.ttsRate}
              onChange={(e) => onUpdateSettings({ ...speechSettings, ttsRate: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() =>
                speakText('Welcome to CityCare Training Hospital. This is a voice synthesis test.', {
                  rate: speechSettings.ttsRate,
                  pitch: speechSettings.ttsPitch,
                  voiceName: speechSettings.ttsVoiceName,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-sm font-medium hover:bg-blue-100"
            >
              <Volume2 className="w-4 h-4" /> Test TTS Voice
            </button>
          </div>
        </div>
      </div>

      {/* Reset Demo Data */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
        <h3 className="font-semibold text-sm text-slate-900">Trainer Tools: Database Reset</h3>
        <p className="text-xs text-slate-500">
          Restore the SQLite database to the original fictional scenarios, test cases, defects, and sample conversation.
        </p>
        <button
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-900"
        >
          <RefreshCw className="w-4 h-4" /> Reset Sample Training Data
        </button>
        {resetMsg && <p className="text-xs text-emerald-700 font-medium">{resetMsg}</p>}
      </div>
    </div>
  );
};
