import {finish,styles,limit,roll,skill,names,strength,type Game,type Match} from './league';

export const lanes=['왼쪽','중앙','오른쪽'];
export const plans={attack:'공격 우선',balanced:'균형',protect:'수비 우선'};
export type Order={title:string;hint:string;who:number};
export type Clip={at:number;phase:Match['phase'];lane:number;from:number;end:'break'|'goal'|'save'|'block'|'wide';text:string;choice:number;goal:boolean;aim?:number;opp:number;gap:number;cover:number;box:number;runner:number;strike:number};
export const minute=(n:number)=>n>90?'90+'+(n-90):String(n);
const backs=[1,2,4];
const forwards=[8,9,10];

export function read(g:Game){
  const m=g.live!;
  const team=g.clubs[0].players,opp=g.clubs[m.opp].players,at=m.minutes[m.index];
  const rng=roll(g.seed,g.year,g.round,m.index,'pattern');
  const intro=g.year===1&&!g.round&&m.index===0&&m.phase==='attack';
  const system=(m.opp+g.year-1)%4;
  const opening=intro?0:rng.int(0,2);
  const gap=opening===m.last?(opening+1)%3:opening;
  const cover=m.last!==-1?m.last:(gap+(rng.chance(.5)?1:2))%3;
  const look=rng.int(0,2);
  const box=g.year===1&&!g.round&&m.index===0&&!m.corner?1:look===m.lastFinish?(look+1)%3:look;
  const runner=forwards[m.lane]??8;
  const strike=runner===9?10:9;
  const danger=m.counter?Math.max(0,m.last):system===2?rng.pick([0,2]):system===3&&rng.chance(.66)?1:rng.int(0,2);
  const pressure=m.phase==='defend';
  const defending=team[backs[danger]],attacker=opp[forwards[danger]];
  let title='',hint='';
  let orders:Order[]=[];
  if(m.phase==='attack'){
    const space=team[forwards[gap]];
    title=intro?'동점골이 필요합니다':m.counter?'공을 뺏었습니다':gap===1?'센터백 사이가 벌어졌습니다':lanes[gap]+' 측면이 비었습니다';
    hint=intro?'상대 풀백이 올라갔어요. 왼쪽 '+space.name+'의 속도를 살려보세요.':
      m.counter?'상대 수비가 돌아오기 전에 '+lanes[gap]+'으로 공을 보낼 수 있어요.':
      m.last!==-1?'상대가 직전 공격을 의식해 '+lanes[cover]+'에 붙었어요. '+space.name+' 쪽에 공간이 보여요.':
      '상대가 '+lanes[cover]+'에 몰렸어요. '+space.name+' 쪽에 공간이 보여요.';
    if(!intro&&!m.counter){
      if(system===0)hint='상대가 높이 압박합니다. 패스를 뺏기면 곧바로 역습이에요.';
      if(system===1)hint='두 줄 수비가 박스 앞까지 내려왔어요. 중앙보다 측면에 공간이 많습니다.';
      if(system===3)hint='상대가 중원을 장악했어요. '+team[7].name+'의 연계가 중요합니다.';
      if(m.last>=0&&system!==2)hint+=' '+lanes[cover]+'에 견제가 붙었어요.';
    }
    orders=forwards.map((i,lane)=>{
      const p=team[i],b=opp[backs[lane]],k=lane===1?'touch':'pace';
      const edge=skill(p,k,m)-skill(b,'pace');
      return {title:lane===1?'중앙 원투패스':lanes[lane]+' 뒷공간',who:i,hint:p.name+'  '+(lane===1?'연계':'속도')+' '+skill(p,k,m)+'  /  '+(lane===cover?'집중 견제':lane===gap?'노마크':edge>=4?'경합 우세':'경합 주의')};
    });
  }else if(pressure){
    title=m.counter?'역습을 허용했습니다':lanes[danger]+'에서 수비가 밀립니다';
    hint=m.counter?'공격에 나선 '+lanes[danger]+' 뒤가 비었어요. 상대가 곧바로 달려들어요.':
      danger===1?'상대가 중앙에 숫자를 늘렸어요. 우리 수비형 미드필더가 내려오면 슛 각도를 좁힐 수 있어요.':
      '상대 '+attacker.name+' 속도 '+skill(attacker,'pace')+'. '+defending.name+'의 현재 속도는 '+skill(defending,'pace',m)+'예요.';
    if(m.pressure>0)hint='방금 협력 수비로 비워 둔 자리에 상대가 들어와요. '+team[5].name+' 체력 '+Math.round(team[5].energy)+'.';
    orders=[
      {title:'앞에서 끊기',hint:'공을 뺏으면 바로 역습, 실패하면 일대일',who:backs[danger]},
      {title:'두 명이 협력 수비',hint:m.pressure?'상대가 빈자리 공략 중':team[5].name+' 합류, 두 선수 체력 추가 소모',who:5},
      {title:'박스 안을 지키기',hint:'체력을 아끼고 중거리 슛 허용',who:0},
    ];
  }else if(m.corner){
    title='코너킥 기회';
    hint=['상대가 앞쪽에 몰렸습니다. 장신 센터백이 뒤쪽으로 돌아갑니다.','앞쪽 골대 수비가 한 발 늦었어요. 공격수가 먼저 들어갈 수 있어요.','골문 앞에 수비가 전부 내려왔어요. 박스 밖에 공간이 있습니다.'][box];
    orders=[{title:'가까운 쪽으로 낮게',who:9},{title:'먼 쪽으로 높게',who:2},{title:'박스 밖 중거리',who:7}].map(o=>({...o,hint:team[o.who].name+'  경합 '+skill(team[o.who],'power',m)}));
  }else{
    const p=team[runner],target=team[strike];
    title=p.name+', 페널티 박스 진입';
    hint=box===0?'골키퍼가 니어 포스트 쪽으로 쏠렸어요. 반대편에서 '+target.name+' 선수가 들어옵니다.':
      box===1?'수비가 패스 길을 막으려고 빠집니다. 슛 각도가 열렸어요.':'골키퍼가 먼저 나왔어요. 뒤에서 '+team[7].name+' 선수가 따라붙습니다.';
    orders=[
      {title:'직접 슈팅',hint:p.name+'  결정력 '+skill(p,'power',m)+'　타이밍 조작',who:runner},
      {title:'반대편에 낮은 크로스',hint:target.name+'  결정력 '+skill(target,'power',m),who:strike},
      {title:'뒤로 컷백',hint:team[7].name+'  중거리 '+skill(team[7],'power',m),who:7},
    ];
  }
  return {system,at,gap,cover,box,danger,runner,strike,intro,title,hint,orders};
}
// Coordinates are percentages of the full tracking area, including the two margins.
export function shooting(g:Game){
  const m=g.live!, {box,runner}=read(g);
  const player=g.clubs[0].players[runner];
  const keeper=g.clubs[m.opp].players[0];
  const power=skill(player,'power',m)+(player.trait===2?6:0);
  const opening=box===1?15:box===0?10:7;
  const width=limit(opening+(power-keeper.power)*.22-g.level*2-(m.lastFinish===0?5:0),4,21);
  const left=box===1||m.lane===2;
  const right=box===1||m.lane!==2;
  const ranges:number[][]=[];
  if(left)ranges.push([10,10+width]);
  if(right)ranges.push([90-width,90]);
  const period=(box===1?1040:box===0?910:790)-80*g.level-(m.lastFinish===0?120:0);
  return {ranges,period,keeper:box===1?50:m.lane===2?68:32};
}
export function play(g:Game,choice:number,aim?:number):Clip{
  const m=g.live!,s=read(g);
  const {system,at,gap,cover,danger,box,runner,strike}=s;
  const phase=m.phase,lane=phase==='box'?m.lane:phase==='defend'?danger:choice;
  const rng=roll(g.seed,g.year,g.round,m.index,phase,'resolve');
  const p=g.clubs[0].players,q=g.clubs[m.opp].players;
  const attack=g.plan==='attack'?8:g.plan==='protect'?-7:0;
  const tough=g.level*4;
  const me=(i:number,k:'pace'|'power'|'touch')=>skill(p[i],k,m);
  const tax=(i:number,x:number)=>{p[i].energy=limit(p[i].energy-x*(p[i].trait===5?.5:1))};
  let end:Clip['end']='block',text='',next:Match['phase']='attack',counter=false;
  let who=s.orders[choice].who;
  const manual=phase==='box'&&!m.corner&&choice===0&&aim!==undefined;
  if(phase==='attack'){
    const target=forwards[lane];
    const v=me(target,lane===1?'touch':'pace')-skill(q[backs[lane]],'pace');
    const shape=[-3,lane===1?-16:2,0,lane===1?-10:-3][system];
    const edge=shape+.7*v+.22*(me(7,'touch')-q[5].power)+.15*(me(6,'touch')-q[6].touch)+(p[6].trait===1?2:0)+attack-tough+(lane===gap?14:lane===cover?-15:0)+
      (m.counter?13:0)+(p[7].trait===1?5:0)+(p[target].trait===0&&lane!==1?4:0);
    if(s.intro&&lane===0||rng.int(-21,21)+edge>=-4){
      end='break';next='box';m.lane=lane;
      text=p[target].name+' 침투 성공';
    }else{
      next='defend';counter=g.plan==='attack'||lane===cover||system===0;
      text=lanes[lane]+(counter?'에서 공을 잃고 역습 허용':' 패스 차단');
    }
    tax(target,5);tax(7,3);
    m.last=lane;
  }else if(phase==='box'){
    const best=[1,0,2][box];
    const shot=me(who,'power')+(p[who].trait===2?6:0);
    const link=choice===0?0:(me(runner,'touch')-q[2].power)*.45+(p[runner].trait===1?6:0);
    const advantage=(shot-q[0].power)*.88+link+(choice===best?16:-8)+(choice===2?2:0)+attack*.45-tough
      -(m.corner?9:system===1?6:0)-(m.lastFinish===choice?9:0);
    const scored=manual?shooting(g).ranges.some(([lo,hi])=>aim>=lo&&aim<=hi):advantage+rng.int(-35,35)>3;
    m.lastFinish=choice;
    m.shots++;
    if(scored){
      text=p[who].name+' '+(m.corner?'코너킥 득점':choice===0?'직접 슈팅':choice===1?'논스톱 마무리':'중거리 슛');
      end='goal';m.us++;p[who].goals++;
      const assist=m.corner?8:choice===0?7:runner;
      p[assist].assists++;
      text+='  ('+p[assist].name+' 도움)';
    }else{
      end=manual?(aim<10||aim>90?'wide':'save'):choice!==best&&choice===1?'block':rng.chance(.69)?'save':'wide';
      text=p[who].name+(end==='save'?'의 슛, 골키퍼 선방':end==='wide'?'의 슛이 골문 밖으로':' 앞에서 크로스 차단');
    }
    if(!m.corner&&end==='save'&&!m.corners&&rng.chance(.65)){
      m.corner=true;m.corners=1;m.lane=0;
      text+=', 코너킥';next='box';
    }else{m.corner=false;next='defend'}
    counter=choice===2&&end!=='goal'&&g.plan==='attack';
    tax(who,3);
  }else{
    who=backs[lane];
    const threat=q[forwards[lane]];
    const trap=me(who,'pace')-threat.pace+(p[who].trait===0?4:0);
    const coverSkill=me(3,'power')+(p[3].trait===3?5:0);
    const contest=.75*(me(who,'power')+(p[who].trait===3?5:0))+.25*coverSkill-threat.touch;
    const strength=choice===0?.8*trap+.35*contest+(system===0?7:0):choice===1?
      (contest+me(5,'power')-threat.touch)*.5+9-20*m.pressure:
      contest*.45+(lane===1?5:-8);
    m.pressure=choice===1?Math.min(2,m.pressure+1):0;
    const blocked=strength-attack-tough-(m.counter?10:0)-(system===2?6:0)+rng.int(-25,25)>=0;
    if(choice===1){tax(5,14);tax(who,11)}
    if(choice===0)tax(who,6);
    if(blocked){
      text=p[who].name+(choice===0?' 전방 차단, 역습 기회':' 수비 성공');
      counter=choice===0;
    }else{
      m.against++;
      if(threat.power-me(0,'power')-(p[0].trait===3?3:0)+rng.int(-27,27)+(choice===0?8:choice===2?(system===3?10:-4):m.pressure>1?8:0)+tough>5){
        end='goal';m.them++;text=threat.name+(choice===0?' 수비 뒷공간 돌파':' 슈팅 득점');
      }else{
        end='save';text=p[0].name+' 선방';
      }
    }
    next='attack';
  }
  const clip:Clip={phase,lane,at,aim:manual?aim:undefined,from:m.index,end,text,choice,goal:end==='goal',opp:m.opp,gap,cover,box,runner,strike};
  m.log.push({at,text,side:end==='goal'?phase==='defend'?'them':'us':undefined});
  m.phase=next;m.counter=counter;
  if(next==='box')return clip;
  if(phase==='defend'&&m.index===m.minutes.length-1&&counter&&m.minutes.length<=7){
    m.minutes.push(Math.max(91,at+1));
    m.pressure=0;
  }
  const cost=g.plan==='attack'?6:g.plan==='protect'?3:4;
  for(let i=0;i<11;i++)tax(i,i?cost:2);
  m.index++;
  if(m.index===m.minutes.length){
    finish(g);return clip;
  }
  // A side sitting deep cedes territory. Sustained pressure can win an
  // extra attack but leaves space on the break.
  if(phase==='box'&&end!=='goal'&&g.plan==='attack'&&rng.chance(.42)){
    m.phase='attack';m.counter=false;
  }else if(phase==='defend'&&!counter&&g.plan==='protect'&&rng.chance(.32)){
    m.phase='defend';
  }
  if(m.index===m.minutes.length-1&&m.us<m.them&&g.plan==='attack')m.phase='attack';
  return clip;
}

export function preview(g:Game){
  const o=g.clubs[g.live?.opp??g.fixtures[g.round].find(pair=>pair.includes(0))!.find(id=>id!==0)!];
  const wings=Math.round((o.players[8].pace+o.players[10].pace)/2);
  return {name:names[o.id],system:styles[(o.id+g.year-1)%4],strength:strength(o),scout:wings>o.players[9].power?'양쪽 측면이 빠른 팀이에요. 발 빠른 풀백을 선발로 넣어보세요.':
    '중앙 공격수가 강해요. 경합이 좋은 센터백을 준비하세요.'};
}
