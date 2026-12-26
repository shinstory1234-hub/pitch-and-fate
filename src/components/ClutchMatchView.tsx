'use client';

import React from 'react';
import { AlertTriangle, FastForward, ShieldAlert } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { MiniPitch } from './MiniPitch';

interface ClutchMatchViewProps {
  state: CareerState;
  onChoose: (choiceId: string) => void;
  onQuickSim?: () => void;
  onFinish: () => void;
}

const STYLE_META = {
  SAFE: { label: '안정 · 팀플레이', cls: 'style-safe' },
  CLUTCH: { label: '승부수 · 에이스', cls: 'style-clutch' },
  GAMBLE: { label: '도박 · 쇼맨십', cls: 'style-gamble' },
} as const;

export function ClutchMatchView({ state, onChoose, onQuickSim, onFinish }: ClutchMatchViewProps) {
  const match = state.activeClutchMatch!;
  const club = state.clubs[state.contract.clubId];
  const currentTurn = match.turns[match.currentTurnIndex];
  const latestOutcome = match.outcomes[match.outcomes.length - 1];

  return (
    <div className="sheet-elevated stage-enter live-game" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="match-title">
        <div>
          <h2>
            {match.competition} · {match.stageLabel}
          </h2>
          {match.stakesText && (
            <p style={{ fontSize: '0.84rem', color: 'var(--pitch-bright)', fontWeight: 600, marginTop: 4 }}>
              {match.stakesText}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>{match.completed ? '경기 종료' : `${match.currentTurnIndex + 1} / ${match.turns.length} 장면`}</span>
          {!match.completed && onQuickSim && (
            <button
              id="btn-quick-sim-clutch"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onQuickSim}
            >
              <FastForward size={14} /> 바로 결과
            </button>
          )}
        </div>
      </div>

      {/* Broadcast Scoreboard */}
      <div className="scoreboard">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#fff' }}>
            {match.isInternational ? 'KOR' : club.shortName}
          </div>
          <div>
            <div style={{ fontWeight: 680, fontSize: '1rem' }}>
              {match.isInternational ? '대한민국 U23' : club.name}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>우리 팀</div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div className="score-digits">
            {match.scoreFor} : {match.scoreAgainst}
          </div>
          <span className="match-clock-pill">
            {match.completed ? '경기 종료' : `${currentTurn.minute}분`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, textAlign: 'right' }}>
          <div>
            <div style={{ fontWeight: 680, fontSize: '1rem' }}>{match.opponentName}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              평균 OVR {match.opponentStrength}
            </div>
          </div>
          <div className="club-crest" style={{ background: match.opponentColor, color: '#fff' }}>
            {match.opponentShort}
          </div>
        </div>
      </div>

      {/* Live Telemetry */}
      <div
        className="telemetry"
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 12,
          background: '#f7f8fa',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 150 }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>체력</span>
          <div className="meter-track" style={{ width: 88 }}>
            <div
              className="meter-fill"
              style={{
                width: `${match.playerStamina}%`,
                background:
                  match.playerStamina < 35 ? '#d7374d' : match.playerStamina < 60 ? '#b6570a' : '#256fd8',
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
            {state.positionGroup === 'GK'
              ? `선방 ${match.keyActions} / 실점 ${match.scoreAgainst}`
              : state.positionGroup === 'DF'
                ? `수비 ${match.keyActions} / 득점 ${match.goals}`
                : `골 ${match.goals} / 도움 ${match.assists}`}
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.92rem' }}>
              {latestOutcome.minute}분 · {latestOutcome.headline}
            </strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className={`badge num ${latestOutcome.ratingDelta >= 0 ? 'badge-green' : 'badge-red'}`}>
                평점 {latestOutcome.ratingDelta >= 0 ? `+${latestOutcome.ratingDelta.toFixed(1)}` : latestOutcome.ratingDelta.toFixed(1)}
              </span>
              {Boolean(latestOutcome.trustDelta) && (
                <span className={`badge num ${(latestOutcome.trustDelta ?? 0) > 0 ? 'badge-blue' : 'badge-red'}`}>
                  신뢰 {(latestOutcome.trustDelta ?? 0) > 0 ? `+${latestOutcome.trustDelta}` : latestOutcome.trustDelta}
                </span>
              )}
              {Boolean(latestOutcome.reputationDelta) && (
                <span className={`badge num ${(latestOutcome.reputationDelta ?? 0) > 0 ? 'badge-gold' : 'badge-amber'}`}>
                  명성 {(latestOutcome.reputationDelta ?? 0) > 0 ? `+${latestOutcome.reputationDelta}` : latestOutcome.reputationDelta}
                </span>
              )}
            </div>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
            {latestOutcome.detail}
          </p>
        </div>
      )}

      {/* 2D Mini Pitch */}
      {!match.completed && (
        <div className="live-pitch">
          <MiniPitch
            dots={currentTurn.pitchDots}
            playerColor={club.primaryColor}
            opponentColor={match.opponentColor}
          />
        </div>
      )}

      {/* Active Turn Choices OR Full-Time Summary */}
      {!match.completed ? (
        <div>
          <div className="play-text" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-gold display-num">{currentTurn.minute}&apos;</span>
              <h3 style={{ fontWeight: 730, fontSize: '1.08rem' }}>{currentTurn.situationTitle}</h3>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 5, lineHeight: 1.55 }}>
              {currentTurn.description}
            </p>
          </div>

          <div className="choice-grid">
            {currentTurn.choices.map((ch, idx) => {
              const meta = STYLE_META[ch.styleTag ?? 'CLUTCH'];
              return (
                <button
                  key={ch.id}
                  id={`clutch-choice-${idx}`}
                  className={`choice-card clutch-philosophy ${meta.cls}`}
                  onClick={() => onChoose(ch.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span className={`style-pill ${meta.cls}`}>{meta.label}</span>
                    <span className="badge badge-blue num" style={{ fontWeight: 720 }}>
                      성공 {ch.successProb}% · {ch.statLabel}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#191f28' }}>{ch.label}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                    {ch.subLabel}
                  </div>

                  <div className="consequence-row">
                    <span className="conseq-win">성공: {ch.rewardSummary ?? '평점·기여 상승'}</span>
                    <span className="conseq-lose">실패: {ch.failSummary ?? ch.riskLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="section-kicker">주요 장면</div>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 650, fontSize: '0.86rem', gap: 8 }}>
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
              padding: '16px 18px',
              borderRadius: 14,
              background: '#f2f7ff',
              border: '1px solid rgba(49,130,246,.22)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontWeight: 730, fontSize: '1.02rem' }}>
                {match.scoreFor > match.scoreAgainst ? '승리!' : match.scoreFor < match.scoreAgainst ? '패배' : '무승부'}{' '}
                {match.scoreFor}:{match.scoreAgainst} · 평점 {match.matchRating.toFixed(1)}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                감독 신뢰 {(match.trustDeltaTotal ?? 0) >= 0 ? `+${match.trustDeltaTotal ?? 0}` : match.trustDeltaTotal} · 명성 {(match.repDeltaTotal ?? 0) >= 0 ? `+${match.repDeltaTotal ?? 0}` : match.repDeltaTotal}
              </div>
            </div>
            <button id="btn-finish-clutch" className="btn btn-primary" onClick={onFinish}>
              시즌 결산 보기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
