// A fixed orthographic camera looks down the pitch. Units are hundredths
// of the visible width, with the goal line at y=0 and centre at x=0.
import type { CareerState, ClutchMatch, PositionGroup } from './types';
import { hashStringToSeed, SeededRng } from './prng';
import { competition } from './strategy';

export type Play = 'SHOT' | 'PASS' | 'CUT' | 'SAVE';
export type Point = {x:number;y:number};
export type Actor = Point & {lift?:number; dive?:number; step?:number; kick?:number};
export type Frame = {me:Actor; ball:Actor; keeper:Actor; back:Actor; runner:Actor};
export type Attempt = {special?:boolean;move?:Play; aim:number; time:number; reaction:number};
export type Verdict = {hit:boolean; title:string; reason:string; end:Point; duration:number};
export type Situation = ReturnType<typeof setup>;
export const defending = (kind:Play) => kind==='CUT'||kind==='SAVE';
const trials:Record<PositionGroup,Play[]> = {
  FW:['SHOT','PASS','SHOT'], MF:['PASS','SHOT','PASS'],
  GK:['SAVE','PASS','SAVE'], DF:['CUT','CUT','SHOT'],
};
export const clampX=(x:number)=>Math.max(-46,Math.min(46,x));
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const ratio=(t:number,d:number)=>Math.max(0,Math.min(t/d,1));
const point=(a:Point,b:Point,u:number)=>({x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)});
const wide=()=>({x:100,y:50});

export function setup(s:CareerState,match?:ClutchMatch,round=0,move?:Play,useSkill=false) {
  const turn=match?.currentTurnIndex??round;
  const group=s.positionGroup;
  const rng=new SeededRng(hashStringToSeed([s.seed,s.seasonYear,match?.id??'trial',turn].join('/')));
  const defaultAction:Play=match ? group==='GK'?(turn&&match.scoreFor<=match.scoreAgainst?'PASS':'SAVE'):group==='DF'?(turn?'SHOT':'CUT'):
    group==='MF'?(turn&&rng.chance(.4)?'SHOT':'PASS'):turn&&rng.chance(.3)?'PASS':'SHOT'
    :trials[group][round];
  const penalty=!!match?.turns[turn]?.penalty;
  const flexible=!!match&&!penalty&&(group==='MF'||group==='FW');
  const kind=penalty?(group==='GK'?'SAVE':'SHOT'):flexible&&(move==='PASS'||move==='SHOT')?move:defaultAction;
  const repeated=flexible && match?.outcomes.at(-1)?.action===kind;
  const available=!!match && !penalty && s.ovr>=55 && !match.outcomes.some(o=>o.special);
  const special=available&&useSkill;
  const skill=kind==='SAVE'?s.stats.s1:kind==='CUT'?s.stats.s5:kind==='PASS'?s.stats.s3:group==='DF'?s.stats.s6:s.stats.s2;
  const level=match?.opponentStrength??s.clubs[s.contract.clubId].avgOvr;
  const gap=Math.max(-25,Math.min(25,skill-level));
  const side=rng.chance(.5)?1:-1;
  const challenge=(s.difficulty==='HARDCORE'?1.17:s.difficulty==='WORLD_CLASS'?1.08:1)
    *(match?1.05:round===0?.82:1);
  const origin={x:penalty?0:side*rng.int(0,kind==='SAVE'?5:20),y:49};
  const second=turn>0;
  const tired=match&&match.playerStamina<55?1.08:1;
  const big=s.traits.includes('BIG_GAME_HUNTER')||(second&&s.traits.includes('LATE_CLUTCH'));
  const speed=challenge*(1-gap*.006)*(repeated?1.28:1)*tired*(big?.88:1);
  const phase=rng.float(0,Math.PI*2);
  const goal={x:side*rng.int(5,17),y:0};
  const line=kind==='CUT'?24:kind==='SAVE'?4:kind==='PASS'?17:0;
  const flight=(kind==='SAVE'?1.20:1.32)/speed;
  const wall=!penalty&&(kind==='PASS'||(kind==='SHOT'&&(second||!!match)));
  return {kind,penalty,repeated,flexible,available,special,origin,phase,speed,goal,line,flight,wall,side,skill,gap,second,
    title:penalty?'마지막 한 킥':kind==='SAVE'?(second?'페널티킥':'일대일 선방'):kind==='CUT'?(second?'뒷공간 커버':'침투 패스 차단'):
      kind==='PASS'?(group==='GK'?'역습 롱킥':'스루패스'):group==='DF'?'코너킥 헤더':group==='MF'?'중거리 슛':wall?'수비벽 너머로':'골키퍼와 일대일'};
}

export function formation(d:Situation,t:number):Frame {
  const {kind,origin,phase,speed,wall}=d;
  const defence=defending(kind);
  const cycle=t*speed;
  const keeperX=11.8*Math.sin(phase+cycle*1.9);
  const pass=kind==='PASS';
  const rx=27*Math.sin(phase*.7+cycle*1.18);
  return {
    me:defence?{x:0,y:d.line}:{x:origin.x-6.2,y:54},
    ball:{...origin},
    keeper:kind==='SAVE'?wide():{x:defence?0:keeperX,y:3,step:cycle*9},
    back:wall?{x:14*Math.sin(cycle*1.65-phase),y:pass?32:25,step:cycle*10}:wide(),
    runner:defence?{x:origin.x-6.2,y:54}:pass?{x:rx,y:d.line,step:cycle*10}:wide(),
  };
}

// Test the actual path at the moment it crosses each opponent, using
// identical simulation time for drawing, hit tests and saved outcomes.
export function judge(d:Situation,a:Attempt):Verdict {
  const {kind,origin,flight,line,gap}=d;
  const {time,aim,reaction}=a;
  function result(hit:boolean,title:string,reason:string,end:Point,duration:number){
    return {hit,title,reason,end,duration};
  }
  if(defending(kind)){
    const target=point(origin,d.goal,1-line/origin.y);
    const incoming=kind==='SAVE'?'실점':'침투 허용';
    if(reaction>flight)return result(false,incoming,'공이 먼저 지나갔어요. 발을 떠난 직후에 방향을 잡아보세요.',d.goal,flight+.2);
    const reach=(kind==='SAVE'?7.3:6.2)+gap*.06;
    const actual=defensiveX(d,a,flight);
    if(Math.abs(actual-target.x)>reach) return result(false,incoming,
      Math.abs(aim-target.x)<=reach?'방향은 맞았지만 한 발 늦었어요.':target.x<actual?'공이 왼쪽으로 빠졌어요.':'공이 오른쪽으로 빠졌어요.',d.goal,flight+.2);
    return result(true,kind==='SAVE'?'선방!':'가로채기 성공',kind==='SAVE'?'슈팅 방향을 읽고 손끝으로 쳐냈어요.':'공격수보다 먼저 패스 길을 막았어요.',target,flight);
  }
  const pass=kind==='PASS';
  const end={x:aim,y:line};
  const duration=(pass?.73:.56)-gap*.003+(d.special?.29:0);
  if(d.wall&&!d.special) {
    const u=1-(formation(d,time).back.y-line)/(origin.y-line);
    const crossing=point(origin,end,u);
    if(Math.abs(crossing.x-formation(d,time+u*duration).back.x)<5.4-gap*.045)
      return result(false,'수비에 막혔어요','수비수가 움직이는 반대쪽으로 보내보세요.',crossing,u*duration);
  }
  if(pass) {
    const receiver=formation(d,time+duration).runner;
    if(Math.abs(aim-receiver.x)>8.8+gap*.1)
      return result(false,'패스가 빗나갔어요','동료가 달려가는 쪽으로 한발 앞서 보내세요.',end,duration);
    return result(true,'도움!','수비 뒤로 들어간 패스를 동료가 골로 연결했어요.',end,duration);
  }
  if(Math.abs(aim)>19.2)return result(false,Math.abs(aim)<22?'골대 강타':'골문 밖으로','흰 골대 안쪽을 노려보세요.',end,duration);
  const gk=formation(d,time+duration*.52).keeper;
  if(Math.abs(aim-gk.x)<8.7-gap*.065)return result(false,'골키퍼 선방','골키퍼가 한쪽으로 쏠릴 때 반대 구석을 노려보세요.',{x:aim,y:3},duration);
  return result(true,'골!','골키퍼가 비운 공간으로 공이 들어갔어요.',{x:aim,y:-3},duration);
}

function defensiveX(d:Situation,a:Attempt,t:number) {
  return Math.max(-1,Math.min(1,a.aim))*Math.min(Math.abs(a.aim),(50+d.gap*.42)*Math.max(0,t-a.reaction));
}

export function animate(d:Situation,a:Attempt,elapsed:number,verdict:Verdict):Frame {
  const {kind,origin,flight}=d;
  const t=Math.max(0,elapsed);
  const u=ratio(t,verdict.duration);
  const f=formation(d,a.time+Math.min(t,verdict.duration));
  const kick=Math.sin(Math.PI*ratio(t,.32));
  if(defending(kind)){
    const x=defensiveX(d,a,Math.min(t,flight));
    f.me.x=x;
    f.me.dive=x/16;
    f.runner.x+=kick*3;f.runner.kick=kick;
    const v=ratio(t,flight);
    f.ball={...point(origin,point(origin,d.goal,1-d.line/origin.y),v),lift:2.5*Math.sin(v*Math.PI)};
    if(t>flight)f.ball=point(f.ball,verdict.hit?{x:f.ball.x+Math.sign(x)*6,y:d.line+8}:d.goal,ratio(t-flight,.24));
  } else {
    f.me.x+=kick*3;f.me.kick=kick;
    f.ball={...point(origin,verdict.end,u),lift:4*u*(1-u)*(d.special?17:kind==='PASS'?1.2:3.1)};
    if(kind==='SHOT' && verdict.end.y<5){
      const initial=formation(d,a.time+verdict.duration*.52).keeper.x;
      const v=ratio(u-.52,.48);
      f.keeper.x=mix(f.keeper.x,initial+Math.max(-7,Math.min(7,verdict.end.x-initial))*.65,v);
      f.keeper.dive=v*Math.sign(verdict.end.x-initial);
    }
    if(kind==='PASS'&&verdict.hit&&t>=verdict.duration){
      const v=ratio(t-verdict.duration,.48);
      f.runner.kick=Math.sin(v*Math.PI);
      f.ball={...point(verdict.end,{x:f.keeper.x>0?-14:14,y:-3},v),lift:10*v*(1-v)};
    }
  }
  return f;
}

export function trialInfo(s:CareerState) {
  const club=s.clubs[s.contract.clubId];
  const rival=competition(s,club.id,s.contract.squadRole,'B',s.trust).rival;
  const score=s.trial?.hits??0;
  return {rival,score,starts:score>=2?score===3?3:2:score===0?-2:0,trust:[-4,0,5,8][score]};
}

export function beginTrial(s:CareerState):CareerState {
  if(s.phase!=='PRESEASON'||s.trial||s.activeInjury)return s;
  return {...s,trial:{round:0,hits:0,done:false}};
}
export function playTrial(s:CareerState,attempt?:Attempt):CareerState {
  if(!s.trial||s.trial.done||s.phase!=='PRESEASON')return s;
  if(!attempt){
    if(s.trial.round!==0)return s;
    const skipped={...s};
    delete skipped.trial;
    return skipped;
  }
  const trial={...s.trial};
  const hit=judge(setup(s,undefined,trial.round),attempt).hit;
  trial.results=[...trial.results??[],hit];
  if(hit)trial.hits++;
  trial.done=++trial.round===3;
  const next={...s,trial};
  if(trial.done){
    const {trust,starts,rival}=trialInfo(next);
    next.trust=Math.max(5,Math.min(100,s.trust+trust));
    next.news=[{id:'trial_'+s.seasonYear,seasonYear:s.seasonYear,phaseLabel:'프리시즌',source:s.clubs[s.contract.clubId].name,
      headline:starts>0?s.name+' 선발 경쟁에서 '+rival+' 제쳐, 전반기 선발 기회 확대':
        starts===0?s.name+' 선발 경쟁 계속':rival+' 우선 기용, '+s.name+' 교체로 기회 노린다',
      tone:starts>0?'POSITIVE':starts<0?'CRITICAL':'NEUTRAL'},...s.news];
  }
  return next;
}

