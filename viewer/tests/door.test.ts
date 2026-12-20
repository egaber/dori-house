import './placement';
import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'tsx/esm/api';
import { Box3,Mesh,MeshPhysicalMaterial,MeshStandardMaterial,Raycaster,Vector3 } from 'three';
import type { Object3D } from 'three';
import { byId } from '../src/levels';
import { buildDoors,positionDoors } from '../src/doors';
import type { Doorway } from '../src/doors';
import { buildFrontEntrance } from '../src/frontDoorMesh';
import { frontEntrance,maxPull,permanentWalls,tucked,visibleWalls } from '../src/gardenDesign';
import { defaultFrontDoor,doorLeaves,doorStyles,fitFrontDoor,halfLeafBounds,insideDoorView,isFrontGap,readFrontDoor,writeFrontDoor } from '../src/frontDoor';
import type { FrontDoorDesign } from '../src/frontDoor';
import { move,walkLimits } from '../src/navigation';
import type { Pose } from '../src/navigation';
import { footprint,sillOf,wallParts } from '../src/plan';
import type { Level,Pt,Wall } from '../src/plan';
import type { Palette } from '../src/materials';

const near=(a:number,b:number,tol=.000001)=>assert.ok(Math.abs(a-b)<tol,`Expected ${a} to be within ${tol} of ${b}`);
function testPalette(){
  return new Proxy({stoneDepth:()=>.02} as unknown as Palette,{get(target,key){
    if(!Reflect.has(target,key))Reflect.set(target,key,new MeshStandardMaterial());
    return Reflect.get(target,key);
  }});
}
const meshes=(o:Object3D)=>{const out:Mesh[]=[];o.updateMatrixWorld(true);o.traverse(m=>{if(m instanceof Mesh)out.push(m);});return out;};
// A horizontal ray across the wall at plan position `along`, at 1.55 m. Glass is on layer 1.
function blocked(d:Doorway,objects:Object3D[],along:number){
  const at=new Vector3(d.axis==='x'?along:d.line,1.55,-(d.axis==='x'?d.line:along));
  const through=new Vector3(d.axis==='x'?0:1,0,d.axis==='x'?-1:0);
  const ray=new Raycaster(at.clone().addScaledVector(through,-1.5),through,0,3);ray.layers.enableAll();
  return objects.some(o=>{o.updateMatrixWorld(true);return ray.intersectObject(o,true).length>0;});
}
const span=(w:Wall)=>w.gaps.map(g=>[g.at,g.at+g.w]).sort((a,b)=>a[0]-b[0]);
function walk(l:Level,from:Pt,to:Pt,limits:ReturnType<typeof walkLimits>,step=move){
  let p:Pose={x:from[0],y:from[1],h:l.ffl,id:l.id};
  const n=Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/.04);
  for(let k=0;k<n;k++)p=step(p,(to[0]-from[0])/n,(to[1]-from[1])/n,undefined,limits);
  return p;
}

describe('Front door design',()=>{
  it('round-trips through the URL, keeps defaults out of it and rejects invalid values',()=>{
    assert.deepEqual(readFrontDoor(new URLSearchParams()),defaultFrontDoor);
    const d:FrontDoorDesign={doorStyle:'rustic',doorLeaf:'half',doorColor:'#4a6b5c',doorWidth:110,doorHalf:50,doorHeight:240};
    const params=new URLSearchParams('plan=cinema');writeFrontDoor(params,d);
    assert.equal(params.get('doorColor'),'4a6b5c');assert.equal(params.get('plan'),'cinema');
    assert.deepEqual(readFrontDoor(params),d);
    writeFrontDoor(params,defaultFrontDoor);assert.deepEqual([...params.keys()],['plan']);
    const bad=new URLSearchParams('doorStyle=arched&doorLeaf=double&doorColor=teal&doorWidth=70&doorHalf=71&doorHeight=2.5');
    assert.deepEqual(readFrontDoor(bad),defaultFrontDoor);
    assert.equal(readFrontDoor(new URLSearchParams('doorColor=sage')).doorColor,'sage');
    assert.equal(readFrontDoor(new URLSearchParams('doorColor=%23ABCDEF')).doorColor,'#abcdef');
  });
  it('keeps the drawn opening and the original paneled leaf by default',()=>{
    const l=byId.G,source=l.walls.flatMap(w=>w.gaps).find(isFrontGap)!,entrance=frontEntrance(l)!;
    assert.equal(entrance.gap,source);assert.deepEqual(entrance.windows,[]);assert.equal(entrance.anchor,'lo');
    assert.ok(!permanentWalls(l).some(w=>w.gaps.some(isFrontGap)));
    assert.equal(visibleWalls(l,'plan').filter(w=>w.gaps.some(isFrontGap)).length,1);
    const p=testPalette(),built=buildFrontEntrance(l,p,defaultFrontDoor,()=>{})!;
    const legacy=buildDoors(l,p).find(d=>d.kind==='entrance'&&d.center===built.door.center)!;
    assert.deepEqual({...built.door,pivots:[]},{...legacy,pivots:[]});
    const [mine]=built.door.pivots,[old]=legacy.pivots;
    assert.equal(mine.closed,old.closed);assert.equal(mine.swing,old.swing);
    assert.ok(mine.mesh.position.equals(old.mesh.position));
    assert.equal(mine.mesh.name,old.mesh.name);
    const a=mine.mesh.children as Mesh[],b=old.mesh.children as Mesh[];
    assert.equal(a.length,b.length);
    a.forEach((m,j)=>assert.deepEqual(m.geometry.attributes.position.array,b[j].geometry.attributes.position.array));
    assert.equal(b[0].material,p.charredOak);assert.notEqual(a[0].material,p.charredOak);
    assert.equal((a[0].material as MeshStandardMaterial).name,'Front door · Charred oak');
    built.dispose();
  });
  it('grows from the hinge jamb, keeps a 20 cm pier to the next window and omits slivers',()=>{
    const l=byId.G,source=l.walls.flatMap(w=>w.gaps).find(isFrontGap)!;
    const wide=frontEntrance(l,{...defaultFrontDoor,doorWidth:110,doorHeight:300})!;
    near(wide.gap!.at,source.at);near(wide.gap!.w,1.10);near(wide.gap!.h,3);
    const g12=wide.wall.gaps.find(g=>g.id==='G12')!;
    near(g12.at,source.at+1.30);near(g12.at+g12.w,13.15);
    assert.deepEqual(wide.windows.map(c=>[c.id,+c.to.toFixed(2)]),[['G12',.56]]);
    const pair=frontEntrance(l,{...defaultFrontDoor,doorLeaf:'half'})!;
    near(pair.gap!.w,1.45);assert.ok(!pair.wall.gaps.some(g=>g.id==='G12'));
    assert.deepEqual(pair.windows.map(c=>[c.id,c.to]),[['G12',0]]);
    const narrow=frontEntrance(l,{...defaultFrontDoor,doorWidth:80,doorHeight:200})!;
    near(narrow.gap!.w,.8);near(narrow.gap!.h,2);assert.deepEqual(narrow.windows,[]);
    for(const doorWidth of [80,100,130])for(const doorHalf of [30,70]){
      const {wall,gap}=frontEntrance(l,{...defaultFrontDoor,doorLeaf:'half',doorWidth,doorHalf})!;
      const runs=span(wall);
      runs.slice(1).forEach(([lo],j)=>{
        const door=runs[j][0]===gap!.at||lo===gap!.at;
        assert.ok(lo-runs[j][1]>=(door?.2:0)-1e-9,`Pier at ${lo.toFixed(2)} for ${doorWidth} + ${doorHalf}`);
      });
    }
  });
  it('builds every style as a single leaf or a leaf and a half, opening only the main leaf',()=>{
    const l=byId.G,p=testPalette();
    for(const [doorStyle] of doorStyles)for(const doorLeaf of ['single','half'] as const)for(const doorHeight of [200,280,300]){
      const d:FrontDoorDesign={...defaultFrontDoor,doorStyle,doorLeaf,doorHeight,doorWidth:doorLeaf==='half'?90:120,doorHalf:40};
      const built=buildFrontEntrance(l,p,d,()=>{})!,gap=built.entrance.gap!;
      const group=built.full.children.find(o=>o.name==='Front door leaves')!;
      assert.equal(group.children.length,doorLeaf==='half'?2:1,`${doorStyle} ${doorLeaf}`);
      const box=new Box3().setFromObject(group);
      near(box.max.y,doorHeight/100-.052,1e-6);near(box.min.y,.015,1e-6);
      // Leaves, hinges and hardware stay inside the jambs.
      assert.ok(-box.max.z>=gap.at+.03&&-box.min.z<=gap.at+gap.w-.03,`${doorStyle} ${doorLeaf} spills past the jambs`);
      for(const m of meshes(group))assert.ok([...m.geometry.attributes.position.array].every(Number.isFinite));
      const {main,half}=doorLeaves(gap,built.entrance.anchor,built.entrance.design),leaves=group.children;
      near(built.door.center,main.center);near(built.door.width,main.span);
      assert.equal(built.door.pivots.length,1);
      const halfAt=half&&half.hinge+half.hand*half.width/2;
      assert.ok(blocked(built.door,leaves,main.center),`${doorStyle} closed`);
      positionDoors([built.door],true,built.door.line,main.center);
      assert.ok(!blocked(built.door,leaves,main.center),`${doorStyle} open`);
      if(halfAt!==undefined)assert.ok(blocked(built.door,leaves,halfAt),`${doorStyle} half leaf stays closed`);
      positionDoors([built.door],true,built.door.line+6,main.center);
      assert.ok(blocked(built.door,leaves,main.center),`${doorStyle} closes again`);
      built.dispose();
    }
  });
  it('recolors in place and paints timber or lacquer finishes',()=>{
    const p=testPalette(),built=buildFrontEntrance(byId.G,p,{...defaultFrontDoor,doorStyle:'rustic'},()=>{})!;
    const leaf=built.full.children.find(o=>o.name==='Front door leaves')!.children[0] as Object3D;
    const material=meshes(leaf).map(m=>m.material as MeshStandardMaterial).find(m=>m.name.startsWith('Front door'))!;
    built.paint('#336699');
    assert.equal(material.color.getHexString(),'336699');assert.equal(material.map,null);
    built.paint('oak');assert.equal(material.name,'Front door · Natural oak');
    built.dispose();
  });
  it('keeps rebuilt window and door glass out of the occlusion pass',()=>{
    const p=testPalette(),glass=new MeshPhysicalMaterial({transparent:true});
    Object.assign(p,{glass,windowGlass:glass});
    for(const doorStyle of ['rustic','glazed'] as const){
      const built=buildFrontEntrance(byId.G,p,{...defaultFrontDoor,doorStyle},(b,cap)=>b.box(0,0,0,1,1,Math.min(cap,1),glass))!;
      const parts=[...meshes(built.full),...meshes(built.cut)];
      const clear=parts.filter(m=>(m.material as MeshStandardMaterial).transparent);
      assert.ok(clear.length>=3,`${doorStyle}: wall glass, section glass and door glass`);
      for(const m of parts)assert.equal(m.layers.mask,(m.material as MeshStandardMaterial).transparent?2:1,`${doorStyle}: ${m.parent?.name}`);
      built.dispose();
    }
  });
  it('walks through the main leaf but not through the bolted half leaf',()=>{
    const l=byId.G,d={...defaultFrontDoor,doorLeaf:'half' as const,doorWidth:80,doorHalf:40};
    const limits=walkLimits({stools:tucked,glazing:'plan',...d}),e=frontEntrance(l,d)!;
    const {main,half}=doorLeaves(e.gap!,e.anchor,e.design),halfAt=half!.hinge+half!.hand*half!.width/2;
    assert.ok(halfLeafBounds(e.wall,e.gap!,e.anchor,e.design));
    assert.ok(walk(l,[11.25,main.center],[12.45,main.center],limits).x>12.3,'Main leaf');
    assert.ok(walk(l,[11.25,halfAt],[12.45,halfAt],limits).x<11.7,'Half leaf');
    const single=walkLimits({stools:tucked,glazing:'plan',...d,doorLeaf:'single',doorWidth:120});
    assert.ok(walk(l,[11.25,halfAt],[12.45,halfAt],single).x>12.3,'A single 120 cm leaf');
    // Narrowing the door closes the old opening edge.
    const slim=walkLimits({stools:tucked,glazing:'plan',doorWidth:80});
    const edge=e.gap!.at+.92;
    assert.ok(walk(l,[11.25,edge],[12.45,edge],slim).x<11.7);
    for(const w of visibleWalls(l,'plan',d))for(const s of wallParts(w,l.clear))assert.ok(s.top>s.bottom);
  });
  it('narrows a door that does not fit, then drops its half leaf',()=>{
    const d:FrontDoorDesign={...defaultFrontDoor,doorLeaf:'half',doorWidth:130,doorHalf:70};
    const sizes=(f:FrontDoorDesign)=>[f.doorLeaf,f.doorWidth,f.doorHalf];
    assert.deepEqual(fitFrontDoor(d,200),d);
    assert.deepEqual(sizes(fitFrontDoor(d,187)),['half',117,70]);
    assert.deepEqual(sizes(fitFrontDoor(d,113)),['half',80,33]);
    assert.deepEqual(sizes(fitFrontDoor(d,109)),['single',109,70]);
    assert.deepEqual(sizes(fitFrontDoor({...defaultFrontDoor,doorWidth:90},105)),['single',90,45]);
    assert.deepEqual(fitFrontDoor(defaultFrontDoor,100),defaultFrontDoor);
  });
});
const units=new Set(['kitchen','fridge','media','closet','entryCloset']);
// Room beside the drawn door before the next fitted unit or wall, and what stops it.
const room:Record<string,[number,string|undefined]>={main:[200,undefined],placement:[187,'TV wall'],cinema:[200,undefined],central:[200,undefined],'north-tv':[200,undefined],
  kitchen:[105,'kitchen counter'],living:[108,'TV wall'],north:[113,'kitchen counter'],east:[200,undefined]};
describe('Front door on every plan',()=>{
  for(const id of Object.keys(room))it(`${id}: hangs the door, keeps both views standing, walks in and keeps pictures off openings`,async()=>{
    const page=register({namespace:`door-${id}`});
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}`}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const garden:typeof import('../src/gardenDesign')=await page.import('../src/gardenDesign.ts',import.meta.url);
      const g=model.byId.G,corner=id==='kitchen'||id==='living',source=g.walls.flatMap(w=>w.gaps).find(isFrontGap)!;
      const outside=g.stops.find(s=>s.name==='Entrance door')!,inside=g.stops.find(s=>s.name===insideDoorView)!;
      assert.ok(inside,`${id}: inside view`);
      for(const design of [defaultFrontDoor,{...defaultFrontDoor,doorLeaf:'half' as const,doorWidth:130,doorHalf:70,doorHeight:300},
        {...defaultFrontDoor,doorWidth:80,doorHeight:200}]){
        const e=garden.frontEntrance(g,design)!;
        assert.equal(e.anchor,corner?'hi':'lo');
        assert.deepEqual([e.limit,e.stop],room[id],`${id}: room for the door`);
        if(design===defaultFrontDoor)assert.equal(e.gap,source,`${id}: the drawn door`);
        if(design.doorLeaf==='half'){
          near(e.gap!.w,e.limit/100,1e-9);
          assert.equal(e.design.doorLeaf,e.limit>=110?'half':'single');
        }
        // No opening behind a counter, TV wall or closet against the room face.
        const face=e.wall.line-e.wall.t/2;
        for(const i of g.items.filter(i=>units.has(i.k))){
          const r=footprint(i);
          if(r.X<face-.03||r.x>=face)continue;
          assert.ok(r.Y<=e.gap!.at+1e-9||r.y>=e.gap!.at+e.gap!.w-1e-9,`${id}: the ${design.doorLeaf} door reaches the ${i.k}`);
        }
        const limits=nav.walkLimits({...selected.initialDesign,...design});
        for(const s of [outside,inside])assert.ok(nav.standing(g,...s.pos,limits),`${id}: ${s.name} at ${design.doorWidth}`);
        // Walk in from the outside view, 0.4 m past the door line.
        const {main}=doorLeaves(e.gap!,e.anchor,e.design);
        const p=walk(g,outside.pos,[11.46,outside.pos[1]],limits,nav.move);
        assert.ok(p.x<11.5,`${id}: entered at ${design.doorWidth} (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
        assert.ok(main.center-main.span/2-1e-9<=outside.pos[1]&&outside.pos[1]<=main.center+main.span/2+1e-9);
        const runs=span(e.wall);
        runs.slice(1).forEach(([lo],j)=>assert.ok(lo>=runs[j][1]-1e-9,`${id}: overlapping openings`));
      }
      if(!g.central&&!g.cinema)for(const northSofa of ['plan','glass','garden'] as const)for(const chairLayout of ['tv','sofa','split'] as const){
        const limits=nav.walkLimits({...selected.initialDesign,northSofa,chairLayout});
        assert.ok(nav.standing(g,...inside.pos,limits),`${id}: inside view with ${northSofa}/${chairLayout}`);
      }
      const pulled=nav.walkLimits({...selected.initialDesign,stools:tucked.map(()=>maxPull)});
      assert.ok(nav.standing(g,...inside.pos,pulled),`${id}: inside view with the stools pulled out`);
      // Pictures, centred 1.53 m up as drawn in interiors.ts, stay clear of every window and door.
      const widest={...defaultFrontDoor,doorLeaf:'half' as const,doorWidth:130,doorHalf:70};
      for(const l of model.levels)for(const a of l.items.filter(i=>i.k==='art')){
        const r=footprint(a),h=a.w*.76,low=1.53-h/2;
        for(const w of garden.visibleWalls(l,'plan',widest)){
          const vertical=w.axis==='y',[lo,hi]=vertical?[r.x,r.X]:[r.y,r.Y],[a0,a1]=vertical?[r.y,r.Y]:[r.x,r.X];
          if(Math.min(Math.abs(lo-w.line-w.t/2),Math.abs(hi-w.line+w.t/2))>.06||a1<=w.lo||a0>=w.hi)continue;
          for(const gap of w.gaps)assert.ok(a1<=gap.at||a0>=gap.at+gap.w||low+h<=sillOf(gap)||low>=sillOf(gap)+gap.h,
            `${id}: the picture at ${a.x}, ${a.y} on ${l.id} covers ${gap.id??gap.leaf}`);
        }
      }
    }finally{
      Reflect.deleteProperty(globalThis,'window');await page.unregister();
    }
  });
});
