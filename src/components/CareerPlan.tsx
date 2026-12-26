import { Crosshair, Check, ChevronDown } from 'lucide-react';
import type { CareerState, SeasonRecord, TransferOffer } from '@/engine/types';
import { competition, goals, identity, progress, promises } from '@/engine/strategy';
import { getEffectiveCompatibility } from '@/engine/eventsAndTransfers';
import { TACTIC_INFO } from '@/engine/worldData';

export function Plan({s, choose}:{s:CareerState; choose:(s:CareerState)=>void}) {
  const club=s.clubs[s.contract.clubId];
  const fit=getEffectiveCompatibility(s.roleId,club.tactic,s.traits);
  const duel=competition(s,club.id,s.contract.squadRole,fit,s.trust);
  const list=goals(s);
  const active=list.find(g=>g.kind===s.ambition)??list[0];
  const milestone=identity(s,active.kind);
  const prior=s.history.at(-1)?.report;
  return <section className="sheet plan">
    <div className="eyeline">{s.seasonYear} 시즌　/　{club.name}　/　{s.position}</div>
    <h2>이번 시즌, 무엇을 노릴까요?</h2>
    <div className="plan-tabs">
      {list.map(g=><button key={g.kind} aria-pressed={active.kind===g.kind} onClick={()=>choose({...s,ambition:g.kind})}>
        {g.kind===active.kind && <Check size={14}/>}{g.title}
      </button>)}
    </div>
    <div className="goal">
      <Crosshair size={19}/>
      <div><strong>{active.unit} {active.target}회</strong><p>{active.reward}　/　{active.cost}</p></div>
    </div>
    <details className="more">
      <summary>예상 선발 {duel.starts}회　/　{milestone.name} {milestone.earned?'달성':milestone.count+'/3'} <ChevronDown size={16}/></summary>
      <p>{s.name} OVR {s.ovr}　vs　{duel.rival} OVR {duel.level}</p>
      <p>{club.managerName} 감독의 {TACTIC_INFO[club.tactic].short} 전술과 궁합 {fit}등급. 신뢰 {s.trust}점으로 반시즌 선발 약속은 {promises[s.contract.squadRole]}회입니다. 부상과 폼에 따라 바뀝니다.</p>
      <p>같은 목표를 세 시즌 달성하면 영구 보상을 받습니다. {milestone.name} {milestone.earned?'달성':milestone.count+'/3'}　/　{milestone.bonus}</p>
    </details>
    {!!s.adaptation && <p>새 팀 적응기　전반기 평점 −{s.adaptation}, 성장 속도 −{(s.adaptation*50).toFixed(1)}%</p>}
    {s.activeInjury && <p>{s.activeInjury.name} 회복까지 {s.activeInjury.weeksOut}주</p>}
    {prior?.goal.kind==='CRAFT' && prior.value>=prior.goal.target && <p>지난 시즌 목표 보상으로 빅매치 성공률 +5%p 적용 중</p>}
  </section>;
}

export function Midpoint({s}:{s:CareerState}) {
  const g=s.objective;
  const n=g?progress(s,g.kind):0;
  return <div className="midpoint">
    {g && <><strong>{g.unit}　{n} / {g.target}회</strong><progress value={n} max={g.target}/>
      <p>{n>=g.target?'목표 달성　'+g.reward:`후반기에 ${g.target-n}회 더 필요합니다.`}</p></>}
    {s.activeInjury && <p>{s.activeInjury.name}　잔여 {s.activeInjury.weeksOut}주 / 후반기 최대 {Math.max(0,20-s.activeInjury.weeksOut)}경기 가능</p>}
  </div>;
}

export function Scout({s,o}:{s:CareerState;o:TransferOffer}) {
  const club=s.clubs[o.clubId];
  const duel=competition(s,club.id,o.squadRole,o.compatGrade,55);
  const home=s.clubs[s.contract.clubId];
  const stay=competition(s,home.id,s.contract.squadRole,getEffectiveCompatibility(s.roleId,home.tactic,s.traits),s.trust);
  return <div className="scout">
    <strong>반시즌 예상 선발 {duel.starts}회</strong>　잔류 시 {stay.starts}회
    <p>{club.managerName} 감독 / {TACTIC_INFO[club.tactic].short} / 경쟁자 {duel.rival} OVR {duel.level}</p>
    <p>{o.isLoan?'시즌 종료 후 복귀':o.transferFee?`구단 간 이적료 ${o.transferFee}억`:'자유 이적'}　첫 반시즌 평점 −{home.leagueId===club.leagueId?'0.08':'0.23'}</p>
  </div>;
}

export function Review({record}:{record:SeasonRecord}) {
  const r=record.report;
  if(!r) return null;
  const {ledger:l,goal:g}=r;
  const hit=r.value>=g.target;
  return <div className="review">
    <strong>{hit?'목표 달성':'목표 미달'}　{g.unit} {r.value} / {g.target}회</strong>
    <p>{r.result}　/　시즌 명성 {r.reputationDelta>0?'+':''}{r.reputationDelta}</p>
    <p>{r.standing}</p>
    <details className="more">
      <summary>성장과 정산 내역　{l.net>=0?'+':''}{l.net}억 <ChevronDown size={16}/></summary>
      {r.growth.map(line=><p key={line}>{line}</p>)}
      <p>연봉 {l.wage}억　후원 {l.sponsor}억</p>
      <p>세금 −{l.tax}억　수수료 −{l.agent}억　스태프 −{l.upkeep}억</p>
      <strong>정산 후 자산 {l.balance}억</strong>
    </details>
  </div>;
}
