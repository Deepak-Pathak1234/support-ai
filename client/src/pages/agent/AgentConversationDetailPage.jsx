import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Send, Sparkles, CheckCircle2, Loader2, Headphones } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import ChatBubble from '../../components/ChatBubble';
import Badge from '../../components/Badge';
import { chatAPI, agentAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AgentConversationDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

  const loadThread = async () => {
    try {
      const { data } = await chatAPI.get(id);
      setConversation(data.conversation);
      setMessages(data.messages || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not load conversation', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThread();
    const interval = setInterval(loadThread, 4000);
    return () => clearInterval(interval);
  }, [id]);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!reply.trim() || sending) return;
    setSending(true);
    try {
      const { data } = await chatAPI.sendMessage(id, reply);
      setConversation(data.conversation);
      if (data.userMessage) {
        setMessages((prev) => [...prev, data.userMessage]);
      }
      setReply('');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to send reply', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSummarize = async () => {
    setSummarizing(true);
    try {
      const { data } = await agentAPI.summarizeConversation(id);
      setConversation(data.conversation);
      showToast('AI summary generated', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not summarize conversation', 'error');
    } finally {
      setSummarizing(false);
    }
  };

  const handleClaim = async () => {
    try {
      const { data } = await agentAPI.claimConversation(id);
      setConversation(data.conversation);
      if (data.systemMessage) setMessages((prev) => [...prev, data.systemMessage]);
      showToast('Conversation claimed', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Claim failed', 'error');
    }
  };

  const handleResolve = async () => {
    try {
      const { data } = await chatAPI.resolve(id);
      setConversation(data.conversation);
      showToast('Conversation resolved', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Resolve failed', 'error');
    }
  };

  return (
    <DashboardLayout
      title={conversation?.title || 'Conversation Details'}
      subtitle={
        conversation
          ? `Customer: ${conversation.customerId?.name || 'Unknown'} (${conversation.customerId?.email || ''})`
          : 'Loading...'
      }
      actions={
        conversation && (
          <div className="flex flex-wrap gap-2">
            <Badge value={conversation.sentiment} />
            <Badge value={conversation.status} />
            {conversation.status === 'waiting_human' && (
              <button
                onClick={handleClaim}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium"
              >
                <Headphones className="w-3.5 h-3.5" /> Claim
              </button>
            )}
            <button
              onClick={handleSummarize}
              disabled={summarizing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium hover:bg-slate-50"
            >
              {summarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-600" />}
              AI Summary
            </button>
            {conversation.status !== 'resolved' && (
              <button
                onClick={handleResolve}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
              </button>
            )}
          </div>
        )
      }
    >
      {loading ? (
        <div className="flex justify-center py-20 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading thread...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col h-[calc(100vh-14rem)] min-h-[450px]">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((m) => (
                <ChatBubble key={m._id} message={m} />
              ))}
            </div>
            <form
              onSubmit={handleReply}
              className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex gap-2"
            >
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write a human support reply to the customer..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-medium disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>

          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">AI Conversation Summary</h3>
              {conversation?.aiSummary ? (
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {conversation.aiSummary}
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  No summary yet. Click "AI Summary" above to generate one using Gemini.
                </p>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2 text-sm">
              <h3 className="font-semibold text-slate-900 mb-2">Context & Metadata</h3>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Detected Intent</span>
                <span className="font-medium text-slate-800">{conversation?.detectedIntent}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Category</span>
                <span className="font-medium text-slate-800 capitalize">{conversation?.category}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Sentiment</span>
                <Badge value={conversation?.sentiment} />
              </div>
              {conversation?.escalationReason && (
                <div className="pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-500 block">Escalation Reason:</span>
                  <span className="text-amber-800">{conversation.escalationReason}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
