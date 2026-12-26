'use client';

import { terms } from '@/engine/eventsAndTransfers';
import { competition } from '@/engine/strategy';
import React, { useState } from 'react';
import { CareerState, SquadRole } from '@/engine/types';
import { COMPAT_META, LEAGUES, TACTIC_INFO } from '@/engine/worldData';

interface NegotiationViewProps {
  state: CareerState;
  onSubmitRound: (
    wage: number,
    years: number,
    buyout: number,
    role: SquadRole
  ) => void;
  onFinalize: () => void;
}

const ROLE_LABELS: Record<SquadRole, string> = {
  KEY: '핵심 주전',
  STARTER: '주전 보장',
  ROTATION: '로테이션',
  BENCH: '후보 / 백업',
};

export function NegotiationView({
  state,
  onSubmitRound,
  onFinalize,
}: NegotiationViewProps) {
  const neg = state.activeNegotiation!;
  const club = state.clubs[neg.offer.clubId];
  const league = LEAGUES[club.leagueId];

  const [wage, setWage] = useState<number>(neg.askedWage);
  const [years, setYears] = useState<number>(neg.askedYears);
  const [buyout, setBuyout] = useState<number>(neg.askedBuyout);
  const [role, setRole] = useState<SquadRole>(neg.askedRole);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const minWage = Math.max(0.5, Number((neg.offer.baseWage * 0.7).toFixed(1)));
  const maxWage = Number((neg.offer.baseWage * 1.6).toFixed(1));
  const minBuyout = neg.offer.isLoan ? 0 : Math.max(1, Math.round(neg.offer.buyout * 0.45));
  const maxBuyout = neg.offer.isLoan ? 0 : Math.round(neg.offer.buyout * 1.6);

  const displayWage = Math.round(wage * 10) / 10;
  const displayBuyout = Math.round(buyout);
  const deal=terms(state,displayWage,years,displayBuyout,role);
  const forecast=competition(state,club.id,role,neg.offer.compatGrade,neg.isRenewal?Math.min(100,state.trust+8):55);
  const wageDiff = Number((displayWage - neg.offer.baseWage).toFixed(1));
  const buyoutDiff = displayBuyout - neg.offer.buyout;

  return (
    <div className="sheet-elevated stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Boardroom Header */}
      <div className="sheet-header" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#fff' }}>
            {club.shortName}
          </div>
          <div>
            <div className="section-kicker" style={{ color: '#256fd8' }}>
              {neg.isRenewal ? '재계약 협상' : neg.offer.isLoan ? '임대 협상' : '이적 협상'}
            </div>
            <h2 style={{ fontSize: '1.26rem', fontWeight: 730, marginTop: 2 }}>
              {club.name}
            </h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
              <span className="badge badge-muted">{league.name}</span>
              <span className="badge badge-muted">{TACTIC_INFO[club.tactic].short}</span>
              <span
                className={`badge ${
                  neg.offer.compatGrade === 'S' || neg.offer.compatGrade === 'A'
                    ? 'badge-green'
                    : neg.offer.compatGrade === 'B'
                      ? 'badge-blue'
                      : 'badge-red'
                }`}
              >
                궁합 {COMPAT_META[neg.offer.compatGrade].label}
              </span>
            </div>
          </div>
        </div>

      </div>

      {neg.status === 'ACTIVE' && <div className="offer-summary">
        <span>{neg.offer.baseWage}억　{neg.offer.years}년　{ROLE_LABELS[neg.offer.squadRole]}</span>
        <span>남은 협상 {neg.patience}회</span>
      </div>}
      {(neg.status !== 'ACTIVE' || neg.patience < neg.maxPatience) &&
        <p role="status" className={'diag-item '+(neg.status==='WALKED_AWAY'?'danger':neg.status==='ACCEPTED'?'':'warn')}>
          {neg.lastFeedback}
        </p>}

      {neg.status === 'ACTIVE' ? (
        <>
          <div className="form-grid-2 terms">
            {/* Wage */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>희망 연봉</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {wageDiff !== 0 && (
                    <span className={`badge num ${wageDiff > 0 ? 'badge-amber' : 'badge-green'}`}>
                      {wageDiff > 0 ? `+${wageDiff}억` : `${wageDiff}억`}
                    </span>
                  )}
                  <strong className="display-num" style={{ fontSize: '1.4rem', color: '#256fd8' }}>
                    {displayWage.toFixed(1)}억
                  </strong>
                </div>
              </div>
              <input
                type="range" aria-label="희망 연봉"
                className="pro-slider"
                min={minWage}
                max={maxWage}
                step={0.1}
                value={displayWage}
                onChange={(e) => setWage(Number(e.target.value))}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                <span>최소 {minWage}억</span>
                <span>제안 {neg.offer.baseWage}억</span>
                <span>최대 {maxWage}억</span>
              </div>
            </div>

            {/* Years */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>계약 기간</span>
                <strong className="display-num" style={{ fontSize: '1.4rem' }}>
                  {neg.offer.isLoan?'시즌 종료까지':years+'년'}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {(neg.offer.isLoan ? [1] : [1, 2, 3, 4, 5]).map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`btn btn-sm ${years === y ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => setYears(y)}
                  >
                    {neg.offer.isLoan?'후반기 임대':y+'년'}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 7 }}>
                {neg.offer.isLoan
                  ? '시즌이 끝나면 원래 팀으로 돌아가요. 연봉과 출전 보장만 조정할 수 있어요.'
                  : `구단은 ${neg.offer.years}년을 제안했어요. 계약이 짧을수록 이적하기 쉬워요.`}
              </div>
            </div>

            {/* Buyout Clause */}
            {!neg.offer.isLoan && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                    바이아웃 (방출 조항)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {buyoutDiff !== 0 && (
                      <span className={`badge num ${buyoutDiff < 0 ? 'badge-amber' : 'badge-green'}`}>
                        {buyoutDiff > 0 ? `+${buyoutDiff}억` : `${buyoutDiff}억`}
                      </span>
                    )}
                    <strong className="display-num" style={{ fontSize: '1.4rem', color: 'var(--gold-bright)' }}>
                      {displayBuyout === 0 ? '없음' : `${displayBuyout}억`}
                    </strong>
                  </div>
                </div>
                <input
                  type="range" aria-label="바이아웃"
                  className="pro-slider gold"
                  min={minBuyout}
                  max={maxBuyout}
                  step={1}
                  value={displayBuyout}
                  onChange={(e) => setBuyout(Number(e.target.value))}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                  <span>최소 {minBuyout}억</span>
                  <span>제안 {neg.offer.buyout}억</span>
                  <span>최대 {maxBuyout}억</span>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>
                  금액이 낮을수록 다른 팀으로 옮기기 쉬워요.
                </div>
              </div>
            )}

            {/* Squad Role */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>출전 보장 등급</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                  제안 {ROLE_LABELS[neg.offer.squadRole]}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {(['KEY', 'STARTER', 'ROTATION', 'BENCH'] as SquadRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn btn-sm ${role === r ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setRole(r)}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`diag-item ${deal.excess>0?'warn':''}`} aria-live="polite">
            <strong>{deal.excess>0 ? `${deal.reason} 조정 필요` : '구단 수락 가능'}　</strong>
            요구 {deal.demand}점　한도 {deal.limit}점
            <p>반 시즌에 선발로 {forecast.starts}번 뛸 전망이에요.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              id="btn-submit-negotiation"
              className="btn btn-primary btn-lg"
              style={{ flex: 2 }}
              onClick={() => onSubmitRound(displayWage, years, displayBuyout, role)}
            >
              {deal.excess>0?'거절을 감수하고 제출':'이 조건으로 합의'}
            </button>
            <button
              id="btn-cancel-negotiation"
              className={`btn btn-lg ${confirmCancel ? 'btn-danger' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => (confirmCancel ? onFinalize() : setConfirmCancel(true))}
            >
              {confirmCancel ? '제안 포기 확정' : '협상 중단'}
            </button>
          </div>
          {confirmCancel && (
            <div className="inline-warning" role="alert">
              <strong>협상을 중단하면 이 제안은 사라집니다.</strong>
              <span style={{ color: 'var(--ink-secondary)' }}>
                {' '}같은 제안을 다시 받기 어려울 수 있어요.
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginLeft: 10 }}
                onClick={() => setConfirmCancel(false)}
              >
                계속 협상하기
              </button>
            </div>
          )}
        </>
      ) : (
        <button id="btn-complete-negotiation" className="btn btn-primary btn-lg btn-block" onClick={onFinalize}>
          {neg.status === 'ACCEPTED' ? '계약 완료' : '이적 시장으로 돌아가기'}
        </button>
      )}
    </div>
  );
}
