'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft, Check, ChevronRight, Dices, RefreshCw,
} from "lucide-react";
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
  { id: 'PRO', label: '프로', mult: '1.0x', desc: '처음 플레이할 때 추천해요' },
  { id: 'WORLD_CLASS', label: '월드클래스', mult: '1.15x', desc: '평점과 성공률이 조금 낮아져요' },
  { id: 'HARDCORE', label: '하드코어', mult: '1.45x', desc: '부상이 잦아지고 성공률이 낮아져요' },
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
  const [draw, setDraw] = useState(0);
  const [rerollCount, setRerollCount] = useState(0);
  const [selectedCandIdx, setSelectedCandIdx] = useState(0);
  const [focusStats, setFocusStats] = useState<[number, number]>([0, 1]);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const weeklyInfo = useSyncExternalStore(
    noopSubscribe,
    getClientWeeklyInfo,
    getServerWeeklyInfo
  );

  const week = weeklyInfo.label.replace(/^W(\d+)-(\d+)$/, '$2년 $1주차');
  const draftSeed = useMemo(() => {
    if (mode === 'WEEKLY_SEED') return weeklyInfo.seed;
    return hashStringToSeed(`${draw}_${position}_${difficulty}_${rerollCount}_${mode}_${scenarioId}`);
  }, [draw, mode, weeklyInfo.seed, position, difficulty, rerollCount, scenarioId]);

  const candidates: DraftCandidate[] = useMemo(
    () => generateDraftCandidates(position, draftSeed, difficulty),
    [position, draftSeed, difficulty]
  );

  const selectedCandidate = candidates[selectedCandIdx] ?? candidates[0];
  const statLabels = getStatLabels(position);
  const selectedStatValues = statsToArray(selectedCandidate.stats);
  const natMeta = NATIONALITY_OPTIONS.find((n) => n.code === nationality);

  const handleSelectMode = (nextMode: GameMode, nextScenario?: ScenarioId) => {
    setDraw(crypto.getRandomValues(new Uint32Array(1))[0]);
    setMode(nextMode);
    setPosition('ST');
    setNationality('KR');
    const [a,b] = getRolesForPosition('ST')[0].preferredStats;
    setFocusStats([a,b]);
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

  const quickStart = () => {
    if (savedCareer) return handleSelectMode('CAREER');
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const candidate=generateDraftCandidates('ST',seed,'PRO')[0];
    const [a,b]=getRoleById(candidate.roleId).preferredStats;
    onStartCareer(createNewCareer({name:RANDOM_NAMES[seed%RANDOM_NAMES.length],nationality:'KR',position:'ST',
      mode:'CAREER',difficulty:'PRO',candidate,focusStats:[a,b],customSeed:seed}));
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

  const resume = savedCareer?.phase !== 'RETIRED' ? savedCareer : null;
  const scenario = mode === 'SCENARIO' ? SCENARIOS.find(s=>s.id === scenarioId) : undefined;
  const weekly = mode === 'WEEKLY_SEED';
  const level = DIFFICULTY_OPTIONS.find(d=>d.id===difficulty);
  const back = <button id={view==='HOF'?'btn-hof-back':'btn-draft-back'} className="back" aria-label="메인 화면" onClick={()=>{setView('LANDING');window.scrollTo(0,0)}}><ArrowLeft size={23}/></button>;

  if (view === 'HOF') return <main className="home">
    <section className="panel">
      {back}
      <h1>명예의 전당</h1>
      {!hallOfFame.length ? <div className="empty">
        <SportIcon index={1}/><h2>아직 은퇴한 선수가 없어요</h2>
        <p>은퇴하면 커리어 점수와 우승 기록을 볼 수 있어요.</p>
        <button className="btn btn-primary" onClick={resume?onResume:()=>handleSelectMode('CAREER')}>{resume?'이어하기':'선수 만들기'}</button>
      </div> : hallOfFame.map((e,i)=><details key={e.id} className="record">
        <summary><b>{i+1}</b><span>{e.playerName}<small>{e.position}　{e.grade} 등급</small></span><strong>{e.careerScore.toLocaleString()}점</strong><ChevronRight size={18}/></summary>
        <p>{e.nickname}　{e.seedLabel}　{DIFFICULTY_OPTIONS.find(d=>d.id===e.difficulty)?.label}</p>
        <p>최고 OVR {e.peakOvr}　발롱도르 {e.ballonDors}회　우승 {e.totalTrophies}회</p>
      </details>)}
    </section>
  </main>;

  if (view === 'DRAFT') return <main className="home draft">
    <section className="panel">
      {back}
      <h1>{scenario?.title ?? (weekly?'주간 도전':'선수 만들기')}</h1>
      {scenario && <p>{scenario.objectiveText}　기한 {scenario.deadlineSeasons}시즌</p>}
      {weekly && <p>{week}에는 모두 같은 조건에서 시작해요.</p>}
      <div className="profile-fields">
        <div><label htmlFor="input-player-name">선수 이름</label>
          <div className="name-field">
            <input id="input-player-name" value={playerName} maxLength={14} onChange={e=>setPlayerName(e.target.value)} placeholder="이름 입력"/>
            <button aria-label="무작위 이름" onClick={()=>setPlayerName(RANDOM_NAMES[Math.floor(Math.random()*RANDOM_NAMES.length)])}><Dices size={20}/></button>
          </div>
        </div>
        <div><label htmlFor="select-nationality">국적</label>
          <select id="select-nationality" value={nationality} disabled={weekly || Boolean(scenario?.forcedNationality)} onChange={e=>setNationality(e.target.value as CareerState['nationality'])}>
            {NATIONALITY_OPTIONS.map(n=><option key={n.code} value={n.code}>{n.label}</option>)}
          </select>
        </div>
      </div>
      {natMeta?.note && <small>{natMeta.note}</small>}
      <div className="subhead"><h2>난이도</h2><span>은퇴 점수 {level?.mult.replace('x','배')}</span></div>
      <div className="plan-tabs">{DIFFICULTY_OPTIONS.map(d=><button key={d.id} aria-pressed={difficulty===d.id} disabled={weekly} onClick={()=>setDifficulty(d.id)}>{d.label}</button>)}</div>
      <small>{level?.desc}</small>
      <div className="subhead"><h2>포지션</h2><strong>{POSITION_LABELS[position]}</strong></div>
      <div className="formation">
        {FORMATION_ROWS.map((row,i)=><div key={i}>{row.map(pos=><button key={pos} id={'pos-btn-'+pos} aria-pressed={position===pos} disabled={weekly||scenario?.id==='TACTICAL_MISFIT'}
          onClick={()=>{
            setPosition(pos);
            setSelectedCandIdx(0);
            const core=getRolesForPosition(pos)[0]?.preferredStats;
            if(core) setFocusStats([core[0],core[1]]);
          }}>{pos}</button>)}</div>)}
      </div>
    </section>
    <section className="panel">
      <div className="subhead"><h2>플레이 스타일</h2>
        {!weekly && <button id="btn-reroll-draft" className="text-link" onClick={()=>setRerollCount(c=>c+1)}><RefreshCw size={15}/>다시 뽑기</button>}
      </div>
      {candidates.map((cand,idx)=><button key={cand.id} className="candidate" id={'cand-card-'+idx} aria-pressed={selectedCandIdx===idx} onClick={()=>{
        setSelectedCandIdx(idx);
        const core=getRoleById(cand.roleId)?.preferredStats;
        if(core) setFocusStats([core[0],core[1]]);
      }}>
        <Check size={21}/><span>{cand.archetypeName}<small>{cand.scoutSummary}</small></span><b>OVR {cand.ovr}</b>
      </button>)}
      <div className="subhead"><h2>집중 훈련</h2><span>능력치 2개 선택</span></div>
      <div className="attributes">
        <RadarChart position={position} stats={selectedCandidate.stats} size={220} highlightIndices={focusStats}/>
        <div>{statLabels.map((label,i)=><button key={label} aria-pressed={focusStats.includes(i)} onClick={()=>toggleFocus(i)}>{label} <strong>{selectedStatValues[i]}</strong></button>)}</div>
      </div>
      <p className="assessment">{selectedCandidate.potentialHint.replace(/^스카우트 평가:\s*/, '')}</p>
      {confirmOverwrite && savedCareer && <div className="inline-warning" role="alert">
        <strong>기존 커리어가 삭제됩니다.</strong>
        <p>{savedCareer.name} 선수의 {savedCareer.seasonYear} 시즌까지 기록은 되돌릴 수 없어요.</p>
        <button className="btn btn-secondary btn-block" onClick={()=>setConfirmOverwrite(false)}>취소하고 기존 커리어 유지</button>
      </div>}
      <button id="btn-start-debut" className={'btn btn-lg btn-block '+(confirmOverwrite?'btn-danger':'btn-primary')} onClick={handleLaunch}>{confirmOverwrite?'기존 커리어 삭제하고 시작':'첫 시즌 준비하기'}</button>
    </section>
  </main>;

  return <main className="home">
    <section className="panel intro">
      <header className="brand-lockup"><SportIcon index={7}/>Pitch &amp; Fate</header>
      <div className="profile-intro">
        <div>
          <h1>{resume?resume.name:'18살, 프로 데뷔'}</h1>
          {resume?<p>{resume.seasonYear} 시즌　{resume.clubs[resume.contract.clubId].name}<br/>{resume.age}세　{resume.position}　OVR {resume.ovr}</p>:<p>한국인 스트라이커로<br/>첫 시즌을 시작해요</p>}
        </div>
        <div className="kit" aria-hidden="true"/>
      </div>
      <button id={resume?'btn-resume-career':'btn-quick'} className="btn btn-primary btn-lg btn-block" onClick={resume?onResume:quickStart}>{resume?'이어하기':'바로 시작하기'}</button>
      <button id="btn-new-career" className="text-link customize" onClick={()=>handleSelectMode('CAREER')}>{resume?'새 선수 만들기':'선수 직접 만들기'}<ChevronRight size={16}/></button>
    </section>
    <section className="panel menu">
      <button id="btn-mode-weekly-hero" onClick={()=>handleSelectMode('WEEKLY_SEED')}>
        <SportIcon index={0}/><span>주간 도전<small>{week}</small></span><ChevronRight/>
      </button>
      <button id="btn-open-hof" onClick={()=>{setView('HOF');window.scrollTo(0,0)}}>
        <SportIcon index={1}/><span>명예의 전당<small>{hallOfFame.length?'최고 기록 '+hallOfFame[0].careerScore.toLocaleString()+'점':'은퇴한 선수의 기록'}</small></span><ChevronRight/>
      </button>
    </section>
    <section className="panel menu" id="scenarios-section">
      <h2>시나리오 도전</h2>
      {SCENARIOS.map((sc,i)=><button key={sc.id} id={'btn-scenario-'+sc.id} onClick={()=>handleSelectMode('SCENARIO',sc.id)}>
        <SportIcon index={i+2}/><span>{sc.title}<small>{['4부에서 유럽 5대 리그 주전 되기','잦은 부상을 이겨내고 정상에 오르기','빅클럽에서 주전 자리 따내기','한 팀에서 리그 두 번 우승하기','병역 면제와 유럽 진출에 도전하기'][i]}</small></span>
        <span className="limit">{sc.deadlineSeasons}시즌</span><ChevronRight/>
      </button>)}
      <p className="bonus">성공하면 은퇴 점수에 900점이 더해져요.</p>
    </section>
  </main>;
}

export function SportIcon({index}:{index:number}) {
  return <i aria-hidden="true" className="sport" style={{backgroundPosition:(index%3)*50+'% '+Math.floor(index/3)*50+'%'}}/>;
}
