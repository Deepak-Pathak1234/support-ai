import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import { ticketAPI, adminAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminTicketsPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadData = () => {
    setLoading(true);
    Promise.all([
      ticketAPI.list({ status: statusFilter || undefined, search: search || undefined }),
      adminAPI.listUsers({ role: 'agent' }),
    ])
      .then(([tRes, uRes]) => {
        setTickets(tRes.data.tickets || []);
        setAgents(uRes.data.users || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleUpdate = async (ticketId, payload) => {
    try {
      const { data } = await ticketAPI.update(ticketId, payload);
      setTickets((prev) => prev.map((t) => (t._id === ticketId ? data.ticket : t)));
      showToast('Ticket updated', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update ticket', 'error');
    }
  };

  return (
    <DashboardLayout
      title="Admin Ticket Management"
      subtitle="Assign tickets to support agents and track resolution progress."
    >
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            placeholder="Search tickets..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_customer">Waiting Customer</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading tickets...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Ticket</th>
                <th className="px-5 py-3.5 font-medium">Customer</th>
                <th className="px-5 py-3.5 font-medium">Priority</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Assign Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <span className="text-xs font-mono text-indigo-600 font-semibold block">
                      {t.ticketNumber}
                    </span>
                    <span className="font-medium text-slate-900">{t.subject}</span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{t.customerId?.name}</td>
                  <td className="px-5 py-4"><Badge value={t.priority} /></td>
                  <td className="px-5 py-4">
                    <select
                      value={t.status}
                      onChange={(e) => handleUpdate(t._id, { status: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="waiting_customer">Waiting Customer</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={t.assignedAgent?._id || ''}
                      onChange={(e) =>
                        handleUpdate(t._id, { assignedAgent: e.target.value || null })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="">Unassigned</option>
                      {agents.map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
