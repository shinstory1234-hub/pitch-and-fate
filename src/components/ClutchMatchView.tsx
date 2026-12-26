'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Flame, ShieldAlert } from 'lucide-react';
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

  return (
    <div className="sheet-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <div className="section-kicker" style={{ color: 'var(--crimson)' }}>
            CLUTCH BIG MATCH · {match.competition}
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 900, marginTop: 2 }}>{match.stageLabel}</h2>
        </div>
        <span className="badge badge-amber">
          <Flame size={13} /> 턴 {Math.min(match.currentTurnIndex + 1, 3)} / 3
        </span>
      </div>

      {/* Scoreboard */}
      <div className="scoreboard">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className="club-crest"
            style={{ background: club.primaryColor, color: '#ffffff' }}
          >
            {match.isInternational ? 'KOR' : club.shortName}
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
              {match.isInternational ? '대한민국 U23' : club.name}
            </div>
            <div style={{ fontSize: '0.75rem', opacity: 0.72 }}>우리 팀</div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div className="score-digits">
            {match.scoreFor} : {match.scoreAgainst}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#a8d5be', fontWeight: 700, marginTop: 2 }}>
            {match.completed ? 'FULL TIME' : `${currentTurn.minute}'`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'right' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{match.opponentName}</div>
            <div style={{ fontSize: '0.75rem', opacity: 0.72 }}>상대 평균 OVR {match.opponentStrength}</div>
          </div>
          <div
            className="club-crest"
            style={{ background: match.opponentColor, color: '#ffffff' }}
          >
            {match.opponentShort}
          </div>
        </div>
      </div>

      {/* Live Match Status Strip */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className={`badge ${match.playerStamina < 40 ? 'badge-red' : 'badge-green'}`}>
          체력 {match.playerStamina}%
        </span>
        <span className="badge badge-blue">경기 평점 {match.matchRating.toFixed(1)}</span>
        <span className="badge badge-muted">
          골 {match.goals} · 도움 {match.assists} · 핵심플레이 {match.keyActions}
        </span>
        {match.hasYellowCard && (
          <span className="badge badge-amber">
            <AlertTriangle size={12} /> 옐로카드 1장
          </span>
        )}
        {match.sentOff && (
          <span className="badge badge-red">
            <ShieldAlert size={12} /> 레드카드 퇴장
          </span>
        )}
      </div>

      {/* 2D Mini Pitch */}
      {!match.completed && (
        <MiniPitch
          dots={currentTurn.pitchDots}
          playerColor={club.primaryColor}
          opponentColor={match.opponentColor}
        />
      )}

      {/* Previous Outcomes Log */}
      {match.outcomes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
      )}

      {/* Active Turn Choices OR Finish Button */}
      {!match.completed ? (
        <div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 900, fontSize: '1.05rem' }}>
              {currentTurn.minute}분 — {currentTurn.situationTitle}
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
              {currentTurn.description}
            </p>
          </div>

          <div className="choice-grid">
            {currentTurn.choices.map((ch, idx) => (
              <button
                key={ch.id}
                id={`clutch-choice-${idx}`}
                className="choice-card"
                onClick={() => onChoose(ch.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <strong style={{ fontSize: '0.96rem' }}>{ch.label}</strong>
                  <span className="badge badge-muted">{ch.statLabel}</span>
                </div>
                <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                  {ch.subLabel}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <span className="badge badge-green num">성공 {ch.successProb}%</span>
                  <span className="badge badge-blue num">유지 {ch.secondaryProb}%</span>
                  <span className={`badge ${ch.riskProb >= 15 ? 'badge-red' : 'badge-amber'} num`}>
                    리스크 {ch.riskProb}% ({ch.riskLabel})
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontWeight: 800 }}>
            <CheckCircle2 size={20} color="#0e4d34" />
            경기 종료! 최종 스코어 {match.scoreFor} : {match.scoreAgainst} · 경기 평점 {match.matchRating.toFixed(1)}
          </div>
          <button id="btn-finish-clutch" className="btn btn-primary btn-block" onClick={onFinish}>
            경기 결과 반영하고 다음 단계로
          </button>
        </div>
      )}
    </div>
  );
}
