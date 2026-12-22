import React, { useState } from 'react';
import { EmotionCauseAnalysis } from '../../types';
import { Quote, Flame, Layers, ChevronDown, ChevronUp, Sparkles, Crosshair } from 'lucide-react';

interface EmotionCauseCardProps {
  data?: EmotionCauseAnalysis;
}

export const EmotionCauseCard: React.FC<EmotionCauseCardProps> = ({ data }) => {
  const [showSentenceBreakdown, setShowSentenceBreakdown] = useState<boolean>(false);

  if (!data) return null;

  const getIntensityBadge = (intensity: string) => {
    switch (intensity) {
      case 'Critical':
        return 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800';
      case 'High':
        return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800';
      case 'Moderate':
        return 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Crosshair className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Emotion Cause Detection
              </h2>
              <span className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Document-Traceable
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Extracts causal triggers and verbatim evidence strictly from the current document
            </p>
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
        <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-900 dark:text-white">Causal Explanation: </span>
          <span>{data.detailedReasoning}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-2.5 px-4 w-1/4">Analysis Dimension</th>
              <th className="py-2.5 px-4 w-3/4">Extracted Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
            <tr>
              <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">Emotion</td>
              <td className="py-3 px-4">
                <span className="inline-block bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60 rounded-full px-3 py-0.5 text-xs font-bold">
                  {data.detectedEmotion}
                </span>
              </td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">Cause</td>
              <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{data.cause}</td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">Trigger</td>
              <td className="py-3 px-4 text-slate-800 dark:text-slate-200 font-medium">{data.trigger}</td>
            </tr>
            <tr className="bg-amber-50/30 dark:bg-amber-950/10">
              <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                <Quote className="w-3.5 h-3.5 text-amber-500" />
                <span>Evidence</span>
              </td>
              <td className="py-3 px-4 font-mono text-xs text-amber-900 dark:text-amber-200 font-semibold italic">
                {data.evidence}
              </td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">Intensity</td>
              <td className="py-3 px-4">
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${getIntensityBadge(data.intensity)}`}>
                  <Flame className="w-3 h-3" />
                  <span>{data.intensity}</span>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {data.sentenceBreakdown && data.sentenceBreakdown.length > 0 && (
        <div className="pt-1">
          <button
            onClick={() => setShowSentenceBreakdown(!showSentenceBreakdown)}
            className="flex items-center justify-between w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Sentence-Level Causal &amp; Signal Breakdown ({data.sentenceBreakdown.length} sentences)</span>
            </div>
            {showSentenceBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSentenceBreakdown && (
            <div className="mt-2.5 space-y-2">
              {data.sentenceBreakdown.map((item, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border text-xs leading-relaxed ${
                    item.isTrigger
                      ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60'
                      : item.isCause
                      ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800/60'
                      : 'bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-slate-400">Sentence #{idx + 1} · {item.emotionLabel}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {item.detectedSignal}
                    </span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 italic">"{item.sentence}"</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
