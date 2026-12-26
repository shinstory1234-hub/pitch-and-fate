'use client';

import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Flame, ShieldAlert } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { MiniPitch } from './MiniPitch';

// Display-only normalization: raw engine probabilities can sum to 101-102%.
// Scale the four displayed values so the labels and bar always total 100%.
function normalizeProbDisplay(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const scaled = values.map((v) => (v / total) * 100);
  const floors = scaled.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  return floors;
}

interface ClutchMatchViewProps {
  state: CareerState;
  onChoose: (choiceId: string) => void;
  onFinish: () => void;
}

export function ClutchMatchView({ state, onChoose, onFinish }: ClutchMatchViewProps) {
  const match = state.activeClutchMatch!;
  const club = state.clubs[state.contract.clubId];
  const currentTurn = match.turns[match.currentTurnIndex];
  const latestOutcome = match.outcomes[match.outcomes.length - 1];

  return (
    <div className="sheet-elevated stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Broadcast Competition Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div className="section-kicker" style={{ color: '#f87171', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={13} /> 빅매치 · {match.competition}
          </div>
          <h2 style={{ fontSize: '1.28rem', fontWeight: 900, marginTop: 2, letterSpacing: '-0.02em' }}>
            {match.stageLabel}
          </h2>
        </div>

        {/* Turn Progress Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {[0, 1, 2].map((t) => {
            const done = t < match.outcomes.length;
            const active = !match.completed && t === match.currentTurnIndex;
            return (
              <span
                key={t}
                className={`badge ${active ? 'badge-gold' : done ? 'badge-green' : 'badge-muted'}`}
                style={{ minWidth: 52, justifyContent: 'center' }}
              >
                턴 {t + 1}
              </span>
            );
          })}
        </div>
      </div>

      {/* TV Broadcast Scoreboard */}
      <div className="scoreboard">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#ffffff' }}>
            {match.isInternational ? 'KOR' : club.shortName}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>
              {match.isInternational ? '대한민국 U23' : club.name}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>우리 팀</div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div className="score-digits">
            {match.scoreFor} : {match.scoreAgainst}
          </div>
          <span className="match-clock-pill">
            {match.completed ? '경기 종료' : `${currentTurn.minute}분 진행 중`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, textAlign: 'right' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>{match.opponentName}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
              평균 OVR {match.opponentStrength}
            </div>
          </div>
          <div className="club-crest" style={{ background: match.opponentColor, color: '#ffffff' }}>
            {match.opponentShort}
          </div>
        </div>
      </div>

      {/* Live Match Telemetry Strip */}
      <div
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 10,
          background: 'rgba(0, 0, 0, 0.24)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160 }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>체력</span>
          <div className="meter-track" style={{ width: 92 }}>
            <div
              className="meter-fill"
              style={{
                width: `${match.playerStamina}%`,
                background:
                  match.playerStamina < 35 ? '#ef4444' : match.playerStamina < 60 ? '#f59e0b' : '#22c55e',
              }}
            />
          </div>
          <strong className="num" style={{ fontSize: '0.82rem' }}>{match.playerStamina}%</strong>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="badge badge-blue display-num" style={{ fontSize: '0.85rem' }}>
            평점 {match.matchRating.toFixed(1)}
          </span>
          <span className="badge badge-muted num">
            골 {match.goals} · 도움 {match.assists} · 핵심 {match.keyActions}
          </span>
          {match.hasYellowCard && (
            <span className="badge badge-amber">
              <AlertTriangle size={12} /> 경고 1
            </span>
          )}
          {match.sentOff && (
            <span className="badge badge-red">
              <ShieldAlert size={12} /> 퇴장
            </span>
          )}
        </div>
      </div>

      {/* Latest Play Commentary Banner */}
      {latestOutcome && !match.completed && (
        <div
          key={latestOutcome.turnNumber}
          className={`diag-item stage-enter ${
            latestOutcome.resultType === 'RISK_TRIGGERED' || latestOutcome.resultType === 'FAIL'
              ? 'danger'
              : latestOutcome.resultType === 'SECONDARY'
                ? 'warn'
                : ''
          }`}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.9rem' }}>
              직전 턴 ({latestOutcome.minute}&apos;) · {latestOutcome.headline}
            </strong>
            <span
              className={`badge num ${latestOutcome.ratingDelta >= 0 ? 'badge-green' : 'badge-red'}`}
            >
              평점 {latestOutcome.ratingDelta >= 0 ? `+${latestOutcome.ratingDelta.toFixed(1)}` : latestOutcome.ratingDelta.toFixed(1)}
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
            {latestOutcome.detail}
          </p>
        </div>
      )}

      {/* 2D Mini Pitch */}
      {!match.completed && (
        <MiniPitch
          dots={currentTurn.pitchDots}
          playerColor={club.primaryColor}
          opponentColor={match.opponentColor}
        />
      )}

      {/* Active Turn Choices OR Full-Time Summary */}
      {!match.completed ? (
        <div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-gold display-num">{currentTurn.minute}&apos;</span>
              <h3 style={{ fontWeight: 900, fontSize: '1.08rem' }}>{currentTurn.situationTitle}</h3>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 5, lineHeight: 1.55 }}>
              {currentTurn.description}
            </p>
          </div>

          <div className="choice-grid">
            {currentTurn.choices.map((ch, idx) => {
              const rawFailProb = Math.max(0, 100 - ch.successProb - ch.secondaryProb - ch.riskProb);
              const [successProb, secondaryProb, failProb, riskProb] = normalizeProbDisplay([
                ch.successProb,
                ch.secondaryProb,
                rawFailProb,
                ch.riskProb,
              ]);
              const riskColor = ch.riskProb >= 15 ? '#ef4444' : '#f59e0b';
              return (
                <button
                  key={ch.id}
                  id={`clutch-choice-${idx}`}
                  className="choice-card"
                  onClick={() => onChoose(ch.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.98rem', color: '#ffffff' }}>{ch.label}</strong>
                    <span className="badge badge-muted">{ch.statLabel}</span>
                  </div>
                  <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                    {ch.subLabel}
                  </div>

                  {/* Full 100% Probability Bar */}
                  <div className="prob-bar" style={{ marginBottom: 8 }}>
                    <div style={{ width: `${successProb}%`, background: '#22c55e' }} />
                    <div style={{ width: `${secondaryProb}%`, background: '#38bdf8' }} />
                    {failProb > 0 && (
                      <div style={{ width: `${failProb}%`, background: 'rgba(148, 163, 184, 0.35)' }} />
                    )}
                    <div style={{ width: `${riskProb}%`, background: riskColor }} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: '0.74rem', fontWeight: 700 }}>
                    <span style={{ color: '#4ade80' }} className="num">
                      ● 성공 {successProb}%
                    </span>
                    <span style={{ color: '#7dd3fc' }} className="num">
                      ● 유지 {secondaryProb}%
                    </span>
                    {failProb > 0 && (
                      <span style={{ color: 'var(--ink-tertiary)' }} className="num">
                        ● 무산 {failProb}%
                      </span>
                    )}
                    <span style={{ color: ch.riskProb >= 15 ? '#f87171' : '#fbbf24' }} className="num">
                      ● 리스크 {riskProb}% ({ch.riskLabel})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Full Match Commentary Recap */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="section-kicker">턴별 경기 기록</div>
            {match.outcomes.map((o) => (
              <div
                key={o.turnNumber}
                className={`diag-item ${
                  o.resultType === 'RISK_TRIGGERED' || o.resultType === 'FAIL'
                    ? 'danger'
                    : o.resultType === 'SECONDARY'
                      ? 'warn'
                      : ''
                }`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.86rem' }}>
                  <span>
                    {o.minute}&apos; · {o.headline}
                  </span>
                  <span className="num">
                    평점 {o.ratingDelta >= 0 ? `+${o.ratingDelta.toFixed(1)}` : o.ratingDelta.toFixed(1)}
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{o.detail}</p>
              </div>
            ))}
          </div>

          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(22, 163, 74, 0.14)',
              border: '1px solid rgba(34, 197, 94, 0.35)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <CheckCircle2 size={20} color="#4ade80" />
              경기 종료 · 최종 스코어 {match.scoreFor}:{match.scoreAgainst} · 평점 {match.matchRating.toFixed(1)}
            </div>
            <button id="btn-finish-clutch" className="btn btn-primary" onClick={onFinish}>
              결과 반영하고 계속 <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
