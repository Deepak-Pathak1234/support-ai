import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  MessageSquare,
  Ticket,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
  Smile,
  Loader2,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import Badge from '../../components/Badge';
import { adminAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

function BarBreakdown({ title, data }) {
  const entries = Object.entries(data || {});
  const total = entries.reduce((sum, [, count]) => sum + count, 0) || 1;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">{title}</h3>
      {entries.length === 0 ? (
        <p className="text-xs text-slate-500">No ticket data recorded yet.</p>
      ) : (
        <div className="space-y-3">
          {entries.map(([key, count]) => {
            const pct = Math.round((count / total) * 100);
            return (
              <div key={key}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="capitalize font-medium text-slate-700">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="text-slate-500">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI
      .analytics()
      .then(({ data }) => setAnalytics(data))
      .catch(() => showToast('Failed to load admin analytics', 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Admin Overview & Analytics" subtitle="Platform-wide metrics">
        <div className="flex justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading analytics...
        </div>
      </DashboardLayout>
    );
  }

  const ov = analytics?.overview || {};
  const ai = analytics?.aiUsage || {};
  const ta = analytics?.ticketAnalytics || {};

  return (
    <DashboardLayout
      title="Admin Overview & Analytics"
      subtitle="Real-time operational, ticket, and Generative AI performance metrics."
    >
      <div className="space-y-8">
        {/* Top KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard title="Total Customers" value={ov.totalCustomers ?? 0} subtitle={`${ov.totalAgents ?? 0} support agents`} icon={Users} />
          <StatCard title="Total Conversations" value={ov.totalConversations ?? 0} subtitle={`${ov.escalatedConversations ?? 0} escalated`} icon={MessageSquare} />
          <StatCard title="Total Support Tickets" value={ov.totalTickets ?? 0} subtitle={`${ov.resolvedTickets ?? 0} resolved • ${ov.pendingTickets ?? 0} pending`} icon={Ticket} />
          <StatCard title="Resolved vs Pending" value={`${ov.resolvedTickets ?? 0} / ${ov.pendingTickets ?? 0}`} subtitle="Resolved / Pending tickets" icon={CheckCircle2} />
          <StatCard title="AI Resolution Rate" value={`${ov.aiResolutionRate ?? 0}%`} subtitle="Resolved without human handoff" icon={Sparkles} />
          <StatCard title="Avg AI Response Time" value={`${ov.avgResponseTimeMs ?? 0} ms`} subtitle="End-to-end RAG + Gemini latency" icon={Zap} />
          <StatCard title="Customer Satisfaction" value={`${ov.customerSatisfaction ?? 100}%`} subtitle={`${ai.positiveRatings ?? 0} positive / ${ai.negativeRatings ?? 0} negative`} icon={Smile} />
          <StatCard title="AI Tool Invocations" value={ai.toolInvocations ?? 0} subtitle={`${ai.totalAiResponses ?? 0} total AI responses`} icon={Wrench} />
        </div>

        {/* Ticket Analytics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <BarBreakdown title="Tickets by Status" data={ta.byStatus} />
          <BarBreakdown title="Tickets by Priority" data={ta.byPriority} />
          <BarBreakdown title="Tickets by Category" data={ta.byCategory} />
        </div>

        {/* AI Usage Stats & Recent Conversations */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">AI Usage Statistics</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Total AI Responses</span>
                <span className="font-semibold text-slate-900">{ai.totalAiResponses ?? 0}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Function Tool Calls</span>
                <span className="font-semibold text-slate-900">{ai.toolInvocations ?? 0}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">AI-Resolved Threads</span>
                <span className="font-semibold text-emerald-600">{ai.aiResolvedConversations ?? 0}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Human-Resolved Threads</span>
                <span className="font-semibold text-cyan-600">{ai.humanResolvedConversations ?? 0}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Indexed KB Documents</span>
                <span className="font-semibold text-indigo-600">{ov.totalDocuments ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900">Recent Conversations</h3>
              <Link to="/admin/conversations" className="text-xs font-medium text-indigo-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-slate-100">
                  <tr>
                    <th className="py-2 font-medium">Customer</th>
                    <th className="py-2 font-medium">Topic</th>
                    <th className="py-2 font-medium">Sentiment</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(analytics?.recentConversations || []).map((c) => (
                    <tr key={c._id}>
                      <td className="py-3 text-slate-700 font-medium">{c.customerId?.name || 'Customer'}</td>
                      <td className="py-3 text-slate-600 max-w-xs truncate">{c.title}</td>
                      <td className="py-3"><Badge value={c.sentiment} /></td>
                      <td className="py-3"><Badge value={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
