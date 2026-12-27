import type Rapier from '@dimforge/rapier3d-compat';
import {
  finish,
  styles,
  limit,
  skill,
  names,
  strength,
  type Game,
  type Match,
  type Player,
} from './league';
export const plans = { attack: '공격', balanced: '균형', protect: '수비' };
export const minute = (n: number) => (n > 90 ? '90+' + (n - 90) : String(n));
export function preview(g: Game) {
  const o =
    g.clubs[
      g.live?.opp ?? g.fixtures[g.round].find((pair) => pair.includes(0))!.find((id) => id !== 0)!
    ];
  const wings = Math.round((o.players[8].pace + o.players[10].pace) / 2);
  return {
    name: names[o.id],
    system: styles[(o.id + g.year - 1) % 4],
    strength: strength(o),
    scout:
      wings > o.players[9].power
        ? '양쪽 측면이 빠른 팀이에요. 발 빠른 풀백을 선발로 넣어보세요.'
        : '중앙 공격수가 강해요. 경합이 좋은 센터백을 준비하세요.',
  };
}

export type Point = { x: number; z: number };
export type Unit = Point & {
  vx: number;
  vz: number;
  face: number;
  stride: number;
  kick: number;
  dive: number;
};
type Ball = Point & { y: number; vx: number; vy: number; vz: number };
export type Order = 'through' | 'carry' | 'shoot' | 'press' | 'tackle' | 'hold' | 'pass';
export type Field = {
  awaiting?: boolean;
  coach?: boolean;
  rate?: number;
  openingSide?: number;
  units: Unit[];
  ball: Ball;
  clock: number;
  ticks: number;
  seed: number;
  owner: number;
  last: number;
  target: number;
  assist: number;
  action: 'pass' | 'shot' | 'feet';
  flight: number;
  thinking: number;
  held: number;
  challenge: number;
  press: number;
  marker: number;
  run: number;
  runZ: number;
  flank: number;
  pause: number;
  restart: number;
  message: string;
  possession: number[];
  passes: number[];
  tackles: number[];
  saves: number[];
};
export const DT = 1 / 30;
const home = (i: number) => i < 11;
const dir = (i: number) => (home(i) ? 1 : -1);
const start = (i: number) => (home(i) ? 0 : 11);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const bound = (v: number, a: number) => limit(v, -a, a);
const shape = [
  [-22.6, 0],
  [-10, -11],
  [-13, -4],
  [-13, 4],
  [-10, 11],
  [-6, 0],
  [-3, -6],
  [-1.6, 3],
  [-2, -10],
  [-0.4, 0],
  [-2, 10],
];
function formation(side: number, open: boolean) {
  return Array.from({ length: 22 }, (_, i) => {
    const index = i % 11;
    const z = open && i === 8 ? -8.4 : open && i === 13 ? -1.2 : shape[index][1];
    let x = shape[index][0];
    x *= dir(i);
    if (index !== 0 && open) {
      x = home(i)
        ? [-22, -1, -5, -5, -1, 1, 4, 6, 11, 12, 9][i]
        : [22, 3, 15, 15, 13, 11, 8, 5, -4, -5, -4][index];
      if (side === 11) x *= -1;
    }
    if (!open && index === 9 && start(i) !== side) x = -5 * dir(i);
    return { x, z, vx: 0, vz: 0, face: (dir(i) * Math.PI) / 2, stride: 0, kick: 0, dive: 0 };
  });
}
export function initial(g: Game): Field {
  const m = g.live!;
  const at = m.minutes[m.index] ?? 1;
  const open = (g.year === 1 && g.round === 0) || m.index > 0 || m.phase === 'box';
  const side = m.phase === 'defend' ? 11 : 0;
  const units = formation(side, open && side === 0);
  const owner = side + (m.phase === 'box' ? 8 + Math.max(0, m.lane) : open && side === 0 ? 7 : 9);
  if (m.phase === 'box') units[owner].x = 17;
  const a = units[owner];
  const clock = open ? limit(at, 0, 91.5) : 0;
  return {
    units,
    openingSide: side,
    ball: { x: a.x + 0.62 * dir(owner), y: 0.19, z: a.z, vx: 0, vy: 0, vz: 0 },
    clock,
    ticks: 0,
    seed: (g.seed ^ (g.year * 1777) ^ (g.round * 7129)) >>> 0,
    owner,
    last: owner,
    target: -1,
    assist: -1,
    action: 'feet',
    flight: 0,
    thinking: 1.35,
    held: 0,
    challenge: 0,
    press: 0,
    marker: -1,
    run: 0,
    runZ: 0,
    flank: 0,
    pause: 0,
    restart: -1,
    message:
      open && clock === 72 && side === 0
        ? '왼쪽 ' + g.clubs[0].players[8].name + ' 앞에 공간이 열렸어요'
        : open
          ? '경기를 이어서 진행합니다'
          : '센터 서클에서 시작합니다',
    possession: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    saves: [0, 0],
  };
}
export function timeOf(f: Field) {
  return Math.max(1, Math.floor(f.clock));
}
export function sideOf(f: Field) {
  return home(f.owner < 0 ? f.last : f.owner);
}
export function describe(g: Game, i: number) {
  return g.clubs[home(i) ? 0 : g.live!.opp].players[i % 11].name;
}

// Rapier owns free flight. Players receive the ball and tackle using their
// reach and facing. A controlled ball follows the player's leading foot.
export class MatchEngine {
  readonly m: Match;
  readonly f: Field;
  readonly team: Player[];
  readonly world: Rapier.World;
  readonly body: Rapier.RigidBody;
  readonly style: number;
  ended = false;
  constructor(
    readonly g: Game,
    R: typeof Rapier,
  ) {
    this.m = g.live!;
    const m = this.m;
    this.f = m.field ??= initial(g);
    this.team = [...g.clubs[0].players.slice(0, 11), ...g.clubs[m.opp].players.slice(0, 11)];
    this.style = (m.opp + g.year - 1) % 4;
    m.phase = 'attack';
    m.index = 0;
    m.minutes = [timeOf(this.f)];
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = DT;
    const wall = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      this.world.createCollider(
        R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setRestitution(0.58).setFriction(0.43),
      );
    };
    wall(0, -0.5, 0, 31, 0.5, 20);
    for (const s of [-1, 1]) {
      for (const post of [-2.5, 2.5]) wall(s * 24, 0.92, post, 0.056, 0.92, 0.056);
      wall(s * 24, 1.84, 0, 0.056, 0.055, 2.55);
    }
    const b = this.f.ball;
    this.body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(b.x, b.y, b.z)
        .setLinvel(b.vx, b.vy, b.vz)
        .setLinearDamping(0.16)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    this.world.createCollider(
      R.ColliderDesc.ball(0.17).setRestitution(0.47).setFriction(0.54),
      this.body,
    );
  }
  dispose() {
    this.world.free();
  }
  private random() {
    this.f.seed = (Math.imul(1664525, this.f.seed) + 1013904223) >>> 0;
    return this.f.seed / 4294967296;
  }
  private stat(i: number, k: 'touch' | 'pace' | 'power') {
    const p = this.team[i];
    return home(i) ? skill(p, k, this.m) : skill(p, k) + this.g.level * 4;
  }
  private note(text: string, goal?: 'us' | 'them') {
    this.f.message = text;
    this.m.log.push({ text, at: timeOf(this.f), side: goal });
  }
  private spend(i: number, n: number) {
    const p = this.team[i];
    p.energy = Math.max(0, p.energy - n * (p.trait === 5 ? 0.55 : 1));
  }
  private receive(i: number) {
    const f = this.f;
    const lost = home(f.last) !== home(i);
    if (lost) {
      f.tackles[home(i) ? 0 : 1]++;
      f.message = this.team[i].name + ' 가로채기';
      f.run = 0;
      f.press = 0;
      f.marker = -1;
    } else if (i !== f.last && f.action === 'pass') f.passes[home(i) ? 0 : 1]++;
    f.assist = !lost && f.last !== i && f.action === 'pass' ? f.last : -1;
    f.last = f.owner = i;
    f.action = 'feet';
    f.target = -1;
    f.held = 0;
    f.flight = 0;
    f.thinking = 0.45 + this.random() * 0.57;
    f.challenge = 0.31;
    this.foot();
  }
  private foot() {
    const f = this.f,
      a = f.units[f.owner],
      b = f.ball;
    const offset = 0.57 + Math.abs(Math.sin(a.stride)) * 0.18;
    b.x = a.x + Math.sin(a.face) * offset;
    b.z = a.z + Math.cos(a.face) * offset;
    b.y = 0.18;
    b.vx = a.vx;
    b.vz = a.vz;
    b.vy = 0;
  }
  private kick(target: Point, speed: number, loft: number, to: number) {
    const f = this.f,
      i = f.owner,
      a = f.units[i],
      b = f.ball;
    a.face = Math.atan2(target.x - a.x, target.z - a.z);
    a.kick = 0.33;
    this.foot();
    const length = Math.max(0.01, dist(target, b));
    b.vx = ((target.x - b.x) * speed) / length;
    b.vz = ((target.z - b.z) * speed) / length;
    b.vy = loft;
    this.body.setTranslation(b, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setLinvel({ x: b.vx, y: loft, z: b.vz }, true);
    f.flight = 0;
    f.owner = -1;
    f.last = i;
    f.action = to < 0 ? 'shot' : 'pass';
    f.target = to;
    f.run = 0;
  }
  private pass(to: number, lead = false) {
    const f = this.f,
      i = f.owner,
      a = f.units[i],
      b = f.units[to];
    const length = dist(a, b);
    const ahead = lead ? 3.45 : 0;
    const error = Math.max(0.08, (89 - this.stat(i, 'touch')) * 0.014) * (length / 12);
    const target = {
      x: bound(b.x + dir(i) * ahead + b.vx * 0.24, 22.8),
      z: bound(b.z + b.vz * 0.27 + (this.random() - 0.5) * error * 3, 14.8),
    };
    const lift = length > 14 || (lead && Math.abs(a.z) > 8) ? Math.min(4.9, length * 0.26) : 1.2;
    f.message = this.team[i].name + '  →  ' + this.team[to].name + (lead ? '  침투 패스' : '');
    this.kick(target, Math.min(19, 10.6 + length * 0.33), lift, to);
  }
  private shoot(aim?: number) {
    const f = this.f,
      i = f.owner,
      a = f.units[i],
      keeper = f.units[home(i) ? 11 : 0];
    const d = 24 - dir(i) * a.x;
    const offset = aim ?? (Math.abs(a.z) > 3.5 && d < 9 ? Math.sign(a.z) : keeper.z > 0 ? -1 : 1) * 1.72;
    const accuracy = Math.max(
      0.15,
      (93 - this.stat(i, 'power') - (this.team[i].trait === 2 ? 7 : 0)) * 0.014,
    );
    const error =
      (this.random() * 2 - 1) *
      accuracy *
      (aim === undefined ? 1 : 0.41) *
      (0.72 + d * 0.125 + Math.abs(a.z) * 0.085);
    const target = { x: dir(i) * 24.2, z: offset + error };
    const speed = (aim === undefined ? 13.8 : 16.8) + this.stat(i, 'power') * 0.092;
    const t = dist(a, target) / speed;
    if (home(i)) this.m.shots++;
    else this.m.against++;
    this.note(this.team[i].name + (d > 11 ? ' 중거리 슛' : ' 슈팅'));
    this.kick(
      target,
      speed,
      Math.min(8, Math.max(1, 4.6 * t + (0.12 + this.random() * 1.2) / Math.max(0.26, t))),
      -1,
    );
  }
  // Score a pass at the moment it is requested. Check the whole passing lane,
  // not just how far the receiver is from goal.
  passTarget(lead: boolean) {
    const f = this.f,
      i = f.owner;
    if (i < 0) return -1;
    const a = f.units[i],
      s = start(i),
      other = 11 - s;
    let best = -1,
      value = -Infinity;
    for (let j = s + 1; j < s + 11; j++) {
      if (j === i) continue;
      const b = f.units[j],
        d = dist(a, b);
      if (d < 1.6 || d > 26) continue;
      let space = 7,
        lane = 6;
      for (let k = other; k < other + 11; k++) {
        const p = f.units[k];
        space = Math.min(space, dist(p, b));
        const u = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (d * d);
        if (u > 0 && u < 1)
          lane = Math.min(lane, Math.hypot(p.x - a.x - u * (b.x - a.x), p.z - a.z - u * (b.z - a.z)));
      }
      const progress = (b.x - a.x) * dir(i);
      const flank = home(i) ? f.flank : this.style === 2 ? Math.sign(a.z) || 1 : 0;
      const wide = flank
        ? Math.sign(b.z) === flank
          ? 5
          : -3
        : !home(i) && this.style === 3 && Math.abs(b.z) < 5
          ? 4
          : 0;
      const score =
        progress * (lead ? 1.6 : 0.91) +
        space * 0.85 +
        Math.min(3, lane) * 1.2 -
        (lane < 0.95 && d < 14 ? 6 : 0) -
        d * 0.37 +
        wide -
        (j === f.assist ? 3 : 0) -
        Math.abs(b.z) * (dir(i) * a.x > 11 ? 0.64 : 0.14) +
        (j % 11 === 9 ? 1 : 0);
      if (score > value) {
        value = score;
        best = j;
      }
    }
    return best;
  }
  command(cmd: Order, id = -1, aim?: number) {
    const f = this.f;
    if (this.ended || f.pause > 0) return false;
    const i = f.owner;
    if (cmd === 'press' || cmd === 'hold' || cmd === 'tackle') {
      if (sideOf(f)) return false;
      f.press = cmd === 'hold' ? -4 : cmd === 'press' ? 4.4 : 2.4;
      if (cmd === 'tackle' && f.owner >= 11) {
        const d = f.units.slice(1, 11).map((p) => dist(p, f.ball));
        const j = id > 0 ? id : d.indexOf(Math.min(...d)) + 1;
        if (dist(f.units[j], f.ball) < 1.85 && f.challenge <= 0) {
          const def = f.units[j];
          this.spend(j, 1.3);
          def.kick = 0.31;
          if (this.random() < 0.65 + (this.stat(j, 'power') - this.stat(f.owner, 'touch')) * 0.009) {
            this.receive(j);
            f.message = this.team[j].name + ' 태클 성공';
          } else {
            f.challenge = 0.95;
            f.press = 0;
            f.message = this.team[j].name + ' 태클 실패';
          }
          return true;
        }
      }
      f.marker = id > 0 && id < 11 ? id : -1;
      f.message =
        cmd === 'hold'
          ? '수비 라인을 내립니다'
          : f.marker > 0
            ? this.team[f.marker].name + ' 압박'
            : '두 명이 압박합니다';
      if (cmd === 'tackle') f.challenge = 0;
    } else {
      if (i < 0 || !home(i)) return false;
      if (cmd === 'shoot' && i !== 0) this.shoot(aim);
      else if (cmd === 'carry' && i !== 0) {
        f.run = 2;
        f.runZ = aim ?? bound(f.units[i].z * 0.35, 9);
        f.thinking = 2;
        f.message = this.team[i].name + ' 돌파';
      } else {
        const to = id >= 0 ? id : this.passTarget(cmd === 'through');
        if (to < 0 || to > 10 || to === i) return false;
        this.pass(to, cmd === 'through');
      }
    }
    return true;
  }
  private decide() {
    const f = this.f,
      i = f.owner;
    if (i < 0 || f.thinking > 0) return;
    const a = f.units[i],
      d = 24 - a.x * dir(i);
    let pressure = 20;
    for (let j = 11 - start(i); j < 22 - start(i); j++)
      pressure = Math.min(pressure, dist(a, f.units[j]));
    if (
      i % 11 !== 0 &&
      d < 10.6 &&
      Math.abs(a.z) < 6.5 &&
      (d < 6 || pressure < 2.7 || this.random() < 0.53)
    ) {
      this.shoot();
      return;
    }
    const to = this.passTarget(false);
    if (
      to >= 0 &&
      (i % 11 === 0 ||
        pressure < 2.55 ||
        f.held > 2.2 ||
        (d < 5 && Math.abs(a.z) > 6) ||
        ((f.units[to].x - a.x) * dir(i) > 4 && this.random() < 0.66))
    ) {
      this.pass(to, d > 11 && to % 11 >= 8 && this.random() < 0.42);
      return;
    }
    f.thinking = 0.42;
  }
  private move() {
    const f = this.f,
      b = f.ball,
      attack = start(f.owner < 0 ? f.last : f.owner),
      defence = 11 - attack;
    const homeTeam = attack === 0;
    const chase = [-1, -1],
      near = [Infinity, Infinity];
    let support = -1,
      next = Infinity;
    for (let i = 0; i < 22; i++) {
      if (i % 11 === 0) continue;
      const a = f.units[i],
        side = home(i) ? 0 : 1;
      const d = dist(a, b) - (i === f.marker ? 20 : 0);
      if (d < near[side]) {
        if (start(i) === defence) {
          next = near[side];
          support = chase[side];
        }
        near[side] = d;
        chase[side] = i;
      } else if (start(i) === defence && d < next) {
        support = i;
        next = d;
      }
    }
    for (let i = 0; i < 22; i++) {
      const a = f.units[i],
        idx = i % 11,
        s = dir(i),
        side = home(i) ? 0 : 1;
      const forward = start(i) === attack,
        own = i === f.owner;
      const plan = home(i)
        ? this.g.plan === 'attack'
          ? 1
          : this.g.plan === 'protect'
            ? -1
            : 0
        : this.style === 0
          ? 1
          : this.style === 1
            ? -1
            : 0;
      const h = shape[idx],
        line = b.x * s;
      const double = home(i) ? f.press > 0 || (plan > 0 && f.press === 0) : this.style === 0;
      const close = !forward && (chase[side] === i || (double && i === support));
      const retreat = home(i) && !forward && f.press < 0;
      const burst = (close && !retreat) || (own && f.run > 0) || i === f.target;
      let speed = (2.27 + 0.018 * this.stat(i, 'pace') + 0.2) * (burst ? 1.22 : own ? 0.94 : 1);
      let x = h[0] + plan * 2,
        z = h[1];
      a.dive *= 0.86;
      if (own) {
        x = 23;
        z = f.run > 0 ? f.runZ : a.z * 0.33;
        if (idx === 0) {
          x = -19;
          z = 0;
        } else if (line > 13) {
          x = 21;
          z = f.run > 0 ? f.runZ : 0;
        }
      } else if (idx === 0) {
        const shot = !forward && f.action === 'shot';
        x = -22.75 + Math.max(0, -line - 11) * 0.16;
        z = bound(b.z * 0.23, 1.65);
        if (shot) {
          z = a.z;
          x = -22.5;
          const reaction = 0.211 + (63 - this.stat(i, 'power')) * 0.002;
          if (f.flight > reaction) {
            const target = b.z + b.vz * limit((-22 * s - b.x) / (b.vx || 0.01), 0, 0.75);
            z = bound(target, 2.55);
            speed = 4.1 + 0.025 * this.stat(i, 'power');
            if (line < -17) a.dive = bound((z - a.z) * 1.7, 1);
          }
        }
      } else if (i === f.target && f.owner < 0) {
        const delay = limit(dist(a, b) / Math.max(2, Math.hypot(b.vx, b.vz)), 0, 0.68);
        x = (b.x + delay * b.vx) * s;
        z = b.z + delay * b.vz;
      } else if (
        (close && f.action !== 'shot' && (!retreat || line < -14)) ||
        (f.owner < 0 && chase[side] === i && f.action !== 'shot' && (!forward || f.flight > 1.05))
      ) {
        x = (b.x + b.vx * 0.16) * s;
        z = b.z + b.vz * 0.16;
      } else if (forward) {
        x += limit(line * 0.69, -8, 14) + (idx >= 8 ? 10.6 : idx > 4 ? 5.5 : 2);
        z += b.z * 0.16;
        if (idx >= 8) {
          x = Math.max(x, line + 2.5);
          if (line > 9) z = h[1] * 0.54 + b.z * 0.05;
          if (idx === 9 && Math.abs(b.z) > 4) z = b.z > 0 ? -2.6 : 2.6;
        }
        if (idx === 7) x = Math.min(x, line - 2);
        if ((idx === 1 || idx === 4) && plan > 0) x += 6;
      } else {
        x += limit(line * 0.62, -10, 9) + (retreat ? -4 : 0);
        z = h[1] * 0.79 + b.z * 0.26;
        if (idx <= 4) {
          x = Math.min(x, Math.max(-20, line - 1.4));
          const mark = f.units[attack + [0, 8, 9, 9, 10][idx]];
          z = 0.48 * z + 0.52 * mark.z;
        }
        if (idx === 5) z = b.z * 0.52;
      }
      let dx = bound(x, idx === 0 ? 23.35 : 22.65) * s - a.x,
        dz = bound(z, 14.75) - a.z;
      for (let j = 0; j < 22; j++) {
        if (i === j) continue;
        const u = f.units[j],
          d = dist(u, a),
          r = start(j) === start(i) ? 1.65 : 0.79;
        if (d < r && d > 0.001) {
          const factor = ((r - d) * 1.2) / d;
          dx += (a.x - u.x) * factor;
          dz += (a.z - u.z) * factor;
        }
      }
      const magnitude = Math.hypot(dx, dz),
        scale = speed / Math.max(0.8, magnitude);
      const alpha = idx === 0 ? 0.49 : 0.22;
      a.vx += (dx * scale - a.vx) * alpha;
      a.vz += (dz * scale - a.vz) * alpha;
      a.x = bound(a.x + a.vx * DT, 23.5);
      a.z = bound(a.z + a.vz * DT, 15);
      const v = Math.hypot(a.vx, a.vz);
      if (a.kick <= 0) {
        const heading = v > 0.45 ? Math.atan2(a.vx, a.vz) : Math.atan2(b.x - a.x, b.z - a.z);
        a.face += bound(Math.atan2(Math.sin(heading - a.face), Math.cos(heading - a.face)), 0.32);
      }
      a.stride += v * DT * 3.9;
      a.kick = Math.max(0, a.kick - DT);
      this.spend(i, DT * (0.072 + v * 0.047 + (burst ? 0.23 : 0) + (plan > 0 ? 0.057 : 0)));
    }
    if (f.owner >= 0) {
      this.foot();
      if (f.challenge <= 0 && f.owner % 11 !== 0) {
        const i = f.owner,
          who = chase[homeTeam ? 1 : 0];
        const q = f.units[who];
        if (dist(q, b) < 1.17 || dist(q, f.units[i]) < 0.95) {
          const odds =
            0.43 +
            (this.stat(who, 'power') - this.stat(i, 'touch')) * 0.007 +
            ((homeTeam ? this.style === 0 : f.press > 0) ? 0.1 : 0) +
            (this.team[who].trait === 3 ? 0.08 : 0);
          f.challenge = 0.61;
          if (this.random() < odds) {
            this.receive(who);
            f.message = this.team[who].name + ' 태클 성공';
          } else {
            q.vx *= 0.2;
            q.vz *= 0.2;
            this.spend(who, 1.4);
          }
        }
      }
    }
  }
  private free() {
    const f = this.f,
      b = f.ball;
    const prevX = b.x,
      prevZ = b.z,
      prevY = b.y;
    this.world.step();
    f.flight += DT;
    const p = this.body.translation(),
      v = this.body.linvel();
    b.x = p.x;
    b.y = p.y;
    b.z = p.z;
    b.vx = v.x;
    b.vy = v.y;
    b.vz = v.z;
    // Evaluate the crossing, even when a fast ball travels past a post within a tick.
    const u = (24.17 - Math.abs(prevX)) / (Math.abs(b.x) - Math.abs(prevX));
    if (
      Math.abs(b.x) >= 24.17 &&
      u >= 0 &&
      u <= 1 &&
      Math.abs(prevZ + u * (b.z - prevZ)) < 2.33 &&
      prevY + u * (b.y - prevY) < 1.67
    ) {
      const us = b.x > 0;
      const scorer = this.team[f.last];
      const own = home(f.last) !== us;
      if (us) this.m.us++;
      else this.m.them++;
      if (!own) scorer.goals++;
      if (f.assist >= 0 && !own) this.team[f.assist].assists++;
      this.note(
        scorer.name +
          (own ? ' 자책골' : ' 골!') +
          (f.assist >= 0 && !own ? '  ' + this.team[f.assist].name + ' 도움' : ''),
        us ? 'us' : 'them',
      );
      f.pause = 1.6;
      f.action = 'feet';
      f.restart = us ? 11 : 0;
      return;
    }
    if (Math.abs(b.x) >= 24.17 || Math.abs(b.z) > 15.65 || f.flight > 3.6) {
      const side = 11 - start(f.last);
      const end = Math.abs(b.x) > 24,
        corner = end && b.x * dir(side) > 0;
      const id = side + (end ? (corner ? 8 : 0) : b.z > 0 ? 4 : 1);
      const a = f.units[id];
      a.x = end ? (corner ? dir(id) * 22.9 : -dir(id) * 21) : bound(b.x, 22);
      a.z = end && !corner ? 0 : Math.sign(b.z) * 14.7;
      this.receive(id);
      f.assist = -1;
      f.message = names[home(id) ? 0 : this.m.opp] + (end ? (corner ? ' 코너킥' : ' 골킥') : ' 스로인');
      f.thinking = 0.86;
      return;
    }
    let best = -1,
      distance = Infinity;
    for (let i = 0; i < 22; i++) {
      const a = f.units[i],
        keeper = i % 11 === 0;
      if ((i === f.last && f.flight < 0.62) || f.flight < 0.09 || b.y > (keeper ? 2.05 : 1.02)) continue;
      const d = dist(a, b);
      const shot = f.action === 'shot';
      const reach = keeper
        ? 0.92 + (this.stat(i, 'power') - 52) * 0.008 + Math.abs(a.dive) * 0.16
        : i === f.target
          ? 1.17
          : shot
            ? 0.43
            : 0.81;
      if (d < reach && d < distance) {
        best = i;
        distance = d;
      }
    }
    if (best >= 0) {
      const save = best % 11 === 0 && f.action === 'shot';
      this.receive(best);
      if (save) {
        f.saves[home(best) ? 0 : 1]++;
        this.note(this.team[best].name + ' 선방');
      }
    }
  }
  // A substitute cannot inherit the outgoing player's shot, save or goal.
  settleShot() {
    while (!this.ended && this.f.action === 'shot' && !this.f.pause) this.step();
  }
  step() {
    if (this.ended) return;
    const f = this.f;
    f.ticks++;
    if (f.pause > 0) {
      f.pause = Math.max(0, f.pause - DT);
      if (f.pause === 0) {
        f.units = formation(f.restart, false);
        this.receive(f.restart + 9);
        f.assist = -1;
        f.message = '센터 서클에서 재개';
        f.restart = -1;
      }
      return;
    }
    // The season clock is compressed. Let an airborne shot resolve at the whistle.
    if (f.clock >= 92 && f.action !== 'shot') {
      this.ended = true;
      this.g.clubs[this.m.opp].players.forEach((p) => (p.energy = 100));
      finish(this.g);
      return;
    }
    const firstHalf = f.clock < 45;
    f.clock = Math.min(firstHalf && f.action === 'shot' ? 44.999 : 92, f.clock + DT / 1.55);
    if (firstHalf && f.clock >= 45) {
      const side = 11 - (f.openingSide ?? 0);
      f.units = formation(side, false);
      this.receive(side + 9);
      f.assist = -1;
      f.press = 0;
      f.run = 0;
      this.note('후반 시작  ' + names[side ? this.m.opp : 0] + ' 킥오프');
    }
    this.m.minutes[0] = timeOf(f);
    f.possession[sideOf(f) ? 0 : 1]++;
    f.thinking -= DT;
    f.held += DT;
    f.challenge -= DT;
    f.run = Math.max(0, f.run - DT);
    f.press = Math.sign(f.press) * Math.max(0, Math.abs(f.press) - DT);
    if (!f.press) f.marker = -1;
    this.move();
    if (f.owner < 0) this.free();
    else this.decide();
  }
}
