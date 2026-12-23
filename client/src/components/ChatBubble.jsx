import React from 'react';
import {
  Bot,
  User as UserIcon,
  Headphones,
  FileText,
  ThumbsUp,
  ThumbsDown,
  Wrench,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from 'lucide-react';

export default function ChatBubble({
  message,
  onRate,
  onConfirmAction,
  confirmLoading,
}) {
  const isCustomer = message.sender === 'customer';
  const isSystem = message.sender === 'system';
  const isAgent = message.sender === 'agent';
  const isAI = message.sender === 'ai';

  if (isSystem) {
    return (
      <div className="flex justify-center my-2">
        <div className="px-3.5 py-1.5 rounded-full bg-slate-200/80 text-slate-700 text-xs font-medium">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 ${isCustomer ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-1 ${
          isCustomer
            ? 'bg-slate-900 text-white'
            : isAgent
              ? 'bg-cyan-600 text-white'
              : 'bg-indigo-600 text-white'
        }`}
      >
        {isCustomer ? (
          <UserIcon className="w-4 h-4" />
        ) : isAgent ? (
          <Headphones className="w-4 h-4" />
        ) : (
          <Bot className="w-4 h-4" />
        )}
      </div>

      <div className={`max-w-[82%] sm:max-w-[74%] flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}>
        <div className="flex items-center gap-2 mb-1 px-1">
          <span className="text-xs font-medium text-slate-600">
            {isCustomer ? 'You' : isAgent ? 'Human Support Agent' : 'SupportAI'}
          </span>
          <span className="text-[11px] text-slate-400">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isCustomer
              ? 'bg-slate-900 text-white rounded-tr-sm'
              : isAgent
                ? 'bg-cyan-50 border border-cyan-200 text-slate-900 rounded-tl-sm'
                : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
          }`}
        >
          {message.content}

          {/* Tools used pills */}
          {isAI && message.toolsUsed?.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
              {message.toolsUsed.map((tool) => (
                <span
                  key={tool}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
                >
                  <Wrench className="w-3 h-3 text-indigo-500" />
                  {tool}
                </span>
              ))}
            </div>
          )}

          {/* Source Citations */}
          {isAI && message.sourceReferences?.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Sources
              </p>
              <div className="space-y-1.5">
                {message.sourceReferences.map((ref, idx) => (
                  <div
                    key={`${ref.documentId}-${idx}`}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-medium text-slate-700">
                      <span className="inline-flex items-center gap-1 truncate">
                        <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        {ref.filename} (chunk #{ref.chunkIndex})
                      </span>
                      {ref.score !== undefined && (
                        <span className="text-[11px] text-indigo-600 shrink-0">
                          {Math.round(ref.score * 100)}% match
                        </span>
                      )}
                    </div>
                    {ref.snippet && (
                      <p className="mt-1 text-slate-500 line-clamp-2 text-[11px]">{ref.snippet}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirmation Gate for Sensitive Actions */}
          {isAI && message.pendingAction && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Action Confirmation Required
              </div>
              <p className="text-amber-900 mb-2.5">{message.pendingAction.summary}</p>
              {message.pendingAction.status === 'pending' && onConfirmAction ? (
                <div className="flex items-center gap-2">
                  <button
                    disabled={confirmLoading}
                    onClick={() => onConfirmAction(message._id, message.pendingAction.actionId, true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm Action
                  </button>
                  <button
                    disabled={confirmLoading}
                    onClick={() => onConfirmAction(message._id, message.pendingAction.actionId, false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                </div>
              ) : (
                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium capitalize">
                  Status: {message.pendingAction.status}
                </span>
              )}
            </div>
          )}
        </div>

        {/* AI Response Rating */}
        {isAI && onRate && (
          <div className="mt-1.5 flex items-center gap-1.5 px-1">
            <span className="text-[11px] text-slate-400">Helpful?</span>
            <button
              onClick={() => onRate(message._id, 1)}
              className={`p-1 rounded-md transition-colors ${
                message.rating?.score === 1
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'text-slate-400 hover:text-emerald-600 hover:bg-slate-100'
              }`}
              title="Helpful response"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onRate(message._id, -1)}
              className={`p-1 rounded-md transition-colors ${
                message.rating?.score === -1
                  ? 'bg-rose-100 text-rose-700'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-slate-100'
              }`}
              title="Not helpful"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
