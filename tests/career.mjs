// Run with node tests/career.mjs. Compile the simulation in memory.
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import {createRequire} from "node:module";
const load=createRequire(import.meta.url);
load.extensions['.ts'] = (module, name) => {
  const code = ts.transpileModule(fs.readFileSync(name,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  });
  module._compile(code.outputText,name);
};
const sim = load('../src/engine/simulator.ts');
const world = load('../src/engine/worldData.ts');
const {budget} = load('../src/engine/strategy.ts');
const positions=Object.keys(world.POSITION_LABELS);
function create(position,seed,difficulty='WORLD_CLASS',scenarioId) {
  const candidate=sim.generateDraftCandidates(position,seed,difficulty)[seed%3];
  return sim.createNewCareer({name:'한결',nationality:'KR',position,candidate,
    focusStats:world.getRoleById(candidate.roleId).preferredStats,customSeed:seed,
    mode:scenarioId?'SCENARIO':'CAREER',difficulty,scenarioId});
}
function play(s) {
  while(s.phase==='CLUTCH_MATCH'){
    const m=s.activeClutchMatch;
    if(m.completed) {s=sim.finishClutchMatch(s); continue}
    const turn=m.turns[m.currentTurnIndex];
    for(const c of turn.choices) assert(c.successProb+c.secondaryProb<=100);
    const best=turn.choices.slice().sort((a,b)=>b.successProb-a.successProb)[0];
    s=sim.playClutchTurn(s,best.id);
  }
  return s;
}
function agree(s) {
  const {baseWage:w,years:y,buyout:b,squadRole:r} = s.activeNegotiation.offer;
  const reject=x=>sim.advanceNegotiation(x,2*w,y,b,r);
  const a=reject(s);
  assert.equal(a.activeNegotiation.status,'ACTIVE');
  assert.equal(reject(a).activeNegotiation.status,'ACTIVE');
  const ok=sim.advanceNegotiation(s,w,y,b,r);
  assert.equal(ok.activeNegotiation.status,'ACCEPTED');
  assert.equal(ok.rngState,s.rngState);
  return sim.completeNegotiation(ok);
}
function winter(s) {
  s=play(sim.startSeasonFirstHalf(s));
  assert.equal(s.phase,'CRISIS_EVENT');
  return sim.resolveCrisisOption(s,s.activeCrisis.options.at(-1).id);
}
function summer(s) {
  s=play(sim.handleWinterDecision(s,'PROCEED'));
  const r=s.history.at(-1);
  assert.equal(r.apps,s.currentHalfApps);
  assert.equal(r.starts,s.currentHalfStarts);
  assert(r.apps>=r.starts && r.apps<=40);
  assert.deepEqual(r.metrics,s.currentHalfMetrics);
  const f=r.report.ledger;
  assert(Math.abs(f.wage+f.sponsor-f.agent-f.upkeep-f.tax-f.net)<.001);
  assert.equal(f.balance,s.wealth);
  if(r.age<24) assert(Math.max(...world.statsToArray(s.stats))<99);
  return s;
}
const samples=50;
for(const role of ['STARTER','BENCH']) {
  const results={};
  for(const pos of positions) {
    let total=0;
    for(let i=1;i<=samples;i++) {
      let s=create(pos,i);
      s.contract.squadRole=role;
      s.trainingPreset='INTENSE';
      s.ambition=['SCOUT','TEAM','CRAFT'][i%3];
      const start=s.ovr;
      s=summer(winter(s));
      total+=s.ovr-start;
    }
    results[pos]=total/samples;
    const [min,max]=role==='STARTER'?[4,7]:[1,2];
    assert(results[pos]>=min && results[pos]<=max, pos+' '+role+' growth outside target range');
  }
  console.log(role,results);
}
for(const pos of positions){
  let s=create(pos,14);
  while(s.phase!=='RETIRED') {
    s.trainingPreset=s.fatigue>55?'RECOVERY':'BALANCED';
    s=summer(winter(s));
    if(s.phase==='RETIRED')break;
    const offer=s.pendingOffers.find(o=>!o.blockedByClub && o.squadRole!=='BENCH');
    if(offer) s=agree(sim.openNegotiationForOffer(s,offer,false));
    else if(!s.contract.yearsLeft)s=agree(sim.openRenewalNegotiation(s));
    else s=sim.stayAtCurrentClubSummer(s);
  }
  assert.equal(s.age,38);
  console.log(pos,s.peakOvr,s.history.length,s.summary.grade);
}
for(const sc of world.SCENARIOS)summer(winter(create('ST',12,'PRO',sc.id)));
for(const d of ['PRO','WORLD_CLASS','HARDCORE']) {
  const sample=Array.from({length:50},(_,i)=>summer(winter(create('CM',i,d))).history[0].avgRating);
  console.log(d,'avg',sample.reduce((a,b)=>a+b,0)/sample.length);
}
let s=winter(create('ST',128));
s.activeInjury={name:'무릎',weeksOut:18,severity:'SEVERE'};
assert(summer(s).currentHalfApps<=s.currentHalfApps+2);
const old=s.contract;
const loan={...sim.openRenewalNegotiation(s).activeNegotiation.offer, isLoan:true,years:1,buyout:0,clubId:'kr_seoul_m'};
s=play(agree(sim.openNegotiationForOffer(s,loan,false)));
assert.equal(s.contract.clubId,old.clubId);
assert.equal(s.contract.wage,old.wage);
assert.equal(s.contract.yearsLeft,old.yearsLeft-1);
s=create('LB',1);
assert(budget(s).net>budget(s,{...s.staff,pr:1}).net);
assert.deepEqual(summer(winter(s)),summer(winter(structuredClone(s))));
console.log('PASS');

// Field input should determine the result independently of the auto-sim RNG.
const duels=load('../src/engine/duel.ts');
function tryPlay(scene,hit){
  for(let time=0;time<=8;time+=.15)for(let aim=-20;aim<=20;aim+=2){
    const a={time,aim,reaction:.16,move:scene.kind,special:scene.special};
    if(duels.judge(scene,a).hit===hit)return a;
  }
  throw new Error(scene.kind+' unreachable '+hit);
}
for(const pos of ['ST','CM','CB','GK']){
  const original=create(pos,137,'PRO');
  const trial=duels.beginTrial(original);
  assert.deepEqual(duels.playTrial(trial),original);
  let state=trial;
  for(let round=0;round<3;round++){
    const scene=duels.setup(state,undefined,round);
    const attempt=tryPlay(scene,round!==0);
    state=duels.playTrial(state,attempt);
  }
  assert.deepEqual(state.trial.results,[false,true,true]);
  assert.equal(duels.trialInfo(state).starts,2);
  assert.equal(state.trust,original.trust+5);
  assert.equal(duels.playTrial(state),state);
  state.ovr=55;
  state=sim.startSeasonFirstHalf(state,true);
  assert(state.activeClutchMatch.opener);
  for(let i=0;i<2;i++){
    const m=state.activeClutchMatch;
    const scene=duels.setup(state,m,0,undefined,true);
    assert.equal(scene.special,i===0);
    const a=tryPlay(scene,true);
    const miss=sim.playClutchTurn(state,'',tryPlay(scene,false));
    assert.equal(miss.activeClutchMatch.outcomes[i].resultType,'FAIL');
    const win=sim.playClutchTurn({...state,rngState:64},'',a);
    state=sim.playClutchTurn(JSON.parse(JSON.stringify(state)),'',a);
    assert.equal(state.activeClutchMatch.outcomes[i].resultType,'SUCCESS');
    assert.equal(JSON.stringify(win.activeClutchMatch.outcomes),JSON.stringify(state.activeClutchMatch.outcomes));
  }
  const first=state.activeClutchMatch;
  assert(first.completed);
  const ended=sim.finishClutchMatch(state);
  assert.equal(ended.phase,'CRISIS_EVENT');
  assert(!ended.trial);
  assert(ended.currentHalfApps<=20&&ended.currentHalfApps>=ended.currentHalfStarts);
  assert(ended.currentHalfMetrics.goals>=first.goals&&ended.currentHalfMetrics.assists>=first.assists);
}
let promoted=false;
for(let i=1;i<=30&&!promoted;i++){
  const done=summer(winter(create('ST',i,'PRO')));
  const rec=done.history.at(-1);
  if(rec.leagueFinish<=2){
    assert.equal(done.clubs[rec.clubId].leagueId,'kr_d1');
    assert.equal(rec.leagueName,world.LEAGUES.kr_d2.name);
    assert.equal(rec.promotedTo,world.LEAGUES.kr_d1.name);
    promoted=true;
  }
}
assert(promoted);
console.log('Field, trial, manual debut, promotion PASS');
for(const position of ['ST','GK']){
  for(const win of [false,true]){
    let final=sim.startSeasonFirstHalf(create(position,105,'PRO'),true);
    const m=final.activeClutchMatch;
    m.stageLabel='챔피언스 컵 결승';
    m.currentTurnIndex=1;
    m.scoreFor=m.scoreAgainst=1;
    let scene=duels.setup(final,m);
    final=sim.playClutchTurn(final,'',tryPlay(scene,false));
    assert.equal(final.activeClutchMatch.turns.at(-1).penalty,true);
    assert(sim.quickSimClutchMatch(final).activeClutchMatch.completed);
    scene=duels.setup(final,final.activeClutchMatch);
    assert.equal(scene.kind,position==='GK'?'SAVE':'SHOT');
    const end=sim.playClutchTurn(final,'',tryPlay(scene,win)).activeClutchMatch;
    assert(end.completed);
    assert.equal(end.scoreFor>end.scoreAgainst,win);
    assert.equal(end.goals+end.assists,0);
  }
}
console.log('Cup tiebreak PASS');
