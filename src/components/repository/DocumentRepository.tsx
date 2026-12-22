import React, { useState } from 'react';
import { AnalysisResult, DocumentDomain } from '../../types';
import { 
  Search, 
  Download, 
  Eye, 
  Check 
} from 'lucide-react';

interface DocumentRepositoryProps {
  documents: AnalysisResult[];
  onSelectDocument: (doc: AnalysisResult) => void;
}

export const DocumentRepository: React.FC<DocumentRepositoryProps> = ({
  documents,
  onSelectDocument
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [exportedFormat, setExportedFormat] = useState<string | null>(null);

  const domains: ('All' | DocumentDomain)[] = [
    'All',
    'Community Development',
    'Education',
    'Medical & Health',
    'Customer Support',
    'HR & Workplace',
    'Legal & Contract',
    'Banking & Finance',
    'Housing & Real Estate',
    'Travel & Transportation',
    'General Communication'
  ];

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch = 
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.detectedIntent.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.detectedEmotion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.hiddenEmotion.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDomain = selectedDomain === 'All' || doc.domain === selectedDomain;

    return matchesSearch && matchesDomain;
  });

  const exportAsJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredDocs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `sentientdoc_export_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setExportedFormat('JSON');
    setTimeout(() => setExportedFormat(null), 2500);
  };

  const exportAsCSV = () => {
    const headers = ['ID', 'Title', 'Domain', 'WordCount', 'DetectedEmotion', 'EmotionConfidence', 'HiddenEmotion', 'OverallTone', 'DetectedIntent', 'IntentConfidence', 'AnalyzedAt'];
    const rows = filteredDocs.map(d => [
      d.id,
      `"${d.title.replace(/"/g, '""')}"`,
      d.domain,
      d.wordCount,
      `"${d.detectedEmotion}"`,
      `${d.emotionConfidence}%`,
      `"${d.hiddenEmotion}"`,
      `"${d.overallTone}"`,
      `"${d.detectedIntent}"`,
      `${d.intentConfidence}%`,
      d.analyzedAt
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", encodeURI(csvContent));
    downloadAnchor.setAttribute("download", `sentientdoc_export_${Date.now()}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setExportedFormat('CSV');
    setTimeout(() => setExportedFormat(null), 2500);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              ANALYSIS ARCHIVE
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Document Analysis History
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportAsCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={exportAsJSON}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            {exportedFormat && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> {exportedFormat} Downloaded
              </span>
            )}
          </div>
        </div>

        {/* Search & Filter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mt-4">
          <div className="md:col-span-8 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, intent, or emotion..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-fuchsia-500 font-medium"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-fuchsia-500 font-medium"
            >
              {domains.map(d => (
                <option key={d} value={d}>Domain: {d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-5">Document Title</th>
                <th className="py-3.5 px-5">Detected Emotion</th>
                <th className="py-3.5 px-5">Hidden Emotion</th>
                <th className="py-3.5 px-5">Detected Intent</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDocs.map((doc) => (
                <tr
                  key={doc.id}
                  onClick={() => onSelectDocument(doc)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                >
                  <td className="py-4 px-5">
                    <div className="font-bold text-slate-900 dark:text-white group-hover:text-fuchsia-600 dark:group-hover:text-fuchsia-400 transition-colors line-clamp-1">
                      {doc.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      <span className="text-purple-600 dark:text-purple-400 font-semibold">{doc.domain}</span>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{doc.wordCount} words</span>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{doc.analyzedAt}</span>
                    </div>
                  </td>

                  <td className="py-4 px-5">
                    <span className="inline-block bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60 font-semibold px-2.5 py-0.5 rounded-full text-xs">
                      {doc.detectedEmotion}
                    </span>
                    <div className="text-[10px] text-slate-400 font-mono mt-1">
                      {doc.emotionConfidence}% confidence
                    </div>
                  </td>

                  <td className="py-4 px-5">
                    <span className="inline-block bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60 font-semibold px-2.5 py-0.5 rounded-full text-xs">
                      {doc.hiddenEmotion}
                    </span>
                  </td>

                  <td className="py-4 px-5">
                    <span className="inline-block bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800/60 font-bold px-2.5 py-0.5 rounded-full text-xs">
                      {doc.detectedIntent}
                    </span>
                    <div className="text-[10px] text-slate-400 font-mono mt-1">
                      {doc.intentConfidence}% confidence
                    </div>
                  </td>

                  <td className="py-4 px-5 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDocument(doc);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-fuchsia-600 hover:text-white dark:hover:bg-fuchsia-600 rounded-lg transition-colors whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
