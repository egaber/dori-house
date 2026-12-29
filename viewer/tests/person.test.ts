import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3,BoxGeometry,Group,Mesh,PerspectiveCamera,Vector3,type SkinnedMesh } from 'three';
import { Follow } from '../src/follow';
import { emptyVariations } from '../src/edits';
import { moves,pieceKey,replaceMoves } from '../src/furniture';
import { byId,layouts } from '../src/levels';
import { Picker } from '../src/measure';
import { footing,stairs,standing,walkLimits,type Pose } from '../src/navigation';
import { designSettings } from '../src/options';
import { Person,PersonData,type Perch } from '../src/person';
import { perchFor,seatNear,seatsIn,type Seat,type SeatDesign } from '../src/seats';
import { screensIn } from '../src/television';
import { near,testPalette } from './geometry';

const file=readFileSync(new URL('../src/assets/person.bin',import.meta.url)),data=new PersonData(file.buffer.slice(file.byteOffset,file.byteOffset+file.length) as ArrayBuffer);
const design={...designSettings(new URLSearchParams()),furniture:emptyVariations(),office:'office',chairs:'upholstered'} as unknown as SeatDesign;
const limits=walkLimits(design),seats=seatsIn(layouts.office,design,limits.benches);
const flat=()=>0,level=(h:number)=>()=>h;
function somebody(cm:number,x=0,y=0,h=0,yaw=0){
  const p=new Person(data,testPalette());p.appear(x,y,h,yaw,cm);p.advance(0,0,undefined,level(h),h);
  return p;
}
function outline(p:Person){
  const box=new Box3();
  p.group.traverse(o=>{if((o as SkinnedMesh).isSkinnedMesh)box.union(new Box3().setFromBufferAttribute((o.userData.bake as ()=>{attributes:{position:never}})().attributes.position));});
  return box;
}
const perch=(more:Partial<Perch>={}):Perch=>({hip:[0,0],yaw:0,top:.45,floor:0,lean:0,path:[[0,.7]],...more});

test('the chosen height is the height from the soles to the crown',()=>{
  for(const cm of [100,160,192,210]){
    const box=outline(somebody(cm,2,3,.68,1.1));
    near(box.min.y,.68,.012);near(box.max.y,.68+cm/100,.02);
  }
});

test('a walking person takes steps as long as the way he really covers',()=>{
  const p=somebody(172),dt=1/60,pace=p.pace(false);
  let y=0,slid=0,planted=0;
  for(let i=0;i<240;i++){
    y+=pace*dt;p.place(0,y,0,172);
    const before={L:p.joint('L_Toe0'),R:p.joint('R_Toe0')};
    p.advance(dt,pace*dt,0,flat,0);
    if(i<90)continue;
    // The lower foot carries him and must stay where it is.
    const after={L:p.joint('L_Toe0'),R:p.joint('R_Toe0')},side=after.L.y<after.R.y?'L':'R';
    if(after[side].y>.03)continue;
    slid+=Math.abs(after[side].z-before[side].z);planted+=pace*dt;
  }
  assert.ok(planted>1&&slid/planted<.35,`The standing foot slides ${(100*slid/planted).toFixed(0)}% of the way`);
  for(let i=0;i<90;i++)p.advance(dt,0,undefined,flat,0);
  assert.ok(!p.moving);
});

test('he comes to rest, so that the picture can too',()=>{
  const p=somebody(172);let n=0;
  while(p.advance(.1,0,undefined,flat,0)&&n<400)n++;
  assert.ok(n>60&&n<300);
});

test('on the stairs each foot stands on its own tread',()=>{
  const s=stairs.find(s=>s.lower==='G'&&s.upper==='F')!,run=s.steps.filter(t=>t.v[0]===1),t=run[5],x=(t.r.x+t.r.X)/2,y=(t.r.y+t.r.Y)/2;
  near(footing(x,y,t.h,limits),t.h);
  const p=somebody(172,x,y,t.h,-Math.PI/2),dt=1/60;
  let X=x,h=t.h;
  for(let i=0;i<70;i++){X+=.012;h=footing(X,y,h,limits);p.place(X,y,h,172);p.advance(dt,.012,-Math.PI/2,(u,v,w)=>footing(u,v,w,limits),h);}
  for(let i=0;i<120;i++)p.advance(dt,0,undefined,(u,v,w)=>footing(u,v,w,limits),h);
  for(const side of ['L','R']){
    const foot=p.joint(`${side}_Foot`),tread=footing(foot.x,-foot.z,h,limits),over=foot.y-tread;
    assert.ok(over>.03&&over<.32,`${side} foot is ${over.toFixed(2)} m above its tread`);
  }
});

test('seated he rests on the cushion with his soles on the floor, or lets short legs hang',()=>{
  for(const [cm,top] of [[160,.45],[176,.42],[195,.48]]){
    const p=somebody(cm);p.sit(perch({top}));p.settle();
    for(let i=0;i<90;i++)p.advance(1/60,0,undefined,flat,0);
    assert.equal(p.act,'seated');
    const hip=p.joint('Pelvis').y-top;
    assert.ok(hip>.08&&hip<.22,`hip ${hip}`);
    // At ease he crosses his ankles: one sole is on the floor, the other foot rests on it.
    const toes=['L_Toe0','R_Toe0'].map(n=>p.joint(n).y).sort((a,b)=>a-b);
    assert.ok(toes[0]>-.02&&toes[0]<.13&&toes[1]<.27,`${cm} cm: toes at ${toes}`);
  }
  const child=somebody(105);child.sit(perch());child.settle();child.advance(1/60,0,undefined,flat,0);
  assert.ok(child.joint('L_Foot').y>.12);
});

test('he sits down, lies down and gets up again by himself, and ends on clear floor',()=>{
  const p=somebody(172,.2,1.1,0,0),seat=perch({top:.6,bunk:{hip:[.5,-.4],yaw:Math.PI/2,top:.6,pillow:.16,raise:0}}),acts=new Set<string>();
  const run=(until:string)=>{for(let i=0;i<900&&p.act!==until;i++){p.advance(1/60,0,undefined,flat,0);acts.add(p.act);assert.ok(outline.length&&Number.isFinite(p.crown.y));}assert.equal(p.act,until);};
  p.sit(seat);assert.ok(p.busy);run('seated');
  p.recline();run('lying');
  for(let i=0;i<60;i++)p.advance(1/60,0,undefined,flat,0);
  const box=outline(p);assert.ok(box.max.y<1.0&&box.max.x-box.min.x>1.5,'He should lie flat along the bed');
  p.rise();run('free');
  for(const act of ['going','down','lying down','sitting up','up','leaving'])assert.ok(acts.has(act),act);
  near(p.group.position.x,0,.02);near(p.group.position.z,-.7,.02);
});

test('every kind of seat in the house can be reached and used',()=>{
  const used=new Map<string,number>(),missing=new Map<string,Seat>(),place=(s:Seat)=>`${s.id} ${s.kind} ${s.unit.x},${s.unit.y}`,open=new Set<string>();
  for(const s of seats){
    const l=byId[s.id],start=Array.from({length:16},(_,k)=>k*Math.PI/8).flatMap(a=>[.55,.8,1.1,1.4].map(r=>[a,r])).map(([a,r]):Pose|undefined=>{
      const c=(s.unit.a+s.turn)*Math.PI/180,scale=s.unit.editScale??1,u=s.unit.a*Math.PI/180;
      const x=s.bench?s.bench.stand[0]:s.unit.x+(Math.cos(u)*s.at[0]-Math.sin(u)*s.at[1])*scale+l.offset[0]+Math.sin(c+a)*r,
        y=s.bench?s.bench.stand[1]:s.unit.y+(Math.sin(u)*s.at[0]+Math.cos(u)*s.at[1])*scale+l.offset[1]-Math.cos(c+a)*r;
      return standing(l,x,y,limits)?{id:s.id,x,y,h:l.ffl}:undefined;
    }).filter(p=>!!p);
    const perch=start.map(p=>perchFor(s,172,p,limits)).find(p=>!!p);
    if(!perch){missing.set(place(s),s);continue;}
    open.add(place(s));used.set(s.kind,(used.get(s.kind)??0)+1);
    assert.ok(standing(l,...perch.path[0],limits));
    assert.ok(perch.top-perch.floor>.3&&perch.top-perch.floor<.8);
  }
  for(const kind of ['entry','sofa','armchair','chair','desk','stool','outdoor','bed','sunbed','toilet'])if(seats.some(s=>s.kind===kind))assert.ok(used.get(kind),`No ${kind} can be used`);
  for(const kind of ['sofa','chair','stool','outdoor','bed'])assert.ok(used.has(kind),kind);
  // One side of a bed may stand against the wall, but never both. The one place by the pool has cushions beside it.
  const lost=[...missing].filter(([name,s])=>!open.has(name)&&!s.bench).map(([name])=>name);
  assert.deepEqual(lost,[]);
});

test('a seat follows its sofa when the furniture is moved',()=>{
  const sofa=byId.G.items.find(i=>i.k==='sofa'&&i.y>10)!,key=pieceKey(byId.G,sofa);
  const moved={...design,furniture:replaceMoves(design.furniture,{...moves(design),[key]:[20,-10,0]})} as SeatDesign;
  const pick=(list:Seat[],x:number)=>list.filter(s=>s.kind==='sofa'&&Math.abs(s.unit.x-x)<.001&&s.unit.y>10);
  assert.ok(pick(seats,sofa.x).length>=2);
  assert.equal(pick(seatsIn(layouts.office,moved,limits.benches),sofa.x+.2).length,pick(seats,sofa.x).length);
});

test('he picks the seat he looks at, not the one behind him',()=>{
  const sofa=seats.find(s=>s.kind==='sofa'&&s.unit.y>10)!,far=perchFor(sofa,172,{id:'G',x:5.94,y:13.75,h:0},limits)!;
  const from:Pose={id:'G',x:far.path[0][0],y:far.path[0][1],h:0},yaw=far.yaw+Math.PI;
  assert.equal(seatNear(seats,from,yaw,172,limits)?.seat.kind,'sofa');
  assert.notEqual(seatNear(seats,from,far.yaw,172,limits)?.seat.unit,sofa.unit);
});

test('each television has a picture on its glass, facing the room',()=>{
  const screens=screensIn(layouts.office,design);
  assert.ok(screens.filter(s=>s.id==='G').length>=2);
  for(const s of screens){
    near(s.w/s.h,16/9,.06);
    const l=byId[s.id],x=s.at.x+Math.sin(s.yaw)*.9-l.offset[0],y=-(s.at.z+Math.cos(s.yaw)*.9)-l.offset[1];
    assert.ok(l.floor.some(r=>x>r.x&&x<r.X&&y>r.y&&y<r.Y),`${s.key} faces a wall`);
  }
});

test('the camera stays behind him, comes closer before a wall and gives up when there is no room',()=>{
  const scene=new Group(),camera=new PerspectiveCamera(65,1.6,.038,176),picker=new Picker(scene),head=new Vector3(4,5,-10),chase=new Follow();
  const look=(zoom=100)=>chase.place(camera,picker,head,Math.PI,-.05,160,zoom,1/60);
  assert.ok(look());assert.ok(camera.position.z<-12);near(camera.rotation.y,Math.PI);
  const far=camera.position.z;chase.cut();assert.ok(look(200));assert.ok(camera.position.z>far+.8,'Zooming should bring the camera closer');
  const wall=new Mesh(new BoxGeometry(4,4,.1));scene.add(wall);
  wall.position.set(4,5,-11.3);scene.updateMatrixWorld(true);picker.invalidate();
  assert.ok(look());assert.ok(camera.position.z>-11.25&&camera.position.z<-10.6);
  wall.position.z=-10.4;scene.updateMatrixWorld(true);
  assert.ok(!look());
});
