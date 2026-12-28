import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Box3,Matrix4,Vector3,type BufferGeometry } from 'three';
import { inside,rect } from '../src/plan';
import { plantingFor } from '../src/planting';
import { bakeHerbs,bakeLeaves,PlantLibrary,type CrownKind,type HerbKind } from '../src/plants';
import { poolUniforms,setBasins,setPoolLamps,waterHeight } from '../src/poolWater';
import { gardenLights } from '../src/night';
import { fittingRect,groundAt,readYard,writeYard,yard,yardFacts,yardGrounds,yardPlans } from '../src/yardPlans';

const raw=gunzipSync(readFileSync(new URL('../src/assets/plants.bin',import.meta.url)));
const plants=new PlantLibrary(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength) as ArrayBuffer);
const highest=(a:ArrayLike<number>)=>{let top=-Infinity;for(let i=0;i<a.length;i++)top=Math.max(top,a[i]);return top;};
const finite=(g:BufferGeometry)=>Object.values(g.attributes).every(a=>Array.from(a.array as ArrayLike<number>).every(Number.isFinite));

test('every garden layout stays inside the walls and keeps the pool clear',()=>{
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
});

test('garden layouts survive an address and unknown ones are reported',()=>{
  for(const {id} of yardPlans){
    const q=new URLSearchParams();writeYard(q,id);
    assert.equal(readYard(q.get('garden')),id);
  }
  assert.equal(readYard('moat'),null);
});

test('plants grow only in beds, and always the same ones',()=>{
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
    const u=poolUniforms(),lamps=gardenLights(y).lenses;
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
