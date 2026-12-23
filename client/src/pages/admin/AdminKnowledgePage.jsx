import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Search, FileText, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import { knowledgeAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminKnowledgePage() {
  const { showToast } = useToast();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [file, setFile] = useState(null);
  const [chunkSize, setChunkSize] = useState(800);
  const [chunkOverlap, setChunkOverlap] = useState(150);
  const [uploading, setUploading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const loadDocuments = () => {
    setLoading(true);
    knowledgeAPI
      .list()
      .then(({ data }) => setDocuments(data.documents || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('chunkSize', String(chunkSize));
      formData.append('chunkOverlap', String(chunkOverlap));
      const { data } = await knowledgeAPI.upload(formData);
      setDocuments((prev) => [data.document, ...prev]);
      setFile(null);
      e.target.reset();
      showToast(
        `Indexed ${data.document.originalName} (${data.document.chunkCount} chunks in Qdrant)`,
        'success'
      );
    } catch (err) {
      showToast(err.response?.data?.error || 'Upload & indexing failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id, name) => {
    try {
      await knowledgeAPI.delete(id);
      setDocuments((prev) => prev.filter((d) => d._id !== id));
      showToast(`Deleted ${name}`, 'info');
    } catch (err) {
      showToast(err.response?.data?.error || 'Delete failed', 'error');
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data } = await knowledgeAPI.search({ query: searchQuery, topK: 4 });
      setSearchResults(data.results || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'Semantic search failed', 'error');
    } finally {
      setSearching(false);
    }
  };

  return (
    <DashboardLayout
      title="Knowledge-Base Management (RAG)"
      subtitle="Upload PDF, DOCX, or TXT documentation to chunk, embed with Gemini, and store in Qdrant."
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Upload & Index Document</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Document (PDF, DOCX, TXT)
              </label>
              <input
                type="file"
                accept=".pdf,.docx,.txt"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Chunk Size (chars)
              </label>
              <input
                type="number"
                min={200}
                max={4000}
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Chunk Overlap (chars)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={uploading || !file}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {uploading ? 'Extracting & Embedding...' : 'Upload & Index in Qdrant'}
          </button>
        </form>

        {/* Semantic Search Test */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Test RAG Retrieval</h2>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Test semantic query..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={searching}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </button>
          </form>
          {searchResults && (
            <div className="space-y-2 max-h-44 overflow-y-auto pt-1">
              {searchResults.length === 0 ? (
                <p className="text-xs text-slate-500">No chunks exceeded the similarity threshold.</p>
              ) : (
                searchResults.map((r, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex justify-between font-medium text-slate-800">
                      <span>{r.filename}</span>
                      <span className="text-indigo-600">{Math.round(r.score * 100)}%</span>
                    </div>
                    <p className="mt-1 text-slate-600 line-clamp-2">{r.text}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Document Table */}
      {loading ? (
        <div className="flex justify-center py-12 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading documents...
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No knowledge documents uploaded"
          description="Upload company policies, FAQs, or product guides so SupportAI can cite them."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Document</th>
                <th className="px-5 py-3.5 font-medium">Type</th>
                <th className="px-5 py-3.5 font-medium">Chunks</th>
                <th className="px-5 py-3.5 font-medium">Config</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.map((doc) => (
                <tr key={doc._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4 font-medium text-slate-900">
                    {doc.originalName}
                    {doc.errorMessage && (
                      <p className="text-xs text-rose-600 mt-0.5">{doc.errorMessage}</p>
                    )}
                  </td>
                  <td className="px-5 py-4 uppercase text-xs font-semibold text-slate-600">
                    {doc.fileType}
                  </td>
                  <td className="px-5 py-4 text-slate-700">{doc.chunkCount}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {doc.chunkSize} / {doc.chunkOverlap}
                  </td>
                  <td className="px-5 py-4">
                    <Badge value={doc.processingStatus} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => handleDelete(doc._id, doc.originalName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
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
