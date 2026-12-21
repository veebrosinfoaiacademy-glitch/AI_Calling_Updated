import React, { useEffect, useState } from 'react';
import { Plus, Play, Trash2, Edit2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { TestCase, TestScenario } from '../types';

export const TestCases: React.FC = () => {
  const [cases, setCases] = useState<TestCase[]>([]);
  const [scenarios, setScenarios] = useState<TestScenario[]>([]);
  const [editing, setEditing] = useState<Partial<TestCase> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [executing, setExecuting] = useState<TestCase | null>(null);
  const [execForm, setExecForm] = useState<{
    status: 'Passed' | 'Failed' | 'Blocked';
    actual_result: string;
    defect_id: string;
    notes: string;
  }>({ status: 'Passed', actual_result: '', defect_id: '', notes: '' });

  async function loadData() {
    const [tcData, scnData] = await Promise.all([
      apiFetch<TestCase[]>('/api/testing/cases'),
      apiFetch<TestScenario[]>('/api/testing/scenarios'),
    ]);
    setCases(tcData);
    setScenarios(scnData);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (isNew) {
      await apiFetch('/api/testing/cases', { method: 'POST', body: JSON.stringify(editing) });
    } else {
      await apiFetch(`/api/testing/cases/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
    }
    setEditing(null);
    loadData();
  }

  async function handleExecute(e: React.FormEvent) {
    e.preventDefault();
    if (!executing) return;
    await apiFetch(`/api/testing/cases/${executing.id}/execute`, {
      method: 'POST',
      body: JSON.stringify(execForm),
    });
    setExecuting(null);
    loadData();
  }

  async function handleDelete(id: string) {
    if (!confirm(`Delete test case ${id}?`)) return;
    await apiFetch(`/api/testing/cases/${id}`, { method: 'DELETE' });
    loadData();
  }

  const statusBadge = (status: TestCase['status']) => {
    const styles: Record<string, string> = {
      Passed: 'bg-emerald-100 text-emerald-800',
      Failed: 'bg-red-100 text-red-800',
      Blocked: 'bg-amber-100 text-amber-800',
      'Not Executed': 'bg-slate-100 text-slate-700',
    };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || ''}`}>{status}</span>;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Test Case Management</h2>
          <p className="text-xs text-slate-500">
            Traceability: Requirement ID → Test Scenario ID → Test Case ID → Defect ID
          </p>
        </div>
        <button
          onClick={() => {
            setIsNew(true);
            setEditing({
              scenario_id: scenarios[0]?.id || 'SCN-001',
              requirement_id: scenarios[0]?.requirement_id || 'REQ-001',
              title: '',
              objective: '',
              preconditions: '',
              test_steps: '',
              test_input: '',
              expected_result: '',
              status: 'Not Executed',
            });
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          New Test Case
        </button>
      </div>

      {/* Create/Edit Form */}
      {editing && (
        <form onSubmit={handleSave} className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">
            {isNew ? 'Create Test Case' : `Edit ${editing.id}`}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={editing.scenario_id || ''}
              onChange={(e) => {
                const scn = scenarios.find((s) => s.id === e.target.value);
                setEditing({
                  ...editing,
                  scenario_id: e.target.value,
                  requirement_id: scn?.requirement_id || editing.requirement_id,
                });
              }}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} — {s.title}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Requirement ID"
              value={editing.requirement_id || ''}
              onChange={(e) => setEditing({ ...editing, requirement_id: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              required
              placeholder="Test Case Title"
              value={editing.title || ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              placeholder="Objective"
              value={editing.objective || ''}
              onChange={(e) => setEditing({ ...editing, objective: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              placeholder="Preconditions"
              value={editing.preconditions || ''}
              onChange={(e) => setEditing({ ...editing, preconditions: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <textarea
              rows={2}
              placeholder="Test Steps"
              value={editing.test_steps || ''}
              onChange={(e) => setEditing({ ...editing, test_steps: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <textarea
              rows={2}
              placeholder="Test Input & Expected Result"
              value={editing.expected_result || ''}
              onChange={(e) => setEditing({ ...editing, expected_result: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium">
              Save Test Case
            </button>
          </div>
        </form>
      )}

      {/* Execute Modal/Panel */}
      {executing && (
        <form onSubmit={handleExecute} className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 space-y-3">
          <h3 className="font-semibold text-sm text-emerald-950">
            Execute {executing.id}: {executing.title}
          </h3>
          <p className="text-xs text-slate-700">
            <strong>Expected:</strong> {executing.expected_result}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={execForm.status}
              onChange={(e) => setExecForm({ ...execForm, status: e.target.value as 'Passed' | 'Failed' | 'Blocked' })}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
            >
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
              <option value="Blocked">Blocked</option>
            </select>
            <input
              placeholder="Defect ID (optional, e.g. DEF-003)"
              value={execForm.defect_id}
              onChange={(e) => setExecForm({ ...execForm, defect_id: e.target.value })}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
            />
            <input
              placeholder="Execution notes"
              value={execForm.notes}
              onChange={(e) => setExecForm({ ...execForm, notes: e.target.value })}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Actual Result observed..."
            value={execForm.actual_result}
            onChange={(e) => setExecForm({ ...execForm, actual_result: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExecuting(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Save Execution Result
            </button>
          </div>
        </form>
      )}

      {/* Test Cases Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-3 py-3">Traceability</th>
                <th className="px-3 py-3">Title & Objective</th>
                <th className="px-3 py-3">Expected vs Actual</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cases.map((tc) => (
                <tr key={tc.id} className="hover:bg-slate-50 align-top">
                  <td className="px-3 py-3 font-mono text-[11px] space-y-0.5">
                    <div className="font-bold text-blue-700">{tc.id}</div>
                    <div className="text-slate-500">{tc.requirement_id} → {tc.scenario_id}</div>
                    {tc.defect_id && <div className="text-red-600 font-semibold">Defect: {tc.defect_id}</div>}
                  </td>
                  <td className="px-3 py-3 max-w-xs">
                    <div className="font-medium text-slate-900">{tc.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{tc.objective}</div>
                  </td>
                  <td className="px-3 py-3 text-xs max-w-sm space-y-1">
                    <div><strong className="text-slate-600">Exp:</strong> {tc.expected_result}</div>
                    {tc.actual_result && <div><strong className="text-slate-600">Act:</strong> {tc.actual_result}</div>}
                  </td>
                  <td className="px-3 py-3">
                    {statusBadge(tc.status)}
                    {tc.execution_date && <div className="text-[10px] text-slate-400 mt-1">{tc.execution_date}</div>}
                  </td>
                  <td className="px-3 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => {
                        setExecuting(tc);
                        setExecForm({
                          status: tc.status === 'Not Executed' ? 'Passed' : (tc.status as 'Passed' | 'Failed' | 'Blocked'),
                          actual_result: tc.actual_result || '',
                          defect_id: tc.defect_id || '',
                          notes: '',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100"
                    >
                      <Play className="w-3 h-3" /> Run
                    </button>
                    <button
                      onClick={() => {
                        setIsNew(false);
                        setEditing(tc);
                      }}
                      className="text-slate-500 hover:text-amber-600"
                    >
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button onClick={() => handleDelete(tc.id)} className="text-slate-500 hover:text-red-600">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
