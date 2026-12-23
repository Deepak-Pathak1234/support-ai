import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Plus, Search, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import { chatAPI } from '../../api/client';

export default function ConversationHistoryPage() {
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chatAPI
      .list()
      .then(({ data }) => setConversations(data.conversations || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = conversations.filter((c) => {
    const matchesSearch =
      !search ||
      c.title?.toLowerCase().includes(search.toLowerCase()) ||
      c.detectedIntent?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <DashboardLayout
      title="Conversation History"
      subtitle="Revisit previous AI and human support sessions."
      actions={
        <Link
          to="/customer/chat"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </Link>
      }
    >
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ai_active">AI Active</option>
          <option value="waiting_human">Waiting Human</option>
          <option value="agent_active">Agent Active</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading conversations...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No conversations found"
          description="Start a new AI support chat to get instant help."
          action={
            <Link
              to="/customer/chat"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              Start Chat
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Topic</th>
                <th className="px-5 py-3.5 font-medium">Category</th>
                <th className="px-5 py-3.5 font-medium">Sentiment</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <Link
                      to={`/customer/chat/${c._id}`}
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      {c.title}
                    </Link>
                  </td>
                  <td className="px-5 py-4 capitalize text-slate-600">{c.category}</td>
                  <td className="px-5 py-4">
                    <Badge value={c.sentiment} />
                  </td>
                  <td className="px-5 py-4">
                    <Badge value={c.status} />
                  </td>
                  <td className="px-5 py-4 text-slate-500 text-xs">
                    {new Date(c.lastMessageAt || c.createdAt).toLocaleString()}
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
