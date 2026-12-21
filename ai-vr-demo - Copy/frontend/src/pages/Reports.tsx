import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { Defect, TestCase } from '../types';

interface ReportData {
  generatedAt: string;
  summary: {
    total: number;
    executed: number;
    passed: number;
    failed: number;
    blocked: number;
    notExecuted: number;
    passPercentage: number;
  };
  testCases: TestCase[];
  defects: Defect[];
}

export const Reports: React.FC = () => {
  const [report, setReport] = useState<ReportData | null>(null);

  useEffect(() => {
    apiFetch<ReportData>('/api/testing/reports').then(setReport);
  }, []);

  function exportCsv() {
    if (!report) return;
    const headers = ['Test Case ID', 'Requirement ID', 'Scenario ID', 'Title', 'Status', 'Execution Date', 'Defect ID', 'Actual Result'];
    const escape = (val: string | null | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = report.testCases.map((tc) => [
      escape(tc.id),
      escape(tc.requirement_id),
      escape(tc.scenario_id),
      escape(tc.title),
      escape(tc.status),
      escape(tc.execution_date),
      escape(tc.defect_id),
      escape(tc.actual_result),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voice_ai_test_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!report) return <div className="p-6 text-sm text-slate-500">Generating report...</div>;

  const { summary } = report;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Test Execution Reports</h2>
          <p className="text-xs text-slate-500">Export results to CSV or print a formatted QA summary report.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            <Printer className="w-4 h-4" /> Print Report
          </button>
        </div>
      </div>

      {/* Summary Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-lg font-bold text-slate-900">Voice AI & IVR Testing — Execution Summary Report</h3>
          <p className="text-xs text-slate-500">Generated: {new Date(report.generatedAt).toLocaleString()}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xl font-bold">{summary.total}</div>
            <div className="text-xs text-slate-500">Total Cases</div>
          </div>
          <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
            <div className="text-xl font-bold text-emerald-700">{summary.passed}</div>
            <div className="text-xs text-emerald-700">Passed</div>
          </div>
          <div className="p-3 bg-red-50 rounded-lg border border-red-200">
            <div className="text-xl font-bold text-red-700">{summary.failed}</div>
            <div className="text-xs text-red-700">Failed</div>
          </div>
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
            <div className="text-xl font-bold text-amber-700">{summary.blocked}</div>
            <div className="text-xs text-amber-700">Blocked</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xl font-bold text-slate-700">{summary.notExecuted}</div>
            <div className="text-xs text-slate-500">Not Executed</div>
          </div>
          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-xl font-bold text-blue-700">{summary.passPercentage}%</div>
            <div className="text-xs text-blue-700">Pass % (Executed)</div>
          </div>
        </div>
      </div>

      {/* Test Execution Details */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-semibold text-sm text-slate-900 mb-3">Test Execution Details</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Req / Scenario</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Defect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.testCases.map((tc) => (
                <tr key={tc.id}>
                  <td className="px-3 py-2 font-mono">{tc.id}</td>
                  <td className="px-3 py-2 font-mono text-slate-500">{tc.requirement_id} / {tc.scenario_id}</td>
                  <td className="px-3 py-2">{tc.title}</td>
                  <td className="px-3 py-2 font-semibold">{tc.status}</td>
                  <td className="px-3 py-2 font-mono text-red-600">{tc.defect_id || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Defect Summary */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-semibold text-sm text-slate-900 mb-3">Defect Summary ({report.defects.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Defect ID</th>
                <th className="px-3 py-2">Test Case</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Severity</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.defects.map((d) => (
                <tr key={d.id}>
                  <td className="px-3 py-2 font-mono">{d.id}</td>
                  <td className="px-3 py-2 font-mono">{d.test_case_id}</td>
                  <td className="px-3 py-2">{d.title}</td>
                  <td className="px-3 py-2">{d.severity}</td>
                  <td className="px-3 py-2 font-semibold">{d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
