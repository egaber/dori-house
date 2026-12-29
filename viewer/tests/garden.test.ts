import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { register } from 'tsx/esm/api';
import { Box3,Matrix4,Mesh,Texture,Vector3,type BufferGeometry,type WebGLRenderer } from 'three';
import { Nursery,species } from '../src/foliage';
import { defaultGarden,frontTree,gardenTrees,greenOn,picksHere,readGarden,readTrees,rearTrees,toggleGreen,treeAt,writeGarden,type GardenChoice } from '../src/gardenChoices';
import { inside,rect } from '../src/plan';
import { grownAs,plantingFor,seedling } from '../src/planting';
import { bakeHerbs,bakeLeaves,PlantLibrary,type CrownKind,type HerbKind,type LooseLeaf } from '../src/plants';
import { poolUniforms,setBasins,setPoolLamps,waterHeight } from '../src/poolWater';
import { gardenLights } from '../src/night';
import { pickTree,planted,replanted,treeKind,treeKinds } from '../src/trees';
import { yardPlan,yardPlans } from '../src/yardPlans';

const raw=gunzipSync(readFileSync(new URL('../src/assets/plants.bin',import.meta.url)));
const plants=new PlantLibrary(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength) as ArrayBuffer);
const highest=(a:ArrayLike<number>)=>{let top=-Infinity;for(let i=0;i<a.length;i++)top=Math.max(top,a[i]);return top;};
const finite=(g:BufferGeometry)=>Object.values(g.attributes).every(a=>Array.from(a.array as ArrayLike<number>).every(Number.isFinite));

/** Each drawing of the house places the plot, its lightwells and the garden on load. */
async function onPlan<T>(id:string,check:(house:{yards:typeof import('../src/yardPlans');walls:typeof import('../src/gardenWalls');levels:typeof import('../src/levels');nav:typeof import('../src/navigation');plan:typeof import('../src/plan');planting:typeof import('../src/planting')})=>T){
  const page=register({namespace:`garden-${id}`}),load=<M,>(file:string)=>page.import(`../src/${file}.ts`,import.meta.url) as Promise<M>;
  Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}`}},configurable:true});
  try{
    const levels=await load<typeof import('../src/levels')>('levels'),plan=await load<typeof import('../src/plan')>('plan');
    return check({levels,plan,yards:await load('yardPlans'),walls:await load('gardenWalls'),nav:await load('navigation'),planting:await load('planting')});
  }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
}
const drawings=['main','placement','central','sketch'];

for(const id of drawings)test(`${id}: every garden layout stays inside the walls and keeps the pool clear`,()=>onPlan(id,({yards:{fittingRect,groundAt,yard,yardFacts,yardGrounds,yardPlans}})=>{
  assert.equal(yardPlans.length,6);
  assert.equal(new Set(yardPlans.map(y=>y.id)).size,6);
  for(const y of yardPlans){
    for(const p of y.patches)for(const [u,v] of p.shape)assert.ok(u>=yard.x-.01&&u<=yard.X+.01&&v>=12.5&&v<=yard.Y+.01,`${y.id}: paving at ${u}, ${v}`);
    for(const t of y.trees){
      assert.ok(u(t.x,yard.x,yard.X)&&t.y<yard.Y,`${y.id}: tree outside the walls`);
      const on=groundAt(y,t.x,t.y);
      assert.ok(on!=='water'&&on!=='coping'&&on!=='grate',`${y.id}: tree on ${on}`);
    }
    if(y.pool)for(const f of y.fittings){
      const a=fittingRect(f),b=y.pool.water;
      assert.ok(a.X<=b.x||b.X<=a.x||a.Y<=b.y||b.Y<=a.y,`${y.id}: ${f.k} stands in the water`);
    }
    const f=yardFacts(y.id),whole=yardGrounds.reduce((sum,r)=>sum+(r.X-r.x)*(r.Y-r.y),0);
    assert.ok(Math.abs(f.water+f.lawn+f.paving+f.deck+f.planting-whole)<whole*.02,`${y.id}: areas do not add up`);
  }
  function u(v:number,lo:number,hi:number){return v>lo&&v<hi;}
}));

for(const id of drawings)test(`${id}: a visitor can stand at every garden viewpoint, whatever is planted there`,()=>onPlan(id,({yards:{isYardView,yardPlans,yardStop},levels:{byId},nav:{standing,walkLimits}})=>{
  const stops=byId.G.stops.filter(s=>isYardView(s.name)&&!s.name.endsWith('from above'));
  assert.ok(stops.length>=10,`${stops.length} garden viewpoints`);
  for(const {id:yard,trees} of yardPlans){
    const picks=Object.fromEntries(trees.map(t=>[t.slot,'willow' as const])),limits=[{},picks].map(t=>walkLimits({yard,trees:t} as never));
    for(const s of stops)for(const l of limits)assert.ok(standing(byId.G,...yardStop(s,yard).pos,l),`${yard}: ${s.name}`);
  }
}));

for(const id of drawings)test(`${id}: climbers face the garden and leave every opening clear`,()=>onPlan(id,({walls:{gardenFaces,wellFaces},yards:{yard,yardWallHeight},levels:{byId},nav:{stairs},plan:{inside,sillOf,wallRect}})=>{
  const at=(f:(typeof gardenFaces)[number],u:number,off:number)=>f.axis==='x'?[u,f.line+f.out*off] as const:[f.line+f.out*off,u] as const;
  // The three walls of the rear garden, over their whole height.
  for(const f of gardenFaces.slice(0,3)){
    const u=((f.axis==='y'?Math.max(f.lo,yard.y):f.lo)+f.hi)/2;
    assert.ok(inside(yard,...at(f,u,.3))&&!inside(yard,...at(f,u,-.1))&&f.top>yardWallHeight&&f.bottom===0);
  }
  const {B}=byId,steps=stairs.filter(s=>s.exterior).flatMap(s=>s.steps),faces=wellFaces(B,steps);
  // All around every lightwell.
  for(const r of B.deck){
    const round=2*(r.X-r.x+r.Y-r.y),covered=faces.filter(f=>inside(r,...at(f,(f.lo+f.hi)/2,.2))).reduce((sum,f)=>sum+f.hi-f.lo,0);
    assert.ok(covered>round*.80,`${covered.toFixed(1)} of ${round.toFixed(1)} m around ${JSON.stringify(r)}`);
  }
  for(const f of faces){
    assert.ok(f.bottom===B.ffl&&f.top<0&&f.hi>f.lo);
    assert.ok(B.deck.some(r=>inside(r,...at(f,(f.lo+f.hi)/2,.2)))&&!B.floor.some(r=>inside(r,...at(f,(f.lo+f.hi)/2,.2))),'a climber inside a room');
  }
  // Each window and door on a lightwell is spared on that side.
  for(const w of B.walls)for(const g of w.gaps){
    const r=wallRect(w,g.at,g.at+g.w),f=faces.find(f=>f.axis===w.axis&&Math.abs(f.line-w.line)<w.t&&f.lo<g.at+.01&&f.hi>g.at+g.w-.01);
    if(f)assert.ok(f.bare.some(b=>b.x<=g.at+.001&&b.X>=g.at+g.w-.001&&b.y<=B.ffl+sillOf(g)+.001&&b.Y>=B.ffl+sillOf(g)+g.h-.001),`${g.id} at ${JSON.stringify(r)} is overgrown`);
  }
  if(id==='main')assert.equal(steps.length,0);
  else assert.ok(steps.length>10&&faces.some(f=>f.bare.length>steps.length/2),'ivy hangs over the outside stair');
}));

test('garden choices survive an address and unknown ones are reported',()=>{
  const q=new URLSearchParams('plan=main');
  for(const {id} of yardPlans)for(const greenWalls of ['all','garden','wells','off'] as const){
    const d:GardenChoice={yard:id,trees:{[`${id}.1`]:'none',front:'lemon','lane.0':'carob'},greenWalls};
    writeGarden(q,d);assert.deepEqual(readGarden(q),d);
  }
  writeGarden(q,defaultGarden);assert.equal(q.toString(),'plan=main');
  assert.deepEqual(readGarden(q),defaultGarden);
  for(const bad of ['garden=moat','trees=plan.2','trees=plan.2.palm','trees=moat.2.olive','trees=front.olive~front.lemon','greenWalls=yes'])assert.equal(readGarden(new URLSearchParams(bad)),null,bad);
  let d=defaultGarden;
  for(const [part,want] of [['garden','wells'],['wells','off'],['garden','garden'],['wells','all']] as const){
    d={...d,greenWalls:toggleGreen(d,part)};assert.equal(d.greenWalls,want);
    assert.equal(greenOn(d,part),want===part||want==='all');
  }
});

test('any tree can stand in any place, and only that place changes',()=>{
  assert.deepEqual(new Set(yardPlans.map(y=>y.trees.filter(t=>t.kind==='willow').length)),new Set([1]),'one willow in every layout');
  const slots=[...yardPlans.flatMap(y=>y.trees),frontTree].map(t=>t.slot);
  assert.equal(new Set(slots).size,slots.length);
  for(const slot of slots)assert.equal(treeAt(slot)?.slot,slot);
  for(const y of yardPlans)for(const place of y.trees)for(const {id} of treeKinds){
    const [now]=planted([place],{[place.slot]:id}),kind=treeKind(id);
    assert.deepEqual([now.x,now.y,now.slot,now.kind],[place.x,place.y,place.slot,id]);
    assert.ok(now.r>=.5&&now.r<=Math.max(place.r,kind.r)*1.001&&now.h>2&&now.h<6.2,`${id} at ${place.slot}: ${now.h} × ${now.r}`);
    assert.ok(species[grownAs[id]],id);
  }
  const plan=yardPlan('plan'),[place]=plan.trees;
  assert.equal(replanted(place,'none'),undefined);assert.equal(replanted(place,undefined),place);
  const picks=pickTree(pickTree({},place,'olive'),plan.trees[2],'none');
  assert.deepEqual(picks,{[place.slot]:'olive',[plan.trees[2].slot]:'none'});
  assert.deepEqual(pickTree(picks,place,place.kind),{[plan.trees[2].slot]:'none'},'the original tree is not a change');
  assert.deepEqual(readTrees('plan.0.olive~plan.2.none'),picks);
  assert.equal(rearTrees('plan',picks).length,plan.trees.length-1);
  assert.equal(gardenTrees({yard:'plan',trees:{...picks,front:'none'}}).length,plan.trees.length-1);
  assert.deepEqual(picksHere({yard:'lane',trees:{...picks,front:'lemon'}}),['front']);
  // The beds stay as they are. Only the fallen leaves follow the trees.
  const before=plantingFor(plan),after=plantingFor(plan,rearTrees('plan',picks));
  assert.equal(after.clumps,before.clumps);assert.equal(after.shrubs,before.shrubs);
  assert.deepEqual(after.trees.slice(1),before.trees.slice(1).filter(t=>t.slot!==plan.trees[2].slot));
  assert.notDeepEqual(after.litter,before.litter);
  assert.deepEqual(plantingFor(plan,plan.trees,false).climbers.map(c=>c.id),before.climbers.map(c=>c.id).filter(c=>c!=='ivy'));
  assert.deepEqual(seedling(place),before.trees[0]);
});

test('lanterns follow the trees that are lit',()=>{
  const plan=yardPlan('plan'),all=gardenLights(plan,plan.trees),none=gardenLights(plan,[]);
  assert.equal(all.trees.length,plan.trees.filter(t=>t.kind!=='laurel').length);
  assert.equal(none.trees.length,0);assert.ok(none.path.length===all.path.length&&all.spots.length>=2);
});

for(const id of ['main','placement'])test(`${id}: plants grow only in beds, and always the same ones`,()=>onPlan(id,({planting:{plantingFor},yards:{groundAt,yard,yardPlans}})=>{
  for(const y of yardPlans){
    const p=plantingFor(y),tall=[...p.shrubs,...p.clumps.filter(c=>c.level===undefined)];
    assert.deepEqual(plantingFor(y),p,y.id);
    assert.equal(p.trees.length,y.trees.length);
    assert.ok(p.shrubs.length>=2&&p.clumps.length>40&&new Set(p.clumps.map(c=>c.kind)).size>=5,`${y.id}: sparse planting`);
    for(const c of tall)assert.equal(groundAt(y,c.x,c.y),'bed',`${y.id}: a plant on ${groundAt(y,c.x,c.y)}`);
    for(const c of p.climbers)assert.ok([yard.x,yard.X].includes(c.x)||c.y===yard.Y,`${y.id}: a climber without a wall`);
    assert.ok(p.climbers.some(c=>c.id==='bougainvillea'),`${y.id}: nothing flowers on the walls`);
    for(const l of p.litter)for(const s of l.spots){
      const on=groundAt(y,s.x,s.y);
      assert.ok(on&&on!=='water'&&on!=='grate'&&Number.isFinite(s.level),`${y.id}: a dropped leaf on ${on}`);
    }
  }
}));

test('loose leaves on a wall keep their place, direction and bounds',()=>{
  const y=new Vector3(0,-1,0),z=new Vector3(1,0,0),leaves:LooseLeaf[]=Array.from({length:40},(_,i)=>({at:new Vector3(.05,i*.05,0),along:y,face:z,up:z,length:.06,hue:0,sky:1}));
  const g=plants.loose('ivy',leaves,3),{position:p,leafOffset:o,normal:n}=g.attributes;
  assert.equal(g.index!.count,leaves.length*12);assert.equal(g.userData.leaves,leaves.length);assert.ok(finite(g));
  const heights=new Set<number>();
  for(let i=0;i<p.count;i+=6){
    heights.add(+p.getY(i).toFixed(3));
    // The tip hangs below the petiole, and the face looks away from the wall.
    assert.ok(o.getY(i+4)*g.userData.longest<-.05&&n.getX(i+1)>.8);
  }
  assert.equal(heights.size,leaves.length);
  assert.ok(g.boundingBox!.min.y<-.03&&g.boundingBox!.max.y<2.2);
});

test('a green wall covers its face, wraps the top and leaves the windows clear',async()=>{
  const {greenWall}=await import('../src/greenWalls'),{MeshBasicMaterial}=await import('three');
  const window=rect(1.2,.5,2.1,1.3),face={axis:'y' as const,line:4,out:1 as const,lo:0,hi:5,bottom:0,top:1.6,loose:[false,false] as [boolean,boolean],cap:.2,bare:[window]};
  // Only geometry is built here. The leaves need no graphics card.
  const nursery={plants,clothe:(name:string,g:BufferGeometry)=>({mesh:Object.assign(new Mesh(g,new MeshBasicMaterial()),{name}),keep(){}})};
  const {group,trees,dispose}=greenWall('test',[face],nursery as never,new MeshBasicMaterial(),60);
  const mat=group.children[0] as Mesh<BufferGeometry>,p=mat.geometry.attributes.position,index=mat.geometry.index!,box=new Box3().setFromBufferAttribute(p as never);
  assert.ok(finite(mat.geometry));
  assert.ok(box.max.x>4.05&&box.max.x<4.17&&box.min.x<3.8&&box.max.y>1.6&&box.max.y<1.8&&box.min.y<.01,JSON.stringify(box));
  for(let i=0;i<index.count;i+=3){
    const [u,h,x]=[0,1,2].reduce((s,k)=>[s[0]-p.getZ(index.getX(i+k))/3,s[1]+p.getY(index.getX(i+k))/3,s[2]+p.getX(index.getX(i+k))/3],[0,0,0]);
    assert.ok(x<3.9||!inside(rect(window.x,window.y,window.X,window.Y),u,h),`ivy across the window at ${u}, ${h}`);
  }
  assert.ok(trees.length>=1&&trees.every(t=>t.leaves.geometry.userData.leaves>50));
  dispose();
  // Two walls in one plane meet without a gap.
  const wells=[[0,2],[2,5]].map(([lo,hi])=>({axis:'y' as const,line:4,out:1 as const,lo,hi,bottom:-3,top:-.1,loose:[false,false] as [boolean,boolean],bare:[]})),pair=greenWall('pair',wells,nursery as never,new MeshBasicMaterial(),5);
  const [a,b]=pair.group.children.slice(0,2).map(m=>{
    const q=(m as Mesh<BufferGeometry>).geometry.attributes.position,edge:string[]=[];
    for(let i=0;i<q.count;i++)if(Math.abs(q.getZ(i)+2)<.02)edge.push(`${q.getX(i).toFixed(3)} ${q.getY(i).toFixed(3)}`);
    return edge;
  });
  assert.ok(a.length>10);assert.deepEqual(a,b);
  pair.dispose();
});

test('the packed plants decode into complete, bounded meshes',()=>{
  const {atlas,crowns,herbs,size:[W,H]}=plants.head;
  for(const [name,boxes] of Object.entries(atlas))for(const [x,y,w,h] of boxes)assert.ok(x>=0&&y>=0&&x+w<=W&&y+h<=H,`${name} leaves the atlas`);
  for(const kind of Object.keys(crowns) as CrownKind[]){
    const g=plants.leaves(kind,'laurel'),wood=plants.wood(kind),n=plants.crown(kind).count;
    assert.equal(g.attributes.position.count,n*6,kind);assert.equal(g.index!.count,n*12,kind);
    for(const m of [g,wood]){
      assert.ok(finite(m),`${kind}: broken numbers`);
      assert.ok(highest(m.index!.array)<m.attributes.position.count,`${kind}: broken faces`);
    }
    const {min,max}=new Box3().setFromBufferAttribute(g.attributes.position as never);
    assert.ok(min.y>-.2&&max.y<6&&max.x-min.x<7&&max.y-min.y>.4,`${kind}: ${min.toArray()} ${max.toArray()}`);
  }
  for(const kind of Object.keys(herbs) as HerbKind[]){
    const g=plants.herb(kind);
    assert.ok(finite(g)&&highest(g.index!.array)<g.attributes.position.count,kind);
    assert.ok(g.userData.height>.05&&g.userData.height<1.4,`${kind} is ${g.userData.height} m tall`);
  }
});

test('photographs receive real leaves at the place of the tree',()=>{
  const world=new Matrix4().makeRotationY(1.1).setPosition(7,0,-20),source=plants.leaves('olive','olivetwig'),g=bakeLeaves(source,.2,2,world);
  assert.equal(g.index!.count,Math.round(source.userData.leaves*.2)*12);
  assert.ok(finite(g));
  const middle=new Box3().setFromBufferAttribute(g.attributes.position as never).getCenter(new Vector3());
  assert.ok(Math.hypot(middle.x-7,middle.z+20)<1.2&&middle.y>1,middle.toArray().join());
  const bed=bakeHerbs(plants.herb('mondo'),Float32Array.from([1,0,-2,1,3,0,-4,.5]),Float32Array.from([1,0,0,1,0,1,0,1])),b=new Box3().setFromBufferAttribute(bed.attributes.position as never);
  assert.ok(finite(bed)&&b.min.x>.5&&b.max.x<3.5&&b.min.z<-3.8&&b.max.z>-2.5);
});

test('the water shader holds every pool, tread and lamp',()=>{
  const front=rect(.22,-5.30,6.72,-3.10);
  for(const y of yardPlans){
    const u=poolUniforms(),lamps=gardenLights(y,y.trees).lenses;
    setBasins(u,front,y.pool);setPoolLamps(u,lamps);
    assert.deepEqual(u.basins.value[0].toArray(),[front.x,-front.Y,front.X,-front.y]);
    assert.equal(u.stepTop.value.filter(v=>v>-9).length,y.pool?.steps.length??0,`${y.id}: a tread is missing`);
    assert.equal(u.lamps.value.filter(v=>v.y>-9).length,lamps.length,`${y.id}: a pool lamp is missing`);
    for(const v of u.lamps.value)if(v.y>-9)assert.ok(v.y<waterHeight);
    if(y.pool)for(const {r,depth} of y.pool.steps){
      const w=y.pool.water;
      assert.ok(r.x>=w.x-.001&&r.X<=w.X+.001&&r.y>=w.y-.001&&r.Y<=w.Y+.001&&depth>0&&depth<1.4,`${y.id}: tread outside the pool`);
      assert.ok(inside(w,(r.x+r.X)/2,(r.y+r.Y)/2));
    }
  }
});

test('all plants share their materials, and each brings its own look to the draw call',()=>{
  const bark={map:new Texture(),normalMap:new Texture()},nursery=new Nursery(plants,new Texture(),{olive:bark,shade:bark,feather:bark,plain:bark});
  const olive=nursery.tree('olive',2,3,3,1.2,0),lemon=nursery.tree('citrus',5,3,3,1.2,1),bed=nursery.bed('mondo',[{x:1,y:1,size:1,turn:0}]);
  assert.equal(olive.leaves.material,lemon.leaves.material);assert.equal(olive.leaves.customDepthMaterial,lemon.leaves.customDepthMaterial);
  assert.notEqual(olive.leaves.material,bed.material);
  /** What reaches the shader when this mesh is drawn. */
  const drawn=(m:typeof olive.leaves,camera={userData:{}},shadow=false)=>{
    const values=new Map<number,number[]>(),r={getContext:()=>({vertexAttrib4f:(at:number,...v:number[])=>values.set(at,v)})} as unknown as WebGLRenderer;
    if(shadow)m.onBeforeShadow(r,m,camera as never,camera as never,m.geometry,m.material,null as never);
    else m.onBeforeRender(r,null as never,camera as never,m.geometry,m.material,null as never);
    return {values,count:m.geometry.drawRange.count};
  };
  olive.detail(1,1);lemon.detail(30,1);
  const close=drawn(olive.leaves),far=drawn(lemon.leaves),blurred=drawn(olive.leaves,{userData:{coarse:true}}),shade=drawn(olive.leaves,undefined,true);
  assert.notDeepEqual(close.values.get(14),far.values.get(14),'silver olive leaves are not lemon leaves');
  assert.equal(close.count,olive.leaves.geometry.index!.count);assert.equal(close.values.get(13)![0],1);
  assert.ok(far.count<lemon.leaves.geometry.index!.count*.2&&far.values.get(13)![1]>1,'fewer and larger leaves from afar');
  for(const few of [blurred,shade])assert.ok(few.count<close.count*.43&&few.count>close.count*.41,'mirrors and shadows need fewer leaves');
  assert.ok(drawn(bed).values.has(14)&&!drawn(bed).values.has(13));
  nursery.dispose();
});

test('fallen leaves of every kind lie in one mesh, each with its own colour',()=>{
  const bark={map:new Texture(),normalMap:new Texture()},nursery=new Nursery(plants,new Texture(),{olive:bark,shade:bark,feather:bark,plain:bark});
  const heaps=plantingFor(yardPlans[0]).litter,m=nursery.litter(heaps),count=heaps.reduce((n,h)=>n+h.spots.length,0),{position,herbAt,leafFace}=m.geometry.attributes;
  assert.ok(heaps.length>1&&count>20);
  assert.equal(position.count,count*6);assert.equal(m.geometry.index!.count,count*12);assert.ok(finite(m.geometry));
  assert.equal(highest(m.geometry.index!.array),position.count-1);
  const tints=new Set(Array.from({length:position.count},(_,i)=>[leafFace.getX(i),leafFace.getY(i),leafFace.getZ(i)].map(v=>v.toFixed(2)).join()));
  assert.deepEqual(tints,new Set(heaps.map(h=>h.tint.map(v=>v.toFixed(2)).join())));
  for(let i=0;i<position.count;i+=6)assert.ok(m.geometry.boundingBox!.containsPoint(new Vector3(herbAt.getX(i),herbAt.getY(i),herbAt.getZ(i))));
  const flat=(m.userData.bake as ()=>BufferGeometry)();
  assert.equal(flat.index!.count,count*12);assert.ok(finite(flat));
  nursery.dispose();
});
