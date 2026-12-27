import { SeededRng } from './prng';
import { competition } from './strategy';
import { CareerState, FanComment, SeasonRecord, TransferOffer } from './types';
import { LEAGUES, TACTIC_INFO, getStatLabels } from './worldData';

const FAN_HANDLES = [
  '축덕호날두',
  '새벽해축러',
  '국대만본다',
  '전술충',
  '원정석단골',
  '축구도사',
  '스카우트지망생',
  '야축동주민',
  '볼빨간미드필더',
  '직관러버',
  '해외파응원단',
  '케이리그매니아',
  '밤샘중계단',
  '풋볼매니저폐인',
];

export interface CareerLadderInfo {
  step: number; // 0..4
  labels: string[];
  currentLabel: string;
  nextHint: string;
}

export function getCareerLadder(state: CareerState): CareerLadderInfo {
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const labels = ['고교', 'K리그', '유럽', '빅클럽', '발롱도르'];
  const hasBallon = state.awards.some((a) => a.includes('발롱도르'));
  const isEuro = !club.leagueId.startsWith('kr_');
  const isTop5 = league.tier === 1;
  const isStarter = state.contract.squadRole === 'STARTER' || state.contract.squadRole === 'KEY';

  let step = 0;
  let nextHint = '고교 무대에서 임팩트를 남기고 프로·해외 오퍼를 따내세요';

  if (hasBallon) {
    step = 4;
    nextHint = '세계 최고에 올랐습니다. 역대 최다 발롱도르에 도전하세요!';
  } else if (isTop5 && club.avgOvr >= 80 && isStarter) {
    step = 3;
    nextHint = '5대 리그 우승·챔피언스 컵 우승과 OVR 86+로 발롱도르에 도전하세요';
  } else if (isEuro && league.tier <= 2) {
    step = 2;
    nextHint = '유럽 무대에서 증명하고 5대 리그 빅클럽 주전을 꿰차세요';
  } else if (league.tier <= 4) {
    step = 1;
    nextHint = '국내 리그를 평정하고 유럽 구단의 오퍼를 끌어내세요';
  }

  return {
    step,
    labels,
    currentLabel: labels[step],
    nextHint,
  };
}

export function getOfferStepTag(
  state: CareerState,
  offer: TransferOffer
): { text: string; tone: 'UP' | 'BIG' | 'ROLE' | 'SAME' } {
  const currentClub = state.clubs[state.contract.clubId];
  const currentLeague = LEAGUES[currentClub.leagueId];
  const targetClub = state.clubs[offer.clubId];
  const targetLeague = LEAGUES[targetClub.leagueId];

  if (offer.isLoan) {
    return { text: '출전 기회 임대', tone: 'ROLE' };
  }
  if (targetLeague.tier === 1 && targetClub.avgOvr >= 82 && (currentLeague.tier > 1 || currentClub.avgOvr < 80)) {
    return { text: '빅클럽 도약', tone: 'BIG' };
  }
  if (targetLeague.tier < currentLeague.tier) {
    return { text: '상위 리그 승격', tone: 'UP' };
  }
  if (
    (offer.squadRole === 'KEY' || offer.squadRole === 'STARTER') &&
    (state.contract.squadRole === 'BENCH' || state.contract.squadRole === 'ROTATION')
  ) {
    return { text: '주전 도약 제안', tone: 'ROLE' };
  }
  if (targetClub.avgOvr >= currentClub.avgOvr + 5) {
    return { text: '상위권 구단', tone: 'UP' };
  }
  return { text: '동급 리그 이적', tone: 'SAME' };
}

export function generateMidseasonReactions(
  state: CareerState,
  avgRating: number,
  rng: SeededRng
): { headline: string; comments: FanComment[] } {
  const club = state.clubs[state.contract.clubId];
  const duel = competition(state, club.id, state.contract.squadRole, 'B', state.trust);
  const m = state.currentHalfMetrics;
  const pickAuthor = () => rng.pick(FAN_HANDLES);
  const comments: FanComment[] = [];
  let headline = `${state.name}, ${club.name} 전반기 평점 ${avgRating.toFixed(2)} 기록`;

  if (state.activeInjury) {
    headline = `비보: ${state.name}, 전반기 부상 이탈(${state.activeInjury.name})… ${club.name} 비상`;
    comments.push({
      author: pickAuthor(),
      text: `${state.name} 빠지니까 ${club.name} 경기력 바로 뚝 떨어지네 ㅠㅠ 겨울 재활 캠프 꼭 가야할듯`,
      likes: rng.int(42, 180),
      tone: 'CRITICAL',
    });
    comments.push({
      author: pickAuthor(),
      text: `피로도 관리 안 하고 굴리더니 결국 터졌네 ${club.managerName} 감독 진짜 뭐함?`,
      likes: rng.int(25, 110),
      tone: 'CRITICAL',
    });
    return { headline, comments };
  }

  if (avgRating >= 7.45) {
    const statText =
      state.positionGroup === 'FW'
        ? `${m.goals}골 ${m.assists}도움`
        : state.positionGroup === 'MF'
          ? `키패스 ${m.keyPasses}회`
          : state.positionGroup === 'DF'
            ? `클린시트 ${m.cleanSheets}회`
            : `선방 ${m.saves}회`;
    headline = `"리그를 찢고 있다" ${state.name}, 전반기 ${statText}·평점 ${avgRating.toFixed(2)} 폭발`;
    comments.push({
      author: pickAuthor(),
      text: `만 ${state.age}세 ${state.name} 폼 미쳤다 ㄷㄷ ${duel.rival}은 이제 벤치 확정인듯`,
      likes: rng.int(85, 340),
      tone: 'HYPE',
    });
    comments.push({
      author: pickAuthor(),
      text: `이 페이스면 여름에 상위 리그 스카우트들 줄 서겠다 ㅋㅋ 바이아웃 ${state.contract.buyout}억이면 거저네`,
      likes: rng.int(48, 220),
      tone: 'FUNNY',
    });
  } else if (avgRating < 6.55) {
    headline = `위기 맞은 ${state.name}, 전반기 평점 ${avgRating.toFixed(2)} 부진… 주전 경쟁 적신호`;
    comments.push({
      author: pickAuthor(),
      text: `솔직히 ${club.managerName} 감독 [${TACTIC_INFO[club.tactic].short}] 전술이랑 너무 안 맞는 거 아니냐`,
      likes: rng.int(55, 190),
      tone: 'CRITICAL',
    });
    comments.push({
      author: pickAuthor(),
      text: `${duel.rival}한테 밀릴 판인데 겨울에 임대라도 알아보는 게 나을듯`,
      likes: rng.int(28, 120),
      tone: 'CRITICAL',
    });
  } else {
    headline = `${state.name}, ${club.name} 전반기 ${state.currentHalfApps}경기 출전·평점 ${avgRating.toFixed(2)} 순항`;
    comments.push({
      author: pickAuthor(),
      text: `${state.name} 나쁘진 않은데 후반기 빅매치에서 한 방 터뜨려줘야 확실히 눈도장 찍을 듯`,
      likes: rng.int(30, 140),
      tone: 'FUNNY',
    });
    comments.push({
      author: pickAuthor(),
      text: `${club.name}에서 꾸준히 뛰는 게 어디냐 지금처럼만 경험치 먹자`,
      likes: rng.int(22, 95),
      tone: 'HYPE',
    });
  }

  return { headline, comments };
}

export function generateSeasonReactions(
  state: CareerState,
  record: SeasonRecord,
  statsDelta: [number, number, number, number, number, number],
  rng: SeededRng
): { headline: string; comments: FanComment[] } {
  const club = state.clubs[state.contract.clubId];
  const league = LEAGUES[club.leagueId];
  const duel = competition(state, club.id, state.contract.squadRole, 'B', state.trust);
  const labels = getStatLabels(state.position);
  const ovrDelta = record.ovrEnd - record.ovrStart;
  const used = new Set<string>();
  const pickAuthor = () => {
    for (let i = 0; i < 6; i++) {
      const h = rng.pick(FAN_HANDLES);
      if (!used.has(h)) {
        used.add(h);
        return h;
      }
    }
    return `축구팬${rng.int(10, 99)}`;
  };

  const comments: FanComment[] = [];
  const hasBallon = record.awards.some((a) => a.includes('발롱도르'));
  const hasTitle = record.trophies.length > 0;
  const hasAward = record.awards.length > 0;
  const topStatIdx = statsDelta.reduce((best, val, idx) => (val > statsDelta[best] ? idx : best), 0);

  // 1. Front-Page Sports Headline
  let headline = '';
  if (hasBallon) {
    headline = `[속보] 세계 축구의 왕좌에 오른 ${state.name}! ${record.seasonYear} 발롱도르 수상`;
  } else if (ovrDelta >= 9) {
    headline = `[충격] 만 ${record.age}세 ${state.name}, 1년 만에 OVR +${ovrDelta} 대폭발… "역대급 천재 떴다!"`;
  } else if (record.nationalNote && record.nationalNote.includes('월드컵 우승')) {
    headline = `[전설] ${state.name}, ${record.seasonYear} 월드컵 우승 트로피 번쩍! 온 나라가 열광`;
  } else if (hasTitle && record.avgRating >= 7.3) {
    headline = `[우승 특보] ${state.name}, ${record.trophies[0]} 주역! 평점 ${record.avgRating.toFixed(2)}로 시즌 지배`;
  } else if (hasAward) {
    headline = `${state.name}, '${record.awards[0]}' 영예! ${league.name} 최고의 별 우뚝`;
  } else if (league.tier === 5) {
    headline = `만 ${record.age}세 ${state.name}, 전국 고교 무대 맹활약… 프로·해외 스카우트 총출동!`;
  } else if (ovrDelta >= 5) {
    headline = `"폭풍 성장" 만 ${record.age}세 ${state.name}, OVR +${ovrDelta} 도약하며 ${club.name} 핵심 등극`;
  } else if (record.avgRating >= 7.4) {
    headline = `${club.name} 에이스 ${state.name}, 시즌 평점 ${record.avgRating.toFixed(2)}… 이적시장 최대어 부상`;
  } else if (record.avgRating < 6.45) {
    headline = `고개 숙인 ${state.name}, 평점 ${record.avgRating.toFixed(2)} 부진… "변화가 필요한 시점"`;
  } else {
    headline = `${state.name}, ${club.name}에서 ${record.apps}경기 완주 (리그 ${record.leagueFinish}위 · 평점 ${record.avgRating.toFixed(2)})`;
  }

  // 2. Contextual Fan Community Comments (3 comments)
  if (hasBallon) {
    comments.push({
      author: pickAuthor(),
      text: `${state.name} 발롱도르 실화냐 진짜 ㅠㅠ 고교 유망주 시절부터 보던 애가 세계 최고가 됐네`,
      likes: rng.int(1200, 4800),
      tone: 'HYPE',
    });
  } else if (ovrDelta >= 9) {
    comments.push({
      author: pickAuthor(),
      text: `어?? 만 ${record.age}세에 1년 만에 OVR +${ovrDelta} 폭등 실화냐 ㄷㄷ 이번에 진짜 역대급 선수 터졌다!!`,
      likes: rng.int(650, 2900),
      tone: 'HYPE',
    });
  } else if (league.tier === 5) {
    comments.push({
      author: pickAuthor(),
      text: `${club.name} ${state.name} 16살인데 벌써 클래스가 다르네 ㅋㅋ K리그는 기본이고 유럽 유스 오퍼도 올 듯`,
      likes: rng.int(140, 520),
      tone: 'HYPE',
    });
  } else if (hasTitle) {
    comments.push({
      author: pickAuthor(),
      text: `${record.trophies[0]} 확정!! 오늘 ${club.name} 팬들 잠 다 잤다 ㅋㅋㅋㅋ`,
      likes: rng.int(320, 1400),
      tone: 'HYPE',
    });
  } else if (record.avgRating >= 7.45) {
    const statHighlight =
      state.positionGroup === 'FW'
        ? `${record.metrics.goals}골 ${record.metrics.assists}도움`
        : state.positionGroup === 'MF'
          ? `키패스 ${record.metrics.keyPasses}개·패스 ${record.metrics.passAcc}%`
          : state.positionGroup === 'DF'
            ? `클린시트 ${record.metrics.cleanSheets}경기·태클 ${record.metrics.tacklesWon}회`
            : `선방률 ${record.metrics.savePct}%·클린시트 ${record.metrics.cleanSheets}회`;
    comments.push({
      author: pickAuthor(),
      text: `${statHighlight} 찍고 평점 ${record.avgRating.toFixed(2)}면 ${league.name} 졸업 아니냐? 당장 빅클럽 오퍼 와라`,
      likes: rng.int(190, 680),
      tone: 'HYPE',
    });
  } else if (record.avgRating < 6.45) {
    comments.push({
      author: pickAuthor(),
      text: `평점 ${record.avgRating.toFixed(2)}는 솔직히 쉴드 불가... ${duel.rival} 쓰는 게 맞았다는 말 나오는 중`,
      likes: rng.int(85, 340),
      tone: 'CRITICAL',
    });
  } else {
    comments.push({
      author: pickAuthor(),
      text: `${record.apps}경기 뛰면서 평점 ${record.avgRating.toFixed(2)}면 밥값은 확실히 했다. 다음 시즌엔 포텐 터지길`,
      likes: rng.int(60, 210),
      tone: 'HYPE',
    });
  }

  // Comment 2: Growth / Injury / Military / Wealth reaction
  if (state.activeInjury) {
    comments.push({
      author: pickAuthor(),
      text: `하필 시즌 막판에 ${state.activeInjury.name}... 유리몸 소리 안 들으려면 피로 관리 좀 하자 진짜`,
      likes: rng.int(75, 290),
      tone: 'CRITICAL',
    });
  } else if (ovrDelta >= 5 && statsDelta[topStatIdx] >= 3) {
    comments.push({
      author: pickAuthor(),
      text: `작년보다 ${labels[topStatIdx]} +${statsDelta[topStatIdx]} 오른 거 체감 미쳤네 ㅋㅋ 훈련장 귀신이라는 게 사실이었음`,
      likes: rng.int(110, 460),
      tone: 'FUNNY',
    });
  } else if (state.nationality === 'KR' && state.militaryStatus === 'EXEMPT' && record.trophies.some((t) => t.includes('아시안게임'))) {
    comments.push({
      author: pickAuthor(),
      text: `병역 특례 확정!! 이제 유럽 5대 리그 직행 고속도로 뚫렸다 가즈아!!`,
      likes: rng.int(650, 2400),
      tone: 'HYPE',
    });
  } else if (state.nationality === 'KR' && state.militaryStatus === 'PENDING' && state.age >= 24) {
    comments.push({
      author: pickAuthor(),
      text: `만 ${state.age}세인데 아직 군대 미해결... 아시안게임 금메달 못 따면 27세에 커리어 끊길 텐데 불안하다`,
      likes: rng.int(90, 310),
      tone: 'CRITICAL',
    });
  } else if (state.contract.wage >= 10 && state.history.length >= 2) {
    comments.push({
      author: pickAuthor(),
      text: `데뷔 때 푼돈 받던 애가 벌써 연봉 ${state.contract.wage}억 ㄷㄷ 인생 역전 스토리 지리네`,
      likes: rng.int(140, 520),
      tone: 'FUNNY',
    });
  } else {
    comments.push({
      author: pickAuthor(),
      text: `${club.managerName} 감독 밑에서 [${TACTIC_INFO[club.tactic].short}] 축구 배우더니 확실히 눈이 트인 느낌`,
      likes: rng.int(45, 190),
      tone: 'FUNNY',
    });
  }

  // Comment 3: Market / Standing / Next-step teaser
  if (state.contract.yearsLeft <= 1) {
    comments.push({
      author: pickAuthor(),
      text: `계약 기간 얼마 안 남았는데 ${club.name} 보드진 뭐함? 재계약 안 하면 공짜로 뺏기겠다 ㅋㅋ`,
      likes: rng.int(70, 280),
      tone: 'FUNNY',
    });
  } else if (record.leagueFinish <= 2) {
    comments.push({
      author: pickAuthor(),
      text: `리그 ${record.leagueFinish}위 마감! 다음 시즌엔 진짜 우승컵 들고 사진 찍자`,
      likes: rng.int(90, 360),
      tone: 'HYPE',
    });
  } else if (record.leagueFinish >= Math.max(8, record.leagueTeams - 3)) {
    comments.push({
      author: pickAuthor(),
      text: `팀이 리그 ${record.leagueFinish}위까지 꼬라박았는데 ${state.name}만 고군분투하네... 탈출은 지능순이다`,
      likes: rng.int(120, 410),
      tone: 'CRITICAL',
    });
  } else {
    comments.push({
      author: pickAuthor(),
      text: `이번 여름 이적시장에 어떤 팀이 ${state.name} 찔러볼지 벌써 기대됨`,
      likes: rng.int(40, 170),
      tone: 'FUNNY',
    });
  }

  return { headline, comments };
}
