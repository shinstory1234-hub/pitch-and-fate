'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { makePitchDots } from '@/engine/clutchEngine';
import type { MatchPitchDot, PositionGroup } from '@/engine/types';
import type { SceneData, attach } from './football3d';
import { MiniPitch } from './MiniPitch';
import styles from './PitchView.module.css';

type Status = 'loading' | 'ready' | 'flat';
type Scene = ReturnType<typeof attach>;

function Surface({data, status, onStatus, label}:{
  data:SceneData;status:Status;onStatus:(s:Status)=>void;label:string;
}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const handle=useRef<Scene|null>(null);
  const latest=useRef(data);
  const pointer=useRef<{x:number;y:number;t:number;id:number}|null>(null);
  const drag=useRef(false);
  useEffect(()=>{
    latest.current=data;
    handle.current?.update(data);
  },[data]);
  useEffect(()=>{
    const target=canvas.current!;
    let active=true;
    function lost() {
      if(!active)return;
      active=false;
      handle.current?.dispose();
      handle.current=null;
      onStatus('flat');
    }
    target.addEventListener('webglcontextlost',lost);
    import('./football3d').then(({attach})=>{
      if(!active)return;
      handle.current=attach(target,latest.current);
      onStatus('ready');
    }).catch(lost);
    return ()=>{
      active=false;
      target.removeEventListener('webglcontextlost',lost);
      handle.current?.dispose();
      handle.current=null;
    };
  },[onStatus]);
  const isBall=data.kind==='ball';
  return <canvas ref={canvas} aria-label={label} className={styles.surface}
    aria-hidden={status!=='ready'} tabIndex={!isBall&&status==='ready'?0:-1}
    style={{opacity:status==='ready'?1:0}}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      pointer.current={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId};
      drag.current=false;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const prev=pointer.current;
      if(!prev||prev.id!==e.pointerId)return;
      const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
      if(!drag.current && Math.hypot(dx,dy)<5)return;
      drag.current=true;
      const scale=(isBall?2.8:4.8)/e.currentTarget.clientWidth;
      const angle=(isBall?dx:-dx)*scale;
      handle.current?.rotate(angle,dy*scale,angle*420/Math.max(12,e.timeStamp-prev.t));
      pointer.current={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId};
    }}
    onLostPointerCapture={()=>{pointer.current=null}}
    onClick={e=>{if(drag.current){e.stopPropagation();drag.current=false}}}
    onKeyDown={e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        handle.current?.rotate(e.key==='ArrowLeft'?-.26:.26,0,0);
      }
    }}
  />;
}

export function PitchView({dots,team,away}:{dots:MatchPitchDot[];team:string;away:string}) {
  const [status,setStatus]=useState<Status>('loading');
  const [flat,setFlat]=useState(false);
  const [wide,setWide]=useState(false);
  const scene=useMemo<SceneData>(()=>({kind:'pitch',dots,team,away,wide}),[dots,team,away,wide]);
  return <div className={styles.view}>
    <div className={styles.field}>
      {(flat||status!=='ready') && <MiniPitch dots={dots} playerColor={team} opponentColor={away}/>}
      {status!=='flat' && <div hidden={flat} className={styles.layer}>
        <Surface data={scene} status={status} onStatus={setStatus} label="3D 전술판. 좌우로 끌거나 방향키로 회전"/>
      </div>}
    </div>
    {status==='ready' && <div className={styles.controls}>
      {!flat && <button aria-label={wide?'선수 중심 보기':'전체 경기장 보기'} onClick={()=>setWide(!wide)}>
        {wide?<Minimize2 size={15}/>:<Maximize2 size={15}/>}
      </button>}
      <button onClick={()=>setFlat(!flat)} aria-label={flat?'3D 전술판 보기':'2D 전술판 보기'}>{flat?'3D':'2D'}</button>
    </div>}
  </div>;
}

const kits={FW:'#1657d9',MF:'#ce5422',DF:'#087c77',GK:'#ed6e19'};
const drills={
  FW:['68분 역습','88분 마무리'],
  MF:['68분 공격 전개','88분 결정적 패스'],
  DF:['68분 역습 차단','88분 코너킥'],
  GK:['68분 일대일','88분 페널티킥'],
};

export function StadiumPreview({group,name}:{group:PositionGroup;name:string}) {
  const [status,setStatus]=useState<Status>('loading');
  const [open,setOpen]=useState(false);
  const [turn,setTurn]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const data=useMemo<SceneData>(()=>({kind:'ball',color:kits[group]}),[group]);
  const dots=useMemo(()=>makePitchDots(group,turn+1),[group,turn]);
  return <>
    <button id="btn-stadium" className={styles.preview} aria-haspopup="dialog" aria-label="경기장 미리보기"
      onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}
      onClick={()=>{setOpen(true);dialog.current?.showModal()}}>
      <span className={styles.ball}>
        {status!=='ready' && <i className="sport" style={{backgroundPosition:'50% 100%'}}/>}
        {status!=='flat' && <Surface data={data} status={status} onStatus={setStatus} label="회전하는 축구공"/>}
      </span>
      <span>{status==='ready'?'3D 경기장':'경기장'}</span>
    </button>
    <dialog className={styles.dialog} aria-labelledby="pitch-heading" ref={dialog}
      onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}
      onClose={()=>{setOpen(false);setTurn(0)}}>
      <div className={styles.header}>
        <h2 id="pitch-heading">{name}의 경기장</h2>
        <button aria-label="경기장 닫기" onClick={()=>dialog.current?.close()}><X size={22}/></button>
      </div>
      {open && <PitchView dots={dots} team={kits[group]} away={group==='FW'?'#da2a40':'#153fbb'}/>}
      <div className={styles.notes}>
        <span>포지션 미리보기</span>
        {status==='ready'&&<span>좌우로 돌려보세요</span>}
      </div>
      <div className="plan-tabs">
        {drills[group].map((title,i)=><button key={title} aria-pressed={turn===i} onClick={()=>setTurn(i)}>{title}</button>)}
      </div>
    </dialog>
  </>;
}
