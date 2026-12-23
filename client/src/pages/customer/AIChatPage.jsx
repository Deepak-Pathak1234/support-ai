import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Send,
  Plus,
  Headphones,
  CheckCircle2,
  Loader2,
  Bot,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import ChatBubble from '../../components/ChatBubble';
import Badge from '../../components/Badge';
import { chatAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const QUICK_PROMPTS = [
  'Check the status of my order ORD-1001',
  'What is your return and refund policy?',
  'I need help creating a support ticket for a damaged item',
];

export default function AIChatPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [sending, setSending] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const bottomRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const loadConversation = async (convId) => {
    setLoading(true);
    try {
      const { data } = await chatAPI.get(convId);
      setConversation(data.conversation);
      setMessages(data.messages || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not load conversation', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      loadConversation(id);
    } else {
      setConversation(null);
      setMessages([]);
      setLoading(false);
    }
  }, [id]);

  // Real-time polling for human agent replies & status updates
  useEffect(() => {
    if (!conversation?._id) return undefined;
    const interval = setInterval(async () => {
      try {
        const lastMsg = messagesRef.current[messagesRef.current.length - 1];
        const { data } = await chatAPI.get(conversation._id, lastMsg?.timestamp);
        setConversation(data.conversation);
        if (data.messages?.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m._id));
            const newOnes = data.messages.filter((m) => !existingIds.has(m._id));
            return newOnes.length > 0 ? [...prev, ...newOnes] : prev;
          });
        }
      } catch {
        // Silent polling retry on transient network errors
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [conversation?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleSend = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    if (!textOverride) setInput('');
    setSending(true);

    try {
      if (!conversation?._id) {
        const { data } = await chatAPI.create({ initialMessage: content });
        setConversation(data.conversation);
        const createdMsgs = [data.userMessage, data.aiMessage].filter(Boolean);
        setMessages(createdMsgs);
        navigate(`/customer/chat/${data.conversation._id}`, { replace: true });
      } else {
        const { data } = await chatAPI.sendMessage(conversation._id, content);
        setConversation(data.conversation);
        const newMsgs = [data.userMessage, data.aiMessage].filter(Boolean);
        setMessages((prev) => [...prev, ...newMsgs]);
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleConfirmAction = async (messageId, actionId, approved) => {
    if (!conversation?._id) return;
    setConfirmLoading(true);
    try {
      const { data } = await chatAPI.confirmAction(conversation._id, {
        messageId,
        actionId,
        approved,
      });
      setConversation(data.conversation);
      setMessages((prev) =>
        prev
          .map((m) => (m._id === messageId ? data.updatedMessage : m))
          .concat(data.followUpMessage ? [data.followUpMessage] : [])
      );
      showToast(approved ? 'Action executed' : 'Action cancelled', 'info');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to confirm action', 'error');
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleRate = async (messageId, score) => {
    if (!conversation?._id) return;
    try {
      const { data } = await chatAPI.rateMessage(conversation._id, messageId, { score });
      setMessages((prev) => prev.map((m) => (m._id === messageId ? data.message : m)));
      showToast('Thank you for rating this AI response!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to submit rating', 'error');
    }
  };

  const handleEscalate = async () => {
    if (!conversation?._id) return;
    try {
      const { data } = await chatAPI.escalate(
        conversation._id,
        'Customer requested live human agent assistance'
      );
      setConversation(data.conversation);
      if (data.systemMessage) {
        setMessages((prev) => [...prev, data.systemMessage]);
      }
      showToast('Escalated to human support queue', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not escalate', 'error');
    }
  };

  const handleResolve = async () => {
    if (!conversation?._id) return;
    try {
      const { data } = await chatAPI.resolve(conversation._id);
      setConversation(data.conversation);
      showToast('Conversation marked as resolved', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to mark resolved', 'error');
    }
  };

  return (
    <DashboardLayout
      title={conversation ? conversation.title : 'AI Support Chat'}
      subtitle={
        conversation
          ? `Intent: ${conversation.detectedIntent || 'general'} • Category: ${conversation.category || 'general'}`
          : 'Ask questions grounded in our knowledge base or check your orders'
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {conversation && <Badge value={conversation.status} />}
          {conversation && conversation.status === 'ai_active' && (
            <button
              onClick={handleEscalate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-medium hover:bg-amber-100"
            >
              <Headphones className="w-3.5 h-3.5" />
              Request Human
            </button>
          )}
          {conversation && conversation.status !== 'resolved' && (
            <button
              onClick={handleResolve}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-medium hover:bg-emerald-100"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Resolved
            </button>
          )}
          <button
            onClick={() => navigate('/customer/chat')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>
      }
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col h-[calc(100vh-13rem)] min-h-[480px]">
        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 scrollbar-thin">
          {loading ? (
            <div className="flex items-center justify-center h-full text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Bot className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">How can SupportAI help today?</h3>
              <p className="mt-1 text-sm text-slate-500 max-w-md">
                Ask about product documentation, policies, track an order, or create a support ticket.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-xl">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => handleSend(prompt)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 text-xs font-medium text-slate-700 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <ChatBubble
                key={msg._id}
                message={msg}
                onRate={handleRate}
                onConfirmAction={handleConfirmAction}
                confirmLoading={confirmLoading}
              />
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              SupportAI is analyzing your query and checking knowledge base / tools...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-slate-200 bg-slate-50/70 rounded-b-2xl flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              conversation?.status === 'waiting_human'
                ? 'Waiting for a human agent — you can still add details...'
                : 'Type your support question...'
            }
            disabled={sending}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
