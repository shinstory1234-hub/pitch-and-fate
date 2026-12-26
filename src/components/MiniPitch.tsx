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
  playerColor = '#16a34a',
  opponentColor = '#dc2626',
}: MiniPitchProps) {
  const playerDot = dots.find((d) => d.kind === 'PLAYER');
  const ballDot = dots.find((d) => d.kind === 'BALL');

  const toCoords = (d: MatchPitchDot) => ({
    x: 18 + (d.x / 100) * 384,
    y: 16 + (d.y / 100) * 198,
  });

  const pCoords = playerDot ? toCoords(playerDot) : null;
  const bCoords = ballDot ? toCoords(ballDot) : null;

  return (
    <div
      style={{
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        background: '#0d3b24',
        boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
      }}
    >
      <svg
        viewBox="0 0 420 230"
        width="100%"
        style={{ display: 'block', maxHeight: '240px' }}
        role="img"
        aria-label="빅매치 2D 전술 상황판"
      >
        <defs>
          <radialGradient id="pitchFloodlight" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.34)" />
          </radialGradient>
        </defs>

        {/* Turf Stripes */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <rect
            key={i}
            x={i * 42}
            y={0}
            width={42}
            height={230}
            fill={i % 2 === 0 ? '#155433' : '#11482b'}
          />
        ))}

        {/* Stadium Floodlight Vignette */}
        <rect x="0" y="0" width="420" height="230" fill="url(#pitchFloodlight)" />

        {/* Pitch Outer Lines */}
        <rect
          x="16"
          y="14"
          width="388"
          height="202"
          fill="none"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="1.5"
        />

        {/* Center Line & Circle */}
        <line x1="210" y1="14" x2="210" y2="216" stroke="rgba(255,255,255,0.62)" strokeWidth="1.4" />
        <circle cx="210" cy="115" r="30" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="1.4" />
        <circle cx="210" cy="115" r="2.6" fill="rgba(255,255,255,0.85)" />

        {/* Goals */}
        <rect x="7" y="96" width="9" height="38" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.8)" strokeWidth="1.4" />
        <rect x="404" y="96" width="9" height="38" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.8)" strokeWidth="1.4" />

        {/* Left Penalty Box & Arc */}
        <rect x="16" y="55" width="58" height="120" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <rect x="16" y="84" width="20" height="62" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <circle cx="56" cy="115" r="2" fill="rgba(255,255,255,0.75)" />
        <path d="M 74 92 A 26 26 0 0 1 74 138" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="1.3" />

        {/* Right Penalty Box & Arc */}
        <rect x="346" y="55" width="58" height="120" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <rect x="384" y="84" width="20" height="62" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" />
        <circle cx="364" cy="115" r="2" fill="rgba(255,255,255,0.75)" />
        <path d="M 346 92 A 26 26 0 0 0 346 138" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="1.3" />

        {/* Attack Direction Indicator */}
        <rect x="150" y="19" width="120" height="16" rx="8" fill="rgba(0,0,0,0.42)" />
        <text x="210" y="30.5" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="rgba(255,255,255,0.86)">
          공격 방향 ───▶
        </text>

        {/* Dashed Sightline between Player and Ball */}
        {pCoords && bCoords && (
          <line
            x1={pCoords.x}
            y1={pCoords.y}
            x2={bCoords.x}
            y2={bCoords.y}
            stroke="rgba(250, 204, 21, 0.55)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Dots */}
        {dots.map((d) => {
          let { x: px, y: py } = toCoords(d);

          if (d.kind === 'BALL' && pCoords) {
            const dist = Math.hypot(px - pCoords.x, py - pCoords.y);
            if (dist < 17) {
              px = Math.min(396, pCoords.x + 15);
              py = Math.min(208, pCoords.y + 8);
            }
          }

          if (d.kind === 'BALL') {
            return (
              <g key={d.id} style={{ transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}>
                <circle cx={px} cy={py} r="7.5" fill="rgba(255,255,255,0.22)" />
                <circle cx={px} cy={py} r="5.2" fill="#ffffff" stroke="#09120e" strokeWidth="1.6" />
                <circle cx={px} cy={py} r="1.8" fill="#09120e" />
              </g>
            );
          }

          if (d.kind === 'PLAYER') {
            return (
              <g key={d.id}>
                <circle cx={px} cy={py} r="17" fill="rgba(250, 204, 21, 0.22)" />
                <circle cx={px} cy={py} r="12.5" fill="rgba(250, 204, 21, 0.32)" />
                <circle cx={px} cy={py} r="10.5" fill="#facc15" stroke="#09120e" strokeWidth="2.2" />
                <text
                  x={px}
                  y={py + 3.4}
                  textAnchor="middle"
                  fontSize="8.2"
                  fontWeight="900"
                  fill="#09120e"
                >
                  ME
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
                r="9.6"
                fill={isAlly ? playerColor : opponentColor}
                stroke="#ffffff"
                strokeWidth="1.8"
              />
              {d.label && (
                <text
                  x={px}
                  y={py + 3}
                  textAnchor="middle"
                  fontSize="7.4"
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
