import React from 'react';

const VARIANT_MAP = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  waiting_customer: 'bg-purple-50 text-purple-700 border-purple-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',

  ai_active: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  waiting_human: 'bg-amber-50 text-amber-700 border-amber-200',
  agent_active: 'bg-cyan-50 text-cyan-700 border-cyan-200',

  low: 'bg-slate-100 text-slate-700 border-slate-200',
  medium: 'bg-blue-50 text-blue-700 border-blue-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  urgent: 'bg-rose-50 text-rose-700 border-rose-200',

  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  negative: 'bg-orange-50 text-orange-700 border-orange-200',
  frustrated: 'bg-rose-50 text-rose-700 border-rose-200',

  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',

  shipped: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',

  admin: 'bg-violet-50 text-violet-700 border-violet-200',
  agent: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  customer: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function Badge({ value, label }) {
  const key = String(value || 'neutral').toLowerCase();
  const classes = VARIANT_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const display = label || String(value || '').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${classes}`}
    >
      {display}
    </span>
  );
}
