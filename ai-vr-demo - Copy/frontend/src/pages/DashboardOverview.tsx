import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  Bug,
  Activity,
  PlayCircle,
  Layers,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

interface DashboardData {
  summary: {
    totalScenarios: number;
    totalCases: number;
    executedCases: number;
    passedCases: number;
    failedCases: number;
    blockedCases: number;
    notExecutedCases: number;
    openDefects: number;
    totalDefects: number;
    successRate: number;
  };
  statusChart: Array<{ name: string; value: number; color: string }>;
  defectsBySeverity: Array<{ name: string; value: number }>;
  casesByCategory: Array<{
    name: string;
    passed: number;
    failed: number;
    blocked: number;
    notExecuted: number;
  }>;
  recentExecutions: Array<{
    id: string;
    test_case_id: string;
    test_case_title: string;
    status: string;
    executed_at: string;
  }>;
}

export const DashboardOverview: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>('/api/testing/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200">{error}</div>;
  }

  if (!data) {
    return <div className="p-6 text-sm text-slate-500">Loading dashboard metrics...</div>;
  }

  const { summary } = data;
  const kpis = [
    { label: 'Test Scenarios', value: summary.totalScenarios, icon: Layers, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Total Test Cases', value: summary.totalCases, icon: ClipboardList, color: 'text-blue-600 bg-blue-50' },
    { label: 'Executed Cases', value: summary.executedCases, icon: PlayCircle, color: 'text-cyan-600 bg-cyan-50' },
    { label: 'Passed Cases', value: summary.passedCases, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Failed Cases', value: summary.failedCases, icon: XCircle, color: 'text-red-600 bg-red-50' },
    { label: 'Open Defects', value: summary.openDefects, icon: Bug, color: 'text-amber-600 bg-amber-50' },
    { label: 'Success Rate', value: `${summary.successRate}%`, icon: Activity, color: 'text-violet-600 bg-violet-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Voice AI & IVR Testing Dashboard</h2>
          <p className="text-xs text-slate-500">
            Real-time QA metrics from local SQLite database — Hospital Appointment Booking Simulation
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
          Training Environment
        </span>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${kpi.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{kpi.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-semibold text-slate-900 text-sm mb-3">Test Case Execution Status</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.statusChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {data.statusChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-semibold text-slate-900 text-sm mb-3">Test Results by Scenario Category</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.casesByCategory}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="passed" stackId="a" fill="#10b981" name="Passed" />
                <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" />
                <Bar dataKey="blocked" stackId="a" fill="#f59e0b" name="Blocked" />
                <Bar dataKey="notExecuted" stackId="a" fill="#94a3b8" name="Not Executed" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Executions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-semibold text-slate-900 text-sm mb-3">Recent Test Executions</h3>
        {data.recentExecutions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No manual executions logged yet in this session. Go to Test Cases to execute a test case.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">Exec ID</th>
                  <th className="px-3 py-2">Test Case</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentExecutions.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-3 py-2 font-mono">{ex.id}</td>
                    <td className="px-3 py-2 font-medium">{ex.test_case_id} — {ex.test_case_title}</td>
                    <td className="px-3 py-2">{ex.status}</td>
                    <td className="px-3 py-2 text-slate-500">{ex.executed_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
