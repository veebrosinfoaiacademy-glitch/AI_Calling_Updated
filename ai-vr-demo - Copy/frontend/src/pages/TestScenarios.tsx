import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Play, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { TestScenario, Conversation } from '../types';

export const TestScenarios: React.FC = () => {
  const [scenarios, setScenarios] = useState<TestScenario[]>([]);
  const [selected, setSelected] = useState<TestScenario | null>(null);
  const [editing, setEditing] = useState<Partial<TestScenario> | null>(null);
  const [isNew, setIsNew] = useState(false);

  // Multi-turn runner state
  const [runnerOpen, setRunnerOpen] = useState(false);
  const [runnerLogs, setRunnerLogs] = useState<Array<{ user: string; ai: string; dept: string | null; date: string | null; time: string | null }>>([]);
  const [runnerRunning, setRunnerRunning] = useState(false);
  const [contextPassed, setContextPassed] = useState<boolean | null>(null);

  async function loadScenarios() {
    const data = await apiFetch<TestScenario[]>('/api/testing/scenarios');
    setScenarios(data);
  }

  useEffect(() => {
    loadScenarios();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (isNew) {
      await apiFetch('/api/testing/scenarios', {
        method: 'POST',
        body: JSON.stringify(editing),
      });
    } else {
      await apiFetch(`/api/testing/scenarios/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
    }
    setEditing(null);
    loadScenarios();
  }

  async function handleDelete(id: string) {
    if (!confirm(`Delete scenario ${id} and its linked test cases?`)) return;
    await apiFetch(`/api/testing/scenarios/${id}`, { method: 'DELETE' });
    if (selected?.id === id) setSelected(null);
    loadScenarios();
  }

  async function runMultiTurnContextTest() {
    setRunnerRunning(true);
    setRunnerLogs([]);
    setContextPassed(null);

    try {
      const created = await apiFetch<{ conversation: Conversation }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ title: 'Multi-Turn Context Test Run', mode: 'demo' }),
      });
      const convId = created.conversation.id;

      const turns = [
        'I need a Cardiology appointment',
        'Tomorrow',
        '10 AM',
        'Actually, I want Neurology',
      ];

      const logs: Array<{ user: string; ai: string; dept: string | null; date: string | null; time: string | null }> = [];
      let finalConv: Conversation = created.conversation;

      for (const t of turns) {
        const res = await apiFetch<{
          conversation: Conversation;
          messages: Array<{ sender: string; content: string }>;
        }>(`/api/conversations/${convId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content: t, inputType: 'text', forceDemo: false }),
        });
        finalConv = res.conversation;
        const lastAi = res.messages[res.messages.length - 1]?.content || '';
        logs.push({
          user: t,
          ai: lastAi,
          dept: finalConv.booking_department,
          date: finalConv.booking_date,
          time: finalConv.booking_time,
        });
        setRunnerLogs([...logs]);
      }

      const retained =
        finalConv.booking_department === 'Neurology' &&
        Boolean(finalConv.booking_date?.toLowerCase().includes('tomorrow')) &&
        Boolean(finalConv.booking_time?.toLowerCase().includes('10'));
      setContextPassed(retained);
    } finally {
      setRunnerRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Test Scenario Management</h2>
          <p className="text-xs text-slate-500">
            Manage Voice AI & IVR scenarios, including multi-turn context retention tests.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setRunnerOpen(!runnerOpen)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
          >
            <Play className="w-4 h-4" />
            Multi-Turn Context Runner
          </button>
          <button
            onClick={() => {
              setIsNew(true);
              setEditing({
                requirement_id: 'REQ-009',
                title: '',
                description: '',
                category: 'Functional',
                is_multi_turn: 0,
                expected_flow: '',
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            New Scenario
          </button>
        </div>
      </div>

      {/* Multi-Turn Conversation Context Runner */}
      {runnerOpen && (
        <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-indigo-950 text-sm">
                Automated Multi-Turn Context Retention Test (Cardiology → Tomorrow → 10 AM → Change to Neurology)
              </h3>
              <p className="text-xs text-indigo-700">
                Verifies that changing the department retains Tomorrow and 10 AM in conversation state.
              </p>
            </div>
            <button
              onClick={runMultiTurnContextTest}
              disabled={runnerRunning}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {runnerRunning ? 'Running Turns...' : 'Execute Multi-Turn Test'}
            </button>
          </div>

          {runnerLogs.length > 0 && (
            <div className="space-y-2 bg-white p-3 rounded-lg border border-indigo-100 text-xs">
              {runnerLogs.map((l, i) => (
                <div key={i} className="border-b last:border-0 border-slate-100 pb-2">
                  <div><strong>Turn {i + 1} User:</strong> {l.user}</div>
                  <div className="text-slate-700"><strong>AI:</strong> {l.ai}</div>
                  <div className="text-[11px] font-mono text-indigo-700 mt-0.5">
                    State → Dept: {l.dept || '—'} | Date: {l.date || '—'} | Time: {l.time || '—'}
                  </div>
                </div>
              ))}
              {contextPassed !== null && (
                <div className={`pt-1 font-semibold flex items-center gap-1.5 ${contextPassed ? 'text-emerald-700' : 'text-red-700'}`}>
                  {contextPassed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  {contextPassed
                    ? 'PASS: Department updated to Neurology while Tomorrow and 10 AM were retained!'
                    : 'FAIL: Context was not retained as expected.'}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scenario Form Modal / Inline */}
      {editing && (
        <form onSubmit={handleSave} className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-900 text-sm">
            {isNew ? 'Create Test Scenario' : `Edit Scenario ${editing.id}`}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              placeholder="Requirement ID (e.g. REQ-001)"
              value={editing.requirement_id || ''}
              onChange={(e) => setEditing({ ...editing, requirement_id: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              required
              placeholder="Scenario Title"
              value={editing.title || ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm md:col-span-2"
            />
            <select
              value={editing.category || 'Functional'}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option>Happy Path</option>
              <option>Error Handling</option>
              <option>Speech / STT</option>
              <option>Multi-Turn Context</option>
              <option>AI Evaluation</option>
              <option>Fallback</option>
              <option>IVR / DTMF</option>
              <option>Functional</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(editing.is_multi_turn)}
                onChange={(e) => setEditing({ ...editing, is_multi_turn: e.target.checked ? 1 : 0 })}
              />
              Multi-turn conversation scenario
            </label>
          </div>
          <textarea
            required
            rows={2}
            placeholder="Scenario Description"
            value={editing.description || ''}
            onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <textarea
            rows={2}
            placeholder="Expected Flow"
            value={editing.expected_flow || ''}
            onChange={(e) => setEditing({ ...editing, expected_flow: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium">
              Save Scenario
            </button>
          </div>
        </form>
      )}

      {/* Scenarios Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Scenario ID</th>
                <th className="px-4 py-3">Req ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Cases</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scenarios.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-700">{s.id}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.requirement_id}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.title}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">
                      {s.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{s.test_case_count ?? 0}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => setSelected(s)} className="text-slate-500 hover:text-blue-600" title="View">
                      <Eye className="w-4 h-4 inline" />
                    </button>
                    <button
                      onClick={() => {
                        setIsNew(false);
                        setEditing(s);
                      }}
                      className="text-slate-500 hover:text-amber-600"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button onClick={() => handleDelete(s.id)} className="text-slate-500 hover:text-red-600" title="Delete">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              {selected.id}: {selected.title}
            </h3>
            <button onClick={() => setSelected(null)} className="text-xs text-slate-500 underline">
              Close
            </button>
          </div>
          <p className="text-sm text-slate-700">{selected.description}</p>
          <div className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
            <strong>Expected Flow:</strong> {selected.expected_flow}
          </div>
        </div>
      )}
    </div>
  );
};
