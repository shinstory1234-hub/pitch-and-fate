import type { Frame } from '@/engine/duel';
import * as T from 'three';
import type { MatchPitchDot } from '@/engine/types';

export type SceneData =
  | {kind:'ball'; color:string}
  | {kind:'pitch'; dots: MatchPitchDot[]; team:string; away:string; wide:boolean};

const v = (x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const white = '#ffffff';

// Truncate the icosahedron at one third of each edge. Its 12 vertices become
// pentagons and the original 20 faces become hexagons. Round off each panel
// independently, with the outermost ring inset to leave an actual seam.
function matchBall(accent:string,mini=false) {
  const ico=new T.IcosahedronGeometry(1,0);
  const vertices=ico.getAttribute('position');
  const caps=new Map<string,{axis:T.Vector3; ring:T.Vector3[]}>();
  const faces:T.Vector3[][]=[];
  for(let i=0;i<vertices.count;i+=3) {
    const points=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(vertices,i+j));
    const hex:T.Vector3[]=[];
    points.forEach((a,j)=>{
      const b=points[(j+1)%3];
      const cut=a.clone().lerp(b,1/3).normalize();
      hex.push(cut,b.clone().lerp(a,1/3).normalize());
      const key=a.toArray().join(',');
      if(!caps.has(key)) caps.set(key,{axis:a,ring:[]});
      caps.get(key)!.ring.push(cut);
    });
    faces.push(hex);
  }
  ico.dispose();
  for(const {axis,ring} of caps.values()) {
    const x=ring[0].clone().projectOnPlane(axis).normalize();
    const y=axis.clone().cross(x);
    const angle=(a:T.Vector3)=>Math.atan2(a.dot(y),a.dot(x));
    faces.push(ring.sort((a,b)=>angle(a)-angle(b)));
  }
  const positions:number[]=[], colors:number[]=[];
  for(const face of faces) {
    const center=face.reduce((o,p)=>o.add(p),v(0,0,0)).normalize();
    const panel=new T.Color(face.length===5?accent:'#f8fcff');
    const rim=new T.Color(face.length===5?'#071931':'#acbfd6');
    const rings=mini?[0,.62,1]:[0,.32,.61,.82,.9,.96,.988,1];
    const steps=mini?2:5;
    for(let j=0;j<face.length;j++) {
      const a=face[j],b=face[(j+1)%face.length];
      const point=(t:number,r:number)=>{
        const ray=a.clone().lerp(b,t).normalize();
        return center.clone().lerp(ray,r).normalize().multiplyScalar(1-.024*Math.pow(r,26));
      };
      for(let k=1;k<rings.length;k++){
        const r=rings[k], q=rings[k-1];
        const tint=mini?panel:r===1?new T.Color('#344660'):r>.9?rim:panel;
        for(let i=0;i<steps;i++){
          const p=point(i/steps,q), u=point(i/steps,r), w=point((i+1)/steps,r), z=point((i+1)/steps,q);
          for(const vertex of [p,u,w,p,w,z]) {
            positions.push(vertex.x,vertex.y,vertex.z);
            colors.push(tint.r,tint.g,tint.b);
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:25,specular:0x50575f}));
}

function paint(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const sheet=document.createElement('canvas');
  sheet.width=w;sheet.height=h;
  draw(sheet.getContext('2d')!);
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function grass() {
  return paint(1536,1024,c=>{
    const sx=1536/54,sy=1024/36;
    c.translate(768,512);c.scale(sx,sy);
    c.fillStyle='#238054';c.fillRect(-27,-18,54,36);
    for(let i=0;i<12;i++){
      c.fillStyle=i%2?'#51ae6a':'#46a563';c.fillRect(-24+i*4,-15.5,4,31);
    }
    let seed=70;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<54000;i++){
      c.fillStyle=i%2?'#0a62301c':'#d7ffa620';
      c.fillRect(rand()*54-27,rand()*36-18,.045,.115);
    }
    c.strokeStyle='#f5fff5';c.fillStyle='#f5fff5';c.lineWidth=.13;
    c.strokeRect(-24,-15.5,48,31);
    c.beginPath();c.moveTo(0,-15.5);c.lineTo(0,15.5);c.stroke();
    const circle=(x:number,y:number,r:number,solid=false)=>{
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(solid)c.fill();else c.stroke();
    };
    circle(0,0,4.2);circle(0,0,.16,true);
    for(const s of [-1,1]) {
      c.save();c.scale(s,1);
      c.strokeRect(16.4,-9.2,7.6,18.4);c.strokeRect(21.5,-4.2,2.5,8.4);circle(18.9,0,.15,true);
      c.beginPath();c.arc(18.9,0,4.2,Math.PI-.93,Math.PI+.93);c.stroke();
      for(const z of [-1,1]){
        c.save();c.scale(1,z);c.beginPath();c.arc(24,15.5,.63,Math.PI,1.5*Math.PI);c.stroke();c.restore();
      }
      c.restore();
    }
  });
}

function stadium(data:Extract<SceneData,{kind:'pitch'}>,live=false,manager=false) {
  const ground=new T.Group();
  const rigs=new Map<string,{root:T.Group;body:T.Group;legs:T.Group[];arms:T.Group[]}>();

  const sphere=new T.SphereGeometry(1,12,10),cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,12);
  const materials=new Map<string,T.MeshLambertMaterial>();
  function shape(parent:T.Object3D,geo:T.BufferGeometry,color:string,x:number,y:number,z:number,w:number,h:number,d:number) {
    if(!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}));
    const mesh=new T.Mesh(geo,materials.get(color));
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const turf=new T.Mesh(new T.PlaneGeometry(54,36),new T.MeshBasicMaterial({map:grass()}));
  turf.rotation.x=-Math.PI/2;
  ground.add(turf);
  shape(ground,cube,'#182d4a',0,-.78,0,59,1.5,41);

  const board=paint(1024,80,c=>{
    c.fillStyle='#16346d';c.fillRect(0,0,1024,80);
    c.fillStyle=white;c.font='italic bold 44px sans-serif';c.textAlign='center';
    c.fillText('PITCH & FATE',256,56);c.fillText('PITCH & FATE',768,56);
  });
  const sign=new T.MeshBasicMaterial({map:board});
  const seats=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),2400);
  const transform=new T.Matrix4();
  let count=0;
  const palette=['#3265a1','#417ccb','#254370','#c8e4ff','#2a5694','#79b3ea'];
  for(let i=0;i<4;i++) {
    const side=new T.Group(), length=i%2?36:54, dist=i%2?27:18;
    side.rotation.y=i*Math.PI/2;
    ground.add(side);
    for(let j=0;j<4;j++){
      const ad=new T.Mesh(new T.PlaneGeometry(length/4-.08,.94),sign);
      ad.position.set((j-1.5)*length/4,.47,-dist);side.add(ad);
    }
    for(let row=0;row<6;row++) {
      shape(side,cube,'#253a55',0,.32*row,-dist-.6-row*.92,length+row*1.8,1+row*.64,.95);
      const n=Math.floor(length+row*1.8);
      for(let j=-n;j<=n;j++) {
        if(Math.abs(j)%26<2)continue;
        const pos=v(j*.49,.72+row*.64,-dist-.7-row*.92).applyEuler(side.rotation);
        transform.makeScale(.4,.46,.44).setPosition(pos);
        seats.setMatrixAt(count,transform);
        seats.setColorAt(count++,new T.Color(palette[(Math.abs(j*19+row*43)+i)%palette.length]));
      }
    }
  }
  seats.count=count;ground.add(seats);

  const net=paint(128,128,c=>{
    c.strokeStyle='#ffffffa0';c.lineWidth=3;
    for(let i=0;i<128;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i,128);c.moveTo(0,i);c.lineTo(128,i);c.stroke()}
  });
  net.wrapS=net.wrapT=T.RepeatWrapping;net.repeat.set(2,1);
  const meshNet=new T.MeshBasicMaterial({map:net,transparent:true,depthWrite:false,side:T.DoubleSide});
  for(const s of [-1,1]){
    const goal=new T.Group();goal.position.x=s*24;goal.rotation.y=s*Math.PI/2;ground.add(goal);
    const back=new T.Mesh(new T.PlaneGeometry(5,1.93),meshNet);
    back.position.set(0,.93,1.08);back.rotation.x=-.28;goal.add(back);
    const roof=new T.Mesh(new T.PlaneGeometry(5,.84),meshNet);
    roof.position.set(0,1.84,.42);roof.rotation.x=Math.PI/2;goal.add(roof);
    shape(goal,cube,white,0,1.85,0,5.15,.14,.14);
    for(const z of [-1,1]){
      shape(goal,tube,white,z*2.5,.93,0,.08,1.86,.08);
      shape(goal,cube,white,z*2.5,1.84,.41,.07,.07,.82);
      shape(goal,cube,white,z*2.5,.92,1.1,.06,1.92,.06).rotation.x=-.28;
      const side=new T.Mesh(new T.PlaneGeometry(1.07,1.84),meshNet);
      side.position.set(z*2.5,.92,.54);side.rotation.y=Math.PI/2;goal.add(side);
      shape(ground,tube,white,24*s,.58,15.5*z,.035,1.16,.035);
      shape(ground,cube,'#ffba27',24*s+.29,1.03,15.5*z,.58,.36,.04);
    }
  }
  const shade=paint(64,64,c=>{
    const grad=c.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'#081a33ae');grad.addColorStop(.6,'#07182b63');grad.addColorStop(1,'#05172b00');
    c.fillStyle=grad;c.fillRect(0,0,64,64);
  });
  const shadowMat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
  const cameraTargets:T.Vector3[]=[];
  let matchBallObject:T.Group|undefined;
  const player=data.dots.find(d=>d.kind==='PLAYER')!;
  const ball=data.dots.find(d=>d.kind==='BALL')!;
  const a=new T.Color(data.team), b=new T.Color(data.away);
  const kit=Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b)<.32?(a.r>.5?'#174bb7':'#ed463b'):data.away;
  for(const [i,d] of data.dots.entries()){
    const isBall=d.kind==='BALL', me=d.kind==='PLAYER';
    const obj=new T.Group();
    obj.position.set((d.x-50)*.48,0,(d.y-50)*.31);
    cameraTargets.push(obj.position.clone(),obj.position.clone().setY(me?3.6:2.65));
    const root=live?new T.Group():obj;
    const legs:T.Group[]=[], arms:T.Group[]=[];
    ground.add(root);
    if(live) {
      root.add(obj);
      obj.position.set(0,0,0);
      rigs.set(d.id,{root,body:obj,legs,arms});
    }
    const shadow=new T.Mesh(new T.PlaneGeometry(isBall?1.06:2.34,isBall ? .75 : 1.52),shadowMat);
    shadow.rotation.x=-Math.PI/2;shadow.position.set(isBall ? .04 : .21,.022,.11);root.add(shadow);
    if(isBall){
      const ballMesh=matchBall('#142541',true);
      ballMesh.scale.setScalar(.39);ballMesh.position.y=.41;obj.add(ballMesh);
      matchBallObject=obj;
      continue;
    }
    if(manager){
      const disc=new T.Mesh(new T.RingGeometry(.48,.69,18),new T.MeshBasicMaterial({color:i%11===0?'#ffd02f':i<11?'#0871ff':data.away}));
      disc.rotation.x=-Math.PI/2;disc.position.y=.03;root.add(disc);continue;
    }
    const enemy=d.kind==='ENEMY';
    const shirt=d.label==='GK'?'#ed8c21':enemy?kit:data.team;
    const skin=['#eeb88c','#b2704f','#f2bd8d','#865444'][i%4];
    const hair=['#222033','#3e302b','#1a2237','#513730'][i%4];
    const facing=Math.atan2((ball.x-d.x)*.48,(ball.y-d.y)*.31);
    obj.rotation.y=facing;
    const ring=new T.Mesh(new T.RingGeometry(me ? .76 : .58,me ? .93 : .64,36),
      new T.MeshBasicMaterial({color:me?'#ffe252':white,transparent:true,opacity:me?1:.8}));
    ring.rotation.x=-Math.PI/2;ring.position.y=.035;root.add(ring);
    // Stylized miniature figures. Each foot, shin and arm has a separate stance.
    for(const side of [-1,1]){
      const stride=side*(i%2?1:-1);
      const leg=new T.Group(), arm=new T.Group();
      leg.position.y=.88;arm.position.y=1.44;obj.add(leg,arm);
      legs.push(leg);arms.push(arm);
      const offset=obj.children.length;
      shape(obj,sphere,'#152135',side*.21,.12,.09+stride*.14,.16,.12,.27);
      shape(obj,tube,white,side*.21,.36,stride*.11,.12,.43,.12).rotation.x=-stride*.23;
      shape(obj,tube,skin,side*.20,.63,stride*.05,.145,.23,.145);
      shape(obj,tube,enemy?'#1b2540':white,side*.19,.82,0,.19,.33,.19);
      shape(obj,sphere,shirt,side*.41,1.4,0,.18,.21,.2);
      shape(obj,tube,skin,side*.53,1.16,-stride*.1,.11,.46,.11).rotation.set(stride*.42,0,side*.43);
      shape(obj,sphere,skin,side*.61,.97,-stride*.19,.135,.15,.135);
      obj.children.slice(offset).forEach((part,j)=>{
        const joint=j<4?leg:arm;
        part.position.y-=joint.position.y;
        joint.add(part);
      });
    }
    shape(obj,tube,shirt,0,1.23,0,.39,.61,.3);
    shape(obj,tube,white,0,1.55,0,.22,.065,.2);
    shape(obj,sphere,skin,0,1.98,0,.51,.49,.485);
    shape(obj,sphere,hair,0,2.24,-.075,.55,.35,.52);
    shape(obj,sphere,hair,0,2.04,-.24,.52,.41,.33);
    for(const r of [-1,1]) {
      shape(obj,sphere,skin,.48*r,1.98,.02,.075,.12,.095);
      shape(obj,sphere,'#131f31',.18*r,1.98,.445,.046,.063,.031);
    }
    if(live)continue;
    const label=paint(112,60,c=>{
      c.fillStyle=me?'#ffe252':'#122441df';c.beginPath();c.roundRect(1,1,110,58,21);c.fill();
      c.textAlign='center';c.textBaseline='middle';c.font='bold 36px sans-serif';
      c.fillStyle=me?'#0b1c36':white;c.fillText(me?'나':d.label??'',56,32);
    });
    const tag=new T.Sprite(new T.SpriteMaterial({map:label,depthTest:false,depthWrite:false}));
    tag.position.y=3.24;tag.scale.set(1.95,1.04,1);tag.renderOrder=me?11:10;obj.add(tag);
  }
  const end=player.x>50?24:-24;
  for(const z of [-2.5,2.5])cameraTargets.push(v(end,0,z),v(end,1.85,z));
  // The miniature players use just three instanced draw calls, independent
  // of team size. Bake their local transforms once per tactical scene.
  ground.updateMatrixWorld(true);
  const paintKit=new T.MeshLambertMaterial();
  for(const geometry of [cube,tube,sphere]) {
    const parts:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>[]=[];
    ground.traverse(obj=>{
      if(live){
        let parent:T.Object3D|null=obj;
        while(parent && parent.parent!==ground)parent=parent.parent;
        if(parent && Array.from(rigs.values()).some(r=>r.root===parent)) return;
      }
      if(obj instanceof T.Mesh && obj.geometry===geometry && !(obj instanceof T.InstancedMesh)) parts.push(obj);
    });
    const instances=new T.InstancedMesh(geometry,paintKit,parts.length);
    parts.forEach((mesh,i)=>{
      instances.setMatrixAt(i,mesh.matrixWorld);
      instances.setColorAt(i,mesh.material.color);
      mesh.removeFromParent();
    });
    ground.add(instances);
  }
  const origin=matchBallObject?.position.clone();
  // Preserve engine coordinates. Only offset the oversized ball model when
  // the player at its feet would cover it from the current viewing angle.
  function separateBall(angle:number) {
    if(!origin||!matchBallObject)return;
    const closest=cameraTargets.filter((_,i)=>i%2===0&&i<data.dots.length*2&&data.dots[i/2].kind!=='BALL')
      .sort((a,b)=>a.distanceToSquared(origin)-b.distanceToSquared(origin))[0];
    const forward=v(Math.sin(angle),0,Math.cos(angle)), right=v(forward.z,0,-forward.x);
    const delta=origin.clone().sub(closest);
    matchBallObject.position.copy(origin);
    const x=delta.dot(right), z=delta.dot(forward);
    if(Math.abs(x)<.95 && z<1.2 && z>-2.6) {
      matchBallObject.position.addScaledVector(right,(x<0?-1:1)*.96-x);
      matchBallObject.position.addScaledVector(forward,.5-z);
    }
  }
  return {ground,cameraTargets,separateBall,rigs};
}

function release(root:T.Object3D) {
  const disposable=new Set<{dispose:()=>void}>();
  root.traverse(node=>{
    if(node instanceof T.InstancedMesh) disposable.add(node);
    if(node instanceof T.Mesh || node instanceof T.Sprite) {
      if(node instanceof T.Mesh) disposable.add(node.geometry);
      for(const material of [node.material].flat()) {
        disposable.add(material);
        if(material.map) disposable.add(material.map);
      }
    }
  });
  for(const item of disposable)item.dispose();
}

export function attach(canvas:HTMLCanvasElement,initial:SceneData) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl) throw Error('WebGL 2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,220);
  const sun=new T.DirectionalLight('#fff8ec',2.05);
  sun.position.set(-4,7,4);
  const rim=new T.DirectionalLight('#b5dcff',1.65);
  rim.position.set(3,2,-5);
  scene.add(new T.HemisphereLight('#eff6ff','#adbad6',1.76),sun,rim);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=true,raf=0,last=0,aspect=1,width=0,height=0;
  let separateBall:((angle:number)=>void)|undefined;
  let data=initial,model:T.Object3D,focus:T.Vector3[]=[];
  let yaw=-.37,spin=0,tilt=.38;
  const ball=initial.kind==='ball';
  if(!ball)scene.background=new T.Color('#d7e6fa');
  function draw() {
    if(ball) {
      model.rotation.set(tilt,yaw,.21,'YXZ');
      cam.position.set(0,0,5);cam.lookAt(0,0,0);
      cam.left=cam.bottom=-1.065;cam.right=cam.top=1.065;
    } else if(data.kind==='pitch') {
      separateBall?.(yaw);
      const elevation=data.wide ? .94 : .73;
      const axis=v(Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation));
      cam.position.copy(axis).multiplyScalar(95);cam.lookAt(0,0,0);cam.updateMatrixWorld();
      const bounds=new T.Box3();
      const points=data.wide?[v(-28,0,-19),v(-28,0,19),v(28,0,-19),v(28,0,19)]:focus;
      for(const p of points)bounds.expandByPoint(p.clone().applyMatrix4(cam.matrixWorldInverse));
      const center=bounds.getCenter(new T.Vector3());
      const dims=bounds.getSize(new T.Vector3());
      const half=Math.max((dims.x+4)/aspect,dims.y+4.6,14)*.5;
      cam.left=center.x-half*aspect;cam.right=center.x+half*aspect;
      cam.top=center.y+half;cam.bottom=center.y-half;
    }
    cam.updateProjectionMatrix();
    renderer.render(scene,cam);
  }
  function tick(t:number) {
    raf=0;
    if(!visible || document.hidden) return;
    const dt=last?Math.min((t-last)/1000,.18):.016;last=t;
    yaw+=spin*dt;
    spin*=Math.exp(-(ball?3.4:7)*dt);
    draw();
    if(Math.abs(spin)>.08)raf=requestAnimationFrame(tick);
  }
  function request() {
    if(!raf && visible && !document.hidden){last=performance.now();raf=requestAnimationFrame(tick)}
  }
  function update(next:SceneData) {
    const rebuild=!model || next.kind!==data.kind ||
      (data.kind==='ball' && next.kind==='ball' && next.color!==data.color) ||
      (data.kind==='pitch' && next.kind==='pitch' && (data.dots!==next.dots || data.team!==next.team || data.away!==next.away));
    data=next;
    if(rebuild) {
      if(model){scene.remove(model);release(model)}
      if(next.kind==='ball') {
        model=matchBall(next.color);spin=reduced.matches?0:6;
      } else {
        const field=stadium(next);
        model=field.ground;focus=field.cameraTargets;separateBall=field.separateBall;
        yaw=next.dots[0].x>50?-.4:.4;
        spin=0;
      }
      scene.add(model);
    }
    request();
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||(w===width&&h===height))return;
    width=w;height=h;
    aspect=w/h;renderer.setSize(w,h,false);request();
  }
  const size=new ResizeObserver(resize);
  const view=new IntersectionObserver(([entry])=>{
    if(visible===entry.isIntersecting)return;
    visible=entry.isIntersecting;
    if(visible) request();
  });
  function rotate(dx:number,dy:number,velocity:number) {
    yaw+=dx;tilt+=dy;
    spin=reduced.matches?0:T.MathUtils.clamp(velocity,-10,10);
    request();
  }
  function dispose() {
    cancelAnimationFrame(raf);size.disconnect();view.disconnect();
    document.removeEventListener('visibilitychange',request);
    release(scene);renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }
  try {
    update(initial);resize();size.observe(canvas);view.observe(canvas);
    document.addEventListener('visibilitychange',request);
  } catch(error) {dispose();throw error}
  return {rotate,update,dispose};
}

// Same diorama, viewed from the shooting end. The projection matches the
// touch layer and SVG fallback, so no gameplay math depends on WebGL.
export function liveStadium(canvas:HTMLCanvasElement,team:string,away:string,defence:boolean,save:boolean) {
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
  if(!context)throw Error('No WebGL');
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true});
  const scene=new T.Scene();
  const cam=new T.OrthographicCamera(-6,6,2.64,-7.44,.1,120);
  const sin=.69,cos=Math.sqrt(1-sin*sin);
  cam.position.set(24-50*cos,50*sin,0);
  cam.lookAt(24,0,0);
  scene.background=new T.Color('#c5d9eb');
  const light=new T.DirectionalLight('#fff9e9',2.25);
  light.position.set(-6,8,4);
  const fill=new T.DirectionalLight('#d8ecff',1.2);
  fill.position.set(6,3,-4);
  scene.add(light,fill,new T.HemisphereLight('#f5faff','#a9bba9',2));
  const dots:MatchPitchDot[]=[
    {id:'me',kind:'PLAYER',x:80,y:50},
    {id:'keeper',kind:defence?'ALLY':'ENEMY',x:98,y:50,label:'GK'},
    {id:'runner',kind:defence?'ENEMY':'ALLY',x:87,y:60},
    {id:'back',kind:'ENEMY',x:90,y:50},
    {id:'ball',kind:'BALL',x:85,y:50},
  ];
  const {ground,rigs}=stadium({kind:'pitch',dots,team,away,wide:false},true);
  scene.add(ground);
  const size=new ResizeObserver(resize);
  let last:Frame|undefined;
  function resize(){
    const w=canvas.clientWidth;
    if(!w)return;
    const pw=Math.min(1000,Math.round(w*devicePixelRatio));
    renderer.setSize(pw,Math.round(pw*.84),false);
    if(last)renderer.render(scene,cam);
  }
  resize();size.observe(canvas);
  function draw(frame:Frame) {
    last=frame;
    for(const id of Object.keys(frame) as (keyof Frame)[]){
      const actor=frame[id],{root,body,legs,arms}=rigs.get(id)!;
      root.visible=Math.abs(actor.x)<55;
      if(!root.visible)continue;
      root.position.set(24-actor.y*.12/sin,0,actor.x*.12);
      const ball=id==='ball';
      root.scale.setScalar(ball?.74:.68);
      body.position.y=(actor.lift??0)*.12;
      if(ball){
        body.rotation.y=actor.x*.2;
        // Keep the spinning ball centred above its ground shadow.
        body.children[0].rotation.z=-actor.y*.5;
        continue;
      }
      const keeper=id==='keeper'||(save&&id==='me');
      const face=keeper||id==='back'||(defence&&id==='me')?-1:1;
      const dive=Math.max(-1,Math.min(1,actor.dive??0));
      body.rotation.set(dive*1.08,face*Math.PI/2,0,'XYZ');
      body.position.y+=Math.abs(dive)*.32;
      legs.forEach((leg,i)=>{
        const stride=(i?1:-1)*Math.sin(actor.step??0);
        leg.rotation.x=.44*stride-(i?1.2:0)*(actor.kick??0);
        arms[i].rotation.x=-.4*stride;
        arms[i].rotation.z=(i?1:-1)*(keeper?.65+Math.abs(dive)*.86:.12);
      });
    }
    renderer.render(scene,cam);
  }
  function dispose(){
    size.disconnect();release(scene);renderer.dispose();
    if(!context?.isContextLost())renderer.forceContextLoss();
  }
  return {draw,dispose};
}

import model from '@/season/player.json';
import type {Shot,Camera} from '@/season/motion';

// One draw call per joint/material across all players. The Blender rig uses
// hip and knee pivots and a 24-frame gait sampled by distance, not time.
export function broadcast(canvas:HTMLCanvasElement,team:string,away:string){
 const ctx=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'});
 if(!ctx)throw new Error('No WebGL');
 const renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true});
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,180);
 scene.background=new T.Color('#142642');
 const dots:MatchPitchDot[]=Array.from({length:22},(_,i)=>({
   id:String(i),kind:i===0?'PLAYER':i<11?'ALLY':'ENEMY',x:50,y:50,label:''
 }));
 dots.push({id:'ball',kind:'BALL',x:50,y:50});
 const {ground,rigs}=stadium({kind:'pitch',wide:false,team,away,dots},true,true);
 const light=new T.DirectionalLight('#fff7e4',2.1);
 light.position.set(-5,10,4);
 scene.add(ground,light,new T.HemisphereLight('#edf4ff','#b0c0ba',2.1));
 const focus=new T.Mesh(new T.RingGeometry(.73,.86,32),new T.MeshBasicMaterial({color:0xffeb6c,side:T.DoubleSide}));
 focus.rotation.x=-Math.PI/2;scene.add(focus);
 const bodies=Array.from(rigs.values());
 const joints=bodies.slice(0,22).map(({body})=>{
   const map:Record<string,T.Object3D>={body};
   for(const side of ['L','R']){
     const arm=new T.Group(),leg=new T.Group(),shin=new T.Group();
     arm.position.y=1.49;leg.position.y=.88;shin.position.y=-.38;
     leg.add(shin);body.add(arm,leg);
     map['arm'+side]=arm;map['leg'+side]=leg;map['shin'+side]=shin;
   }
   return map;
 });
 const material=new T.MeshLambertMaterial();
 const batches=Object.entries(model.parts).map(([key,[vertices,indices]])=>{
   const [joint,paint]=key.split('/');
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geo.setIndex(indices);geo.computeVertexNormals();
   const mesh=new T.InstancedMesh(geo,material,22);
   for(let i=0;i<22;i++){
    const palette:Record<string,string>={shirt:i%11===0?'#ffb118':i<11?team:away,
     skin:['#edb885','#9a5f42','#f3c190','#c48356'][i%4],hair:['#1e1920','#43291d','#1b1722'][i%3],
     shorts:i<11?'#f9fbff':'#192536',boot:'#131e32',trim:'#fffdf6'};
    mesh.setColorAt(i,new T.Color(palette[paint]));
   }
   mesh.frustumCulled=false;scene.add(mesh);
   return {mesh,nodes:joints.map(map=>map[joint])};
 });
 const gait=(i:number,t:number)=>{
   const a=model.gait[i],k=Math.floor(t)%24;
   return T.MathUtils.lerp(a[k],a[(k+1)%24],t%1);
 };
 let lastWidth=0;
 function draw(f:Shot,c:Camera){
  const w=Math.min(1395,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio)));
  if(!w)return;
  if(lastWidth!==w){renderer.setSize(w,Math.round(w/1.55),false);lastWidth=w}
  const {cx,cz,sin,width}=c;
  cam.position.set(cx,80*sin,cz+80*Math.sqrt(1-sin*sin));cam.lookAt(cx,0,cz);
  cam.right=width/2;cam.left=-cam.right;cam.top=cam.right/1.55;cam.bottom=-cam.top;cam.updateProjectionMatrix();
  focus.visible=f.owner>=0;
  if(focus.visible)focus.position.set(f.bodies[f.owner].x,.042,f.bodies[f.owner].z);
  f.bodies.forEach((a,i)=>{
   const {root,body}=bodies[i],map=joints[i];
   root.position.set(a.x,0,a.z);
   root.scale.setScalar(1.09);
   const speed=Math.min(1,Math.hypot(a.vx,a.vz)/3.4);
   const phase=a.stride*24/(Math.PI*2);
   body.rotation.set(.13*speed+a.dive*1.06,a.face,0,'XYZ');
   body.position.y=.07*speed*Math.abs(Math.sin(a.stride))+.34*Math.abs(a.dive);
   for(const side of ['L','R']){
     const t=phase+(side==='R'?12:0);
     map['leg'+side].rotation.x=gait(0,t)*speed-(side==='R'?1.46*Math.sin(a.kick/.33*Math.PI):0);
     map['shin'+side].rotation.x=gait(1,t)*speed;
     map['arm'+side].rotation.x=gait(2,t)*speed;
     map['arm'+side].rotation.z=(side==='L'?-1:1)*(.1+Math.abs(a.dive)*1.26+(i%11===0?.34:0));
   }
   root.updateMatrixWorld(true);
  });
  const ball=bodies[22];
  ball.root.position.set(f.ball.x,0,f.ball.z);ball.body.position.y=f.ball.y-.15;
  ball.body.rotation.z=-f.ball.x*2;ball.body.position.y+=.05;
  for(const {mesh,nodes} of batches){
    nodes.forEach((part,i)=>mesh.setMatrixAt(i,part.matrixWorld));
    mesh.instanceMatrix.needsUpdate=true;
  }
  renderer.render(scene,cam);
 }
 return {draw,dispose(){release(scene);renderer.dispose();if(!ctx?.isContextLost())renderer.forceContextLoss()}};
}
