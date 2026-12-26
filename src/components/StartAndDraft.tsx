'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Dices,
  Flame,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { getWeeklySeedInfo, hashStringToSeed } from '@/engine/prng';
import { createNewCareer, generateDraftCandidates } from '@/engine/simulator';
import {
  CareerState,
  Difficulty,
  DraftCandidate,
  GameMode,
  HallOfFameEntry,
  Position,
  ScenarioId,
} from '@/engine/types';
import {
  NATIONALITY_OPTIONS,
  POSITION_LABELS,
  SCENARIOS,
  getRoleById,
  getRolesForPosition,
  getStatLabels,
  statsToArray,
} from '@/engine/worldData';
import { RadarChart } from './RadarChart';

const SERVER_WEEKLY_INFO = {
  seed: hashStringToSeed('PITCH_AND_FATE_WEEKLY_DEFAULT'),
  label: '이번 주',
};
let clientWeeklyCache: { seed: number; label: string } | null = null;
const noopSubscribe = () => () => {};
function getClientWeeklyInfo() {
  if (!clientWeeklyCache) clientWeeklyCache = getWeeklySeedInfo();
  return clientWeeklyCache;
}
function getServerWeeklyInfo() {
  return SERVER_WEEKLY_INFO;
}

interface StartAndDraftProps {
  savedCareer: CareerState | null;
  hallOfFame: HallOfFameEntry[];
  onResume: () => void;
  onStartCareer: (career: CareerState) => void;
}

const RANDOM_NAMES = [
  '강현우',
  '서도윤',
  '박시우',
  '이준혁',
  '정태양',
  '김민재',
  '최지호',
  '한결',
  '윤서준',
  '오승현',
];

const FORMATION_ROWS: Position[][] = [
  ['LW', 'ST', 'RW'],
  ['CAM', 'CM', 'CDM'],
  ['LB', 'CB', 'RB'],
  ['GK'],
];

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string; mult: string; desc: string }[] = [
  { id: 'PRO', label: '프로', mult: '1.0x', desc: '입문 추천' },
  { id: 'WORLD_CLASS', label: '월드클래스', mult: '1.15x', desc: '표준 밸런스' },
  { id: 'HARDCORE', label: '하드코어', mult: '1.45x', desc: '냉혹한 생존' },
];

export function StartAndDraft({
  savedCareer,
  hallOfFame,
  onResume,
  onStartCareer,
}: StartAndDraftProps) {
  const [view, setView] = useState<'LANDING' | 'DRAFT' | 'HOF'>('LANDING');
  const [mode, setMode] = useState<GameMode>('CAREER');
  const [difficulty, setDifficulty] = useState<Difficulty>('WORLD_CLASS');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('MIRACLE_4TH');

  // Draft state
  const [playerName, setPlayerName] = useState('강현우');
  const [nationality, setNationality] = useState<CareerState['nationality']>('KR');
  const [position, setPosition] = useState<Position>('ST');
  const [rerollCount, setRerollCount] = useState(0);
  const [selectedCandIdx, setSelectedCandIdx] = useState(0);
  const [focusStats, setFocusStats] = useState<[number, number]>([0, 1]);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const weeklyInfo = useSyncExternalStore(
    noopSubscribe,
    getClientWeeklyInfo,
    getServerWeeklyInfo
  );

  const draftSeed = useMemo(() => {
    if (mode === 'WEEKLY_SEED') return weeklyInfo.seed;
    return hashStringToSeed(`${position}_${difficulty}_${rerollCount}_${mode}_${scenarioId}`);
  }, [mode, weeklyInfo.seed, position, difficulty, rerollCount, scenarioId]);

  const candidates: DraftCandidate[] = useMemo(
    () => generateDraftCandidates(position, draftSeed, difficulty),
    [position, draftSeed, difficulty]
  );

  const selectedCandidate = candidates[selectedCandIdx] ?? candidates[0];
  const statLabels = getStatLabels(position);
  const selectedStatValues = statsToArray(selectedCandidate.stats);
  const natMeta = NATIONALITY_OPTIONS.find((n) => n.code === nationality);

  const handleSelectMode = (nextMode: GameMode, nextScenario?: ScenarioId) => {
    setMode(nextMode);
    if (nextScenario) {
      setScenarioId(nextScenario);
      const def = SCENARIOS.find((s) => s.id === nextScenario);
      if (def?.forcedNationality) setNationality(def.forcedNationality);
      if (def?.id === 'TACTICAL_MISFIT') setPosition('ST');
    }
    if (nextMode === 'WEEKLY_SEED') {
      setDifficulty('WORLD_CLASS');
      setPosition('ST');
      setNationality('KR');
    }
    setConfirmOverwrite(false);
    setSelectedCandIdx(0);
    setView('DRAFT');
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  };

  const toggleFocus = (idx: number) => {
    if (focusStats.includes(idx)) return;
    setFocusStats([focusStats[1], idx]);
  };

  const handleLaunch = () => {
    if (savedCareer && savedCareer.phase !== 'RETIRED' && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    const career = createNewCareer({
      name: playerName.trim() || '강현우',
      nationality,
      position,
      candidate: selectedCandidate,
      focusStats,
      mode,
      difficulty,
      scenarioId: mode === 'SCENARIO' ? scenarioId : undefined,
      customSeed: mode === 'CAREER' ? draftSeed : undefined,
    });
    onStartCareer(career);
  };

  /* ==================== HALL OF FAME VIEW ==================== */
  if (view === 'HOF') {
    return (
      <div className="shell-container stage-enter">
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>
              <div className="section-kicker">명예의 전당</div>
              <h1 className="sheet-title" style={{ fontSize: '1.45rem', marginTop: 4 }}>
                <Trophy size={22} color="#facc15" /> 명예의 전당
              </h1>
            </div>
            <button id="btn-hof-back" className="btn btn-secondary btn-sm" onClick={() => setView('LANDING')}>
              <ArrowLeft size={15} /> 메인으로
            </button>
          </div>

          {hallOfFame.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '44px 16px' }}>
              <Trophy size={38} color="#4d6157" style={{ marginBottom: 12 }} />
              <div style={{ fontWeight: 800, fontSize: '1rem' }}>아직 등록된 레전드가 없습니다</div>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem', marginTop: 6 }}>
                커리어를 은퇴까지 완주하면 최종 등급과 커리어 점수가 이곳에 영구 기록됩니다.
              </p>
              <button
                className="btn btn-primary"
                style={{ marginTop: 18 }}
                onClick={() => handleSelectMode('CAREER')}
              >
                첫 커리어 시작하기 <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <>
              <p className="table-scroll-hint">표는 좌우로 밀어서 볼 수 있습니다.</p>
              <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>순위</th>
                    <th>선수명</th>
                    <th>포지션</th>
                    <th>모드 · 난이도</th>
                    <th>등급</th>
                    <th>커리어 점수</th>
                    <th>최고 OVR</th>
                    <th>발롱 · 트로피</th>
                    <th>대표 칭호</th>
                  </tr>
                </thead>
                <tbody>
                  {hallOfFame.map((e, i) => (
                    <tr key={e.id}>
                      <td className="display-num" style={{ fontWeight: 800, fontSize: '1.1rem', color: i === 0 ? 'var(--gold-bright)' : 'var(--ink-secondary)' }}>
                        #{i + 1}
                      </td>
                      <td style={{ fontWeight: 800 }}>{e.playerName}</td>
                      <td>
                        <span className="badge badge-muted">{e.position}</span>
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        {e.seedLabel} · {DIFFICULTY_OPTIONS.find((d) => d.id === e.difficulty)?.label ?? e.difficulty}
                      </td>
                      <td>
                        <span className="badge badge-gold">{e.grade}</span>
                      </td>
                      <td className="display-num" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                        {e.careerScore.toLocaleString()}
                      </td>
                      <td className="display-num" style={{ fontWeight: 700, color: '#4ade80' }}>
                        {e.peakOvr}
                      </td>
                      <td className="num">
                        발롱 {e.ballonDors} · 우승 {e.totalTrophies}
                      </td>
                      <td style={{ color: 'var(--ink-secondary)' }}>{e.nickname}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ==================== 2-COLUMN DRAFT STUDIO ==================== */
  if (view === 'DRAFT') {
    const scenarioDef = mode === 'SCENARIO' ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;
    const isPosLocked = mode === 'WEEKLY_SEED' || scenarioDef?.id === 'TACTICAL_MISFIT';
    const isNatLocked = Boolean(scenarioDef?.forcedNationality) || mode === 'WEEKLY_SEED';

    return (
      <div className="shell-container stage-enter">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
          <div>
            <div className="section-kicker" style={{ color: mode === 'WEEKLY_SEED' ? 'var(--gold-bright)' : '#4ade80' }}>
              {mode === 'WEEKLY_SEED'
                ? `주간 시드 챌린지 · ${weeklyInfo.label}`
                : mode === 'SCENARIO'
                  ? `시나리오 챌린지 · ${scenarioDef?.title}`
                  : '새 커리어 만들기'}
            </div>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 900, letterSpacing: '-0.025em', marginTop: 2 }}>
              선수 생성
            </h1>
          </div>
          <button id="btn-draft-back" className="btn btn-secondary btn-sm" onClick={() => setView('LANDING')}>
            <ArrowLeft size={15} /> 모드 다시 선택
          </button>
        </div>

        {scenarioDef && (
          <div className="diag-item warn" style={{ marginBottom: 18 }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#fbbf24' }}>
              시나리오 미션: {scenarioDef.objectiveText}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {scenarioDef.subtitle} · 제한 기간 {scenarioDef.deadlineSeasons}시즌
            </div>
          </div>
        )}

        {mode === 'WEEKLY_SEED' && (
          <div className="diag-item" style={{ marginBottom: 18 }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#4ade80' }}>
              주간 고정 시드 경쟁 ({weeklyInfo.label})
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              모든 플레이어가 동일한 시드·초기 능력치·이적 오퍼 흐름 속에서 순수 전략만으로 최고 점수를 겨룹니다.
            </div>
          </div>
        )}

        <div className="draft-studio">
          {/* LEFT: STICKY LIVE PLAYER CARD PREVIEW */}
          <aside className="sidebar-sticky" style={{ top: 82 }}>
            <div className="player-card-hero">
              <div
                className="player-card-accent"
                style={{ background: 'var(--pitch-bright)' }}
              />
              <div className="player-card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
                      <span className="badge badge-green">{position}</span>
                      <span className="badge badge-muted">{natMeta?.label ?? nationality}</span>
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, lineHeight: 1.15 }}>
                      {playerName.trim() || '이름 미입력'}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                      {selectedCandidate.archetypeName} · {POSITION_LABELS[position]}
                    </div>
                  </div>

                  <div className="ovr-shield">
                    <span className="ovr-shield-val">{selectedCandidate.ovr}</span>
                    <span className="ovr-shield-lbl">OVR</span>
                  </div>
                </div>

                <div style={{ margin: '12px 0 8px' }}>
                  <RadarChart
                    position={position}
                    stats={selectedCandidate.stats}
                    size={240}
                    highlightIndices={focusStats}
                  />
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(0, 0, 0, 0.28)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.78rem',
                    marginBottom: 14,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#facc15', fontWeight: 800 }}>
                    <Sparkles size={13} /> 스카우트 평가
                  </div>
                  <div style={{ color: 'var(--ink-primary)', fontWeight: 600, marginTop: 3 }}>
                    {selectedCandidate.potentialHint.replace(/^스카우트 평가:\s*/, '')}
                  </div>
                  <div style={{ color: 'var(--ink-secondary)', marginTop: 4, fontSize: '0.74rem' }}>
                    집중 육성: <strong style={{ color: '#fde047' }}>{statLabels[focusStats[0]]}</strong>,{' '}
                    <strong style={{ color: '#fde047' }}>{statLabels[focusStats[1]]}</strong>
                  </div>
                </div>

                {confirmOverwrite && savedCareer && (
                  <div className="inline-warning" role="alert" style={{ marginBottom: 12 }}>
                    <strong>기존 커리어가 삭제됩니다.</strong>
                    <div style={{ marginTop: 4, color: 'var(--ink-secondary)' }}>
                      {savedCareer.name} · {savedCareer.position} · 만 {savedCareer.age}세 · {savedCareer.seasonYear} 시즌 · OVR {savedCareer.ovr}
                      {' '}기록은 새 커리어를 시작하면 되돌릴 수 없습니다.
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ marginTop: 10 }}
                      onClick={() => setConfirmOverwrite(false)}
                    >
                      취소하고 기존 커리어 유지
                    </button>
                  </div>
                )}
                <button
                  id="btn-start-debut"
                  className={`btn btn-lg btn-block ${confirmOverwrite ? 'btn-danger' : 'btn-primary'}`}
                  onClick={handleLaunch}
                >
                  <Play size={17} fill="currentColor" />{' '}
                  {confirmOverwrite ? '기존 커리어 삭제하고 시작' : '프로 커리어 데뷔하기'}
                </button>
              </div>
            </div>
          </aside>

          {/* RIGHT: CLEAN 3-STEP CONFIGURATION PANEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Step 1: Profile & Difficulty */}
            <section className="sheet-elevated">
              <div className="section-kicker" style={{ marginBottom: 12 }}>
                1단계 · 기본 프로필과 난이도
              </div>

              <div className="form-grid-2" style={{ marginBottom: 14 }}>
                <div>
                  <label htmlFor="input-player-name" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 6 }}>
                    선수 이름
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="input-player-name"
                      className="input-field"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      maxLength={14}
                      placeholder="이름 입력"
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      title="랜덤 이름 생성"
                      onClick={() =>
                        setPlayerName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)])
                      }
                    >
                      <Dices size={15} />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="select-nationality" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 6 }}>
                    국적 {isNatLocked ? '(모드 고정)' : ''}
                  </label>
                  <select
                    id="select-nationality"
                    className="input-field"
                    value={nationality}
                    disabled={isNatLocked}
                    onChange={(e) => setNationality(e.target.value as CareerState['nationality'])}
                  >
                    {NATIONALITY_OPTIONS.map((n) => (
                      <option key={n.code} value={n.code}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                  {natMeta?.note && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--ink-tertiary)', marginTop: 5 }}>
                      {natMeta.note}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 6 }}>
                  난이도 {mode === 'WEEKLY_SEED' ? '(주간 시드 고정)' : ''}
                </div>
                <div className="mode-grid">
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      disabled={mode === 'WEEKLY_SEED'}
                      className={`choice-card ${difficulty === d.id ? 'selected' : ''}`}
                      style={{ padding: '10px 12px' }}
                      onClick={() => setDifficulty(d.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.9rem' }}>{d.label}</strong>
                        <span className="badge badge-muted display-num">{d.mult}</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {d.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Step 2: Interactive Formation Position Picker */}
            <section className="sheet-elevated">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="section-kicker">2단계 · 포지션 선택</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, marginTop: 2 }}>
                    피치 위에서 원하는 포지션을 클릭하세요
                  </div>
                </div>
                <span className="badge badge-green">
                  {POSITION_LABELS[position]} ({position})
                </span>
              </div>

              <div className="formation-pitch">
                {FORMATION_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="formation-row">
                    {row.map((pos) => (
                      <button
                        key={pos}
                        id={`pos-btn-${pos}`}
                        type="button"
                        disabled={isPosLocked}
                        className={`formation-pos-btn ${position === pos ? 'active' : ''}`}
                        onClick={() => {
                          setPosition(pos);
                          setSelectedCandIdx(0);
                          const core = getRolesForPosition(pos)[0]?.preferredStats;
                          if (core) setFocusStats([core[0], core[1]]);
                        }}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>

            {/* Step 3: Scout Archetype Candidates & Focus Stats */}
            <section className="sheet-elevated">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                <div>
                  <div className="section-kicker">3단계 · 역할 후보와 집중 육성</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, marginTop: 2 }}>
                    초기 역할 후보 중 1명을 선택하세요
                  </div>
                </div>
                {mode !== 'WEEKLY_SEED' && (
                  <button
                    id="btn-reroll-draft"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRerollCount((c) => c + 1)}
                  >
                    <RefreshCw size={14} /> 후보 재추첨
                  </button>
                )}
              </div>

              <div className="mode-grid" style={{ marginBottom: 18 }}>
                {candidates.map((cand, idx) => {
                  const arr = statsToArray(cand.stats);
                  const isSel = selectedCandIdx === idx;
                  return (
                    <button
                      key={cand.id}
                      id={`cand-card-${idx}`}
                      type="button"
                      className={`choice-card ${isSel ? 'selected' : ''}`}
                      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                      onClick={() => {
                        setSelectedCandIdx(idx);
                        const core = getRoleById(cand.roleId)?.preferredStats;
                        if (core) setFocusStats([core[0], core[1]]);
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: '0.96rem' }}>{cand.archetypeName}</strong>
                        <span className="badge badge-green display-num" style={{ fontSize: '0.88rem' }}>
                          OVR {cand.ovr}
                        </span>
                      </div>

                      <p style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                        {cand.scoutSummary}
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {arr.map((v, si) => (
                          <div key={si} className="stat-bar-row">
                            <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>
                              {statLabels[si]}
                            </span>
                            <div className="stat-bar-track">
                              <div
                                className="stat-bar-fill"
                                style={{
                                  width: `${Math.min(100, v)}%`,
                                  background: v >= 58 ? '#22c55e' : v >= 45 ? '#38bdf8' : '#64748b',
                                }}
                              />
                            </div>
                            <strong className="num" style={{ textAlign: 'right', fontSize: '0.78rem' }}>
                              {v}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                    <Target size={14} style={{ verticalAlign: 'middle', marginRight: 5, color: '#facc15' }} />
                    초기 집중 육성 능력치 2개 선택
                  </span>
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                    매 시즌 프리시즌마다 변경 가능
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {statLabels.map((lbl, idx) => {
                    const active = focusStats.includes(idx);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-amber' : 'btn-secondary'}`}
                        onClick={() => toggleFocus(idx)}
                      >
                        {lbl}{' '}
                        <span className="display-num" style={{ opacity: 0.85 }}>
                          {selectedStatValues[idx]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== LANDING VIEW ==================== */
  return (
    <div className="shell-container stage-enter">
      {/* Resume Saved Career Banner */}
      {savedCareer && savedCareer.phase !== 'RETIRED' && (
        <div className="hero-resume-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="ovr-shield gold" style={{ minWidth: 54, padding: '5px 8px' }}>
              <span className="ovr-shield-val" style={{ fontSize: '1.65rem' }}>{savedCareer.ovr}</span>
              <span className="ovr-shield-lbl">OVR</span>
            </div>
            <div>
              <div className="section-kicker" style={{ color: '#facc15' }}>진행 중인 커리어 저장됨</div>
              <div style={{ fontWeight: 900, fontSize: '1.08rem', marginTop: 2 }}>
                {savedCareer.name}{' '}
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  ({savedCareer.position} · 만 {savedCareer.age}세 · {savedCareer.seasonYear} 시즌)
                </span>
              </div>
            </div>
          </div>
          <button id="btn-resume-career" className="btn btn-amber" onClick={onResume}>
            <Play size={16} fill="currentColor" /> 바로 이어하기
          </button>
        </div>
      )}

      {/* Atmospheric Stadium Hero */}
      <section className="hero-banner">
        <div>
          <div className="section-kicker" style={{ color: '#4ade80' }}>
            축구선수 육성 게임
          </div>
          <h1 className="hero-h1">내 축구선수 커리어</h1>
          <p className="hero-lead">
            포지션과 역할을 고르고 시즌마다 훈련, 이적, 계약 협상을 선택하세요.
            18세 데뷔부터 은퇴까지 한 시즌씩 진행합니다.
          </p>

          <div className="hero-actions">
            <button id="btn-new-career" className="btn btn-primary btn-lg" onClick={() => handleSelectMode('CAREER')}>
              <Play size={17} fill="currentColor" /> 새 커리어 시작
            </button>
            <button id="btn-mode-weekly-hero" className="btn btn-amber btn-lg" onClick={() => handleSelectMode('WEEKLY_SEED')}>
              <Calendar size={17} /> 주간 시드 ({weeklyInfo.label})
            </button>
            <button id="btn-open-hof" className="btn btn-secondary btn-lg" onClick={() => setView('HOF')}>
              <Trophy size={16} color="#facc15" /> 명예의 전당 ({hallOfFame.length})
            </button>
          </div>
        </div>

        {/* Concise Matchday Pillars */}
        <div className="hero-loop">
          <div className="section-kicker" style={{ color: '#4ade80' }}>
            시즌 진행 방식 · 1시즌 2~4분
          </div>
          {[
            { num: '1', title: '전술 궁합', desc: '팀 전술과 역할이 맞는지 보고 이적할 팀을 고릅니다' },
            { num: '2', title: '빅매치 선택', desc: '중요한 경기에서 세 번의 선택으로 결과를 바꿉니다' },
            { num: '3', title: '계약 협상', desc: '연봉, 계약 기간, 바이아웃, 출전 보장을 협상합니다' },
            { num: '4', title: '포지션별 기록', desc: '공격수부터 골키퍼까지 포지션에 맞는 기록을 봅니다' },
          ].map((item) => (
            <div key={item.num} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span
                className="display-num"
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  color: '#4ade80',
                  lineHeight: 1.2,
                  minWidth: 22,
                }}
              >
                {item.num}
              </span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#ffffff' }}>{item.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 1 }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Scenarios Section */}
      <section id="scenarios-section" className="sheet-elevated">
        <div className="sheet-header">
          <div>
            <div className="section-kicker" style={{ color: '#f87171' }}>특수 도전</div>
            <h2 className="sheet-title" style={{ marginTop: 3, fontSize: '1.18rem' }}>
              <Flame size={19} color="#ef4444" /> 특수 시나리오 챌린지 5종
            </h2>
          </div>
          <span className="badge badge-gold">
            <Award size={13} /> 클리어 시 커리어 점수 +900
          </span>
        </div>

        <div className="form-grid-2">
          {SCENARIOS.map((sc) => (
            <div
              key={sc.id}
              className="offer-row"
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '1rem', color: '#ffffff' }}>{sc.title}</strong>
                  <span className="badge badge-red">{sc.difficultyTag}</span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  {sc.subtitle}
                </p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '0.79rem', fontWeight: 700, color: '#4ade80', flex: 1 }}>
                  목표: {sc.objectiveText} ({sc.deadlineSeasons}시즌)
                </span>
                <button
                  id={`btn-scenario-${sc.id}`}
                  className="btn btn-secondary btn-sm"
                  style={{ flexShrink: 0 }}
                  onClick={() => handleSelectMode('SCENARIO', sc.id)}
                >
                  <Shield size={14} /> 도전하기
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
