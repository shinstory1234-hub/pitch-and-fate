'use client';

import React from 'react';
import { Position, Stats } from '@/engine/types';
import { getStatLabels, statsToArray } from '@/engine/worldData';

interface RadarChartProps {
  position: Position;
  stats: Stats;
  size?: number;
}

export function RadarChart({ position, stats, size = 210 }: RadarChartProps) {
  const labels = getStatLabels(position);
  const values = statsToArray(stats);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / 6 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * pct,
      y: cy + Math.sin(angle) * radius * pct,
    };
  };

  const rings = [0.33, 0.66, 1.0];
  const statPoints = values.map((val, i) => getPoint(i, Math.max(0.15, val / 99)));
  const polyStr = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="선수 능력치 육각형 차트"
      style={{ display: 'block', margin: '0 auto' }}
    >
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
            fill="none"
            stroke="rgba(20,28,24,0.12)"
            strokeWidth="1"
          />
        );
      })}

      {[0, 1, 2, 3, 4, 5].map((i) => {
        const end = getPoint(i, 1);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke="rgba(20,28,24,0.1)"
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={polyStr}
        fill="rgba(14, 77, 52, 0.22)"
        stroke="#0e4d34"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {statPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.4" fill="#0e4d34" stroke="#fcfbf7" strokeWidth="1.2" />
      ))}

      {[0, 1, 2, 3, 4, 5].map((i) => {
        const lp = getPoint(i, 1.24);
        return (
          <g key={i}>
            <text
              x={lp.x}
              y={lp.y - 3}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill="#43514a"
            >
              {labels[i]}
            </text>
            <text
              x={lp.x}
              y={lp.y + 10}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="800"
              fill="#141c18"
            >
              {values[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
