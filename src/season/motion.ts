import type {Game} from './league';
import {read,type Clip} from './match';

export type Body={x:number;z:number;y:number;angle:number;step:number;dive:number;kick:number};
export type Shot={bodies:Body[];cx:number;width:number;focus:number;target:number;ball:Body;line:number[];name:string};
const spot=(x:number,z:number):Body=>({x,z,y:0,angle:0,step:0,dive:0,kick:0});
const blend=(x:number)=>Math.max(0,Math.min(1,x));
const mix=(a:number,b:number,t:number)=>a+(b-a)*blend(t);
const run=(a:Body,b:Body,t:number)=>spot(mix(a.x,b.x,t),mix(a.z,b.z,t));
export function pose(g:Game,film:Clip|undefined,progress:number,idle:number):Shot{
  const m=g.live!;
  const {phase}=m, {gap,danger,cover,runner,strike,box}=read(g);
  const attack=phase!=='defend',inBox=phase==='box',dir=attack?1:-1;
  const lane=film?.lane??(inBox?m.lane:attack?gap:danger);
  const front=attack?0:11,defence=11-front;
  const t=blend(progress);
  const bodies=Array.from({length:22},()=>spot(0,0));
  const positions=[[ -22,0],[-3,-12],[-9,-4],[-9,4],[-3,12],[-1,0],[3,-6],[5,2],[9,-10],[10,-1],[8,10]];
  const wall=[[22.3,0],[13,-10],[15,-3],[15,3],[13,10],[10,5],[7,-5],[1,-2],[-6,-11],[-6,0],[-6,11]];
  for(let i=0;i<11;i++){
    const [x,z]=positions[i], [a,b]=wall[i];
    bodies[front+i]=spot((x+(g.plan==='attack'?2:g.plan==='protect'?-2:0))*dir,z);
    bodies[defence+i]=spot(a*dir,b);
  }
  const mark=[1,2,4][lane]+defence;
  if(attack){
    const open=bodies[defence+[1,2,4][gap]];
    open.x=4.5;open.z=gap===1?-11:(gap-1)*12.8;
    if(gap===1)bodies[defence+3].z=8;
    bodies[defence+5]=spot(12,(cover-1)*7.5+1);
  }else{
    bodies[front+7]=spot(-6,2);
    bodies[mark].x=-13.4;
    bodies[front+8+danger]=spot(-10.7,(danger-1)*9);
  }
  const owner=inBox?runner:front+7,receiver=front+8+lane;
  const destination=spot(17.4*dir,(lane-1)*7.4);
  if(inBox){
    bodies[owner]=destination;
    bodies[strike]=spot(16.8,lane===2?-3.6:3.6);
    bodies[7]=spot(12,0);
    bodies[defence]=spot(box===2?19.7:22.8,box===0?(lane===0?-1.8:1.8):0);
    bodies[defence+2]=spot(19,box===1?bodies[strike].z:-4.5);
    bodies[defence+3]=spot(16,box===2?5.8:box===1?-5.3:1);
    bodies[defence+5].x=10;
    if(m.corner){
      bodies[8]=spot(22.7,-13.6);bodies[9]=spot(21,-3.2);bodies[2]=spot(20,4.3);
      bodies[7]=spot(14,0);bodies[defence+3]=spot(18,2);
    }
    for(let i=1;i<=6;i++)if(!m.corner||i!==2)bodies[i].x+=4;
  }
  const focus=m.corner?[2,9,7][box]:attack?inBox?owner:8+gap:mark;
  const target=m.corner?focus:attack?inBox?[strike,runner,7][box]:8+gap:front+8+lane;
  const start=spot(bodies[owner].x+.8*dir,bodies[owner].z+.68);
  let ball={...start};
  const line=[start.x,start.z,inBox?(box===1?23:bodies[target].x):destination.x,inBox?(box===1?1:bodies[target].z):destination.z];
  const move=(id:number,to:Body,u:number)=>{
    const before=bodies[id];
    bodies[id]=run(before,to,u);
    if(u>0&&u<1)bodies[id].step=Math.sin(t*35+id);
  };
  const pass=(a:Body,b:Body,u:number,height:number)=>{
    ball=run(a,b,u);ball.y=4*height*blend(u)*(1-blend(u));
  };
  if(film){
    const miss=film.end==='block';
    for(let i=1;i<22;i++){
      if([owner,receiver,mark,defence,front,strike,7].includes(i))continue;
      const p=bodies[i];
      move(i,spot(Math.max(-22,Math.min(22,p.x+dir*(i%3+1.6))),p.z*.76),t);
    }
    let shooter=receiver,launch=destination,hit=.63;
    if(inBox){
      shooter=m.corner?[9,2,7][film.choice]:[runner,strike,7][film.choice];
      hit=film.choice===0&&!m.corner?.25:.61;
      launch=film.choice===0&&!m.corner?start:spot(bodies[shooter].x+.65,bodies[shooter].z*.62);
      if(film.choice!==0||m.corner){
        move(shooter,launch,t/.65);
        pass(start,launch,t/.57,m.corner?2.6:film.choice===1?1.2:.3);
      }
      if(miss)move(defence+2,launch,t/.6);
    }else{
      const goal=miss?run(start,destination,.74):destination;
      move(receiver,goal,t/.66);
      const defender=film.phase==='defend'&&film.choice===1?5:mark;
      move(defender,miss?goal:spot(destination.x-dir*2.7,destination.z+1.9),t/.67);
      pass(start,goal,(t-.09)/.53,.84);
    }
    bodies[owner].kick=Math.sin(blend(t/.3)*Math.PI);
    if(!miss&&film.end!=='break'&&t>=hit){
      const corner=film.aim===undefined?(lane===2?-1:1):(film.aim<50?-1:1);
      const targetZ=film.aim===undefined?corner*1.53:(film.aim-50)*.058;
      const goal=spot((film.end==='save'?22.2:24.6)*dir,film.end==='wide'?corner*3.65:targetZ);
      const u=(t-hit)/(.95-hit);
      bodies[shooter].kick=Math.sin(blend(u*2.6)*Math.PI);
      pass(launch,goal,u,.96);
      const keeper=bodies[defence];
      keeper.z=mix(keeper.z,film.goal?corner*-.36:targetZ*.86,u);
      keeper.x=mix(keeper.x,22.6*dir,u);
      keeper.dive=corner*blend(u*1.6);
      if(film.end==='save'&&u>1)ball.x-=dir*(u-1)*7;
    }
  }else{
    bodies.forEach((p,i)=>{
      if(i===owner)return;
      const f=Math.sin(idle*1.4+i);
      p.x+=f*.42;p.z+=Math.cos(idle*1.4+i)*.32;p.step=.25*Math.sin(idle*4+i);
    });
  }
  for(const b of bodies)b.angle=Math.atan2(ball.x-b.x,ball.z-b.z);
  bodies[owner].angle=dir*Math.PI/2;
  const width=inBox?32:43;
  const cx=inBox?13:6.3*dir;
  return {bodies,ball,focus,target,width:width-t*(inBox?6:8),cx:mix(cx,inBox?16:11*dir,t),line,name:g.clubs[0].players[focus].name};
}
