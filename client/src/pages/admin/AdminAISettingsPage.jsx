import React, { useEffect, useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import { adminAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminAISettingsPage() {
  const { showToast } = useToast();
  const [config, setConfig] = useState(null);
  const [keywordsText, setKeywordsText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminAPI
      .getAIConfig()
      .then(({ data }) => {
        setConfig(data.aiConfig);
        setKeywordsText((data.aiConfig.escalationRules?.escalateKeywords || []).join(', '));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        systemPrompt: config.systemPrompt,
        temperature: Number(config.temperature),
        retrievalThreshold: Number(config.retrievalThreshold),
        topK: Number(config.topK),
        defaultChunkSize: Number(config.defaultChunkSize),
        defaultChunkOverlap: Number(config.defaultChunkOverlap),
        escalationRules: {
          ...config.escalationRules,
          escalateKeywords: keywordsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      };
      const { data } = await adminAPI.updateAIConfig(payload);
      setConfig(data.aiConfig);
      showToast('AI configuration saved', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <DashboardLayout title="AI Settings & Escalation Rules" subtitle="Configure Gemini & RAG behavior">
        <div className="flex justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading AI settings...
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="AI Settings & Escalation Rules"
      subtitle="Customize system prompts, RAG retrieval thresholds, and human handoff policies."
    >
      <form onSubmit={handleSave} className="max-w-3xl space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Gemini Agent Prompt & Parameters</h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">System Prompt</label>
            <textarea
              rows={5}
              required
              value={config.systemPrompt}
              onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Temperature (0.0 – 1.0)
              </label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={config.temperature}
                onChange={(e) => setConfig({ ...config, temperature: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Retrieval Threshold (0.0 – 1.0)
              </label>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={config.retrievalThreshold}
                onChange={(e) => setConfig({ ...config, retrievalThreshold: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Top-K Chunks</label>
              <input
                type="number"
                min={1}
                max={15}
                value={config.topK}
                onChange={(e) => setConfig({ ...config, topK: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Escalation & Confirmation Rules</h2>

          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(config.escalationRules?.autoEscalateNegativeSentiment)}
              onChange={(e) =>
                setConfig({
                  ...config,
                  escalationRules: {
                    ...config.escalationRules,
                    autoEscalateNegativeSentiment: e.target.checked,
                  },
                })
              }
              className="rounded border-slate-300 text-indigo-600"
            />
            Suggest human escalation automatically when frustrated sentiment is detected
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(config.escalationRules?.requireConfirmationForActions)}
              onChange={(e) =>
                setConfig({
                  ...config,
                  escalationRules: {
                    ...config.escalationRules,
                    requireConfirmationForActions: e.target.checked,
                  },
                })
              }
              className="rounded border-slate-300 text-indigo-600"
            />
            Require explicit customer confirmation before creating tickets or escalating
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Escalation Trigger Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save AI Configuration
        </button>
      </form>
    </DashboardLayout>
  );
}
