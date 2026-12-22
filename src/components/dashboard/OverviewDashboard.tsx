import React, { useState } from 'react';
import { AnalysisResult } from '../../types';
import { 
  ENGAGEMENT_TRENDS, 
  HIDDEN_EMOTIONS_DISTRIBUTION, 
  INTENT_DISTRIBUTION 
} from '../../data/mockData';
import { 
  ArrowUpRight, 
  ArrowRight, 
  Eye, 
  TrendingUp, 
  Activity, 
  Clock, 
  CheckCircle2 
} from 'lucide-react';

interface OverviewDashboardProps {
  onSelectDocument: (doc: AnalysisResult) => void;
  recentDocuments: AnalysisResult[];
  onNavigateToAnalyzer: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  onSelectDocument,
  recentDocuments,
  onNavigateToAnalyzer
}) => {
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  const trendData = ENGAGEMENT_TRENDS;
  const width = 800;
  const height = 240;
  const paddingX = 55;
  const paddingY = 35;
  const effectiveWidth = width - paddingX * 2;
  const effectiveHeight = height - paddingY * 2;

  const maxVal = Math.max(...trendData.map(d => d.documentsAnalyzed));
  const maxScale = Math.ceil(maxVal / 100) * 100;

  const docPoints = trendData.map((d, i) => {
    const x = paddingX + (i / (trendData.length - 1)) * effectiveWidth;
    const y = height - paddingY - (d.documentsAnalyzed / maxScale) * effectiveHeight;
    return { x, y, data: d, index: i };
  });

  const emotionPoints = trendData.map((d, i) => {
    const x = paddingX + (i / (trendData.length - 1)) * effectiveWidth;
    const y = height - paddingY - (d.hiddenEmotionsDetected / maxScale) * effectiveHeight;
    return { x, y, data: d, index: i };
  });

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpx1 = p0.x + (p1.x - p0.x) / 2;
      const cpy1 = p0.y;
      const cpx2 = p0.x + (p1.x - p0.x) / 2;
      const cpy2 = p1.y;
      d += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const docLine = buildSmoothPath(docPoints);
  const docArea = `${docLine} L ${docPoints[docPoints.length - 1].x} ${height - paddingY} L ${docPoints[0].x} ${height - paddingY} Z`;

  const emotionLine = buildSmoothPath(emotionPoints);
  const emotionArea = `${emotionLine} L ${emotionPoints[emotionPoints.length - 1].x} ${height - paddingY} L ${emotionPoints[0].x} ${height - paddingY} Z`;

  const activeHover = hoveredPointIndex !== null ? trendData[hoveredPointIndex] : null;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            TOTAL DOCUMENTS ANALYZED
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white tracking-tight mt-1 tabular-nums">
            14,820
          </div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-semibold">
            <ArrowUpRight className="w-4 h-4" />
            <span>+18.4%</span>
            <span className="text-slate-400 font-normal">this month</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            HIDDEN EMOTION RATE
          </div>
          <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 tracking-tight mt-1 tabular-nums">
            38.6%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            1 in 2.6 docs conceal latent emotions
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            ESCALATION PREVENTION
          </div>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 tracking-tight mt-1 tabular-nums">
            94.2%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Averted via proactive response
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            READING TIME SAVED
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 tracking-tight mt-1 tabular-nums">
            3,420 hrs
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Average 42s vs 18.5m per document
          </div>
        </div>
      </div>

      {/* Main Longitudinal Trend Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              LONGITUDINAL TELEMETRY
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Document Ingestion vs Hidden Emotions Flagged
            </h3>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-600 dark:bg-purple-400" />
              <span className="text-slate-700 dark:text-slate-300">Total Analyzed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-rose-400" />
              <span className="text-slate-700 dark:text-slate-300">Hidden Emotions Found</span>
            </div>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="relative mt-4 w-full overflow-hidden">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none overflow-visible">
            <defs>
              <linearGradient id="docGradLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9333ea" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#9333ea" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="emotionGradLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            {[0, 0.33, 0.66, 1].map((ratio) => {
              const yVal = height - paddingY - ratio * effectiveHeight;
              const label = Math.round(ratio * maxScale);
              return (
                <g key={ratio}>
                  <line
                    x1={paddingX}
                    y1={yVal}
                    x2={width - paddingX}
                    y2={yVal}
                    stroke="#e2e8f0"
                    className="dark:stroke-slate-800"
                    strokeWidth="1"
                  />
                  <text
                    x={paddingX - 10}
                    y={yVal + 3}
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="monospace"
                    textAnchor="end"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            <path d={docArea} fill="url(#docGradLight)" />
            <path d={emotionArea} fill="url(#emotionGradLight)" />

            <path d={docLine} fill="none" stroke="#9333ea" className="dark:stroke-purple-400" strokeWidth="2.5" />
            <path d={emotionLine} fill="none" stroke="#f43f5e" className="dark:stroke-rose-400" strokeWidth="2.5" />

            {docPoints.map((pt, i) => {
              const isHovered = hoveredPointIndex === i;
              const emPt = emotionPoints[i];
              return (
                <g
                  key={i}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredPointIndex(i)}
                  onMouseLeave={() => setHoveredPointIndex(null)}
                >
                  {isHovered && (
                    <line
                      x1={pt.x}
                      y1={paddingY}
                      x2={pt.x}
                      y2={height - paddingY}
                      stroke="#94a3b8"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5 : 3.5}
                    fill="#ffffff"
                    stroke="#9333ea"
                    strokeWidth={isHovered ? 3 : 2}
                  />
                  <circle
                    cx={emPt.x}
                    cy={emPt.y}
                    r={isHovered ? 5 : 3.5}
                    fill="#ffffff"
                    stroke="#f43f5e"
                    strokeWidth={isHovered ? 3 : 2}
                  />
                  <text
                    x={pt.x}
                    y={height - paddingY + 16}
                    fill={isHovered ? '#0f172a' : '#94a3b8'}
                    className="dark:fill-slate-400"
                    fontSize="10"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {pt.data.date}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {activeHover && (
          <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs font-mono">
            <span className="text-slate-800 dark:text-white font-bold">{activeHover.date}, 2026</span>
            <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300">
              <span>Analyzed: <strong className="text-purple-600 dark:text-purple-400 tabular-nums">{activeHover.documentsAnalyzed}</strong></span>
              <span>Hidden Emotions: <strong className="text-rose-600 dark:text-rose-400 tabular-nums">{activeHover.hiddenEmotionsDetected}</strong></span>
              <span>Time Saved: <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">{Math.round(activeHover.timeSavedMinutes / 60)}h</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* 2 Cards: Hidden Emotions & Intent Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              CORPUS BREAKDOWN
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Hidden Emotion Breakdown
            </h3>
          </div>

          <div className="mt-4 space-y-3">
            {HIDDEN_EMOTIONS_DISTRIBUTION.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">{item.emotion}</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300 font-bold tabular-nums">
                    {item.percentage}% ({item.count.toLocaleString()})
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              INTENT MAPPING
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Contextual Intent Distribution
            </h3>
          </div>

          <div className="mt-4 space-y-3">
            {INTENT_DISTRIBUTION.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">{item.intent}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-purple-700 dark:text-purple-400 font-bold tabular-nums">
                      {item.percentage}%
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      item.risk === 'critical' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}>
                      {item.risk}
                    </span>
                  </div>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-purple-600 dark:bg-purple-500 rounded-full"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Engagement Metrics */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
        <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            USER ENGAGEMENT METRICS
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
            Operational Throughput & Resolution Efficiency
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Empathetic Response Adoption</div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">81.4%</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">Dispatched into email & support replies</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Mean Turnaround Speed</div>
            <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1 tabular-nums">1.2 sec</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">From upload to full psychological parse</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Early De-escalation Success</div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">91.8%</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">Averted ombudsman and formal claims</div>
          </div>
        </div>
      </div>
    </div>
  );
};
