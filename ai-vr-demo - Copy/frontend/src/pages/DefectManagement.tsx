import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { Defect, TestCase } from '../types';

export const DefectManagement: React.FC = () => {
  const [defects, setDefects] = useState<Defect[]>([]);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [editing, setEditing] = useState<Partial<Defect> | null>(null);
  const [isNew, setIsNew] = useState(false);

  async function loadData() {
    const [dData, tcData] = await Promise.all([
      apiFetch<Defect[]>('/api/testing/defects'),
      apiFetch<TestCase[]>('/api/testing/cases'),
    ]);
    setDefects(dData);
    setTestCases(tcData);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (isNew) {
      await apiFetch('/api/testing/defects', { method: 'POST', body: JSON.stringify(editing) });
    } else {
      await apiFetch(`/api/testing/defects/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
    }
    setEditing(null);
    loadData();
  }

  async function handleDelete(id: string) {
    if (!confirm(`Delete defect ${id}?`)) return;
    await apiFetch(`/api/testing/defects/${id}`, { method: 'DELETE' });
    loadData();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Defect Management</h2>
          <p className="text-xs text-slate-500">
            Log and track defects linked to Requirements, Scenarios, and Test Cases.
          </p>
        </div>
        <button
          onClick={() => {
            const firstTc = testCases[0];
            setIsNew(true);
            setEditing({
              test_case_id: firstTc?.id || 'TC-001',
              scenario_id: firstTc?.scenario_id || 'SCN-001',
              requirement_id: firstTc?.requirement_id || 'REQ-001',
              title: '',
              description: '',
              steps_to_reproduce: '',
              expected_result: '',
              actual_result: '',
              severity: 'Medium',
              priority: 'P2',
              status: 'Open',
              retest_result: '',
            });
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
        >
          <Plus className="w-4 h-4" /> Log Defect
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white p-4 rounded-xl border border-red-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">
            {isNew ? 'Log New Defect' : `Update Defect ${editing.id}`}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={editing.test_case_id || ''}
              onChange={(e) => {
                const tc = testCases.find((t) => t.id === e.target.value);
                setEditing({
                  ...editing,
                  test_case_id: e.target.value,
                  scenario_id: tc?.scenario_id || editing.scenario_id,
                  requirement_id: tc?.requirement_id || editing.requirement_id,
                });
              }}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {testCases.map((tc) => (
                <option key={tc.id} value={tc.id}>{tc.id} — {tc.title}</option>
              ))}
            </select>
            <input
              required
              placeholder="Defect Title"
              value={editing.title || ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm md:col-span-3"
            />
            <select
              value={editing.severity || 'Medium'}
              onChange={(e) => setEditing({ ...editing, severity: e.target.value as Defect['severity'] })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option>Critical</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
            <select
              value={editing.priority || 'P2'}
              onChange={(e) => setEditing({ ...editing, priority: e.target.value as Defect['priority'] })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option>P1</option>
              <option>P2</option>
              <option>P3</option>
              <option>P4</option>
            </select>
            <select
              value={editing.status || 'Open'}
              onChange={(e) => setEditing({ ...editing, status: e.target.value as Defect['status'] })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option>Open</option>
              <option>In Progress</option>
              <option>Fixed</option>
              <option>Retest</option>
              <option>Closed</option>
            </select>
            <input
              placeholder="Retest Result"
              value={editing.retest_result || ''}
              onChange={(e) => setEditing({ ...editing, retest_result: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea
              rows={2}
              placeholder="Description & Steps to Reproduce"
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <textarea
              rows={2}
              placeholder="Expected vs Actual Result"
              value={editing.actual_result || ''}
              onChange={(e) => setEditing({ ...editing, actual_result: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-sm font-medium">
              Save Defect
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-3">Defect & Traceability</th>
                <th className="px-3 py-3">Title & Details</th>
                <th className="px-3 py-3">Severity / Priority</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {defects.map((d) => (
                <tr key={d.id} className="align-top">
                  <td className="px-3 py-3 font-mono text-[11px]">
                    <div className="font-bold text-red-700">{d.id}</div>
                    <div className="text-slate-500">{d.requirement_id} → {d.scenario_id} → {d.test_case_id}</div>
                  </td>
                  <td className="px-3 py-3 max-w-md">
                    <div className="font-semibold text-slate-900">{d.title}</div>
                    <div className="text-slate-600 mt-0.5">{d.description}</div>
                    {d.retest_result && <div className="text-emerald-700 mt-0.5">Retest: {d.retest_result}</div>}
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-medium">{d.severity}</span> / <span>{d.priority}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${d.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' : d.status === 'Open' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right space-x-2">
                    <button
                      onClick={() => {
                        setIsNew(false);
                        setEditing(d);
                      }}
                      className="text-slate-500 hover:text-amber-600"
                    >
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button onClick={() => handleDelete(d.id)} className="text-slate-500 hover:text-red-600">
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
