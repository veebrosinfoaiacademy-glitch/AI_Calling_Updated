import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { AiEvaluation as AiEvaluationType } from '../types';

export const AiEvaluation: React.FC = () => {
  const [evaluations, setEvaluations] = useState<AiEvaluationType[]>([]);
  const [form, setForm] = useState({
    prompt_input: '',
    ai_response: '',
    expected_reference: '',
    response_source: 'gemini',
    correctness: 4,
    relevance: 4,
    intent_understanding: 4,
    context_retention: 4,
    consistency: 4,
    goal_completion: 4,
    hallucination_detected: false,
    overall_verdict: 'Pass' as 'Pass' | 'Fail' | 'Needs Review',
    evaluator_notes: '',
  });

  async function loadEvaluations() {
    const data = await apiFetch<AiEvaluationType[]>('/api/testing/evaluations');
    setEvaluations(data);
  }

  useEffect(() => {
    loadEvaluations();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/testing/evaluations', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({
      ...form,
      prompt_input: '',
      ai_response: '',
      expected_reference: '',
      evaluator_notes: '',
      hallucination_detected: false,
    });
    loadEvaluations();
  }

  const metrics: Array<{ key: keyof typeof form; label: string }> = [
    { key: 'correctness', label: 'Correctness' },
    { key: 'relevance', label: 'Relevance' },
    { key: 'intent_understanding', label: 'Intent Understanding' },
    { key: 'context_retention', label: 'Context Retention' },
    { key: 'consistency', label: 'Consistency' },
    { key: 'goal_completion', label: 'Goal Completion' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">AI Response Evaluation</h2>
        <p className="text-xs text-slate-500">
          Manually score Gemini or Demo responses against an expected reference answer.
        </p>
      </div>

      <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-lg text-xs">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          <strong>QA Guideline:</strong> Never treat an AI model's self-evaluation as proof of correctness. Always compare the actual response against a human-defined Expected Reference Answer.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">User Prompt *</label>
            <textarea
              required
              rows={3}
              placeholder="e.g., Actually, I want Neurology."
              value={form.prompt_input}
              onChange={(e) => setForm({ ...form, prompt_input: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Actual AI Response *</label>
            <textarea
              required
              rows={3}
              placeholder="Paste the AI response to evaluate..."
              value={form.ai_response}
              onChange={(e) => setForm({ ...form, ai_response: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Expected Reference Answer *</label>
            <textarea
              required
              rows={3}
              placeholder="What the AI should have answered..."
              value={form.expected_reference}
              onChange={(e) => setForm({ ...form, expected_reference: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {metrics.map((m) => (
            <div key={m.key} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <label className="block text-xs font-medium text-slate-700 mb-1">{m.label} (1–5)</label>
              <select
                value={form[m.key] as number}
                onChange={(e) => setForm({ ...form, [m.key]: Number(e.target.value) })}
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-sm"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-red-700 font-medium">
            <input
              type="checkbox"
              checked={form.hallucination_detected}
              onChange={(e) => setForm({ ...form, hallucination_detected: e.target.checked })}
            />
            Hallucination Detected
          </label>
          <select
            value={form.overall_verdict}
            onChange={(e) => setForm({ ...form, overall_verdict: e.target.value as 'Pass' | 'Fail' | 'Needs Review' })}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          >
            <option value="Pass">Verdict: Pass</option>
            <option value="Fail">Verdict: Fail</option>
            <option value="Needs Review">Verdict: Needs Review</option>
          </select>
          <input
            placeholder="Evaluator notes..."
            value={form.evaluator_notes}
            onChange={(e) => setForm({ ...form, evaluator_notes: e.target.value })}
            className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
            Save Evaluation
          </button>
        </div>
      </form>

      {/* Saved Evaluations */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-3">ID</th>
                <th className="px-3 py-3">Prompt & Reference</th>
                <th className="px-3 py-3">AI Response</th>
                <th className="px-3 py-3">Scores (1–5)</th>
                <th className="px-3 py-3">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluations.map((ev) => (
                <tr key={ev.id} className="align-top">
                  <td className="px-3 py-3 font-mono font-semibold text-blue-700">{ev.id}</td>
                  <td className="px-3 py-3 max-w-xs space-y-1">
                    <div><strong>Prompt:</strong> {ev.prompt_input}</div>
                    <div className="text-slate-600"><strong>Ref:</strong> {ev.expected_reference}</div>
                  </td>
                  <td className="px-3 py-3 max-w-xs">{ev.ai_response}</td>
                  <td className="px-3 py-3 font-mono text-[11px]">
                    C:{ev.correctness} R:{ev.relevance} I:{ev.intent_understanding} Ctx:{ev.context_retention} Con:{ev.consistency} G:{ev.goal_completion}
                    {ev.hallucination_detected === 1 && <div className="text-red-600 font-sans font-semibold mt-0.5">Hallucination Flagged</div>}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${ev.overall_verdict === 'Pass' ? 'bg-emerald-100 text-emerald-800' : ev.overall_verdict === 'Fail' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                      {ev.overall_verdict}
                    </span>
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
