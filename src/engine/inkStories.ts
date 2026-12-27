import { Compiler } from 'inkjs/full';
import type { Story } from 'inkjs/engine/Story';
import { SeededRng } from './prng';
import { CareerState, InkStorySession } from './types';
import { LEAGUES, arrayToStats, calculateOvr, getRoleById, getRolesForPosition, statsToArray } from './worldData';

interface InkArcDef {
  id: string;
  badge: string;
  title: (state: CareerState) => string;
  condition: (state: CareerState) => boolean;
  chance: number;
  buildScript: (state: CareerState) => {
    ink: string;
    targetClubId?: string;
    newManagerName?: string;
  };
}

/**
 * Real InkJS (.ink) branching hidden story arcs!
 * Zero probability bars — pure multi-beat narrative decisions with authentic football consequences.
 */
const INK_ARCS: InkArcDef[] = [
  {
    id: 'INK_MENTOR_MIDNIGHT_CALL',
    badge: '히든 스토리 · 은사의 호출',
    title: (s) => `새벽 1시, 은사 ${s.mentor?.name ?? ''} 감독의 전화`,
    condition: (s) =>
      Boolean(s.mentor?.movedToBigClub && s.mentor.currentClubId !== s.contract.clubId && s.age >= 21),
    chance: 0.42,
    buildScript: (s) => {
      const target = s.clubs[s.mentor!.currentClubId];
      const cur = s.clubs[s.contract.clubId];
      return {
        targetClubId: target.id,
        ink: `
밤늦게 휴대폰이 울립니다. 무명 시절 당신을 발굴해 준 ${s.mentor!.name} 감독입니다.
"방금 ${target.name} 보드진 미팅을 마쳤어. 내 첫 영입 리스트 1번이 바로 너다."
+ [바로 수락 조건을 묻는다]
  "${target.name}에서는 주전 보장을 약속하지. 다만 언론과 기존 스타 선수들의 견제를 정면으로 버텨야 해."
  ** [은사를 믿고 ${target.name}으로 전격 합류한다]
    전격 이적이 확정됐습니다! 은사 아래서 확고한 신뢰(85)와 함께 새 무대에 섭니다. #EFFECT:JOIN_TARGET #EFFECT:REP_8
    -> END
  ** [지금은 ${cur.name}에서 끝까지 증명하겠다고 답한다]
    "멋진 녀석. 언제든 자리는 비워둘게." 현재 구단과 팬들의 신뢰가 크게 치솟습니다. #EFFECT:TRUST_15 #EFFECT:REP_5
    -> END
+ [현재 소속팀 ${cur.name}에 대한 의리를 먼저 꺼낸다]
  "그래서 내가 널 아끼는 거야. 억지로 데려오진 않겠다. 대신 이번 시즌이 끝나면 다시 얘기하자."
  ** [감사를 전하고 전술 조언만 귀담아듣는다]
    은사의 원포인트 레슨으로 경기 이해도가 한 단계 깊어졌습니다. #EFFECT:FOCUS_PLUS_2 #EFFECT:TRUST_10
    -> END
`,
      };
    },
  },
  {
    id: 'INK_RIVAL_DINNER',
    badge: '히든 스토리 · 라이벌',
    title: (s) => `동갑내기 라이벌 ${s.rival?.name ?? ''}과의 우연한 재회`,
    condition: (s) =>
      Boolean(s.rival && s.age >= 20 && Math.abs(s.ovr - s.rival.ovr) <= 7),
    chance: 0.24,
    buildScript: (s) => {
      const r = s.rival!;
      const rClub = s.clubs[r.clubId];
      return {
        ink: `
휴식기 공항 라운지. 고교 시절부터 늘 비교되던 동갑내기 ${r.name}(${rClub?.name ?? '해외 구단'} · OVR ${r.ovr})과 마주쳤습니다.
"오랜만이다. 요즘 네 기사 계속 뜨더라. 다음엔 결승 무대에서 제대로 붙어보자고."
+ ["이번 시즌엔 내가 확실히 뛰어넘겠다"고 도발한다]
  ${r.name}의 눈빛이 차갑게 번뜩입니다. "좋아, 그 말 꼭 기억해 둬."
  ** [그날 밤부터 개인 야간 슈팅·전술 훈련에 돌입한다]
    승부욕이 폭발하며 집중 능력치가 급상승하고 시즌 폼이 달아오릅니다! #EFFECT:FOCUS_PLUS_2 #EFFECT:FORM_UP #EFFECT:FATIGUE_10
    -> END
  ** [SNS에 라이벌전을 예고하며 화제성을 키운다]
    언론이 두 천재의 라이벌 구도를 대서특필합니다! #EFFECT:REP_8 #EFFECT:FORM_UP
    -> END
+ ["서로 여기까지 올라온 것만으로도 대단하다"며 악수한다]
  ${r.name}이 웃으며 자신의 유럽 적응 노하우와 회복 루틴을 솔직하게 공유해 줍니다.
  ** [라이벌의 컨디션 관리 루틴을 흡수한다]
    불필요한 부상 위험이 줄고 몸 상태가 가벼워집니다. #EFFECT:FATIGUE_MINUS_18 #EFFECT:TRUST_8
    -> END
`,
      };
    },
  },
  {
    id: 'INK_WC_PK_REDEMPTION',
    badge: '히든 스토리 · 설욕',
    title: () => '월드컵 승부차기 실축, 그날 밤의 악몽을 넘어서',
    condition: (s) => Boolean(s.nationalTeam?.pkTrauma),
    chance: 0.55,
    buildScript: () => ({
      ink: `
지난 월드컵 승부차기 실축 이후 1년 내내 밤마다 골대 왼쪽 상단만 노려 공을 찼습니다.
오늘 중요한 경기 막판, 페널티킥이 선언됩니다. 주장이 공을 들고 당신을 바라봅니다.
+ [공을 받아 들고 직접 페널티 스팟에 선다]
  경기장이 숨을 죽입니다. 예전과 똑같은 코스… 이번엔 망설임 없이 꽂아 넣습니다!
  ** [관중석을 향해 두 주먹을 불끈 쥔다]
    트라우마를 완벽하게 깨부쉈습니다! 강철 멘탈과 함께 명성이 치솟습니다. #EFFECT:CLEAR_PK_TRAUMA #EFFECT:FOCUS_PLUS_3 #EFFECT:REP_10 #EFFECT:FORM_MAX
    -> END
+ [동료 키커에게 공을 넘기고 세컨드 볼을 대비한다]
  동료가 침착하게 성공시켰습니다. 라커룸에서 팀을 먼저 생각한 리더십을 인정받습니다.
  ** [팀 승리를 함께 축하한다]
    감독과 동료들의 신뢰가 단단해졌습니다. #EFFECT:TRUST_12 #EFFECT:FATIGUE_MINUS_10
    -> END
`,
    }),
  },
  {
    id: 'INK_INJURY_REBIRTH',
    badge: '히든 스토리 · 제2의 전성기',
    title: () => '부상 이후, 완전히 새로운 선수로 다시 태어나다',
    condition: (s) => (s.injuryHistoryCount ?? 0) >= 1 && s.age >= 24,
    chance: 0.28,
    buildScript: (s) => {
      const roles = getRolesForPosition(s.position).filter((r) => r.id !== s.roleId);
      const altRole = roles[0];
      return {
        ink: `
재활 센터의 긴 터널을 지나며 깨달았습니다. 예전처럼 무작정 달리기만 해서는 30대까지 버틸 수 없습니다.
전담 분석가가 경기 영상을 띄우며 새로운 해법을 제시합니다.
+ [${altRole ? `‘${altRole.name}’ 역할로 스타일 대변신` : '노련한 테크니션으로 스타일 전환'}을 선택한다]
  스피드 대신 시야와 첫 터치로 경기를 지배하는 법을 체득하기 시작합니다.
  ** [전술 변신을 즉시 실전에 적용한다]
    패스와 기술이 비약적으로 성장하며 제2의 전성기가 열립니다! #EFFECT:ROLE_REBIRTH #EFFECT:FATIGUE_MINUS_15
    -> END
+ [끝까지 내 원래 스타일을 유지하되 몸 관리에 올인한다]
  "내가 가장 잘하는 축구를 버릴 순 없어." 대신 회복 루틴을 완전히 바꿉니다.
  ** [근력 밸런스와 회복 훈련에 집중한다]
    피로가 대폭 해소되고 폼이 안정됩니다. #EFFECT:FATIGUE_MINUS_22 #EFFECT:FORM_UP
    -> END
`,
      };
    },
  },
  {
    id: 'INK_HOMECLUB_RESCUE',
    badge: '히든 스토리 · 낭만의 귀환',
    title: (s) => `강등 위기 친정팀 ${s.firstProClubId ? s.clubs[s.firstProClubId]?.name : ''} 팬들의 호소`,
    condition: (s) =>
      Boolean(s.firstProClubId && s.firstProClubId !== s.contract.clubId && s.age >= 28 && s.ovr >= 78),
    chance: 0.24,
    buildScript: (s) => {
      const home = s.clubs[s.firstProClubId!];
      return {
        targetClubId: home.id,
        ink: `
프로 데뷔의 문을 열어줬던 친정팀 ${home.name}이 최하위로 추락했습니다.
원정석에 걸린 현수막 사진이 뉴스에 실렸습니다. — "우리가 키운 별, 돌아와 주세요."
+ [연봉을 포기하고 친정팀 ${home.name}로 낭만의 복귀를 결심한다]
  구단 역사상 가장 뜨거운 복귀 기자회견이 열립니다. 경기장 전체가 기립박수를 보냅니다!
  ** [${home.name}의 주장 완장을 차고 그라운드에 선다]
    축구 팬들 모두가 경의를 표하는 레전드 서사가 쓰였습니다. #EFFECT:RETURN_HOME #EFFECT:REP_15
    -> END
+ [현재 커리어를 지키되 친정팀 유스 발전기금 2억을 익명 기부한다]
  며칠 뒤 기부 사실이 알려지며 현지 팬들과 친정팀 모두에게 깊은 울림을 줍니다.
  ** [응원의 메시지를 남기고 현재 우승 도전에 집중한다]
    명성이 크게 상승하고 마음이 한결 가벼워집니다. #EFFECT:DONATE_2 #EFFECT:REP_8 #EFFECT:TRUST_8
    -> END
`,
      };
    },
  },
  {
    id: 'INK_GOAT_DEBATE',
    badge: '히든 스토리 · 시대의 정점',
    title: () => '"역대 최고(GOAT)인가?" 전 세계 축구계 대논쟁',
    condition: (s) => s.awards.filter((a) => a.includes('발롱도르')).length >= 2,
    chance: 0.6,
    buildScript: (s) => {
      const count = s.awards.filter((a) => a.includes('발롱도르')).length;
      return {
        ink: `
발롱도르 ${count}회 수상. 전 세계 스포츠 채널이 당신을 역사상 최고 선수와 비교하는 특집 방송을 편성했습니다.
공식 기자회견에서 질문이 날아옵니다. "스스로 역사상 최고라고 생각하십니까?"
+ ["아직 배고프다. 다음 발롱도르와 우승컵도 내 것이다."]
  기자회견장이 순식간에 들끓습니다. 엄청난 승부욕이 한계치를 또 한 번 밀어 올립니다!
  ** [강철 같은 선언으로 시즌에 돌입한다]
    잠재력 상한이 뚫리고 폼이 최정점에 도달합니다! #EFFECT:POTENTIAL_UP_2 #EFFECT:FORM_MAX #EFFECT:REP_MAX #EFFECT:FATIGUE_10
    -> END
+ ["기록보다 팀 동료들과 팬들의 기억이 훨씬 소중합니다."]
  품격 있는 대답에 전 세계 레전드들이 박수를 보냅니다.
  ** [팀을 최우선하는 리더로 남는다]
    구단 신뢰도가 완벽해지고 흔들리지 않는 전설의 아우라를 얻습니다. #EFFECT:TRUST_MAX #EFFECT:REP_10
    -> END
`,
      };
    },
  },
  {
    id: 'INK_CLASSMATE_MANAGER',
    badge: '히든 스토리 · 15년 만의 재회',
    title: () => '16살 고교 동창, 우리 팀 신임 감독으로 부임하다',
    condition: (s) => s.age >= 30 && LEAGUES[s.clubs[s.contract.clubId].leagueId].tier <= 4,
    chance: 0.22,
    buildScript: (s) => {
      const mate = s.rival?.name ? `${s.rival.name.slice(0, 1)}민수` : '박민수';
      const club = s.clubs[s.contract.clubId];
      return {
        newManagerName: mate,
        ink: `
훈련장 문이 열리고 신임 감독이 들어섭니다. 16살 고교 시절 옆자리에서 축구화를 묶던 동창 ${mate}입니다!
일찍 은퇴해 유럽에서 지도자 코스를 밟고 ${club.name} 지휘봉을 잡았습니다. "야, 아직 뛸 수 있지?"
+ [웃으며 라커룸 베테랑 주장 역할을 자처한다]
  "네가 뒤에서 잡아주면 내가 전술은 다 짜놓을게." 환상의 콤비가 탄생합니다!
  ** [동창 감독과 마지막 우승 도전에 나선다]
    신임 감독과의 신뢰가 최고치(95)로 시작합니다. #EFFECT:SET_MANAGER #EFFECT:TRUST_95 #EFFECT:FORM_UP #EFFECT:REP_6
    -> END
+ [사적인 친분을 끊고 철저히 실력으로만 평가받겠다고 선을 긋는다]
  ${mate} 감독이 고개를 끄덕입니다. "역시 프로답네. 그럼 봐주는 거 없다."
  ** [후배들과 동등하게 주전 경쟁에 뛰어든다]
    날카로운 긴장감 속에 핵심 능력치가 다시 살아납니다. #EFFECT:SET_MANAGER #EFFECT:FOCUS_PLUS_2 #EFFECT:TRUST_10
    -> END
`,
      };
    },
  },
  {
    id: 'INK_ONE_LAST_WC',
    badge: '히든 스토리 · 라스트 댄스',
    title: () => '은퇴를 미룬 마지막 월드컵 라스트 댄스',
    condition: (s) => s.age >= 35 && (s.seasonYear - 2026) % 4 === 0,
    chance: 0.65,
    buildScript: (s) => ({
      ink: `
만 ${s.age}세. 이제 축구화를 벗을지 고민하던 밤, 대표팀 감독에게서 직접 전화가 왔습니다.
"라커룸에 네 경험이 필요해. 이번 월드컵, 마지막으로 한 번만 더 뛰어줄 수 있겠나?"
+ [은퇴를 미루고 마지막 월드컵에 모든 걸 태운다]
  마지막 불꽃을 태우기 위해 혹독한 체력 재정비에 돌입합니다. 온 나라가 당신의 라스트 댄스를 응원합니다!
  ** [은퇴를 2년 미루고 대표팀에 합류한다]
    전 능력치 +2 회춘 투혼! 마지막 월드컵 무대로 향합니다. #EFFECT:LAST_WC_GO
    -> END
+ [박수칠 때 후배들에게 대표팀 자리를 물려준다]
  후배 선수들이 눈물을 글썽이며 당신의 등번호를 이어받습니다.
  ** [소속팀에서의 마지막 시즌에 온 힘을 쏟는다]
    피로가 말끔히 풀리고 구단 신뢰도가 크게 오릅니다. #EFFECT:FATIGUE_MINUS_22 #EFFECT:TRUST_15
    -> END
`,
    }),
  },
  {
    id: 'INK_SENIOR_SECRET',
    badge: '히든 스토리 · 해외파 선배',
    title: () => '유럽 레전드 선배의 비밀 훈련 초대',
    condition: (s) => s.age >= 18 && s.age <= 24 && LEAGUES[s.clubs[s.contract.clubId].leagueId].tier <= 4,
    chance: 0.22,
    buildScript: () => ({
      ink: `
비시즌 개인 훈련장. 한국 축구의 전설적 해외파 선배가 찾아와 슈팅과 오프더볼 움직임을 지켜보고 있습니다.
"재능은 충분해. 근데 빅리그에서는 딱 한 가지가 더 필요하거든."
+ [빅리그 수비를 뚫는 결정적 기술·오프더볼을 배운다]
  선배가 직접 수비수 역할을 맡아 1대1 타이밍을 몸으로 가르쳐 줍니다.
  ** [일주일간 선배의 노하우를 완전히 체화한다]
    집중 육성 능력치 2개가 눈에 띄게 성장했습니다! #EFFECT:FOCUS_PLUS_2 #EFFECT:POTENTIAL_UP_1
    -> END
+ [해외 이적 시 에이전트·구단 협상에서 살아남는 법을 묻는다]
  "연봉보다 '감독이 널 직접 원하느냐'를 먼저 봐야 해." 값진 인맥과 조언을 얻습니다.
  ** [선배의 유럽 인맥 네트워크에 이름을 올린다]
    유럽 구단들의 관심도와 명성이 크게 올라갑니다! #EFFECT:REP_8 #EFFECT:MARKET_BOOST
    -> END
`,
    }),
  },
];

function compileStory(ink: string): Story {
  return new Compiler(ink).Compile();
}

function advanceStory(story: Story): { paragraphs: string[]; tags: string[] } {
  const paragraphs: string[] = [];
  const tags: string[] = [];
  while (story.canContinue) {
    const line = story.Continue()?.trim();
    if (line) paragraphs.push(line);
    if (story.currentTags && story.currentTags.length > 0) {
      tags.push(...story.currentTags);
    }
  }
  return { paragraphs, tags };
}

function applyInkTags(state: CareerState, session: InkStorySession, tags: string[]): string[] {
  const applied: string[] = [];
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const statCap = state.age < 24 ? 94 : 99;

  for (const raw of tags) {
    if (!raw.startsWith('EFFECT:')) continue;
    const eff = raw.slice('EFFECT:'.length).trim();

    if (eff === 'JOIN_TARGET' && session.targetClubId) {
      const target = state.clubs[session.targetClubId];
      if (target) {
        const tLeague = LEAGUES[target.leagueId];
        const newWage = Math.max(
          state.contract.wage,
          Number(((0.7 + Math.max(0, state.ovr - 48) * 0.16) * tLeague.wageMultiplier * 0.38).toFixed(1))
        );
        state.contract = {
          clubId: target.id,
          wage: newWage,
          yearsLeft: 3,
          buyout: Math.round(newWage * 16),
          squadRole: 'STARTER',
        };
        state.seasonsAtClub = 0;
        state.trust = 85;
        applied.push(`${target.name} 전격 이적 (주전 · 신뢰 85)`);
      }
    } else if (eff === 'RETURN_HOME' && session.targetClubId) {
      const home = state.clubs[session.targetClubId];
      if (home) {
        const hLeague = LEAGUES[home.leagueId];
        const wage = Math.max(1.5, Number((2.5 * hLeague.wageMultiplier * 0.4).toFixed(1)));
        state.contract = {
          clubId: home.id,
          wage,
          yearsLeft: 2,
          buyout: 0,
          squadRole: 'KEY',
        };
        state.seasonsAtClub = 0;
        state.trust = 95;
        applied.push(`친정팀 ${home.name} 핵심 주전 복귀`);
      }
    } else if (eff === 'SET_MANAGER' && session.newManagerName) {
      state.clubs[state.contract.clubId].managerName = session.newManagerName;
      applied.push(`신임 감독 ${session.newManagerName} 부임`);
    } else if (eff === 'TRUST_15') {
      state.trust = clamp(state.trust + 15, 5, 100);
      applied.push('감독 신뢰 +15');
    } else if (eff === 'TRUST_12') {
      state.trust = clamp(state.trust + 12, 5, 100);
      applied.push('감독 신뢰 +12');
    } else if (eff === 'TRUST_10') {
      state.trust = clamp(state.trust + 10, 5, 100);
      applied.push('감독 신뢰 +10');
    } else if (eff === 'TRUST_8') {
      state.trust = clamp(state.trust + 8, 5, 100);
      applied.push('감독 신뢰 +8');
    } else if (eff === 'TRUST_95') {
      state.trust = Math.max(95, state.trust);
      applied.push('감독 신뢰 95');
    } else if (eff === 'TRUST_MAX') {
      state.trust = 100;
      applied.push('감독 신뢰 100');
    } else if (eff === 'REP_15') {
      state.reputation = clamp(state.reputation + 15, 10, 100);
      applied.push('명성 +15');
    } else if (eff === 'REP_10') {
      state.reputation = clamp(state.reputation + 10, 10, 100);
      applied.push('명성 +10');
    } else if (eff === 'REP_8') {
      state.reputation = clamp(state.reputation + 8, 10, 100);
      applied.push('명성 +8');
    } else if (eff === 'REP_6') {
      state.reputation = clamp(state.reputation + 6, 10, 100);
      applied.push('명성 +6');
    } else if (eff === 'REP_5') {
      state.reputation = clamp(state.reputation + 5, 10, 100);
      applied.push('명성 +5');
    } else if (eff === 'REP_MAX') {
      state.reputation = 100;
      applied.push('명성 100');
    } else if (eff === 'FORM_UP') {
      state.form = clamp(state.form + 1, -2, 2);
      applied.push('폼 상승');
    } else if (eff === 'FORM_MAX') {
      state.form = 2;
      applied.push('최상 컨디션');
    } else if (eff === 'FATIGUE_10') {
      state.fatigue = clamp(state.fatigue + 10, 0, 100);
      applied.push('피로 +10');
    } else if (eff === 'FATIGUE_MINUS_10') {
      state.fatigue = clamp(state.fatigue - 10, 0, 100);
      applied.push('피로 -10');
    } else if (eff === 'FATIGUE_MINUS_15') {
      state.fatigue = clamp(state.fatigue - 15, 0, 100);
      applied.push('피로 -15');
    } else if (eff === 'FATIGUE_MINUS_18') {
      state.fatigue = clamp(state.fatigue - 18, 0, 100);
      applied.push('피로 -18');
    } else if (eff === 'FATIGUE_MINUS_22') {
      state.fatigue = clamp(state.fatigue - 22, 0, 100);
      applied.push('피로 -22');
    } else if (eff === 'FOCUS_PLUS_2' || eff === 'FOCUS_PLUS_3') {
      const add = eff === 'FOCUS_PLUS_3' ? 3 : 2;
      const arr = statsToArray(state.stats);
      arr[state.focusStats[0]] = Math.min(Math.max(statCap, arr[state.focusStats[0]]), arr[state.focusStats[0]] + add);
      arr[state.focusStats[1]] = Math.min(Math.max(statCap, arr[state.focusStats[1]]), arr[state.focusStats[1]] + 1);
      state.stats = arrayToStats(arr);
      state.ovr = calculateOvr(state.position, state.stats);
      state.peakOvr = Math.max(state.peakOvr, state.ovr);
      applied.push(`집중 능력치 +${add}`);
    } else if (eff === 'POTENTIAL_UP_1' || eff === 'POTENTIAL_UP_2') {
      const add = eff === 'POTENTIAL_UP_2' ? 2 : 1;
      state.hiddenPotential = Math.min(99, state.hiddenPotential + add);
      applied.push(`잠재력 한계 +${add}`);
    } else if (eff === 'CLEAR_PK_TRAUMA') {
      if (state.nationalTeam) state.nationalTeam.pkTrauma = false;
      applied.push('월드컵 PK 트라우마 극복');
    } else if (eff === 'ROLE_REBIRTH') {
      const roles = getRolesForPosition(state.position).filter((r) => r.id !== state.roleId);
      if (roles[0]) state.roleId = roles[0].id;
      const arr = statsToArray(state.stats);
      arr[0] = Math.max(30, arr[0] - 1);
      arr[2] = Math.min(Math.max(statCap, arr[2]), arr[2] + 4);
      arr[3] = Math.min(Math.max(statCap, arr[3]), arr[3] + 3);
      state.stats = arrayToStats(arr);
      state.ovr = calculateOvr(state.position, state.stats);
      state.peakOvr = Math.max(state.peakOvr, state.ovr);
      applied.push(`[${getRoleById(state.roleId).name}] 역할 대변신 (패스+4·기술+3)`);
    } else if (eff === 'DONATE_2') {
      state.wealth = Math.max(0, Number((state.wealth - 2).toFixed(2)));
      applied.push('자산 -2억 기부');
    } else if (eff === 'MARKET_BOOST') {
      state.marketBoost = (state.marketBoost ?? 0) + 3;
      applied.push('해외 구단 관심도 급증');
    } else if (eff === 'LAST_WC_GO') {
      state.retirePostponed = true;
      const arr = statsToArray(state.stats);
      for (let i = 0; i < 6; i++) arr[i] = Math.min(99, arr[i] + 2);
      state.stats = arrayToStats(arr);
      state.ovr = calculateOvr(state.position, state.stats);
      state.peakOvr = Math.max(state.peakOvr, state.ovr);
      state.form = 2;
      state.reputation = clamp(state.reputation + 10, 10, 100);
      applied.push('전 능력치 +2 회춘 · 은퇴 2년 연장');
    }
  }
  return applied;
}

export function maybeStartInkHiddenStory(state: CareerState, rng: SeededRng): InkStorySession | null {
  const seen = new Set<string>(state.triggeredRareEvents ?? []);
  for (const arc of INK_ARCS) {
    if (seen.has(arc.id)) continue;
    if (!arc.condition(state)) continue;
    if (!rng.chance(arc.chance)) continue;

    const built = arc.buildScript(state);
    const story = compileStory(built.ink);
    const { paragraphs } = advanceStory(story);
    return {
      storyId: arc.id,
      title: arc.title(state),
      badge: arc.badge,
      inkSourceKey: built.ink,
      inkStateJson: story.state.toJson(),
      paragraphs,
      choices: story.currentChoices.map((c) => ({ index: c.index, text: c.text })),
      appliedEffects: [],
      completed: story.currentChoices.length === 0,
      targetClubId: built.targetClubId,
      newManagerName: built.newManagerName,
    };
  }
  return null;
}

export function chooseInkStoryOption(
  state: CareerState,
  choiceIndex: number
): { session: InkStorySession; completed: boolean } {
  const prev = state.activeInkStory!;
  const story = compileStory(prev.inkSourceKey);
  story.state.LoadJson(prev.inkStateJson);
  story.ChooseChoiceIndex(choiceIndex);
  const { paragraphs, tags } = advanceStory(story);
  const effects = applyInkTags(state, prev, tags);
  const choices = story.currentChoices.map((c) => ({ index: c.index, text: c.text }));
  const completed = choices.length === 0;

  const updated: InkStorySession = {
    ...prev,
    inkStateJson: story.state.toJson(),
    paragraphs: [...prev.paragraphs, ...paragraphs],
    choices,
    appliedEffects: [...prev.appliedEffects, ...effects],
    completed,
  };

  if (completed) {
    state.news.unshift({
      id: `ink_${prev.storyId}_${state.seasonYear}`,
      seasonYear: state.seasonYear,
      phaseLabel: '히든 스토리',
      source: '커리어 특보',
      headline: `${prev.title} — ${updated.appliedEffects.join(' · ') || '잊지 못할 전환점'}`,
      tone: 'POSITIVE',
    });
  }

  return { session: updated, completed };
}
