// Packs the person who walks through the house: body, skeleton and recorded movement.
// Source: Microsoft Rocketbox (MIT), a library of generic people for research and education.
// Run `node tools/person/build.mjs`, then `python tools/person/textures.py`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const commit='0943055db6ec570bcef9f2c8b41c9e5467c808f9';
const source=`https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/${commit}/Assets`;
const here=path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),root=decodeURIComponent(path.resolve(here,'../..'));
const cache=process.env.DORI_PERSON_CACHE??path.join(os.tmpdir(),'dori-person','raw');
const body='Avatars/Adults/Male_Adult_02';
const files={
  'Male_Adult_02.fbx':`${body}/Export/Male_Adult_02.fbx`,
  ...Object.fromEntries(['body_color','body_normal','body_specular','head_color','head_normal','head_specular','opacity_color'].map(n=>[`m003_${n}.tga`,`${body}/Textures/m003_${n}.tga`])),
};
// Frames per second are the lowest that still follow the recording; the rest is interpolated.
const clips={
  stand:{file:'static/m_idle_neutral_01',fps:10,loop:true},
  walk:{file:'xy/m_walk_neutral',fps:30,loop:true},
  run:{file:'xy/m_run_slow_01',fps:30,loop:true},
  down:{file:'xyz/m_sit_down_chair_01',fps:15},
  up:{file:'xyz/m_sit_stand_up_chair_01',fps:15},
  sit:{file:'static/m_sit_chair_idle_relaxed_01',fps:8,loop:true,within:[10,17]},
  table:{file:'static/m_sit_table_breathe_01',fps:8,loop:true,within:[7,12.5]},
};
for(const {file} of Object.values(clips))files[`${path.basename(file)}.max.fbx`]=`Animations/all_animations_max_motextr_${file}.max.fbx`;

fs.mkdirSync(cache,{recursive:true});
for(const [name,from] of Object.entries(files)){
  const to=path.join(cache,name);
  if(fs.existsSync(to))continue;
  const r=await fetch(`${source}/${from}`);
  if(!r.ok)throw new Error(`${from}: ${r.status}`);
  fs.writeFileSync(to,Buffer.from(await r.arrayBuffer()));
  console.log('fetched',name);
}

// The loader only asks the page for pictures, which are prepared separately.
globalThis.window??=globalThis;
globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(_){}})};
const T=await import('three');
const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');
const load=name=>{const b=fs.readFileSync(path.join(cache,name));return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};

const cm=.01,about=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
const figure=load('Male_Adult_02.fbx');figure.updateMatrixWorld(true);
const mesh=figure.getObjectByProperty('type','SkinnedMesh'),{bones}=mesh.skeleton;
const parent=bones.map(b=>bones.indexOf(b.parent)),order=bones.map((_,i)=>i);
if(parent.some((p,i)=>p>=i))order.sort((a,b)=>depth(a)-depth(b)||a-b);
function depth(i){let d=0;while((i=parent[i])>=0)d++;return d;}
const place=new Map(order.map((from,to)=>[from,to]));
const names=order.map(i=>bones[i].name.replace(/^Bip01_?/,'')||'Root');
const rest=order.map(i=>({p:bones[i].position.clone().multiplyScalar(cm),q:bones[i].quaternion.clone()}));
// He faces the way the plan's y axis points, like every heading in the house.
// The pelvis hangs from a carrier that is not part of the skeleton. Take both together.
const hips=bones[order[0]],carrier=hips.parent.name;
hips.getWorldPosition(rest[0].p).multiplyScalar(cm).applyQuaternion(about);hips.getWorldQuaternion(rest[0].q).premultiply(about);

// Shared corners, in metres, standing on the floor.
const g=mesh.geometry,at=g.attributes,corner=new Map(),verts=[],faces=[[],[],[]];
const v=new T.Vector3(),n=new T.Vector3(),turn=new T.Matrix3().getNormalMatrix(mesh.bindMatrix);
for(const {start,count,materialIndex} of g.groups)for(let i=start;i<start+count;i++){
  v.fromBufferAttribute(at.position,i).applyMatrix4(mesh.bindMatrix).multiplyScalar(cm).applyQuaternion(about);
  n.fromBufferAttribute(at.normal,i).applyMatrix3(turn).normalize().applyQuaternion(about);
  const u=[at.uv.getX(i),at.uv.getY(i)],weights=new Map();
  for(let k=0;k<4;k++){const w=at.skinWeight.getComponent(i,k);if(w>0){const b=place.get(at.skinIndex.getComponent(i,k));weights.set(b,(weights.get(b)??0)+w);}}
  const key=[...v.toArray().map(x=>Math.round(x*1e5)),...n.toArray().map(x=>Math.round(x*200)),...u.map(x=>Math.round(x*8192))].join();
  let j=corner.get(key);
  if(j===undefined){corner.set(key,j=verts.length);verts.push({p:v.clone(),n:n.clone(),u,weights});}
  faces[materialIndex].push(j);
}
const loose=verts.length;
// Halve every edge once and lift the new corners onto the curve between the two normals
// (Phong tessellation), so shoulders, sleeves and the head are round from close up.
const middle=new Map();
function between(a,b){
  const key=a<b?`${a},${b}`:`${b},${a}`,known=middle.get(key);
  if(known!==undefined)return known;
  const A=verts[a],B=verts[b],p=A.p.clone().lerp(B.p,.5),onto=V=>p.clone().addScaledVector(V.n,-p.clone().sub(V.p).dot(V.n));
  const weights=new Map();
  for(const V of [A,B])for(const [k,w] of V.weights)weights.set(k,(weights.get(k)??0)+w/2);
  middle.set(key,verts.length);
  verts.push({p:p.clone().multiplyScalar(.35).addScaledVector(onto(A).add(onto(B)),.325),n:A.n.clone().add(B.n).normalize(),u:[(A.u[0]+B.u[0])/2,(A.u[1]+B.u[1])/2],weights});
  return verts.length-1;
}
const fine=faces.map(list=>{
  const out=[];
  for(let i=0;i<list.length;i+=3){
    const [a,b,c]=list.slice(i,i+3),ab=between(a,b),bc=between(b,c),ca=between(c,a);
    out.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
  }
  return out;
});

const parts=[];let size=0;
function store(array){
  const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength),from=size;
  parts.push(bytes);size+=bytes.length;
  const pad=-size&3;if(pad){parts.push(Buffer.alloc(pad));size+=pad;}
  return from;
}
const lo=[0,1,2].map(k=>Math.min(...verts.map(q=>q.p.getComponent(k)))),hi=[0,1,2].map(k=>Math.max(...verts.map(q=>q.p.getComponent(k))));
const count=verts.length,position=new Uint16Array(count*3),normal=new Int8Array(count*4),uv=new Uint16Array(count*2),joint=new Uint8Array(count*4),weight=new Uint8Array(count*4);
const uvMax=1.01;
verts.forEach((q,i)=>{
  for(let k=0;k<3;k++){
    position[i*3+k]=Math.round((q.p.getComponent(k)-lo[k])/(hi[k]-lo[k])*65535);
    normal[i*4+k]=Math.round(q.n.getComponent(k)*127);
  }
  uv[i*2]=Math.round(q.u[0]/uvMax*65535);uv[i*2+1]=Math.round(q.u[1]/uvMax*65535);
  const top=[...q.weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,[,w])=>s+w,0);
  let left=255;
  top.forEach(([b,w],k)=>{const share=k===top.length-1?left:Math.min(left,Math.round(w/sum*255));joint[i*4+k]=b;weight[i*4+k]=share;left-=share;});
});
const index=new Uint16Array(fine.flat());
if(count>65535)throw new Error('Too many corners for 16-bit indices.');
let first=0;
const groups=fine.map((f,k)=>{const from=first;first+=f.length;return {part:['body','head','hair'][k],start:from,count:f.length};});
const shape={v:count,i:index.length,lo,hi,uv:uvMax,groups,at:{position:store(position),normal:store(normal),uv:store(uv),joint:store(joint),weight:store(weight),index:store(index)}};

// Recorded movement. A bone that never moves keeps its place in the skeleton.
const recorded=Object.entries(clips).map(([name,c])=>{
  const a=load(`${path.basename(c.file)}.max.fbx`).animations[0],track=new Map(a.tracks.map(t=>[t.name,t]));
  const sample=(t,time)=>{
    const s=t.getValueSize(),{times,values}=t;
    let k=0;while(k<times.length-2&&times[k+1]<time)k++;
    const f=Math.max(0,Math.min(1,(time-times[k])/((times[k+1]-times[k])||1)));
    const p=[...values.slice(k*s,k*s+s)],q=[...values.slice((k+1)*s,(k+1)*s+s)];
    if(s===4)return new T.Quaternion(...p).slerp(new T.Quaternion(...q),f);
    return new T.Vector3(...p).lerp(new T.Vector3(...q),f).multiplyScalar(cm);
  };
  const pose=time=>{
    const held=sample(track.get(`${carrier}.quaternion`),time);
    return {
      root:sample(track.get(`${hips.name}.position`),time).applyQuaternion(held).add(sample(track.get(`${carrier}.position`),time)).applyQuaternion(about),
      turns:names.map((_,i)=>{
        const t=track.get(`${bones[order[i]].name}.quaternion`),q=t?sample(t,time):rest[i].q.clone();
        return i===0?q.premultiply(held).premultiply(about):q;
      }),
    };
  };
  const apart=(p,q)=>p.turns.reduce((s,t,i)=>s+(1-Math.abs(t.dot(q.turns[i]))),0)+p.root.distanceToSquared(q.root)*4;
  let from=0,to=a.duration;
  if(c.within){
    // The calmest place to join the end of a long recording to its beginning.
    let best=Infinity;const [least,most]=c.within;
    for(let s=0;s+least<=a.duration;s+=.4){
      const p=pose(s);
      for(let e=s+least;e<=Math.min(a.duration,s+most);e+=.2){const d=apart(p,pose(e));if(d<best){best=d;from=s;to=e;}}
    }
    console.log(name,'loop',from.toFixed(1),'to',to.toFixed(1),'gap',best.toFixed(4));
  }
  const frames=Math.max(2,Math.round((to-from)*c.fps)+1),poses=Array.from({length:frames},(_,k)=>pose(from+(to-from)*k/(frames-1)));
  const travel=poses.at(-1).root.clone().sub(poses[0].root);
  if(c.loop){
    // Walk on the spot: his own steps move him forward. Then close what is left of the gap.
    const away=travel.clone().setY(0);
    poses.forEach((p,k)=>p.root.addScaledVector(away,-k/(frames-1)));
    const blend=Math.min(frames-1,Math.round(c.fps*.8));
    for(let k=0;k<=blend;k++){
      const p=poses[frames-1-blend+k],f=k/blend,ease=f*f*(3-2*f);
      p.root.lerp(p.root.clone().add(poses[0].root.clone().sub(poses[frames-1].root)),ease);
    }
    const last=poses[frames-1].turns.map(q=>q.clone()),open=poses[0].turns.map((q,i)=>q.clone().multiply(last[i].clone().invert()));
    for(let k=0;k<=blend;k++){
      const p=poses[frames-1-blend+k],f=k/blend,ease=f*f*(3-2*f);
      p.turns.forEach((q,i)=>q.premultiply(new T.Quaternion().slerp(open[i].w<0?new T.Quaternion(-open[i].x,-open[i].y,-open[i].z,-open[i].w):open[i],ease)));
    }
  }
  return {name,c,frames,duration:to-from,stride:c.loop?Math.hypot(travel.x,travel.z):0,poses};
});
const moving=names.map((_,i)=>i).filter(i=>recorded.some(r=>r.poses.some(p=>1-Math.abs(p.turns[i].dot(rest[i].q))>4e-6)));
// Where every bone is in a pose, and from that where the seat of his trousers meets the chair.
const links=names.map((_,i)=>i?place.get(parent[order[i]]):-1),bone=name=>names.indexOf(name);
function stance(p){
  const P=[],Q=[];
  names.forEach((_,i)=>{
    const up=links[i];
    P[i]=up<0?p.root.clone():rest[i].p.clone().applyQuaternion(Q[up]).add(P[up]);
    Q[i]=up<0?p.turns[i].clone():Q[up].clone().multiply(p.turns[i]);
  });
  return {P,Q};
}
const still=stance({root:rest[0].p,turns:rest.map(r=>r.q)});
function contact(p){
  const {P,Q}=stance(p),under=new Set(['Pelvis','Spine','L_Thigh','R_Thigh'].map(bone));
  let low=Infinity,back=-Infinity;
  for(const q of verts){
    let own=0;const spot=new T.Vector3();
    for(const [b,w] of q.weights){
      if(under.has(b))own+=w;
      spot.addScaledVector(q.p.clone().sub(still.P[b]).applyQuaternion(still.Q[b].clone().invert()).applyQuaternion(Q[b]).add(P[b]),w);
    }
    if(own<.6)continue;
    if(Math.abs(spot.x-P[0].x)<.19&&spot.z-P[0].z>-.14)low=Math.min(low,spot.y);
    back=Math.max(back,spot.z);
  }
  return {under:+(P[0].y-low).toFixed(4),behind:+(back-P[0].z).toFixed(4)};
}
// Walking and running start on different feet. Shift one, so that the two can be blended.
const apart=r=>r.poses.slice(0,-1).map(p=>{const {P}=stance(p);return P[bone('L_Foot')].z-P[bone('R_Foot')].z;});
const [slow,fast]=['walk','run'].map(n=>apart(recorded.find(r=>r.name===n))),swing=(a,t)=>a[Math.floor(t%1*a.length)];
let shift=0,close=Infinity;
for(let s=0;s<1;s+=.01){
  let d=0;for(let t=0;t<1;t+=.02)d+=(swing(slow,t)-swing(fast,t+s))**2;
  if(d<close){close=d;shift=+s.toFixed(2);}
}
const motion={};
for(const {name,c,frames,duration,stride,poses} of recorded){
  const turns=new Int16Array(frames*moving.length*4),root=new Float32Array(frames*3);
  poses.forEach((p,f)=>{
    p.root.toArray(root,f*3);
    moving.forEach((b,k)=>{
      const q=p.turns[b],before=f?poses[f-1].turns[b]:q;
      if(q.dot(before)<0)q.set(-q.x,-q.y,-q.z,-q.w);
      q.normalize();
      [q.x,q.y,q.z,q.w].forEach((x,j)=>{turns[(f*moving.length+k)*4+j]=Math.round(x*32767);});
    });
  });
  motion[name]={frames,duration,loop:!!c.loop,stride:stride>.1?stride:0,turns:store(turns),root:store(root),
    ...(name==='run'?{shift}:{}),...(name==='sit'||name==='table'?contact(poses[0]):{})};
}

const round=x=>+x.toFixed(6);
const head=Buffer.from(JSON.stringify({
  height:hi[1],bones:names.map((name,i)=>({name,parent:links[i],p:rest[i].p.toArray().map(round),q:rest[i].q.toArray().map(round)})),
  shape,moving,motion,
}));
const pad=-(4+head.length)&3,start=Buffer.alloc(4);start.writeUInt32LE(head.length+pad);
const out=path.join(root,'src/assets/person.bin');
fs.writeFileSync(out,Buffer.concat([start,head,Buffer.alloc(pad,32),...parts]));
console.log(`${loose} corners → ${count}, ${index.length/3} triangles, ${names.length} bones (${moving.length} move), ${(fs.statSync(out).size/1024).toFixed(0)} KB`);
for(const [k,m] of Object.entries(motion))console.log(k,m.frames,'frames',m.duration.toFixed(2),'s',m.stride?`${m.stride.toFixed(2)} m`:'',m.shift??'',m.under?`hip ${m.under} m above the seat`:'');
