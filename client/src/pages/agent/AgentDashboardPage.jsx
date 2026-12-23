import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Headphones, Ticket, MessageSquare, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import Badge from '../../components/Badge';
import { agentAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AgentDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    setLoading(true);
    agentAPI
      .dashboard()
      .then((res) => setData(res.data))
      .catch(() => showToast('Failed to load agent dashboard', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleClaim = async (convId) => {
    try {
      await agentAPI.claimConversation(convId);
      showToast('Conversation claimed', 'success');
      loadDashboard();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not claim conversation', 'error');
    }
  };

  return (
    <DashboardLayout
      title="Support Agent Workspace"
      subtitle="Manage escalated conversations and assigned support tickets."
    >
      {loading ? (
        <div className="flex justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading workspace...
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Escalated Queue"
              value={data?.stats?.escalatedQueueCount || 0}
              subtitle="Waiting for human agent"
              icon={Headphones}
            />
            <StatCard
              title="Active Chats"
              value={data?.stats?.activeConversationsCount || 0}
              subtitle="Assigned live conversations"
              icon={MessageSquare}
            />
            <StatCard
              title="Open Assigned Tickets"
              value={data?.stats?.assignedOpenTickets || 0}
              subtitle="Requiring follow-up"
              icon={Ticket}
            />
            <StatCard
              title="Resolved Tickets"
              value={data?.stats?.resolvedByMe || 0}
              subtitle="Closed by you"
              icon={CheckCircle2}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Escalated & Active Conversations */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                Escalated & Active Conversations
              </h2>
              {data?.escalatedConversations?.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No escalated conversations in the queue.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.escalatedConversations.map((c) => (
                    <div
                      key={c._id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-indigo-200 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                          <p className="text-xs text-slate-500">
                            {c.customerId?.name} ({c.customerId?.email})
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <Badge value={c.sentiment} />
                          <Badge value={c.status} />
                        </div>
                      </div>
                      {c.escalationReason && (
                        <p className="mt-2 text-xs text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                          Escalation: {c.escalationReason}
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-end gap-2">
                        {c.status === 'waiting_human' && (
                          <button
                            onClick={() => handleClaim(c._id)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                          >
                            Claim Chat
                          </button>
                        )}
                        <Link
                          to={`/agent/conversations/${c._id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Open Thread <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Assigned Tickets */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Your Assigned Tickets</h2>
                <Link
                  to="/agent/tickets"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
                >
                  Manage all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {data?.assignedTickets?.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No tickets assigned to you.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.assignedTickets.slice(0, 6).map((t) => (
                    <div key={t._id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-mono text-indigo-600 font-semibold">
                          {t.ticketNumber}
                        </span>
                        <p className="text-sm font-medium text-slate-900 truncate">{t.subject}</p>
                        <p className="text-xs text-slate-500">{t.customerId?.name}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge value={t.priority} />
                        <Badge value={t.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
