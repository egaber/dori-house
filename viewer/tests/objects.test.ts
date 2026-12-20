import './placement';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group,Mesh,MeshStandardMaterial,Vector3 } from 'three';
import { buildLevel } from '../src/architecture';
import { clearances,diningObstacles } from '../src/diningSpace';
import { changePose,emptyVariations,encodeFurniture,moves,northDiningAt,northSet,partsOf,pieceBox,
  piecesFor,replaceMoves,shifted,southSet,southTable,type Offset } from '../src/furniture';
import { layoutProblem,placementTest,readFurniture } from '../src/furnitureSpace';
import { isGardenIsland,islandSeats } from '../src/gardenDesign';
import { byId,levels } from '../src/levels';
import type { Palette } from '../src/materials';
import { clearAt,walkLimits } from '../src/navigation';
import { chairRects,tableRects } from '../src/northDining';
import { initialDesign } from '../src/options';
import { footprint,placedPoint } from '../src/plan';
import { diningBounds,patioSofa } from '../src/south';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const d={...initialDesign,office:'office' as const,furniture:emptyVariations()};
const pieces=piecesFor(byId.G,d);
function edited(key:string,offset:Offset,base=d){
  return {...base,furniture:replaceMoves(base.furniture,changePose(moves(base),key,offset))};
}

test('scaled parts, rotated chairs and kitchen stools follow one pivot, and the source stays intact',()=>{
  for(const p of pieces.filter(p=>p.item.k==='island'||p.item.k==='dining')){
    const before=structuredClone(p.home),i=shifted(p.home,[10,-20,90,75]);
    const children=partsOf(i,p.key,d),plain=partsOf(p.home,p.key,d);
    assert.ok(children.length>=5);
    children.forEach((m,j)=>{
      near(m.x,i.x-.75*(plain[j].y-p.home.y));
      near(m.y,i.y+.75*(plain[j].x-p.home.x));
      near(pieceBox(m).u,.75*plain[j].w/2);near(pieceBox(m).v,.75*plain[j].d/2);
      near(m.a,plain[j].a+90);
    });
    assert.deepEqual(p.home,before);
    const a=footprint(p.home),b=footprint(i);near(a.X-a.x,(b.Y-b.y)/.75);
  }
});

test('each source can be removed without losing a key; restoring retains its size and validates space',()=>{
  for(const l of levels){
    const all=piecesFor(l,d);
    for(const p of all){
      const hidden=edited(p.key,[0,0,0,80,1]),q=piecesFor(l,hidden).find(q=>q.key===p.key)!;
      assert.deepEqual(q.source,p.source);
      if(p.key!==northSet&&p.key!==southSet)assert.equal(q.source,p.source);
      assert.equal(q.item.deleted,true);assert.deepEqual(partsOf(q.item,q.key,hidden),[]);
      assert.equal(layoutProblem(hidden),'');
      assert.equal(layoutProblem(edited(p.key,[0,0,0,80])),'',p.key);
    }
  }
  const table=pieces.find(p=>p.label==='South Coffee table')!;
  const check=placementTest(byId.G,d,table);
  assert.equal(check(shifted(table.home,[-5,0,-15,80])),'');
  assert.ok(check(shifted(table.home,[0,0,0,250])));
  const hidden=edited(table.key,[-5,0,-15,80,1]);
  assert.deepEqual(readFurniture(encodeFurniture(hidden.furniture,'placement'),'placement',d),hidden.furniture);
  const restored=edited(table.key,[-5,0,-15],hidden);
  assert.deepEqual(moves(restored)[table.key],[-5,0,-15,80]);
  assert.deepEqual(moves(edited(table.key,[0,0,0,100],restored)),{});
});

test('walking, sitting, table clearances and placement omit deleted assemblies',()=>{
  const island=pieces.find(p=>isGardenIsland(p.item))!,sofa=pieces.find(p=>p.source===patioSofa)!;
  const hide:Offset=[0,0,0,90,1];
  const empty=[island.key,sofa.key,northSet,southSet].reduce((state,key)=>edited(key,hide,state),d);
  const before=walkLimits(d),after=walkLimits(empty),{x,y}=island.item;
  assert.ok(!clearAt(x,y,byId.G.ffl,before)&&clearAt(x,y,byId.G.ffl,after));
  assert.ok(!after.benches.some(b=>b.outside)&&before.benches.some(b=>b.outside));
  const north=northDiningAt(empty);
  assert.deepEqual(chairRects(north),[]);assert.deepEqual(tableRects(north.northTable,north),[]);
  assert.deepEqual(diningBounds(empty.southDining,southTable(empty)),[]);
  assert.ok(!diningObstacles(byId.G,empty).some(o=>o.name==='island'&&o.r.y>10));
  assert.ok(clearAt(...north.northTable,byId.G.ffl,after));
  const scaled=northDiningAt(edited(northSet,[0,0,0,50]));
  const bounds=tableRects(scaled.northTable,scaled);
  near(bounds[0].X-bounds[0].x,.60);
  const east=clearances(scaled.northTable,diningObstacles(byId.G,d),12,scaled).find(g=>g.dir==='east')!;
  near(east.from[0]-scaled.northTable[0],.30);
});

test('a scaled or deleted island is a single visible 3D assembly even after changing kitchen finishes',()=>{
  const p=new Proxy({stoneDepth:()=>.02} as Palette,{get(target,key){
    if(!Reflect.has(target,key))Reflect.set(target,key,new MeshStandardMaterial());
    return Reflect.get(target,key);
  }});
  const l=byId.G,model=buildLevel(l,p),island=pieces.find(p=>isGardenIsland(p.item))!;
  const scaled=edited(island.key,[3,0,-15,75]);
  assert.equal(layoutProblem(scaled),'');
  model.arrange(scaled);
  const node=model.group.getObjectByName('Garden island')!;
  assert.ok(node instanceof Group&&node.visible);assert.equal(node.userData.furniture,island.key);
  near(node.scale.x,.75);near(node.scale.y,.75);near(node.scale.z,.75);
  const actual=piecesFor(l,scaled).find(q=>q.key===island.key)!.item;
  assert.ok(isGardenIsland(actual));
  const seat=islandSeats(actual)[0],[x,y]=placedPoint(actual,seat.x,seat.y);
  const pos=node.getObjectByName('Oak stool 1')!.getWorldPosition(new Vector3());
  near(pos.x,x);near(pos.z,-y);
  const hidden=edited(island.key,[3,0,-15,75,1]);
  model.arrange(hidden);model.kitchen!.select({...hidden,islandFront:'glass'});
  assert.equal(node.visible,false);
  model.arrange(scaled);assert.ok(node.visible);near(node.scale.y,.75);
  model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
});
