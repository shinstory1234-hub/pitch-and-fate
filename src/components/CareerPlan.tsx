import { trialInfo } from '@/engine/duel';
import { ChevronDown } from 'lucide-react';
import type { CareerState, SeasonRecord, TransferOffer } from '@/engine/types';
import { competition, goals, identity, progress } from '@/engine/strategy';
import { getEffectiveCompatibility } from '@/engine/eventsAndTransfers';

export function Plan({ s, choose }: { s: CareerState; choose: (s: CareerState) => void }) {
  const club = s.clubs[s.contract.clubId];
  const fit = getEffectiveCompatibility(s.roleId, club.tactic, s.traits);
  const duel = competition(s, club.id, s.contract.squadRole, fit, s.trust);
  const list = goals(s);
  const active = list.find((g) => g.kind === s.ambition) ?? list[0];
  const milestone = identity(s, active.kind);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>이번 시즌 목표</strong>
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
          전반기 예상 선발 {Math.max(0,Math.min(duel.apps,duel.starts+(s.trial?.done?trialInfo(s).starts:0)))}회 · 경쟁 {duel.rival}({duel.level})
        </span>
      </div>
      <div className="plan-tabs">
        {list.map((g) => (
          <button
            key={g.kind}
            type="button"
            aria-pressed={active.kind === g.kind}
            onClick={() => choose({ ...s, ambition: g.kind })}
          >
            {g.kind === 'CRAFT' ? '빅매치' : g.title}
          </button>
        ))}
      </div>
      <div
        style={{
          marginTop: 10,
          padding: '11px 14px',
          borderRadius: 12,
          background: '#f7f8fa',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
          fontSize: '0.86rem',
        }}
      >
        <strong>
          {active.unit} {active.target}회
        </strong>
        <span style={{ color: 'var(--pitch-bright)', fontWeight: 620, fontSize: '0.8rem' }}>
          {active.reward} ({milestone.count}/3)
        </span>
      </div>
      {!!s.adaptation && (
        <p style={{ fontSize: '0.78rem', color: '#b6570a', marginTop: 8 }}>
          새 팀 적응 중 (전반기 평점 −{s.adaptation})
        </p>
      )}
      {s.activeInjury && (
        <p style={{ fontSize: '0.78rem', color: '#d7374d', marginTop: 8 }}>
          부상 회복 중 · 잔여 {s.activeInjury.weeksOut}주
        </p>
      )}
    </div>
  );
}

export function Midpoint({ s }: { s: CareerState }) {
  const g = s.objective;
  const n = g ? progress(s, g.kind) : 0;
  return (
    <div className="midpoint" style={{ marginBottom: 12 }}>
      {g && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem' }}>
            <strong>
              목표: {g.unit} {n} / {g.target}
            </strong>
            <span style={{ color: n >= g.target ? '#1b64da' : 'var(--ink-tertiary)', fontWeight: 680, fontSize: '0.8rem' }}>
              {n >= g.target ? '달성 완료' : `${g.target - n}회 남음`}
            </span>
          </div>
          <progress value={n} max={g.target} />
        </>
      )}
      {s.activeInjury && (
        <p style={{ color: '#d7374d', fontSize: '0.8rem', marginTop: 4 }}>
          {s.activeInjury.name} 잔여 {s.activeInjury.weeksOut}주
        </p>
      )}
    </div>
  );
}

export function Scout({ s, o }: { s: CareerState; o: TransferOffer }) {
  const club = s.clubs[o.clubId];
  const duel = competition(s, club.id, o.squadRole, o.compatGrade, 55);
  return (
    <div className="scout" style={{ marginTop: 4 }}>
      예상 선발 <strong>{duel.starts}회</strong> · 경쟁자 {duel.rival}({duel.level})
      {o.transferFee > 0 ? ` · 이적료 ${o.transferFee}억` : ''}
    </div>
  );
}

export function Review({ record }: { record: SeasonRecord }) {
  const r = record.report;
  if (!r) return null;
  const { ledger: l, goal: g } = r;
  const hit = r.value >= g.target;
  return (
    <div className="review" style={{ marginBottom: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ color: hit ? '#1b64da' : '#b6570a' }}>
          {hit ? '목표 달성' : '목표 미달'} ({r.value}/{g.target})
        </strong>
        <span style={{ fontSize: '0.84rem', fontWeight: 660 }}>
          명성 {r.reputationDelta >= 0 ? `+${r.reputationDelta}` : r.reputationDelta} · 순수입{' '}
          <strong style={{ color: l.net >= 0 ? '#1b64da' : '#d7374d' }}>
            {l.net >= 0 ? `+${l.net}` : l.net}억
          </strong>
        </span>
      </div>
      <details className="more" style={{ marginTop: 6 }}>
        <summary style={{ minHeight: 30, fontSize: '0.82rem' }}>
          상세 정산 · 성장 내역 <ChevronDown size={15} />
        </summary>
        <p>{r.result} · {r.standing}</p>
        {r.growth.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>
          연봉 {l.wage}억 + 후원 {l.sponsor}억 − 세금 {l.tax}억 − 스태프/수수료 {(l.upkeep + l.agent).toFixed(2)}억 = 자산{' '}
          <strong>{l.balance}억</strong>
        </p>
      </details>
    </div>
  );
}
