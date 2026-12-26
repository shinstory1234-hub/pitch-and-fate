'use client';

import React from 'react';
import { Position, Stats } from '@/engine/types';
import { getStatLabels, statsToArray } from '@/engine/worldData';

interface RadarChartProps {
  position: Position;
  stats: Stats;
  size?: number;
  highlightIndices?: number[];
}

export function RadarChart({
  position,
  stats,
  size = 240,
  highlightIndices = [],
}: RadarChartProps) {
  const labels = getStatLabels(position);
  const values = statsToArray(stats);
  const viewW = 280;
  const viewH = 248;
  const cx = viewW / 2;
  const cy = viewH / 2;
  const radius = 78;

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / 6 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * pct,
      y: cy + Math.sin(angle) * radius * pct,
    };
  };

  const rings = [0.25, 0.5, 0.75, 1.0];
  const statPoints = values.map((val, i) => getPoint(i, Math.max(0.16, val / 99)));
  const polyStr = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      width="100%"
      style={{ maxWidth: size, display: 'block', margin: '0 auto', overflow: 'visible' }}
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="선수 능력치 육각형 차트"
    >
      <defs>
        <radialGradient id="radarFillGrad" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#4ade80" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#16a34a" stopOpacity="0.18" />
        </radialGradient>
      </defs>

      {/* Concentric Hex Rings */}
      {rings.map((r) => {
        const pts = [0, 1, 2, 3, 4, 5]
          .map((i) => {
            const p = getPoint(i, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={r}
            points={pts}
            fill={r === 1 ? 'rgba(0, 0, 0, 0.22)' : 'none'}
            stroke={r === 1 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.08)'}
            strokeWidth="1"
          />
        );
      })}

      {/* Spokes */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const end = getPoint(i, 1);
        const isHi = highlightIndices.includes(i);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke={isHi ? 'rgba(250, 204, 21, 0.35)' : 'rgba(255, 255, 255, 0.08)'}
            strokeWidth={isHi ? '1.3' : '1'}
          />
        );
      })}

      {/* Stat Polygon */}
      <polygon
        points={polyStr}
        fill="url(#radarFillGrad)"
        stroke="#22c55e"
        strokeWidth="2.2"
        strokeLinejoin="round"
        style={{ transition: 'all 0.3s ease' }}
      />

      {/* Vertex Dots */}
      {statPoints.map((p, i) => {
        const isHi = highlightIndices.includes(i);
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={isHi ? '4.2' : '3.3'}
            fill={isHi ? '#facc15' : '#4ade80'}
            stroke="#0b110f"
            strokeWidth="1.5"
          />
        );
      })}

      {/* Labels with generous spacing so Korean text never clips */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const lp = getPoint(i, 1.32);
        const isHi = highlightIndices.includes(i);
        const val = values[i];
        const valColor = isHi ? '#facc15' : val >= 80 ? '#4ade80' : '#f2f6f4';
        return (
          <g key={i}>
            <text
              x={lp.x}
              y={lp.y - 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={isHi ? '#fde047' : '#a2b3ab'}
            >
              {labels[i]}
            </text>
            <text
              x={lp.x}
              y={lp.y + 12}
              textAnchor="middle"
              fontSize="13.5"
              fontWeight="800"
              fill={valColor}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {val}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
