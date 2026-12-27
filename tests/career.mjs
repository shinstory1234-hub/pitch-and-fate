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
    assert(results[pos]>=min && results[pos]<=max, `${pos} ${role} growth=${results[pos]} outside [${min},${max}]`);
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
    else if(!s.contract.yearsLeft && world.LEAGUES[s.clubs[s.contract.clubId].leagueId].tier <= 4) s=agree(sim.openRenewalNegotiation(s));
    else if(!s.contract.yearsLeft && s.pendingOffers[0]) s=agree(sim.openNegotiationForOffer(s,s.pendingOffers[0],false));
    else s=sim.stayAtCurrentClubSummer(s);
  }
  assert(s.age>=38 && s.age<=40, `unexpected retire age ${s.age}`);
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

// Pitch & Fate 2.0 checks: 16yo High School start, 1-button playFullSeason, FM dilemmas, hidden archetypes, living world
{
  const youth = create('ST', 77, 'PRO');
  assert.equal(youth.age, 16);
  assert.equal(world.LEAGUES[youth.clubs[youth.contract.clubId].leagueId].tier, 5);
  assert.equal(youth.contract.wage, 0);
  assert.equal(youth.archetypeDiscovered, false);
  assert.ok(youth.growthArchetype);
  assert.ok(youth.rival && youth.rival.name);
  assert.deepEqual(sim.playFullSeason(youth), sim.playFullSeason(structuredClone(youth)));

  let discoveredCount = 0;
  let rareCount = 0;
  let inkStoryCount = 0;
  let highlightCount = 0;
  for (let seed = 101; seed <= 112; seed++) {
    let cur = create(positions[seed % positions.length], seed, 'PRO');
    let seasons = 0;
    while (cur.phase !== 'RETIRED' && seasons < 30) {
      cur.trainingPreset = cur.fatigue > 58 ? 'RECOVERY' : seed % 2 === 0 ? 'INTENSE' : 'BALANCED';
      cur = sim.playFullSeason(cur);
      assert.notEqual(cur.phase, 'CLUTCH_MATCH', 'playFullSeason must never force probability-bar CLUTCH_MATCH');
      if (cur.phase === 'CRISIS_EVENT') {
        if (cur.activeInkStory) {
          inkStoryCount++;
          let guard = 0;
          while (cur.activeInkStory && !cur.activeInkStory.completed && guard < 10) {
            assert.ok(cur.activeInkStory.choices.length > 0, 'active ink story must have choices before completion');
            cur = sim.advanceInkStory(cur, 0);
            guard++;
          }
          assert.equal(cur.activeInkStory?.completed, true, 'ink story should complete cleanly');
          cur = sim.finishInkStory(cur);
        } else {
          assert.equal(cur.activeCrisis?.category, 'RARE', 'playFullSeason should only pause for deterministic RARE/InkJS hidden events');
          rareCount++;
          cur = sim.resolveCrisisOption(cur, cur.activeCrisis.options[0].id);
        }
      }
      if (cur.phase === 'RETIRED') break;
      assert.equal(cur.phase, 'SUMMER_WINDOW');
      const rec = cur.history.at(-1);
      assert.ok(rec.rivalSummary && rec.rivalSummary.length > 0);
      assert.equal(typeof rec.rivalOvr, 'number', 'SeasonRecord must track rivalOvr for ECharts');
      if (rec.matchHighlight) {
        assert.equal(rec.matchHighlight.commentary.length, 3);
        highlightCount++;
      }
      for (const o of cur.pendingOffers) {
        assert.ok(o.dilemmaTitle && o.dilemmaDetail, 'every offer must have FM dilemma intel');
      }
      const leagueTier = world.LEAGUES[cur.clubs[cur.contract.clubId].leagueId].tier;
      if (leagueTier === 5 && cur.contract.yearsLeft === 0) {
        assert.ok(cur.pendingOffers.length >= 1, 'graduating high schooler must have pro offers');
      }
      const offer = cur.pendingOffers.find((o) => !o.blockedByClub && (leagueTier === 5 || o.squadRole !== 'BENCH'));
      if (offer && (leagueTier === 5 && cur.contract.yearsLeft === 0 || cur.ovr >= cur.clubs[cur.contract.clubId].avgOvr + 2)) {
        cur = sim.acceptOfferImmediately(cur, offer);
      } else if (cur.contract.yearsLeft <= 0) {
        if (leagueTier === 5) cur = sim.acceptOfferImmediately(cur, cur.pendingOffers[0]);
        else cur = agree(sim.openRenewalNegotiation(cur));
      } else {
        cur = sim.stayAtCurrentClubSummer(cur);
      }
      seasons++;
    }
    assert.equal(cur.phase, 'RETIRED');
    if (cur.archetypeDiscovered) discoveredCount++;
  }
  assert.ok(discoveredCount >= 6, `expected hidden archetypes discovered across 12 careers, got ${discoveredCount}`);
  assert.ok(inkStoryCount > 0, `expected InkJS hidden stories to trigger across 12 careers, got ${inkStoryCount}`);
  assert.ok(highlightCount > 0, `expected PixiJS match highlights to be generated across 12 careers, got ${highlightCount}`);
  console.log('2.5 LOOP PASS', { discoveredCount, rareCount, inkStoryCount, highlightCount });
}
console.log('PASS');
