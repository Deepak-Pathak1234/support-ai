import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ExternalLink } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import { chatAPI } from '../../api/client';

export default function AdminConversationsPage() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chatAPI
      .list()
      .then(({ data }) => setConversations(data.conversations || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      title="All Platform Conversations"
      subtitle="Inspect AI-handled and human-escalated customer conversations."
    >
      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading conversations...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Title</th>
                <th className="px-5 py-3.5 font-medium">Customer</th>
                <th className="px-5 py-3.5 font-medium">Intent</th>
                <th className="px-5 py-3.5 font-medium">Sentiment</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {conversations.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4 font-medium text-slate-900 max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="px-5 py-4 text-slate-600">{c.customerId?.name || 'Customer'}</td>
                  <td className="px-5 py-4 text-xs font-mono text-slate-600">{c.detectedIntent}</td>
                  <td className="px-5 py-4"><Badge value={c.sentiment} /></td>
                  <td className="px-5 py-4"><Badge value={c.status} /></td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/agent/conversations/${c._id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Open <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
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
