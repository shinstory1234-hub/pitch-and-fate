'use client';

import React, { useState } from 'react';
import { Award, Copy, RotateCcw, Trophy } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { POSITION_LABELS } from '@/engine/worldData';
import { RadarChart } from './RadarChart';

interface RetiredSummaryViewProps {
  state: CareerState;
  onStartNew: () => void;
}

export function RetiredSummaryView({ state, onStartNew }: RetiredSummaryViewProps) {
  const summary = state.summary!;
  const [copied, setCopied] = useState(false);

  const shareText = [
    `[PITCH & FATE 커리어 카드]`,
    `${state.name} (${state.position} · ${summary.grade}등급 · ${summary.careerScore.toLocaleString()}점)`,
    `칭호: ${summary.nicknames.join(' / ')}`,
    `통산 ${summary.totalApps}경기 · 최고 OVR ${summary.peakOvr} · 발롱도르 ${summary.ballonDors}회 · 우승 ${summary.totalTrophies}회`,
    `거쳐간 구단: ${summary.clubsPlayed.join(' → ')}`,
    `공유 코드: ${summary.shareCode}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="shell-container">
      <div className="sheet-elevated">
        <div
          style={{
            background: 'var(--bg-pitch-dark)',
            color: '#f7f5ef',
            borderRadius: '12px',
            padding: '26px 26px',
            marginBottom: 22,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 20,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="section-kicker" style={{ color: '#a8d5be' }}>
              CAREER RETIREMENT DOSSIER · {state.seedLabel} · {state.difficulty}
            </div>
            <h1 style={{ fontSize: '1.85rem', fontWeight: 900, marginTop: 6 }}>
              {summary.headline}
            </h1>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              {summary.nicknames.map((n) => (
                <span key={n} className="badge badge-amber">
                  {n}
                </span>
              ))}
              {state.scenario && (
                <span className={`badge ${state.scenario.status === 'COMPLETED' ? 'badge-green' : 'badge-red'}`}>
                  시나리오 {state.scenario.status === 'COMPLETED' ? '클리어!' : '실패'}
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              textAlign: 'center',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '12px',
              padding: '14px 24px',
              minWidth: 140,
            }}
          >
            <div style={{ fontSize: '0.74rem', opacity: 0.78 }}>FINAL GRADE</div>
            <div className="display-num" style={{ fontSize: '3rem', fontWeight: 800, color: '#f3c623', lineHeight: 1 }}>
              {summary.grade}
            </div>
            <div className="display-num" style={{ fontSize: '1rem', marginTop: 4 }}>
              {summary.careerScore.toLocaleString()} PTS
            </div>
          </div>
        </div>

        <div className="form-grid-2" style={{ marginBottom: 22 }}>
          <div className="sheet">
            <div className="sheet-header">
              <span className="sheet-title">통산 커리어 요약</span>
              <span className="badge badge-muted">
                {POSITION_LABELS[state.position]} ({state.position})
              </span>
            </div>
            <div className="stat-mini-grid" style={{ marginBottom: 14 }}>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">통산 출전</span>
                <span className="stat-mini-val">{summary.totalApps}</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">최고 OVR</span>
                <span className="stat-mini-val">{summary.peakOvr}</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">은퇴 자산</span>
                <span className="stat-mini-val">{state.wealth.toFixed(1)}억</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">통산 골</span>
                <span className="stat-mini-val">{summary.totalGoals}</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">통산 도움</span>
                <span className="stat-mini-val">{summary.totalAssists}</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">클린시트</span>
                <span className="stat-mini-val">{summary.totalCleanSheets}</span>
              </div>
            </div>

            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>커리어 여정</div>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
              {summary.clubsPlayed.join('  →  ')}
            </p>
          </div>

          <div className="sheet" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div className="section-kicker" style={{ marginBottom: 6 }}>FINAL ATTRIBUTES</div>
            <RadarChart position={state.position} stats={state.stats} size={220} />
          </div>
        </div>

        {/* Trophies & Awards */}
        <div className="form-grid-2" style={{ marginBottom: 22 }}>
          <div className="sheet">
            <div className="sheet-title" style={{ marginBottom: 10 }}>
              <Trophy size={16} color="#b46e09" /> 획득 트로피 ({state.trophies.length})
            </div>
            {state.trophies.length === 0 ? (
              <p style={{ fontSize: '0.83rem', color: 'var(--ink-tertiary)' }}>무관으로 커리어를 마감했습니다.</p>
            ) : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {state.trophies.map((t, i) => (
                  <span key={i} className="badge badge-amber">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="sheet">
            <div className="sheet-title" style={{ marginBottom: 10 }}>
              <Award size={16} color="#0e4d34" /> 개인 수상 ({state.awards.length})
            </div>
            {state.awards.length === 0 ? (
              <p style={{ fontSize: '0.83rem', color: 'var(--ink-tertiary)' }}>주요 개인 수상 기록이 없습니다.</p>
            ) : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {state.awards.map((a, i) => (
                  <span key={i} className="badge badge-green">
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button id="btn-copy-share" className="btn btn-secondary" onClick={handleCopy}>
            <Copy size={16} /> {copied ? '커리어 카드 텍스트 복사 완료!' : `커리어 카드 공유 복사 (${summary.shareCode})`}
          </button>
          <button id="btn-start-another" className="btn btn-primary" onClick={onStartNew}>
            <RotateCcw size={16} /> 새 커리어 도전하기
          </button>
        </div>
      </div>
    </div>
  );
}
