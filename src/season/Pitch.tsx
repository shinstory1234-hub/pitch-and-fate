'use client';
import {useEffect,useRef} from 'react';
import {colors,type Game} from './league';
import {pose,type Body} from './motion';
import {read,type Clip} from './match';
import type {broadcast} from '@/components/football3d';
import css from './manager.module.css';

export function kit(opp:number){
  const c=colors[opp];
  return ['#0094be','#114dab','#3145ae','#235a8b','#4639d1','#6638ce'].includes(c)?'#f34545':c;
}
export function Pitch({game,clip,done,flat,fast,order}:{game:Game;clip?:Clip;done:()=>void;flat:boolean;fast:boolean;order:(i:number)=>void}){
  const live=game.live!;
  const prompt=read(game);
  const f=pose(game,undefined,0,0);
  const choose=!clip&&live.phase!=='defend';
  const canvas=useRef<HTMLCanvasElement>(null),svg=useRef<SVGSVGElement>(null);
  const away=kit(game.live!.opp);
  const active=useRef<{state:Game;film?:Clip;speed:boolean;reduced:boolean;rev:number;ended:boolean;done:()=>void}|null>(null);
  useEffect(()=>{
    active.current={state:game,film:clip,speed:fast,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
      rev:(active.current?.rev??0)+1,ended:false,done};
  },[game,clip,done,fast]);
  useEffect(()=>{
    const el=canvas.current!,overlay=svg.current!;
    let scene:ReturnType<typeof broadcast>|undefined;
    let released=false,id=0,start=0,last=0;
    const fallback=overlay.querySelector<SVGGElement>('[data-flat]')!;
    const pitch=fallback.querySelector<SVGGElement>('[data-pitch]')!;
    const units=fallback.querySelectorAll<SVGGElement>('[data-unit]');
    const route=overlay.querySelector<SVGPathElement>('[data-route]')!;
    const tag=overlay.querySelector<SVGGElement>('[data-tag]')!;
    const ball=overlay.querySelector<SVGCircleElement>('[data-ball]')!;
    function lost(){
      scene?.dispose();scene=undefined;el.hidden=true;fallback.style.display='';
    }
    let previous: typeof active.current=active.current,lastFrame=-1000;
    el.hidden=true;fallback.style.display="";
    id=requestAnimationFrame(loop);
    el.addEventListener('webglcontextlost',lost);
    if(!flat)import('@/components/football3d').then(({broadcast})=>{
      if(released)return;
      el.hidden=false;scene=broadcast(el,colors[0],away);if(active.current)scene.draw(pose(active.current.state,active.current.film,0,0));lastFrame=-1000;
      fallback.style.display='none';
    }).catch(()=>{if(!released)lost()});
    return ()=>{released=true;cancelAnimationFrame(id);el.removeEventListener('webglcontextlost',lost);scene?.dispose()};
    // Keep the WebGL context across possessions. The active drawing
    // callback is installed by the animation effect.
    function draw(now:number){
      const config=active.current;
      if(!config)return;
      if(last!==config.rev){start=now;last=config.rev}
      const {state,film,speed,reduced,done}=config;
      const seconds=(now-start)/1000;
      const duration=(film?.phase==='box'?2.1:1.7)*(speed?.48:1);
      const t=film?Math.min(1,seconds/duration):0;
      const f=pose(state,film,t,reduced?0:seconds);
      const scale=620/f.width;
      const x=(v:number)=>310+(v-f.cx)*scale;
      const y=(v:number,h=0)=>200+(.74*v-h*.6726)*scale;
      const translate=(b:Body)=>'translate('+x(b.x)+' '+y(b.z,b.y)+')';
      if(scene)scene.draw(f);
      else{
        pitch.setAttribute('transform','translate('+x(0)+' 200) scale('+scale+' '+scale*.74+')');
        units.forEach((node,i)=>node.setAttribute('transform',translate(f.bodies[i])));
      }
      if(!film){
        const p=f.bodies[f.focus], [ax,az,bx,bz]=f.line;
        const ty=y(p.z,3.1);
        tag.setAttribute('transform','translate('+x(p.x)+' '+Math.max(21,ty-8)+')');
        tag.querySelector('text')!.textContent=f.name;
        route.setAttribute('d','M'+x(ax)+' '+y(az)+' L'+x(bx)+' '+y(bz));
      }
      ball.setAttribute('cx',String(x(f.ball.x)));ball.setAttribute('cy',String(y(f.ball.z,f.ball.y+.48)));
      if(film&&seconds>=duration+(film.goal?(speed?.45:.82):0)&&!config.ended){
        config.ended=true;done();
      }
    }
    // Canvas is drawn through an event-local callback, so renderer and
    // React state transitions are independent.
    function loop(now:number){
      if(released)return;
      const current=active.current;
      if(current&&current!==previous){previous=current;lastFrame=-1000}
      if(current&&!current.ended&&(!current.reduced||current.film||lastFrame===-1000)&&now-lastFrame>=32){
        draw(now);lastFrame=now;
      }
      id=requestAnimationFrame(loop);
    }
  },[flat,away]);
  return <div className={css.pitch}>
    <canvas ref={canvas} key={String(flat)} aria-hidden="true"/>
    <svg ref={svg} viewBox="0 0 620 400" role="img" aria-label="인천은 파란색 유니폼, 오른쪽 골문으로 공격">
      <defs>
        <marker id="arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#ffed85"/></marker>
      </defs>
      <g data-flat="">
        <rect width="620" height="400" fill="#1e494c"/>
        <g data-pitch="">
          <rect x="-27" y="-19" width="54" height="38" fill="#328957"/>
          {Array.from({length:6},(_,i)=><rect key={i} x={-24+8*i} y="-15.5" width="4" height="31" fill="#3b955d"/>)}
          <g stroke="#ebf9e6" fill="none" strokeWidth=".16">
            <rect x="-24" y="-15.5" width="48" height="31"/>
            <path d="M0 -15.5V15.5"/>
            <circle r="4.2"/>
            {[-1,1].map(i=><path key={i} transform={'scale('+i+' 1)'} d="M24 -9H16V9H24M24 -4H21V4H24M24 -2.5H25.5V2.5H24"/>)}
          </g>
        </g>
        {Array.from({length:22},(_,i)=><g key={i} data-unit=""><circle cy="3" r="12" opacity=".16"/>
          <circle r="11" stroke="white" strokeWidth="2" fill={i%11===0?'#ef9719':i<11?colors[0]:away}/></g>)}
      </g>
      <g style={{display:clip?'none':''}}>
        <path data-route="" style={{display:prompt.intro||live.phase==='defend'?'':'none'}} fill="none" stroke="#ffed85" strokeWidth="4" strokeDasharray="9 6" markerEnd="url(#arrow)"/>
        <g data-tag="" style={{display:choose?'none':''}}><rect x="-40" y="-17" width="80" height="32" rx="9" fill="#ffed85"/>
          <text textAnchor="middle" y="6" fill="#142337" fontSize="20" fontWeight="750"/></g>
      </g>
      <circle data-ball="" fill="#fff" stroke="#0c2c47" strokeWidth="2.1" r="6.7"/>
    </svg>
    {choose&&prompt.orders.map(({who,title},i)=>{
      const p=f.bodies[who];
      const x=50+100*(p.x-f.cx)/f.width;
      const y=50+155*(p.z*.74-1.2)/f.width;
      return <button id={'pitch-'+i} key={i} className={css.spot} data-hero={prompt.intro&&who===8}
        aria-label={game.clubs[0].players[who].name+' '+title} onClick={()=>order(i)}
        style={{left:x+'%',top:y+'%'}}>
        <span>{prompt.intro&&who===8?game.clubs[0].players[who].name:[1,3,4,5,2,6,8,10,11,9,7][who]}</span>
      </button>
    })}
    {clip?.goal&&<div className={css.goal} style={{animationDelay:(clip.phase==='box'?2.03:1.61)*(fast?.48:1)+'s'}}>
      <strong>{clip.phase==='defend'?'실점':'골!'}</strong><span>{clip.text}</span>
    </div>}
    {clip&&<button className={css.skip} onClick={done}>건너뛰기</button>}
  </div>
}
