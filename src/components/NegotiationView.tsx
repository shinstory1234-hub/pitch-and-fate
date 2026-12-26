'use client';

import { terms } from '@/engine/eventsAndTransfers';
import { competition } from '@/engine/strategy';
import React, { useState } from 'react';
import { Briefcase, Check, Heart, X } from 'lucide-react';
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
          <div className="club-crest" style={{ background: club.primaryColor, color: '#ffffff' }}>
            {club.shortName}
          </div>
          <div>
            <div className="section-kicker" style={{ color: '#63eac4' }}>
              {neg.isRenewal ? '재계약 협상' : neg.offer.isLoan ? '임대 협상' : '이적 협상'}
            </div>
            <h2 style={{ fontSize: '1.26rem', fontWeight: 900, marginTop: 2 }}>
              {club.name} 계약 협상 테이블
            </h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
              <span className="badge badge-muted">{league.name}</span>
              <span className="badge badge-muted">전술: {TACTIC_INFO[club.tactic].short}</span>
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

        {/* Patience Indicator */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(0, 0, 0, 0.28)',
            border: '1px solid var(--border-subtle)',
            textAlign: 'right',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 5 }}>
            구단 인내심 ({neg.patience} / {neg.maxPatience})
          </div>
          <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
            {Array.from({ length: neg.maxPatience }).map((_, i) => (
              <Heart
                key={i}
                size={17}
                fill={i < neg.patience ? '#ef4444' : 'transparent'}
                color={i < neg.patience ? '#ef4444' : 'rgba(255,255,255,0.2)'}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Director Feedback Bubble */}
      <div
        className={`diag-item ${
          neg.status === 'WALKED_AWAY' ? 'danger' : neg.status === 'ACCEPTED' ? '' : 'warn'
        }`}
      >
        <div style={{ fontWeight: 800, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Briefcase size={15} /> {club.name} 단장
        </div>
        <p style={{ fontSize: '0.88rem', marginTop: 5, color: 'var(--ink-primary)' }}>
          {neg.offer.isLoan && neg.lastFeedback.includes('바이아웃')
            ? '상대 구단 단장이 임대 제안서를 건넸습니다. 연봉과 출전 보장을 조율해 보세요.'
            : neg.lastFeedback}
        </p>
      </div>

      {neg.status === 'ACTIVE' ? (
        <>
          <div
            className="form-grid-2"
            style={{
              padding: '16px 18px',
              borderRadius: 12,
              background: 'rgba(0, 0, 0, 0.22)',
              border: '1px solid var(--border-subtle)',
              gap: 20,
            }}
          >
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
                  <strong className="display-num" style={{ fontSize: '1.4rem', color: '#63eac4' }}>
                    {displayWage.toFixed(1)}억
                  </strong>
                </div>
              </div>
              <input
                type="range"
                className="pro-slider"
                min={minWage}
                max={maxWage}
                step={0.1}
                value={displayWage}
                onChange={(e) => setWage(Number(e.target.value))}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                <span>최소 {minWage}억</span>
                <span>구단 초안 {neg.offer.baseWage}억</span>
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
                  ? '이번 시즌 종료 후 원소속팀으로 돌아갑니다. 바이아웃 조항은 임대 계약에 적용되지 않으므로 연봉과 출전 보장만 협상합니다.'
                  : `초안 ${neg.offer.years}년 · 짧은 계약은 스텝업에 유리하나 구단이 꺼립니다.`}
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
                  type="range"
                  className="pro-slider gold"
                  min={minBuyout}
                  max={maxBuyout}
                  step={1}
                  value={displayBuyout}
                  onChange={(e) => setBuyout(Number(e.target.value))}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                  <span>최소 {minBuyout}억</span>
                  <span>구단 초안 {neg.offer.buyout}억</span>
                  <span>최대 {maxBuyout}억</span>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>
                  낮출수록 빅클럽 탈출이 쉬워집니다.
                </div>
              </div>
            )}

            {/* Squad Role */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>출전 보장 등급</span>
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                  초안: {ROLE_LABELS[neg.offer.squadRole]}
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
            <strong>{deal.excess>0 ? `한도 ${deal.excess}점 초과　/　${deal.reason} 조정 필요` : '구단 수락 가능'}　</strong>
            요구 {deal.demand}점 / 한도 {deal.limit}점
            <p>반시즌 예상 선발 {forecast.starts}회. 연봉을 낮추거나 계약을 늘리면 출전 약속을 높일 여지가 생깁니다.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              id="btn-submit-negotiation"
              className="btn btn-primary btn-lg"
              style={{ flex: 2 }}
              onClick={() => onSubmitRound(displayWage, years, displayBuyout, role)}
            >
              <Check size={17} /> {deal.excess>0?'제출 시 거절됩니다':'이 조건으로 합의하기'}
            </button>
            <button
              id="btn-cancel-negotiation"
              className={`btn btn-lg ${confirmCancel ? 'btn-danger' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => (confirmCancel ? onFinalize() : setConfirmCancel(true))}
            >
              <X size={16} /> {confirmCancel ? '제안 포기 확정' : '협상 중단'}
            </button>
          </div>
          {confirmCancel && (
            <div className="inline-warning" role="alert">
              <strong>협상을 중단하면 이 제안은 사라집니다.</strong>
              <span style={{ color: 'var(--ink-secondary)' }}>
                {' '}다시 협상하려면 제안 목록으로 돌아가야 하며, 같은 제안이 다시 온다는 보장은 없습니다.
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
          {neg.status === 'ACCEPTED' ? '계약서 최종 서명 완료 · 다음으로' : '이적 시장으로 돌아가기'}
        </button>
      )}
    </div>
  );
}
