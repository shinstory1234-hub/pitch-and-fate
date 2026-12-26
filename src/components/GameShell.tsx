'use client';

import React, { useState, useSyncExternalStore } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  ClipboardList,
  Newspaper,
  Shield,
  Sliders,
  Trophy,
  Users,
} from 'lucide-react';
import { getEffectiveCompatibility } from '@/engine/eventsAndTransfers';
import {
  advanceNegotiation,
  completeNegotiation,
  finishClutchMatch,
  handleWinterDecision,
  openNegotiationForOffer,
  openRenewalNegotiation,
  playClutchTurn,
  resolveCrisisOption,
  retirePlayer,
  startSeasonFirstHalf,
  stayAtCurrentClubSummer,
  updatePreseasonConfig,
} from '@/engine/simulator';
import {
  getActiveCareerSnapshot,
  getHallOfFameSnapshot,
  getServerActiveCareerSnapshot,
  getServerHallOfFameSnapshot,
  recordToHallOfFame,
  saveActiveCareer,
  subscribeStorage,
} from '@/engine/storage';
import {
  CareerState,
  SquadRole,
  StaffState,
  TrainingPreset,
} from '@/engine/types';
import {
  LEAGUES,
  POSITION_LABELS,
  STAFF_CATALOG,
  TACTIC_INFO,
  TRAITS,
  getRoleById,
  getRolesForPosition,
  getStatLabels,
} from '@/engine/worldData';
import { ClutchMatchView } from './ClutchMatchView';
import { NegotiationView } from './NegotiationView';
import { RadarChart } from './RadarChart';
import { RetiredSummaryView } from './RetiredSummaryView';
import { StartAndDraft } from './StartAndDraft';

const SQUAD_ROLE_KO: Record<SquadRole, string> = {
  KEY: '핵심 주전',
  STARTER: '주전',
  ROTATION: '로테이션',
  BENCH: '벤치 후보',
};

const FORM_LABEL: Record<number, { text: string; cls: string }> = {
  [-2]: { text: '극심한 슬럼프 (-10%)', cls: 'badge-red' },
  [-1]: { text: '컨디션 저하 (-5%)', cls: 'badge-amber' },
  [0]: { text: '보통', cls: 'badge-muted' },
  [1]: { text: '상승세 (+5%)', cls: 'badge-green' },
  [2]: { text: '존(Zone) 상태 (+10%)', cls: 'badge-green' },
};

export function GameShell() {
  const [career, setCareer] = useState<CareerState | null>(null);
  const savedCareer = useSyncExternalStore(
    subscribeStorage,
    getActiveCareerSnapshot,
    getServerActiveCareerSnapshot
  );
  const hallOfFame = useSyncExternalStore(
    subscribeStorage,
    getHallOfFameSnapshot,
    getServerHallOfFameSnapshot
  );
  const [activeTab, setActiveTab] = useState<'PLAY' | 'STAFF' | 'HISTORY' | 'NEWS'>('PLAY');
  const [mobileSection, setMobileSection] = useState<'PLAY' | 'DOSSIER' | 'STAFF' | 'HISTORY'>('PLAY');
  const [confirmRetire, setConfirmRetire] = useState(false);

  const commitCareer = (next: CareerState) => {
    const phaseChanged = career?.phase !== next.phase;
    setCareer(next);
    if (next.phase === 'RETIRED') {
      saveActiveCareer(null);
      recordToHallOfFame(next);
    } else {
      saveActiveCareer(next);
    }
    if (phaseChanged && typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  };

  if (!career) {
    return (
      <>
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="brand-lockup">
              <span className="brand-title">PITCH &amp; FATE</span>
              <span className="brand-sub">미드코어 1인 축구 커리어 시뮬레이션</span>
            </div>
            <div className="topbar-meta">
              <span className="topbar-chip">저작권 프리 창작 리그</span>
            </div>
          </div>
        </header>
        <StartAndDraft
          savedCareer={savedCareer}
          hallOfFame={hallOfFame}
          onResume={() => {
            if (savedCareer) setCareer(savedCareer);
          }}
          onStartCareer={(newCareer) => {
            setActiveTab('PLAY');
            commitCareer(newCareer);
          }}
        />
      </>
    );
  }

  if (career.phase === 'RETIRED' && career.summary) {
    return (
      <>
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="brand-lockup">
              <span className="brand-title">PITCH &amp; FATE</span>
              <span className="brand-sub">은퇴 리포트</span>
            </div>
            <button className="topbar-btn" onClick={() => setCareer(null)}>
              메인 화면
            </button>
          </div>
        </header>
        <RetiredSummaryView state={career} onStartNew={() => setCareer(null)} />
      </>
    );
  }

  const club = career.clubs[career.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const roleDef = getRoleById(career.roleId);
  const compat = getEffectiveCompatibility(career.roleId, club.tactic, career.traits);
  const statLabels = getStatLabels(career.position);
  const allPosRoles = getRolesForPosition(career.position);
  const isLockedStage =
    career.phase === 'CLUTCH_MATCH' ||
    career.phase === 'CRISIS_EVENT' ||
    career.phase === 'NEGOTIATION';

  const latestSeason = career.history[career.history.length - 1];

  const handleToggleFocus = (idx: number) => {
    if (career.focusStats.includes(idx)) return;
    commitCareer(
      updatePreseasonConfig(career, {
        focusStats: [career.focusStats[1], idx],
      })
    );
  };

  const handleStaffChange = (key: keyof StaffState, tier: 0 | 1 | 2 | 3) => {
    commitCareer(
      updatePreseasonConfig(career, {
        staff: { ...career.staff, [key]: tier },
      })
    );
  };

  const annualStaffUpkeep =
    STAFF_CATALOG.coach[career.staff.coach].annualCost +
    STAFF_CATALOG.medical[career.staff.medical].annualCost +
    STAFF_CATALOG.pr[career.staff.pr].annualCost;
  const agentPct = STAFF_CATALOG.agent[career.staff.agent].agentFeePct ?? 0;

  const renderSidebarDossier = () => (
    <aside className="sidebar-sticky">
      {/* Player Identity Card */}
      <div className="sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div className="club-crest" style={{ background: club.primaryColor, color: '#ffffff' }}>
              {club.shortName}
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.1rem', lineHeight: 1.2 }}>
                {career.name}{' '}
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', fontWeight: 700 }}>
                  만 {career.age}세
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                {club.name} · {league.name}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div className="section-kicker">OVR</div>
            <div className="display-num" style={{ fontSize: '2.1rem', fontWeight: 800, lineHeight: 1, color: 'var(--pitch-green)' }}>
              {career.ovr}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          <span className="badge badge-muted">
            {career.position} · {roleDef.name}
          </span>
          <span
            className={`badge ${
              compat === 'S' || compat === 'A'
                ? 'badge-green'
                : compat === 'B'
                  ? 'badge-blue'
                  : 'badge-red'
            }`}
          >
            전술 궁합 {compat}
          </span>
          <span className="badge badge-muted">{SQUAD_ROLE_KO[career.contract.squadRole]}</span>
          {career.nationality === 'KR' && (
            <span
              className={`badge ${
                career.militaryStatus === 'EXEMPT'
                  ? 'badge-green'
                  : career.militaryStatus === 'SERVED'
                    ? 'badge-muted'
                    : 'badge-amber'
              }`}
            >
              병역:{' '}
              {career.militaryStatus === 'EXEMPT'
                ? '면제'
                : career.militaryStatus === 'SERVED'
                  ? '전역'
                  : '미해결'}
            </span>
          )}
        </div>

        {/* Contract & Finance Strip */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 8,
            fontSize: '0.78rem',
          }}
        >
          <div>
            <div style={{ color: 'var(--ink-tertiary)' }}>연봉</div>
            <strong className="num">{career.contract.wage}억</strong>
          </div>
          <div>
            <div style={{ color: 'var(--ink-tertiary)' }}>계약/바이아웃</div>
            <strong className="num">
              {career.contract.yearsLeft}년 / {career.contract.buyout > 0 ? `${career.contract.buyout}억` : '없음'}
            </strong>
          </div>
          <div>
            <div style={{ color: 'var(--ink-tertiary)' }}>보유 자산</div>
            <strong className="num" style={{ color: 'var(--pitch-green)' }}>
              {career.wealth.toFixed(1)}억
            </strong>
          </div>
        </div>

        {/* Manager & Tactic Strip */}
        <div
          style={{
            marginTop: 10,
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'var(--bg-canvas)',
            fontSize: '0.78rem',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>감독: <strong>{club.managerName}</strong></span>
          <span>전술: <strong>{TACTIC_INFO[club.tactic].short}</strong></span>
        </div>
      </div>

      {/* 3 Core Resource Gauges */}
      <div className="sheet">
        <div className="section-kicker" style={{ marginBottom: 10 }}>
          STATUS RESOURCES (직접 관리 자원)
        </div>
        <div className="meter-list">
          <div>
            <div className="meter-row-head">
              <span>피로도 / 부상 위험</span>
              <span className="num" style={{ color: career.fatigue >= 70 ? 'var(--crimson)' : 'inherit' }}>
                {career.fatigue} / 100
              </span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${career.fatigue}%`,
                  background:
                    career.fatigue >= 70 ? 'var(--crimson)' : career.fatigue >= 50 ? 'var(--amber)' : 'var(--pitch-green)',
                }}
              />
            </div>
          </div>

          <div>
            <div className="meter-row-head">
              <span>감독 신뢰도</span>
              <span className="num" style={{ color: career.trust < 35 ? 'var(--crimson)' : 'inherit' }}>
                {career.trust} / 100
              </span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${career.trust}%`,
                  background: career.trust < 35 ? 'var(--crimson)' : 'var(--pitch-green)',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>현재 폼 / 명성</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className={`badge ${FORM_LABEL[career.form]?.cls ?? 'badge-muted'}`}>
                {FORM_LABEL[career.form]?.text ?? '보통'}
              </span>
              <span className="badge badge-muted num">명성 {career.reputation}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Radar Chart & Traits */}
      <div className="sheet">
        <div className="section-kicker" style={{ marginBottom: 4 }}>
          ATTRIBUTES &amp; TRAITS ({career.traits.length}/3)
        </div>
        <RadarChart position={career.position} stats={career.stats} size={200} />

        {career.traits.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {career.traits.map((tid) => {
              const t = TRAITS[tid];
              return (
                <div
                  key={tid}
                  style={{
                    fontSize: '0.76rem',
                    padding: '6px 9px',
                    borderRadius: '6px',
                    background: t.category === 'DOUBLE_EDGED' ? 'var(--amber-tint)' : 'var(--pitch-tint)',
                  }}
                >
                  <strong>{t.name}</strong> — {t.upside}
                  {t.downside && <span style={{ color: 'var(--crimson)' }}> / {t.downside}</span>}
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', textAlign: 'center', marginTop: 6 }}>
            시즌 중 베테랑 멘토링 이벤트로 특성을 최대 3개까지 각인할 수 있습니다.
          </p>
        )}
      </div>

      {/* Scenario Tracker */}
      {career.scenario && (
        <div className="sheet" style={{ background: 'var(--amber-tint)', borderColor: 'rgba(180,110,9,0.3)' }}>
          <div className="section-kicker" style={{ color: 'var(--amber)' }}>
            SCENARIO MISSION ({career.scenario.deadlineSeason} 마감)
          </div>
          <div style={{ fontWeight: 800, fontSize: '0.9rem', marginTop: 4 }}>{career.scenario.title}</div>
          <p style={{ fontSize: '0.79rem', marginTop: 3 }}>{career.scenario.objectiveText}</p>
          <div style={{ marginTop: 6 }}>
            <span
              className={`badge ${
                career.scenario.status === 'COMPLETED'
                  ? 'badge-green'
                  : career.scenario.status === 'FAILED'
                    ? 'badge-red'
                    : 'badge-amber'
              }`}
            >
              {career.scenario.status === 'COMPLETED'
                ? '미션 클리어!'
                : career.scenario.status === 'FAILED'
                  ? '미션 실패'
                  : `진행 중 (남은 시즌 ${Math.max(0, career.scenario.deadlineSeason - career.seasonYear + 1)})`}
            </span>
          </div>
        </div>
      )}
    </aside>
  );

  const renderPlayStage = () => {
    if (career.phase === 'CLUTCH_MATCH' && career.activeClutchMatch) {
      return (
        <ClutchMatchView
          state={career}
          onChoose={(choiceId) => commitCareer(playClutchTurn(career, choiceId))}
          onFinish={() => commitCareer(finishClutchMatch(career))}
        />
      );
    }

    if (career.phase === 'NEGOTIATION' && career.activeNegotiation) {
      return (
        <NegotiationView
          state={career}
          onSubmitRound={(w, y, b, r) => commitCareer(advanceNegotiation(career, w, y, b, r))}
          onFinalize={() => commitCareer(completeNegotiation(career))}
        />
      );
    }

    if (career.phase === 'CRISIS_EVENT' && career.activeCrisis) {
      const cr = career.activeCrisis;
      return (
        <div className="sheet-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div className="section-kicker" style={{ color: 'var(--amber)' }}>
              TURNING POINT · {career.seasonYear} 전반기 돌발 상황
            </div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: 4 }}>{cr.title}</h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: 8, lineHeight: 1.6 }}>
              {cr.description}
            </p>
          </div>

          <div className="choice-grid">
            {cr.options.map((opt, idx) => (
              <button
                key={opt.id}
                id={`crisis-opt-${idx}`}
                className="choice-card"
                onClick={() => commitCareer(resolveCrisisOption(career, opt.id))}
              >
                <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{opt.label}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-green">효과: {opt.effectHint}</span>
                  <span className="badge badge-amber">리스크: {opt.riskHint}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (career.phase === 'WINTER_WINDOW') {
      const avgHalf = career.currentHalfApps > 0
        ? (career.currentHalfRatingSum / career.currentHalfApps).toFixed(2)
        : '6.50';
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sheet-elevated">
            <div className="section-kicker">WINTER CHECKPOINT · {career.seasonYear} 겨울 이적시장</div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: 4 }}>
              전반기 중간 결산 &amp; 겨울 대응
            </h2>
            {career.lastEventMessage && (
              <div className="diag-item" style={{ marginTop: 12 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{career.lastEventMessage}</div>
              </div>
            )}

            <div className="stat-mini-grid" style={{ marginTop: 14 }}>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">전반기 출전</span>
                <span className="stat-mini-val">
                  {career.currentHalfApps} ({career.currentHalfStarts}선발)
                </span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">평균 평점</span>
                <span className="stat-mini-val">{avgHalf}</span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">
                  {career.positionGroup === 'GK'
                    ? '선방 / 클린시트'
                    : career.positionGroup === 'DF'
                      ? '태클 / 클린시트'
                      : '골 / 도움'}
                </span>
                <span className="stat-mini-val">
                  {career.positionGroup === 'GK'
                    ? `${career.currentHalfMetrics.saves} / ${career.currentHalfMetrics.cleanSheets}`
                    : career.positionGroup === 'DF'
                      ? `${career.currentHalfMetrics.tacklesWon} / ${career.currentHalfMetrics.cleanSheets}`
                      : `${career.currentHalfMetrics.goals} / ${career.currentHalfMetrics.assists}`}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
              <button
                id="btn-winter-proceed"
                className="btn btn-primary"
                onClick={() => commitCareer(handleWinterDecision(career, 'PROCEED'))}
              >
                잔류하고 후반기 돌입 <ArrowRight size={16} />
              </button>
              <button
                id="btn-winter-rehab"
                className="btn btn-secondary btn-sm"
                disabled={career.wealth < 0.5}
                onClick={() => commitCareer(handleWinterDecision(career, 'MEDICAL_CAMP'))}
              >
                겨울 재활 캠프 (-0.5억 · 피로 -24) 후 진행
              </button>
              {!career.winterActionUsed && career.scenario?.scenarioId !== 'ONE_CLUB_LEGEND' && (
                <>
                  <button
                    id="btn-winter-leak"
                    className="btn btn-secondary btn-sm"
                    onClick={() => commitCareer(handleWinterDecision(career, 'AGENT_LEAK'))}
                  >
                    언론 플레이 (바이아웃 인하 · 신뢰도 -14)
                  </button>
                  <button
                    id="btn-winter-strike"
                    className="btn btn-danger btn-sm"
                    onClick={() => commitCareer(handleWinterDecision(career, 'STRIKE'))}
                  >
                    훈련 불참·태업 강수 (50% 성공 / 실패 시 2군행)
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Winter Offers */}
          <div className="sheet">
            <div className="sheet-header">
              <span className="sheet-title">겨울 이적·임대 제안 ({career.pendingOffers.length})</span>
              <span className="badge badge-muted">계약 구속력 적용</span>
            </div>
            {career.pendingOffers.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                이번 겨울 시장에는 도착한 공식 제안이 없습니다.
              </p>
            ) : (
              <div className="choice-grid">
                {career.pendingOffers.map((offer) => {
                  const oc = career.clubs[offer.clubId];
                  const ol = LEAGUES[oc.leagueId];
                  return (
                    <div
                      key={offer.id}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '10px',
                        padding: '14px 16px',
                        background: 'var(--bg-elevated)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800 }}>
                            {oc.name}{' '}
                            <span className="badge badge-blue" style={{ marginLeft: 4 }}>
                              {offer.isLoan ? '임대' : '완전 이적'}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>
                            {ol.name} · 전술 [{TACTIC_INFO[oc.tactic].short}] · 궁합{' '}
                            <strong>{offer.compatGrade}</strong> · {SQUAD_ROLE_KO[offer.squadRole]} · 연봉{' '}
                            {offer.baseWage}억
                          </div>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--crimson)', fontWeight: 700, marginTop: 3 }}>
                              🔒 {offer.blockReason}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={offer.blockedByClub}
                        onClick={() => commitCareer(openNegotiationForOffer(career, offer, false))}
                      >
                        협상 테이블 입장
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (career.phase === 'SUMMER_WINDOW') {
      const isFA = career.contract.yearsLeft <= 0;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Season Settlement Card */}
          {latestSeason && (
            <div className="sheet-elevated">
              <div className="section-kicker">SEASON COMPLETE · {latestSeason.seasonYear} 시즌 최종 결산</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 900 }}>
                  {latestSeason.clubName} · 리그 {latestSeason.leagueFinish}위/{latestSeason.leagueTeams}팀
                </h2>
                <span className="badge badge-green display-num" style={{ fontSize: '0.95rem' }}>
                  OVR {latestSeason.ovrStart} → {latestSeason.ovrEnd}
                </span>
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                {latestSeason.highlight}
              </p>

              <div className="stat-mini-grid" style={{ marginTop: 14 }}>
                <div className="stat-mini-cell">
                  <span className="stat-mini-label">출전 (선발)</span>
                  <span className="stat-mini-val">
                    {latestSeason.apps} ({latestSeason.starts})
                  </span>
                </div>
                <div className="stat-mini-cell">
                  <span className="stat-mini-label">시즌 평점</span>
                  <span className="stat-mini-val">{latestSeason.avgRating.toFixed(2)}</span>
                </div>
                {career.positionGroup === 'FW' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">골 / 도움 (xG차)</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.goals} / {latestSeason.metrics.assists}{' '}
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: latestSeason.metrics.xgDelta >= 0 ? 'var(--pitch-green)' : 'var(--crimson)' }}>
                        ({latestSeason.metrics.xgDelta >= 0 ? `+${latestSeason.metrics.xgDelta}` : latestSeason.metrics.xgDelta})
                      </span>
                    </span>
                  </div>
                )}
                {career.positionGroup === 'MF' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">키패스 / 패스%</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.keyPasses} / {latestSeason.metrics.passAcc}%
                    </span>
                  </div>
                )}
                {career.positionGroup === 'DF' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">클린시트 / 태클</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.cleanSheets} / {latestSeason.metrics.tacklesWon}
                    </span>
                  </div>
                )}
                {career.positionGroup === 'GK' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">선방률 / 클린시트</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.savePct}% / {latestSeason.metrics.cleanSheets}
                    </span>
                  </div>
                )}
              </div>

              {(latestSeason.trophies.length > 0 || latestSeason.awards.length > 0) && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                  {latestSeason.trophies.map((t, i) => (
                    <span key={`t-${i}`} className="badge badge-amber">
                      <Trophy size={12} /> {t}
                    </span>
                  ))}
                  {latestSeason.awards.map((a, i) => (
                    <span key={`a-${i}`} className="badge badge-green">
                      ★ {a}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Summer Transfer & Contract Market */}
          <div className="sheet">
            <div className="sheet-header">
              <div>
                <div className="section-kicker">SUMMER TRANSFER WINDOW · {career.seasonYear}</div>
                <h3 className="sheet-title" style={{ marginTop: 2 }}>
                  여름 이적시장 및 계약 결정 {isFA && <span className="badge badge-amber">FA 자유계약 상태!</span>}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!isFA ? (
                  <button
                    id="btn-summer-stay"
                    className="btn btn-primary btn-sm"
                    onClick={() => commitCareer(stayAtCurrentClubSummer(career))}
                  >
                    {club.name} 잔류 → 프리시즌
                  </button>
                ) : (
                  <button
                    id="btn-summer-renew"
                    className="btn btn-primary btn-sm"
                    onClick={() => commitCareer(openRenewalNegotiation(career))}
                  >
                    {club.name} 재계약 협상
                  </button>
                )}
                {!isFA && (
                  <button
                    id="btn-summer-ask-renew"
                    className="btn btn-secondary btn-sm"
                    onClick={() => commitCareer(openRenewalNegotiation(career))}
                  >
                    연봉·바이아웃 재협상
                  </button>
                )}
              </div>
            </div>

            {career.pendingOffers.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {career.scenario?.scenarioId === 'ONE_CLUB_LEGEND'
                  ? '원클럽 레전드 시나리오에서는 이적이 금지됩니다.'
                  : '도착한 타 구단 제안이 없습니다. 현재 팀에서 잔류하거나 재계약하세요.'}
              </p>
            ) : (
              <div className="choice-grid">
                {career.pendingOffers.map((offer, idx) => {
                  const oc = career.clubs[offer.clubId];
                  const ol = LEAGUES[oc.leagueId];
                  return (
                    <div
                      key={offer.id}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '10px',
                        padding: '14px 16px',
                        background: 'var(--bg-elevated)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                            {oc.name}{' '}
                            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                              ({ol.name} · 평균 OVR {oc.avgOvr})
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            <span className="badge badge-muted">전술: {TACTIC_INFO[oc.tactic].short}</span>
                            <span
                              className={`badge ${
                                offer.compatGrade === 'S' || offer.compatGrade === 'A'
                                  ? 'badge-green'
                                  : offer.compatGrade === 'B'
                                    ? 'badge-blue'
                                    : 'badge-red'
                              }`}
                            >
                              궁합 {offer.compatGrade}
                            </span>
                            <span className="badge badge-muted">{SQUAD_ROLE_KO[offer.squadRole]}</span>
                            <span className="badge badge-green num">초안 연봉 {offer.baseWage}억</span>
                            <span className="badge badge-muted num">바이아웃 {offer.buyout}억</span>
                          </div>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.77rem', color: 'var(--crimson)', fontWeight: 700, marginTop: 5 }}>
                              🔒 {offer.blockReason}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        id={`btn-offer-neg-${idx}`}
                        className="btn btn-primary btn-sm"
                        disabled={offer.blockedByClub}
                        onClick={() => commitCareer(openNegotiationForOffer(career, offer, false))}
                      >
                        {offer.isLoan ? '임대 협상' : '3턴 이적 협상'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    // PRESEASON STAGE
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Coach Diagnostics */}
        <div className="sheet">
          <div className="sheet-header">
            <span className="sheet-title">
              <ClipboardList size={18} color="#0e4d34" /> {career.seasonYear} 프리시즌 코치·스카우트 진단
            </span>
            <span className="badge badge-muted">{league.styleLabel} 리그</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {career.diagnostics.map((d, i) => (
              <div
                key={i}
                className={`diag-item ${d.severity === 'DANGER' ? 'danger' : d.severity === 'WARN' ? 'warn' : ''}`}
              >
                <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>{d.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{d.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Training & Role Conversion */}
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>
              <div className="section-kicker">PRESEASON PREPARATION</div>
              <h2 className="sheet-title" style={{ marginTop: 2 }}>
                <Sliders size={18} color="#0e4d34" /> 훈련 강도 · 집중 육성 · 역할 전환
              </h2>
            </div>
          </div>

          {/* Training Preset */}
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 8 }}>1. 훈련 강도 프리셋</div>
            <div className="mode-grid">
              {(
                [
                  { id: 'INTENSE', title: '고강도 육성', desc: '성장률 +32% · 피로 +18 (부상 위험↑)' },
                  { id: 'BALANCED', title: '밸런스 훈련', desc: '표준 성장 · 피로 +8 (안정적)' },
                  { id: 'RECOVERY', title: '몸 관리·회복', desc: '성장률 -32% · 피로 -14 (부상 예방)' },
                ] as { id: TrainingPreset; title: string; desc: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  id={`preset-${p.id}`}
                  type="button"
                  className={`choice-card ${career.trainingPreset === p.id ? 'selected' : ''}`}
                  style={{ padding: '12px 14px' }}
                  onClick={() => commitCareer(updatePreseasonConfig(career, { trainingPreset: p.id }))}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{p.title}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Focus 2 Stats */}
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 8 }}>
              2. 집중 육성 스탯 2개 (리그 요구 스탯: {statLabels[league.requiredStatIndices[0]]},{' '}
              {statLabels[league.requiredStatIndices[1]]})
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {statLabels.map((lbl, idx) => {
                const active = career.focusStats.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToggleFocus(idx)}
                  >
                    {lbl} {active ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role Conversion Training */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 6 }}>
              3. 전술 적응용 역할(Role) 전환 훈련 — 현재 팀 전술: [{TACTIC_INFO[club.tactic].name}]
            </div>
            <div className="mode-grid">
              {allPosRoles.map((r) => {
                const isCurrent = r.id === career.roleId;
                const isTarget = r.id === career.roleTrainingTargetId;
                const rCompat = getEffectiveCompatibility(r.id, club.tactic, career.traits);
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={isCurrent}
                    className={`choice-card ${isCurrent || isTarget ? 'selected' : ''}`}
                    style={{ padding: '11px 13px' }}
                    onClick={() =>
                      commitCareer(
                        updatePreseasonConfig(career, {
                          roleTrainingTargetId: isTarget ? undefined : r.id,
                        })
                      )
                    }
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.86rem' }}>{r.name}</strong>
                      <span
                        className={`badge ${
                          rCompat === 'S' || rCompat === 'A'
                            ? 'badge-green'
                            : rCompat === 'B'
                              ? 'badge-blue'
                              : 'badge-red'
                        }`}
                      >
                        궁합 {rCompat}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                      {isCurrent
                        ? '현재 장착 중인 역할'
                        : isTarget
                          ? `전환 훈련 예약됨 (${career.roleTrainingProgress}/2)`
                          : '클릭해 역할 전환 훈련 시작'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            id="btn-start-first-half"
            className="btn btn-primary btn-block"
            style={{ fontSize: '1rem', padding: '14px' }}
            onClick={() => commitCareer(startSeasonFirstHalf(career))}
          >
            {career.seasonYear} 시즌 전반기 시작하기 <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  };

  const renderStaffTab = () => (
    <div className="sheet-elevated">
      <div className="sheet-header">
        <div>
          <div className="section-kicker">CAREER INFRASTRUCTURE</div>
          <h2 className="sheet-title" style={{ marginTop: 2 }}>
            <Briefcase size={18} color="#0e4d34" /> 개인 스태프 팀 빌딩
          </h2>
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
          <div>
            고정 유지비: <strong className="num">{annualStaffUpkeep.toFixed(1)}억/시즌</strong>
          </div>
          <div style={{ color: 'var(--ink-secondary)' }}>
            에이전트 수수료: <strong>{agentPct}%</strong> · 세금 22%
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {(
          [
            { key: 'agent', title: '에이전트 (협상 인내심 · 빅클럽 오퍼)' },
            { key: 'coach', title: '전담 코치 (성장률 · 역할 전환 · 리그 적응)' },
            { key: 'medical', title: '메디컬/재활 팀 (피로 회복 · 부상 예방 · 노쇠 방어)' },
            { key: 'pr', title: 'PR/브랜딩 팀 (스폰서 수입 · 발롱도르/개인상 투표)' },
          ] as const
        ).map((group) => (
          <div key={group.key}>
            <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: 8 }}>{group.title}</div>
            <div className="form-grid-2">
              {STAFF_CATALOG[group.key].map((item) => {
                const selected = career.staff[group.key] === item.tier;
                const cantAfford = item.annualCost > career.wealth + career.contract.wage * 0.7;
                return (
                  <button
                    key={item.tier}
                    type="button"
                    disabled={cantAfford && !selected}
                    className={`choice-card ${selected ? 'selected' : ''}`}
                    style={{ padding: '12px 14px' }}
                    onClick={() => handleStaffChange(group.key, item.tier)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.88rem' }}>
                        Lv.{item.tier} {item.name}
                      </strong>
                      <span className="badge badge-muted num">
                        {item.agentFeePct !== undefined
                          ? `수수료 ${item.agentFeePct}%`
                          : `${item.annualCost}억/년`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                      {item.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderHistoryTab = () => (
    <div className="sheet-elevated">
      <div className="sheet-header">
        <span className="sheet-title">
          <Trophy size={18} color="#b46e09" /> 시즌별 통산 기록 ({career.history.length}시즌)
        </span>
        <span className="badge badge-muted">
          {POSITION_LABELS[career.position]} 전용 지표 반영
        </span>
      </div>

      {career.history.length === 0 ? (
        <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', padding: '20px 0' }}>
          첫 시즌을 마치면 이곳에 시즌별 상세 스탯과 우승/수상 기록이 누적됩니다.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>시즌</th>
                <th>나이</th>
                <th>소속팀</th>
                <th>OVR</th>
                <th>출전</th>
                <th>평점</th>
                <th>
                  {career.positionGroup === 'GK'
                    ? '선방/선방률/CS'
                    : career.positionGroup === 'DF'
                      ? 'CS/태클/공중%'
                      : career.positionGroup === 'MF'
                        ? '골/도움/키패스'
                        : '골/도움'}
                </th>
                <th>순위 · 하이라이트</th>
              </tr>
            </thead>
            <tbody>
              {[...career.history].reverse().map((r) => (
                <tr key={r.seasonYear}>
                  <td className="num" style={{ fontWeight: 700 }}>{r.seasonYear}</td>
                  <td className="num">{r.age}</td>
                  <td style={{ fontWeight: 700 }}>{r.clubName}</td>
                  <td className="num">
                    {r.ovrStart}→<strong>{r.ovrEnd}</strong>
                  </td>
                  <td className="num">{r.apps}</td>
                  <td className="num" style={{ fontWeight: 700, color: r.avgRating >= 7.3 ? 'var(--pitch-green)' : 'inherit' }}>
                    {r.avgRating.toFixed(2)}
                  </td>
                  <td className="num">
                    {career.positionGroup === 'GK'
                      ? `${r.metrics.saves} / ${r.metrics.savePct}% / ${r.metrics.cleanSheets}`
                      : career.positionGroup === 'DF'
                        ? `${r.metrics.cleanSheets} / ${r.metrics.tacklesWon} / ${r.metrics.aerialWinPct}%`
                        : career.positionGroup === 'MF'
                          ? `${r.metrics.goals} / ${r.metrics.assists} / ${r.metrics.keyPasses}`
                          : `${r.metrics.goals} / ${r.metrics.assists}`}
                  </td>
                  <td style={{ fontSize: '0.78rem' }}>
                    {r.leagueFinish}위 · {r.highlight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderNewsTab = () => (
    <div className="sheet-elevated">
      <div className="sheet-header">
        <span className="sheet-title">
          <Newspaper size={18} color="#0e4d34" /> 언론 보도 &amp; 라커룸 타임라인
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {career.news.slice(0, 30).map((n) => (
          <div
            key={n.id}
            className={`diag-item ${n.tone === 'CRITICAL' ? 'danger' : n.tone === 'NEUTRAL' ? 'warn' : ''}`}
          >
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', fontWeight: 700 }}>
              {n.seasonYear} {n.phaseLabel} · {n.source}
            </div>
            <div style={{ fontSize: '0.87rem', fontWeight: 700, marginTop: 2 }}>{n.headline}</div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <div className="brand-lockup">
            <span className="brand-title">PITCH &amp; FATE</span>
            <span className="brand-sub">
              {career.seasonYear} 시즌 · {career.seedLabel} · {career.difficulty}
            </span>
          </div>
          <div className="topbar-meta">
            <button
              id="btn-retire-trigger"
              className="topbar-btn"
              onClick={() => setConfirmRetire(true)}
            >
              은퇴하기
            </button>
            <button className="topbar-btn" onClick={() => setCareer(null)}>
              메인으로
            </button>
          </div>
        </div>
      </header>

      {confirmRetire && (
        <div
          style={{
            background: 'var(--crimson-tint)',
            borderBottom: '1px solid var(--crimson)',
            padding: '10px 20px',
          }}
        >
          <div
            style={{
              maxWidth: 1200,
              margin: '0 auto',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--crimson)' }}>
              <AlertTriangle size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              지금 만 {career.age}세로 은퇴하고 명예의 전당에 기록을 남기시겠습니까?
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                id="btn-confirm-retire"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setConfirmRetire(false);
                  commitCareer(retirePlayer(career));
                }}
              >
                은퇴 확정
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => setConfirmRetire(false)}>
                계속 뛰기
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="shell-container">
        <div className="career-grid">
          {/* Desktop always shows Sidebar; Mobile toggles with bottom nav */}
          <div className={mobileSection === 'DOSSIER' ? '' : 'desktop-only-sidebar'}>
            {renderSidebarDossier()}
          </div>

          <section style={{ minWidth: 0 }}>
            {!isLockedStage && (
              <div className="stage-tabs">
                <button
                  id="tab-play"
                  className={`stage-tab ${activeTab === 'PLAY' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('PLAY');
                    setMobileSection('PLAY');
                  }}
                >
                  시즌 진행
                </button>
                <button
                  id="tab-staff"
                  className={`stage-tab ${activeTab === 'STAFF' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('STAFF');
                    setMobileSection('STAFF');
                  }}
                >
                  개인 스태프 ({annualStaffUpkeep.toFixed(1)}억/년)
                </button>
                <button
                  id="tab-history"
                  className={`stage-tab ${activeTab === 'HISTORY' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('HISTORY');
                    setMobileSection('HISTORY');
                  }}
                >
                  커리어 기록 ({career.history.length})
                </button>
                <button
                  id="tab-news"
                  className={`stage-tab ${activeTab === 'NEWS' ? 'active' : ''}`}
                  onClick={() => setActiveTab('NEWS')}
                >
                  언론·뉴스 ({career.news.length})
                </button>
              </div>
            )}

            {isLockedStage || activeTab === 'PLAY'
              ? renderPlayStage()
              : activeTab === 'STAFF'
                ? renderStaffTab()
                : activeTab === 'HISTORY'
                  ? renderHistoryTab()
                  : renderNewsTab()}
          </section>
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="mobile-nav" aria-label="모바일 하단 메뉴">
        <button
          className={`mobile-nav-btn ${mobileSection === 'PLAY' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('PLAY');
            setActiveTab('PLAY');
          }}
        >
          <Activity size={18} />
          진행
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'DOSSIER' ? 'active' : ''}`}
          onClick={() => setMobileSection('DOSSIER')}
        >
          <Shield size={18} />
          선수정보
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'STAFF' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('STAFF');
            setActiveTab('STAFF');
          }}
        >
          <Users size={18} />
          스태프
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'HISTORY' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('HISTORY');
            setActiveTab('HISTORY');
          }}
        >
          <Trophy size={18} />
          기록
        </button>
      </nav>
    </>
  );
}
