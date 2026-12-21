import React, { useState } from 'react';
import {
  LayoutDashboard,
  Mic,
  MessageSquare,
  Layers,
  ClipboardList,
  Volume2,
  Sparkles,
  Phone,
  Bug,
  FileBarChart,
  Settings as SettingsIcon,
  Menu,
  X,
  Stethoscope,
} from 'lucide-react';
import { AppSpeechSettings, NavPage } from './types';
import { DashboardOverview } from './pages/DashboardOverview';
import { VoiceAssistant } from './pages/VoiceAssistant';
import { ConversationsHistory } from './pages/ConversationsHistory';
import { TestScenarios } from './pages/TestScenarios';
import { TestCases } from './pages/TestCases';
import { AudioTesting } from './pages/AudioTesting';
import { AiEvaluation } from './pages/AiEvaluation';
import { IvrSimulation } from './pages/IvrSimulation';
import { DefectManagement } from './pages/DefectManagement';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'Voice AI Assistant', icon: Mic },
  { id: 'conversations', label: 'Conversations', icon: MessageSquare },
  { id: 'scenarios', label: 'Test Scenarios', icon: Layers },
  { id: 'cases', label: 'Test Cases', icon: ClipboardList },
  { id: 'audio', label: 'Audio Testing', icon: Volume2 },
  { id: 'evaluation', label: 'AI Evaluation', icon: Sparkles },
  { id: 'ivr', label: 'IVR Simulation', icon: Phone },
  { id: 'defects', label: 'Defect Management', icon: Bug },
  { id: 'reports', label: 'Reports', icon: FileBarChart },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function App() {
  const [page, setPage] = useState<NavPage>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [speechSettings, setSpeechSettings] = useState<AppSpeechSettings>({
    sttLang: 'en-US',
    ttsVoiceName: '',
    ttsRate: 1,
    ttsPitch: 1,
    forceDemoMode: false,
  });

  function handleOpenInAssistant(convId: string | null) {
    setActiveConversationId(convId);
    setPage('assistant');
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm leading-tight">Voice AI & IVR</div>
              <div className="text-[11px] text-slate-400">Hospital Booking Demo</div>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setPage(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400">
          Training Simulation Only • Local SQLite
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setMobileOpen(true)} className="text-slate-700">
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-semibold text-sm">Voice AI & IVR Testing Demo</span>
          <span className="w-6" />
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
          {page === 'dashboard' && <DashboardOverview />}
          {page === 'assistant' && (
            <VoiceAssistant
              activeConversationId={activeConversationId}
              onSelectConversationId={setActiveConversationId}
              speechSettings={speechSettings}
            />
          )}
          {page === 'conversations' && (
            <ConversationsHistory onOpenInAssistant={handleOpenInAssistant} />
          )}
          {page === 'scenarios' && <TestScenarios />}
          {page === 'cases' && <TestCases />}
          {page === 'audio' && <AudioTesting />}
          {page === 'evaluation' && <AiEvaluation />}
          {page === 'ivr' && <IvrSimulation />}
          {page === 'defects' && <DefectManagement />}
          {page === 'reports' && <Reports />}
          {page === 'settings' && (
            <Settings speechSettings={speechSettings} onUpdateSettings={setSpeechSettings} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
