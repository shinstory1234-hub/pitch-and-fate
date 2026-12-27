'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import { ArrowRight, FastForward } from 'lucide-react';
import type {CareerState} from '@/engine/types';
import {animate,clampX,defending,formation,judge,setup,trialInfo} from '@/engine/duel';
import type {Attempt,Play,Situation,Verdict} from '@/engine/duel';
import type {liveStadium} from './football3d';
import css from './DuelBoard.module.css';

const help={
  SHOT:'골키퍼를 피해 골문 안을 눌러 슛하세요',
  PASS:'뛰는 동료보다 한발 앞을 눌러 패스하세요',
  CUT:'패스가 출발하면 차단할 지점을 누르세요',
  SAVE:'공이 날아오면 막을 쪽을 누르세요',
};
const actors=['me','keeper','runner','back','ball'] as const;
type VerdictData={attempt:Attempt;result:Verdict};
type Controls={aim:(x:number)=>void;fire:(x?:number)=>void;start:()=>void};
type Stage='ready'|'incoming'|'playing'|'review';

export function DuelBoard({s,onPlay,onSkip,onTactics}:{
  s:CareerState;onPlay:(a:Attempt)=>void;onSkip:()=>void;onTactics?:()=>void;
}){
  const match=s.activeClutchMatch;
  const trial=s.trial;
  const club=s.clubs[s.contract.clubId];
  const round=match?.currentTurnIndex??trial?.round??0;
  const [move,setMove]=useState<Play>();
  const [special,setSpecial]=useState(false);
  const d=useMemo(()=>setup(s,match,round,move,special),[s,match,round,move,special]);
  const [stage,setStage]=useState<Stage>('ready');
  const [summary,setSummary]=useState<VerdictData>();
  const [flat,setFlat]=useState(false);
  const [slow,setSlow]=useState(false);
  const controls=useRef<Controls|null>(null);
  const [paused,setPaused]=useState(false);
  const defence=defending(d.kind);
  const {score,rival}=trialInfo(s);
  const latest=match?.outcomes.at(-1);
  const team=match?.isInternational?'#e82e4b':club.primaryColor;
  const away=match?.opponentColor??'#ef4c3f';
  const gain=summary?.result.hit?1:0;
  const scored=summary&&(!defence||d.penalty)?gain:0;
  const conceded=summary&&(defence||d.penalty)?1-gain:0;
  const tie=match&&!d.penalty&&(match.isAsianGamesFinal||match.stageLabel.includes('컵 결승'))&&match.scoreFor+scored===match.scoreAgainst+conceded;
  const next=match?round+1===match.turns.length?tie?'승부차기':'경기 결과':'다음 장면':round===2?'선발 결과':'다음 플레이';
  return <section className={css.wrap}>
    <div className={css.head}>
      <strong>{match?.stageLabel??'청백전'}</strong>
      {stage==='ready'&&(match||!round)&&<button id={match?'btn-quick-sim-clutch':'skip-trial'} onClick={onSkip}>
        <FastForward size={15}/>{match?'바로 결과':'건너뛰기'}</button>}
    </div>
    {match?<div className={css.score}>
      <span>{match.isInternational?'대한민국 U23':club.name}</span>
      <b>{match.scoreFor+scored} : {match.scoreAgainst+conceded}<small>{d.penalty?'승부차기':match.turns[round].minute+'분'}</small></b>
      <span>{match.opponentName}</span>
    </div>:<div className={css.trial}>
      <h2>선발 한 자리, 경쟁자는 {rival}</h2>
      <div>세 번 중 두 번 성공하면 선발 기회가 2회 늘어요</div>
      <div className={css.progress} aria-label={score+gain+'회 성공'}>
        {[0,1,2].map(i=><i key={i} data-state={i<round?(trial?.results?.[i]?'win':'lose'):i===round?(summary?(gain?'win':'lose'):'now'):''}/>)}
      </div>
    </div>}
    {match&&<div className={css.context}>
      {latest&&!d.penalty?latest.minute+'분 '+latest.headline+'　':null}
      {d.penalty?'성공하면 우승, 실패하면 준우승이에요':d.special?(defence?'공을 차기 전에 궤적이 보여요. 경기당 한 번 쓸 수 있어요':'수비수 위로 띄워요. 공이 더 늦게 도착해요'):d.repeated?'같은 공격을 예상해 상대가 더 빨리 움직여요':
        match.opener?'오늘 활약에 따라 전반기 출전 기회가 달라져요':
        (club.leagueId==='kr_d2'||club.leagueId==='eu_championship')&&!match.isInternational?'리그 2위까지 1부로 승격해요':
        match.isAsianGamesFinal?'이기면 금메달과 병역 특례를 얻어요':
        match.stageLabel.includes('컵 결승')?'이기면 우승컵을 들어요':match.scoreFor<match.scoreAgainst?'한 골이 더 필요해요':
        match.scoreFor>match.scoreAgainst?'리드를 지켜야 해요':'한 골로 앞설 수 있어요'}
    </div>}
    <div className={css.tools}>
      <strong>{!match&&<em>{round+1}/3</em>}{d.title}</strong>
      {d.available&&<button className={css.skill} id="skill" disabled={stage!=='ready'} aria-pressed={special}
        onClick={()=>setSpecial(!special)}>{defence?'경로 예측':d.kind==='PASS'?'로빙 패스':'칩슛'}</button>}
      {d.flexible&&<div className={css.tabs}>
        {(['SHOT','PASS'] as const).map(k=><button key={k} disabled={stage!=='ready'} aria-pressed={d.kind===k}
          onClick={()=>{if(d.kind!==k)setMove(k)}}>{k==='SHOT'?'직접 슛':'패스'}</button>)}
      </div>}
    </div>
    <Field key={d.kind+String(flat)+String(special)} d={d} team={team} away={away} flat={flat} slow={slow} paused={paused} stage={stage}
      controlRef={controls} setStage={setStage} finish={setSummary}/>
    {summary?<div aria-live="polite" className={css.report}>
      <strong data-hit={summary.result.hit}>{summary.result.title}</strong>
      <p>{summary.result.reason}</p>
      <button id="next-play" className="btn btn-primary btn-lg btn-block" onClick={()=>onPlay(summary.attempt)}>
        {next} <ArrowRight size={19}/>
      </button>
    </div>:<>
      <div className={css.hint} aria-live="polite">{stage==='playing'?'':stage==='incoming'?'지금 막을 곳을 누르세요':help[d.kind]}</div>
      {defence&&stage==='ready'&&<button className="btn btn-primary btn-lg btn-block" id="face-shot" onClick={()=>controls.current?.start()}>
        {d.kind==='SAVE'?'슈팅 받기':'수비 시작'}
      </button>}
      {(!defence||stage==='incoming')&&<div className={css.keys}>
        {[-15,0,15].map((x,i)=><button key={i} disabled={stage==='playing'} onClick={()=>controls.current?.fire(x)}
          id={'lane-'+i}>{['왼쪽','중앙','오른쪽'][i]}</button>)}
      </div>}
      <div className={css.bottom}>
        {stage==='ready'&&<>
          <button aria-pressed={slow} onClick={()=>setSlow(!slow)}>느리게</button>
          {!defence&&<button aria-pressed={paused} onClick={()=>setPaused(!paused)}>{paused?'계속':'잠시 멈춤'}</button>}
          <button onClick={()=>setFlat(!flat)}>{flat?'3D 보기':'2D 보기'}</button>
          {onTactics&&!d.penalty&&<button id="tactical" onClick={onTactics}>전술로 지시</button>}
        </>}
      </div>
    </>}
  </section>
}

function Field({d,team,away,flat,slow,paused,stage,controlRef,setStage,finish}:{
  d:Situation;team:string;away:string;flat:boolean;slow:boolean;paused:boolean;stage:Stage;
  controlRef:React.RefObject<Controls|null>; setStage:(s:Stage)=>void;finish:(v:VerdictData)=>void;
}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const overlay=useRef<SVGSVGElement>(null);
  const fallback=useRef<SVGGElement>(null);
  const target=useRef<SVGGElement>(null);
  const path=useRef<SVGLineElement>(null);
  const [reduced]=useState(()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const defence=defending(d.kind);
  const flags=useRef({paused,slow});
  useEffect(()=>{flags.current={paused,slow}},[paused,slow]);

  useEffect(()=>{
    const el=canvas.current!,svg=overlay.current!,sprites=fallback.current!;
    let disposed=false;
    let renderer:ReturnType<typeof liveStadium>|undefined;
    let frame=formation(d,0);
    const nodes=actors.map(id=>sprites.querySelector<SVGGElement>('[data-id='+id+']')!);
    function draw(){
      if(renderer)renderer.draw(frame);
      else actors.forEach((id,i)=>{
        const p=frame[id];
        nodes[i].setAttribute('transform','translate('+p.x+' '+(p.y-(p.lift??0))+')');
      });
    }
    function lost(){
      el.hidden=true;sprites.style.display='';renderer?.dispose();renderer=undefined;draw();
    }
    el.addEventListener('webglcontextlost',lost);
    el.hidden=true;sprites.style.display='';
    if(!flat)import('./football3d').then(({liveStadium})=>{
      if(disposed)return;
      // A canvas hidden with display:none has no drawable size.
      el.hidden=false;
      renderer=liveStadium(el,team,away,defence,d.kind==='SAVE');
      draw();sprites.style.display='none';
    }).catch(()=>{if(!disposed)lost()});
    let aim=0,clock=0,release=0,last=0,id=0,active=true;
    let phase:Stage='ready';
    let pending:VerdictData|undefined;
    let showAim=false;
    function marker(x:number,visible=true) {
      aim=clampX(x);
      target.current!.setAttribute('transform','translate('+aim+' '+d.line+')');
      target.current!.style.visibility=visible?'visible':'hidden';
      path.current!.setAttribute('x2',String(aim));
      path.current!.style.visibility=visible?'visible':'hidden';
    }
    marker(0,false);
    function start(){
      if(phase!=='ready'||!defence)return;
      release=clock;phase='incoming';setStage(phase);
    }
    function fire(x=aim){
      if(defence?phase!=='incoming':phase!=='ready')return;
      if(!defence)release=clock;
      const attempt={time:release,aim:clampX(x),reaction:clock-release,move:d.kind,special:d.special};
      pending={attempt,result:judge(d,attempt)};
      phase='playing';setStage(phase);marker(x,false);
    }
    controlRef.current={aim:x=>{if(phase==='ready'&&!defence){showAim=true;marker(x)}},start,fire};
    function key(e:KeyboardEvent){
      if(!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;
      e.preventDefault();
      if(e.repeat)return;
      if(e.key.startsWith('Arrow')){
        const x=e.key==='ArrowLeft'?-15:15;
        if(phase==='incoming')fire(x);else controlRef.current?.aim(x);
      }else if(defence&&phase==='ready')start();else fire();
    }
    function loop(t:number){
      id=requestAnimationFrame(loop);
      const dt=last?Math.min((t-last)*.001,.09):0;last=t;
      if(!active||document.hidden||phase==='review')return;
      if(phase==='ready'&&(defence||flags.current.paused))return;
      clock+=dt*(flags.current.slow||reduced?.52:1);
      const elapsed=clock-release;
      if(phase==='incoming'&&elapsed>d.flight)fire(0);
      if(pending){
        frame=animate(d,pending.attempt,elapsed,pending.result);
        if(elapsed>pending.result.duration+(d.kind==='PASS'&&pending.result.hit?.75:.40)){
          phase='review';setStage(phase);finish(pending);
          cancelAnimationFrame(id);
        }
      }else if(phase==='incoming'){
        frame=animate(d,{time:release,aim:0,reaction:Infinity},elapsed,{hit:false,title:'',reason:'',end:d.goal,duration:d.flight});
      }else frame=formation(d,clock);
      draw();
    }
    const io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting});
    io.observe(svg);
    function cancel(){if(showAim&&phase==='ready'){marker(0,false);showAim=false}}
    svg.addEventListener('keydown',key);svg.addEventListener('pointercancel',cancel);
    draw();id=requestAnimationFrame(loop);
    return ()=>{
      disposed=true;controlRef.current=null;io.disconnect();cancelAnimationFrame(id);
      el.removeEventListener('webglcontextlost',lost);
      svg.removeEventListener('keydown',key);svg.removeEventListener('pointercancel',cancel);
      renderer?.dispose();
    };
  },[d,defence,team,away,flat,reduced,controlRef,finish,setStage]);

  function xOf(e:React.PointerEvent<SVGSVGElement>){
    const r=e.currentTarget.getBoundingClientRect();
    return 100*((e.clientX-r.left)/r.width-.5);
  }
  return <div className={css.field}>
    <canvas ref={canvas} aria-hidden="true"/>
    <svg ref={overlay} viewBox="-50 -22 100 84" tabIndex={0} role="application" aria-label={help[d.kind]}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        if(defence)controlRef.current?.fire(xOf(e));else controlRef.current?.aim(xOf(e));
      }}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))controlRef.current?.aim(xOf(e))}}
      onPointerUp={e=>{if(!defence&&e.currentTarget.hasPointerCapture(e.pointerId))controlRef.current?.fire(xOf(e))}}>
      <g ref={fallback}>
        <rect x="-50" y="-22" width="100" height="84" fill="#36935e"/>
        {[0,1,2,3].map(i=><rect key={i} x="-50" y={i*18-2} width="100" height="9" fill="#41a969"/>)}
        <path d="M-21 0V-10H21V0 M-50 0H50 M-35 0V14H35V0 M-50 44H50" stroke="white" fill="none" strokeWidth=".6"/>
        {actors.map(id=><g key={id} data-id={id}>
          <circle r={id==='ball'?2.4:4.2} fill={id==='ball'?'white':id==='me'||(id==='runner'&&!defence)||(id==='keeper'&&defence)?team:away}
            stroke={id==='ball'?'#183048':id==='me'?'#ffe252':'white'} strokeWidth=".85"/>
          <text fill={id==='ball'?'#182d4c':'white'} fontSize="3.6" fontWeight="bold" textAnchor="middle" y="1.3">{id==='ball'?'●':id==='me'?'나':id==='keeper'?'GK':id==='runner'&&!defence?'FW':''}</text>
        </g>)}
      </g>
      {defence&&d.special&&stage==='ready'&&<line x1={d.origin.x} y1={d.origin.y} x2={d.goal.x} y2="0" stroke="#fff761" strokeDasharray="2 1" strokeWidth=".8"/>}
      {stage==='ready'&&!defence&&<>
        <path d={d.kind==='SHOT'?'M-19 0H19':'M-38 17H38'} stroke="#fff" strokeWidth=".72" strokeDasharray="1.5 1" opacity=".86"/>
        <circle cx={d.origin.x} cy={d.origin.y} r="4" stroke="#fff" fill="none" strokeWidth=".48" opacity=".84"/>
      </>}
      <line ref={path} x1={d.origin.x} y1={d.origin.y} y2={d.line} stroke="#fff" strokeDasharray="1.6 1" strokeWidth=".67" visibility="hidden"/>
      <g ref={target} visibility="hidden">
        <circle r="3" stroke="white" strokeWidth=".7" fill="#256fee99"/>
        <circle r=".9" fill="white"/>
      </g>
    </svg>
  </div>
}

// Free play is deliberately isolated from career saves.
export function Warmup({create}:{create:(seed:number)=>CareerState}){
  const [run,setRun]=useState(0);
  const [best,setBest]=useState(0);
  const [index,setIndex]=useState(0);
  const [stage,setStage]=useState<Stage>('ready');
  const [summary,setSummary]=useState<VerdictData>();
  const controls=useRef<Controls|null>(null);
  const [make]=useState(()=>create);
  const [s,setPlayer]=useState<CareerState>();
  useEffect(()=>{
    const id=requestAnimationFrame(()=>setPlayer(make(crypto.getRandomValues(new Uint32Array(1))[0])));
    return ()=>cancelAnimationFrame(id);
  },[make]);
  const d=useMemo(()=>{
    if(!s)return;
    const play=setup({...s,seed:s.seed+index},undefined,0);
    return {...play,wall:play.wall||(play.kind==='SHOT'&&run>0),speed:play.speed*Math.min(1.8,1+run*.16),
      flight:play.flight/Math.min(1.65,1+run*.12)};
  },[s,index,run]);
  if(!s||!d)return <div className={css.placeholder}/>;
  const streak=summary?summary.result.hit?run+1:0:run;
  const title={SHOT:'연속 골',PASS:'연속 도움',SAVE:'연속 선방',CUT:'연속 차단'}[d.kind];
  function retry(){
    setIndex(index+1);setRun(streak);setBest(Math.max(streak,run,best));setStage('ready');setSummary(undefined);
  }
  return <div className={css.warmup}>
    <div className={css.tools}>
      <strong>{s.name}　{title} <em>{streak}</em></strong>
      <span>최고 {Math.max(best,run,streak)}회</span>
    </div>
    <Field key={index} d={d} team="#155bf5" away="#da3138" flat={false} slow={false} paused={false} stage={stage}
      controlRef={controls} setStage={setStage} finish={setSummary}/>
    <div className={css.try} aria-live="polite">
      {summary?<><strong>{summary.result.title}</strong>
      <button className="btn btn-amber" id="retry" onClick={retry}>{summary.result.hit?'다음 도전':'다시 하기'}</button></>:
       defending(d.kind)&&stage==='ready'?<><span>{d.kind==='SAVE'?'공이 오면 막을 쪽을 눌러요':'공이 오면 가로챌 곳을 눌러요'}</span>
       <button id="warmup-start" className="btn btn-amber" onClick={()=>controls.current?.start()}>시작</button></>:
       <span>{stage==='incoming'?'지금 막을 곳을 누르세요':stage==='playing'?'':help[d.kind]}</span>}
    </div>
  </div>
}
