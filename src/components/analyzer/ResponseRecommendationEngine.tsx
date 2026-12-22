import React, { useState } from 'react';
import { ContextualResponseRecommendations } from '../../types';
import {
  Bot,
  Copy,
  Check,
  Sparkles,
  ShieldAlert,
  HeartHandshake,
  Briefcase,
  HelpCircle,
  Scale,
  Flame,
  ArrowRight
} from 'lucide-react';

interface ResponseRecommendationEngineProps {
  data?: ContextualResponseRecommendations;
}

export const ResponseRecommendationEngine: React.FC<ResponseRecommendationEngineProps> = ({ data }) => {
  const [activeCategory, setActiveCategory] = useState<string>('Empathetic');
  const [copiedCategory, setCopiedCategory] = useState<string | null>(null);

  if (!data || !data.recommendations || data.recommendations.length === 0) return null;

  const activeRec = data.recommendations.find(r => r.category === activeCategory) || data.recommendations[0];

  const handleCopy = (text: string, category: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCategory(category);
    setTimeout(() => setCopiedCategory(null), 2000);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Professional':
        return <Briefcase className="w-3.5 h-3.5" />;
      case 'Empathetic':
        return <HeartHandshake className="w-3.5 h-3.5" />;
      case 'Conflict Resolution':
        return <Scale className="w-3.5 h-3.5" />;
      case 'Escalation':
        return <ShieldAlert className="w-3.5 h-3.5" />;
      case 'Clarification':
        return <HelpCircle className="w-3.5 h-3.5" />;
      default:
        return <Sparkles className="w-3.5 h-3.5" />;
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-purple-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                AI Context-Aware Response Recommendation Engine
              </h2>
              <span className="bg-fuchsia-100 dark:bg-fuchsia-950/60 text-fuchsia-700 dark:text-fuchsia-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Multi-Strategy
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tailors recommendations to detected emotion, cause, intensity, and contextual intent
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-fuchsia-500" />
          <span>Detected Situation Context</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase block font-semibold">Emotion</span>
            <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5" title={data.situationSummary.emotion}>
              {data.situationSummary.emotion}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase block font-semibold">Intent</span>
            <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5" title={data.situationSummary.intent}>
              {data.situationSummary.intent}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase block font-semibold">Intensity</span>
            <span className={`inline-flex items-center gap-1 font-bold text-xs mt-0.5 ${
              data.situationSummary.emotionalIntensity === 'Critical' ? 'text-rose-600' : 'text-amber-600 dark:text-amber-400'
            }`}>
              <Flame className="w-3 h-3" />
              <span>{data.situationSummary.emotionalIntensity}</span>
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase block font-semibold">Main Cause</span>
            <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5" title={data.situationSummary.mainCause}>
              {data.situationSummary.mainCause}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-1 border-b border-slate-100 dark:border-slate-800 pb-3">
        {data.recommendations.map((rec) => {
          const isActive = rec.category === activeCategory;
          return (
            <button
              key={rec.category}
              onClick={() => setActiveCategory(rec.category)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-fuchsia-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {getCategoryIcon(rec.category)}
              <span>{rec.category}</span>
            </button>
          );
        })}
      </div>

      {activeRec && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {getCategoryIcon(activeRec.category)}
                <span>{activeRec.title}</span>
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Strategy Tone: <strong className="text-fuchsia-600 dark:text-fuchsia-400">{activeRec.tonePill}</strong>
              </span>
            </div>

            <button
              onClick={() => handleCopy(activeRec.responseScript, activeRec.category)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shadow-2xs cursor-pointer self-start sm:self-auto"
            >
              {copiedCategory === activeRec.category ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Response</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-fuchsia-50/50 via-purple-50/30 to-indigo-50/50 dark:from-fuchsia-950/20 dark:via-purple-950/20 dark:to-indigo-950/20 border border-fuchsia-200/80 dark:border-fuchsia-900/50 shadow-2xs">
            <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed font-sans italic">
              "{activeRec.responseScript}"
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Strategy Rationale</span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{activeRec.rationale}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Suggested Next Step</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed flex items-center gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 text-fuchsia-500 shrink-0" />
                <span>{activeRec.suggestedAction}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
