'use client';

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
  KEY: '핵심 선수 (확고한 주전)',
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

  const minWage = Math.max(0.5, Number((neg.offer.baseWage * 0.7).toFixed(1)));
  const maxWage = Number((neg.offer.baseWage * 1.6).toFixed(1));
  const minBuyout = neg.offer.isLoan ? 0 : Math.max(5, Math.round(neg.offer.buyout * 0.45));
  const maxBuyout = neg.offer.isLoan ? 0 : Math.round(neg.offer.buyout * 1.6);

  return (
    <div className="sheet-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="sheet-header" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="club-crest" style={{ background: club.primaryColor, color: '#ffffff' }}>
            {club.shortName}
          </div>
          <div>
            <div className="section-kicker">
              {neg.isRenewal ? 'CONTRACT RENEWAL' : neg.offer.isLoan ? 'LOAN NEGOTIATION' : 'TRANSFER NEGOTIATION'}
            </div>
            <h2 style={{ fontSize: '1.22rem', fontWeight: 900 }}>
              {club.name} 계약 협상 테이블
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              {league.name} · 전술 [{TACTIC_INFO[club.tactic].short}] · 내 역할 궁합{' '}
              <strong>{COMPAT_META[neg.offer.compatGrade].label}</strong>
            </div>
          </div>
        </div>

        {/* Patience Meter */}
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 4 }}>
            구단 인내심 ({neg.patience}/{neg.maxPatience}턴)
          </div>
          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
            {Array.from({ length: neg.maxPatience }).map((_, i) => (
              <Heart
                key={i}
                size={16}
                fill={i < neg.patience ? '#b2282f' : 'transparent'}
                color={i < neg.patience ? '#b2282f' : '#c0bbb0'}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Director Feedback */}
      <div
        className={`diag-item ${
          neg.status === 'WALKED_AWAY' ? 'danger' : neg.status === 'ACCEPTED' ? '' : 'warn'
        }`}
      >
        <div style={{ fontWeight: 800, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Briefcase size={15} /> {club.name} 단장
        </div>
        <p style={{ fontSize: '0.85rem', marginTop: 4 }}>{neg.lastFeedback}</p>
      </div>

      {neg.status === 'ACTIVE' ? (
        <>
          <div className="form-grid-2">
            {/* Wage */}
            <div className="sheet" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>희망 연봉</span>
                <strong className="display-num" style={{ fontSize: '1.2rem', color: 'var(--pitch-green)' }}>
                  {wage.toFixed(1)}억 / 시즌
                </strong>
              </div>
              <input
                type="range"
                min={minWage}
                max={maxWage}
                step={0.1}
                value={wage}
                onChange={(e) => setWage(Number(e.target.value))}
                style={{ width: '100%' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                <span>구단 초안: {neg.offer.baseWage}억</span>
                <span>최대: {maxWage}억</span>
              </div>
            </div>

            {/* Years */}
            <div className="sheet" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>계약 기간</span>
                <strong className="display-num" style={{ fontSize: '1.2rem' }}>
                  {years}년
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
                    {y}년
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                짧은 계약은 스텝업에 유리하지만 구단이 꺼립니다.
              </div>
            </div>

            {/* Buyout Clause */}
            {!neg.offer.isLoan && (
              <div className="sheet" style={{ padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>바이아웃 (방출 조항)</span>
                  <strong className="display-num" style={{ fontSize: '1.2rem', color: 'var(--amber)' }}>
                    {buyout === 0 ? '없음' : `${buyout}억`}
                  </strong>
                </div>
                <input
                  type="range"
                  min={minBuyout}
                  max={maxBuyout}
                  step={5}
                  value={buyout}
                  onChange={(e) => setBuyout(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>
                  바이아웃을 낮출수록 빅클럽 탈출이 쉬워집니다 (초안 {neg.offer.buyout}억).
                </div>
              </div>
            )}

            {/* Squad Role */}
            <div className="sheet" style={{ padding: '14px 16px' }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 8 }}>
                출전 보장 등급
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {(['KEY', 'STARTER', 'ROTATION', 'BENCH'] as SquadRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn btn-sm ${role === r ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setRole(r)}
                  >
                    {ROLE_LABELS[r].split(' ')[0]}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                초안 제안: {ROLE_LABELS[neg.offer.squadRole]}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              id="btn-submit-negotiation"
              className="btn btn-primary"
              style={{ flex: 2 }}
              onClick={() => onSubmitRound(wage, years, buyout, role)}
            >
              <Check size={16} /> 이 조건으로 역제안 / 서명 요청
            </button>
            <button
              id="btn-cancel-negotiation"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onFinalize}
            >
              <X size={16} /> 협상 중단하고 돌아가기
            </button>
          </div>
        </>
      ) : (
        <button id="btn-complete-negotiation" className="btn btn-primary btn-block" onClick={onFinalize}>
          {neg.status === 'ACCEPTED' ? '계약서 최종 서명 완료 · 다음으로' : '이적 시장으로 돌아가기'}
        </button>
      )}
    </div>
  );
}
