'use client';

import React, { useState } from 'react';
import { Award, Check, ChevronDown, Copy, Trophy } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { ARCHETYPE_META } from '@/engine/livingWorld';
import { POSITION_LABELS } from '@/engine/worldData';
import { CareerGrowthChart } from './CareerGrowthChart';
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
    `소속 구단: ${summary.clubsPlayed.join(' → ')}`,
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
    <div className="shell-container stage-enter">
      {/* Legend Hero Banner */}
      <div className="hero-banner retired-hero">
        <div>
          <div className="section-kicker" style={{ color: '#256fd8' }}>
            {state.history.length}시즌　{{ PRO: '프로', WORLD_CLASS: '월드클래스', HARDCORE: '하드코어' }[state.difficulty] ?? state.difficulty}
          </div>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', fontWeight: 730, marginTop: 6, color: '#191f28' }}>
            {state.name}의 커리어
          </h1>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <span className="badge badge-muted">
              {POSITION_LABELS[state.position]} ({state.position})
            </span>
            {state.growthArchetype && (
              <span className="badge badge-blue">
                숨겨진 재능: {ARCHETYPE_META[state.growthArchetype].name}
              </span>
            )}
            {state.nationalTeam && state.nationalTeam.caps > 0 && (
              <span className="badge badge-green">
                A매치 {state.nationalTeam.caps}경기 {state.nationalTeam.goals}골
              </span>
            )}
            {summary.nicknames.map((n) => (
              <span key={n} className="badge badge-gold">
                {n}
              </span>
            ))}
            {state.scenario && (
              <span className={`badge ${state.scenario.status === 'COMPLETED' ? 'badge-green' : 'badge-red'}`}>
                시나리오 {state.scenario.status === 'COMPLETED' ? '클리어' : '실패'}
              </span>
            )}
          </div>
        </div>

        <div className="ovr-shield gold" style={{ padding: '16px 26px', minWidth: 148 }}>
          <span className="ovr-shield-lbl" style={{ marginTop: 0, marginBottom: 4 }}>최종 등급</span>
          <span className="ovr-shield-val" style={{ fontSize: '3.2rem' }}>{summary.grade}</span>
          <span className="display-num" style={{ fontSize: '1.05rem', fontWeight: 650, color: '#191f28', marginTop: 4 }}>
            {summary.careerScore.toLocaleString()}점
          </span>
        </div>
      </div>

      {/* Career Numbers & Final Radar */}
      <details className="sheet more" style={{marginBottom:16}}>
        <summary>점수와 등급 기준 <ChevronDown size={18}/></summary>
        <p>커리어 코드　{summary.shareCode}</p>
        <p>최고 OVR × 14, 출전 × 2.2, 수상 × 260, 우승 × 320, 발롱도르 추가 1,200점, 시나리오 성공 900점</p>
        <p>공격수는 골당 7점과 도움당 5점, 미드필더는 골당 8점과 도움당 9점, 수비수와 골키퍼는 무실점 경기당 16점을 더합니다. 난이도 배율은 프로 1배, 월드클래스 1.15배, 하드코어 1.45배입니다.</p>
        <p>S+ 9,700점 / S 7,400점 / A+ 5,700점 / A 4,250점 / B 2,900점 / C 1,550점 / 그 미만 D. 발롱도르 1회는 최소 S, 2회 이상은 S+입니다.</p>
      </details>
      <div className="form-grid-2" style={{ marginBottom: 20 }}>
        <div className="sheet-elevated">
          <div className="sheet-header">
            <span className="sheet-title">통산 기록</span>
            <span className="badge badge-green num">은퇴 자산 {state.wealth.toFixed(1)}억</span>
          </div>
          <div className="stat-mini-grid" style={{ marginBottom: 18 }}>
            <div className="stat-mini-cell">
              <span className="stat-mini-label">통산 출전</span>
              <span className="stat-mini-val">{summary.totalApps}</span>
            </div>
            <div className="stat-mini-cell">
              <span className="stat-mini-label">최고 OVR</span>
              <span className="stat-mini-val" style={{ color: '#256fd8' }}>{summary.peakOvr}</span>
            </div>
            <div className="stat-mini-cell">
              <span className="stat-mini-label">총 우승</span>
              <span className="stat-mini-val" style={{ color: '#256fd8' }}>{summary.totalTrophies}</span>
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

          <div className="section-kicker" style={{ marginBottom: 8 }}>소속 구단</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {summary.clubsPlayed.map((c, idx) => (
              <React.Fragment key={`${c}-${idx}`}>
                <span className="badge badge-muted">{c}</span>
                {idx < summary.clubsPlayed.length - 1 && (
                  <span style={{ color: 'var(--ink-tertiary)', fontSize: '0.825rem' }}>→</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="sheet-elevated" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="section-kicker" style={{ marginBottom: 8 }}>최종 능력치</div>
          <RadarChart position={state.position} stats={state.stats} size={255} />
        </div>
      </div>

      {/* Full Career Growth & Rival Trajectory Chart */}
      {state.history.length >= 2 && (
        <div className="sheet-elevated" style={{ marginBottom: 20 }}>
          <CareerGrowthChart
            history={state.history}
            playerName={state.name}
            rivalName={state.rival?.name}
            height={260}
          />
        </div>
      )}

      {/* Trophy Cabinet & Personal Awards */}
      <div className="form-grid-2" style={{ marginBottom: 22 }}>
        <div className="sheet">
          <div className="sheet-title" style={{ marginBottom: 12 }}>
            <Trophy size={17} color="#256fd8" /> 획득 트로피 ({state.trophies.length})
          </div>
          {state.trophies.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)' }}>무관으로 커리어를 마감했습니다.</p>
          ) : (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {state.trophies.map((t, i) => (
                <span key={i} className="badge badge-gold">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="sheet">
          <div className="sheet-title" style={{ marginBottom: 12 }}>
            <Award size={17} color="#256fd8" /> 개인 수상 ({state.awards.length})
          </div>
          {state.awards.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)' }}>주요 개인 수상 기록이 없습니다.</p>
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

      <div className="retired-actions">
        <button id="btn-copy-share" className="btn btn-secondary btn-lg" onClick={handleCopy}>
          {copied ? <Check size={17} color="#256fd8" /> : <Copy size={17} />}
          {copied ? '복사했어요' : '기록 복사'}
        </button>
        <button id="btn-start-another" className="btn btn-primary btn-lg" onClick={onStartNew}>
          새 커리어 시작
        </button>
      </div>
    </div>
  );
}
