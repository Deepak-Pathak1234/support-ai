import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Search, Send, Lock, ExternalLink } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';
import { ticketAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AgentTicketsPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState('all');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [noteText, setNoteText] = useState('');

  const loadTickets = () => {
    setLoading(true);
    ticketAPI
      .list({
        scope: scope === 'mine' ? 'mine' : undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      })
      .then(({ data }) => setTickets(data.tickets || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTickets();
  }, [scope, statusFilter]);

  const handleUpdate = async (ticketId, updates) => {
    try {
      const { data } = await ticketAPI.update(ticketId, updates);
      setTickets((prev) => prev.map((t) => (t._id === ticketId ? data.ticket : t)));
      if (selected?._id === ticketId) setSelected(data.ticket);
      showToast('Ticket updated', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Update failed', 'error');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim() || !selected) return;
    try {
      const { data } = await ticketAPI.addNote(selected._id, noteText);
      setSelected(data.ticket);
      setNoteText('');
      showToast('Internal note added', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to add note', 'error');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selected) return;
    try {
      const { data } = await ticketAPI.addReply(selected._id, replyText);
      setSelected(data.ticket);
      setTickets((prev) => prev.map((t) => (t._id === data.ticket._id ? data.ticket : t)));
      setReplyText('');
      showToast('Reply sent to customer', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to send reply', 'error');
    }
  };

  return (
    <DashboardLayout
      title="Agent Ticket Management"
      subtitle="Update statuses, priorities, internal notes, and respond to customers."
    >
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
          <button
            onClick={() => setScope('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              scope === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            All Tickets
          </button>
          <button
            onClick={() => setScope('mine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              scope === 'mine' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Assigned to Me
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadTickets()}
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
                <th className="px-5 py-3.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <span className="text-xs font-mono font-semibold text-indigo-600 block">
                      {t.ticketNumber}
                    </span>
                    <span className="font-medium text-slate-900">{t.subject}</span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {t.customerId?.name}
                    <span className="block text-xs text-slate-400">{t.customerId?.email}</span>
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={t.priority}
                      onChange={(e) => handleUpdate(t._id, { priority: e.target.value })}
                      className="px-2 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </td>
                  <td className="px-5 py-4">
                    <select
                      value={t.status}
                      onChange={(e) => handleUpdate(t._id, { status: e.target.value })}
                      className="px-2 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="waiting_customer">Waiting Customer</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </td>
                  <td className="px-5 py-4">
                    <button
                      onClick={() => setSelected(t)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ticketNumber} — ${selected.subject}` : ''}
        maxWidth="max-w-3xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Badge value={selected.status} />
                <Badge value={selected.priority} />
                <Badge value={selected.category} />
              </div>
              {selected.conversationId && (
                <Link
                  to={`/agent/conversations/${selected.conversationId}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                >
                  View Linked Conversation <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm">
              {selected.description}
            </div>

            {/* Internal Notes */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Internal Agent Notes (Hidden from Customer)
              </h4>
              {selected.internalNotes?.map((n) => (
                <div key={n._id} className="text-xs bg-white p-2.5 rounded-lg border border-amber-200/80">
                  <span className="font-semibold text-slate-800">{n.authorName}: </span>
                  <span className="text-slate-700">{n.note}</span>
                </div>
              ))}
              <form onSubmit={handleAddNote} className="flex gap-2">
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an internal note..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium"
                >
                  Add Note
                </button>
              </form>
            </div>

            {/* Customer Replies */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Customer Replies
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {selected.replies?.map((r) => (
                  <div key={r._id} className="p-3 rounded-xl border border-slate-200 text-sm">
                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800">
                        {r.senderName} ({r.senderRole})
                      </span>
                      <span>{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{r.message}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleReply} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to customer..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
                >
                  <Send className="w-4 h-4" /> Reply
                </button>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
