import React, { useState } from 'react';
import { AnalysisResult } from '../../types';
import { analyzeDocument } from '../../services/nlpEngine';
import { analyzeTextWithBackend } from '../../services/backendClient';
import { extractTextFromFile } from '../../utils/fileExtractor';
import { EmotionAndIntentResults } from './EmotionAndIntentResults';
import { EmotionTrajectoryChart } from './EmotionTrajectoryChart';
import { HiddenVsExpressedCard } from './HiddenVsExpressedCard';
import { EmotionCauseCard } from './EmotionCauseCard';
import { ResponseRecommendationEngine } from './ResponseRecommendationEngine';
import { 
  FileUp, 
  Sparkles, 
  FileText, 
  Upload, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp,
  X,
  FileCheck2,
  Inbox
} from 'lucide-react';

interface DocumentAnalyzerProps {
  currentAnalysis: AnalysisResult | null;
  onAnalysisComplete: (result: AnalysisResult | null) => void;
  onSaveToRepository: (result: AnalysisResult) => void;
  onClearAnalysis?: () => void;
}

export const DocumentAnalyzer: React.FC<DocumentAnalyzerProps> = ({
  currentAnalysis,
  onAnalysisComplete,
  onSaveToRepository
}) => {
  const [inputMode, setInputMode] = useState<'upload' | 'manual'>('upload');
  const [inputText, setInputText] = useState<string>('');
  const [inputTitle, setInputTitle] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [fileSizeLabel, setFileSizeLabel] = useState<string>('');
  const [isExtractingFile, setIsExtractingFile] = useState<boolean>(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const handleProcessFile = async (file: File) => {
    setIsExtractingFile(true);
    setExtractError(null);
    setInputText('');
    setUploadedFileName('');
    onAnalysisComplete(null); // Clear stale previous analysis results immediately
    try {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setFileSizeLabel(`${sizeMb} MB`);
      const { text, fileName } = await extractTextFromFile(file);
      setInputText(text);
      setInputTitle(fileName.replace(/\.[^/.]+$/, ''));
      setUploadedFileName(fileName);
      setIsSaved(false);
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to read file. Please ensure it is a valid PDF, DOCX, or text file.');
      setInputText('');
      setUploadedFileName('');
      setFileSizeLabel('');
    } finally {
      setIsExtractingFile(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleClear = () => {
    setInputText('');
    setInputTitle('');
    setUploadedFileName('');
    setFileSizeLabel('');
    setExtractError(null);
    onAnalysisComplete(null);
    setIsSaved(false);
  };

  const handleRunAnalysis = async () => {
    if (!inputText.trim()) return;
    setIsAnalyzing(true);
    setIsSaved(false);
    onAnalysisComplete(null);

    try {
      const result = await analyzeTextWithBackend(inputText, inputTitle);
      onAnalysisComplete(result);
      onSaveToRepository(result);
      setIsSaved(true);
    } catch {
      // Isolated in-browser NLP pipeline for offline or unauthenticated mode.
      const result = analyzeDocument(inputText, inputTitle, uploadedFileName || undefined);
      onAnalysisComplete(result);
      onSaveToRepository(result);
      setIsSaved(true);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const wordCount = inputText.trim() ? inputText.trim().split(/\s+/).filter(Boolean).length : 0;
  const activeResult = currentAnalysis;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Ingestion Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              DOCUMENT INGESTION
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Hidden Emotion & Intent Extraction Workspace
            </h1>
          </div>

          {/* Toggle between Upload and Manual */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto">
            <button
              onClick={() => setInputMode('upload')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'upload'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Upload PDF / Doc
            </button>
            <button
              onClick={() => setInputMode('manual')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'manual'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Manual Entry
            </button>
          </div>
        </div>

        {/* Ingestion UI (Without quick test cases) */}
        <div className="mt-4 space-y-3">
          {inputMode === 'upload' ? (
            <div className="space-y-3">
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                dragActive 
                  ? 'border-fuchsia-500 bg-fuchsia-50/30 dark:bg-fuchsia-950/20' 
                  : uploadedFileName 
                    ? 'border-emerald-400 dark:border-emerald-600/60 bg-emerald-50/30 dark:bg-emerald-950/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40'
              }`}
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-3">
                {uploadedFileName ? <FileCheck2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> : <FileUp className="w-6 h-6" />}
              </div>

              {uploadedFileName ? (
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{uploadedFileName}</span>
                    <button
                      onClick={handleClear}
                      className="p-1 text-slate-400 hover:text-rose-500 rounded transition-colors"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {wordCount.toLocaleString()} words extracted ({fileSizeLabel}) · Ready for analysis
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {isExtractingFile ? 'Extracting document text...' : 'Drag and drop your PDF, DOCX, DOC, or TXT document'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Upload long-form documents (medical reports, grievance letters, complaints, legal notices, or feedback)
                  </p>
                  <div className="mt-4">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-fuchsia-600 hover:bg-fuchsia-500 rounded-xl transition-colors shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Choose PDF / DOCX File</span>
                      <input
                        type="file"
                        accept=".pdf,.docx,.doc,.txt"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </>
              )}
            </div>
            {extractError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
                <span>{extractError}</span>
                <button
                  onClick={() => setExtractError(null)}
                  className="p-1 hover:text-rose-900 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                value={inputTitle}
                onChange={(e) => setInputTitle(e.target.value)}
                placeholder="Document Title (e.g., Clinical Consultation Note, Customer Complaint)"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-fuchsia-500 font-medium"
              />
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={6}
                placeholder="Type or paste the narrative text here (can be a short entry of 4-5+ words or a full document)..."
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed focus:outline-none focus:border-fuchsia-500 transition-colors font-sans"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
                <span>
                  {inputMode === 'manual' && (
                    wordCount === 0 ? (
                      <span className="text-slate-500 dark:text-slate-400">Manual entry accepted (can be 4-5+ words or a complete document).</span>
                    ) : wordCount < 4 ? (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">Please enter at least 4-5 words for accurate analysis ({wordCount}/4 words).</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">✓ Ready for analysis ({wordCount} words entered).</span>
                    )
                  )}
                </span>
                <span className="font-mono">{wordCount} words</span>
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono">{wordCount.toLocaleString()} words</span>
              {wordCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Estimated read: ~{Math.max(0.5, Number((wordCount / 200).toFixed(1)))} min</span>
                </>
              )}
            </div>

            <button
              onClick={handleRunAnalysis}
              disabled={isAnalyzing || !inputText.trim() || (inputMode === 'manual' && wordCount < 4)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-fuchsia-600 hover:bg-fuchsia-700 rounded-xl transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isAnalyzing ? 'Extracting Hidden Emotion & Intent...' : 'Analyze Emotion & Intent'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Emotion & Intent Output (Only shown after user uploads and analyzes!) */}
      {activeResult ? (
        <div className="space-y-6">
          <EmotionAndIntentResults result={activeResult} />

          {/* Hidden vs Expressed Emotion Comparison & Semantic Contradiction */}
          <HiddenVsExpressedCard data={activeResult.hiddenVsExpressed} />

          {/* Traceable Emotion Cause Detection */}
          <EmotionCauseCard data={activeResult.emotionCause} />

          {/* Full Chronological Trajectory Arc */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors space-y-6">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                DOCUMENT EMOTION FLOW &amp; WORKFLOW ANALYSIS
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
                Timeline Trajectory Arc
              </h2>
            </div>

            <EmotionTrajectoryChart phases={activeResult.trajectory} />
          </div>

          {/* Context-Aware Response Recommendation Engine */}
          <ResponseRecommendationEngine data={activeResult.responseRecommendations} />
        </div>
      ) : (
        /* Empty State before uploading or analyzing */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center shadow-xs transition-colors">
          <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No Document Analyzed Yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
            Upload your PDF, DOCX, DOC, or TXT file above (or type text under Manual Entry), then click <strong className="text-fuchsia-600 dark:text-fuchsia-400">Analyze Emotion & Intent</strong> to reveal the psychological emotion analysis and contextual intent.
          </p>
        </div>
      )}
    </div>
  );
};
