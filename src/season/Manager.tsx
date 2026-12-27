'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Flag,
  Menu,
  Play,
  RotateCcw,
  Shirt,
  Trophy,
  UsersRound,
  X,
} from 'lucide-react';
import {
  advance,
  colors,
  effects,
  fresh,
  kickoff,
  leagues,
  names,
  opponent,
  overall,
  price,
  sell,
  sign,
  slots,
  strength,
  swap,
  table,
  train,
  traits,
  type Game,
  type Match,
  type Player,
} from './league';
import { minute, plans, preview } from './match';
import { Pitch, type Controller } from './Pitch';
import c from './manager.module.css';

const key = 'pf_manager_1';
const tabs = ['경기', '선수단', '이적시장', '리그'];
const icons = [Flag, UsersRound, ArrowLeftRight, Trophy];
type Change = (fn: (draft: Game) => void) => void;
const teamName = (id: number) => names[id].split(' ')[0];
function Badge({ id, size = 42 }: { id: number; size?: number }) {
  const base = colors[id];
  return (
    <svg width={size} height={size} viewBox="0 0 48 52" aria-hidden="true">
      <path d="M3 7Q24 -2 45 7V25Q44 40 24 50Q4 40 3 25Z" fill={base} />
      <path
        d="M6 9Q24 1 42 9V25Q41 38 24 46Q7 38 6 25Z"
        fill="none"
        stroke="#fff"
        strokeOpacity=".8"
        strokeWidth="1.2"
      />
      {id % 4 === 0 ? (
        <path
          d="M10 25Q16 19 23 25T38 24M11 31Q17 25 23 31T37 30M16 36Q22 32 30 36"
          stroke="white"
          strokeWidth="3.5"
          fill="none"
        />
      ) : id % 4 === 1 ? (
        <path d="M24 13L28 22H37L30 28L32 37L24 32L16 37L18 28L11 22H20Z" fill="white" />
      ) : id % 4 === 2 ? (
        <path d="M15 15V30M24 15V38M33 15V30" stroke="white" strokeWidth="5" />
      ) : (
        <path d="M10 30L24 15L38 30L24 23ZM12 33L24 26L36 33L24 38Z" fill="white" />
      )}
      <path d="M20 11H28" stroke="white" strokeWidth="2" />
    </svg>
  );
}
function Team({ id }: { id: number }) {
  return (
    <span className={c.club}>
      <Badge id={id} />
      {teamName(id)}
    </span>
  );
}
function Score({ m, final = false }: { m: Match; final?: boolean }) {
  const clock = m.field?.clock;
  const time =
    clock === undefined
      ? minute(m.minutes[m.index]) + '분'
      : Math.floor(clock) + ':' + String(Math.floor((clock % 1) * 60)).padStart(2, '0');
  return (
    <div className={c.score}>
      <Team id={0} />
      <div>
        <b>
          {m.us}
          <span>:</span>
          {m.them}
        </b>
        {final ? (
          <small>경기 종료</small>
        ) : (
          <small className={c.clock}>
            {(clock ?? m.minutes[m.index]) < 45 ? '전반' : '후반'} {time}
          </small>
        )}
      </div>
      <Team id={m.opp} />
    </div>
  );
}
function Timeline({ m }: { m: Match }) {
  return (
    <div className={c.log}>
      <h3>경기 기록</h3>
      {!m.log.length && <p>킥오프</p>}
      {m.log
        .slice()
        .reverse()
        .map((event, i) => (
          <div key={i}>
            <time>{minute(event.at)}′</time>
            <span className={event.side === 'us' ? c.blue : event.side ? c.red : ''}>{event.text}</span>
          </div>
        ))}
    </div>
  );
}
function Line({ p, slot }: { p: Player; slot?: number }) {
  return (
    <>
      <span className={c.pos}>
        {slot === undefined ? ['GK', 'DF', 'MF', 'FW'][p.role] : slots[slot]}
      </span>
      <span className={c.person}>
        <b>{p.name}</b>{' '}
        <small>
          {p.age}세　{traits[p.trait]}
        </small>
      </span>
      <span className={c.rating}>
        <b>{overall(p)}</b>
        <small>종합</small>
      </span>
      <span className={c.gauge}>
        <b className={p.energy < 50 ? c.red : ''}>{Math.round(p.energy)}</b>
        <small>체력</small>
      </span>
    </>
  );
}
function Stats({ p }: { p: Player }) {
  return (
    <div className={c.detail}>
      <div>
        속도 <b>{p.pace}</b>　연계 <b>{p.touch}</b>　{['선방', '수비', '경합', '결정력'][p.role]}{' '}
        <b>{p.power}</b>
      </div>
      <p>{effects[p.trait]}</p>
      <small>
        {p.apps}경기　{p.goals}골　{p.assists}도움　성장 {Math.floor(p.xp)}/100
      </small>
    </div>
  );
}
function Squad({ g, change, back }: { g: Game; change: Change; back: () => void }) {
  const [pick, setPick] = useState(-1);
  const players = g.clubs[0].players,
    m = g.live;
  const chosen = players[pick];
  const sub = (j: number) => {
    change((d) => swap(d, pick, j));
    setPick(-1);
    if (m) back();
  };
  return (
    <div className={c.split}>
      <div className={c.panel}>
        <div className={c.heading}>
          <h2>선수단</h2>
          <button onClick={back}>
            {m ? '경기 복귀' : '감독실'} <ChevronRight size={15} />
          </button>
        </div>
        <p>
          {m
            ? m.phase === 'box' || m.field?.action === 'shot'
              ? '마무리한 뒤 교체할 수 있어요.'
              : '선발 선수를 눌러 교체하세요. 남은 교체 ' + (3 - m.out.length) + '회'
            : g.roundUp
              ? '경기 결산 후 다음 경기를 준비할 수 있어요.'
              : '선수를 누르면 세부 능력과 교체 후보가 보여요.'}
        </p>
        {players.map((p, i) => (
          <div key={p.id}>
            {(i === 0 || i === 11) && (
              <h3 className={c.divider}>{i === 0 ? '선발 11명' : '교체 명단'}</h3>
            )}
            <button
              className={c.row}
              aria-expanded={pick === i}
              onClick={() => setPick(i === pick ? -1 : i)}
              id={'player-' + i}
            >
              <Line p={p} slot={i < 11 ? i : undefined} />
              <ChevronRight size={16} />
            </button>
            {i === pick && (
              <div className={c.options}>
                <Stats p={chosen} />
                {!m && !g.trained && !g.roundUp && (
                  <button
                    className={c.light}
                    disabled={p.energy < 20}
                    onClick={() => change((d) => train(d, i, 'drill'))}
                  >
                    집중 훈련　경험 +{p.trait === 6 ? 120 : 80}　체력 −15
                  </button>
                )}
                {!g.roundUp &&
                  (!m ||
                    (m.phase !== 'box' &&
                      m.field?.action !== 'shot' &&
                      m.out.length < 3 &&
                      pick < 11)) &&
                  players.map((a, j) =>
                    a.role === p.role &&
                    j !== i &&
                    (m ? j > 10 && !m.out.includes(a.id) : j < 11 || i < 11) ? (
                      <button key={j} id={'swap-' + j} className={c.linkRow} onClick={() => sub(j)}>
                        <ArrowLeftRight size={16} />
                        {a.name} {j < 11 ? '(' + slots[j] + ')' : ''}{' '}
                        <span>
                          종합 {overall(a)}　체력 {Math.round(a.energy)}
                        </span>
                      </button>
                    ) : null,
                  )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className={c.panel}>
        <h2>구단 훈련</h2>
        <p>매 라운드 한 가지를 선택해요. 경험치 100을 모으면 모든 능력이 1씩 올라요.</p>
        <p>
          육성 시설 {g.academy}단계　보유 자금 {g.funds}억
        </p>
        {m || g.roundUp ? (
          <p>다음 경기 준비 기간에 이용할 수 있어요.</p>
        ) : g.trained ? (
          <strong>이번 주 훈련을 마쳤어요</strong>
        ) : (
          <>
            <button id="rest" className={c.primary} onClick={() => change((d) => train(d, 0, 'rest'))}>
              팀 휴식　체력 +18
            </button>
            <button
              className={c.light}
              disabled={g.academy >= 3 || g.funds < 10}
              onClick={() => change((d) => train(d, 0, 'build'))}
            >
              {g.academy === 3 ? '최고 단계 달성' : '시설 확장　10억'}
            </button>
            <p>한 단계마다 경기 경험치 +6, 유스 기본 능력 +3</p>
          </>
        )}
        {g.note && <p>{g.note}</p>}
      </div>
    </div>
  );
}
function Market({ g, change, back }: { g: Game; change: Change; back: () => void }) {
  const [pick, setPick] = useState('');
  const team = g.clubs[0].players,
    offer = g.bid,
    bid = team.find((p) => p.id === offer?.id);
  const locked = !!g.live || !!g.roundUp;
  return (
    <div className={c.split}>
      <div className={c.panel}>
        <div className={c.heading}>
          <h2>이적시장</h2>
          <strong>{g.funds}억 보유</strong>
        </div>
        <p>
          {locked
            ? '다음 경기 준비 기간에 영입할 수 있어요.'
            : '이번 주 영입 후보입니다. 같은 포지션 선수의 이적료를 빼고 계약해요.'}
        </p>
        {g.note && <p className={c.blue}>{g.note}</p>}
        {g.offers.map((p) => (
          <div key={p.id}>
            <button
              className={c.row}
              onClick={() => setPick(pick === p.id ? '' : p.id)}
              aria-expanded={pick === p.id}
            >
              <Line p={p} />
              <b>{price(p)}억</b>
            </button>
            {pick === p.id && (
              <div className={c.options}>
                <Stats p={p} />
                {!locked && (
                  <>
                    <p>내보낼 선수를 선택하세요. 아래 금액은 실제 지출액입니다.</p>
                    {team.map((a, i) => {
                      if (a.role !== p.role) return null;
                      const cost = price(p) - Math.floor(price(a) * 0.5);
                      return (
                        <button
                          className={c.linkRow}
                          key={a.id}
                          disabled={cost > g.funds}
                          onClick={() => {
                            if (confirm(a.name + ' 선수를 보내고 ' + p.name + ' 선수를 영입할까요?'))
                              change((d) => sign(d, p.id, i));
                          }}
                        >
                          {a.name}　{overall(a)}{' '}
                          <span>{cost < 0 ? -cost + '억 수입' : cost + '억 지출'}　영입</span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {!g.offers.length && <p>다음 라운드에 새 후보가 도착해요.</p>}
        <button className={c.light} onClick={back}>
          경기로 돌아가기
        </button>
      </div>
      <div className={c.panel}>
        <h2>영입 제안</h2>
        {bid && offer ? (
          <>
            <p>
              {names[offer.club]}에서 {bid.name} 선수에게 관심을 보입니다.
            </p>
            <Stats p={bid} />
            <p>수락하면 해당 자리에 18세 유스 선수가 합류해요.</p>
            <button
              className={c.primary}
              disabled={locked}
              onClick={() => {
                if (confirm(bid.name + ' 선수를 이적시킬까요?')) change((d) => sell(d));
              }}
            >
              {offer.price}억에 이적시키기
            </button>
          </>
        ) : (
          <p>현재 들어온 제안이 없어요.</p>
        )}
      </div>
    </div>
  );
}
function Standings({ g }: { g: Game }) {
  const [division, setDivision] = useState(g.clubs[0].tier);
  return (
    <div className={c.panel}>
      <div className={c.heading}>
        <h2>리그 순위</h2>
        <select aria-label="리그 선택" value={division} onChange={(e) => setDivision(+e.target.value)}>
          {leagues.map((l, i) => (
            <option key={i} value={i}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className={c.line}>
        <span>순위</span>
        <span>구단</span>
        <span>승</span>
        <span>무</span>
        <span>패</span>
        <span>득실</span>
        <span>승점</span>
      </div>
      {table(g, division).map((r, i) => (
        <div key={r.id} className={c.line} data-us={r.id === 0}>
          <b className={i < 2 && division < 2 ? c.blue : i >= 6 && division > 0 ? c.red : ''}>{i + 1}</b>
          <span>
            <Badge id={r.id} size={22} />
            {teamName(r.id)}
          </span>
          <span>{r.w}</span>
          <span>{r.d}</span>
          <span>{r.l}</span>
          <span>{r.gf - r.ga}</span>
          <b>{r.pts}</b>
        </div>
      ))}
      <p>
        {division < 2 ? '1~2위 승격' : '1위 최종 우승'}　{division > 0 ? '7~8위 강등' : ''}
      </p>
      <small>승점, 골득실, 다득점 순으로 순위를 정해요.</small>
    </div>
  );
}
function Fixtures({ g }: { g: Game }) {
  return (
    <div className={c.panel}>
      <h2>인천 일정</h2>
      {g.fixtures.map((_, i) => {
        const id = opponent(g, i),
          r = g.results.find((a) => a.round === i && (a.a === 0 || a.b === 0));
        return (
          <div className={c.schedule} key={i}>
            <small>{i + 1}R</small>
            <Badge id={id} size={24} />
            {names[id]}
            <b>
              {r
                ? r.a === 0
                  ? r.x + ' : ' + r.y
                  : r.y + ' : ' + r.x
                : i === g.round
                  ? g.live
                    ? '경기 중'
                    : '다음 경기'
                  : '예정'}
            </b>
          </div>
        );
      })}
      {g.history.length > 0 && (
        <>
          <h3 className={c.divider}>감독 기록</h3>
          {g.history.map((h) => (
            <p key={h.year}>
              {h.year}시즌　{leagues[h.tier]} {h.rank}위　승점 {h.pts}
              <br />
              {h.w}승 {h.d}무 {h.l}패　최다 득점 {h.star} {h.goals}골
            </p>
          ))}
        </>
      )}
    </div>
  );
}

function Summary({ g, change }: { g: Game; change: Change }) {
  const { match: m, place, income } = g.roundUp!;
  const final = g.round === 7,
    tier = g.clubs[0].tier;
  const title = final
    ? tier < 2 && place < 3
      ? '1단계 승격 확정'
      : place === 1
        ? '프리미어 리그 우승'
        : tier > 0 && place > 6
          ? '강등 확정'
          : '시즌 종료'
    : m.us > m.them
      ? m.log[0]?.side === 'them'
        ? '역전승'
        : '승리'
      : m.us === m.them
        ? '무승부'
        : '패배';
  return (
    <div className={c.split}>
      <div className={c.panel}>
        <div className={c.heading}>
          <h2>{title}</h2>
          <small>
            {leagues[tier]} {g.round}R
          </small>
        </div>
        <Score m={m} final />
        <div className={c.money}>
          <b>리그 {place}위</b>
          <span>승점 {table(g)[place - 1].pts}</span>
          <span>경기 수입 +{income}억</span>
        </div>
        <button id="next-week" className={c.primary} onClick={() => change(advance)}>
          {final ? '다음 시즌 시작' : names[opponent(g)] + '전 준비하기'} <ChevronRight size={19} />
        </button>
        <Timeline m={m} />
      </div>
      <Standings g={g} />
    </div>
  );
}
function Desk({ g, change, tab }: { g: Game; change: Change; tab: (i: number) => void }) {
  const o = preview(g),
    id = opponent(g),
    team = g.clubs[0];
  const p = team.players.slice(0, 11).sort((a, b) => a.energy - b.energy)[0];
  const points = table(g);
  return (
    <div className={c.split}>
      <div className={c.panel}>
        <div className={c.heading}>
          <h2>다음 경기</h2>
          <small>
            {leagues[team.tier]}　{g.round + 1} / 7R
          </small>
        </div>
        <div className={c.score}>
          <Team id={0} />
          <small>VS</small>
          <Team id={id} />
        </div>
        <div className={c.money}>
          <b>종합 {strength(team)}</b>
          <span>선발 비교</span>
          <b>종합 {o.strength}</b>
        </div>
        <p>
          <b>상대 전술　{o.system}</b>
          <br />
          {o.scout}
        </p>
        <button id="kickoff" className={c.primary} onClick={() => change((d) => kickoff(d))}>
          <Play size={17} fill="currentColor" />
          경기 시작
        </button>
        <h3 className={c.divider}>이번 주 결정</h3>
        <button className={c.linkRow} onClick={() => tab(1)}>
          <UsersRound size={19} />
          {p.energy < 66
            ? p.name + '의 체력이 ' + Math.round(p.energy) + '까지 떨어졌어요'
            : '선발과 훈련 점검'}
          <ChevronRight size={18} />
        </button>
        {g.bid && (
          <button className={c.linkRow} onClick={() => tab(2)}>
            <ArrowLeftRight size={19} />
            {team.players.find((a) => a.id === g.bid?.id)?.name} 영입 제안 {g.bid.price}억
            <ChevronRight size={18} />
          </button>
        )}
        <button className={c.linkRow} onClick={() => tab(2)}>
          <Shirt size={19} />
          영입 후보 {g.offers.length}명　보유 {g.funds}억<ChevronRight size={18} />
        </button>
        {g.note && <p className={c.blue}>{g.note}</p>}
        <p>
          현재 {points.findIndex((p) => !p.id) + 1}위　{team.tier === 2 ? '정상' : '승격권'}까지 승점{' '}
          {Math.max(0, points[team.tier === 2 ? 0 : 1].pts - points.find((p) => !p.id)!.pts)}점 차
        </p>
      </div>
      <Standings g={g} />
    </div>
  );
}
function Mode({ g, change }: { g: Game; change: Change }) {
  return (
    <div className={c.mode} aria-label="경기 운영">
      {(['protect', 'balanced', 'attack'] as const).map((k) => (
        <button
          key={k}
          aria-pressed={g.plan === k}
          onClick={() =>
            change((d) => {
              d.plan = k;
            })
          }
        >
          {plans[k]}
        </button>
      ))}
    </div>
  );
}
const DEFAULT = fresh(173);
export default function Manager() {
  const [g, setGame] = useState<Game>(DEFAULT);
  const [tab, setTab] = useState(0);
  const controller = useRef<Controller>(null);
  const [settings, show] = useState(false);
  const [ready, setReady] = useState(false);
  const [warning, warn] = useState('');
  const [speed, boost] = useState(false);
  const [flat, setFlat] = useState(false);
  const [confirming, reset] = useState(false);

  const blocked = useRef(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const game = JSON.parse(raw);
          if (game.v !== 1 || game.clubs?.length !== 24 || !game.fixtures) throw Error();
          setGame(game);
        } else setGame(fresh(crypto.getRandomValues(new Uint32Array(1))[0]));
        boost(localStorage.getItem('pf_fast') === 'yes');
        setFlat(localStorage.getItem('pf_flat') === 'yes');
      } catch {
        blocked.current = true;
        warn('감독 기록을 불러오지 못해 자동 저장이 중지됐어요.');
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  function stop(bench = false) {
    const game = controller.current?.freeze(bench);
    if (game) save(game);
  }
  function navigate(i: number) {
    if (tab === 0 && i !== 0) stop(i === 1);
    setTab(i);
    window.scrollTo(0, 0);
  }
  function save(next: Game) {
    setGame(next);
    persist(next);
  }
  function persist(next: Game) {
    if (!blocked.current)
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        warn('브라우저 저장 공간 부족으로 진행 상황을 저장하지 못했어요.');
      }
  }
  const change: Change = (fn) => {
    if (!ready) return;
    const draft = structuredClone(g);
    fn(draft);
    save(draft);
    if (!!draft.live !== !!g.live || !!draft.roundUp !== !!g.roundUp) window.scrollTo(0, 0);
  };
  const m = g.live;
  const main = () => navigate(0);
  const nav = (
    <nav className={c.nav}>
      {tabs.map((label, i) => {
        const Icon = icons[i];
        return (
          <button id={'tab-' + i} key={label} aria-pressed={tab === i} onClick={() => navigate(i)}>
            <Icon size={20} />
            {label}
          </button>
        );
      })}
    </nav>
  );
  function option(k: 'fast' | 'flat', on: boolean) {
    if (k === 'fast') {
      boost(on);
      if (g.live?.field)
        change((d) => {
          d.live!.field!.rate = on ? 2 : 1;
        });
    } else setFlat(on);
    try {
      localStorage.setItem('pf_' + k, on ? 'yes' : 'no');
    } catch {}
  }
  return (
    <div className={c.page}>
      <header className={c.header}>
        <div className={c.bar}>
          <button className={c.logo} onClick={main}>
            <i>
              <Flag size={18} strokeWidth={2.8} />
            </i>
            Pitch &amp; Fate
          </button>
          {nav}
          <div className={c.right}>
            <span>{g.year}시즌</span>
            <button
              aria-label="설정"
              id="settings"
              onClick={() => {
                stop();
                show(true);
              }}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main className={c.main}>
        {warning && <p className={c.red}>{warning}</p>}
        {tab === 1 ? (
          <Squad g={g} change={change} back={main} />
        ) : tab === 2 ? (
          <Market g={g} change={change} back={main} />
        ) : tab === 3 ? (
          <div className={c.split}>
            <Standings g={g} />
            <Fixtures g={g} />
          </div>
        ) : m ? (
          <Pitch
            game={g}
            controllerRef={controller}
            ready={ready && !settings}
            fast={speed}
            flat={flat}
            persist={persist}
            finish={(next) => {
              save(next);
              window.scrollTo(0, 0);
            }}
            bench={() => navigate(1)}
            score={(live) => <Score m={live} />}
            log={(live) => <Timeline m={live} />}
          />
        ) : g.roundUp ? (
          <Summary g={g} change={change} />
        ) : (
          <Desk g={g} change={change} tab={navigate} />
        )}
      </main>
      {settings && (
        <div
          className={c.shade}
          onClick={() => {
            show(false);
            reset(false);
          }}
        >
          <div
            role="dialog"
            aria-label="감독 설정"
            className={c.menu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={c.heading}>
              <h2>감독 설정</h2>
              <button
                aria-label="닫기"
                onClick={() => {
                  show(false);
                  reset(false);
                }}
              >
                <X />
              </button>
            </div>
            <Mode g={g} change={change} />
            <p>
              {g.plan === 'attack'
                ? '공격 숫자와 침투력이 늘어요. 역습에 취약하고 체력이 빨리 줄어요.'
                : g.plan === 'protect'
                  ? '수비에 힘을 싣고 체력을 아껴요. 공격 기회가 줄 수 있어요.'
                  : '공격과 수비에 고르게 힘을 써요.'}
            </p>
            <button className={c.linkRow} onClick={() => option('flat', !flat)}>
              경기 화면 <b>{flat ? '2D' : '3D'}</b>
            </button>
            <button className={c.linkRow} onClick={() => option('fast', !speed)}>
              기본 경기 속도 <b>{speed ? '2배속' : '1배속'}</b>
            </button>
            <a className={c.linkRow} href="/classic">
              이전 선수 커리어 <ArrowUpRight size={17} />
            </a>
            {!confirming ? (
              <button id="new-manager" className={c.linkRow} onClick={() => reset(true)}>
                새 감독으로 시작 <RotateCcw size={17} />
              </button>
            ) : (
              <>
                <p>새로 시작하면 현재 감독 기록이 사라져요. 이전 선수 커리어는 유지돼요.</p>
                {[0, 1].map((i) => (
                  <button
                    className={c.light}
                    key={i}
                    onClick={() => {
                      blocked.current = false;
                      warn('');
                      save(fresh(crypto.getRandomValues(new Uint32Array(1))[0], i));
                      show(false);
                      reset(false);
                      main();
                    }}
                  >
                    {i ? '어려움' : '보통'}으로 초기화
                  </button>
                ))}
              </>
            )}
            <button
              className={c.primary}
              onClick={() => {
                show(false);
                reset(false);
                main();
              }}
            >
              경기로 돌아가기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
