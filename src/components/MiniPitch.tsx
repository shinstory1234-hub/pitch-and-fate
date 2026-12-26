'use client';

import React from 'react';
import { MatchPitchDot } from '@/engine/types';

interface MiniPitchProps {
  dots: MatchPitchDot[];
  playerColor?: string;
  opponentColor?: string;
}

export function MiniPitch({
  dots,
  playerColor = '#0e4d34',
  opponentColor = '#b2282f',
}: MiniPitchProps) {
  return (
    <div
      style={{
        borderRadius: '10px',
        overflow: 'hidden',
        border: '1px solid rgba(20,28,24,0.2)',
        background: '#185c3b',
      }}
    >
      <svg
        viewBox="0 0 400 220"
        width="100%"
        style={{ display: 'block', maxHeight: '215px' }}
        role="img"
        aria-label="빅매치 2D 전술 상황판"
      >
        {/* Turf Stripes */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect
            key={i}
            x={i * 50}
            y={0}
            width={50}
            height={220}
            fill={i % 2 === 0 ? '#1b6641' : '#175a38'}
          />
        ))}

        {/* Pitch Lines */}
        <rect x="12" y="10" width="376" height="200" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.6" />
        <line x1="200" y1="10" x2="200" y2="210" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" />
        <circle cx="200" cy="110" r="30" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" />
        <circle cx="200" cy="110" r="2.5" fill="rgba(255,255,255,0.8)" />

        {/* Left Penalty Area */}
        <rect x="12" y="52" width="58" height="116" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <rect x="12" y="82" width="20" height="56" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />

        {/* Right Penalty Area */}
        <rect x="330" y="52" width="58" height="116" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <rect x="368" y="82" width="20" height="56" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />

        {/* Attack Direction Hint */}
        <text x="200" y="24" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="rgba(255,255,255,0.65)">
          우리 골대 ←  공격 방향 → 상대 골대
        </text>

        {/* Dots */}
        {dots.map((d) => {
          const px = 14 + (d.x / 100) * 372;
          const py = 14 + (d.y / 100) * 192;

          if (d.kind === 'BALL') {
            return (
              <g key={d.id}>
                <circle cx={px} cy={py} r="5.5" fill="#ffffff" stroke="#111111" strokeWidth="1.5" />
                <circle cx={px} cy={py} r="1.8" fill="#111111" />
              </g>
            );
          }

          if (d.kind === 'PLAYER') {
            return (
              <g key={d.id}>
                <circle cx={px} cy={py} r="14" fill="rgba(246, 211, 79, 0.28)" />
                <circle cx={px} cy={py} r="10" fill="#f3c623" stroke="#141c18" strokeWidth="2" />
                <text
                  x={px}
                  y={py + 3.2}
                  textAnchor="middle"
                  fontSize="7.8"
                  fontWeight="900"
                  fill="#141c18"
                >
                  YOU
                </text>
              </g>
            );
          }

          const isAlly = d.kind === 'ALLY';
          return (
            <g key={d.id}>
              <circle
                cx={px}
                cy={py}
                r="8.8"
                fill={isAlly ? playerColor : opponentColor}
                stroke="#ffffff"
                strokeWidth="1.6"
              />
              {d.label && (
                <text
                  x={px}
                  y={py + 2.8}
                  textAnchor="middle"
                  fontSize="6.8"
                  fontWeight="800"
                  fill="#ffffff"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
