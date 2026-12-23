import React, { useEffect, useState } from 'react';
import { Plus, Ticket as TicketIcon, Search, Loader2, Send } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import { ticketAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function CustomerTicketsPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', description: '', category: 'general', priority: 'medium' });
  const [creating, setCreating] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const loadTickets = () => {
    setLoading(true);
    ticketAPI
      .list({ search: search || undefined, status: statusFilter || undefined })
      .then(({ data }) => setTickets(data.tickets || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await ticketAPI.create(form);
      setTickets((prev) => [data.ticket, ...prev]);
      setCreateOpen(false);
      setForm({ subject: '', description: '', category: 'general', priority: 'medium' });
      showToast(`Ticket ${data.ticket.ticketNumber} created`, 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not create ticket', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicket) return;
    setReplying(true);
    try {
      const { data } = await ticketAPI.addReply(selectedTicket._id, replyText);
      setSelectedTicket(data.ticket);
      setTickets((prev) => prev.map((t) => (t._id === data.ticket._id ? data.ticket : t)));
      setReplyText('');
      showToast('Reply sent', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to add reply', 'error');
    } finally {
      setReplying(false);
    }
  };

  return (
    <DashboardLayout
      title="My Support Tickets"
      subtitle="Create and track support requests with our team."
      actions={
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          New Ticket
        </button>
      }
    >
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadTickets()}
            placeholder="Search tickets by ID or subject..."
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
        <button
          onClick={loadTickets}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium hover:bg-slate-50"
        >
          Filter
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading tickets...
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={TicketIcon}
          title="No support tickets yet"
          description="Need help from our team? Create a ticket or ask SupportAI in chat."
          action={
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              Create Support Ticket
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Ticket</th>
                <th className="px-5 py-3.5 font-medium">Category</th>
                <th className="px-5 py-3.5 font-medium">Priority</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Assigned Agent</th>
                <th className="px-5 py-3.5 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <tr
                  key={t._id}
                  onClick={() => setSelectedTicket(t)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-5 py-4">
                    <span className="text-xs font-mono text-indigo-600 font-semibold block">
                      {t.ticketNumber}
                    </span>
                    <span className="font-medium text-slate-900">{t.subject}</span>
                  </td>
                  <td className="px-5 py-4 capitalize text-slate-600">{t.category}</td>
                  <td className="px-5 py-4">
                    <Badge value={t.priority} />
                  </td>
                  <td className="px-5 py-4">
                    <Badge value={t.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {t.assignedAgent?.name || 'Unassigned'}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Ticket Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              required
              minLength={3}
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Brief summary of the issue"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              >
                <option value="general">General</option>
                <option value="order">Order</option>
                <option value="billing">Billing</option>
                <option value="technical">Technical</option>
                <option value="account">Account</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              required
              minLength={5}
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Provide details, order IDs, or error messages..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {creating ? 'Submitting...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ticket Detail Modal */}
      <Modal
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `${selectedTicket.ticketNumber} — ${selectedTicket.subject}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedTicket && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge value={selectedTicket.status} />
              <Badge value={selectedTicket.priority} />
              <Badge value={selectedTicket.category} />
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap">
              {selectedTicket.description}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Updates & Replies
              </h4>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {selectedTicket.replies?.length === 0 ? (
                  <p className="text-xs text-slate-400">No replies yet.</p>
                ) : (
                  selectedTicket.replies.map((r) => (
                    <div key={r._id} className="p-3 rounded-xl border border-slate-200 text-sm">
                      <div className="flex justify-between text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-slate-800">
                          {r.senderName} ({r.senderRole})
                        </span>
                        <span>{new Date(r.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-700">{r.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleReply} className="flex gap-2 pt-2 border-t border-slate-200">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                disabled={replying || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Reply
              </button>
            </form>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
