'use client';

import React, { useState, useSyncExternalStore } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Flame,
  Home,
  Lock,
  LogOut,
  Newspaper,
  Shield,
  Sliders,
  Sparkles,
  Star,
  Trophy,
  Users,
  Zap,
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
  CompatibilityGrade,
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
  statsToArray,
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

const DIFFICULTY_KO: Record<string, string> = {
  PRO: '프로',
  WORLD_CLASS: '월드클래스',
  HARDCORE: '하드코어',
};

const FORM_LABEL: Record<number, { text: string; cls: string }> = {
  [-2]: { text: '슬럼프 (-10%)', cls: 'badge-red' },
  [-1]: { text: '컨디션 저하 (-5%)', cls: 'badge-amber' },
  [0]: { text: '컨디션 보통', cls: 'badge-muted' },
  [1]: { text: '상승세 (+5%)', cls: 'badge-green' },
  [2]: { text: '존(Zone) (+10%)', cls: 'badge-gold' },
};

const SEASON_STEPS = [
  { id: 'PRESEASON', label: '프리시즌' },
  { id: 'HALF1', label: '전반기' },
  { id: 'WINTER', label: '겨울 시장' },
  { id: 'HALF2', label: '후반기' },
  { id: 'SUMMER', label: '결산·이적' },
] as const;

function getSeasonStepIndex(career: CareerState): number {
  if (career.phase === 'PRESEASON') return 0;
  if (career.phase === 'WINTER_WINDOW' || career.phase === 'CRISIS_EVENT') return 2;
  if (career.phase === 'SUMMER_WINDOW') return 4;
  if (career.phase === 'NEGOTIATION') {
    return career.half === 1 ? 2 : 4;
  }
  return career.half === 1 ? 1 : 3;
}

function compatBadgeClass(grade: CompatibilityGrade): string {
  if (grade === 'S') return 'badge-gold';
  if (grade === 'A') return 'badge-green';
  if (grade === 'B') return 'badge-blue';
  if (grade === 'C') return 'badge-amber';
  return 'badge-red';
}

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
  const [mobileSection, setMobileSection] = useState<'PLAY' | 'DOSSIER' | 'STAFF' | 'HISTORY' | 'NEWS'>('PLAY');
  const [dossierTab, setDossierTab] = useState<'STATS' | 'CLUB'>('STATS');
  const [showBriefing, setShowBriefing] = useState(true);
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  /* ==================== LANDING / DRAFT ==================== */
  if (!career) {
    return (
      <>
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="brand-lockup">
              <span className="brand-mark">PF</span>
              <span className="brand-title">PITCH &amp; FATE</span>
              <span className="brand-sub">1인 축구 커리어 전략 시뮬레이션</span>
            </div>
            <div className="topbar-meta">
              <span className="topbar-chip">로그인 없이 플레이</span>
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
            setMobileSection('PLAY');
            commitCareer(newCareer);
          }}
        />
      </>
    );
  }

  /* ==================== RETIRED VIEW ==================== */
  if (career.phase === 'RETIRED' && career.summary) {
    return (
      <>
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="brand-lockup">
              <span className="brand-mark">PF</span>
              <span className="brand-title">PITCH &amp; FATE</span>
              <span className="brand-sub">은퇴 리포트</span>
            </div>
            <button className="topbar-btn" onClick={() => setCareer(null)}>
              <Home size={14} /> 메인 화면
            </button>
          </div>
        </header>
        <RetiredSummaryView state={career} onStartNew={() => setCareer(null)} />
      </>
    );
  }

  /* ==================== ACTIVE CAREER COMPUTED ==================== */
  const club = career.clubs[career.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const roleDef = getRoleById(career.roleId);
  const compat = getEffectiveCompatibility(career.roleId, club.tactic, career.traits);
  const statLabels = getStatLabels(career.position);
  const statValues = statsToArray(career.stats);
  const allPosRoles = getRolesForPosition(career.position);
  const isLockedStage =
    career.phase === 'CLUTCH_MATCH' ||
    career.phase === 'CRISIS_EVENT' ||
    career.phase === 'NEGOTIATION';

  const latestSeason = career.history[career.history.length - 1];
  const stepIndex = getSeasonStepIndex(career);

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

  /* ==================== LEFT SIDEBAR: PLAYER DOSSIER ==================== */
  const renderSidebarDossier = () => (
    <aside className="sidebar-sticky">
      {/* Pro Player Identity Card */}
      <div className="player-card-hero">
        <div className="player-card-accent" style={{ background: club.primaryColor }} />
        <div className="player-card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'flex', gap: 11, alignItems: 'center', minWidth: 0 }}>
              <div className="club-crest" style={{ background: club.primaryColor, color: '#ffffff' }}>
                {club.shortName}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: '1.12rem', lineHeight: 1.2, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                  <span>{career.name}</span>
                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                    만 {career.age}세
                  </span>
                </div>
                <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {club.name} · {league.name}
                </div>
              </div>
            </div>

            <div className={`ovr-shield ${career.ovr >= 85 ? 'gold' : ''}`}>
              <span className="ovr-shield-val">{career.ovr}</span>
              <span className="ovr-shield-lbl">OVR</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 12 }}>
            <span className="badge badge-muted">
              {career.position} · {roleDef.name}
            </span>
            <span className={`badge ${compatBadgeClass(compat)}`}>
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

          {/* Core Status Meters */}
          <div className="meter-list" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <div>
              <div className="meter-row-head">
                <span>피로도 / 부상 위험</span>
                <strong className="num" style={{ color: career.fatigue >= 70 ? '#f87171' : career.fatigue >= 50 ? '#fbbf24' : '#4ade80' }}>
                  {career.fatigue} / 100
                </strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${career.fatigue}%`,
                    background:
                      career.fatigue >= 70 ? '#ef4444' : career.fatigue >= 50 ? '#f59e0b' : '#22c55e',
                  }}
                />
              </div>
            </div>

            <div>
              <div className="meter-row-head">
                <span>감독 신뢰도</span>
                <strong className="num" style={{ color: career.trust < 35 ? '#f87171' : '#4ade80' }}>
                  {career.trust} / 100
                </strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${career.trust}%`,
                    background: career.trust < 35 ? '#ef4444' : '#22c55e',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className={`badge ${FORM_LABEL[career.form]?.cls ?? 'badge-muted'}`}>
                {FORM_LABEL[career.form]?.text ?? '보통'}
              </span>
              <span className="badge badge-muted num">명성 {career.reputation}</span>
            </div>
          </div>

          {/* Compact Finance & Contract Strip */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border-subtle)',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              fontSize: '0.76rem',
            }}
          >
            <div>
              <div style={{ color: 'var(--ink-tertiary)' }}>연봉</div>
              <strong className="display-num" style={{ fontSize: '1.05rem' }}>{career.contract.wage}억</strong>
            </div>
            <div>
              <div style={{ color: 'var(--ink-tertiary)' }}>계약/방출</div>
              <strong className="display-num" style={{ fontSize: '1.05rem' }}>
                {career.contract.yearsLeft}년/{career.contract.buyout > 0 ? `${career.contract.buyout}억` : '-'}
              </strong>
            </div>
            <div>
              <div style={{ color: 'var(--ink-tertiary)' }}>보유 자산</div>
              <strong className="display-num" style={{ fontSize: '1.05rem', color: '#4ade80' }}>
                {career.wealth.toFixed(1)}억
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Tabbed Detail Sheet: Keeps Sidebar Compact */}
      <div className="sheet">
        <div className="dossier-subtabs">
          <button
            type="button"
            className={`dossier-subtab ${dossierTab === 'STATS' ? 'active' : ''}`}
            onClick={() => setDossierTab('STATS')}
          >
            능력치 · 특성 ({career.traits.length}/3)
          </button>
          <button
            type="button"
            className={`dossier-subtab ${dossierTab === 'CLUB' ? 'active' : ''}`}
            onClick={() => setDossierTab('CLUB')}
          >
            구단 · 전술
          </button>
        </div>

        {dossierTab === 'STATS' ? (
          <>
            <RadarChart
              position={career.position}
              stats={career.stats}
              size={228}
              highlightIndices={career.focusStats}
            />
            {career.traits.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {career.traits.map((tid) => {
                  const t = TRAITS[tid];
                  return (
                    <div
                      key={tid}
                      style={{
                        fontSize: '0.75rem',
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: t.category === 'DOUBLE_EDGED' ? 'var(--amber-tint)' : 'var(--pitch-tint)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <strong style={{ color: t.category === 'DOUBLE_EDGED' ? '#fbbf24' : '#4ade80' }}>
                        {t.name}
                      </strong>
                      <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {t.upside}
                        {t.downside && <span style={{ color: '#f87171' }}> / {t.downside}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', textAlign: 'center', marginTop: 8 }}>
                시즌 중 멘토링 이벤트로 특성을 최대 3개 각인할 수 있습니다.
              </p>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,0,0,0.22)' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>감독</span>
              <strong>{club.managerName}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,0,0,0.22)' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>팀 전술</span>
              <strong>{TACTIC_INFO[club.tactic].name}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,0,0,0.22)' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>팀 평균 OVR</span>
              <strong className="display-num" style={{ fontSize: '0.98rem' }}>{club.avgOvr}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,0,0,0.22)' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>리그 요구 스탯</span>
              <strong style={{ color: '#facc15' }}>
                {statLabels[league.requiredStatIndices[0]]}, {statLabels[league.requiredStatIndices[1]]}
              </strong>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)', lineHeight: 1.5 }}>
              {TACTIC_INFO[club.tactic].desc}
            </p>
          </div>
        )}
      </div>

      {/* Scenario Mission Tracker */}
      {career.scenario && (
        <div
          className="sheet"
          style={{
            background: 'rgba(234, 179, 8, 0.08)',
            borderColor: 'rgba(250, 204, 21, 0.32)',
          }}
        >
          <div className="section-kicker" style={{ color: '#facc15' }}>
            시나리오 미션 ({career.scenario.deadlineSeason} 마감)
          </div>
          <div style={{ fontWeight: 800, fontSize: '0.92rem', marginTop: 4 }}>{career.scenario.title}</div>
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
            {career.scenario.objectiveText}
          </p>
          <div style={{ marginTop: 8 }}>
            <span
              className={`badge ${
                career.scenario.status === 'COMPLETED'
                  ? 'badge-green'
                  : career.scenario.status === 'FAILED'
                    ? 'badge-red'
                    : 'badge-gold'
              }`}
            >
              {career.scenario.status === 'COMPLETED'
                ? '미션 클리어!'
                : career.scenario.status === 'FAILED'
                  ? '미션 실패'
                  : `진행 중 · 남은 ${Math.max(0, career.scenario.deadlineSeason - career.seasonYear + 1)}시즌`}
            </span>
          </div>
        </div>
      )}
    </aside>
  );

  /* ==================== MAIN PLAY STAGE ==================== */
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
        <div className="sheet-elevated stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="section-kicker" style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Zap size={13} /> 전환점 · {career.seasonYear} {career.half === 1 ? '전반기' : '후반기'} 돌발 상황
            </div>
            <h2 style={{ fontSize: '1.38rem', fontWeight: 900, marginTop: 6, letterSpacing: '-0.02em' }}>
              {cr.title}
            </h2>
            <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', marginTop: 8, lineHeight: 1.65 }}>
              {cr.description}
            </p>
          </div>

          <div className="stat-mini-grid">
            <div className="stat-mini-cell">
              <span className="stat-mini-label">피로도</span>
              <span className="stat-mini-val" style={{ color: career.fatigue >= 70 ? '#f87171' : '#ffffff' }}>
                {career.fatigue}
              </span>
            </div>
            <div className="stat-mini-cell">
              <span className="stat-mini-label">감독 신뢰도</span>
              <span className="stat-mini-val">{career.trust}</span>
            </div>
            <div className="stat-mini-cell">
              <span className="stat-mini-label">명성</span>
              <span className="stat-mini-val">{career.reputation}</span>
            </div>
          </div>

          <div className="choice-grid">
            {cr.options.map((opt, idx) => (
              <button
                key={opt.id}
                id={`crisis-opt-${idx}`}
                className="choice-card"
                onClick={() => commitCareer(resolveCrisisOption(career, opt.id))}
              >
                <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#ffffff' }}>{opt.label}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <span className="badge badge-green">기대 효과: {opt.effectHint}</span>
                  <span className="badge badge-amber">리스크: {opt.riskHint}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (career.phase === 'WINTER_WINDOW') {
      const avgHalf =
        career.currentHalfApps > 0
          ? (career.currentHalfRatingSum / career.currentHalfApps).toFixed(2)
          : '6.50';
      return (
        <div className="stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sheet-elevated">
            <div className="sheet-header">
              <div>
                <div className="section-kicker" style={{ color: '#38bdf8' }}>
                  {career.seasonYear} 시즌 겨울 이적시장
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: 3 }}>
                  전반기 중간 결산 &amp; 겨울 전략 선택
                </h2>
              </div>
              <button
                id="btn-winter-proceed"
                className="btn btn-primary"
                onClick={() => commitCareer(handleWinterDecision(career, 'PROCEED'))}
              >
                잔류하고 후반기 돌입 <ArrowRight size={16} />
              </button>
            </div>

            {career.lastEventMessage && (
              <div className="diag-item" style={{ marginBottom: 14 }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{career.lastEventMessage}</div>
              </div>
            )}

            <div className="stat-mini-grid" style={{ marginBottom: 18 }}>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">전반기 출전 (선발)</span>
                <span className="stat-mini-val">
                  {career.currentHalfApps}{' '}
                  <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>({career.currentHalfStarts})</span>
                </span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">전반기 평균 평점</span>
                <span className="stat-mini-val" style={{ color: Number(avgHalf) >= 7.2 ? '#4ade80' : '#ffffff' }}>
                  {avgHalf}
                </span>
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

            {/* Winter Tactical Actions */}
            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="section-kicker" style={{ marginBottom: 10 }}>
                겨울 특수 행동 (선택 사항)
              </div>
              <div className="mode-grid">
                <button
                  id="btn-winter-rehab"
                  type="button"
                  className="choice-card"
                  disabled={career.wealth < 0.5}
                  onClick={() => commitCareer(handleWinterDecision(career, 'MEDICAL_CAMP'))}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.88rem' }}>겨울 재활 캠프</strong>
                    <span className="badge badge-green">-0.5억</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    피로 -24 회복 후 후반기 돌입
                  </div>
                  {career.wealth < 0.5 && (
                    <span className="disabled-reason">
                      자산 부족: 0.5억 필요, 현재 {career.wealth.toFixed(1)}억
                    </span>
                  )}
                </button>

                {!career.winterActionUsed && career.scenario?.scenarioId !== 'ONE_CLUB_LEGEND' && (
                  <>
                    <button
                      id="btn-winter-leak"
                      type="button"
                      className="choice-card"
                      onClick={() => commitCareer(handleWinterDecision(career, 'AGENT_LEAK'))}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.88rem' }}>언론 플레이</strong>
                        <span className="badge badge-amber">신뢰 -14</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                        바이아웃 인하 압박 및 이적 오퍼 유도
                      </div>
                    </button>

                    <button
                      id="btn-winter-strike"
                      type="button"
                      className="choice-card"
                      onClick={() => commitCareer(handleWinterDecision(career, 'STRIKE'))}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.88rem', color: '#f87171' }}>훈련 불참·태업</strong>
                        <span className="badge badge-red">50% 도박</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                        이적 강행 (실패 시 2군 강등)
                      </div>
                    </button>
                  </>
                )}
              </div>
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
                    <div key={offer.id} className="offer-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{oc.name}</span>
                            <span className="badge badge-blue">{offer.isLoan ? '임대' : '완전 이적'}</span>
                            <span style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                              {ol.name} · 팀 OVR {oc.avgOvr}
                            </span>
                          </div>
                          <div className="offer-decision">
                            <span>역할 <strong>{SQUAD_ROLE_KO[offer.squadRole]}</strong></span>
                            <span>궁합 <strong>{offer.compatGrade}</strong></span>
                            <span>초안 연봉 <strong>{offer.baseWage}억</strong></span>
                            <span>{TACTIC_INFO[oc.tactic].short} 전술</span>
                          </div>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.76rem', color: '#f87171', fontWeight: 700, marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Lock size={12} /> {offer.blockReason}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={offer.blockedByClub}
                        onClick={() => commitCareer(openNegotiationForOffer(career, offer, false))}
                      >
                        협상하기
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
      const ovrDelta = latestSeason ? latestSeason.ovrEnd - latestSeason.ovrStart : 0;
      return (
        <div className="stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Season Settlement Card */}
          {latestSeason && (
            <div className="sheet-elevated">
              <div className="sheet-header">
                <div>
                  <div className="section-kicker" style={{ color: '#4ade80' }}>
                    {latestSeason.seasonYear} 시즌 최종 결산
                  </div>
                  <h2 style={{ fontSize: '1.42rem', fontWeight: 900, marginTop: 3 }}>
                    {latestSeason.clubName} · 리그 {latestSeason.leagueFinish}위/{latestSeason.leagueTeams}팀
                  </h2>
                </div>
                <span className={`badge display-num ${ovrDelta >= 0 ? 'badge-green' : 'badge-red'}`} style={{ fontSize: '1rem', padding: '6px 12px' }}>
                  OVR {latestSeason.ovrStart} → {latestSeason.ovrEnd} ({ovrDelta >= 0 ? `+${ovrDelta}` : ovrDelta})
                </span>
              </div>

              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
                {latestSeason.highlight}
              </p>

              <div className="stat-mini-grid">
                <div className="stat-mini-cell">
                  <span className="stat-mini-label">출전 (선발)</span>
                  <span className="stat-mini-val">
                    {latestSeason.apps}{' '}
                    <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>({latestSeason.starts})</span>
                  </span>
                </div>
                <div className="stat-mini-cell">
                  <span className="stat-mini-label">시즌 평균 평점</span>
                  <span className="stat-mini-val" style={{ color: latestSeason.avgRating >= 7.3 ? '#4ade80' : '#ffffff' }}>
                    {latestSeason.avgRating.toFixed(2)}
                  </span>
                </div>
                {career.positionGroup === 'FW' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">골 / 도움 (xG차)</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.goals} / {latestSeason.metrics.assists}{' '}
                      <span style={{ fontSize: '0.82rem', color: latestSeason.metrics.xgDelta >= 0 ? '#4ade80' : '#f87171' }}>
                        ({latestSeason.metrics.xgDelta >= 0 ? `+${latestSeason.metrics.xgDelta}` : latestSeason.metrics.xgDelta})
                      </span>
                    </span>
                  </div>
                )}
                {career.positionGroup === 'MF' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">키패스 / 패스 성공률</span>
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
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                  {latestSeason.trophies.map((t, i) => (
                    <span key={`t-${i}`} className="badge badge-gold">
                      <Trophy size={12} /> {t}
                    </span>
                  ))}
                  {latestSeason.awards.map((a, i) => (
                    <span key={`a-${i}`} className="badge badge-green">
                      <Star size={12} /> {a}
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
                <div className="section-kicker" style={{ color: '#facc15' }}>
                  {career.seasonYear} 시즌을 앞둔 여름 이적시장
                </div>
                <h3 className="sheet-title" style={{ marginTop: 3 }}>
                  여름 이적시장 &amp; 계약 결정 {isFA && <span className="badge badge-gold">FA 자유계약</span>}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {!isFA ? (
                  <button
                    id="btn-summer-stay"
                    className="btn btn-primary btn-sm"
                    onClick={() => commitCareer(stayAtCurrentClubSummer(career))}
                  >
                    {club.name} 잔류 → 다음 프리시즌 <ArrowRight size={14} />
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
                  ? '원클럽 레전드 시나리오에서는 타 구단 이적이 금지됩니다.'
                  : '도착한 타 구단 제안이 없습니다. 현재 팀에서 잔류하거나 재계약을 진행하세요.'}
              </p>
            ) : (
              <div className="choice-grid">
                {career.pendingOffers.map((offer, idx) => {
                  const oc = career.clubs[offer.clubId];
                  const ol = LEAGUES[oc.leagueId];
                  return (
                    <div key={offer.id} className="offer-row">
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{oc.name}</span>
                            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                              {ol.name} · 팀 평균 OVR {oc.avgOvr}
                            </span>
                          </div>
                          <div className="offer-decision">
                            <span>역할 <strong>{SQUAD_ROLE_KO[offer.squadRole]}</strong></span>
                            <span>궁합 <strong>{offer.compatGrade}</strong></span>
                            <span>초안 연봉 <strong>{offer.baseWage}억</strong></span>
                            <span>바이아웃 <strong>{offer.buyout}억</strong></span>
                            <span>{TACTIC_INFO[oc.tactic].short} 전술</span>
                          </div>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.76rem', color: '#f87171', fontWeight: 700, marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Lock size={12} /> {offer.blockReason}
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
                        {offer.isLoan ? '임대 협상하기' : '이적 협상하기'}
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

    /* ==================== PRESEASON STAGE ==================== */
    const warnCount = career.diagnostics.filter((d) => d.severity === 'DANGER' || d.severity === 'WARN').length;

    return (
      <div className="stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Compact Collapsible Coach Briefing */}
        <div className="sheet" style={{ padding: '14px 18px' }}>
          <button
            type="button"
            onClick={() => setShowBriefing((v) => !v)}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span className="sheet-title" style={{ fontSize: '0.96rem' }}>
              <ClipboardList size={17} color="#4ade80" /> {career.seasonYear} 프리시즌 코치 브리핑
              {warnCount > 0 && <span className="badge badge-amber">주의 {warnCount}건</span>}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              <span className="badge badge-muted">{league.styleLabel} 리그</span>
              {showBriefing ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </span>
          </button>

          {showBriefing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              {career.diagnostics.map((d, i) => (
                <div
                  key={i}
                  className={`diag-item ${d.severity === 'DANGER' ? 'danger' : d.severity === 'WARN' ? 'warn' : ''}`}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>{d.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{d.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unified Preseason Control Deck */}
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>
              <div className="section-kicker" style={{ color: '#4ade80' }}>프리시즌 준비</div>
              <h2 className="sheet-title" style={{ marginTop: 3, fontSize: '1.16rem' }}>
                <Sliders size={18} color="#4ade80" /> 시즌 훈련 · 집중 육성 · 역할 전환
              </h2>
            </div>
            <span className="badge badge-muted">팀 전술: {TACTIC_INFO[club.tactic].name}</span>
          </div>

          {/* 1. Training Preset */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 9 }}>
              1. 훈련 강도 프리셋
            </div>
            <div className="mode-grid">
              {(
                [
                  { id: 'INTENSE', title: '고강도 육성', chip1: '성장 +32%', chip2: '피로 +18', chip2Cls: 'badge-red' },
                  { id: 'BALANCED', title: '밸런스 훈련', chip1: '표준 성장', chip2: '피로 +8', chip2Cls: 'badge-blue' },
                  { id: 'RECOVERY', title: '몸 관리·회복', chip1: '성장 -32%', chip2: '피로 -14', chip2Cls: 'badge-green' },
                ] as { id: TrainingPreset; title: string; chip1: string; chip2: string; chip2Cls: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  id={`preset-${p.id}`}
                  type="button"
                  className={`choice-card ${career.trainingPreset === p.id ? 'selected' : ''}`}
                  style={{ padding: '12px 14px' }}
                  onClick={() => commitCareer(updatePreseasonConfig(career, { trainingPreset: p.id }))}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#ffffff' }}>{p.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    <span className="badge badge-muted">{p.chip1}</span>
                    <span className={`badge ${p.chip2Cls}`}>{p.chip2}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Focus 2 Stats */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 9 }}>
              <span style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                2. 집중 육성 스탯 2개
              </span>
              <span style={{ fontSize: '0.75rem', color: '#facc15', fontWeight: 700 }}>
                <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                리그 필수: {statLabels[league.requiredStatIndices[0]]}, {statLabels[league.requiredStatIndices[1]]}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {statLabels.map((lbl, idx) => {
                const active = career.focusStats.includes(idx);
                const isLeagueReq = league.requiredStatIndices.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-amber' : 'btn-secondary'}`}
                    onClick={() => handleToggleFocus(idx)}
                  >
                    {isLeagueReq && <Star size={12} fill="currentColor" />}
                    {lbl}
                    <span className="display-num" style={{ opacity: 0.85 }}>
                      {statValues[idx]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Role Conversion Training */}
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 9 }}>
              3. 전술 적응용 역할 전환 훈련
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
                    style={{ padding: '12px 14px' }}
                    onClick={() =>
                      commitCareer(
                        updatePreseasonConfig(career, {
                          roleTrainingTargetId: isTarget ? undefined : r.id,
                        })
                      )
                    }
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.88rem', color: '#ffffff' }}>{r.name}</strong>
                      <span className={`badge ${compatBadgeClass(rCompat)}`}>궁합 {rCompat}</span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: isTarget ? '#4ade80' : 'var(--ink-secondary)', marginTop: 6 }}>
                      {isCurrent
                        ? '현재 장착 중인 역할'
                        : isTarget
                          ? `전환 훈련 예약됨 (${career.roleTrainingProgress}/2)`
                          : '클릭해 역할 전환 훈련 예약'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kickoff CTA */}
          <button
            id="btn-start-first-half"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => commitCareer(startSeasonFirstHalf(career))}
          >
            <Flame size={18} /> {career.seasonYear} 시즌 전반기 킥오프 <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  };

  /* ==================== STAFF TAB ==================== */
  const renderStaffTab = () => (
    <div className="sheet-elevated stage-enter">
      <div className="sheet-header">
        <div>
          <div className="section-kicker" style={{ color: '#4ade80' }}>개인 스태프</div>
          <h2 className="sheet-title" style={{ marginTop: 3 }}>
            <Briefcase size={18} color="#4ade80" /> 개인 스태프 팀 빌딩
          </h2>
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
          <div>
            고정 유지비: <strong className="display-num" style={{ fontSize: '1rem', color: '#facc15' }}>{annualStaffUpkeep.toFixed(1)}억/시즌</strong>
          </div>
          <div style={{ color: 'var(--ink-secondary)', fontSize: '0.75rem' }}>
            에이전트 수수료 {agentPct}% · 세금 22%
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {(
          [
            { key: 'agent', title: '에이전트 (협상 인내심 · 빅클럽 오퍼)' },
            { key: 'coach', title: '전담 코치 (성장률 · 역할 전환 · 리그 적응)' },
            { key: 'medical', title: '메디컬/재활 팀 (피로 회복 · 부상 예방 · 노쇠 방어)' },
            { key: 'pr', title: 'PR/브랜딩 팀 (스폰서 수입 · 발롱도르/개인상 투표)' },
          ] as const
        ).map((group) => (
          <div key={group.key}>
            <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>
              {group.title}
            </div>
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.9rem' }}>
                        Lv.{item.tier} {item.name}
                      </strong>
                      <span className={`badge num ${selected ? 'badge-green' : 'badge-muted'}`}>
                        {item.agentFeePct !== undefined
                          ? `수수료 ${item.agentFeePct}%`
                          : `${item.annualCost}억/년`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                      {item.summary}
                    </div>
                    {cantAfford && !selected && (
                      <span className="disabled-reason">
                        자산 부족: 연 {item.annualCost}억 유지비를 현재 자산 {career.wealth.toFixed(1)}억과 예상 수입으로 감당할 수 없습니다.
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  /* ==================== HISTORY TAB ==================== */
  const renderHistoryTab = () => (
    <div className="sheet-elevated stage-enter">
      <div className="sheet-header">
        <span className="sheet-title">
          <Trophy size={18} color="#facc15" /> 시즌별 통산 기록 ({career.history.length}시즌)
        </span>
        <span className="badge badge-muted">
          {POSITION_LABELS[career.position]} 전용 지표
        </span>
      </div>

      {career.history.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '32px 12px', color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
          첫 시즌을 마치면 이곳에 시즌별 상세 스탯과 우승/수상 기록이 누적됩니다.
        </div>
      ) : (
        <>
          <p className="table-scroll-hint">표는 좌우로 밀어서 볼 수 있습니다.</p>
          <div className="table-scroll">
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
                  <td className="display-num" style={{ fontWeight: 800 }}>{r.seasonYear}</td>
                  <td className="num">{r.age}</td>
                  <td style={{ fontWeight: 700 }}>{r.clubName}</td>
                  <td className="num">
                    {r.ovrStart}→<strong style={{ color: '#4ade80' }}>{r.ovrEnd}</strong>
                  </td>
                  <td className="num">{r.apps}</td>
                  <td className="num" style={{ fontWeight: 800, color: r.avgRating >= 7.3 ? '#4ade80' : 'inherit' }}>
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
                  <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    {r.leagueFinish}위 · {r.highlight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </div>
  );

  /* ==================== NEWS TAB ==================== */
  const renderNewsTab = () => (
    <div className="sheet-elevated stage-enter">
      <div className="sheet-header">
        <span className="sheet-title">
          <Newspaper size={18} color="#4ade80" /> 언론 보도 &amp; 라커룸 타임라인
        </span>
        <span className="badge badge-muted">{career.news.length}건</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {career.news.slice(0, 30).map((n) => (
          <div
            key={n.id}
            className={`diag-item ${n.tone === 'CRITICAL' ? 'danger' : n.tone === 'NEUTRAL' ? 'warn' : ''}`}
          >
            <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', fontWeight: 700 }}>
              {n.seasonYear} {n.phaseLabel} · {n.source}
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, marginTop: 3 }}>{n.headline}</div>
          </div>
        ))}
      </div>
    </div>
  );

  /* ==================== RENDER SHELL ==================== */
  return (
    <>
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <div className="brand-lockup">
            <span className="brand-mark">PF</span>
            <span className="brand-title">PITCH &amp; FATE</span>
            <span className="brand-sub">
              {career.phase === 'SUMMER_WINDOW' && latestSeason
                ? `${latestSeason.seasonYear} 시즌 결산 · 다음 시즌 준비`
                : `${career.seasonYear} 시즌`} · {career.seedLabel} · {DIFFICULTY_KO[career.difficulty] ?? career.difficulty}
            </span>
          </div>
          <div className="topbar-meta">
            <button
              id="btn-retire-trigger"
              className="topbar-btn"
              onClick={() => setConfirmRetire(true)}
            >
              <LogOut size={13} /> 은퇴
            </button>
            <button className="topbar-btn" onClick={() => setCareer(null)}>
              <Home size={13} /> 메인
            </button>
          </div>
        </div>
      </header>

      {/* Season Progress Stepper */}
      <div className="season-stepper-bar">
        <div className="season-stepper-inner">
          <div className="stepper-track" aria-label="시즌 진행 단계">
            {SEASON_STEPS.map((st, idx) => (
              <React.Fragment key={st.id}>
                <span
                  className={`stepper-node ${
                    idx === stepIndex ? 'current' : idx < stepIndex ? 'done' : ''
                  }`}
                >
                  <span className="stepper-dot" />
                  {st.label}
                </span>
                {idx < SEASON_STEPS.length - 1 && (
                  <span className={`stepper-line ${idx < stepIndex ? 'done' : ''}`} />
                )}
              </React.Fragment>
            ))}
          </div>
          <span className="badge badge-muted display-num" style={{ flexShrink: 0 }}>
            {career.phase === 'SUMMER_WINDOW' && latestSeason ? `${latestSeason.seasonYear} 시즌 결산` : `${career.seasonYear} 시즌`}
          </span>
        </div>
      </div>

      {/* Retire Confirmation Banner */}
      {confirmRetire && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.16)',
            borderBottom: '1px solid rgba(239, 68, 68, 0.45)',
            padding: '11px 22px',
          }}
        >
          <div
            style={{
              maxWidth: 1240,
              margin: '0 auto',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={16} />
              지금 만 {career.age}세로 은퇴하고 명예의 전당에 커리어를 기록하시겠습니까?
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

          <section
            style={{ minWidth: 0 }}
            className={mobileSection === 'DOSSIER' ? 'desktop-only-sidebar' : ''}
          >
            {!isLockedStage && (
              <div className="stage-tabs desktop-only-tabs">
                <button
                  id="tab-play"
                  className={`stage-tab ${activeTab === 'PLAY' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('PLAY');
                    setMobileSection('PLAY');
                  }}
                >
                  <Activity size={15} /> 시즌 진행
                </button>
                <button
                  id="tab-staff"
                  className={`stage-tab ${activeTab === 'STAFF' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('STAFF');
                    setMobileSection('STAFF');
                  }}
                >
                  <Users size={15} /> 개인 스태프 ({annualStaffUpkeep.toFixed(1)}억)
                </button>
                <button
                  id="tab-history"
                  className={`stage-tab ${activeTab === 'HISTORY' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('HISTORY');
                    setMobileSection('HISTORY');
                  }}
                >
                  <Trophy size={15} /> 커리어 기록 ({career.history.length})
                </button>
                <button
                  id="tab-news"
                  className={`stage-tab ${activeTab === 'NEWS' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('NEWS');
                    setMobileSection('NEWS');
                  }}
                >
                  <Newspaper size={15} /> 언론·뉴스 ({career.news.length})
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

      {/* Mobile Bottom Nav (5 synced tabs, no duplicate top tabs on mobile) */}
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
          선수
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
        <button
          className={`mobile-nav-btn ${mobileSection === 'NEWS' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('NEWS');
            setActiveTab('NEWS');
          }}
        >
          <Newspaper size={18} />
          뉴스
        </button>
      </nav>
    </>
  );
}
