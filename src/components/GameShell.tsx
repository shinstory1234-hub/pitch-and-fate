'use client';

import { Plan, Midpoint, Scout, Review } from './CareerPlan';
import { budget } from '@/engine/strategy';
import React, { useState, useSyncExternalStore } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  Newspaper,
  Shield,
  Star,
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
  quickSimClutchMatch,
  resolveCrisisOption,
  retirePlayer,
  startSeasonFirstHalf,
  stayAtCurrentClubSummer,
  updatePreseasonConfig,
} from '@/engine/simulator';
import { getCareerLadder, getOfferStepTag } from '@/engine/reactions';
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
import { StartAndDraft, SportIcon } from './StartAndDraft';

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
  [2]: { text: '최상 (+10%)', cls: 'badge-gold' },
};

const SEASON_STEPS = [
  { id: 'PRESEASON', label: '프리시즌' },
  { id: 'HALF1', label: '전반기' },
  { id: 'WINTER', label: '겨울 시장' },
  { id: 'HALF2', label: '후반기' },
  { id: 'SUMMER', label: '시즌 결산' },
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
  const [showBriefing, setShowBriefing] = useState(false);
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
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  /* ==================== LANDING / DRAFT ==================== */
  if (!career) {
    return (
      <>
        <StartAndDraft
          savedCareer={savedCareer}
          hallOfFame={hallOfFame}
          onResume={() => {
            if (savedCareer) {
              setActiveTab('PLAY');
              setMobileSection('PLAY');
              setCareer(savedCareer);
              window.scrollTo(0,0);
            }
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
              <SportIcon index={7}/>Pitch &amp; Fate
              <span className="brand-sub">은퇴 리포트</span>
            </div>
            <button className="topbar-btn" onClick={() => {setCareer(null);window.scrollTo(0,0)}}>
              메인 화면
            </button>
          </div>
        </header>
        <RetiredSummaryView state={career} onStartNew={() => {setCareer(null);window.scrollTo(0,0)}} />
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
        <div className="player-card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'flex', gap: 11, alignItems: 'center', minWidth: 0 }}>
              <div className="club-crest" style={{ background: club.primaryColor, color: '#fff' }}>
                {club.shortName}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 730, fontSize: '1.12rem', lineHeight: 1.2, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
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
                <strong className="num" style={{ color: career.fatigue >= 70 ? '#d7374d' : career.fatigue >= 50 ? '#b6570a' : '#256fd8' }}>
                  {career.fatigue} / 100
                </strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${career.fatigue}%`,
                    background:
                      career.fatigue >= 70 ? '#d7374d' : career.fatigue >= 50 ? '#b6570a' : '#256fd8',
                  }}
                />
              </div>
            </div>

            <div>
              <div className="meter-row-head">
                <span>감독 신뢰도</span>
                <strong className="num" style={{ color: career.trust < 35 ? '#d7374d' : '#256fd8' }}>
                  {career.trust} / 100
                </strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${career.trust}%`,
                    background: career.trust < 35 ? '#d7374d' : '#256fd8',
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
              <div style={{ color: 'var(--ink-tertiary)' }}>계약 및 바이아웃</div>
              <strong className="display-num" style={{ fontSize: '1.05rem' }}>
                {career.contract.yearsLeft}년/{career.contract.buyout > 0 ? `${career.contract.buyout}억` : '-'}
              </strong>
            </div>
            <div>
              <div style={{ color: 'var(--ink-tertiary)' }}>보유 자산</div>
              <strong className="display-num" style={{ fontSize: '1.05rem', color: '#256fd8' }}>
                {career.wealth.toFixed(2)}억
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
                        fontSize: '0.8rem',
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: t.category === 'DOUBLE_EDGED' ? 'var(--amber-tint)' : 'var(--pitch-tint)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <strong style={{ color: t.category === 'DOUBLE_EDGED' ? '#b6570a' : '#256fd8' }}>
                        {t.name}
                      </strong>
                      <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {t.upside}
                        {t.downside && <span style={{ color: '#d7374d' }}> / {t.downside}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)', textAlign: 'center', marginTop: 8 }}>
                선배와 훈련하면 특성을 최대 3개까지 배울 수 있어요.
              </p>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f7f8fa' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>감독</span>
              <strong>{club.managerName}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f7f8fa' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>팀 전술</span>
              <strong>{TACTIC_INFO[club.tactic].name}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f7f8fa' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>팀 평균 OVR</span>
              <strong className="display-num" style={{ fontSize: '0.98rem' }}>{club.avgOvr}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f7f8fa' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>리그 핵심 능력</span>
              <strong style={{ color: '#256fd8' }}>
                {statLabels[league.requiredStatIndices[0]]}, {statLabels[league.requiredStatIndices[1]]}
              </strong>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)', lineHeight: 1.5 }}>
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
            background: '#f2f7ff',
            borderColor: '#bddaff',
          }}
        >
          <div className="section-kicker" style={{ color: '#256fd8' }}>
            시나리오 미션 ({career.scenario.deadlineSeason} 마감)
          </div>
          <div style={{ fontWeight: 650, fontSize: '0.92rem', marginTop: 4 }}>{career.scenario.title}</div>
          <p style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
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
          onQuickSim={() => commitCareer(quickSimClutchMatch(career))}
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
      const trait = cr.payload?.traitOffer ? TRAITS[cr.payload.traitOffer] : undefined;
      const heading = {
        MANAGER: club.managerName+' 감독 경질',
        FINANCE: club.name+'의 연봉 삭감 요청',
        MENTOR: '선배의 개인 훈련 제안',
        MEDIA: '경기력 논란, 어떻게 답할까요?',
        INJURY: '허벅지 통증, 출전할까요?',
        MENTAL: cr.title,
        NATIONAL: cr.title,
      }[cr.category];
      const actions: Record<string,string> = {
        adapt_hard: '밤에 남아 새 전술 공부하기',
        stay_own_way: '지금 스타일 유지하기',
        talk_agent: '에이전트에게 이적 문의하기',
        accept_trait: (trait?.name ?? '새 특성')+' 배우기',
        decline_focus: '기본기에 집중하기',
        accept_cut: '연봉 20% 삭감 받아들이기',
        reject_cut: '계약한 연봉 요구하기',
        painkiller: '진통제를 맞고 출전하기',
        rest_rehab: '의료진 권고대로 2주 쉬기',
        confident_quote: '“다음 경기에서 보여드리겠습니다.”',
        humble_team: '“감독님과 동료들 덕분입니다.”',
        sns_silence: 'SNS를 닫고 훈련에 집중하기',
      };
      return (
        <div className="sheet-elevated stage-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {career.midseasonHeadline && (
            <div className="headline-banner" style={{ marginBottom: 0 }}>
              <div className="headline-kicker">{career.seasonYear} 전반기 속보</div>
              <div className="headline-text">{career.midseasonHeadline}</div>
            </div>
          )}
          <div style={{ paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="section-kicker" style={{ color: '#b6570a', display: 'flex', alignItems: 'center', gap: 6 }}>
              {career.seasonYear} 전반기 전환점
            </div>
            <h2 style={{ fontSize: '1.38rem', fontWeight: 730, marginTop: 6, letterSpacing: '-0.02em' }}>
              {heading}
            </h2>
            <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', marginTop: 8, lineHeight: 1.65 }}>
              {trait ? '팀 선배가 '+trait.name+' 훈련을 제안했어요. 현재 특성은 3개 중 '+career.traits.length+'개를 갖고 있어요.' :
                cr.category==='MEDIA' ? '최근 경기력을 두고 팬들의 의견이 갈렸어요. 인터뷰를 앞두고 있어요.' : cr.description}
            </p>
          </div>

          <div className="stat-mini-grid">
            <div className="stat-mini-cell">
              <span className="stat-mini-label">피로도</span>
              <span className="stat-mini-val" style={{ color: career.fatigue >= 70 ? '#d7374d' : '#191f28' }}>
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
                <div style={{ fontWeight: 650, fontSize: '0.98rem', color: '#191f28' }}>{actions[opt.id] ?? opt.label}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <span className="badge badge-green">{opt.effectHint}</span>
                  <span className="badge badge-amber">{opt.riskHint}</span>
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
                <div className="section-kicker" style={{ color: '#256fd8' }}>
                  {career.seasonYear} 시즌 전반기 결산
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 730, marginTop: 3 }}>
                  겨울 이적시장
                </h2>
              </div>
              <button
                id="btn-winter-proceed"
                className="btn btn-primary"
                onClick={() => commitCareer(handleWinterDecision(career, 'PROCEED'))}
              >
                후반기 시작
              </button>
            </div>

            <Midpoint s={career}/>
            {career.lastEventMessage && (
              <div className="diag-item" style={{ marginBottom: 14 }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{career.lastEventMessage}</div>
              </div>
            )}

            <div className="stat-mini-grid" style={{ marginBottom: 14 }}>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">전반기 출전 (선발)</span>
                <span className="stat-mini-val">
                  {career.currentHalfApps}{' '}
                  <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>({career.currentHalfStarts})</span>
                </span>
              </div>
              <div className="stat-mini-cell">
                <span className="stat-mini-label">전반기 평균 평점</span>
                <span className="stat-mini-val" style={{ color: Number(avgHalf) >= 7.2 ? '#256fd8' : '#191f28' }}>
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

            {career.midseasonComments && career.midseasonComments.length > 0 && (
              <div className="fan-feed" style={{ marginTop: 0, marginBottom: 16, paddingTop: 12 }}>
                <div className="fan-feed-title">전반기 팬 커뮤니티 반응</div>
                {career.midseasonComments.map((c, idx) => (
                  <div key={idx} className={`fan-comment ${c.tone.toLowerCase()}`}>
                    <div className="fan-meta">
                      <strong>{c.author}</strong>
                      <span className="num">추천 {c.likes}</span>
                    </div>
                    <div className="fan-text">{c.text}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Winter Tactical Actions */}
            <div style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="section-kicker" style={{ marginBottom: 10 }}>
                겨울에 할 수 있는 일
              </div>
              <div className="mode-grid">
                <button
                  id="btn-winter-rehab"
                  type="button"
                  className="choice-card"
                  disabled={career.winterActionUsed || career.wealth < 0.5}
                  onClick={() => commitCareer(handleWinterDecision(career, 'MEDICAL_CAMP'))}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.88rem' }}>겨울 재활 캠프</strong>
                    <span className="badge badge-green">-0.5억</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    {career.winterActionUsed?'이번 겨울에는 이미 선택했어요.':'피로 -24, 부상 기간 4주 단축 후 후반기 시작'}
                  </div>
                  {career.wealth < 0.5 && (
                    <span className="disabled-reason">
                      보유 자산 {career.wealth.toFixed(2)}억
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
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                        바이아웃을 낮추고 이적 제안을 유도해요
                      </div>
                    </button>

                    <button
                      id="btn-winter-strike"
                      type="button"
                      className="choice-card"
                      onClick={() => commitCareer(handleWinterDecision(career, 'STRIKE'))}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.88rem', color: '#d7374d' }}>훈련 불참</strong>
                        <span className="badge badge-red">성공률 50%</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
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
              <span className="sheet-title">이적과 임대 제안 ({career.pendingOffers.length})</span>

            </div>
            {career.pendingOffers.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                이번 겨울엔 새 제안이 없어요.
              </p>
            ) : (
              <div className="choice-grid">
                {career.pendingOffers.map((offer) => {
                  const oc = career.clubs[offer.clubId];
                  const ol = LEAGUES[oc.leagueId];
                  const stepTag = getOfferStepTag(career, offer);
                  return (
                    <div key={offer.id} className="offer-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 650, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{oc.name}</span>
                            <span className={`step-tag ${stepTag.tone}`}>{stepTag.text}</span>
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
                          <Scout s={career} o={offer}/>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.76rem', color: '#d7374d', fontWeight: 700, marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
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
              {latestSeason.headline && (
                <div className="headline-banner">
                  <div className="headline-kicker">{latestSeason.seasonYear} 스포츠 1면</div>
                  <div className="headline-text">{latestSeason.headline}</div>
                </div>
              )}

              <div className="sheet-header">
                <div>
                  <div className="section-kicker" style={{ color: '#256fd8' }}>
                    {latestSeason.seasonYear} 시즌 최종 결산
                  </div>
                  <h2 style={{ fontSize: '1.42rem', fontWeight: 730, marginTop: 3 }}>
                    {latestSeason.clubName}　리그 {latestSeason.leagueFinish}위
                  </h2>
                </div>
                <span className={`badge display-num ${ovrDelta >= 0 ? 'badge-green' : 'badge-red'}`} style={{ fontSize: '1rem', padding: '6px 12px' }}>
                  OVR {latestSeason.ovrStart} → {latestSeason.ovrEnd} ({ovrDelta >= 0 ? `+${ovrDelta}` : ovrDelta})
                </span>
              </div>

              {latestSeason.statsDelta && latestSeason.statsDelta.some((d) => d !== 0) && (
                <div className="stat-delta-strip">
                  {latestSeason.statsDelta.map((d, idx) =>
                    d !== 0 ? (
                      <span key={idx} className={`stat-delta-chip ${d < 0 ? 'down' : ''}`}>
                        {statLabels[idx]} {d > 0 ? `+${d}` : d}
                      </span>
                    ) : null
                  )}
                </div>
              )}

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
                  <span className="stat-mini-val" style={{ color: latestSeason.avgRating >= 7.3 ? '#256fd8' : '#191f28' }}>
                    {latestSeason.avgRating.toFixed(2)}
                  </span>
                </div>
                {career.positionGroup === 'FW' && (
                  <div className="stat-mini-cell">
                    <span className="stat-mini-label">골 / 도움 (xG차)</span>
                    <span className="stat-mini-val">
                      {latestSeason.metrics.goals} / {latestSeason.metrics.assists}{' '}
                      <span style={{ fontSize: '0.82rem', color: latestSeason.metrics.xgDelta >= 0 ? '#256fd8' : '#d7374d' }}>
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
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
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

              <Review record={latestSeason}/>

              {latestSeason.fanComments && latestSeason.fanComments.length > 0 && (
                <div className="fan-feed">
                  <div className="fan-feed-title">실시간 팬 커뮤니티 반응</div>
                  {latestSeason.fanComments.map((c, idx) => (
                    <div key={idx} className={`fan-comment ${c.tone.toLowerCase()}`}>
                      <div className="fan-meta">
                        <strong>{c.author}</strong>
                        <span className="num">추천 {c.likes.toLocaleString()}</span>
                      </div>
                      <div className="fan-text">{c.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Summer Transfer & Contract Market */}
          <div className="sheet">
            <div className="sheet-header">
              <div>
                <div className="section-kicker" style={{ color: '#256fd8' }}>
                  {career.seasonYear} 시즌
                </div>
                <h3 className="sheet-title" style={{ marginTop: 3 }}>
                  여름 이적시장 {isFA && <span className="badge badge-gold">자유계약</span>}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {!isFA ? (
                  <button
                    id="btn-summer-stay"
                    className="btn btn-primary btn-sm"
                    onClick={() => commitCareer(stayAtCurrentClubSummer(career))}
                  >
                    {club.name} 잔류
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
                    계약 조건 재협상
                  </button>
                )}
              </div>
            </div>

            {career.pendingOffers.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {career.scenario?.scenarioId === 'ONE_CLUB_LEGEND'
                  ? '원클럽 레전드 시나리오에서는 타 구단 이적이 금지됩니다.'
                  : '다른 팀에서 온 제안이 없어요.'}
              </p>
            ) : (
              <div className="choice-grid">
                {career.pendingOffers.map((offer, idx) => {
                  const oc = career.clubs[offer.clubId];
                  const ol = LEAGUES[oc.leagueId];
                  const stepTag = getOfferStepTag(career, offer);
                  return (
                    <div key={offer.id} className="offer-row">
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div className="club-crest" style={{ background: oc.primaryColor, color: '#fff' }}>
                          {oc.shortName}
                        </div>
                        <div>
                          <div style={{ fontWeight: 650, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{oc.name}</span>
                            <span className={`step-tag ${stepTag.tone}`}>{stepTag.text}</span>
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
                          <Scout s={career} o={offer}/>
                          {offer.blockedByClub && (
                            <div style={{ fontSize: '0.76rem', color: '#d7374d', fontWeight: 700, marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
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
    const ladder = getCareerLadder(career);

    return (
      <div className="stage-enter preseason" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Career Ladder Strip + 1-Tap Quick Start */}
        <div className="career-ladder">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <span className="section-kicker">커리어 계단</span>{' '}
              <strong style={{ fontSize: '0.86rem', color: 'var(--pitch-bright)', marginLeft: 4 }}>
                {ladder.currentLabel}
              </strong>
            </div>
            <button
              id="btn-quick-start-season"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => commitCareer(startSeasonFirstHalf(career))}
            >
              {career.seasonYear} 바로 시작
            </button>
          </div>
          <div className="ladder-steps">
            {ladder.labels.map((lbl, idx) => (
              <span
                key={lbl}
                className={`ladder-step ${idx === ladder.step ? 'current' : idx < ladder.step ? 'done' : ''}`}
              >
                {lbl}
              </span>
            ))}
          </div>
          <p className="ladder-hint">{ladder.nextHint}</p>
        </div>

        <Plan s={career} choose={commitCareer}/>
        <div className="sheet briefing">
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
              코치 의견
              {warnCount > 0 && <span className="badge badge-amber">주의 {warnCount}건</span>}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.825rem', color: 'var(--ink-secondary)' }}>
              <span>{league.styleLabel} 리그</span>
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
                  <div style={{ fontWeight: 650, fontSize: '0.84rem' }}>{d.title}</div>
                  <div style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{d.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unified Preseason Control Deck */}
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>

              <h2 className="sheet-title" style={{ marginTop: 3, fontSize: '1.16rem' }}>
                훈련 강도
              </h2>
            </div>
            <span className="badge badge-muted">{TACTIC_INFO[club.tactic].name}</span>
          </div>

          {/* 1. Training Preset */}
          <div style={{ marginBottom: 20 }}>

            <div className="mode-grid loads">
              {(
                [
                  { id: 'INTENSE', title: '고강도', chip1: '성장 +23%', chip2: '피로 +18', chip2Cls: 'badge-red' },
                  { id: 'BALANCED', title: '균형', chip1: '표준 성장', chip2: '피로 +8', chip2Cls: 'badge-blue' },
                  { id: 'RECOVERY', title: '회복', chip1: '성장 -24%', chip2: '피로 -14', chip2Cls: 'badge-green' },
                ] as { id: TrainingPreset; title: string; chip1: string; chip2: string; chip2Cls: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  id={`preset-${p.id}`} aria-pressed={career.trainingPreset===p.id}
                  type="button"
                  className={`choice-card ${career.trainingPreset === p.id ? 'selected' : ''}`}

                  onClick={() => commitCareer(updatePreseasonConfig(career, { trainingPreset: p.id }))}
                >
                  <div style={{ fontWeight: 650, fontSize: '0.92rem', color: '#191f28' }}>{p.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    <span className="badge badge-muted">{p.chip1}</span>
                    <span className={`badge ${p.chip2Cls}`}>{p.chip2}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <details className="more setup">
            <summary>{career.focusStats.map(i=>statLabels[i]).join(', ')} 집중 훈련{career.roleTrainingTargetId ? '　'+getRoleById(career.roleTrainingTargetId).name+' 전환 중':' 및 역할 선택'}<ChevronDown size={16}/></summary>
            <p>같은 능력은 한 시즌 쉬고 훈련하면 효과가 회복돼요. 역할을 바꾸려면 보통 한 시즌이 걸려요.</p>
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 9 }}>
              <span style={{ fontWeight: 650, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                집중 육성 2개
              </span>
              <span style={{ fontSize: '0.8rem', color: '#256fd8', fontWeight: 700 }}>

                {career.position==='GK'?'골키퍼 전용 훈련':`리그 핵심　${statLabels[league.requiredStatIndices[0]]}, ${statLabels[league.requiredStatIndices[1]]}`}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {statLabels.map((lbl, idx) => {
                const active = career.focusStats.includes(idx);
                const isLeagueReq = career.position!=='GK' && league.requiredStatIndices.includes(idx);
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
                      {statValues[idx]}{(career.focusRun?.[idx]??0)>0?' ↓':''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Role Conversion Training */}
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontWeight: 650, fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 9 }}>
              역할 전환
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

                    onClick={() =>
                      commitCareer(
                        updatePreseasonConfig(career, {
                          roleTrainingTargetId: isTarget ? undefined : r.id,
                        })
                      )
                    }
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.88rem', color: '#191f28' }}>{r.name}</strong>
                      <span className={`badge ${compatBadgeClass(rCompat)}`}>궁합 {rCompat}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: isTarget ? '#256fd8' : 'var(--ink-secondary)', marginTop: 6 }}>
                      {isCurrent
                        ? '현재 역할'
                        : isTarget
                          ? `전환 훈련 예약됨 (${career.roleTrainingProgress}/2)`
                          : '이 역할로 훈련'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          </details>
          <button
            id="btn-start-first-half"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => commitCareer(startSeasonFirstHalf(career))}
          >
            {career.seasonYear} 시즌 시작
          </button>
        </div>
      </div>
    );
  };

  /* ==================== STAFF TAB ==================== */
  const projection = budget(career);
  const renderStaffTab = () => (
    <div className="sheet-elevated stage-enter staff">
      <div className="sheet-header">
        <div>
          <div className="section-kicker" style={{ color: '#256fd8' }}>{career.seasonYear} 시즌</div>
          <h2 className="sheet-title" style={{ marginTop: 3 }}>
            스태프 관리
          </h2>
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
          <div>
            유지비 <strong className="display-num" style={{ fontSize: '1rem', color: '#256fd8' }}>{annualStaffUpkeep.toFixed(1)}억/시즌</strong>
          </div>
          <div style={{ color: 'var(--ink-secondary)', fontSize: '0.8rem' }}>
            에이전트 수수료 {agentPct}% · 세금 22%
          </div>
        </div>
      </div>

      <div className="midpoint">
        <strong>예상 순수입 {projection.net}억　정산 후 {projection.balance}억</strong>
        <p>예상 후원금 {projection.sponsor}억이 포함돼요. 스태프는 시즌 시작 전에만 바꿀 수 있어요.</p>
      </div>
      <div style={{ display:'flex',flexDirection:'column',gap:18 }}>
        {(
          [
            { key: 'agent', title: '에이전트' },
            { key: 'coach', title: '전담 코치' },
            { key: 'medical', title: '의료진' },
            { key: 'pr', title: '홍보팀' },
          ] as const
        ).map((group) => (
          <div key={group.key}>
            <div style={{ fontWeight: 650, fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>
              {group.title}
            </div>
            <div className="form-grid-2">
              {STAFF_CATALOG[group.key].map((item) => {
                const selected = career.staff[group.key] === item.tier;
                const cantAfford = item.tier>career.staff[group.key] && budget(career,{...career.staff,[group.key]:item.tier}).balance<0;
                return (
                  <button
                    key={item.tier}
                    type="button"
                    disabled={career.phase!=='PRESEASON' || cantAfford}
                    className={`choice-card ${selected ? 'selected' : ''}`}

                    onClick={() => handleStaffChange(group.key, item.tier)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.9rem' }}>
                        {item.name}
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
                        예상 수입과 보유 자산을 합쳐도 유지비가 부족해요.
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
          시즌별 기록 ({career.history.length}시즌)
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
          <details className="more">
            <summary>시즌별 목표와 정산 내역 <ChevronDown size={16}/></summary>
            {career.history.slice().reverse().map(r=><div key={r.seasonYear}><strong>{r.seasonYear}　{r.clubName}</strong><Review record={r}/></div>)}
          </details>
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
                  <td className="display-num" style={{ fontWeight: 650 }}>{r.seasonYear}</td>
                  <td className="num">{r.age}</td>
                  <td style={{ fontWeight: 700 }}>{r.clubName}</td>
                  <td className="num">
                    {r.ovrStart}→<strong style={{ color: '#256fd8' }}>{r.ovrEnd}</strong>
                  </td>
                  <td className="num">{r.apps}</td>
                  <td className="num" style={{ fontWeight: 650, color: r.avgRating >= 7.3 ? '#256fd8' : 'inherit' }}>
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
                  <td style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)' }}>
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
          구단 소식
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
            <SportIcon index={7}/>Pitch &amp; Fate
            <span className="brand-sub">{career.mode==='CAREER'?'선수 커리어':career.seedLabel}　{DIFFICULTY_KO[career.difficulty] ?? career.difficulty}</span>
          </div>
          <div className="topbar-meta">
            <button
              id="btn-retire-trigger"
              className="topbar-btn"
              onClick={() => setConfirmRetire(true)}
            >
              은퇴
            </button>
            <button className="topbar-btn" onClick={() => {setCareer(null);window.scrollTo(0,0)}}>
              메인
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
            background: '#fff1f2',
            borderBottom: '1px solid #fff1f2',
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
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#d7374d', display: 'flex', alignItems: 'center', gap: 6 }}>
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
                  스태프
                </button>
                <button
                  id="tab-history"
                  className={`stage-tab ${activeTab === 'HISTORY' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('HISTORY');
                    setMobileSection('HISTORY');
                  }}
                >
                  기록
                </button>
                <button
                  id="tab-news"
                  className={`stage-tab ${activeTab === 'NEWS' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('NEWS');
                    setMobileSection('NEWS');
                  }}
                >
                  뉴스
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
      <nav className="mobile-nav" onClick={()=>window.scrollTo(0,0)} aria-label="모바일 하단 메뉴">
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
