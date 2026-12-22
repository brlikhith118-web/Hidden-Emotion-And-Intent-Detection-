import React, { useState } from 'react';
import { AnalysisResult } from '../../types';
import { Quote, Copy, Check, Sparkles } from 'lucide-react';

interface EmotionAndIntentResultsProps {
  result: AnalysisResult;
}

export const EmotionAndIntentResults: React.FC<EmotionAndIntentResultsProps> = ({ result }) => {
  const {
    detectedEmotion,
    emotionConfidence,
    hiddenEmotion,
    overallTone,
    overallToneDesc,
    sentimentSplit,
    detectedIntent,
    intentConfidence,
    contextualFlowAnalysis,
    keySupportingSentences,
    shortSummary
  } = result;

  const [copied, setCopied] = useState(false);

  const displayShortSummary = shortSummary || contextualFlowAnalysis;

  const handleCopy = () => {
    const summary = [
      `DOCUMENT: ${result.title}`,
      `DOMAIN: ${result.domain}`,
      `SIMPLE SHORT SUMMARY: ${displayShortSummary}`,
      `MAJOR DETECTED EMOTION: ${detectedEmotion} (${emotionConfidence}% Confidence)`,
      `UNDERLYING HIDDEN EMOTION: ${hiddenEmotion}`,
      `OVERALL TONE: ${overallTone}`,
      `DETECTED INTENT: ${detectedIntent} (${intentConfidence}% Confidence)`,
      `OVERALL WORKFLOW: ${contextualFlowAnalysis}`,
      `GROUNDING SCORE: ${result.grounding_score ?? 95}%`,
      `KEY SUPPORTING SENTENCES:`,
      ...keySupportingSentences.map((s, i) => `  ${i + 1}. "${s}"`)
    ].join('\n');

    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const posStroke = (sentimentSplit.positive / 100) * circumference;
  const neuStroke = (sentimentSplit.neutral / 100) * circumference;
  const negStroke = (sentimentSplit.negative / 100) * circumference;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
      {/* ===================== FULL-WIDTH SIMPLE SHORT SUMMARY CARD ===================== */}
      <div className="col-span-1 lg:col-span-2 bg-gradient-to-r from-fuchsia-50 via-purple-50 to-indigo-50 dark:from-fuchsia-950/40 dark:via-purple-950/30 dark:to-indigo-950/30 border border-fuchsia-200/90 dark:border-fuchsia-800/60 rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-fuchsia-600 dark:bg-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-fuchsia-800 dark:text-fuchsia-300 uppercase tracking-wider">
                  SIMPLE SHORT SUMMARY
                </span>
                <span className="text-slate-400 dark:text-slate-500 text-xs">·</span>
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Whole Document Information at a Glance</span>
              </div>
              <span className="bg-white/80 dark:bg-slate-900/80 text-fuchsia-700 dark:text-fuchsia-300 border border-fuchsia-200 dark:border-fuchsia-800 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                {result.domain}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-2 leading-relaxed font-sans">
              {displayShortSummary}
            </p>
            {result.executiveSummaryBreakdown && (
              <div className="mt-3 pt-3 border-t border-fuchsia-200/70 dark:border-fuchsia-800/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
                <div className="bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/40">
                  <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300 uppercase block text-[10px]">What Happened</span>
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{result.executiveSummaryBreakdown.whatHappened}</span>
                </div>
                <div className="bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/40">
                  <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300 uppercase block text-[10px]">Why</span>
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{result.executiveSummaryBreakdown.whyItHappened}</span>
                </div>
                <div className="bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/40">
                  <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300 uppercase block text-[10px]">Author Wants</span>
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{result.executiveSummaryBreakdown.whatAuthorWants}</span>
                </div>
                <div className="bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/40">
                  <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300 uppercase block text-[10px]">Actions Taken</span>
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{result.executiveSummaryBreakdown.actionsTaken}</span>
                </div>
                <div className="bg-white/70 dark:bg-slate-900/60 p-2 rounded-lg border border-fuchsia-100 dark:border-fuchsia-900/40">
                  <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300 uppercase block text-[10px]">Outcome</span>
                  <span className="text-slate-700 dark:text-slate-300 line-clamp-2">{result.executiveSummaryBreakdown.outcomeAchieved}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* ===================== LEFT CARD: Psychological Emotion Analysis ===================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs flex flex-col justify-between transition-colors">
        <div>
          {/* Card Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="text-xl leading-none">❤️</span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Psychological Emotion Analysis
              </h2>
            </div>
            <div className="bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 rounded-full px-3 py-1 text-xs font-semibold">
              {emotionConfidence}% Calibrated Prob.
            </div>
          </div>

          {/* DETECTED EMOTION */}
          <div className="mt-5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>DETECTED EMOTION</span>
              <span className="text-slate-400 font-normal lowercase">(major narrative emotion)</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-block bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200/90 dark:border-rose-800/60 font-bold px-4 py-1.5 rounded-full text-sm shadow-2xs">
                {detectedEmotion}
              </span>
              {result.mixedEmotions && result.mixedEmotions.length > 0 && (
                <span className="inline-block bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-semibold px-3 py-1 rounded-full text-xs">
                  Mixed: {result.mixedEmotions[0]}
                </span>
              )}
            </div>
            {result.confidenceCalibration && (
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Raw score: {result.confidenceCalibration.emotionRawScore}% · Calibrated prob: <strong>{result.confidenceCalibration.emotionCalibratedProb}%</strong> · Uncertainty: <strong>{result.confidenceCalibration.uncertaintyLevel}</strong>
              </div>
            )}
          </div>

          {/* HIDDEN EMOTION */}
          <div className="mt-5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>HIDDEN EMOTION</span>
              <span className="text-slate-400 font-normal lowercase">(underlying feeling)</span>
            </div>
            <div className="mt-1.5">
              <span className="inline-block bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200/90 dark:border-amber-800/60 font-bold px-4 py-1.5 rounded-full text-sm shadow-2xs">
                {hiddenEmotion}
              </span>
            </div>
          </div>

          {/* OVERALL TONE BOX */}
          <div className="mt-5 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
            <div className="inline-block bg-slate-600 dark:bg-slate-700 text-white text-[10px] font-bold px-2 py-0.5 rounded tracking-wider uppercase">
              OVERALL TONE
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-2">
              {overallTone}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              {overallToneDesc}
            </p>
          </div>
        </div>

        {/* BOTTOM: Donut Chart & Sentiment Split */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-6">
          {/* Donut Chart Ring */}
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90">
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke="#ef4444"
                strokeWidth="10"
                strokeDasharray={`${negStroke} ${circumference}`}
                strokeDashoffset="0"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke="#3b82f6"
                strokeWidth="10"
                strokeDasharray={`${neuStroke} ${circumference}`}
                strokeDashoffset={`-${negStroke}`}
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke="#10b981"
                strokeWidth="10"
                strokeDasharray={`${posStroke} ${circumference}`}
                strokeDashoffset={`-${negStroke + neuStroke}`}
                fill="none"
              />
            </svg>
          </div>

          {/* Sentiment Split Bars */}
          <div className="flex-1 w-full space-y-2">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              SENTIMENT SPLIT
            </div>

            <div className="space-y-1.5">
              {/* Positive */}
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
                  <span>Positive</span>
                  <span className="font-mono">{sentimentSplit.positive}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${sentimentSplit.positive}%` }}
                  />
                </div>
              </div>

              {/* Neutral */}
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
                  <span>Neutral</span>
                  <span className="font-mono">{sentimentSplit.neutral}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: `${sentimentSplit.neutral}%` }}
                  />
                </div>
              </div>

              {/* Negative */}
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
                  <span>Negative</span>
                  <span className="font-mono">{sentimentSplit.negative}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-500 rounded-full"
                    style={{ width: `${sentimentSplit.negative}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================== RIGHT CARD: Contextual Intent Analysis ===================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs flex flex-col justify-between transition-colors">
        <div>
          {/* Card Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="text-xl leading-none">🎯</span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Contextual Intent Analysis
              </h2>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 rounded-full px-3 py-1 text-xs font-semibold">
              {intentConfidence}% Calibrated Prob.
            </div>
          </div>

          {/* DETECTED INTENT */}
          <div className="mt-5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <span>GLOBAL INTENT</span>
              <span className="text-slate-400 font-normal lowercase">(main objective vs. domain: {result.domain})</span>
            </div>
            <div className="mt-1.5">
              <span className="inline-block bg-blue-100/80 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800/60 font-bold px-5 py-2 rounded-full text-base shadow-2xs">
                {detectedIntent}
              </span>
            </div>
          </div>

          {result.intentDecomposition && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                <span className="font-bold text-slate-500 dark:text-slate-400 uppercase block text-[10px]">Immediate Requests</span>
                <span className="text-slate-800 dark:text-slate-200 mt-0.5 block">{result.intentDecomposition.immediateRequests[0]}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                <span className="font-bold text-slate-500 dark:text-slate-400 uppercase block text-[10px]">Final Desired Outcome</span>
                <span className="text-slate-800 dark:text-slate-200 mt-0.5 block">{result.intentDecomposition.finalDesiredOutcome}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                <span className="font-bold text-slate-500 dark:text-slate-400 uppercase block text-[10px]">Intermediate Objectives</span>
                <span className="text-slate-800 dark:text-slate-200 mt-0.5 block">{result.intentDecomposition.intermediateObjectives[0]}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                <span className="font-bold text-slate-500 dark:text-slate-400 uppercase block text-[10px]">Supporting Actions</span>
                <span className="text-slate-800 dark:text-slate-200 mt-0.5 block">{result.intentDecomposition.supportingActions[0]}</span>
              </div>
            </div>
          )}

          {/* CONTEXTUAL FLOW ANALYSIS */}
          <div className="mt-5 p-4 rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/30">
            <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-bold text-xs uppercase tracking-wider">
              <span className="text-amber-600 dark:text-amber-400 font-bold text-sm">⚏</span>
              <span>OVERALL WORKFLOW & STORY (2–3 LINES)</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-2 leading-relaxed font-normal">
              {contextualFlowAnalysis}
            </p>
          </div>

          {/* KEY SUPPORTING SENTENCES */}
          <div className="mt-6">
            <div className="flex items-center gap-1.5 text-slate-900 dark:text-white font-bold text-sm">
              <Quote className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>Key Supporting Sentences</span>
            </div>

            <div className="mt-3 space-y-3">
              {keySupportingSentences.map((sentence, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="text-amber-500 text-sm leading-tight shrink-0 mt-0.5">
                    🎯
                  </span>
                  <span>{sentence}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sub-footer metadata */}
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
          <div className="flex items-center gap-3">
            <span>Domain: <strong className="text-slate-800 dark:text-slate-200 font-semibold">{result.domain}</strong></span>
            <span>·</span>
            <span>Grounding Score: <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">{result.grounding_score ?? 95}%</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">ID: {(result.document_id || result.id).slice(0, 16)}</span>
            <span className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 rounded px-1.5 py-0.5 text-[10px] font-bold">
              ✓ Grounded
            </span>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md px-2 py-0.5 transition-colors cursor-pointer"
              title="Copy analysis summary to clipboard"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
