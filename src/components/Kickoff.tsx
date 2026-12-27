'use client';
import { Warmup } from './DuelBoard';
import { StadiumPreview } from "./PitchView";

import { useRef, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import type { CareerPhase, CareerState, GameMode, ScenarioId } from '@/engine/types';
import { INITIAL_CLUBS, SCENARIOS, POSITION_LABELS, getRoleById } from '@/engine/worldData';
import { createNewCareer, generateDraftCandidates } from '@/engine/simulator';
import styles from './Kickoff.module.css';

const players = [
  {name:'강현우', position:'ST', group:'FW', label:'공격수', role:'st_poacher', line:'수비 뒷공간을 파고드는 골잡이'},
  {name:'서도윤', position:'CM', group:'MF', label:'미드필더', role:'cm_dlp', line:'패스 한 번으로 수비를 가르는 플레이메이커'},
  {name:'이준혁', position:'CB', group:'DF', label:'수비수', role:'cb_stopper', line:'몸싸움과 공중전에 강한 센터백'},
  {name:'정태양', position:'GK', group:'GK', label:'골키퍼', role:'gk_shotstopper', line:'눈앞에서 날아온 슛도 걷어내는 골키퍼'},
] as const;

const stories: Record<ScenarioId, { art:string; title:string; goal:string }> = {
  MIRACLE_4TH: {art:'rookie',title:'스물둘, 잔고 0원',goal:'유럽 5대 리그 주전 되기'},
  GLASS_GENIUS: {art:'glass',title:'유리몸 천재',goal:'부상을 딛고 유럽 정상에'},
  TACTICAL_MISFIT: {art:'bench',title:'감독은 날 안 쓴다',goal:'빅클럽 벤치에서 주전으로'},
  ONE_CLUB_LEGEND: {art:'captain',title:'원클럽 레전드',goal:'이적 없이 리그 2회 우승'},
  MILITARY_TIMEATTACK: {art:'gold',title:'입대 전 금메달',goal:'병역 면제와 유럽 진출'},
};

const phaseLabels: Record<CareerPhase,string> = {
  PRESEASON:'시즌 준비', CLUTCH_MATCH:'경기 중', CRISIS_EVENT:'선택의 순간',
  WINTER_WINDOW:'겨울 이적시장', SUMMER_WINDOW:'여름 이적시장', NEGOTIATION:'계약 협상', RETIRED:'은퇴',
};

export function StoryIntro({scenario, week}:{scenario?:typeof SCENARIOS[number]; week:string}) {
  const story = scenario && stories[scenario.id];
  const club = INITIAL_CLUBS.find(c=>c.id===scenario?.startClubId);
  return <>
    <div className={styles.storyHead}>
      <div>
        <h1>{story?.title ?? '주간 도전'}</h1>
        <small>{scenario ? club?.name+'　'+scenario.startAge+'세' : week}</small>
      </div>
      <div aria-hidden="true" className={styles.intro} style={{backgroundImage:'url(/story-'+(story?.art??'weekly')+'.webp)'}}/>
    </div>
    {scenario ? <p>{scenario.objectiveText}<small>{scenario.deadlineSeasons}시즌 이내 달성 시 은퇴 점수 +900</small></p>
      : <p>같은 조건에서 시작해 이번 주 최고 기록에 도전하세요.</p>}
  </>;
}

type Props = {
  saved: CareerState | null;
  week: string;
  onHall: () => void;
  onResume: () => void;
  onStart: (state:CareerState) => void;
  onDraft: (mode:GameMode, scenario?:ScenarioId) => void;
};

export function Kickoff({saved,week,onHall,onResume,onStart,onDraft}:Props) {
  const [pick,setPick] = useState(0);
  const [choosing,setChoosing] = useState(false);
  const guard = useRef<HTMLDialogElement>(null);
  const touch = useRef<{x:number;y:number}|null>(null);
  const resume = choosing ? null : saved;
  const player = players[pick];
  const match = resume?.activeClutchMatch;
  const portrait = resume ? players.find(p=>p.group===resume.positionGroup) ?? player : player;
  const scene = resume?.scenario && stories[resume.scenario.scenarioId];
  const cover = scene ? 'story-'+scene.art : 'debut-'+portrait.position.toLowerCase();
  const next = resume?.phase==='PRESEASON'&&resume.trial&&!resume.trial.done?'청백전 '+(resume.trial.round+1)+'/3':match ? match.opponentName+'전　'+match.scoreFor+' : '+match.scoreAgainst : resume && phaseLabels[resume.phase];

  function playerCareer(seed:number) {
    const candidate=generateDraftCandidates(player.position,seed,'PRO').find(c=>c.roleId===player.role)!;
    const [a,b]=getRoleById(candidate.roleId).preferredStats;
    return createNewCareer({name:player.name,nationality:'KR',position:player.position,
      mode:'CAREER',difficulty:'PRO',candidate,focusStats:[a,b],customSeed:seed});
  }
  function debut(){
    onStart(playerCareer(crypto.getRandomValues(new Uint32Array(1))[0]));
  }

  return <main className={styles.lobby}>
    <header className={styles.top}>
      <span className="brand-lockup"><i className="sport" style={{backgroundPosition:'50% 100%'}}/>Pitch &amp; Fate</span>
      <button id="btn-open-hof" onClick={onHall}><Trophy size={17}/>명예의 전당</button>
    </header>
    <div className={styles.layout}>
      <section className={styles.selection}>
        <div className={styles.heading}>
          <h1>{resume?'나의 커리어':'바로 뛰기'}</h1>
          <button id="btn-new-career" onClick={()=>onDraft('CAREER')}>직접 만들기 <ChevronRight size={17}/></button>
        </div>
        {resume&&<div className={styles.poster} aria-live="polite"
          onTouchStart={e=>{const t=e.touches[0];touch.current={x:t.clientX,y:t.clientY}}}
          onTouchEnd={e=>{
            if(resume || !touch.current) return;
            const t=e.changedTouches[0], dx=t.clientX-touch.current.x, dy=t.clientY-touch.current.y;
            if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.4)
              setPick(i=>(i+(dx<0?1:-1)+players.length)%players.length);
            touch.current=null;
          }}>
          <div key={cover} className={styles.art} style={{backgroundImage:'url(/'+cover+'.webp)'}}/>
          <div className={styles.bio}>
            <span>{resume?resume.clubs[resume.contract.clubId].name+'　'+resume.age+'세':'대한민국　18세'}</span>
            <strong>{resume?.name??player.name}</strong>
            <p>{resume?POSITION_LABELS[resume.position]+'　OVR '+resume.ovr:player.line}</p>
          </div>
          <StadiumPreview group={portrait.group} name={resume?.name??player.name}/>
        </div>}
        {resume ? <div className={styles.current}>
          <strong>{resume.seasonYear} 시즌</strong><span>{next}</span>
        </div> : <div className={styles.lineup} role="group" aria-label="데뷔 선수 선택">
          {players.map((p,i)=><button key={p.position} id={'pick-'+p.position} aria-pressed={pick===i}
            aria-label={p.label+' '+p.name} onClick={()=>setPick(i)}>
            <span style={{backgroundImage:'url(/debut-'+p.position.toLowerCase()+'.webp)'}}/>
            {p.label}
          </button>)}
        </div>}
        {!resume&&<Warmup key={player.position} create={playerCareer}/>}
        <button id={resume?'btn-resume-career':'btn-quick'} className="btn btn-primary btn-lg btn-block"
          onClick={resume?onResume:saved?()=>guard.current?.showModal():debut}>
          {resume?'이어하기':player.name+(pick===0?'로':'으로')+' 커리어 시작'}
        </button>
        {saved && <button className={styles.swap} onClick={()=>setChoosing(!choosing)}>
          {choosing?'기존 커리어로 돌아가기':'다른 선수로 시작하기'}
        </button>}
        {saved && <dialog ref={guard} className={styles.confirm} aria-labelledby="replace-title">
          <h2 id="replace-title">새 커리어를 시작할까요?</h2>
          <p>{saved.name} 선수의 {saved.seasonYear} 시즌까지 기록이 삭제돼요. 삭제 후에는 되돌릴 수 없어요.</p>
          <div>
            <button className="btn btn-secondary" onClick={()=>guard.current?.close()}>취소</button>
            <button className="btn btn-danger" onClick={debut}>삭제하고 시작</button>
          </div>
        </dialog>}
      </section>
      <section id="scenarios-section" className={styles.library}>
        <div className={styles.heading}><h2>도전 모드</h2></div>
        <div className={styles.covers}>
          {SCENARIOS.map(sc=>{
            const story=stories[sc.id];
            return <button key={sc.id} id={'btn-scenario-'+sc.id} onClick={()=>onDraft('SCENARIO',sc.id)}>
              <span className={styles.frame}>
                <span className={styles.picture} style={{backgroundImage:'url(/story-'+story.art+'.webp)'}}/>
                <strong>{story.title}</strong>
              </span>
              <small>{story.goal}</small>
            </button>;
          })}
          <button id="btn-mode-weekly-hero" onClick={()=>onDraft('WEEKLY_SEED')}>
            <span className={styles.frame}>
              <span className={styles.picture} style={{backgroundImage:'url(/story-weekly.webp)'}}/>
              <strong>주간 도전</strong>
            </span>
            <small>{week}</small>
          </button>
        </div>
      </section>
    </div>
  </main>;
}
