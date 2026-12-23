import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Ticket, Package, ArrowRight, Bot, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatCard from '../../components/StatCard';
import Badge from '../../components/Badge';
import { chatAPI, ticketAPI, orderAPI } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([chatAPI.list(), ticketAPI.list(), orderAPI.list()])
      .then(([convRes, tickRes, ordRes]) => {
        setConversations(convRes.data.conversations || []);
        setTickets(tickRes.data.tickets || []);
        setOrders(ordRes.data.orders || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const openTickets = tickets.filter((t) => !['resolved', 'closed'].includes(t.status));

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.name || 'Customer'}`}
      subtitle="Get instant AI answers, track orders, or manage your support tickets."
      actions={
        <Link
          to="/customer/chat"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm"
        >
          <Bot className="w-4 h-4" />
          Start AI Support Chat
        </Link>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          Loading your support overview...
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard
              title="Conversations"
              value={conversations.length}
              subtitle="AI & human support threads"
              icon={MessageSquare}
            />
            <StatCard
              title="Open Tickets"
              value={openTickets.length}
              subtitle={`${tickets.length} total tickets`}
              icon={Ticket}
            />
            <StatCard
              title="Recent Orders"
              value={orders.length}
              subtitle="Ask AI about any order ID"
              icon={Package}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Conversations */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Recent Conversations</h2>
                <Link
                  to="/customer/conversations"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {conversations.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No conversations yet. Start chatting with SupportAI!
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {conversations.slice(0, 5).map((c) => (
                    <Link
                      key={c._id}
                      to={`/customer/chat/${c._id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(c.lastMessageAt || c.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge value={c.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Your Orders</h2>
                <Link
                  to="/customer/orders"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No orders on your account.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orders.slice(0, 5).map((o) => (
                    <div key={o._id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{o.orderId}</p>
                        <p className="text-xs text-slate-500">
                          {o.products.length} item(s) • ${o.totalAmount.toFixed(2)}
                        </p>
                      </div>
                      <Badge value={o.orderStatus} />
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
