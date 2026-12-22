import React from 'react';
import { HiddenVsExpressedEmotion } from '../../types';
import {
  Sparkles,
  HelpCircle,
  AlertTriangle,
  CheckCircle2,
  Quote,
  Flame,
  Eye,
  ShieldCheck
} from 'lucide-react';

interface HiddenVsExpressedCardProps {
  data?: HiddenVsExpressedEmotion;
}

export const HiddenVsExpressedCard: React.FC<HiddenVsExpressedCardProps> = ({ data }) => {
  if (!data) return null;

  const getIntensityBadge = (intensity: string) => {
    switch (intensity) {
      case 'Severe':
        return 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800';
      case 'High':
        return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800';
      case 'Moderate':
        return 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  const getConfidenceBadge = (confidence: string) => {
    switch (confidence) {
      case 'High':
        return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'Medium':
        return 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      default:
        return 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Hidden vs. Expressed Emotion Comparison
              </h2>
              <span className="bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Subtext &amp; Contradiction
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compares explicitly expressed sentiment with context-grounded behavioral subtext
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className={`text-[11px] font-semibold border px-2.5 py-0.5 rounded-full flex items-center gap-1 ${getConfidenceBadge(data.confidenceLevel)}`}>
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{data.confidenceLevel} Confidence ({data.calibratedConfidence}%)</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Expressed Emotion (Surface)
              </span>
              <span className="text-[10px] font-medium text-slate-400">Directly Stated</span>
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white">
              {data.expressedEmotion}
            </div>
            {data.expressedEvidence.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {data.expressedEvidence.map((sent, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 italic bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/70 dark:border-slate-800">
                    <Quote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>"{sent}"</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-wrap gap-1.5">
            {data.expressedKeywords.map((kw, i) => (
              <span key={i} className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-mono">
                {kw}
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/70 to-rose-50/40 dark:from-amber-950/20 dark:to-rose-950/20 border border-amber-200/80 dark:border-amber-800/50 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                Inferred Underlying State
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getIntensityBadge(data.emotionalIntensity)} flex items-center gap-0.5`}>
                <Flame className="w-2.5 h-2.5" />
                <span>{data.emotionalIntensity} Intensity</span>
              </span>
            </div>
            <div className="text-base font-bold text-amber-950 dark:text-amber-200">
              {data.possibleHiddenEmotion}
            </div>
            {data.hiddenEvidence.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {data.hiddenEvidence.map((sent, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-300 italic bg-white/80 dark:bg-slate-900/70 p-2 rounded-lg border border-amber-200/60 dark:border-amber-800/40">
                    <Quote className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span>"{sent}"</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-amber-200/60 dark:border-amber-800/60 flex items-center justify-between text-xs">
            <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Contradiction Check:</span>
            <span className={`font-semibold flex items-center gap-1 text-[11px] ${
              data.hasContradiction ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {data.hasContradiction ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{data.contradictionLabel}</span>
            </span>
          </div>
        </div>
      </div>

      <div className={`p-3.5 rounded-xl border space-y-1.5 ${
        data.hasContradiction
          ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-200/80 dark:border-purple-800/60'
          : 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-800/50'
      }`}>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <span>Semantic Contradiction Analysis: {data.contradictionLabel}</span>
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {data.contradictionAnalysis}
        </p>
      </div>

      <div className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
        <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
        <span className="leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-300">Interpretive Uncertainty Notice:</strong> {data.interpretationNote}
        </span>
      </div>
    </div>
  );
};
