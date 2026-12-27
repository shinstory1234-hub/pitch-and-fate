// Run with node tests/life.mjs. Compile the simulation in memory.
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
const api = load('../src/life/career.ts'),
  w = load('../src/life/world.ts');
const setup = (seed, pos = 'ST') => ({
  seed,
  nation: seed % 7,
  style: seed % 3,
  name: '선우',
  pos,
  dream: 47,
});
const start = api.create(setup(5));
const first = api.simulate(start, api.nextPlan());
assert.equal(start.history.length, 0);
assert.equal(first.offers.length, 3);
assert.deepEqual(first, api.simulate(start, api.nextPlan()));
assert.equal(first.history[0].age, 16);
const plan = { ...first, phase: 'plan' };
const branches = [0, 1, 2].map((offer) => api.simulate(plan, { ...api.nextPlan(), offer }));
assert.equal(new Set(branches.map((b) => b.history[1].club)).size, 3);
const seen = new Set(),
  events = new Set(),
  traits = new Set();
const count = Number(process.argv[2] || 4);
for (const pos of api.POSITIONS) {
  let peaks = 0,
    age = 0,
    wins = 0,
    nt = 0,
    stuck = 0,
    loans = 0;
  for (let seed = 1; seed <= count; seed++) {
    let g = api.create(setup(seed, pos)),
      last = 0;
    traits.add(g.trait);
    while (!g.ended) {
      const slot = seed % 4;
      const options = g.offers
        .map((o, i) => ({
          i,
          v:
            api.forecast(g, o.id).share * (slot === 0 ? 0 : slot === 1 ? 200 : 80) +
            g.world[o.id].power +
            (o.kind === '임대' && slot === 3 ? 100 : 0),
        }))
        .sort((a, b) => b.v - a.v);
      const offer = options[0].i;
      if (g.offers[offer].kind === '임대') loans++;
      if (g.scene) events.add(g.scene.id);
      assert.equal(g.phase, 'plan');
      const draft = api.simulate(g, {
        offer,
        focus: api.training(g)[0],
        drill: g.fitness < 57 ? 2 : seed % 4 === 3 ? 3 : 1,
        answer: seed % 2,
      });
      const h = draft.history.at(-1);
      assert.equal(h.age, g.age);
      assert.equal(h.club, g.offers[offer].id);
      assert(h.starts <= h.apps && h.apps <= 34);
      assert(h.goals >= 0 && h.assists >= 0 && h.clean >= 0);
      assert(h.ovr <= 99 && h.ovr >= 35 && draft.bank >= 0);
      assert.equal(draft.world.filter((c) => c.cup).length, 1);
      assert.equal(draft.world.filter((c) => c.place === 1).length, w.leagues.length);
      assert(draft.ended || draft.offers.length >= 1);
      if (!draft.ended) assert(draft.offers.every((o) => o.id >= 0 && o.id < w.clubs.length));
      if (h.age >= 20 && h.apps < 5) stuck++;
      last = Math.max(last, h.ovr);
      g = draft;
      if (!g.ended) g.phase = 'plan';
      assert(g.age <= 39);
    }
    age += g.age;
    peaks += last;
    wins += Number(g.awards > 0);
    nt += Number(g.caps > 0);
    g.seen.forEach((x) => seen.add(x));
  }
  console.log(pos, { max: peaks / count, age: age / count, wins, nt, stuck, loans });
}
console.log(
  'discoveries',
  seen.size,
  'missing',
  Object.keys(api.chapters).filter((id) => !seen.has(id)),
  'events',
  ...events,
  'talents',
  traits.size,
);
// Isolate two strong former teammates in qualified clubs to exercise a rare final.
let met = false;
for (let seed = 1; seed <= 200 && !met; seed++) {
  const g = api.create(setup(seed));
  g.age = 24;
  g.club = 47;
  g.offers[0].id = 47;
  g.stats.fill(90);
  g.peak = 97;
  Object.assign(g.friends[0], { club: 53, ovr: 90, age: 24 });
  for (const id of [47, 53]) Object.assign(g.world[id], { qualified: true, power: 96, level: 74 });
  const result = api.simulate(g, api.nextPlan());
  if (result.seen.includes('runner')) {
    const line = result.history.at(-1);
    assert(line.match.includes(w.clubs[53].name) && line.match.includes(w.clubs[47].name));
    met = true;
  }
}
assert(met);
