'use client';
import { useEffect, useState } from 'react';
import {
  Flag,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Check,
  Trophy,
  ArrowRight,
  Play,
  Shuffle,
  BookOpen,
  Lock,
  History,
  Users,
  Globe2,
  UserRound,
} from 'lucide-react';
import { getStatLabels, POSITION_LABELS, getPositionGroup } from '../engine/worldData';
import { clubs, countries, leagues, roles, profiles, tactics, person, rng, debutStats } from './world';
import {
  create,
  simulate,
  training,
  outline,
  forecast,
  money,
  chapters,
  ageNow,
  talent,
  nextPlan,
  POSITIONS,
  type Life,
  type Plan,
  type Setup,
} from './career';
import { Film } from './Film';
import c from './life.module.css';

const key = 'pf_lives_1';
type Library = { active: number | null; games: Life[] };
const empty: Library = { active: null, games: [] };
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const initial: Setup = { name: '', seed: 0, nation: 0, pos: 'ST', style: 0, dream: 47 };
const sign = (n: number) => (n > 0 ? '+' + n : n.toString());
const portrait = (pos: Setup['pos']) =>
  ({ FW: 'st', MF: 'cm', DF: 'cb', GK: 'gk' })[getPositionGroup(pos)];
const tag = (g: Life) => clubs[g.history.at(-1)?.club ?? g.club].name;
const metrics = (g: Life) =>
  g.history.reduce(
    (o, h) => ({
      goals: o.goals + h.goals,
      apps: o.apps + h.apps,
      assists: o.assists + h.assists,
      clean: o.clean + h.clean,
    }),
    { goals: 0, apps: 0, assists: 0, clean: 0 },
  );
function Intro({ begin, ready }: { begin: (s: Setup) => void; ready: boolean }) {
  const [s, edit] = useState(initial);
  const name = s.seed ? person(rng(s.seed, 'name'), countries[s.nation][2]) : '한지호';
  const stats = debutStats(s.pos, s.style),
    labels = getStatLabels(s.pos);
  const best = stats
    .map((v, i) => ({ v, i }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 2);
  return (
    <div className={c.landing}>
      <div className={c.poster} style={{ backgroundImage: 'url(/debut-' + portrait(s.pos) + '.webp)' }}>
        <div>
          <small>16세　/　유소년팀</small>
          <h1>{s.name.trim() || name}</h1>
          <b>
            {countries[s.nation][0]}　{POSITION_LABELS[s.pos]}
          </b>
        </div>
      </div>
      <form
        className={c.entry}
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) begin({ ...s, seed: seed(), name: s.name.trim() || name });
        }}
      >
        <h2>나의 첫 시즌</h2>
        <div className={c.pair}>
          <label>
            선수 이름
            <span>
              <input
                maxLength={12}
                value={s.name}
                placeholder={name}
                onChange={(e) => edit({ ...s, name: e.target.value })}
              />
              <button
                type="button"
                aria-label="이름 다시 뽑기"
                onClick={() => edit({ ...s, name: '', seed: seed() })}
              >
                <Shuffle size={16} />
              </button>
            </span>
          </label>
          <label>
            국적
            <span>
              <select
                value={s.nation}
                onChange={(e) => edit({ ...s, nation: +e.target.value, seed: seed() })}
              >
                {countries.map(([country], i) => (
                  <option key={country} value={i}>
                    {country}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </span>
          </label>
          <label>
            포지션
            <span>
              <select
                value={s.pos}
                onChange={(e) => edit({ ...s, pos: e.target.value as Setup['pos'] })}
              >
                {POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </span>
          </label>
          <label>
            꿈의 구단
            <span>
              <select value={s.dream} onChange={(e) => edit({ ...s, dream: +e.target.value })}>
                {leagues.map((l, i) => (
                  <optgroup label={l} key={l}>
                    {clubs.map((t, j) =>
                      t.league === i ? (
                        <option key={j} value={j}>
                          {t.name}
                        </option>
                      ) : null,
                    )}
                  </optgroup>
                ))}
              </select>
              <ChevronDown />
            </span>
          </label>
        </div>
        <div className={c.switch}>
          {(s.pos === 'GK'
            ? ['반사신경', '위치선정', '공중볼']
            : ['스피드', '플레이메이커', '피지컬']
          ).map((v, i) => (
            <button
              key={v}
              type="button"
              aria-pressed={s.style === i}
              onClick={() => edit({ ...s, style: i })}
            >
              {v}
            </button>
          ))}
        </div>
        <div className={c.preview}>
          <b>종합 46</b>
          {best.map(({ v, i }) => (
            <span key={i}>
              {labels[i]} {v}
            </span>
          ))}
          <span>잠재력 ?</span>
        </div>
        <button id="debut" className={c.primary} disabled={!ready}>
          첫 시즌 뛰기 <ArrowRight size={19} />
        </button>
      </form>
    </div>
  );
}
type Season = Life['history'][number];
function Growth({ g, h }: { g: Life; h: Season }) {
  const prev = g.history[h.age - 17]?.stats ?? debutStats(h.pos, g.style);
  return (
    <div className={c.bars}>
      {getStatLabels(h.pos).map((label, i) => (
        <div key={label}>
          <span>{label}</span>
          <div>
            <i style={{ width: h.stats[i] + '%' }} />
          </div>
          <b>{h.stats[i]}</b>
          <em data-down={h.stats[i] < prev[i]}>{sign(h.stats[i] - prev[i])}</em>
        </div>
      ))}
    </div>
  );
}
function Stats({ h }: { h: Season }) {
  const defend = ['DF', 'GK'].includes(getPositionGroup(h.pos));
  const data = [
    ['출전', h.apps],
    ['선발', h.starts],
    defend ? ['무실점', h.clean] : ['득점', h.goals],
    [h.pos === 'GK' ? '도움' : defend ? '득점' : '도움', defend && h.pos !== 'GK' ? h.goals : h.assists],
    ['평점', h.score ? h.score.toFixed(2) : '–'],
  ];
  return (
    <div className={c.stats}>
      {data.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
function Review({ g, go, again }: { g: Life; go: () => void; again: () => void }) {
  const h = g.history.at(-1)!,
    delta = h.ovr - h.before,
    [film, watch] = useState(false);
  const total = metrics(g),
    main = g.ended ? '선수 생활을 마쳤습니다' : h.head;
  const place = h.ranking.indexOf(g.name) + 1;
  const target = clubs[g.dream];
  const award = h.titles.includes('발롱도르') || h.titles.includes('월드컵');
  const art = award
    ? 'gold'
    : h.injury >= 13
      ? 'bench'
      : h.age === 16
        ? 'rookie'
        : h.place === 1
          ? 'captain'
          : g.ended
            ? 'bench'
            : h.starts < 9
              ? 'bench'
              : 'weekly';
  return (
    <div className={c.grid}>
      <section className={c.sheet}>
        <div className={c.report}>
          <div>
            <small>
              {h.age}세　{h.pos}　{tag(g)}
              {h.youth ? ' U18' : ''}
            </small>
            <h1>{main}</h1>
            <div className={c.ovr}>
              종합 <b>{h.before}</b>
              <ArrowRight size={16} />
              <strong>{h.ovr}</strong>
              <em data-down={delta < 0}>{sign(delta)}</em>
            </div>
          </div>
          <i style={{ backgroundImage: 'url(/story-' + art + '.webp)' }} />
        </div>
        <Stats h={h} />
        <p className={c.lead}>
          {g.ended
            ? '통산 ' +
              total.apps +
              '경기 ' +
              (h.pos === 'GK'
                ? total.clean + '경기 무실점'
                : total.goals + '골 ' + total.assists + '도움') +
              '. 발롱도르 ' +
              g.awards +
              '회, A매치 ' +
              g.caps +
              '경기를 기록했습니다.'
            : h.reason}
        </p>
        <div className={c.flex}>
          <b>{h.youth ? '유소년팀' : leagues[clubs[h.club].league] + ' ' + h.place + '위'}</b>
          <span>
            몸값 <strong>{money(h.value)} 원</strong>
          </span>
        </div>
        {!g.ended && (
          <div className={c.goal}>
            {place > 0 ? (
              <>
                <span>발롱도르 투표</span>
                <b>
                  {place}위　{place === 1 ? '수상' : '1위 ' + h.ranking[0]}
                </b>
              </>
            ) : !g.seen.includes('dream') ? (
              <>
                <span>꿈의 구단　{target.name}</span>
                <b>경쟁자 종합 {g.world[g.dream].level}</b>
              </>
            ) : (
              <>
                <span>발롱도르 후보 도전</span>
                <b>종합 85 이상　12경기 이상</b>
              </>
            )}
          </div>
        )}
        {h.titles.length > 0 && (
          <div className={c.prize}>
            <Trophy size={18} /> {h.titles.join(' / ')}
          </div>
        )}
        {h.match && <p>{h.match}</p>}
        {h.caps > 0 && (
          <p>
            {countries[g.nation][0]} 대표 {h.caps}경기　{h.international}
          </p>
        )}
        {h.film && (
          <button className={c.clip} onClick={() => watch(true)}>
            <Play size={14} fill="currentColor" />{' '}
            {h.age === 16
              ? '첫 시즌'
              : h.news.some((n) => n.id === 'pro')
                ? '프로 데뷔 시즌'
                : h.age + '세'}{' '}
            하이라이트
          </button>
        )}
        {film && h.film && <Film kind={h.film} age={h.age} name={g.name} close={() => watch(false)} />}
        {!g.ended ? (
          <button id="continue" className={c.primary} onClick={go}>
            {g.age}세　
            {g.offers.length > 1 ? '제안 ' + g.offers.length + '건 비교하기' : '다음 시즌 준비하기'}
            <ArrowRight size={18} />
          </button>
        ) : (
          <button className={c.primary} onClick={again}>
            새 선수로 시작
          </button>
        )}
      </section>
      <section className={c.sheet}>
        <div className={c.flex}>
          <h2>올해의 성장</h2>
          <small>숨은 재능　{talent(g)}</small>
        </div>
        <Growth g={g} h={h} />
        <p>{h.note}</p>
        <h3 className={c.sub}>시즌 소식</h3>
        {h.news.map((n, i) => (
          <p className={c.news} key={i}>
            <b>{chapters[n.id]}</b>
            {n.text}
          </p>
        ))}
        {g.moves.map((m, i) => (
          <p className={c.news} key={i}>
            {m}
          </p>
        ))}
        {!h.news.length && !g.moves.length && (
          <p>
            {h.coach} 감독 아래 {h.starts}경기 선발, {h.apps - h.starts}경기 교체 출전했습니다.
          </p>
        )}
      </section>
    </div>
  );
}
function PlanSeason({
  g,
  commit,
  retire,
  back,
}: {
  g: Life;
  back: () => void;
  commit: (p: Plan) => void;
  retire: () => void;
}) {
  const [p, choose] = useState<Plan>({ ...nextPlan(), focus: training(g)[0], answer: g.scene ? -1 : 0 });
  const offer = g.offers[p.offer],
    t = g.world[offer.id],
    f = forecast(g, offer.id);
  const scene = g.scene,
    labels = getStatLabels(g.pos);
  return (
    <div className={c.grid}>
      <section className={c.sheet}>
        <div className={c.flex}>
          <h2>{g.age}세, 어디서 뛸까?</h2>
          <small>체력 {Math.round(g.fitness)}</small>
        </div>
        <p>
          {g.age === 17
            ? '마지막 유스 시즌입니다. 18세부터 프로 계약을 맺어요.'
            : '지난 시즌 종합 ' +
              g.history.at(-1)!.ovr +
              '　/　' +
              g.pos +
              '　/　보유 자산 ' +
              money(g.bank) +
              ' 원'}
        </p>
        <div className={c.offers}>
          {g.offers.map((o, i) => {
            const club = clubs[o.id],
              r = forecast(g, o.id);
            return (
              <button
                className={c.offer}
                aria-pressed={p.offer === i}
                key={o.id}
                id={'offer-' + i}
                onClick={() => choose({ ...p, offer: i })}
              >
                <span>
                  <small>
                    {o.kind}　{leagues[club.league]}
                  </small>
                  <b>
                    {club.name}
                    {g.age < 18 ? ' U18' : ''}
                  </b>
                </span>
                <span>
                  <strong>{roles[r.role]} 예상</strong>
                  <small>
                    {g.age < 18
                      ? profiles[g.world[o.id].profile] + ' 감독'
                      : money(o.salary) + ' 원 / ' + o.years + '년'}
                  </small>
                </span>
                {p.offer === i ? <Check /> : <i />}
              </button>
            );
          })}
        </div>
        <div className={c.scout}>
          <b>{outline(g, offer)}</b>
          <p>{offer.reason}</p>
          <div className={c.flex}>
            <span>경쟁자 {f.blocker}</span>
            <b>종합 {f.level}</b>
          </div>
          <div className={c.flex}>
            <span>예상 출전 비중</span>
            <b>{Math.round(f.share * 100)}%</b>
          </div>
          {t.years === 1 && g.age >= 18 && <small>경쟁자 계약이 이번 시즌에 끝나요.</small>}
          {g.age >= 18 && clubs[offer.id].europe && t.qualified && (
            <small>유럽 챔피언스리그 진출권 확보</small>
          )}
        </div>
      </section>
      <section className={c.sheet}>
        {scene && (
          <div className={c.event}>
            <small>커리어의 갈림길</small>
            <h2>{scene.title}</h2>
            <p>{scene.text}</p>
            {[scene.a, scene.b].map((s, i) => (
              <button
                key={s}
                id={'answer-' + i}
                aria-pressed={p.answer === i}
                onClick={() => choose({ ...p, answer: i })}
              >
                {s}
                {p.answer === i && <Check size={16} />}
              </button>
            ))}
          </div>
        )}
        <h2>시즌 계획</h2>
        <div className={c.switch}>
          {['균형', '집중 훈련', '휴식', '주전 도전'].map((v, i) => (
            <button
              key={v}
              id={'drill-' + i}
              aria-pressed={p.drill === i}
              onClick={() => choose({ ...p, drill: i })}
            >
              {v}
            </button>
          ))}
        </div>
        {p.drill === 1 && (
          <div className={c.focus}>
            {labels.map((n, i) => (
              <button key={n} aria-pressed={p.focus === i} onClick={() => choose({ ...p, focus: i })}>
                {n}
              </button>
            ))}
          </div>
        )}
        <p>
          {
            [
              '출전과 회복을 고르게 관리합니다.',
              '선택한 능력을 집중적으로 키우면 다른 능력의 성장이 느려집니다.',
              '출전과 훈련량을 줄여 체력을 회복하고 부상 위험을 낮춥니다.',
              '체력 소모와 부상 위험을 감수하고 선발 기회를 늘립니다.',
            ][p.drill]
          }
        </p>
        <div className={scene ? undefined : c.dock}>
          <button id="season" className={c.primary} disabled={p.answer < 0} onClick={() => commit(p)}>
            {p.answer < 0 ? '위에서 결정을 내려주세요' : clubs[offer.id].name + '에서 뛰기'}{' '}
            <ArrowRight size={18} />
          </button>
        </div>
        <button className={c.quiet} onClick={back}>
          지난 시즌 결과 보기
        </button>
        {g.age >= 31 && (
          <button className={c.quiet} onClick={retire}>
            은퇴하기
          </button>
        )}
      </section>
    </div>
  );
}
function Friends({ g }: { g: Life }) {
  const rows = g.history,
    last = rows.at(-1)!,
    names = [g.name, ...last.friend.map((f) => f.name)];
  const palette = ['#1670ed', '#f07c47', '#929cab'];
  return (
    <div className={c.grid}>
      <section className={c.sheet}>
        <h2>같은 해에 시작한 세 사람</h2>
        <p>{last.age}세까지의 종합 능력 변화</p>
        <div className={c.legend}>
          {names.map((n, i) => (
            <span key={n} style={{ color: palette[i] }}>
              {n}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 320 175" className={c.graph} aria-label="나와 입단 동기 두 명의 성장 그래프">
          {[40, 60, 80, 100].map((y) => (
            <g key={y}>
              <path d={'M26 ' + (248 - y * 2.3) + 'H312'} stroke="#eaf0f6" />
              <text x="0" y={252 - y * 2.3}>
                {y}
              </text>
            </g>
          ))}
          {[2, 1, 0].map((i) => {
            const line = rows.map((r, j) => [
              30 + (j * 270) / Math.max(4, rows.length - 1),
              248 - (i ? r.friend[i - 1].ovr : r.ovr) * 2.3,
            ]);
            return (
              <g key={i}>
                <polyline
                  points={line.map((a) => a.join(',')).join(' ')}
                  stroke={palette[i]}
                  fill="none"
                  strokeWidth={i === 0 ? 3 : 2}
                />
                {line.map(([x, y], j) => (
                  <circle key={j} cx={x} cy={y} r={3} fill={palette[i]} />
                ))}
              </g>
            );
          })}
        </svg>
        <div className={c.flex}>
          <small>16세</small>
          <small>{Math.max(20, last.age)}세</small>
        </div>
        {names.map((n, i) => {
          const f = last.friend[i - 1];
          return (
            <div className={c.person} key={n}>
              <div>
                <strong style={{ color: palette[i] }}>{n}</strong>
                <small>
                  {clubs[f?.club ?? last.club].name}　{f?.apps ?? last.apps}경기　
                  {f?.goals ?? last.goals}골
                </small>
              </div>
              <b>{f?.ovr ?? last.ovr}</b>
            </div>
          );
        })}
      </section>
      <section className={c.sheet}>
        <h2>함께 쓴 기록</h2>
        {rows
          .slice()
          .reverse()
          .flatMap((h) =>
            h.news
              .filter((n) => ['youth', 'duel', 'runner', 'friends', 'rival', 'star'].includes(n.id))
              .map((n, i) => (
                <p key={h.age + '-' + i} className={c.news}>
                  <b>{h.age}세</b>
                  {n.text}
                </p>
              )),
          )}
      </section>
    </div>
  );
}
function World({ g }: { g: Life }) {
  const h = g.history.at(-1)!,
    [league, select] = useState(clubs[h.club].league),
    idx = h.ranking.indexOf(g.name);
  const champion = g.world.findIndex((o) => o.cup);
  return (
    <div className={c.grid}>
      <section className={c.sheet}>
        <div className={c.flex}>
          <h2>리그 순위</h2>
          <select aria-label="리그" value={league} onChange={(e) => select(+e.target.value)}>
            {leagues.map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <p>{h.age}세 시즌　구단별 30경기</p>
        {g.world
          .map((a, i) => ({ ...a, i }))
          .filter((r) => clubs[r.i].league === league)
          .sort((a, b) => a.place - b.place)
          .map((r) => (
            <details key={r.i}>
              <summary className={c.person}>
                <span>
                  {r.place}　<b className={r.i === h.club ? c.blue : ''}>{clubs[r.i].name}</b>
                </span>
                <span>
                  {r.points}점　
                  <ChevronDown size={15} />
                </span>
              </summary>
              <p>
                득실 {sign(r.gd)}　{r.coach} 감독
                <br />
                {profiles[r.profile]} 감독　{tactics[r.style]}　팀 전력 {r.power}
                <br />
                포지션 경쟁자　{r.blocker} {r.level}
              </p>
            </details>
          ))}
        <h3 className={c.sub}>챔피언스리그 우승</h3>
        <p>{clubs[champion]?.name}</p>
        <small>
          구단명은 실제 명칭을 사용합니다. 대회 구성과 성적, 선수 및 감독은 가상의 설정입니다.
        </small>
      </section>
      <section className={c.sheet}>
        <h2>발롱도르</h2>
        <p>
          {idx >= 0
            ? '내 순위 ' + (idx + 1) + '위'
            : '종합 85 이상으로 성인팀에서 12경기 이상 뛰면 후보가 됩니다.'}
        </p>
        {h.ranking.slice(0, 5).map((n, i) => (
          <div className={c.person} key={i}>
            <b className={n === g.name ? c.blue : ''}>
              {i + 1}　{n}
            </b>
            {i === 0 && <Trophy size={20} color="#d99819" />}
          </div>
        ))}
        <h3 className={c.sub}>다음 시즌 소식</h3>
        {g.moves.length ? g.moves.map((v, i) => <p key={i}>{v}</p>) : <p>새로운 소식이 없습니다.</p>}
      </section>
    </div>
  );
}
function RecordBook({ g, games }: { g: Life; games: Life[] }) {
  const total = metrics(g),
    found = new Set(games.flatMap((x) => x.seen));
  return (
    <div className={c.grid}>
      <section className={c.sheet}>
        <h2>내 커리어</h2>
        <p>
          유스 포함 {total.apps}경기　{total.goals}골　{total.assists}도움
          <br />
          국가대표 {g.caps}경기 {g.intlGoals}골　발롱도르 {g.awards}회<br />
          보유 자산 {money(g.bank)} 원
        </p>
        {g.history
          .slice()
          .reverse()
          .map((h) => (
            <details key={h.age}>
              <summary className={c.person}>
                <div>
                  <b>
                    {h.age}세　{clubs[h.club].name}
                  </b>
                  <small>
                    {h.pos}　{h.apps}경기　{h.goals}골　{h.assists}도움
                  </small>
                </div>
                <b>
                  {h.ovr} <ChevronDown size={15} />
                </b>
              </summary>
              <Growth h={h} g={g} />
              <p>
                연봉 {money(h.salary)} 원　몸값 {money(h.value)} 원
              </p>
              {h.titles.map((t) => (
                <p key={t}>{t}</p>
              ))}
              {h.news.map((n, j) => (
                <p key={j}>{n.text}</p>
              ))}
            </details>
          ))}
      </section>
      <section className={c.sheet}>
        <div className={c.flex}>
          <h2>발견한 이야기</h2>
          <b className={c.blue}>
            {found.size} / {Object.keys(chapters).length}
          </b>
        </div>
        <p>모든 선수의 기록을 모았어요. 이야기를 누르면 처음 경험한 순간이 보입니다.</p>
        {Object.entries(chapters)
          .filter(([k]) => found.has(k))
          .map(([k, v]) => {
            const who = games
              .slice()
              .reverse()
              .find((x) => x.seen.includes(k))!;
            const h = who.history.find((r) => r.news.some((n) => n.id === k));
            return (
              <details key={k}>
                <summary className={c.person}>
                  <span>{v}</span>
                  <ChevronDown size={16} />
                </summary>
                <p>
                  {who.name}　{h?.age}세<br />
                  {h?.news.find((n) => n.id === k)?.text}
                </p>
              </details>
            );
          })}
        {found.size < Object.keys(chapters).length && (
          <p>
            <Lock size={14} /> 아직 만나지 못한 이야기 {Object.keys(chapters).length - found.size}개
          </p>
        )}
      </section>
    </div>
  );
}
const tabs = [
  ['시즌', UserRound],
  ['동기', Users],
  ['축구계', Globe2],
  ['기록', BookOpen],
] as const;
export default function Career() {
  const [lib, set] = useState<Library>(empty),
    [ready, init] = useState(false),
    [notice, warn] = useState('');
  const [tab, select] = useState(0),
    [menu, open] = useState(false);
  const g = lib.games.find((x) => x.seed === lib.active);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw) as Library;
          if (
            !data.games.every(
              (x) => x.version === 1 && x.world.length === clubs.length && x.history.length,
            )
          )
            throw Error();
          set(data);
        }
        init(true);
      } catch {
        warn('저장된 기록을 읽지 못했습니다. 기존 데이터 보호를 위해 덮어쓰지 않습니다.');
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);
  function navigate(i: number) {
    select(i);
    open(false);
    window.scrollTo(0, 0);
  }
  function save(next: Life | null) {
    const games = !next
      ? lib.games
      : lib.games.some((x) => x.seed === next.seed)
        ? lib.games.map((x) => (x.seed === next.seed ? next : x))
        : [next, ...lib.games];
    const library = { active: next?.seed ?? null, games };
    set(library);
    try {
      localStorage.setItem(key, JSON.stringify(library));
      warn('');
    } catch {
      warn('저장 공간이 부족해 이번 진행은 이 화면에만 남습니다.');
    }
    navigate(0);
  }
  function retire() {
    if (!g || !confirm('선수 생활을 마칠까요? 은퇴 후에도 시즌별 기록이 남습니다.')) return;
    const end = structuredClone(g);
    end.phase = 'retired';
    end.ended = true;
    if (!end.seen.includes('final')) end.seen.push('final');
    end.history.at(-1)!.news.push({ id: 'final', text: '직접 은퇴를 결정했습니다.' });
    save(end);
  }
  return (
    <div className={c.page}>
      <header className={c.top}>
        <div className={c.wrap}>
          <button className={c.brand} onClick={() => navigate(0)}>
            <i>
              <Flag size={17} strokeWidth={2.8} />
            </i>
            Pitch &amp; Fate
          </button>
          {g && (
            <nav>
              {tabs.map(([label, Icon], i) => (
                <button key={label} aria-pressed={tab === i} onClick={() => navigate(i)} id={'nav-' + i}>
                  <Icon size={18} />
                  {label}
                </button>
              ))}
            </nav>
          )}
          <div className={c.controls}>
            {g ? (
              <b>
                {g.name}　{ageNow(g)}세
              </b>
            ) : (
              !!lib.games.length && (
                <button onClick={() => open(true)}>
                  <History size={17} /> 불러오기
                </button>
              )
            )}
            <button aria-label="메뉴" id="menu" onClick={() => open(true)}>
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>
      <main className={c.wrap} key={g?.seed + '-' + g?.phase + '-' + g?.age}>
        {notice && <p role="alert">{notice}</p>}
        {g?.phase === 'plan' && (
          <div hidden={tab !== 0}>
            <PlanSeason
              g={g}
              back={() => save({ ...g, phase: 'review' })}
              retire={retire}
              commit={(p) => save(simulate(g, p))}
            />
          </div>
        )}
        {!g ? (
          <Intro ready={ready} begin={(setup) => save(simulate(create(setup), nextPlan()))} />
        ) : tab === 1 ? (
          <Friends g={g} />
        ) : tab === 2 ? (
          <World g={g} />
        ) : tab === 3 ? (
          <RecordBook games={lib.games} g={g} />
        ) : g.phase === 'plan' ? null : (
          <Review g={g} go={() => save({ ...g, phase: 'plan' })} again={() => save(null)} />
        )}
      </main>
      {menu && (
        <div className={c.shade} onClick={() => open(false)}>
          <section
            role="dialog"
            aria-label="메뉴"
            className={c.menu}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={c.flex}>
              <h2>나의 선수들</h2>
              <button onClick={() => open(false)} aria-label="닫기">
                <X />
              </button>
            </div>
            <p>현재 브라우저에 자동 저장됩니다. 다른 선수로 시작해도 기록이 남아요.</p>
            {g && (
              <button id="fresh" className={c.primary} onClick={() => save(null)}>
                새 선수 만들기
              </button>
            )}
            {lib.games.map((v) => (
              <button className={c.person} key={v.seed} onClick={() => save(v)}>
                <div>
                  <b>
                    {v.name}　{ageNow(v)}세　{v.ended ? '은퇴' : v.pos}
                  </b>
                  <small>
                    {tag(v)}　발롱도르 {v.awards}회
                  </small>
                </div>
                <ChevronRight size={18} />
              </button>
            ))}
            <h3 className={c.sub}>다른 모드</h3>
            <a className={c.person} href="/manager">
              3D 감독 모드 <ChevronRight size={18} />
            </a>
            <a className={c.person} href="/classic">
              이전 선수 커리어 <ChevronRight size={18} />
            </a>
          </section>
        </div>
      )}
    </div>
  );
}
