'use client';

import React, {useState} from 'react';
import {DuelBoard} from './DuelBoard';
import type {Attempt} from '@/engine/duel';
import { AlertTriangle, FastForward, ShieldAlert } from 'lucide-react';
import { CareerState } from '@/engine/types';
import { PitchView } from './PitchView';

interface ClutchMatchViewProps {
  state: CareerState;
  onPlay: (a:Attempt)=>void;
  onChoose: (choiceId: string) => void;
  onQuickSim?: () => void;
  onFinish: () => void;
}

const STYLE_META = {
  SAFE: { label: '안정 · 팀플레이', cls: 'style-safe' },
  CLUTCH: { label: '승부수 · 에이스', cls: 'style-clutch' },
  GAMBLE: { label: '도박 · 쇼맨십', cls: 'style-gamble' },
} as const;

export function ClutchMatchView({ state, onChoose, onQuickSim, onFinish, onPlay }: ClutchMatchViewProps) {
  const [tactical,setTactical]=useState(false);
  const match = state.activeClutchMatch!;
  if(!match.completed&&!tactical&&onQuickSim)return <DuelBoard s={state} onPlay={onPlay} onSkip={onQuickSim} onTactics={()=>setTactical(true)}/>;
  const club = state.clubs[state.contract.clubId];
  const currentTurn = match.turns[match.currentTurnIndex];
  const latestOutcome = match.outcomes[match.outcomes.length - 1];

  return (
    <div className="sheet-elevated stage-enter live-game" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="match-title">
        <div>
          <h2>{match.stageLabel}</h2>
          {!match.completed&&<button className="text-link" onClick={()=>setTactical(false)}>직접 뛰기</button>}
          {match.stakesText && (
            <p style={{ fontSize: '0.82rem', color: 'var(--pitch-bright)', fontWeight: 620, marginTop: 3 }}>
              {match.stakesText}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="phase-pill">
            {match.completed ? '종료' : `${match.currentTurnIndex + 1}/${match.turns.length}`}
          </span>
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

      {/* Scoreboard */}
      <div className="scoreboard">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#fff' }}>
            {match.isInternational ? 'KOR' : club.shortName}
          </div>
          <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
            {match.isInternational ? '대한민국 U23' : club.name}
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, textAlign: 'right' }}>
          <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{match.opponentName}</div>
          <div className="club-crest" style={{ background: match.opponentColor, color: '#fff' }}>
            {match.opponentShort}
          </div>
        </div>
      </div>

      {/* Minimal Live Status Strip */}
      <div
        className="telemetry"
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          borderRadius: 12,
          background: '#f7f8fa',
        }}
      >
        <span style={{ fontSize: '0.82rem', fontWeight: 680 }}>
          평점 <strong style={{ color: '#1b64da' }}>{match.matchRating.toFixed(1)}</strong> · 체력{' '}
          <strong style={{ color: match.playerStamina < 40 ? '#d7374d' : 'inherit' }}>{match.playerStamina}%</strong>
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
            {state.positionGroup === 'GK'
              ? `선방 ${match.keyActions}`
              : state.positionGroup === 'DF'
                ? `수비 ${match.keyActions} · 골 ${match.goals}`
                : `${match.goals}골 ${match.assists}도움`}
          </span>
          {match.hasYellowCard && (
            <span className="badge badge-amber">
              <AlertTriangle size={12} /> 경고
            </span>
          )}
          {match.sentOff && (
            <span className="badge badge-red">
              <ShieldAlert size={12} /> 퇴장
            </span>
          )}
        </div>
      </div>

      {/* Latest Play Feedback */}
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
            <strong style={{ fontSize: '0.92rem' }}>{latestOutcome.headline}</strong>
            <span className={`badge num ${latestOutcome.ratingDelta >= 0 ? 'badge-green' : 'badge-red'}`}>
              평점 {latestOutcome.ratingDelta >= 0 ? `+${latestOutcome.ratingDelta.toFixed(1)}` : latestOutcome.ratingDelta.toFixed(1)}
            </span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{latestOutcome.detail}</p>
        </div>
      )}

      {/* Match tactics */}
      {!match.completed && (
        <div className="live-pitch">
          <PitchView
            dots={currentTurn.pitchDots}
            team={match.isInternational ? '#d42947' : club.primaryColor}
            away={match.opponentColor}
          />
        </div>
      )}

      {/* Active Turn Choices OR Full-Time */}
      {!match.completed ? (
        <div>
          <h3 style={{ fontWeight: 740, fontSize: '1.08rem', marginBottom: 10 }}>
            {currentTurn.minute}&apos; {currentTurn.situationTitle}
          </h3>

          <div className="choice-grid">
            {currentTurn.choices.map((ch, idx) => {
              const meta = STYLE_META[ch.styleTag ?? 'CLUTCH'];
              return (
                <button
                  key={ch.id}
                  id={`clutch-choice-${idx}`}
                  className="choice-card"
                  onClick={() => onChoose(ch.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                    <span className={`style-pill ${meta.cls}`}>{meta.label}</span>
                    <span className="clutch-pct num">{ch.successProb}%</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#191f28' }}>{ch.label}</div>
                  <div className="clutch-tags">
                    <span className="clutch-tag win">성공: {ch.rewardSummary ?? '평점 상승'}</span>
                    <span className="clutch-tag lose">실패: {ch.failSummary ?? ch.riskLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 680, fontSize: '0.88rem', gap: 8 }}>
                <span>{match.turns.find(t=>t.turnNumber===o.turnNumber)?.penalty?'':o.minute+"' "}{o.headline}</span>
                <span className="num">
                  {o.ratingDelta >= 0 ? `+${o.ratingDelta.toFixed(1)}` : o.ratingDelta.toFixed(1)}
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{o.detail}</p>
            </div>
          ))}

          <button id="btn-finish-clutch" className="btn btn-primary btn-lg btn-block" onClick={onFinish}>
            {match.scoreFor > match.scoreAgainst ? '승리!' : match.scoreFor < match.scoreAgainst ? '패배' : '무승부'}{' '}
            ({match.scoreFor}:{match.scoreAgainst})　{state.pendingClutchQueue.length?'다음 경기':state.half===1?'전반기 계속하기':'시즌 결산 보기'}
          </button>
        </div>
      )}
    </div>
  );
}
