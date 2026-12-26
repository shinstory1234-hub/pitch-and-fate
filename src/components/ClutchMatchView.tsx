'use client';

import React from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { MiniPitch } from './MiniPitch';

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
    <div className="sheet-elevated stage-enter live-game" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="match-title">
        <h2>{match.competition}　{match.stageLabel}</h2>
        <span>{match.completed?'경기 종료':(match.currentTurnIndex+1)+' / '+match.turns.length}</span>
      </div>

      {/* TV Broadcast Scoreboard */}
      <div className="scoreboard">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#fff' }}>
            {match.isInternational ? 'KOR' : club.shortName}
          </div>
          <div>
            <div style={{ fontWeight: 650, fontSize: '1.02rem' }}>
              {match.isInternational ? '대한민국 U23' : club.name}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>우리 팀</div>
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
            <div style={{ fontWeight: 650, fontSize: '1.02rem' }}>{match.opponentName}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              평균 OVR {match.opponentStrength}
            </div>
          </div>
          <div className="club-crest" style={{ background: match.opponentColor, color: '#fff' }}>
            {match.opponentShort}
          </div>
        </div>
      </div>

      {/* Live Match Telemetry Strip */}
      <div className="telemetry"
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 10,
          background: '#f7f8fa',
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
            {state.positionGroup==='GK' ? `선방 기여 ${match.keyActions}회 / 실점 ${match.scoreAgainst}` : state.positionGroup==='DF' ? `수비 기여 ${match.keyActions}회 / 득점 ${match.goals}` : `골 ${match.goals} / 도움 ${match.assists}`}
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
              {latestOutcome.minute}분　{latestOutcome.headline}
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
        <div className="live-pitch"><MiniPitch
          dots={currentTurn.pitchDots}
          playerColor={club.primaryColor}
          opponentColor={match.opponentColor}
        /></div>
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
              const successProb=ch.successProb;
              const secondaryProb=Math.min(100-successProb,ch.secondaryProb);
              const failProb=100-successProb-secondaryProb;
              const risk={NONE:'',INJURY:'부상',CARD:'경고',COUNTER:'역습 실점'}[ch.riskType];
              return (
                <button
                  key={ch.id}
                  id={`clutch-choice-${idx}`}
                  className="choice-card"
                  onClick={() => onChoose(ch.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.98rem', color: '#191f28' }}>{ch.label}</strong>
                    <span className="badge badge-muted">{ch.statLabel}</span>
                  </div>
                  <div className="action-hint" style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                    {ch.subLabel}
                  </div>

                  {/* Full 100% Probability Bar */}
                  <div className="prob-bar" style={{ marginBottom: 8 }}>
                    <div style={{ width: `${successProb}%`, background: '#256fd8' }} />
                    <div style={{ width: `${secondaryProb}%`, background: '#9bc7ff' }} />
                    {failProb > 0 && (
                      <div style={{ width: `${failProb}%`, background: 'rgba(148, 163, 184, 0.35)' }} />
                    )}

                  </div>

                  <div className="odds">
                    <span style={{ color: '#256fd8' }} className="num">
                      성공 {successProb}%
                    </span>
                    <span style={{ color: '#4e5968' }} className="num">
                      유지 {secondaryProb}%
                    </span>
                    {failProb > 0 && (
                      <span style={{ color: 'var(--ink-tertiary)' }} className="num">
                        무산 {failProb}%
                      </span>
                    )}
                    {risk && <span style={{ color: '#b6570a' }}>{risk} {ch.riskProb}%</span>}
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
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 650, fontSize: '0.86rem' }}>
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
              background: '#f2f7ff',
              border: '1px solid rgba(49,130,246,.2)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 650 }}>
              {match.scoreFor > match.scoreAgainst ? '승리' : match.scoreFor < match.scoreAgainst ? '패배' : '무승부'}
              　{match.scoreFor}:{match.scoreAgainst} · 평점 {match.matchRating.toFixed(1)}
            </div>
            <button id="btn-finish-clutch" className="btn btn-primary" onClick={onFinish}>
              계속하기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
