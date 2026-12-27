// Run with node tests/manager.mjs. Compile the simulation in memory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { createRequire } from 'node:module';
const load = createRequire(import.meta.url);
load.extensions['.ts'] = (module, name) => {
  const code = ts.transpileModule(fs.readFileSync(name, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(code.outputText, name);
};
const l = load('../src/season/league.ts'),
  engine = load('../src/season/match.ts');
const R = load('@dimforge/rapier3d-compat');
await R.init();
// Shot outcomes depend on where the ball travels, not a precomputed event.
for (const z of [0, 1.7, 4]) {
  const sample = l.fresh(777);
  const test = new engine.MatchEngine(sample, R);
  test.f.units[7].x = 20;
  test.f.units[7].z = 0;
  test.f.units[11].x = 22.8;
  test.f.units[11].z = 0;
  test.command('shoot', -1, z);
  assert.equal(test.m.us, 0);
  test.settleShot();
  l.swap(sample, 9, 16);
  assert.equal(test.m.out.length, 1);
  assert.equal(test.m.us, Number(z === 1.7));
  if (z === 0) assert.equal(test.f.saves[1], 1);
  test.dispose();
}
const base = l.fresh(777);
const left = new engine.MatchEngine(structuredClone(base), R),
  right = new engine.MatchEngine(structuredClone(base), R);
left.g.plan = 'attack';
right.g.plan = 'protect';
left.command('through', 8);
right.command('through', 10);
for (let n = 0; n < 14; n++) {
  left.step();
  right.step();
}
assert(left.f.ball.z < 0 && right.f.ball.z > 0);
assert(left.f.units[1].x > right.f.units[1].x);
const copy = new engine.MatchEngine(JSON.parse(JSON.stringify(left.g)), R);
for (let n = 0; n < 6; n++) {
  left.step();
  copy.step();
}
assert(Math.abs(copy.f.ball.z - left.f.ball.z) < 0.03);
left.dispose();
right.dispose();
copy.dispose();
const motion = load('../src/season/motion.ts');
const g = l.fresh(11);
const original = g.clubs[0].players[9].id;
l.swap(g, 9, 16);
l.swap(g, 9, 16);
assert.equal(g.live.out.length, 1);
assert.notEqual(g.clubs[0].players[9].id, original);
for (let yr = 1; yr <= 25; yr++) {
  for (let round = 0; round < 7; round++) {
    if (!g.live) l.kickoff(g);
    const checks = new Set();
    for (const c of g.clubs) {
      const pairs = g.fixtures.map((w) => w.find((pair) => pair.includes(c.id)));
      const opps = pairs.map((pair) => pair.find((id) => id !== c.id));
      assert.equal(new Set(opps).size, 7);
      for (const id of opps) assert.equal(g.clubs[id].tier, c.tier);
      checks.add(c.id);
    }
    assert.equal(checks.size, 24);
    const live = new engine.MatchEngine(g, R);
    let i = 0;
    while (g.live) {
      assert(++i < 5400);
      if (i % 340 === 0) live.command(i % 680 ? 'press' : 'through');
      live.step();
      if (i % 120 === 0) {
        const shot = motion.frame(live.f);
        assert.equal(shot.bodies.length, 22);
        assert([...shot.bodies, shot.ball].every((p) => Object.values(p).every(Number.isFinite)));
      }
    }
    live.dispose();
    assert.equal(g.results.length, 12 * (round + 1));
    const m = g.roundUp.match;
    assert.equal(m.us, m.log.filter((a) => a.side === 'us').length);
    assert.equal(m.them, m.log.filter((a) => a.side === 'them').length);
    for (const tier of [0, 1, 2]) {
      const table = l.table(g, tier);
      assert.equal(table.length, 8);
      for (const r of table) assert.equal(r.w + r.d + r.l, round + 1);
      assert.equal(
        table.reduce((n, r) => n + r.gf - r.ga, 0),
        0,
      );
    }
    if (round === 6) assert.equal(g.history.length, yr);
    l.advance(g);
    if (g.bid && round === 0) {
      const old = g.funds,
        price = g.bid.price;
      l.sell(g);
      l.sell(g);
      assert.equal(g.funds, old + price);
    }
    const signing = g.offers[0];
    if (g.funds > l.price(signing)) {
      l.sign(g, signing.id, 0);
      assert.equal(g.clubs[0].players[0].id, signing.id);
    }
    assert(g.funds >= 0);
    for (const c of g.clubs) c.players.forEach((p, i) => assert.equal(p.role, l.role(i)));
    l.train(g, 8, 'drill');
    const after = g.clubs[0].players[8].energy;
    if (g.trained) {
      l.train(g, 0, 'rest');
      assert.equal(g.clubs[0].players[8].energy, after);
    }
  }
}
assert.equal(g.year, 26);
console.log('PASS 25 seasons, transfers, squad, schedule, standings, motion');
