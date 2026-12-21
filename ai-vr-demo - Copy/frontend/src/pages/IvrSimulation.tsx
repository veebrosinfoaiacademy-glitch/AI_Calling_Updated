import React, { useEffect, useState } from 'react';
import { Phone, RotateCcw, Clock, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { playDtmfTone, speakText, stopSpeaking } from '../utils/speech';
import { IvrLog } from '../types';

type MenuKey = 'MAIN' | 'APPOINTMENTS' | 'BILLING' | 'SUPPORT' | 'HUMAN';

interface MenuNode {
  title: string;
  prompt: string;
  options: Record<string, { label: string; next?: MenuKey; message?: string }>;
}

const IVR_TREE: Record<MenuKey, MenuNode> = {
  MAIN: {
    title: 'Main Menu',
    prompt: 'Welcome to CityCare Training Hospital IVR Simulation. Press 1 for Appointments, Press 2 for Billing, Press 3 for General Support, or Press 0 for Simulated Human Assistance.',
    options: {
      '1': { label: 'Appointments', next: 'APPOINTMENTS' },
      '2': { label: 'Billing', next: 'BILLING' },
      '3': { label: 'General Support', next: 'SUPPORT' },
      '0': { label: 'Human Assistance', next: 'HUMAN' },
    },
  },
  APPOINTMENTS: {
    title: 'Appointments Submenu',
    prompt: 'Appointments Menu. Press 1 to Book a New Appointment, Press 2 to Reschedule, or Press 9 to return to the Main Menu.',
    options: {
      '1': { label: 'Book New Appointment', message: 'Simulated action: Routing to Voice AI Appointment Booking.' },
      '2': { label: 'Reschedule Appointment', message: 'Simulated action: Please state your simulated booking reference ID.' },
      '9': { label: 'Return to Main Menu', next: 'MAIN' },
    },
  },
  BILLING: {
    title: 'Billing Submenu',
    prompt: 'Billing Menu (Training Demo). Press 1 for Balance Inquiry, Press 2 for Insurance Info, or Press 9 to return to the Main Menu.',
    options: {
      '1': { label: 'Balance Inquiry', message: 'Simulated action: Fictional account balance is zero.' },
      '2': { label: 'Insurance Info', message: 'Simulated action: Standard training insurance plans accepted.' },
      '9': { label: 'Return to Main Menu', next: 'MAIN' },
    },
  },
  SUPPORT: {
    title: 'General Support Submenu',
    prompt: 'General Support Menu. Press 1 for Visiting Hours, or Press 9 to return to the Main Menu.',
    options: {
      '1': { label: 'Visiting Hours', message: 'Simulated info: Visiting hours are 9 AM to 7 PM daily.' },
      '9': { label: 'Return to Main Menu', next: 'MAIN' },
    },
  },
  HUMAN: {
    title: 'Simulated Human Assistance',
    prompt: 'You have selected Simulated Human Assistance. Note: This is a browser-based training simulation — no real call or agent is connected. Press 9 to return to the Main Menu.',
    options: {
      '9': { label: 'Return to Main Menu', next: 'MAIN' },
    },
  },
};

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

export const IvrSimulation: React.FC = () => {
  const [currentMenu, setCurrentMenu] = useState<MenuKey>('MAIN');
  const [lastPrompt, setLastPrompt] = useState(IVR_TREE.MAIN.prompt);
  const [sequence, setSequence] = useState<string[]>([]);
  const [logs, setLogs] = useState<IvrLog[]>([]);
  const [speakEnabled, setSpeakEnabled] = useState(true);

  async function loadLogs() {
    const data = await apiFetch<IvrLog[]>('/api/testing/ivr');
    setLogs(data);
  }

  useEffect(() => {
    loadLogs();
    return () => stopSpeaking();
  }, []);

  function announce(text: string) {
    setLastPrompt(text);
    if (speakEnabled) speakText(text);
  }

  async function logIvrEvent(params: {
    test_type: string;
    keypad_sequence: string;
    current_menu: string;
    expected_outcome: string;
    actual_outcome: string;
    status: 'Passed' | 'Failed';
  }) {
    await apiFetch('/api/testing/ivr', { method: 'POST', body: JSON.stringify(params) });
    loadLogs();
  }

  async function handleKeyPress(key: string) {
    playDtmfTone(key);
    const nextSeq = [...sequence, key];
    setSequence(nextSeq);

    const node = IVR_TREE[currentMenu];
    const isRepeated = sequence.length > 0 && sequence[sequence.length - 1] === key && !node.options[key]?.next;
    const option = node.options[key];

    if (!option) {
      const msg = `Invalid selection "${key}" on ${node.title}. Please press a valid key.`;
      announce(msg);
      await logIvrEvent({
        test_type: 'Invalid keypad selection',
        keypad_sequence: nextSeq.join(' → '),
        current_menu: node.title,
        expected_outcome: 'Reject invalid key and stay on current menu',
        actual_outcome: msg,
        status: 'Passed',
      });
      return;
    }

    if (option.next) {
      const targetNode = IVR_TREE[option.next];
      setCurrentMenu(option.next);
      announce(targetNode.prompt);
      await logIvrEvent({
        test_type: option.next === 'MAIN' ? 'Return to main menu' : 'Valid keypad selection',
        keypad_sequence: nextSeq.join(' → '),
        current_menu: targetNode.title,
        expected_outcome: `Navigate to ${targetNode.title}`,
        actual_outcome: `Navigated to ${targetNode.title}`,
        status: 'Passed',
      });
    } else if (option.message) {
      announce(option.message);
      await logIvrEvent({
        test_type: isRepeated ? 'Repeated keypad selection' : 'Valid keypad selection',
        keypad_sequence: nextSeq.join(' → '),
        current_menu: node.title,
        expected_outcome: option.label,
        actual_outcome: option.message,
        status: 'Passed',
      });
    }
  }

  async function simulateNoInputTimeout() {
    const node = IVR_TREE[currentMenu];
    const msg = `No keypad input detected on ${node.title}. Repeating menu: ${node.prompt}`;
    announce(msg);
    await logIvrEvent({
      test_type: 'No keypad input (Timeout)',
      keypad_sequence: sequence.join(' → ') || '(none)',
      current_menu: node.title,
      expected_outcome: 'Prompt user after timeout and repeat menu options',
      actual_outcome: 'Timeout prompt played',
      status: 'Passed',
    });
  }

  function resetIvr() {
    setCurrentMenu('MAIN');
    setSequence([]);
    announce(IVR_TREE.MAIN.prompt);
  }

  const node = IVR_TREE[currentMenu];

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">IVR & DTMF Keypad Simulation</h2>
          <p className="text-xs text-slate-500">
            Browser-based IVR training simulation — not a real telephone IVR.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs flex items-center gap-1.5 text-slate-700">
            <input type="checkbox" checked={speakEnabled} onChange={(e) => setSpeakEnabled(e.target.checked)} />
            TTS Voice Prompts
          </label>
          <button
            onClick={resetIvr}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset to Main Menu
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Keypad */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center space-y-4">
          <div className="w-full text-center">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              <Phone className="w-3.5 h-3.5" /> {node.title}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 w-56">
            {KEYPAD.map((k) => (
              <button
                key={k}
                onClick={() => handleKeyPress(k)}
                className="h-14 rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white font-bold text-lg text-slate-800 border border-slate-300 transition-colors shadow-sm"
              >
                {k}
              </button>
            ))}
          </div>

          <button
            onClick={simulateNoInputTimeout}
            className="w-56 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium hover:bg-amber-100"
          >
            <Clock className="w-3.5 h-3.5" /> Simulate No Input (Timeout)
          </button>
        </div>

        {/* Prompt & Options + Logs */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="text-xs text-slate-500">
              Pressed Sequence: <span className="font-mono font-semibold text-slate-800">{sequence.join(' → ') || 'None'}</span>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-sm">
              {lastPrompt}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {Object.entries(node.options).map(([k, opt]) => (
                <div key={k} className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
                  <strong className="font-mono text-blue-700">Press {k}</strong> — {opt.label}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-3 border-b border-slate-100 font-semibold text-xs text-slate-700 uppercase">
              IVR Test Execution Log
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Test Type</th>
                    <th className="px-3 py-2">Keys</th>
                    <th className="px-3 py-2">Outcome</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-medium">{l.test_type}</td>
                      <td className="px-3 py-2 font-mono">{l.keypad_sequence}</td>
                      <td className="px-3 py-2 text-slate-600">{l.actual_outcome}</td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">{l.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
