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
            fill={r === 1 ? '#f7f8fa' : 'none'}
            stroke={r === 1 ? '#e5e8eb' : '#e5e8eb'}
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
            stroke={isHi ? '#bddaff' : '#e5e8eb'}
            strokeWidth={isHi ? '1.3' : '1'}
          />
        );
      })}

      {/* Stat Polygon */}
      <polygon
        points={polyStr}
        fill="rgba(49,130,246,.2)"
        stroke="#256fd8"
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
            fill={isHi ? '#256fd8' : '#256fd8'}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        );
      })}

      {/* Labels with generous spacing so Korean text never clips */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const lp = getPoint(i, 1.32);
        const isHi = highlightIndices.includes(i);
        const val = values[i];
        const valColor = isHi ? '#256fd8' : val >= 80 ? '#256fd8' : '#191f28';
        return (
          <g key={i}>
            <text
              x={lp.x}
              y={lp.y - 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={isHi ? '#256fd8' : '#6b7684'}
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
