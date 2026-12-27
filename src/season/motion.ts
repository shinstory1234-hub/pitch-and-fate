import type { Field } from './match';
export type Shot = ReturnType<typeof frame>;
export function frame(f: Field) {
  return {
    bodies: f.units.map((u) => ({ ...u })),
    ball: { ...f.ball },
    owner: f.owner,
    target: f.target,
    last: f.last,
    tick: f.ticks,
    goal: f.pause > 0,
  };
}
export type Camera = { cx: number; cz: number; width: number; sin: number };
export function camera(shot: Shot, wide: boolean, replay: boolean, prev?: Camera): Camera {
  const b = shot.ball;
  const zoom = replay ? 26 : wide ? 54 : 39;
  const sin = replay ? 0.49 : wide ? 0.79 : 0.69;
  const cx = wide && !replay ? 0 : Math.sign(b.x) * Math.min(26.75 - zoom / 2, Math.abs(b.x) * (replay ? 1 : 0.73));
  const cz = wide ? 0 : Math.max(-6, Math.min(6, b.z * 0.6));
  const k = prev?.width === zoom ? 0.135 : 1;
  return {
    cx: cx * k + (prev?.cx ?? 0) * (1 - k),
    cz: cz * k + (prev?.cz ?? 0) * (1 - k),
    width: zoom,
    sin,
  };
}
export function project(c: Camera, x: number, z: number, y = 0) {
  return [
    310 + ((x - c.cx) * 620) / c.width,
    200 + (((z - c.cz) * c.sin - y * Math.sqrt(1 - c.sin * c.sin)) * 620) / c.width,
  ];
}
