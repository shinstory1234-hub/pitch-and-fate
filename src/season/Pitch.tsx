'use client';
import { useEffect, useEffectEvent, useRef, useState, type RefObject, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  ChevronsRight,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Focus,
  ArrowUpRight,
  Footprints,
  Crosshair,
  Shield,
  UsersRound,
  MoveDown,
} from 'lucide-react';
import { colors, leagues, names, slots, type Game, type Match, type Plan } from './league';
import { MatchEngine, initial, DT, plans, sideOf, describe, type Order } from './match';
import { camera, frame, project, type Camera, type Shot } from './motion';
import type { broadcast } from '@/components/football3d';
import c from './manager.module.css';

const numbers = [1, 3, 4, 5, 2, 6, 8, 10, 11, 9, 7];
function kit(opp: number) {
  const color = colors[opp];
  return [
    '#0094be',
    '#114dab',
    '#3145ae',
    '#235a8b',
    '#4639d1',
    '#6638ce',
    '#00958d',
    '#06997c',
  ].includes(color)
    ? '#ec4148'
    : color;
}
export type Controller = { freeze: (bench?: boolean) => Game | undefined };
type Props = {
  game: Game;
  controllerRef: RefObject<Controller | null>;
  ready: boolean;
  fast: boolean;
  flat: boolean;
  persist: (g: Game) => void;
  finish: (g: Game) => void;
  bench: () => void;
  score: (m: Match) => ReactNode;
  log: (m: Match) => ReactNode;
};
type Actions = {
  play: () => void;
  replay: () => void;
  speed: () => void;
  zoom: () => void;
  coach: () => void;
  order: (cmd: Order, i?: number, z?: number) => void;
  plan: (p: Plan) => void;
  lane: (n: number) => void;
  select: (i: number) => void;
};
function summary(g: Game) {
  const m = g.live!,
    f = m.field ?? initial(g);
  return {
    m: { ...m, minutes: [...m.minutes], log: [...m.log] },
    plan: g.plan,
    own: sideOf(f),
    owner: f.owner,
    actor: f.owner < 0 ? f.last : f.owner,
    text: f.message,
    goal: f.pause > 0,
    ticks: f.ticks,
    press: f.press,
    flank: f.flank,
    energy: g.clubs[0].players.map((p) => Math.round(p.energy)),
    stats: [
      f.possession.map((n) =>
        f.possession[0] + f.possession[1]
          ? Math.round((n * 100) / (f.possession[0] + f.possession[1]))
          : 50,
      ),
      [m.shots, m.against],
      [...f.passes],
      [...f.saves],
    ],
  };
}
let modulePromise: Promise<typeof import('@dimforge/rapier3d-compat').default> | undefined;
function physics() {
  return (modulePromise ??= import('@dimforge/rapier3d-compat').then(async ({ default: R }) => {
    await R.init();
    return R;
  }));
}

export function Pitch({
  game,
  controllerRef,
  ready,
  fast,
  flat,
  persist,
  finish,
  bench,
  score,
  log,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    svg = useRef<SVGSVGElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const actions = useRef<Actions | null>(null);
  const [ui, view] = useState(() => ({
    ...summary(game),
    playing: false,
    loaded: false,
    rate: fast ? 2 : 1,
    wide: false,
    replay: false,
    coach: true,
    chance: false,
    canReplay: false,
  }));
  const [failed, fail] = useState(false);
  const store = useEffectEvent(persist);
  const complete = useEffectEvent(finish);
  const away = kit(game.live!.opp);
  useEffect(() => {
    const root = surface.current!,
      el = canvas.current!,
      overlay = svg.current!;
    const fallback = overlay.querySelector<SVGGElement>('[data-flat]')!;
    const pitch = overlay.querySelector<SVGGElement>('[data-ground]')!;
    const units = overlay.querySelectorAll<SVGCircleElement>('[data-dot]');
    const ring = overlay.querySelector<SVGCircleElement>('[data-ring]')!;
    const ball = overlay.querySelector<SVGCircleElement>('[data-ball]')!;
    const line = overlay.querySelector<SVGPathElement>('[data-line]')!;
    const pads = root.querySelectorAll<HTMLButtonElement>('[data-player]');
    const tag = root.querySelector<HTMLElement>('[data-name]')!;
    const draft = structuredClone(game);
    const match = draft.live!;
    const field = (match.field ??= initial(draft));
    let engine: MatchEngine | undefined, scene: ReturnType<typeof broadcast> | undefined;
    let canceled = false,
      id = 0,
      playing = false,
      rate = field.rate ?? (fast ? 2 : 1),
      wide = false,
      coach = field.coach ?? true,
      chance = !!field.awaiting;
    let last = 0,
      acc = 0,
      lastView = 0,
      lastSave = 0,
      lastChance = chance ? field.ticks : -200;
    let cam: Camera | undefined;
    const history: Shot[] = [];
    let replay = -1,
      autoReplay = false,
      goalShown = false;
    const publish = () => {
      if (!canceled && draft.live)
        view({
          ...summary(draft),
          playing,
          rate,
          wide,
          coach,
          loaded: !!engine,
          replay: replay >= 0,
          chance,
          canReplay: history.length > 12,
        });
    };
    function draw(shot: Shot) {
      cam = camera(shot, wide, replay >= 0 || (chance && !wide), cam);
      const { cx, cz, width, sin } = cam;
      const k = 620 / width;
      const xy = (p: { x: number; z: number }, y = 0) => project(cam!, p.x, p.z, y);
      const place = (node: SVGElement, p: { x: number; z: number }, y = 0) => {
        const [x, z] = xy(p, y);
        node.setAttribute('transform', 'translate(' + x + ' ' + z + ')');
      };
      if (scene) scene.draw(shot, cam);
      else {
        pitch.setAttribute(
          'transform',
          'translate(' +
            (310 - cx * k) +
            ' ' +
            (200 - cz * k * sin) +
            ') scale(' +
            k +
            ' ' +
            k * sin +
            ')',
        );
        units.forEach((n, i) => place(n, shot.bodies[i]));
        ring.style.display = shot.owner < 0 ? 'none' : '';
        if (shot.owner >= 0) place(ring, shot.bodies[shot.owner]);
      }
      place(ball, shot.ball, shot.ball.y + 0.27);
      const intro = field.clock === 72 && field.ticks === 0 && field.owner === 7;
      const point = shot.owner >= 0 ? shot.owner : shot.last;
      const [ax, ay] = xy(shot.bodies[point], 2.65);
      tag.style.left = Math.min(92, Math.max(8, ax / 6.2)) + '%';
      tag.style.top = Math.max(2, ay / 4 - 6) + '%';
      tag.style.display = replay >= 0 || shot.owner < 0 || intro ? 'none' : '';
      tag.textContent = describe(draft, point);
      tag.dataset.home = String(point < 11);
      line.style.display = intro ? '' : 'none';
      if (intro)
        line.setAttribute('d', 'M' + xy(shot.ball).join(' ') + ' L' + xy({ x: 14, z: -9 }).join(' '));
      pads.forEach((button, i) => {
        const [x, y] = xy(shot.bodies[i], 0.85);
        button.style.left = x / 6.2 + '%';
        button.style.top = y / 4 + '%';
        button.style.display =
          i === shot.owner || replay >= 0 || shot.goal || x < 7 || x > 613 || y < 8 || y > 394
            ? 'none'
            : '';
        const badge = button.firstElementChild as HTMLElement;
        const mark = intro && i === 8;
        badge.style.visibility =
          mark || (!playing && i > 0 && (sideOf(field) ? i >= 7 : i <= 5)) ? 'visible' : 'hidden';
        badge.textContent = mark ? draft.clubs[0].players[i].name : String(numbers[i]);
        button.dataset.hero = String(mark);
      });
    }
    function lost() {
      scene?.dispose();
      scene = undefined;
      el.hidden = true;
      fallback.style.display = '';
    }
    function paint() {
      if (draft.live) draw(replay >= 0 ? history[Math.floor(replay)] : frame(field));
    }
    el.hidden = true;
    fallback.style.display = '';
    if (ready && !flat)
      import('@/components/football3d')
        .then(({ broadcast }) => {
          if (canceled) return;
          el.hidden = false;
          scene = broadcast(el, colors[0], away);
          fallback.style.display = 'none';
          paint();
        })
        .catch(() => {
          if (!canceled) {
            lost();
            paint();
          }
        });
    el.addEventListener('webglcontextlost', lost);
    function freeze(bench = false) {
      playing = false;
      replay = -1;
      acc = 0;
      if (!draft.live || !engine) return;
      if (bench) engine.settleShot();
      paint();
      publish();
      return structuredClone(draft);
    }
    function hide() {
      if (document.hidden && engine && draft.live) {
        freeze();
        store(draft);
      }
    }
    function issue(cmd: Order, i = -1, z?: number) {
      if (!engine || replay >= 0 || !engine.command(cmd, i, z)) return;
      field.awaiting = chance = false;
      playing = true;
      publish();
      paint();
      store(draft);
    }
    function stopReplay() {
      replay = -1;
      autoReplay = false;
      paint();
      publish();
    }
    const handle: Controller = { freeze };
    controllerRef.current = handle;
    actions.current = {
      play() {
        if (replay >= 0) {
          stopReplay();
          return;
        }
        playing = !playing;
        field.awaiting = chance = false;
        acc = 0;
        publish();
        store(draft);
        paint();
      },
      speed() {
        field.rate = rate = rate === 1 ? 2 : rate === 2 ? 4 : 1;
        store(draft);
        publish();
      },
      zoom() {
        wide = !wide;
        paint();
        publish();
      },
      coach() {
        field.coach = coach = !coach;
        store(draft);
        publish();
      },
      replay() {
        if (replay >= 0) stopReplay();
        else if (history.length) {
          replay = 0;
          publish();
          paint();
        }
      },
      plan(p) {
        draft.plan = p;
        store(draft);
        publish();
      },
      lane(n) {
        field.flank = n;
        store(draft);
        publish();
      },
      order: issue,
      select(i) {
        if (!sideOf(field)) {
          if (i > 0) issue('tackle', i);
          return;
        }
        if (field.owner >= 0)
          issue(i >= 8 && field.units[i].x > field.units[field.owner].x ? 'through' : 'pass', i);
      },
    };
    function loop(now: number) {
      if (canceled) return;
      const elapsed = last ? Math.min(0.18, (now - last) / 1000) : 0;
      last = now;
      if (engine && replay >= 0) {
        replay += elapsed * (autoReplay ? 21 : 24);
        if (replay >= history.length) stopReplay();
        else paint();
      } else if (engine && playing) {
        acc += elapsed * rate;
        while (acc >= DT && playing && replay < 0) {
          acc -= DT;
          engine.step();
          if (engine.ended) {
            playing = false;
            complete(draft);
            return;
          }
          history.push(frame(field));
          if (history.length > 145) history.shift();
          if (field.pause > 0) {
            if (!goalShown && field.pause < 0.9 && rate === 1 && history.length > 16) {
              goalShown = true;
              autoReplay = true;
              replay = Math.max(0, history.length - 108);
              publish();
            }
          } else goalShown = false;
          const who = field.owner;
          if (
            coach &&
            who > 0 &&
            who < 11 &&
            field.ticks - lastChance > 115 &&
            field.run <= 0 &&
            field.units[who].x > 14 &&
            Math.abs(field.units[who].z) < 8
          ) {
            playing = false;
            field.awaiting = chance = true;
            lastChance = field.ticks;
            acc = 0;
            store(draft);
            publish();
          }
        }
        paint();
        if (now - lastView >= 145) {
          lastView = now;
          publish();
        }
        if (now - lastSave >= 1050) {
          lastSave = now;
          store(draft);
        }
      }
      id = requestAnimationFrame(loop);
    }
    paint();
    if (ready)
      physics()
        .then((R) => {
          if (canceled) return;
          engine = new MatchEngine(draft, R);
          publish();
          paint();
          id = requestAnimationFrame(loop);
        })
        .catch(() => {
          if (!canceled) fail(true);
        });
    document.addEventListener('visibilitychange', hide);
    const flush = () => {
      if (engine && draft.live) store(draft);
    };
    window.addEventListener('pagehide', flush);
    const resize = () => paint();
    window.addEventListener('resize', resize);
    return () => {
      canceled = true;
      cancelAnimationFrame(id);
      actions.current = null;
      controllerRef.current = null;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
      el.removeEventListener('webglcontextlost', lost);
      engine?.dispose();
      scene?.dispose();
    };
  }, [game, controllerRef, ready, flat, fast, away]);
  const { m, own, owner, playing, replay, rate, loaded, goal, chance } = ui;
  const actor = describe(game, ui.actor);
  const first = ui.ticks === 0 && game.year === 1 && !game.round && owner === 7;
  const locked = !loaded || replay || goal;
  const buttons: [Order, string, typeof Play][] = own
    ? [
        ['through', '침투 패스', ArrowUpRight],
        ['carry', '돌파', Footprints],
        ['shoot', '슈팅', Crosshair],
      ]
    : [
        ['press', '협력 압박', UsersRound],
        ['tackle', '태클', Shield],
        ['hold', '내려서기', MoveDown],
      ];
  return (
    <div className={c.split}>
      <section className={c.broadcast}>
        <div className={c.series}>
          <span>
            {leagues[game.clubs[0].tier]}　{game.round + 1} / 7R
          </span>
          <button id="speed" onClick={() => actions.current?.speed()}>
            <ChevronsRight size={17} />
            {rate}배속
          </button>
        </div>
        {score(m)}
        <div className={c.pitch} ref={surface}>
          <canvas ref={canvas} aria-hidden="true" />
          <svg ref={svg} viewBox="0 0 620 400" role="img" aria-label="인천은 파란색, 공격 방향은 오른쪽">
            <defs>
              <marker id="arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                <path d="M0 0L5 2.5L0 5Z" fill="#ffe982" />
              </marker>
            </defs>
            <g data-flat="">
              <rect width="620" height="400" fill="#23543d" />
              <g data-ground="">
                <rect x="-30" y="-20" width="60" height="40" fill="#348b58" />
                {Array.from({ length: 6 }, (_, i) => (
                  <rect key={i} x={-24 + 8 * i} y="-15.5" width="4" height="31" fill="#3d985e" />
                ))}
                <g stroke="#ebf9e6" fill="none" strokeWidth=".14">
                  <rect x="-24" y="-15.5" width="48" height="31" />
                  <path d="M0 -15.5V15.5" />
                  <circle r="4.2" />
                  {[-1, 1].map((i) => (
                    <path
                      key={i}
                      transform={'scale(' + i + ' 1)'}
                      d="M24 -9H16V9H24M24 -4H21V4H24M24 -2.5H25.5V2.5H24"
                    />
                  ))}
                </g>
              </g>
              <circle data-ring="" r="16" strokeWidth="3.5" stroke="#ffdc4e" fill="none" />
              {Array.from({ length: 22 }, (_, i) => (
                <circle
                  data-dot=""
                  key={i}
                  r="11"
                  stroke="white"
                  strokeWidth="2"
                  fill={i % 11 === 0 ? '#ef9719' : i < 11 ? colors[0] : away}
                />
              ))}
            </g>
            <path
              data-line=""
              stroke="#ffe982"
              strokeWidth="4"
              strokeDasharray="9 6"
              markerEnd="url(#arrow)"
            />
            <circle data-ball="" r="6.5" fill="white" strokeWidth="2" stroke="#15253c" />
          </svg>
          {numbers.map((n, i) => (
            <button
              key={n}
              id={'player-live-' + i}
              data-player=""
              className={c.spot}
              disabled={locked}
              aria-label={game.clubs[0].players[i].name + ' 지시'}
              onClick={() => actions.current?.select(i)}
            >
              <span />
            </button>
          ))}
          <span data-name="" className={c.tag} />
          {replay ? (
            <button className={c.skip} id="skip" onClick={() => actions.current?.replay()}>
              다시 보기 종료
            </button>
          ) : goal ? (
            <div className={c.goal}>
              <strong>{m.log.at(-1)?.side === 'us' ? '골!' : '실점'}</strong>
              {ui.text}
            </div>
          ) : null}
        </div>
        <div className={c.call}>
          <span className={c.kit} style={{ background: colors[0] }} />
          {replay ? '다시 보는 장면' : ui.text}
          <i style={{ background: away }} />
        </div>
        <div className={c.transport}>
          <button id="zoom" onClick={() => actions.current?.zoom()}>
            {ui.wide ? <Focus size={17} /> : <Scan size={17} />}
            {ui.wide ? '중계' : '전체'}
          </button>
          <button id="play" disabled={!loaded} onClick={() => actions.current?.play()}>
            {playing && !replay ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {!loaded
              ? '준비 중'
              : replay
                ? '경기로 복귀'
                : playing
                  ? '일시정지'
                  : ui.ticks
                    ? '계속하기'
                    : '경기 시작'}
          </button>
          <button id="replay" disabled={!ui.canReplay} onClick={() => actions.current?.replay()}>
            <RotateCcw size={16} />
            {replay ? '종료' : '리플레이'}
          </button>
        </div>
        {failed && (
          <button className={c.light} onClick={() => location.reload()}>
            경기를 불러오지 못했어요. 다시 시도
          </button>
        )}
      </section>
      <section className={c.coach}>
        <div className={c.prompt}>
          <h1>
            {first
              ? '후반 72분, 한 골이 필요합니다'
              : replay
                ? '리플레이'
                : goal
                  ? ui.text
                  : chance
                    ? actor + '의 득점 기회'
                    : own
                      ? '인천 공격'
                      : names[m.opp] + ' 공격'}
          </h1>
          <p>
            {first
              ? game.clubs[0].players[8].name + '을 눌러 패스하세요. 경기 시작을 누르면 선수가 판단해요.'
              : replay
                ? '실제 경기 시간은 멈춰 있어요.'
                : chance
                  ? '슛 방향을 고르거나 경기장 위 동료에게 패스하세요.'
                  : own
                    ? '파란 선수를 누르면 그 선수에게 패스합니다.'
                    : ui.press > 0
                      ? '압박 중입니다. 수비수의 체력이 더 빨리 줄어요.'
                      : ui.press < 0
                        ? '라인을 내리고 골문 앞을 지킵니다.'
                        : '파란 선수를 누르면 공을 가진 상대에게 붙습니다.'}
          </p>
        </div>
        <div className={c.commands}>
          {buttons.map(([cmd, title, Icon]) => (
            <button
              key={cmd}
              id={cmd}
              disabled={locked || (own && (owner < 0 || (owner === 0 && cmd !== 'through')))}
              onClick={() => actions.current?.order(cmd)}
            >
              <Icon size={22} />
              {title}
            </button>
          ))}
        </div>
        {chance && (
          <div className={c.aimRow}>
            {['왼쪽 구석', '정면', '오른쪽 구석'].map((title, i) => (
              <button
                key={title}
                id={'aim-' + i}
                onClick={() => actions.current?.order('shoot', -1, (i - 1) * 1.86)}
              >
                {title}
              </button>
            ))}
          </div>
        )}
        <div className={c.heading}>
          <h3>팀 전술</h3>
          <button onClick={bench} id="bench">
            <ArrowLeftRight size={16} />
            교체 {3 - m.out.length}회
          </button>
        </div>
        <div className={c.mode}>
          {(['protect', 'balanced', 'attack'] as Plan[]).map((p) => (
            <button
              disabled={locked}
              id={p}
              key={p}
              aria-pressed={ui.plan === p}
              onClick={() => actions.current?.plan(p)}
            >
              {plans[p]}
            </button>
          ))}
        </div>
        <div className={c.mode}>
          {['왼쪽 집중', '자율 전개', '오른쪽 집중'].map((title, i) => (
            <button
              disabled={locked}
              id={'lane-' + i}
              key={i}
              aria-pressed={ui.flank === i - 1}
              onClick={() => actions.current?.lane(i - 1)}
            >
              {title}
            </button>
          ))}
        </div>
        <button
          id="coach"
          role="switch"
          aria-checked={ui.coach}
          className={c.switcher}
          onClick={() => actions.current?.coach()}
        >
          득점 기회에 자동 정지
          <i />
        </button>
      </section>
      <section className={c.rec}>
        <h3>경기 통계</h3>
        {ui.stats.map(([a, b], i) => (
          <div key={i} className={c.stat}>
            <b>
              {a}
              {i ? '' : '%'}
            </b>
            <span>{['점유율', '슈팅', '패스 성공', '선방'][i]}</span>
            <b>
              {b}
              {i ? '' : '%'}
            </b>
            <i
              style={{
                background:
                  'linear-gradient(to right,' +
                  colors[0] +
                  ' ' +
                  (100 * a) / (a + b || 1) +
                  '%,' +
                  (a + b ? away : '#ecf0f4') +
                  ' 0)',
              }}
            />
          </div>
        ))}
        <div className={c.vitals}>
          {[5, 8, 9, 10].map((i) => (
            <button key={i} onClick={bench}>
              <span>
                {slots[i]}　{game.clubs[0].players[i].name}
              </span>
              <progress max={100} value={ui.energy[i]} />
              {ui.energy[i]}
            </button>
          ))}
        </div>
      </section>
      <section className={c.rec}>{log(m)}</section>
    </div>
  );
}
