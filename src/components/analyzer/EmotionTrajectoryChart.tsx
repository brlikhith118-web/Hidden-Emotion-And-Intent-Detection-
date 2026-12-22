import React, { useState } from 'react';
import { TrajectoryPhase } from '../../types';
import { Quote } from 'lucide-react';

interface EmotionTrajectoryChartProps {
  phases: TrajectoryPhase[];
}

export const EmotionTrajectoryChart: React.FC<EmotionTrajectoryChartProps> = ({ phases }) => {
  const [selectedPhaseIndex, setSelectedPhaseIndex] = useState<number>(2);

  const width = 800;
  const height = 240;
  const paddingX = 70;
  const paddingY = 40;
  const effectiveWidth = width - paddingX * 2;
  const effectiveHeight = height - paddingY * 2;
  const zeroY = paddingY + effectiveHeight / 2;

  const points = phases.map((p, index) => {
    const ratio = phases.length > 1 ? index / (phases.length - 1) : 0.5;
    const x = paddingX + ratio * effectiveWidth;
    const y = zeroY - (p.sentimentScore * (effectiveHeight / 2) * 0.85);
    return { x, y, phase: p, index };
  });

  let pathD = '';
  if (points.length > 0) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpx1 = p0.x + (p1.x - p0.x) / 2;
      const cpy1 = p0.y;
      const cpx2 = p0.x + (p1.x - p0.x) / 2;
      const cpy2 = p1.y;
      pathD += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${p1.x} ${p1.y}`;
    }
  }

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - paddingY + 10} L ${points[0].x} ${height - paddingY + 10} Z`;
  const selectedPhase = phases[selectedPhaseIndex] || phases[0];

  return (
    <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">CHRONOLOGICAL NLP TRAJECTORY</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-xs text-fuchsia-600 dark:text-fuchsia-400 font-medium">4 Temporal Phases</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
            Multi-Phase Emotional Shift & Sentiment Arc
          </h3>
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800 self-start sm:self-auto shadow-2xs">
          {phases.map((p, idx) => (
            <button
              key={p.phase}
              onClick={() => setSelectedPhaseIndex(idx)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedPhaseIndex === idx 
                  ? 'bg-fuchsia-600 text-white shadow-xs font-semibold' 
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {p.phase}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Trajectory Visualization */}
      <div className="relative mt-4 w-full overflow-hidden">
        <svg 
          viewBox={`0 0 ${width} ${height}`} 
          className="w-full h-auto overflow-visible select-none"
        >
          <defs>
            <linearGradient id="trajGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c026d3" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#c026d3" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="strokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="40%" stopColor="#f59e0b" />
              <stop offset="70%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>

          {/* Grid lines & zero baseline */}
          <line 
            x1={paddingX - 20} 
            y1={zeroY} 
            x2={width - paddingX + 20} 
            y2={zeroY} 
            stroke="#cbd5e1" 
            className="dark:stroke-slate-700"
            strokeDasharray="4 4" 
            strokeWidth="1" 
          />
          <text 
            x={paddingX - 30} 
            y={zeroY + 4} 
            fill="#94a3b8" 
            fontSize="10" 
            fontFamily="monospace"
            textAnchor="end"
          >
            0.0
          </text>
          <text 
            x={paddingX - 30} 
            y={paddingY + 8} 
            fill="#10b981" 
            fontSize="10" 
            fontFamily="monospace"
            textAnchor="end"
          >
            +1.0
          </text>
          <text 
            x={paddingX - 30} 
            y={height - paddingY + 4} 
            fill="#ef4444" 
            fontSize="10" 
            fontFamily="monospace"
            textAnchor="end"
          >
            -1.0
          </text>

          <path d={areaD} fill="url(#trajGrad)" />
          <path 
            d={pathD} 
            fill="none" 
            stroke="url(#strokeGrad)" 
            strokeWidth="3" 
            strokeLinecap="round" 
          />

          {points.map((pt) => {
            const isSelected = selectedPhaseIndex === pt.index;
            return (
              <g 
                key={pt.phase.phase} 
                className="cursor-pointer"
                onClick={() => setSelectedPhaseIndex(pt.index)}
              >
                <line 
                  x1={pt.x} 
                  y1={zeroY} 
                  x2={pt.x} 
                  y2={pt.y} 
                  stroke={isSelected ? '#c026d3' : '#94a3b8'} 
                  strokeWidth="1" 
                  strokeDasharray="2 2" 
                />
                <circle 
                  cx={pt.x} 
                  cy={pt.y} 
                  r={isSelected ? 7 : 4.5} 
                  fill="#ffffff" 
                  stroke={isSelected ? '#c026d3' : (pt.phase.sentimentScore >= 0 ? '#10b981' : '#ef4444')} 
                  strokeWidth={isSelected ? 3 : 2} 
                />
                <text 
                  x={pt.x} 
                  y={height - 12} 
                  fill={isSelected ? '#0f172a' : '#64748b'} 
                  className="dark:fill-slate-300"
                  fontSize="11" 
                  fontWeight={isSelected ? '700' : '500'}
                  textAnchor="middle"
                >
                  {pt.phase.phase}
                </text>
                <text 
                  x={pt.x} 
                  y={pt.y - 12} 
                  fill={pt.phase.sentimentScore >= 0 ? '#059669' : '#dc2626'} 
                  fontSize="10" 
                  fontFamily="monospace"
                  textAnchor="middle"
                  fontWeight="600"
                >
                  {pt.phase.sentimentScore > 0 ? `+${pt.phase.sentimentScore.toFixed(2)}` : pt.phase.sentimentScore.toFixed(2)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* All Emotions Timeline Cards (Showing all emotions chronologically) */}
      <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">
          Chronological Emotions Timeline
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {phases.map((p, idx) => {
            const isPos = p.sentimentScore >= 0;
            const isSelected = selectedPhaseIndex === idx;
            return (
              <div
                key={p.phase}
                onClick={() => setSelectedPhaseIndex(idx)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white dark:bg-slate-950 border-fuchsia-500 shadow-sm ring-1 ring-fuchsia-500/30'
                    : 'bg-white/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span className="font-bold text-fuchsia-600 dark:text-fuchsia-400">PHASE {idx + 1}</span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    isPos ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  }`}>
                    {p.sentimentScore > 0 ? `+${p.sentimentScore.toFixed(2)}` : p.sentimentScore.toFixed(2)}
                  </span>
                </div>

                <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                  {p.phase}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {p.label}
                </div>

                {/* Emotion Badge */}
                <div className="mt-2.5">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Felt Emotion:
                  </div>
                  <div className={`mt-0.5 inline-block text-xs font-bold px-2 py-0.5 rounded-md ${
                    isPos
                      ? 'bg-emerald-100/70 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100/70 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                  }`}>
                    {p.dominantEmotion}
                  </div>
                </div>

                {/* Intensity */}
                <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono">
                  <span>Intensity:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">{p.intensity}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Phase Detail Box */}
      <div className="mt-4 p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-fuchsia-600 dark:text-fuchsia-400 font-mono">
              SELECTED: {selectedPhase.phase.toUpperCase()}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-xs text-slate-800 dark:text-slate-200 font-semibold">
              {selectedPhase.label}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
            <div>
              Emotion in this phase: <strong className="text-slate-900 dark:text-slate-100 font-semibold">{selectedPhase.dominantEmotion}</strong>
            </div>
            <div>
              Intensity: <span className="text-fuchsia-600 dark:text-fuchsia-400 font-semibold tabular-nums">{selectedPhase.intensity}%</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          <Quote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <p className="italic font-serif">
            "{selectedPhase.excerpt}"
          </p>
        </div>
        {selectedPhase.causeOrShiftReason && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            <strong className="text-slate-800 dark:text-slate-200">Transition / Cause Note:</strong> {selectedPhase.causeOrShiftReason}
            {selectedPhase.objectiveShifted && (
              <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-fuchsia-100 dark:bg-fuchsia-950/60 text-fuchsia-700 dark:text-fuchsia-300 text-[10px] font-semibold">
                Action / Request Shift
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

