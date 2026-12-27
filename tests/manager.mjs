// Run with node tests/manager.mjs. Compile the simulation in memory.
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
const l=load('../src/season/league.ts'), engine=load('../src/season/match.ts');
for(const strategy of ['fixed','read','pressure','press','defensive']){
 const stats={win:0,loss:0,gf:0,ga:0,champ:0,up:0,duel:0}
 const runs=50;
 for(let seed=1;seed<=runs;seed++){
   const g=l.fresh(seed);
   if(strategy==='pressure')g.plan='attack'
   if(strategy==='defensive')g.plan='protect'
   for(let round=0;round<7;round++){
     if(round) l.kickoff(g);
     let n=0;
     while(g.live){
       assert(++n<=18)
       const s=engine.read(g);
       const a=strategy==='fixed'?0:g.live.phase==='defend'?strategy==='press'?0:1:g.live.phase==='attack'?s.gap:[1,0,2][s.box];
       engine.play(g,a);
     }
     stats.duel+=n;
     const m=g.roundUp.match;
     stats.win+=Number(m.us>m.them);stats.loss+=Number(m.us<m.them);stats.gf+=m.us;stats.ga+=m.them;
     l.advance(g);
     if(g.round>0&&strategy!=='fixed')l.train(g,0,'rest');
   }
   stats.champ+=Number(g.history[0].rank===1);stats.up+=g.clubs[0].tier;
 }
 console.log(strategy,stats);
}
const motion=load('../src/season/motion.ts');
const g=l.fresh(11);
const original=g.clubs[0].players[9].id;
l.swap(g,9,16);
l.swap(g,9,16);
assert.equal(g.live.out.length,1);
assert.notEqual(g.clubs[0].players[9].id,original);
const intro=engine.play(g,0);
assert.equal(intro.end,'break');
assert.equal(g.live.phase,'box');
for(let yr=1;yr<=25;yr++){
  for(let round=0;round<7;round++){
    if(!g.live)l.kickoff(g);
    const checks=new Set();
    for(const c of g.clubs){
      const pairs=g.fixtures.map(w=>w.find(pair=>pair.includes(c.id)));
      const opps=pairs.map(pair=>pair.find(id=>id!==c.id));
      assert.equal(new Set(opps).size,7);
      for(const id of opps)assert.equal(g.clubs[id].tier,c.tier);
      checks.add(c.id);
    }
    assert.equal(checks.size,24);
    let i=0;
    while(g.live){
      assert(++i<=18);
      const s=engine.read(g);
      const a=g.live.phase==='defend'?(round+i)%3:g.live.phase==='attack'?s.gap:[1,0,2][s.box];
      const view={...g,live:structuredClone(g.live)};
      const clip=engine.play(g,a);
      const f=motion.pose(view,clip,.56,0);
      assert.equal(f.bodies.length,22);
      assert([...f.bodies,f.ball].every(p=>Object.values(p).every(Number.isFinite)));
    }
    assert.equal(g.results.length,12*(round+1));
    const m=g.roundUp.match;
    assert.equal(m.us,m.log.filter(a=>a.side==='us').length);
    assert.equal(m.them,m.log.filter(a=>a.side==='them').length);
    for(const tier of [0,1,2]){
      const table=l.table(g,tier);
      assert.equal(table.length,8);
      for(const r of table)assert.equal(r.w+r.d+r.l,round+1);
      assert.equal(table.reduce((n,r)=>n+r.gf-r.ga,0),0);
    }
    if(round===6)assert.equal(g.history.length,yr);
    l.advance(g);
    if(g.bid&&round===0){
      const old=g.funds,price=g.bid.price;
      l.sell(g);l.sell(g);assert.equal(g.funds,old+price);
    }
    const signing=g.offers[0];
    if(g.funds>l.price(signing)){
      l.sign(g,signing.id,0);assert.equal(g.clubs[0].players[0].id,signing.id);
    }
    assert(g.funds>=0);
    for(const c of g.clubs)c.players.forEach((p,i)=>assert.equal(p.role,l.role(i)));
    l.train(g,8,'drill');
    const after=g.clubs[0].players[8].energy;
    if(g.trained){l.train(g,0,'rest');assert.equal(g.clubs[0].players[8].energy,after)}
  }
}
assert.equal(g.year,26);
console.log('PASS 25 seasons, transfers, squad, schedule, standings, motion');

for(let seed=1;seed<=30;seed++){
 const opening=l.fresh(seed);
 engine.play(opening,0);
 assert.equal(opening.live.phase,'box');
 const target=engine.shooting(opening);
 for(const [pos,expected] of [[3,'wide'],[50,'save'],[target.ranges[0][0]+1,'goal']]){
   const temp=structuredClone(opening);
   const clip=engine.play(temp,0,pos);
   assert.equal(clip.end,expected);
   assert.equal(temp.live.us,Number(expected==='goal'));
   const end=motion.pose(opening,clip,.95,0);
   assert.equal(Math.sign(end.ball.z),Math.sign(pos-50));
 }
}
console.log('PASS 90 timed shots');
