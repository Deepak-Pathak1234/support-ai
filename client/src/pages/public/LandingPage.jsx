import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  ShieldCheck,
  Database,
  Headphones,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  FileSearch,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();
  const dashboardPath = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'agent'
        ? '/agent'
        : '/customer'
    : '/login';

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-semibold tracking-tight">SupportAI</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium transition-colors"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium transition-colors"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-20 pb-24 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          Powered by Google Gemini, LangChain RAG & Qdrant Vector Search
        </div>
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight max-w-4xl mx-auto leading-[1.1]">
          Autonomous Customer Support Grounded in Your Real Business Data
        </h1>
        <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
          SupportAI resolves customer questions with cited company documentation, checks live
          MongoDB order statuses via verified tool calling, and seamlessly hands off complex cases to
          human agents.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-medium text-sm shadow-lg shadow-indigo-600/25 transition-all"
          >
            Start Free Customer Portal
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 font-medium text-sm transition-colors"
          >
            Explore Demo Dashboards
          </Link>
        </div>

        {/* Role highlights */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-4">
              <FileSearch className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold mb-2">Verified RAG Knowledge Base</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Upload PDF, DOCX, and TXT manuals. Chunks are embedded with Gemini and indexed in
              Qdrant with configurable thresholds and source citations.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center mb-4">
              <Database className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold mb-2">Zero-Hallucination Tool Calling</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Gemini calls scoped backend tools for order tracking, customer lookups, and ticket
              creation—requiring explicit confirmation before irreversible actions.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-4">
              <Headphones className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold mb-2">Human-in-the-Loop Escalation</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Automatic sentiment detection and one-click escalation route conversations to support
              agents with AI-generated summaries and internal notes.
            </p>
          </div>
        </div>

        <div className="mt-14 p-6 rounded-2xl bg-slate-900/50 border border-slate-800/80 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Role-Based Access Control
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Prompt Injection Defenses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-emerald-400" /> Full Ticket Lifecycle & SLA Analytics
          </span>
        </div>
      </section>
    </div>
  );
}
