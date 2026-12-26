'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Award, Calendar, Flame, Play, RefreshCw, Shield, Trophy } from 'lucide-react';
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
  POSITIONS,
  POSITION_LABELS,
  SCENARIOS,
  getStatLabels,
  statsToArray,
} from '@/engine/worldData';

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
    setSelectedCandIdx(0);
    setView('DRAFT');
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  };

  const toggleFocus = (idx: number) => {
    if (focusStats.includes(idx)) return;
    setFocusStats([focusStats[1], idx]);
  };

  const handleLaunch = () => {
    const career = createNewCareer({
      name: playerName,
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

  if (view === 'HOF') {
    return (
      <div className="shell-container">
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>
              <div className="section-kicker">HALL OF FAME</div>
              <h1 className="sheet-title" style={{ fontSize: '1.4rem', marginTop: 4 }}>
                <Trophy size={20} color="#b46e09" /> 나의 명예의 전당 (로컬 랭킹)
              </h1>
            </div>
            <button id="btn-hof-back" className="btn btn-secondary btn-sm" onClick={() => setView('LANDING')}>
              메인으로 돌아가기
            </button>
          </div>

          {hallOfFame.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', padding: '24px 0', textAlign: 'center' }}>
              아직 은퇴한 선수가 없습니다. 커리어를 완주하고 첫 기록을 남겨보세요!
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>순위</th>
                    <th>선수명</th>
                    <th>포지션</th>
                    <th>모드 / 난이도</th>
                    <th>등급</th>
                    <th>점수</th>
                    <th>최고 OVR</th>
                    <th>발롱/트로피</th>
                    <th>칭호</th>
                  </tr>
                </thead>
                <tbody>
                  {hallOfFame.map((e, i) => (
                    <tr key={e.id}>
                      <td className="display-num" style={{ fontWeight: 800, fontSize: '1rem' }}>
                        #{i + 1}
                      </td>
                      <td style={{ fontWeight: 700 }}>{e.playerName}</td>
                      <td>
                        <span className="badge badge-muted">{e.position}</span>
                      </td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        {e.seedLabel} · {e.difficulty}
                      </td>
                      <td>
                        <span className="badge badge-amber">{e.grade}</span>
                      </td>
                      <td className="display-num" style={{ fontWeight: 800 }}>
                        {e.careerScore.toLocaleString()}
                      </td>
                      <td className="num">{e.peakOvr}</td>
                      <td className="num">
                        🏆 {e.ballonDors} / 🏅 {e.totalTrophies}
                      </td>
                      <td>{e.nickname}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view === 'DRAFT') {
    const scenarioDef = mode === 'SCENARIO' ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;
    return (
      <div className="shell-container">
        <div className="sheet-elevated">
          <div className="sheet-header">
            <div>
              <div className="section-kicker">
                {mode === 'WEEKLY_SEED'
                  ? `WEEKLY SEED CHALLENGE · ${weeklyInfo.label}`
                  : mode === 'SCENARIO'
                    ? `SCENARIO · ${scenarioDef?.title}`
                    : 'NEW CAREER DRAFT'}
              </div>
              <h1 style={{ fontSize: '1.55rem', fontWeight: 900, marginTop: 4 }}>
                선수 생성 및 스카우트 드래프트
              </h1>
            </div>
            <button id="btn-draft-back" className="btn btn-secondary btn-sm" onClick={() => setView('LANDING')}>
              모드 다시 선택
            </button>
          </div>

          {scenarioDef && (
            <div className="diag-item warn" style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                시나리오 목표: {scenarioDef.objectiveText}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                {scenarioDef.subtitle} · 제한 기간 {scenarioDef.deadlineSeasons}시즌
              </div>
            </div>
          )}

          {mode === 'WEEKLY_SEED' && (
            <div className="diag-item" style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                주간 시드 공정 경쟁 ({weeklyInfo.label})
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                모든 플레이어가 동일한 시드·초기 스탯·감독 경질·이적 오퍼 흐름 속에서 순수 전략으로 최고 점수를 겨룹니다.
              </div>
            </div>
          )}

          <div className="form-grid-2" style={{ marginBottom: 18 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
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
                  onClick={() =>
                    setPlayerName(RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)])
                  }
                >
                  랜덤
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                국적 {scenarioDef?.forcedNationality || mode === 'WEEKLY_SEED' ? '(고정)' : ''}
              </label>
              <select
                id="select-nationality"
                className="input-field"
                value={nationality}
                disabled={Boolean(scenarioDef?.forcedNationality) || mode === 'WEEKLY_SEED'}
                onChange={(e) => setNationality(e.target.value as CareerState['nationality'])}
              >
                {NATIONALITY_OPTIONS.map((n) => (
                  <option key={n.code} value={n.code}>
                    {n.label} — {n.note}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2" style={{ marginBottom: 20 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                포지션 선택 (10종 · 포지션별 전용 지표/어워드 적용)
              </label>
              <div className="pos-picker">
                {POSITIONS.map((p) => (
                  <button
                    key={p}
                    id={`pos-btn-${p}`}
                    type="button"
                    disabled={mode === 'WEEKLY_SEED' || scenarioDef?.id === 'TACTICAL_MISFIT'}
                    className={`pos-btn ${position === p ? 'active' : ''}`}
                    onClick={() => {
                      setPosition(p);
                      setSelectedCandIdx(0);
                      setFocusStats([0, 1]);
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 6 }}>
                선택됨: <strong>{POSITION_LABELS[position]} ({position})</strong>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                난이도
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(
                  [
                    { id: 'PRO', label: '프로', sub: '입문 추천' },
                    { id: 'WORLD_CLASS', label: '월드클래스', sub: '표준 (1.15x)' },
                    { id: 'HARDCORE', label: '하드코어', sub: '가혹 (1.45x)' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    disabled={mode === 'WEEKLY_SEED'}
                    className={`choice-card ${difficulty === d.id ? 'selected' : ''}`}
                    style={{ padding: '10px 10px', textAlign: 'center' }}
                    onClick={() => setDifficulty(d.id)}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>{d.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>{d.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Archetype Candidates */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div className="section-kicker">STEP 2 · ROLE & SCOUT REPORT</div>
                <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>
                  초기 플레이 역할(Role) 후보 선택 (총 스탯 272 동일 · 분포 및 잠재력 상이)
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

            <div className="mode-grid">
              {candidates.map((cand, idx) => {
                const arr = statsToArray(cand.stats);
                return (
                  <button
                    key={cand.id}
                    id={`cand-card-${idx}`}
                    type="button"
                    className={`choice-card ${selectedCandIdx === idx ? 'selected' : ''}`}
                    onClick={() => setSelectedCandIdx(idx)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 900, fontSize: '1rem' }}>{cand.archetypeName}</span>
                      <span className="badge badge-green display-num" style={{ fontSize: '0.9rem' }}>
                        OVR {cand.ovr}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                      {cand.scoutSummary}
                    </p>
                    <div className="stat-mini-grid" style={{ marginBottom: 10 }}>
                      {arr.map((v, si) => (
                        <div key={si} className="stat-mini-cell">
                          <span className="stat-mini-label">{statLabels[si]}</span>
                          <span className="stat-mini-val">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--pitch-green)' }}>
                      {cand.potentialHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focus Stats */}
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: 8 }}>
              초기 집중 육성 능력치 2개 선택 (시즌 중 프리시즌마다 변경 가능)
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {statLabels.map((lbl, idx) => {
                const active = focusStats.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleFocus(idx)}
                  >
                    {lbl} {active ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <button id="btn-start-debut" className="btn btn-primary btn-block" style={{ fontSize: '1rem', padding: '14px' }} onClick={handleLaunch}>
            <Play size={18} /> 프로 커리어 데뷔하기 ({selectedCandidate.archetypeName} · OVR {selectedCandidate.ovr})
          </button>
        </div>
      </div>
    );
  }

  // LANDING VIEW
  return (
    <div className="shell-container">
      <section className="hero-banner">
        <div>
          <div className="section-kicker" style={{ color: 'rgba(247,245,239,0.72)' }}>
            MID-CORE FOOTBALL CAREER SIMULATOR · ZERO COPYRIGHT ISSUES
          </div>
          <h1 className="hero-h1">
            운빨 클릭은 끝났다.
            <br />
            전술·계약·클러치로 증명하는 1인 축구 인생
          </h1>
          <p className="hero-lead">
            FM의 복잡한 11명 관리는 덜어내고, <strong>전술 궁합·리그 컷라인·바이아웃 3턴 협상·2D 빅매치 클러치·감독 경질 위기</strong>만 압축했습니다. 첫 시즌에 발롱도르는 없습니다. 실패를 복기하며 레전드가 되세요.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
            {savedCareer && savedCareer.phase !== 'RETIRED' && (
              <button id="btn-resume-career" className="btn btn-amber" onClick={onResume}>
                <Play size={16} /> 이어하기: {savedCareer.name} ({savedCareer.seasonYear} · OVR {savedCareer.ovr})
              </button>
            )}
            <button id="btn-new-career" className="btn btn-primary" style={{ background: '#218358' }} onClick={() => handleSelectMode('CAREER')}>
              새 커리어 시작
            </button>
            <button id="btn-open-hof" className="topbar-btn" style={{ padding: '10px 16px' }} onClick={() => setView('HOF')}>
              <Trophy size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              명예의 전당 ({hallOfFame.length})
            </button>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: '12px',
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#a8d5be', letterSpacing: '0.06em' }}>
            핵심 전략 루프 (1시즌 2~4분)
          </div>
          <div style={{ fontSize: '0.85rem', color: '#f7f5ef' }}>
            <strong>1. 전술 궁합 (S~D)</strong> — 구단 전술과 내 역할이 맞지 않으면 빅클럽에서도 벤치행
          </div>
          <div style={{ fontSize: '0.85rem', color: '#f7f5ef' }}>
            <strong>2. 2D 빅매치 클러치</strong> — 더비·챔스·아시안게임 결승을 확률 공개 3턴으로 직접 돌파
          </div>
          <div style={{ fontSize: '0.85rem', color: '#f7f5ef' }}>
            <strong>3. 바이아웃 3턴 협상</strong> — 계약이 묶이면 태업·언플·FA 버티기까지 현실적 이적전
          </div>
          <div style={{ fontSize: '0.85rem', color: '#f7f5ef' }}>
            <strong>4. 포지션 공정 평가</strong> — 수비수·미드필더·GK 전용 스탯과 야신상/올해의 수비수 지원
          </div>
        </div>
      </section>

      {/* Main Modes */}
      <div className="mode-grid" style={{ marginBottom: 24 }}>
        <div className="sheet">
          <div className="section-kicker">MODE 01 · STANDARD</div>
          <h2 className="sheet-title" style={{ marginTop: 4, marginBottom: 8 }}>
            <Shield size={18} color="#0e4d34" /> 커리어 모드
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
            10개 포지션·30개 역할 중 자유롭게 선택해 18세 데뷔부터 은퇴까지 나만의 축구 서사를 설계합니다.
          </p>
          <button id="btn-mode-career" className="btn btn-primary btn-block btn-sm" onClick={() => handleSelectMode('CAREER')}>
            커리어 시작하기
          </button>
        </div>

        <div className="sheet">
          <div className="section-kicker">MODE 02 · FAIR COMPETITION</div>
          <h2 className="sheet-title" style={{ marginTop: 4, marginBottom: 8 }}>
            <Calendar size={18} color="#b46e09" /> 주간 시드 챌린지
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
            이번 주 고정 시드(<strong>{weeklyInfo.label}</strong>). 모두 똑같은 선수·오퍼·감독 경질로 순수 실력 대결.
          </p>
          <button id="btn-mode-weekly" className="btn btn-amber btn-block btn-sm" onClick={() => handleSelectMode('WEEKLY_SEED')}>
            이번 주 시드 도전
          </button>
        </div>

        <div className="sheet">
          <div className="section-kicker">MODE 03 · CHALLENGE</div>
          <h2 className="sheet-title" style={{ marginTop: 4, marginBottom: 8 }}>
            <Flame size={18} color="#b2282f" /> 시나리오 챌린지 5종
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
            유리몸 천재, 4부리그의 기적, 빅클럽 D궁합 탈출 등 극한 조건에서 제한 시즌 내 미션을 클리어하세요.
          </p>
          <a href="#scenarios-section" className="btn btn-secondary btn-block btn-sm" style={{ textDecoration: 'none' }}>
            아래 시나리오 목록 보기 ↓
          </a>
        </div>
      </div>

      {/* Scenarios List */}
      <section id="scenarios-section" className="sheet">
        <div className="sheet-header">
          <div>
            <div className="section-kicker">SCENARIO CHALLENGES</div>
            <h2 className="sheet-title" style={{ marginTop: 2 }}>
              <Award size={18} color="#b46e09" /> 특수 시나리오 챌린지
            </h2>
          </div>
          <span className="badge badge-muted">클리어 시 커리어 점수 +900 보너스</span>
        </div>

        <div className="form-grid-2">
          {SCENARIOS.map((sc) => (
            <div
              key={sc.id}
              style={{
                border: '1px solid var(--border-subtle)',
                borderRadius: '10px',
                padding: '14px 16px',
                background: 'var(--bg-elevated)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '0.98rem' }}>{sc.title}</strong>
                  <span className="badge badge-red">{sc.difficultyTag}</span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  {sc.subtitle}
                </p>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--pitch-green)', marginTop: 8 }}>
                  목표: {sc.objectiveText} ({sc.deadlineSeasons}시즌 제한)
                </div>
              </div>
              <button
                id={`btn-scenario-${sc.id}`}
                className="btn btn-secondary btn-sm"
                onClick={() => handleSelectMode('SCENARIO', sc.id)}
              >
                이 시나리오 도전하기
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
