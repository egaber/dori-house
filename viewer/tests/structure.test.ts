import './placement';
import assert from 'node:assert/strict';
import { afterEach,describe,it } from 'node:test';
import { register } from 'tsx/esm/api';
import { initialDesign } from '../src/options';
import { byId,layouts } from '../src/levels';
import { clearAt,landingGuards,stairs,standing,gardenUp,walkLimits } from '../src/navigation';
import { applyModelEdits,addGap,addWall,isEmpty,levelElements,noEdits,readModelEdits,setGapEdit,setItemEdit,setSlabEdit,setWallEdit,writeModelEdits } from '../src/structure';
import type { ModelEdits } from '../src/structure';
import { gardenFront } from '../src/gardenDesign';
import { addCatalogItem,copyItem,deleteItem,editItem,findItem,followers,moveWall,editStair,pruneFurniture } from '../src/cadEdit';
import { outletPose } from '../src/catalog';
import { H,V,win } from '../src/plan';
import { emptyVariations,encodeFurniture,pieceKey } from '../src/furniture';
import { readFurniture } from '../src/furnitureSpace';
import { exportJSON,importJSON } from '../src/planStore';
import { addVersion,readVersions } from '../src/planVersions';
import { ModelHistory } from '../src/modelHistory';
import { core,flightWidth } from '../src/switchback';

const G=byId.G,near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const design={...initialDesign,office:'office' as const,furniture:emptyVariations()};
const wallAt=(axis:'x'|'y',line:number,lo?:number)=>levelElements(G).walls.find(r=>r.wall.axis===axis&&Math.abs(r.wall.line-line)<1e-9&&(lo===undefined||r.wall.lo===lo))!;
afterEach(()=>applyModelEdits(noEdits));

describe('plan editor model',()=>{
  it('saves catalog items, including the height and source of an edited copy, in both floor variants and portable plans',async()=>{
    let [doc,key]=addCatalogItem(noEdits,'G','pendant',[11.19,11.75]);
    applyModelEdits(doc);
    doc=editItem(doc,findItem(G,key)!,{mountCm:115});
    applyModelEdits(doc);
    const [copies,copy]=copyItem(doc,G,findItem(G,key)!);
    applyModelEdits(copies);
    doc=deleteItem(copies,findItem(G,key)!);
    doc=editItem(doc,findItem(G,copy)!,{x:11.19,y:11.75});
    [doc,key]=addCatalogItem(doc,'G','fig',[3.3,4.1]);
    const raw=writeModelEdits(doc);
    const loaded=await importJSON(exportJSON('Lighting',new URLSearchParams({model:raw,plan:'placement'})));
    applyModelEdits(readModelEdits(loaded.params.get('model'))!);
    const fixture=findItem(G,copy)!.item,tree=findItem(G,key)!.item;
    assert.ok(fixture.k==='pendant'&&fixture.mountCm===115);
    assert.equal(fixture,findItem(layouts.bridge.G,copy)!.item);
    assert.equal(pieceKey(G,tree),`G-plant-${key}`);
    assert.ok(tree.k==='plant'&&tree.style===2);
    assert.ok(standing(G,11.19,11.75,walkLimits(design)));
    assert.equal(G.items.filter(i=>i.k==='pendant').length,1);
    for(const invalid of [{from:'unknown'},{from:'toString'},{mountCm:160},{mountCm:20.5},{w:.48},{a:34},{from:'pot'}]){
      assert.equal(readModelEdits(JSON.stringify({newItems:[{...doc.newItems![0],...invalid}]})),null);
    }
    assert.equal(readModelEdits(writeModelEdits(addCatalogItem(noEdits,'A','gypsum',[2,3])[0])),null);
  });

  it('snaps a socket to the room side and respects raised sills and wall ends',()=>{
    const walls=[H(3,1,6,.12,[win('test',2,2,1.2,.8)]),V(6,3,8,.12)];
    assert.deepEqual(outletPose(G,walls,3,2.84,30),{x:3,y:2.93,a:0});
    assert.equal(outletPose(G,walls,3,2.84,90),undefined);
    assert.equal(outletPose(G,walls,5.9,4,30)?.a,-90);
    assert.equal(outletPose(G,walls,6.1,4,30)?.a,90);
    assert.equal(outletPose(G,walls,5.9,9,30),undefined);
  });

  it('writes one canonical, millimetre form and rejects damaged documents',()=>{
    const doc:ModelEdits={items:{'G-sofa-1-2':{y:2,x:1.23449}},newWalls:[{id:'n1',level:'G',axis:'y',line:3,lo:1,hi:2.5,t:.1}]};
    const raw=writeModelEdits(doc);
    assert.equal(raw,'{"items":{"G-sofa-1-2":{"x":1.234,"y":2}},"newWalls":[{"axis":"y","hi":2.5,"id":"n1","level":"G","line":3,"lo":1,"t":0.1}]}');
    assert.equal(writeModelEdits(readModelEdits(raw)!),raw);
    assert.equal(writeModelEdits(noEdits),'');
    assert.ok(isEmpty(readModelEdits('')!));
    for(const bad of ['{','[]','{"x":{}}','{"walls":{"bad":{"line":1}}}','{"items":{"G-sofa-1-2":{"x":"1"}}}',
      '{"items":{"G-sofa-1-2":{}}}','{"items":{"G-sofa-1-2":{"x":1,"z":2}}}',
      '{"newWalls":[{"id":"n1","level":"G","axis":"y","line":3,"lo":2,"hi":1,"t":0.1}]}',
      '{"newWalls":[{"id":"n1","level":"G","axis":"y","line":3,"lo":1,"hi":2,"t":0.1},{"id":"n1","level":"G","axis":"y","line":4,"lo":1,"hi":2,"t":0.1}]}',
      '{"newGaps":[{"id":"d1","wall":"n1","kind":"hatch","at":1,"w":1,"h":1}]}'])
      assert.equal(readModelEdits(bad),null,bad);
  });

  it('edits the shared level objects in place and restores the drawing exactly',()=>{
    const pristine=JSON.stringify({walls:G.walls,items:G.items,floor:G.floor,wet:G.wet}),objects=[...G.walls];
    const els=levelElements(G),bath=wallAt('x',9.25),door=els.gaps.find(r=>r.wall===bath.wall)!;
    const toilet=els.items.find(r=>r.item.k==='toilet')!,wet=els.slabs.find(r=>r.kind==='wet')!,key=pieceKey(G,toilet.item),x0=toilet.item.x;
    let doc=wallLine(noEdits,bath.key,9.40);
    doc=setGapEdit(doc,door.key,{w:.9,swing:-1});
    doc=setItemEdit(doc,toilet.key,{x:x0+.3,a:45});
    doc=setSlabEdit(doc,wet.key,{deleted:true});
    const [withWall,id]=addWall(doc,{level:'G',axis:'y',line:2,lo:1,hi:3,t:.1});
    [doc]=addGap(withWall,{wall:id,kind:'window',at:1.5,w:.8,h:1.2,sill:.9});
    applyModelEdits(doc);
    near(bath.wall.line,9.40);near(door.gap.w,.9);assert.equal(door.gap.swingSide,-1);
    near(toilet.item.x,x0+.3);
    assert.equal(toilet.item.a,45);assert.equal(pieceKey(G,toilet.item),key,'Layouts keep addressing a moved piece');
    assert.ok(!G.wet.includes(wet.rect));
    const added=G.walls.find(w=>w.line===2&&w.axis==='y')!;
    assert.ok(layouts.bridge.G.walls.includes(added),'The bridge study shares the edited ground floor');
    assert.deepEqual(added.gaps.map(g=>[g.id,g.sill,g.pass]),[['N1',.9,false]]);
    applyModelEdits(noEdits);
    assert.equal(JSON.stringify({walls:G.walls,items:G.items,floor:G.floor,wet:G.wet}),pristine);
    assert.ok(objects.every((w,j)=>G.walls[j]===w),'Renderers keep the same wall objects');
  });

  it('drags the walls ending on a moved wall and the floor along it',()=>{
    const hall=wallAt('x',5.99),stub=wallAt('y',6.86),wet=levelElements(G).slabs.find(r=>r.kind==='wet'&&r.rect.y===6.03)!;
    const follow=followers(G,hall);
    assert.ok(follow.some(f=>f.kind==='wall'&&f.ref.wall===stub.wall));
    applyModelEdits(moveWall(noEdits,hall,5.99,6.09,follow));
    near(hall.wall.line,6.09);near(stub.wall.lo,6.14);near(wet.rect.y,6.13);
  });

  it('builds floor-level garden glass to the wall top until its height is set',()=>{
    const front=wallAt('x',16.05),glass=levelElements(G).gaps.find(r=>r.gap.id==='G01')!;
    const built=()=>gardenFront(G,'plan').flatMap(w=>w.gaps).find(g=>g.id==='G01')!.h;
    near(built(),G.clear);
    applyModelEdits(setWallEdit(noEdits,front.key,{height:2.9}));
    near(built(),2.9);
    applyModelEdits(setGapEdit(noEdits,glass.key,{h:2.4}));
    near(built(),2.4);
  });

  it('walks where floors and walls now are',()=>{
    const [x,y]=[11.19,11.75];
    assert.ok(standing(G,x,y,walkLimits(design)));
    const slab=levelElements(G).slabs.find(r=>r.kind==='floor'&&r.rect.x===9.44)!;
    applyModelEdits(setSlabEdit(noEdits,slab.key,{deleted:true}));
    assert.ok(!standing(G,x,y,walkLimits(design)),'A removed floor cannot be stood on');
    applyModelEdits(addWall(noEdits,{level:'G',axis:'x',line:y,lo:10,hi:11.8,t:.2})[0]);
    assert.ok(!clearAt(x,y,G.ffl,walkLimits(design)),'A new wall blocks walking');
    applyModelEdits(noEdits);
    assert.ok(standing(G,x,y,walkLimits(design)));
  });

  it('narrows a stair along one side, moves its well and guards, and removes it',()=>{
    const values=()=>JSON.stringify({steps:gardenUp.steps,holes:gardenUp.holes,guards:landingGuards.F,w:gardenUp.w});
    const pristine=values(),run=()=>gardenUp.steps.filter(t=>t.v[0]===1),Y=run()[0].r.Y,guard=landingGuards.F[0],gx=guard.x;
    applyModelEdits(editStair(noEdits,gardenUp,{width:.70,anchor:'start'}));
    assert.equal(gardenUp.w,.70);
    for(const t of run()){near(t.r.Y,Y);near(t.r.Y-t.r.y,.70);}
    applyModelEdits(editStair(noEdits,gardenUp,{dx:.5}));
    assert.equal(landingGuards.F[0],guard,'Guards move in place');
    near(guard.x,gx+.5);
    applyModelEdits(editStair(noEdits,gardenUp,{deleted:true}));
    assert.ok(!stairs.includes(gardenUp));
    assert.ok(!landingGuards.F.includes(guard),'The removed flight takes its landing guard');
    applyModelEdits(noEdits);
    assert.ok(stairs.includes(gardenUp));assert.equal(values(),pristine);
  });

  it('keeps layouts that mention removed copies and drops their entries on delete',()=>{
    const sofa=levelElements(G).items.find(r=>r.item.k==='sofa')!,key=pieceKey(G,sofa.item);
    const book={...emptyVariations(),A:{[key]:[10,0,0] as const,'G-sofa-c9':[5,5,0] as const}};
    assert.equal(readFurniture(encodeFurniture(book,'placement'),'placement',design),null,'Unknown pieces fail without plan edits');
    applyModelEdits(setItemEdit(noEdits,sofa.key,{x:sofa.item.x+.2}));
    assert.deepEqual(readFurniture(encodeFurniture(book,'placement'),'placement',design)?.A,{[key]:[10,0,0]});
    assert.deepEqual(pruneFurniture(book,'G','G-sofa-c9').A,{[key]:[10,0,0]});
  });

  it('saves plan editor changes in portable plans and versions',async()=>{
    const bath=wallAt('x',9.25),model=writeModelEdits(wallLine(noEdits,bath.key,9.4));
    const params=new URLSearchParams({model,plan:'placement'});params.sort();
    assert.equal((await importJSON(exportJSON('Edited',params))).params.get('model'),model);
    const damaged=new URLSearchParams(params);damaged.set('model',model.replace('9.4','"x"'));
    assert.throws(()=>exportJSON('Edited',damaged));
    const db=new Map<string,string>(),storage={getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>{db.set(k,v);}} as Storage;
    for(let n=0;n<90;n++)addVersion('a',{at:n,note:`Step ${n}`,params:`n=${n}`},storage);
    const list=readVersions('a',storage);
    assert.equal(list.length,80);assert.equal(list[0].note,'Step 0');assert.equal(list.at(-1)!.note,'Step 89');
  });

  it('undoes and redoes whole design states with the change names',()=>{
    const history=new ModelHistory(),a={model:noEdits,furniture:emptyVariations()};
    const b={model:{items:{'G-sofa-1-2':{x:1}}},furniture:a.furniture},c={...b,model:{}};
    history.record(a,'Moved sofa');history.record(b,'Reset sofa');
    assert.equal(history.undoNote,'Reset sofa');
    const undone=history.undo(c)!;
    assert.equal(undone.model,b.model);assert.equal(undone.note,'Reset sofa');assert.equal(history.redoNote,'Reset sofa');
    assert.equal(history.undo(b)!.model,a.model);
    assert.equal(history.redo(a)!.model,b.model);
    history.record(b,'Other');assert.ok(!history.canRedo,'A new change clears redo');
  });
});

describe('plan editor link',()=>{
  it('opens a switchback plan with a narrower stair and its rails',async()=>{
    const key=`s:GF:${Math.round((core.east-flightWidth/2)*1000)}:${Math.round(core.north*1000)}`;
    const model=JSON.stringify({stairs:{[key]:{width:.7}}});
    const page=register({namespace:'plan-editor-east'});
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=east&model=${encodeURIComponent(model)}`}},configurable:true});
    try{
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const edits:typeof import('../src/stairEdits')=await page.import('../src/stairEdits.ts',import.meta.url);
      assert.equal(edits.stairKey(nav.gardenUp),key);
      assert.equal(nav.gardenUp.w,.7);
      const east=nav.gardenUp.steps.filter(t=>t.v[1]===-1);
      for(const t of east)near(t.r.X-t.r.x,.7);
      assert.ok(nav.stairs.includes(nav.gardenUp));
    }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
  });
});
// A wall line edit as the panel writes it.
function wallLine(doc:ModelEdits,key:string,line:number):ModelEdits{
  return {...doc,walls:{...doc.walls,[key]:{line}}};
}
