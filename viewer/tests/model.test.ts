import './placement';
import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'tsx/esm/api';
import { initialDesign,planChoices } from '../src/options';
import { changePose,emptyVariations,encodeFurniture,FurnitureHistory,moves,northDiningAt,northSet,offsetTo,partsOf,piecesFor,replaceMoves,shifted,southSet,southTable,withFurniture } from '../src/furniture';
import { layoutProblem,placementTest,readFurniture } from '../src/furnitureSpace';
import type { Offset,Variations } from '../src/furniture';
import { options } from '../src/options';
import { roofFloors,roofStyle } from '../src/roofFloor';
import { roofFloorView } from '../src/levels';
import { byId,levels,layouts,officeFront,bridgeGuard } from '../src/levels';
import { clearAt,standing,move,tryStep,stairs,ceilingHoles,floorHoles,floors,basementFlight,gardenUp,onTread,windowTreads,benchSpots,reachableBench,landingGuards,atOffice,onOfficeThreshold,closedOffice } from '../src/navigation';
import { buildGuards,flightLine,landingLine,metalGuard,railBottom,railTop } from '../src/stairRails';
import type { Pose,Stair } from '../src/navigation';
import { inside,item,site,sillOf,wallParts,wallRect } from '../src/plan';
import { defaultGarden,gardenTrees } from '../src/gardenChoices';
import { defaultYard,yardPlan,yardSolids } from '../src/yardPlans';
import type { Id,Pt,Rect } from '../src/plan';
import { footprint,wardrobeHeight } from '../src/plan';
import { basementAccess as access,welcomeWall } from '../src/stairAccess';
import { buildLevel,buildFlight,landingRails,stairsMesh,stairPartition } from '../src/architecture';
import { frontEntrance,gardenGapCm,openingProblem,visibleWalls } from '../src/gardenDesign';
import { changeOpening } from '../src/edits';
import { closedCloset } from '../src/atelier';
import { welcomeBench,benchLayout,paneledCloset,wardrobePanels,withEntry } from '../src/entry';
import { defaultEntry,entryDepths,northEntry,readEntry,writeEntry } from '../src/homeDesign';
import { defaultLiving,livingAbove,livingOverview,livingPieces,livingRoom,livingStop,northSeat,readLiving,withLiving,writeLiving } from '../src/living';
import { defaultNorthDining,readNorthDining,writeNorthDining } from '../src/northDining';
import { buildPergola } from '../src/pergola';
import { defaultPergola,pergolaLayout,readPergola,writePergola } from '../src/pergolaDesign';
import { sinkSlab,sinkUppers,tower } from '../src/kitchen';
import { cabinetAt } from '../src/cabinets';
import { Picker } from '../src/measure';
import { frontBody,gardenFront,hobZones,isGardenIsland,isGardenRun,islandLayout,islandSeats,maxPull,tucked,wallFit,readDesign,writeDesign } from '../src/gardenDesign';
import type { Island } from '../src/gardenDesign';
import { buildGardenKitchen } from '../src/gardenIsland';
import { buildGardenFront } from '../src/architecture';
import { buildSouthPanels } from '../src/architecture';
import { walkLimits } from '../src/navigation';
import { diningBounds,diningChairs,diningLocations,driveGate,gardenGate,maxSetback,poolBed,southBeds,southHearth,southSeating,southWalls,tableDiameter,withSetback } from '../src/south';
import { apron,outdoorFit,outdoorKitchen,patioItems,patioSofa,patioTable,poolLounge,shoeBench,southEntry } from '../src/south';
import { furnish } from '../src/interiors';
import { courtyard } from '../src/courtyard';
import { permanentWalls,tallBay } from '../src/gardenDesign';
import type { Palette } from '../src/materials';
import { downlights,fixtures,opalFloorLamp } from '../src/fixtures';
import { tiledVault,vault } from '../src/roof';
import { buildArmchairs,counterStool } from '../src/seating';
import { buildDoors,interiorFrame,positionDoors } from '../src/doors';
import { mediaSize,buildTvWall,screenFit } from '../src/media';
import { buildCinema } from '../src/cinema';
import { cinemaScreen,eastGlass } from '../src/cinemaDesign';
import { centralHearth,uncoveredGlass } from '../src/centralDesign';
import { readEastKitchen,writeEastKitchen } from '../src/eastKitchen';
import { defaultFrontDoor } from '../src/frontDoor';
import { photographedSite,siteBoundaries,setSiteNight } from '../src/site';
import { southStreet } from '../src/street';
import { gardenIrradiance,pathLights } from '../src/night';
import { EYE,floorTiles } from '../src/navigation';
import { placedPoint,placedRect } from '../src/plan';
import { Batch } from '../src/batch';
import { buildCeilingSlab,buildCurtains } from '../src/homeGeometry';
import { ceilingPlan } from '../src/ceiling';
import { catalog } from '../src/catalog';
import { DoubleSide,Group,MeshBasicMaterial,MeshStandardMaterial,MeshPhysicalMaterial,Raycaster,Box3,Vector3,Mesh,Texture } from 'three';
import { meshes,near,route,testPalette } from './geometry';

describe('Planned ceilings',()=>{
  it('clips stepped drops to the actual ceiling, mounts fittings once and keeps the bridge void open',()=>{
    const g=layouts.bridge.G,p=testPalette(),b=new Batch(),[x,y]=[3.3,4.55];
    const l={...g,items:[...g.items,
      {...catalog.gypsum.piece,x:6,y:8,w:12,d:17},
      {...catalog.gypsum.piece,x,y,w:2,d:2,mountCm:32},
      {...catalog.pendant.piece,x:x+.2,y,mountCm:90},
      {...catalog.speaker.piece,x:x+.5,y},
      {...catalog.downlight.piece,x:5.9,y:15.54},
      {...catalog.downlight.piece,x:8,y:12},
    ]};
    const plan=fixtures(l),lights=plan.spots.filter(s=>s.fixture);
    assert.equal(lights.length,2);
    near(lights.find(s=>s.fixture==='downlight')!.mount!,l.clear-.15);
    near(lights.find(s=>s.fixture==='pendant')!.mount!,l.clear-.32-.9);
    near(plan.speakers[0].mount,l.clear-.32);
    near(plan.spots.find(s=>s.at[0]===x&&s.at[1]===y)!.mount!,l.clear-.32);
    buildCeilingSlab(l,b,p,g.clear+.045);
    const slab=b.finish('Test ceiling');
    const hit=(u:number,v:number)=>new Raycaster(new Vector3(u,0,-v),new Vector3(0,1,0)).intersectObject(slab,true);
    near(hit(x,y)[0].distance,g.clear-.32);near(hit(x+1.5,y)[0].distance,g.clear-.15);
    assert.ok(hit(x,y).every(s=>s.distance<g.clear-.31),'No buried duplicate underside');
    assert.equal(hit(5.9,15.54).length,0);
    const fittings=new Batch();downlights(l,fittings,p);
    const model=fittings.finish('Fittings');
    const lamp=new Raycaster(new Vector3(x+.2,0,-y),new Vector3(0,1,0)).intersectObject(model,true)[0];
    assert.equal(lamp.object.material,p.glow);near(lamp.distance,g.clear-.32-.9+.003);
  });
  it('uses the deeper of the ground-floor and local drops for the slab, fittings and a crossing light strip',()=>{
    const g=layouts.bridge.G,x=8.28,y=12.15;
    const l={...g,items:[...g.items,
      {...catalog.gypsum.piece,x,y,w:2,d:2,mountCm:32},
      {...catalog.speaker.piece,x:x+.5,y},
      {...catalog.pendant.piece,x:x-.5,y,mountCm:90},
      {...catalog.downlight.piece,x,y:y+.5},
    ]};
    for(const [gypsumDrop,under,outside] of [[15,2.63,2.80],[40,2.55,2.55]]){
      const mode={ceiling:'ground' as const,gypsumDrop},b=new Batch();
      buildCeilingSlab(l,b,testPalette(),l.clear+.045,mode);
      const slab=b.finish('Overlapping ceilings');
      const up=(u:number,v:number)=>new Raycaster(new Vector3(u,0,-v),new Vector3(0,1,0)).intersectObject(slab,true)[0]?.distance;
      near(up(x,y),under);near(up(x+2,y),outside);assert.equal(up(5.9,15.54),undefined);
      const {spots,speakers,slots}=fixtures(l,false,undefined,mode);
      near(speakers[0].mount,under);
      near(spots.find(s=>s.fixture==='downlight')!.mount!,under);
      near(spots.find(s=>s.fixture==='pendant')!.mount!,under-.9);
      const strip=slots.filter(s=>s.at[1]===11.61);
      near(strip[0].mount!,under);near(strip.at(-1)!.mount!,outside);
      near(strip.reduce((sum,s)=>sum+s.length,0),3.65);
    }
  });
});
describe('Furniture editor',()=>{
  const base={...initialDesign,office:'office' as const,furniture:emptyVariations()};
  const pieces=piecesFor(byId.G,base),sofa=pieces.find(p=>p.label==='South Sofa')!,coffee=pieces.find(p=>p.label==='South Coffee table')!;
  const edited=(key:string,delta:Offset,book=base.furniture)=>replaceMoves(book,changePose(moves({furniture:book}),key,delta));
  it('keeps a stable, immutable baseline across slots, changes to the seating presets and the bridge',()=>{
    near(sofa.home.x,4.55);near(sofa.source.x,4.1);
    const furniture=edited(sofa.key,[31,0,15]),selected={...base,furniture};
    const actual=piecesFor(byId.G,selected).find(p=>p.key===sofa.key)!.item;
    near(actual.x,4.86);near(actual.a,-75);
    assert.deepEqual(offsetTo(sofa.home,[actual.x,actual.y],actual.a),[31,0,15]);
    assert.equal(layoutProblem(selected),'');
    const changed=withFurniture(byId.G,{...selected,southSetback:0});
    near(changed[byId.G.items.indexOf(sofa.source)].x,4.41);
    for(const active of ['B','original'] as const){
      const d={...selected,furniture:{...furniture,active}};
      near(piecesFor(byId.G,d).find(p=>p.key===sofa.key)!.item.x,4.55);
    }
    const office=piecesFor(byId.F,base),bridge=piecesFor(layouts.bridge.F,base);
    assert.equal(office.length-bridge.length,2);
    for(const p of bridge)assert.ok(office.some(q=>q.key===p.key&&q.source===p.source));
    assert.ok(pieces.some(p=>p.item.k==='island'));
    assert.ok(!pieces.some(p=>['kitchen','media','entryCloset','shoeBench','toilet','shower'].includes(p.item.k)));
  });
  it('checks occupied space, not the enclosing box of an entire room or rug',()=>{
    const test=placementTest(byId.G,base,coffee,pieces);
    assert.equal(test(shifted(coffee.home,[-80,0,15])),'');
    assert.match(test({...coffee.home,x:sofa.home.x}),/sofa/i);
    assert.match(test({...coffee.home,x:.18}),/wall|edge/);
    assert.match(test({...coffee.home,x:5.1,y:8.7}),/stairs|opening|wall/);
    assert.match(test({...coffee.home,x:5,y:14}),/house/);
    const patio=pieces.find(p=>p.source===patioTable)!;
    assert.match(placementTest(byId.G,base,patio)({...patio.home,y:-4}),/pool/);
    const first=piecesFor(layouts.bridge.F,base).find(p=>p.item.k==='coffee')!;
    assert.match(placementTest(layouts.bridge.F,base,first)({...first.home,x:6,y:15}),/opening|bridge/);
    const tight=pieces.find(p=>p.key===southSet)!;
    const place=placementTest(byId.G,base,tight),edge={...tight.item,x:2.42,y:1.05};
    assert.equal(place({...edge,k:'coffee'}),'','The top alone would fit');
    assert.match(place(edge),/armchair/i,'A tucked chair blocks this position');
  });
  it('changes both walking and mesh positions, including the elevated attic and the garden seat',()=>{
    const attic=piecesFor(byId.A,base).find(p=>p.item.k==='coffee')!;
    const garden=pieces.find(p=>p.source===patioSofa)!;
    let f=edited(coffee.key,[-80,0,15]);
    f=edited(sofa.key,[30,0,0],f);f=edited(attic.key,[-80,0,-15],f);f=edited(garden.key,[10,0,0],f);
    const design={...base,furniture:f};
    assert.equal(layoutProblem(design),'');
    const before=walkLimits(base),after=walkLimits(design);
    for(const [l,p] of [[byId.G,coffee],[byId.A,attic]] as const){
      const x=p.item.x+l.offset[0],y=p.item.y+l.offset[1];
      assert.ok(standing(l,x-.8,y,before)&&!standing(l,x-.8,y,after));
      assert.ok(!standing(l,x+.32,y,before)&&standing(l,x+.32,y,after));
      const model=buildLevel(l,testPalette());
      model.arrange(design);
      for(const q of piecesFor(l,design)){
        let found:Group|undefined;
        model.group.traverse(o=>{if(o instanceof Group&&o.userData.furniture===q.key)found=o;});
        assert.ok(found,q.label);
        const at=found.getWorldPosition(new Vector3());
        near(at.x,q.item.x+l.offset[0]);near(at.z,-q.item.y-l.offset[1]);near(found.rotation.y,q.item.a*Math.PI/180);
      }
      model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    }
    const a=before.benches.find(b=>b.outside)!,b=after.benches.find(b=>b.outside)!;
    near(b.stand[0]-a.stand[0],.10);near(b.seat[0]-a.seat[0],.10);
    assert.ok(standing(byId.G,...b.stand,after));
  });
  it('keeps the free corners of a rotated footprint walkable',()=>{
    const d={...base,furniture:edited(coffee.key,[-80,0,-45])};
    assert.equal(layoutProblem(d),'');
    const limits=walkLimits(d);
    assert.ok(standing(byId.G,2.92,2.04,limits));
    assert.ok(!standing(byId.G,2.62,2.34,limits));
    assert.ok(!standing(byId.G,2.33,2.63,limits));
  });
  it('turns the dining chairs with the table and moves other furniture out of the dining constraints',async()=>{
    const {diningObstacles}=await import('../src/diningSpace');
    const f=edited(northSet,[35,-10,15],edited(southSet,[35,0,-15],edited(coffee.key,[-80,0,0])));
    const d={...base,furniture:f},north=northDiningAt(d),south=southTable(d);
    assert.equal(layoutProblem(d),'');
    near(north.northTable[0],5.50);near(north.northTable[1],13.95);near(north.northTurn!,15);
    near(south.x,1.77);near(south.a,-15);
    const limits=walkLimits(d);
    for(const p of piecesFor(byId.G,d).filter(p=>p.key===southSet||p.key===northSet)){
      const parts=partsOf(p.item,p.key,d);
      assert.equal(parts.length,5);
      for(const c of parts)assert.ok(!standing(byId.G,c.x,c.y,limits));
    }
    assert.ok(diningObstacles(byId.G,d).some(o=>o.name==='coffee table'&&Math.abs((o.r.x+o.r.X)/2-2.33)<.001));
  });
  it('round-trips two layouts, rejects corrupt or incompatible data and keeps undo scoped to a layout',()=>{
    const history=new FurnitureHistory(),first=history.record(base.furniture,{[coffee.key]:[-80,0,15]});
    const second=history.record({...first,active:'B'},{[sofa.key]:[20,0,0]});
    assert.equal(history.peek('original'),undefined);
    const undone=history.step(second);assert.deepEqual(undone.A,first.A);assert.deepEqual(undone.B,{});
    assert.deepEqual(history.step(undone,true),second);
    const link=encodeFurniture(second,'placement');
    assert.deepEqual(readFurniture(link,'placement',base),second);
    assert.equal(readFurniture(link,'cinema',base),null);
    for(const bad of [link.replace('80','NaN'),link.replace(coffee.key,'__proto__'),link.replace('-80','-390'),link+'~bad'])
      assert.equal(readFurniture(bad,'placement',base),null);
    const reset=history.record(second,{});
    assert.deepEqual(history.step(reset),second);
    const original:Variations={...second,active:'original'};
    assert.equal(history.record(original,{}),original);
    assert.equal(encodeFurniture(emptyVariations(),'placement'),'');
    const locked:Variations={...emptyVariations(),active:'original'};
    assert.deepEqual(readFurniture(encodeFurniture(locked,'placement'),'placement',base),locked);
  });
  for(const {id} of planChoices)it(`${id}: unique item keys and valid southern positions on every sheet`,async()=>{
    const page=register({namespace:`furniture-${id}`});
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}`}},configurable:true});
    try{
      const {levels}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const {initialDesign}=await page.import('../src/options.ts',import.meta.url);
      const {piecesFor}:typeof import('../src/furniture')=await page.import('../src/furniture.ts',import.meta.url);
      const {layoutProblem}=await page.import('../src/furnitureSpace.ts',import.meta.url);
      const all=levels.flatMap(l=>piecesFor(l,initialDesign));
      assert.equal(new Set(all.map(p=>p.key)).size,all.length);
      for(const l of levels)assert.equal(all.some(p=>p.key.startsWith(l.id+'-')),!(id==='main'&&l.id==='B'));
      const target=all.find(p=>p.label==='South Sofa');
      assert.ok(target);near(target.home.x,id==='main'?4.09:4.55);
      for(const office of ['bridge','office'])assert.equal(layoutProblem({...initialDesign,office,furniture:edited(target.key,[20,0,0])}),'');
    }finally{delete (globalThis as {window?:unknown}).window;await page.unregister();}
  });
});
describe('Cabinet clearance',()=>{
  const parts=(g:Group)=>[...new Set(meshes(g).map(cabinetAt).filter(p=>p!==undefined))];
  it('respects the handles of an already extended opposing drawer, and ignores closed internal boxes',()=>{
    const b=new Batch(),p=testPalette();
    for(const hand of [-1,1])b.at(0,hand*.695,0,hand<0?180:0,()=>tower(b,.6,.6,3,p,false));
    const pair=b.finish('Opposite ovens'),picker=new Picker(pair),[a,above,bottom]=parts(pair);
    near(a.clearance(picker),1);near(a.extent,50);
    a.set(1);
    near(above.clearance(picker),1);
    near(bottom.clearance(picker)*bottom.extent,80-50-2*2.9,.03);
    a.set(0);near(bottom.clearance(picker),1);
  });
  it('extends every work-side bank toward the aisle on transformed and mirrored islands',()=>{
    const p=testPalette(),g=byId.G,source=g.items.find(isGardenIsland)!;
    for(const a of [90,-90]){
      const i={...source,x:4,y:8,a};
      const k=buildGardenKitchen({...g,items:[i]},p)!;
      k.select(initialDesign);
      k.group.scale.setScalar(1.15);k.group.rotation.y=.37;
      const picker=new Picker(k.group),drawers=parts(k.group);
      assert.ok(drawers.length>=6);
      for(const part of drawers){
        near(part.clearance(picker),1);
        const old=part.moving.getWorldPosition(new Vector3());
        part.set(1);
        const delta=part.moving.getWorldPosition(new Vector3()).sub(old);
        near(delta.length()*100,part.extent);
        near(delta.normalize().dot(new Vector3(-Math.sign(a),0,0).applyQuaternion(k.group.quaternion)),1);
        part.set(0);
      }
    }
  });
  it('swings both hands to 90 degrees but stops at a thin obstacle in the middle of the arc',()=>{
    for(const build of [closedCloset,paneledCloset]){
      const b=new Batch(),p=testPalette();
      build(b,1.10,.6,3,p);
      const unit=b.finish('Wardrobe'),picker=new Picker(unit),leaves=parts(unit);
      for(const part of leaves){
        near(part.clearance(picker),1);part.set(1);
        near(Math.abs(part.moving.rotation.y),Math.PI/2);part.set(0);
      }
      const post=new Batch();
      post.box(.27,-.27,0,.003,.003,1.5,p.oak);
      const left=leaves[0];
      left.mount.add(post.finish('Obstacle'));picker.invalidate();
      const angle=left.clearance(picker)*90;
      near(angle,45,1);
      near(leaves.at(-1)!.clearance(picker),1);
    }
  });
});
function checkSeats(i:Island){
  const seats=islandSeats(i);
  assert.equal(seats.length,6);
  if(i.fit==='pine'){
    const body=frontBody(i);
    for(const [j,s] of seats.entries()){
      assert.ok(s.bounds.Y<body.front&&s.y< -i.d/2&&s.y> -i.d/2-.10);
      near(s.x,(j-2.5)*i.w/6);
      assert.equal(s.a,180);
    }
    return;
  }
  const {hand,seatEnd,start,face,spine,deep,hob}=islandLayout(i);
  for(const angle of [0,180,hand*90])assert.equal(seats.filter(s=>s.a===angle).length,2);
  near(hob.w,.30);near(hob.d,.50);assert.equal(hobZones(hob).length,2);
  near(i.w/2-hand*hob.x,.365);
  const extended=islandSeats(i,tucked.map(()=>maxPull));
  const sweep=seats.map(({bounds:a},j)=>{
    const b=extended[j].bounds;
    return {x:Math.min(a.x,b.x),X:Math.max(a.X,b.X),y:Math.min(a.y,b.y),Y:Math.max(a.Y,b.Y)};
  });
  for(const [j,s] of seats.entries()){
    assert.ok(Math.abs(s.x)<i.w/2&&Math.abs(s.y)<i.d/2,'Seat centre not tucked under the counter');
    const b=s.bounds,far=hand===1?b.X:-b.x;
    assert.ok(far<start||((b.y>spine+.017||b.Y<face-.034)&&far<deep),'Seat enters cabinet');
    assert.ok(hand*hob.x-hob.w/2-far>.60,'Hob too close to seating');
    assert.ok(hand*s.x-seatEnd<1.10);
    const other=seats.filter(o=>o.a===s.a&&o!==s)[0];near(Math.hypot(other.x-s.x,other.y-s.y),.5);
    for(const a of sweep.slice(j+1)){
      const r=sweep[j];
      assert.ok(a.X<r.x||a.x>r.X||a.Y<r.y||a.y>r.Y,'Stool paths overlap');
    }
    const out=islandSeats(i,tucked.map((_,k)=>k===j?maxPull:0));
    const angle=s.a*Math.PI/180;
    near(out[j].x-s.x,-Math.sin(angle)*maxPull/100);
    near(out[j].y-s.y,Math.cos(angle)*maxPull/100);
    for(const [k,t] of out.entries())if(j!==k)assert.deepEqual(t,seats[k]);
  }
}
describe('Roof terrace flooring',()=>{
  it('uses one finish only on the three outdoor walkable strips, not the room, roof cover or paths',()=>{
    const attic=byId.A,area=(r:Rect)=>(r.X-r.x)*(r.Y-r.y);
    const patches=floors.get('A')!.filter(t=>t.finish==='roofPaving');
    assert.equal(attic.deck.length,3);
    for(const deck of attic.deck){
      const overlap=patches.reduce((total,{r})=>total+
        Math.max(0,Math.min(deck.X,r.X)-Math.max(deck.x,r.x))*Math.max(0,Math.min(deck.Y,r.Y)-Math.max(deck.y,r.y)),0);
      near(overlap,area(deck));
    }
    near(patches.reduce((sum,t)=>sum+area(t.r),0),attic.deck.reduce((sum,r)=>sum+area(r),0));
    for(const l of levels){
      if(l!==attic)assert.ok(!floors.get(l.id)!.some(t=>t.finish==='roofPaving'));
      assert.ok(!floorTiles(l,true).some(t=>t.finish==='roofPaving'));
    }
    const p=testPalette(),floor=meshes(buildLevel(attic,p).group).filter(m=>m.material===p.roofPaving);
    assert.equal(floor.length,1);
    const {position,normal,uv}=floor[0].geometry.attributes;
    for(let i=0;i<position.count;i++){
      near(position.getY(i),0);near(normal.getY(i),1);
      near(uv.getX(i),position.getX(i));near(uv.getY(i),-position.getZ(i));
    }
    const [x,y]=roofFloorView.pos;
    assert.ok(attic.deck.some(r=>inside(r,x,y))&&standing(attic,x+attic.offset[0],y+attic.offset[1]));
  });
  it('defaults to 120 cm silver stone and accepts only known finish identifiers',()=>{
    for(const value of [null,'', 'unknown','constructor']){
      const s=roofStyle(value);
      assert.ok(s.id==='silver');assert.equal(s.width,120);assert.equal(s.depth,120);
    }
    for(const style of roofFloors)assert.equal(roofStyle(style.id),style);
  });
});
describe('Night lighting',()=>{
  it('places warm path lights on dry ground and cool light along the pool',()=>{
    const map=gardenIrradiance(),{width,height,data}=map.image;
    function rgb(x:number,y:number){
      const u=Math.floor(width*(x*map.repeat.x+map.offset.x)),v=Math.floor(height*(y*map.repeat.y+map.offset.y));
      return data.slice(4*(u+v*width),4*(u+v*width)+3);
    }
    assert.ok(pathLights.length>=20);
    for(const [x,y] of pathLights){
      assert.ok(byId.G.deck.some(r=>inside(r,x,y))&&!inside(rearPool.water,x,y)&&!inside(site.southPool,x,y));
      const [r,g,b]=rgb(x,y);assert.ok(r>175&&r>g&&g>b,`Missing amber spill at ${x},${y}`);
    }
    for(const f of [rearPool.water,site.southPool]){
      const [r,g,b]=rgb((f.x+f.X)/2,f.y+.04);
      assert.ok(b>200&&g>r&&b>r);
    }
    assert.equal(rgb(5,5)[0],0,'Outdoor light map reaches the house');
    map.dispose();
  });
  it('darkens the photographic boundaries and restores their daylight emission',()=>{
    const textures=Object.fromEntries(siteBoundaries.map(b=>[b.key,new Texture()]));
    const group=photographedSite(textures);
    setSiteNight(group,true);
    for(const o of group.children){
      assert.ok(o instanceof Mesh&&o.material instanceof MeshStandardMaterial);
      assert.ok(o.material.emissiveIntensity<.15&&o.material.emissive.b>o.material.emissive.r);
    }
    setSiteNight(group,false);
    for(const o of group.children){
      assert.ok(o instanceof Mesh&&o.material instanceof MeshStandardMaterial);
      near(o.material.emissiveIntensity,.75);assert.equal(o.material.emissive.getHex(),0xffffff);
      assert.equal(o.material.color.getHex(),0x777777);assert.equal(o.material.map,textures[o.userData.sitePhoto]);
    }
  });
});
describe('Photographed plot',()=>{
  it('closes the rear corners but ends both side photographs before the pavement',()=>{
    const textures=Object.fromEntries(siteBoundaries.map(b=>[b.key,new Texture()]));
    const group=photographedSite(textures);group.updateMatrixWorld(true);
    assert.equal(group.children.length,3);
    const [left,right,rear]=siteBoundaries;
    assert.ok(left.from[1]>=site.front&&right.to[1]>=site.front);
    near(left.to[1],rear.from[1]);near(right.from[1],rear.from[1]);
    assert.ok(rear.from[0]<=left.to[0]&&rear.to[0]>=right.from[0]);
    assert.equal(new Raycaster(new Vector3(5,EYE,-2),new Vector3(0,0,1)).intersectObject(group).length,0);
    for(const boundary of siteBoundaries){
      const mesh=group.children.find(o=>o.userData.sitePhoto===boundary.key);
      assert.ok(mesh instanceof Mesh);
      near(mesh.position.x,(boundary.from[0]+boundary.to[0])/2);
      near(mesh.position.z,-(boundary.from[1]+boundary.to[1])/2);
      near(new Box3().setFromObject(mesh).min.y,-.16,.00001);
      const origin=new Vector3(7.5,2,-11),target=new Vector3(mesh.position.x,2,mesh.position.z);
      assert.ok(new Raycaster(origin,target.sub(origin).normalize()).intersectObject(mesh).length>0,boundary.name);
      const material=mesh.material;assert.ok(material instanceof MeshStandardMaterial);
      assert.equal(material.map,textures[boundary.key]);
      assert.equal(material.emissiveMap,textures[boundary.key]);
      assert.ok(material.alphaTest>0);
      assert.equal(mesh.castShadow,false);
    }
    assert.throws(()=>photographedSite({}),/Missing site boundary photograph/);
  });
  it('sees separate paving, road and projecting apartments to the south at three eye heights',()=>{
    const m=new MeshStandardMaterial();
    const street=southStreet({plaster:m,grass:m,bark:m,shadow:new MeshBasicMaterial(),leaf:m,leafLight:m,leafDark:m,terracotta:m},
      {hedgeLeaves:new Texture(),treeLeaves:new Texture()});
    const {group}=street;group.updateMatrixWorld(true);
    const building=group.getObjectByName('Opposite residence')!;
    const box=new Box3().setFromObject(building);
    assert.ok(box.min.z>18&&box.max.z-box.min.z>10&&box.max.y>12);
    for(const l of [byId.G,byId.F,byId.A]){
      const s=l.stops.find(s=>s.name.startsWith('Yaakov Dori ·'))!;
      assert.ok(s.look[1]<s.pos[1]);
      const eye=new Vector3(s.pos[0]+l.offset[0],l.ffl+EYE,-s.pos[1]-l.offset[1]);
      const dx=(s.look[0]-s.pos[0])/(s.pos[1]-s.look[1]);
      if(l.id!=='A'){
        assert.ok(l.floor.some(r=>inside(r,...s.pos)));
        const wall=l.walls.find(w=>w.gaps.some(g=>g.id===l.id+'04'))!;
        const x=s.pos[0]+dx*(s.pos[1]-wall.line);
        assert.ok(wall.gaps.some(g=>x>g.at+.04&&x<g.at+g.w-.04&&sillOf(g)<EYE&&sillOf(g)+g.h>EYE));
      }
      const hit=(z:number,h:number)=>new Raycaster(eye,new Vector3((z-eye.z)*dx,h-eye.y,z-eye.z).normalize()).intersectObject(group)[0];
      const path=hit(6.74,-.035),lane=hit(13.1,-.18),flat=hit(24,8.8);
      assert.ok(path.object instanceof Mesh&&path.object.material.name==='Brick footpath');
      assert.ok(lane.object instanceof Mesh&&lane.object.material.name==='Yaakov Dori asphalt');
      assert.equal(flat.object.parent,building);
      assert.ok(flat.point.z>21&&lane.point.z-path.point.z>5&&flat.point.z-lane.point.z>7);
      // A lateral step shifts the near pavement much more than the facade.
      const projectedShift=(pt:Vector3)=>.75/(pt.z-eye.z);
      assert.ok(projectedShift(path.point)>2.5*projectedShift(flat.point));
    }
    const lamp=group.children.find(o=>o instanceof Mesh&&o.material.name==='Street lamp');
    const window=building.children.find(o=>o instanceof Mesh&&o.material.name==='Apartment window');
    assert.ok(lamp instanceof Mesh&&window instanceof Mesh);
    street.setNight(true);assert.ok(lamp.material.emissiveIntensity>1&&window.material.emissiveIntensity>0);
    street.setNight(false);assert.equal(lamp.material.emissiveIntensity,0);assert.equal(window.material.emissiveIntensity,0);
  });
});
const at=(id:Id,x:number,y:number):Pose=>({id,x,y,h:byId[id].ffl});
const rearPool=yardPlan(defaultYard).pool!;
function follow(p:Pose,points:Pt[],walk=move){
  for(const [x,y] of points){
    p=walk(p,x-p.x,y-p.y);near(p.x,x,.012);near(p.y,y,.012);
  }return p;
}
describe('Reference seating',()=>{
  const shadow=new MeshBasicMaterial({transparent:true});
  function solids(group:Group,w:number,d:number,h:number){
    group.updateMatrixWorld(true);
    const parts:Mesh[]=[],feet=[Infinity,Infinity,Infinity,Infinity];
    group.traverseVisible(o=>{
      if(!(o instanceof Mesh)||o.material===shadow)return;
      const {min,max}=new Box3().setFromObject(o);
      assert.ok(min.x>=-w/2&&max.x<=w/2&&min.z>=-d/2&&max.z<=d/2);
      assert.ok(min.y>=-.002&&max.y<=h);
      const {position,normal,uv}=o.geometry.attributes;
      assert.ok([position,normal,uv].every(attr=>attr.array.every(Number.isFinite)));
      for(let j=0;j<position.count;j++){
        const corner=2*Number(position.getX(j)>0)+Number(position.getZ(j)>0);
        feet[corner]=Math.min(feet[corner],position.getY(j));
      }
      parts.push(o);
    });
    for(const y of feet)near(y,0,.002);
    return parts;
  }
  const height=(parts:Mesh[],x:number,y:number)=>new Raycaster(new Vector3(x,1,-y),new Vector3(0,-1,0)).intersectObjects(parts)[0].point.y;
  it('keeps the solid, scooped all-oak stool inside its walking bounds and below the counter',()=>{
    const b=new Batch(),stoolOak=new MeshStandardMaterial();
    counterStool(b,{stoolOak,shadow});
    const {bounds:r}=islandSeats(byId.G.items.find(isGardenIsland)!)[1],parts=solids(b.finish('Stool'),r.X-r.x,r.Y-r.y,.88);
    assert.ok(parts.every(mesh=>mesh.material===stoolOak));
    const seat=height(parts,0,0);near(seat,.66,.012);
    assert.ok(height(parts,.187,0)>seat+.01);
    const through=(z:number)=>new Raycaster(new Vector3(0,z,-.3),new Vector3(0,0,1),0,.20).intersectObjects(parts)[0].point.z;
    assert.ok(through(.80)<through(.70));
    const footrest=new Raycaster(new Vector3(0,.41,.16),new Vector3(0,-1,0),0,.18);
    assert.equal(footrest.intersectObjects(parts)[0].object,parts[0]);
  });
  it('swaps only the visible pair, with padded sides or open oak frames and a sagging two-sided sling',()=>{
    const p={sand:new MeshPhysicalMaterial(),whiteLinen:new MeshPhysicalMaterial(),black:new MeshStandardMaterial(),
      blondeOak:new MeshStandardMaterial(),sling:new MeshPhysicalMaterial(),shadow};
    for(const [w,d] of [[.89,.86],[.84,.82]]){
      const {group,select}=buildArmchairs([item('entryArmchair',0,0,w,d)],p,'upholstered');
      const parts=()=>solids(group,w,d,.90);
      const materials=(meshes:Mesh[])=>new Set(meshes.map(o=>o.material));
      const soft=parts();
      assert.deepEqual(materials(soft),new Set([p.black,p.sand,p.whiteLinen]));
      near(height(soft,0,-.15),.45,.022);
      const side=new Raycaster(new Vector3(-w, .38, .06),new Vector3(1,0,0),0,w*.66);
      assert.ok(side.intersectObjects(soft).length);
      select('sling');
      const open=parts();
      assert.deepEqual(materials(open),new Set([p.blondeOak,p.sling]));
      assert.equal(side.intersectObjects(open).length,0);
      const fabric=open.filter(o=>o.material===p.sling);
      const low=height(fabric,0,-.12);
      assert.ok(height(fabric,w*.32,-.12)>low+.09);
      const below=new Raycaster(new Vector3(0,0,.12),new Vector3(0,1,0)).intersectObjects(fabric);
      near(low-below[0].point.y,.007,.002);
      select('upholstered');assert.deepEqual(parts(),soft);
    }
  });
});
describe('Source controls, independent of the display labels',()=>{
  it('uses the three printed FFLs and a separate, explicitly provisional attic datum',()=>{
    assert.deepEqual(levels.map(l=>l.ffl),[-2.95,.01,3.41,6.61]);
    assert.deepEqual(byId.A.offset,[0,2.64]); assert.match(byId.A.notes,/assumed/);
    for(let i=0;i<3;i++)assert.ok(levels[i].ffl+levels[i].clear<=levels[i+1].ffl-.195);
  });
  it('encloses a 10.94 by 11.37 attic, with the printed lower bay and washroom band',()=>{
    assert.deepEqual(byId.A.floor,[{x:0,y:0,X:10.94,Y:11.37}]);
    const split=byId.A.walls.find(w=>w.axis==='y'&&w.line===4.35)!;
    near(split.line-split.t/2,4.30);near(split.line+split.t/2,4.40);
    const lo=byId.A.walls.find(w=>w.line===4.31)!,hi=byId.A.walls.find(w=>w.line===6.06)!;
    near((hi.line-hi.t/2)-(lo.line+lo.t/2),1.60);
  });
  it('retains the stepped first floor and discloses the 1 cm discrepancy',()=>{
    const [wing,recess]=byId.F.floor;near(wing.X,6.94);near(recess.X-recess.x,5.45);near(recess.y,2.64);near(recess.Y-recess.y,13.52);
    assert.match(byId.F.notes,/12\.40/);assert.match(byId.F.notes,/12\.39/);
    const cuts=byId.F.walls.filter(w=>w.axis==='y'&&[3.47,4.79,6.32,9.32].includes(w.line));
    assert.equal(cuts.length,4);for(const w of cuts)near(w.t,.10);
  });
  it('has a 3.00 by 3.15 ground bedroom cut, 11.97 garden facade and dimensioned site feature',()=>{
    const g=byId.G.walls,west=g.find(w=>w.line===8.70)!,east=g.find(w=>w.line===11.86)!;
    near(east.line-east.t/2-(west.line+west.t/2),3.00);
    const rear=g.find(w=>w.line===10.445)!,front=g.find(w=>w.line===7.045)!;
    near(rear.line-rear.t/2-(front.line+front.t/2),3.15);
    const facade=g.find(w=>w.line===16.05)!;near(facade.hi-facade.lo,11.97);
    near(site.plotWidth,15);near(rearPool.outer.X-rearPool.outer.x,7);near(rearPool.outer.Y-rearPool.outer.y,3.5);
  });
  it('preserves all 35 W/H pairs, labelled sills and level-local opening positions',()=>{
    // Values below are cm, in register order. B stations are translated from two separate strings.
    const expected:Record<Id,number[][]>={
      B:[[100,150,210],[460,150,210],[910,150,210],[800,150,120,90]],
      G:[[94,300,280],[448,300,280],[802,300,280],[42,170,280],[414,170,280],[656,237,280],[52,218,280],[487,100,280],[610,80,160,120],[872,100,100,100],[1129,100,280],[1255,60,280],[1525,60,280]],
      F:[[87,300,240],[441,300,240],[914,100,240],[72,200,240],[382,100,170,70],[777,100,170,70],[997,100,170,70],[527,100,170,70],[878,100,170,70],[1048,80,120,120],[1196,80,120,120],[1346,100,170,70]],
      A:[[170,150,210],[484,150,210],[774,150,210],[170,150,210],[472,150,210],[774,150,210]],
    };
    for(const l of levels){
      const entries=l.walls.flatMap(w=>w.gaps).filter(g=>g.id).sort((a,b)=>a.id!.localeCompare(b.id!));
      assert.deepEqual(entries.map(g=>[g.at,g.w,g.h,...g.sill===undefined?[]:[g.sill]].map(n=>Math.round(n*100))),expected[l.id]);
      entries.forEach((g,j)=>assert.equal(g.id,`${l.id}${String(j+1).padStart(2,'0')}`));
      for(const w of l.walls){
        let last=w.lo;for(const g of w.gaps){assert.ok(g.at>=last-.001&&g.at+g.w<=w.hi+.001,`${l.id} / ${w.line}: gap outside run`);assert.ok(sillOf(g)+g.h<=l.clear);last=g.at+g.w;}
        for(const s of wallParts(w,l.clear))assert.ok(s.top>s.bottom&&s.bounds.X>s.bounds.x&&s.bounds.Y>s.bounds.y);
      }
    }
  });
  it('binds printed measurement lines to their lengths in model space',()=>{
    for(const l of levels)for(const d of l.dims)near(Math.hypot(d.from[0]-d.to[0],d.from[1]-d.to[1]),parseFloat(d.text));
  });
});
describe('Family corner',()=>{
  const l=byId.F;
  it('faces two compact chairs toward the wall screen and leaves a clear route to all three doors',()=>{
    const seats=l.items.filter(i=>i.k==='armchair'&&i.x>7.20),screen=l.items.find(i=>i.k==='wallTv')!;
    const table=l.items.find(i=>i.k==='coffee')!,basket=footprint(l.items.find(i=>i.k==='hamper')!);
    assert.equal(seats.length,2);near(footprint(screen).X,9.67);near(screen.a,-90);
    near((seats[0].y+seats[1].y)/2,screen.y);near(table.y,screen.y);
    assert.ok(footprint(screen).x-footprint(table).X>=.90);
    const [lower,upper]=seats.map(footprint);
    assert.ok(lower.Y<upper.y&&basket.y>upper.Y&&basket.y-upper.Y<.10);
    assert.ok(basket.x>7.20&&basket.X>upper.x&&basket.X<upper.X);
    for(const chair of seats){
      const r=footprint(chair),[front]=placedPoint(chair,0,-chair.d/2);
      assert.ok(chair.w<.70&&front>chair.x&&r.x>7.20&&footprint(table).x-r.X>.34);
    }
    for(const i of [...seats,table,screen])assert.ok(!standing(l,i.x,i.y));
    assert.ok(!standing(l,(basket.x+basket.X)/2,(basket.y+basket.Y)/2));
    const hall=follow(at('F',6.71,13.24),[[7.80,13.24],[7.80,12.56],[8.45,12.38],[9.24,12.38]]);
    follow(hall,[[9.24,13.29]]);
    const far=follow(hall,[[9.24,10.34]]);
    follow(far,[[9.24,9.48]]);follow(far,[[7.625,10.34],[7.625,9.48]]);
  });
});
describe('Interior doors',()=>{
  const lacquer=new MeshPhysicalMaterial(),inset=new MeshPhysicalMaterial(),glass=new MeshPhysicalMaterial({transparent:true});
  const black=new MeshStandardMaterial(),brass=new MeshStandardMaterial();
  const p={lacquer,inset,glass,frosted:glass.clone(),reeded:glass.clone(),black,brass,bronze:brass,gunmetal:black,charredOak:black};
  it('uses white 2.40 m doors and jambs on all levels, except for the black office screen',()=>{
    for(const l of levels){
      const openings=l.walls.flatMap(w=>w.gaps.filter(g=>!g.id&&g.leaf!=='entrance').map(g=>({w,g})));
      const doors=buildDoors(l,p).filter(d=>d.kind!=='entrance');
      assert.equal(openings.length,({B:4,G:3,F:15,A:5})[l.id]);
      assert.equal(doors.length,openings.length);
      for(const [i,{w,g}] of openings.entries()){
        const d=doors[i],office=d.kind==='belgian',b=new Batch();
        near(g.h,2.40);assert.equal(d.kind,g.leaf);
        interiorFrame(b,w,g,l.clear,10,p);
        const frame=b.finish('Door surround');
        assert.ok(frame.children.length>0);
        assert.ok(frame.children.every(m=>m instanceof Mesh&&(office?m.material===black:m.material===lacquer||m.material===inset)));
        for(const {mesh} of d.pivots){
          near(new Box3().setFromObject(mesh).max.y,2.40);
          assert.ok(mesh.children.some(m=>m instanceof Mesh&&m.material===(office?glass:lacquer)));
        }
        const x=d.axis==='x'?d.center:d.line,y=d.axis==='x'?d.line:d.center;
        const normal=new Vector3(d.axis==='x'?0:1,0,d.axis==='x'?-1:0);
        const ray=new Raycaster(new Vector3(x,1.55,-y).addScaledVector(normal,-1),normal,0,2);
        const hit=()=>d.pivots.some(({mesh})=>{mesh.updateMatrixWorld(true);return ray.intersectObject(mesh,true).length>0;});
        assert.ok(hit(),`${l.id} ${d.kind} closed`);
        positionDoors([d],true,x,y);assert.ok(!hit(),`${l.id} ${d.kind} open`);
        positionDoors([d],true,0,0);assert.ok(hit(),`${l.id} ${d.kind} closed again`);
      }
    }
    near(byId.B.walls.flatMap(w=>w.gaps).find(g=>g.leaf==='entrance')!.h,2.12);
  });
  it('frames privacy glass without a solid backing and swings the pane with each single or paired leaf',()=>{
    for(const profile of ['frosted','reeded'] as const){
      const doors=buildDoors(byId.F,p,{room:p,profile});
      for(const kind of ['interior','country'] as const){
        const door=doors.find(d=>d.kind===kind)!;
        const alongX=door.axis==='x',x=alongX?door.center:door.line,y=alongX?door.line:door.center;
        const normal=new Vector3(alongX?0:1,0,alongX?-1:0);
        const rays=door.pivots.map(({mesh},i)=>{
          const shift=door.width*((i+.5)/door.pivots.length-.5);
          const origin=new Vector3(x+(alongX?shift:0),1.46,-y-(alongX?0:shift));
          const ray=new Raycaster(origin.addScaledVector(normal,-.12),normal,0,.24);
          const hit=()=>ray.intersectObjects<Mesh>(meshes(mesh),false);
          const closed=hit();
          assert.ok(closed.length&&closed.every(h=>h.object.material===p[profile]));
          assert.ok(meshes(mesh).some(m=>m.material===lacquer));
          return hit;
        });
        positionDoors([door],true,x,y);
        for(const hit of rays)assert.equal(hit().length,0);
      }
    }
  });
  it('swings the paired country leaves into the garden suite, clear of the stairs',()=>{
    const l=byId.F,d=buildDoors(l,p).find(d=>d.kind==='country')!;
    assert.equal(d.axis,'y');near(d.line,4.22);near(d.center,13.28);
    const g=l.walls.flatMap(w=>w.gaps).find(g=>g.leaf==='country')!;
    near(g.w,1.40);assert.ok(g.at>gardenUp.path.at(-1)![1]);
    assert.equal(d.pivots.length,2);near(d.pivots[0].swing,-d.pivots[1].swing);
    positionDoors([d],true,d.line,d.center);
    for(const {mesh} of d.pivots){
      assert.ok(mesh.children.some(m=>m instanceof Mesh&&m.material===brass));
      const bounds=new Box3().setFromObject(mesh);
      assert.ok(bounds.max.x<=4.23&&bounds.min.x>3.45&&bounds.min.x<3.60);
    }
    near(move({id:'F',x:5.42,y:d.center,h:l.ffl},-2.25,0).x,3.17);
  });
  it('moves the complete bed setting toward the window, clear of every wardrobe swing and the ensuite path',()=>{
    const l=byId.F,doors=buildDoors(l,p),entry=doors.find(d=>d.kind==='country')!,bath=doors.find(d=>d.kind==='concealed')!;
    const bed=l.items.find(i=>i.k==='bed'&&i.style===2)!,tables=l.items.filter(i=>i.k==='nightstand');
    near(bed.y-entry.center,.65);near(placedPoint(bed,0,bed.d/2)[0],.24);
    near(l.items.find(i=>i.k==='rug'&&i.x<4&&i.y>11)!.y,bed.y);
    near(placedPoint(bed,0,-bed.d/2)[0],footprint(bed).X);
    assert.equal(tables.length,2);near((tables[0].y+tables[1].y)/2,bed.y);
    for(const table of tables){
      assert.ok(Math.abs(table.y-bed.y)>(bed.w+table.w)/2);
      assert.ok(footprint(table).y>bath.line&&footprint(table).X<bath.center-bath.width/2);
      assert.ok(!standing(l,table.x,table.y));
    }
    near(footprint(bed).y-bath.line,1.27);
    near(Math.min(...tables.map(t=>footprint(t).y))-bath.line,.77);
    const units=l.items.filter(i=>i.k==='closet'&&i.style===1);
    const panels=units.flatMap(i=>wardrobePanels(i.w).map(panel=>({i,...panel})));
    assert.equal(panels.length,6);near(Math.max(...panels.map(panel=>panel.span)),.59);
    for(const {i,span,hinge,hand} of panels){
      const end=hinge+hand*span;
      const sweep=placedRect(i,{x:Math.min(end,hinge),X:Math.max(end,hinge),y:-i.d/2-span,Y:-i.d/2});
      for(const r of [bed,...tables].map(footprint))
        assert.ok(r.X<sweep.x||r.x>sweep.X||r.y>=sweep.Y+.17,'Furniture in a wardrobe door swing');
    }
    const foot=follow(at('F',5.2,entry.center),[[2.95,entry.center]]);
    const room=follow(foot,[[2.95,12.04],[bath.center,12.04],[bath.center,10.49]]);
    follow(room,[[bath.center,12.04],[2.95,12.04],[2.95,entry.center],[5.2,entry.center]]);
  });
  it('fits the diagonal pink chair and cane chair by the suite window without blocking the doors or bedside',()=>{
    const l=byId.F,chair=l.items.find(i=>i.k==='armchair'&&i.style===2)!;
    const pink=footprint(chair),cane=footprint(l.items.find(i=>i.k==='lounge'&&i.y>11)!);
    const bed=footprint(l.items.find(i=>i.k==='bed'&&i.style===2)!);
    const [x,y]=placedPoint(chair,0,-chair.d/2);
    assert.ok(x<chair.x&&y<chair.y&&pink.Y<15.94&&pink.Y>15.75);
    assert.ok(pink.y>cane.Y&&cane.y>14.05&&pink.X<4.17&&cane.X<4.17);
    assert.ok(pink.x-bed.X>.63&&cane.x-bed.X>.90);
    assert.ok(!standing(l,chair.x,chair.y));
    follow(at('F',5.2,13.28),[[2.77,13.28],[2.77,15.44],[1.20,15.44]]);
  });
  it('lines up all eight paneled fronts and leaves only the inset pair open on approach',()=>{
    const l=byId.F,wall=l.walls.find(w=>w.gaps.some(g=>g.leaf==='concealed'))!,g=wall.gaps[0];
    const door=buildDoors(l,p).find(d=>d.kind==='concealed')!,b=new Batch();
    const units=l.items.filter(i=>i.k==='closet'&&i.style===1),[left,right]=units.map(footprint);
    near(left.x,wall.lo);near(left.X,g.at);near(right.x,g.at+g.w);near(right.X,wall.hi);
    near(left.Y,door.line);near(right.Y,door.line);near(door.line,11.73);
    for(const i of units)b.at(i.x,i.y,0,i.a,()=>paneledCloset(b,i.w,i.d,l.clear,p));
    interiorFrame(b,wall,g,l.clear,10,p);
    const face=b.finish('Ensuite wardrobe');
    for(const {mesh} of door.pivots)face.add(mesh);
    const hit=(x:number,z:number)=>new Raycaster(new Vector3(x,z,-door.line-.45),new Vector3(0,0,1),0,.65).intersectObject(face,true)[0]?.distance;
    face.updateMatrixWorld(true);
    for(const x of [.515,1.105,1.60,2.01,2.455,2.945,3.435,3.925])
      for(const z of [.51,1.55,2.64])near(hit(x,z),.4645,.001);
    for(const side of [-1,1]){
      positionDoors([door],true,door.center,door.line+side*.15);
      face.updateMatrixWorld(true);
      for(const x of [1.60,door.center,2.01])assert.equal(hit(x,1.55),undefined);
      near(hit(1.60,2.64),.4645,.001);near(hit(2.455,1.55),.4645,.001);
      positionDoors([door],true,2.95,13.28);
      face.updateMatrixWorld(true);near(hit(2.01,1.55),.4645,.001);
    }
  });
  it('keeps both office sidelights fixed and lets the central door stay shut from either side',()=>{
    const l=byId.F,d=buildDoors(l,p).find(d=>d.kind==='belgian')!;
    near(d.line,14.10);near(d.width,.94);near(officeFront.gaps[0].w,2.47);
    assert.equal(d.pivots.length,1);
    const panes=wallParts(officeFront,l.clear).filter(s=>s.type==='glass');
    assert.equal(panes.length,2);
    const hall:Pose={id:'F',h:l.ffl,x:d.center,y:13.2};
    for(const {bounds,top} of panes){
      near(top,2.40);
      assert.ok(move({...hall,x:(bounds.x+bounds.X)/2},0,2).y<d.line);
    }
    const inside=move(hall,0,2);near(inside.y,15.20);
    assert.ok(atOffice(inside)&&atOffice(hall)&&onOfficeThreshold({...hall,y:d.line}));
    assert.ok(move(hall,0,2,closedOffice).y<d.line&&move(inside,0,-2,closedOffice).y>d.line);
    near(move(inside,0,-2).y,hall.y);
    const leaf=d.pivots[0];
    for(const sign of [-1,1]){
      positionDoors([d],true,d.center,d.line+sign*.24,false);near(leaf.mesh.rotation.y,leaf.closed);
      positionDoors([d],true,d.center,d.line+sign*.24,true);near(leaf.mesh.rotation.y,leaf.closed+leaf.swing);
    }
  });
});
describe('Bedroom bridge',()=>{
  it('lets walkers cross between the hall and suite but not step or land in the opening',()=>{
    const limits=walkLimits({office:'bridge',stools:tucked,glazing:'plan'});
    const walk=(p:Pose,dx:number,dy:number)=>move(p,dx,dy,undefined,limits);
    const hall=at('F',7.72,13.28);
    follow(hall,[[3.72,13.28],[hall.x,hall.y]],walk);
    const start=at('F',6.20,13.28),edge=walk(start,0,2);
    assert.ok(edge.y>13.75&&edge.y<bridgeGuard.y-.16);
    assert.ok(!standing(layouts.bridge.F,start.x,15,limits));
    assert.ok(!tryStep(start,start.x,15,undefined,limits));
    near(move(start,0,2).y,15.28);
  });
  it('opens both slabs, switches the bridge guard and restores the office in place',()=>{
    const p=testPalette(),ground=buildLevel(byId.G,p),first=buildLevel(byId.F,p);
    for(const [layout,rail] of [['office','mesh'],['bridge','mesh'],['bridge','glass'],['office','glass']] as const){
      ground.selectOffice(layout,rail);first.selectOffice(layout,rail);
      const open=layout==='bridge',active=[...meshes(ground.group),...meshes(first.group)];
      const hit=(x:number,y:number,h:number,dy:number,dh:number)=>
        new Raycaster(new Vector3(x,h,-y),new Vector3(0,dh,-dy)).intersectObjects(active,false)[0];
      const ceiling=open?byId.F:byId.G;
      near(hit(5.9,15.54,1.6,0,1).point.y,ceiling.ffl+ceiling.clear);
      near(hit(6.2,15,5,0,-1).point.y,open?byId.G.ffl:byId.F.ffl);
      assert.equal(hit(6.2,13.4,4,0,-1).object.material,open?p.stairOak:p.oakFloor);
      assert.equal(hit(6.2,13,byId.F.ffl+railTop,1,0).object.material,!open?p.glass:rail==='glass'?p.glassEdge:p.stairRail);
      assert.equal(hit(5.2,13,byId.F.ffl+EYE,1,0).distance<1.5,!open);
      assert.equal(hit(4.61,15.05,5,0,-1).point.y>byId.F.ffl+.7,!open);
    }
  });
});
describe('North garden pergola',()=>{
  const design={...defaultPergola,pergola:true};
  it('covers the terrace unless hidden, validates URL settings and preserves unrelated design choices',()=>{
    const params=new URLSearchParams('plan=east&glazing=panorama&clawpilotTheme=dark');
    assert.deepEqual(readPergola(params),defaultPergola);
    const custom={...design,pergolaAlign:'east',pergolaType:'louvers',pergolaWidth:615,pergolaDepth:290,pergolaHeight:280,
      pergolaGap:14,pergolaAngle:0,pergolaExtension:37,pergolaFrame:'oak',pergolaRoof:'aluminum',pergolaRoofColor:'white',pergolaFrameColor:'#a75c22'} as const;
    for(const d of [custom,{...custom,pergola:false},defaultPergola]){
      writePergola(params,d);assert.deepEqual(readPergola(params),d);
    }
    assert.equal(params.toString(),'plan=east&glazing=panorama&clawpilotTheme=dark');
    const bad='pergola=1&pergolaType=unknown&pergolaAlign=south&pergolaFrame=glass&pergolaWidth=999999&pergolaHeight=-1&pergolaDepth=3.6&pergolaAngle=90&pergolaGap=0&pergolaExtension=&pergolaRoofColor=ff';
    assert.deepEqual(readPergola(new URLSearchParams(bad)),defaultPergola);
    // Addresses from before the terrace had a cover add one explicitly.
    assert.deepEqual(readPergola(new URLSearchParams('plan=east&pergola=on&pergolaDepth=290')),{...defaultPergola,pergolaDepth:290});
    assert.equal(readPergola(new URLSearchParams('pergola=off')).pergola,false);
  });
  it('keeps all feet on north paving and makes only the visible posts solid',()=>{
    const g=byId.G,things=yardSolids(yardPlan(defaultYard));
    // The bar, the tables and the wall beside them are there with and without a pergola.
    const taken=(x:number,y:number)=>things.some(({r})=>x>r.x-.21&&x<r.X+.21&&y>r.y-.21&&y<r.Y+.21);
    for(const pergolaWidth of [240,600,601,800,1189])for(const pergolaDepth of [180,320])
    for(const pergolaAlign of ['west','center','east'] as const){
      const d={...design,pergolaWidth,pergolaDepth,pergolaAlign,glazing:'panorama' as const,stools:tucked};
      const {bounds:r,posts}=pergolaLayout(d),limits=walkLimits(d),hidden=walkLimits({...d,pergola:false});
      near(r.y,16.16);near(r.Y-r.y,pergolaDepth/100);near(r.X-r.x,pergolaWidth/100);
      assert.ok(r.x>=.03999&&r.X<=11.93001&&r.Y<rearPool.outer.y);
      if(pergolaAlign==='center')near((r.x+r.X)/2,5.985);
      for(const foot of posts){
        for(const x of [foot.x,foot.X])for(const y of [foot.y,foot.Y])
          assert.ok(floors.get('G')!.some(t=>t.finish==='pavers'&&inside(t.r,x,y)));
        const x=(foot.x+foot.X)/2,y=(foot.y+foot.Y)/2;
        assert.ok(!standing(g,x,y,limits));assert.ok(standing(g,x,y,hidden)||taken(x,y));
        assert.ok(move(at('G',x,y-.52),0,1,undefined,limits).y<foot.y);
      }
      for(const s of g.stops.filter(v=>v.name.toLowerCase().includes('pergola')))assert.ok(standing(g,...s.pos,limits));
      assert.ok(standing(g,5.98,16.05,limits));
      const middle=[(r.x+r.X)/2,r.Y-.09] as const;assert.ok(standing(g,...middle,limits)||taken(...middle));
    }
    // The cover that the drawing shows stands clear of all of them, except for the post that is built into the counter.
    for(const p of pergolaLayout(defaultPergola).posts)assert.ok(things.every(({r,h})=>h===.93||p.X<r.x||p.x>r.X||p.Y<r.y||p.y>r.Y));
  });
  it('changes actual slat spacing, tilt and fabric travel without modifying shared finishes',()=>{
    const p=testPalette(),original=p.stairRail.color.clone();
    function geometry(settings:Partial<typeof design>){
      const d={...design,pergolaWidth:540,pergolaDepth:260,pergolaHeight:285,...settings};
      const model=buildPergola(p,d,byId.G.clear),parts=meshes(model.group);
      const frame=parts.find(o=>o.material.name.startsWith('Pergola frame'))!;
      const roof=parts.find(o=>o.material.name.startsWith('Pergola roof'))!;
      const all=new Box3().setFromObject(model.group),shade=new Box3().setFromObject(roof),height=d.pergolaHeight/100;
      near(all.max.x-all.min.x,5.4,.00001);near(-all.max.z,16.16,.00001);near(-all.min.z,18.76,.00001);
      near(all.min.y,0);assert.ok(shade.min.y>=height-.26&&shade.max.y<=height+.00001);
      near(all.max.y,Math.max(byId.G.clear+.14,height));
      const before=roof.material.color.clone();
      model.colors({...d,pergolaFrameColor:'#aa4422'});
      assert.equal(frame.material.color.getHexString(),'aa4422');assert.ok(before.equals(roof.material.color));
      assert.ok(p.stairRail.color.equals(original));
      const vertices=roof.geometry.attributes.position.count;
      model.dispose();return {shade,vertices};
    }
    const slats=geometry({pergolaGap:2,pergolaHeight:250}),regular=geometry({}),sparse=geometry({pergolaGap:25,pergolaHeight:320});
    near(slats.shade.max.y,2.50);near(sparse.shade.max.y,3.20);
    assert.ok(slats.vertices>regular.vertices&&regular.vertices>sparse.vertices);
    const closed=geometry({pergolaType:'louvers',pergolaAngle:0}),open=geometry({pergolaType:'louvers',pergolaAngle:85});
    const tilted=geometry({pergolaType:'louvers'});
    assert.ok(open.shade.max.y>closed.shade.max.y+.05&&tilted.shade.max.y>closed.shade.max.y&&tilted.shade.max.y<open.shade.max.y);
    const folded=geometry({pergolaType:'fabric',pergolaExtension:0}),out=geometry({pergolaType:'fabric',pergolaExtension:100});
    assert.ok(folded.shade.min.z-out.shade.min.z>2);
    near(geometry({pergolaType:'fabric',pergolaExtension:50}).shade.min.z,(folded.shade.min.z+out.shade.min.z)/2,.00001);
  });
});

describe('Northern living room seating',()=>{
  it('round-trips only non-default choices, without mixing up lounge and dining chairs',()=>{
    const q=new URLSearchParams('plan=north&chairs=sling&northChairs=diagonal');
    const d={northSofa:'glass',chairLayout:'sofa',coffeeGap:55} as const;
    writeLiving(q,d);assert.deepEqual(readLiving(q),d);
    const dining=readNorthDining(q,'north');
    assert.deepEqual(dining.northTable,[2.27,10.59]);assert.ok(dining.northDiagonal);
    writeNorthDining(q,{...dining,...d},'north');assert.equal(q.has('northTable'),false);
    writeLiving(q,defaultLiving);assert.equal(q.toString(),'plan=north&chairs=sling&northChairs=diagonal');
    assert.deepEqual(readNorthDining(q,'north').northTable,[2.31,14.94]);
    assert.deepEqual(readLiving(new URLSearchParams('northSofa=other&chairLayout=split&coffeeGap=55')),defaultLiving);
    for(const gap of ['34','61','42.5','bad'])
      assert.deepEqual(readLiving(new URLSearchParams(`northSofa=garden&chairLayout=other&coffeeGap=${gap}`)),{...defaultLiving,northSofa:'garden'});
  });
  it('moves the existing meshes and both chair finishes, then restores the original drawing',()=>{
    const g=byId.G,model=buildLevel(g,testPalette()),live=model.living!;
    const sofa=live.group.getObjectByName('North living room: sofa')!;
    const pair=live.armchairs.group.children;
    assert.equal(pair.length,2);
    for(const northSofa of ['glass','garden','plan'] as const){
      const d={...defaultLiving,northSofa,chairLayout:'split' as const},room=livingRoom(g,d);
      model.arrange({...defaultNorthDining(),...d});
      for(const style of ['sling','upholstered'] as const){
        model.armchairs!.select(style);
        for(const [j,part] of [sofa,...pair].entries()){
          const i=[room.sofa,...room.chairs][j];
          near(part.position.x,i.x);near(part.position.z,-i.y);near(part.rotation.y,i.a*Math.PI/180);
          if(j)assert.deepEqual(part.children.filter(c=>c.visible).map(c=>c.name),[style]);
        }
      }
      const items=withLiving(g,d);
      g.items.forEach((i,j)=>{if(!northSeat(g,i)||northSofa==='plan')assert.equal(items[j],i);});
      assert.equal(withLiving(byId.F,d),byId.F.items);
      assert.equal(withLiving({...g,cinema:true},d),g.items);
      assert.equal(withLiving({...g,central:true},d),g.items);
      assert.deepEqual(livingPieces(g,items).chairs,room.chairs);
    }
  });
  for(const {id,label} of options)it(`${label}: faces the chosen target and keeps the north exit clear`,async()=>{
    const page=register({namespace:`seating-${id}`});
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}&northSofa=glass&chairLayout=split`}},configurable:true});
    try{
      const {initialDesign}:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const {byId:{G:g}}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const space:typeof import('../src/diningSpace')=await page.import('../src/diningSpace.ts',import.meta.url);
      const original=structuredClone(g.items),east=id==='placement'||id==='living';
      assert.equal(initialDesign.chairLayout,'split');assert.equal(initialDesign.northSofa,'glass');
      assert.deepEqual(initialDesign.northTable,east?defaultNorthDining(id).northTable:[2.27,10.59]);
      for(const name of [livingOverview,livingAbove])assert.ok(g.stops.some(s=>s.name===name));
      for(const northSofa of ['glass','garden'] as const)for(const chairLayout of ['tv','sofa','split'] as const){
        const d={...initialDesign,northSofa,chairLayout};
        const {sofa,chairs,glass,tv}=livingRoom(g,d);
        assert.equal(glass.id,east?'G03':'G01');near(sofa.x,glass.at+glass.w/2);
        assert.ok(sofa.w<=glass.w);assert.equal(sofa.a,northSofa==='glass'?0:180);
        if(northSofa==='glass')near(15.94-footprint(sofa).Y,.10);
        chairs.forEach((c,j)=>{
          const target=chairLayout==='tv'||(chairLayout==='split'&&j===0)?tv:sofa;
          const [x,y]=placedPoint(c,0,-Math.hypot(target.x-c.x,target.y-c.y));near(x,target.x);near(y,target.y);
        });
        for(let coffeeGap=35;coffeeGap<=60;coffeeGap++){
          const design={...d,coffeeGap},table=livingRoom(g,design).table;
          near(100*(Math.abs(sofa.y-table.y)-(sofa.d+table.d)/2),coffeeGap);
          const obstacles=space.diningObstacles(g,design);
          for(const item of [sofa,...chairs,table]){
            const a=footprint(item),hits=obstacles.filter(({r:b})=>a.x<b.X&&b.x<a.X&&a.y<b.Y&&b.y<a.Y);
            assert.equal(hits.length,1,`${item.k} overlaps ${hits.map(o=>o.name)}`);
          }
        }
        for(const glazing of ['plan','panorama'] as const)for(const northSeats of [4,6] as const)for(const northDiagonal of [false,true]){
          const stools=northSeats===6?tucked.map(()=>maxPull):tucked;
          const design={...d,glazing,northSeats,northDiagonal,stools},limits=nav.walkLimits(design);
          assert.ok(space.fits(g,design,space.diningObstacles(g,design)));
          const clear=(p:Pt)=>nav.standing(g,...p,limits);
          for(const i of [sofa,...chairs])assert.ok(!clear([i.x,i.y]));
          if(chairLayout==='tv')assert.ok(clear([sofa.x,northSofa==='glass'?12.61:15.37]));
          for(const s of g.stops){
            const {pos,look}=livingStop(g,s,design);
            assert.ok(clear(pos)||(space.underTable(design,pos)&&space.stepAside(pos,look,clear)),s.name);
          }
          const path=nav.move(at('G',id==='east'?6:6.65,13.25),0,3.55,undefined,limits);
          near(path.y,16.80);
        }
      }
      assert.deepEqual(g.items,original);
    }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
  });
});
describe('Northern entry wardrobe choices',()=>{
  const layouts=['all','bench-plus','bench'] as const;
  const positions=['door','after'] as const,ends=['plain','oak'] as const;
  const g=byId.G;
  it('saves depth, storage, seating and end choices without changing other URL settings',()=>{
    assert.deepEqual(entryDepths,[30,35,40,45,50,55,60]);
    const params=new URLSearchParams('plan=living&stairs=steel&glazing=panorama');
    for(const entryDepth of entryDepths)for(const entryStorage of layouts)for(const entryBench of positions)for(const entryEnd of ends){
      const design={entryDepth,entryStorage,entryBench,entryEnd};
      writeEntry(params,design);assert.deepEqual(readEntry(params),design);
    }
    writeEntry(params,defaultEntry);
    assert.equal(params.toString(),'plan=living&stairs=steel&glazing=panorama');
    for(const depth of ['','25','33','65','35cm','0.4','NaN'])
      assert.deepEqual(readEntry(new URLSearchParams(`entryDepth=${depth}&entryStorage=other&entryBench=x&entryEnd=none`)),defaultEntry);
    assert.deepEqual(readEntry(new URLSearchParams('entryStorage=bench-plus&entryDepth=40')),{...defaultEntry,entryStorage:'bench-plus',entryDepth:40});
  });
  it('anchors every depth to the same wall, frees actual floor and keeps the oak seat lit and reachable',()=>{
    const spot=g.stops.find(s=>s.name==='Welcome bench')!;
    const yaw=Math.atan2(spot.pos[0]-spot.look[0],spot.look[1]-spot.pos[1]);
    const base=readDesign(new URLSearchParams());
    for(const entryDepth of entryDepths)for(const entryStorage of layouts){
      const design={...defaultEntry,entryDepth,entryStorage},full=entryStorage==='all';
      const limits=walkLimits({...base,...design}),front=access.wallFace+entryDepth/100;
      const units=withEntry(g,design,g.items.filter(i=>northEntry(g,i)));
      assert.equal(units.length,full?2:1);
      const {item,unit,bench}=units.find(s=>s.bench)!;
      assert.ok(bench);near(bench.opening,1.24);near(bench.seatTop,.45);
      assert.equal(bench.doors,full?4:entryStorage==='bench-plus'?1:0);
      assert.ok(bench.parts.every(p=>p.r.X>p.r.x&&p.r.Y>p.r.y));
      near(footprint(item).X,11.75);near(item.w,full?3.18:entryStorage==='bench-plus'?1.884:1.284);
      for(const s of units){const r=footprint(s.item);near(r.y,10.57);near(r.Y,front);}
      const seat=placedRect(unit,bench.seat);
      near(seat.X,11.728);near(seat.X-seat.x,1.24);near(seat.Y-seat.y,entryDepth/100-.024);
      const lamp=fixtures(g,false,design).washes.find(s=>s.source==='niche'&&s.at[0]>10&&s.at[1]>10)!;
      near(lamp.at[0],(seat.x+seat.X)/2);near(lamp.at[1],10.57+entryDepth*.0078);
      const b=limits.benches.find(s=>s.north)!;
      near(b.eye,1.21);near(b.stand[1],front+.32);
      assert.ok(inside(seat,...b.seat)&&standing(g,...b.stand,limits));
      assert.equal(reachableBench(at('G',...spot.pos),yaw,3.2+(60-entryDepth)/100,limits),b);
      assert.deepEqual(limits.benches.filter(s=>!s.north),benchSpots.filter(s=>!s.north));
      assert.equal(standing(g,7.40,10.81,limits),!full);
      assert.equal(standing(g,9.25,10.81,limits),!full);
      assert.equal(standing(g,10.22,10.81,limits),entryStorage==='bench');
      assert.ok(!standing(g,10.91,front+.10,limits)&&standing(g,10.91,front+.22,limits));
      const walk=(p:Pose,dx:number,dy:number)=>move(p,dx,dy,undefined,limits);
      follow(at('G',11.42,11.75),[[8.105,11.75],[8.105,10.04]],walk);
      if(!full)follow(at('G',9.2,11.75),[[9.2,10.87],[8.78,10.87]],walk);
    }
    near(access.lip-access.wallFace,.60);near(access.welcome.d,.60);
  });
  it('moves the entire bench one bay without moving the room, narrowing the seat or blocking the aisle',async()=>{
    const {furnitureTags}=await import('../src/measure');
    const spot=g.stops.find(s=>s.name==='Welcome bench')!;
    const yaw=Math.atan2(spot.pos[0]-spot.look[0],spot.look[1]-spot.pos[1]);
    const base=readDesign(new URLSearchParams()),original=g.items.filter(i=>northEntry(g,i));
    for(const entryDepth of entryDepths)for(const entryStorage of layouts)for(const entryBench of positions)for(const entryEnd of ends){
      const design={entryDepth,entryStorage,entryBench,entryEnd},oak=entryEnd==='oak',full=entryStorage==='all';
      const shift=entryBench==='after'?.60:0,front=10.57+entryDepth/100,only=entryStorage==='bench';
      const parts=withEntry(g,design,original),main=parts.find(s=>s.bench)!,b=main.bench!;
      const seat=placedRect(main.unit,b.seat),run=footprint(main.item);
      near(seat.x,10.488-shift);near(seat.X,11.728-shift);near(b.seatTop,.45);
      near(run.X,11.75-(only?shift:0));near(main.item.w,full?3.18:only?1.284:1.884);
      assert.equal(b.towers.reduce((n,t)=>n+t.doors,0),full?4:only?0:1);
      for(const {r} of b.towers)assert.ok(r.X<=b.seat.x-.021||r.x>=b.seat.X+.021);
      near(b.towers.reduce((n,t)=>n+t.r.X-t.r.x,1.284),main.item.w);
      const lights=fixtures(g,false,design).washes.filter(q=>q.source==='niche');
      assert.ok(lights.some(q=>Math.abs(q.at[0]-(seat.x+seat.X)/2)<.0001&&Math.abs(q.at[1]-10.57-entryDepth*.0078)<.0001));
      const limits=walkLimits({...base,...design}),where=limits.benches.find(s=>s.north)!;
      near(where.seat[0],10.9096-shift);near(where.stand[0],where.seat[0]);near(where.stand[1],front+.32);
      assert.ok(inside(seat,...where.seat)&&standing(g,...where.stand,limits));
      assert.equal(reachableBench(at('G',...spot.pos),yaw,3.2+(60-entryDepth)/100,limits),where);
      assert.deepEqual(limits.benches.filter(b=>!b.north),benchSpots.filter(b=>!b.north));
      assert.equal(standing(g,11.44,10.81,limits),only&&entryBench==='after');
      assert.equal(standing(g,7.4,10.81,limits),!full);
      const shelf=parts.find(s=>s.cubbies);
      assert.equal(!!shelf,oak);
      if(shelf){
        const r=footprint(shelf.item);near(r.X,full?7.64:run.x);near(r.y,10.57);near(r.Y,front);
        near(shelf.item.w,.48);assert.ok(full?r.x>=access.east-.00001:r.x>8.57);
        assert.equal(furnitureTags([shelf.item])[0].text,`Shelf · 48 × ${entryDepth} cm`);
        assert.ok(!standing(g,shelf.item.x,10.81,limits)&&standing(g,shelf.item.x,front+.24,limits));
        assert.ok(lights.some(q=>Math.abs(q.at[0]-shelf.item.x)<.0001&&Math.abs(q.at[1]-front+.065)<.0001));
      }
      follow(at('G',11.42,11.75),[[8.105,11.75],[8.105,10.04]],(p,dx,dy)=>move(p,dx,dy,undefined,limits));
    }
  });
  it('builds real open oak shelves, moved drawers and a new first door; restores the white end',()=>{
    const p=testPalette(),m=buildLevel(g,p);
    const face=(x:number,h:number)=>new Raycaster(new Vector3(x,h+g.ffl,-11.75),new Vector3(0,0,1),0,1.17)
      .intersectObjects([m.furniture],true)[0];
    for(const entryDepth of [30,60] as const)for(const entryStorage of layouts)for(const entryBench of positions){
      const design={...defaultEntry,entryDepth,entryStorage,entryBench,entryEnd:'oak' as const};
      m.selectEntry(design);m.group.updateMatrixWorld(true);
      const unit=withEntry(g,design).find(q=>q.cubbies)!,front=10.57+entryDepth/100;
      const x=unit.item.x-.17,shelf=face(x,1.48),inside=face(x,2.02);
      assert.equal(shelf.object.material,p.brushedOak);near(-shelf.point.z,front-.012,.00001);
      assert.equal(inside.object.material,p.litOak);near(-inside.point.z,front-Math.min(.36,entryDepth/100)+.018,.00001);
      const shift=entryBench==='after'?.60:0,drawer=face(11.43-shift,.29);
      assert.equal(drawer.object.material,p.inset);near(-drawer.point.z,front-.0145,.00001);
      assert.equal(face(11.43-shift,1.56).object.material,p.brushedOak);
      if(shift){
        const first=face(11.43,1.56);
        if(entryStorage==='bench')assert.ok(!first);
        else {assert.equal(first.object.material,p.inset);near(first.point.z,drawer.point.z,.00001);}
      }
    }
    m.selectEntry(defaultEntry);m.group.updateMatrixWorld(true);
    assert.equal(face(7.40,1.56).object.material,p.inset);
    assert.equal(face(11.43,1.56).object.material,p.brushedOak);
  });
  it('replaces the actual storage, frame and moving leaves, without leaving the old surfaces behind',()=>{
    const p=testPalette(),m=buildLevel(g,p),count=m.doors.length;
    const ray=(x:number,h:number,y:number,range:number)=>new Raycaster(new Vector3(x,h,-y),new Vector3(0,0,1),0,range);
    for(const entryDepth of entryDepths)for(const entryStorage of layouts){
      const old=m.furniture.getObjectByName('Northern entry storage')!;
      m.selectEntry({...defaultEntry,entryDepth,entryStorage});m.group.updateMatrixWorld(true);
      assert.equal(old.parent,null);assert.equal(m.doors.length,count);
      const full=entryStorage==='all',front=access.wallFace+entryDepth/100;
      const room=m.doors.find(d=>Math.abs(d.center-8.105)<.001&&d.axis==='x')!;
      assert.equal(room.kind,full?'concealed':'interior');near(room.line,full?front:welcomeWall.line);
      assert.equal(room.pivots.length,full?2:1);
      const face=(x:number,h=1.47)=>ray(x,h,11.4,11.4-10.62).intersectObjects([m.full,m.furniture],true)[0];
      const drawer=face(10.86,.32);near(-drawer.point.z,front-.0145,.00001);
      for(const [x,exists] of [[7.53,full],[9.30,full],[10.16,entryStorage!=='bench']] as const){
        const hit=face(x);assert.equal(!!hit,exists);
        if(hit)near(hit.point.z,drawer.point.z,.00001);
      }
      for(const h of [1.47,2.82]){
        const panel=face(7.96,h);assert.equal(!!panel,full);
        if(panel)near(panel.point.z,drawer.point.z,.00001);
      }
      const through=ray(room.center,1.47,11.6,1.9);
      const blocked=()=>room.pivots.some(({mesh})=>{mesh.updateMatrixWorld(true);return through.intersectObject(mesh,true).length>0;});
      assert.ok(blocked());positionDoors([room],true,room.center,room.line);assert.ok(!blocked());
      positionDoors([room],true,3,4);assert.ok(blocked());
      const storage=m.furniture.getObjectByName('Northern entry storage')! as Group;
      for(const mesh of meshes(storage))if([p.whiteLinen,p.throwFlax,p.leaf,p.leafLight,p.chalk].some(mat=>mesh.material===mat)){
        const box=new Box3().setFromObject(mesh);
        assert.ok(-box.max.z>=access.wallFace+.043&&-box.min.z<=front,'Decoration intersects bench lining or overhangs');
      }
    }
  });
});
describe('Entry, media, seating and stairwell',()=>{
  it('aligns the concealed room leaves with the cabinet face and opens both entrances on approach',()=>{
    const l=byId.G,m=new MeshStandardMaterial();
    const white=new MeshPhysicalMaterial();
    const doors=buildDoors(l,{lacquer:white,inset:white,glass:white,frosted:white,reeded:white,black:m,charredOak:m,brass:m,bronze:m,gunmetal:m});
    const room=doors.find(d=>d.kind==='concealed')!;
    const left=footprint(access.endCabinet),right=footprint(access.welcome);
    near(left.X,room.center-room.width/2);near(right.x,room.center+room.width/2);
    near(left.Y,room.line);near(right.Y,room.line);
    const closed=benchLayout(access.welcome.w,access.depth,l.clear);
    assert.ok(closed.parts.some(s=>s.finish==='brushedOak'&&s.low===closed.seatTop&&s.high===closed.soffit));
    assert.equal(room.pivots.length,2);
    assert.equal(doors.filter(d=>d.kind==='entrance').length,2);
    for(const d of doors){
      const center=new Vector3(d.axis==='x'?d.center:d.line,1.55,-(d.axis==='x'?d.line:d.center));
      const through=new Vector3(d.axis==='x'?0:1,0,d.axis==='x'?-1:0);
      const ray=new Raycaster(center.clone().addScaledVector(through,-1.5),through,0,3);
      const blocked=()=>d.pivots.some(({mesh})=>{mesh.updateMatrixWorld(true);return ray.intersectObject(mesh,true).length>0;});
      assert.ok(blocked(),'Closed doorway must have a solid face');
      positionDoors([d],true,center.x,-center.z);assert.ok(!blocked(),'Open doorway must clear the passage');
      positionDoors([d],true,3,4);assert.ok(blocked(),'Door should close when leaving');
    }
  });
  it('keeps a clear opening and the same TV plane for all three fireplace surrounds',()=>{
    const m=new MeshStandardMaterial(),travertine=new MeshPhysicalMaterial(),fieldstone=m.clone(),exposedConcrete=m.clone();
    const finishes={charredOak:m,walnut:m,brushedOak:m,travertine,glow:m,fieldstone,stoneDepth:()=>.016,exposedConcrete};
    const w=1.98,d=.28,fire=mediaSize(w).fire;
    const wall=buildTvWall(item('media',0,0,w,d,0,1),byId.G.clear,finishes);
    wall.group.updateMatrixWorld(true);
    for(const choice of ['original','stone','concrete','original'] as const){
      wall.select(choice);
      const active=wall.group.children.filter(o=>o.visible);
      assert.equal(active.length,1);
      const ray=(x:number,h:number)=>new Raycaster(new Vector3(x,h,1),new Vector3(0,0,-1),0,1.08).intersectObject(active[0],true)[0];
      for(const x of [-fire/2+.01,0,fire/2-.01])assert.equal(ray(x,.43),undefined,`${choice} covers fire`);
      const material=choice==='original'?travertine:choice==='stone'?fieldstone:exposedConcrete;
      for(const [x,z] of [[0,.21],[0,.72],[0,2.1],[-fire/2-.025,.43],[fire/2+.025,.43]]){
        const hit=ray(x,z);assert.ok(hit.object instanceof Mesh);
        assert.equal(hit.object.material,material);
        near(hit.point.z,d/2-.056-(choice==='stone'?.016:0));
      }
      const bounds=new Box3().setFromObject(active[0]);near(bounds.max.x,w/2);near(bounds.min.x,-w/2);
    }
  });
  it('finishes only the stair side of a shared wall, in full and cutaway views',()=>{
    const p={plaster:new MeshStandardMaterial(),exposedConcrete:new MeshStandardMaterial()};
    for(const l of levels)for(const cap of [.99,l.clear]){
      const b=new Batch();
      for(const w of l.walls.filter(w=>w.stairFace))for(const part of wallParts(w,l.clear)){
        if(part.type==='wall'&&part.bottom<cap)stairPartition(b,w,part.bounds,part.bottom,Math.min(cap,part.top),p);
      }
      const shell=b.finish(l.id);shell.updateMatrixWorld(true);
      const at=(x:number,y:number,sign:number)=>{
        const hit=new Raycaster(new Vector3(x,.8,-y),new Vector3(0,0,sign),0,.6).intersectObject(shell,true)[0];
        assert.ok(hit.object instanceof Mesh);return hit.object.material;
      };
      const divider=l.id==='A'?6.69:9.32;
      assert.equal(at(5,divider+.35,1),p.exposedConcrete);
      assert.equal(at(5,divider-.35,-1),p.plaster);
      if(l.id==='A'||l.id==='F')assert.equal(at(3,divider+.35,1),p.plaster);
      near(new Box3().setFromObject(shell).max.y,cap);
    }
  });
  it('fits every screen and firebox within the uninterrupted wall, not across glass',()=>{
    for(const l of levels)for(const i of l.items)if(i.k==='media'){
      const {stone,tv,fire}=mediaSize(i.w);
      assert.ok(tv<stone&&fire<stone&&stone<i.w);
      const [x,y]=placedPoint(i,0,i.d/2+.04);
      const walls=l.walls.flatMap(w=>wallParts(w,l.clear)).filter(s=>s.type==='wall'&&s.bottom===0&&s.top>2);
      const r=footprint(i);
      assert.ok(walls.some(({bounds:b})=>inside(b,x,y)&&(i.a===180?r.x>=b.x&&r.X<=b.X:r.y>=b.y&&r.Y<=b.Y)),`Media wall on ${l.id}`);
    }
  });
  it('fits recessed oak lift-ups, an open planted end bay and a white ceiling grille on both sink walls',()=>{
    const sage=new MeshPhysicalMaterial(),white=new MeshStandardMaterial(),leaf=new MeshStandardMaterial();
    const m=new MeshStandardMaterial(),brushedOak=new MeshStandardMaterial(),ceil=byId.G.clear;
    const finishes={sage,white,edge:m,brass:m,brushedOak,walnut:m,glow:m,porcelain:m,leaf,leafDark:leaf,leafLight:leaf};
    for(const [w,n] of [[5.62,7],[5.13,6]]){
      const {workLeft,r,hob}=wallFit({k:'kitchen',fit:'appliance-wall',w,d:.60,a:90,x:0,y:0,style:0},true),b=new Batch();
      sinkUppers(b,workLeft,r,.60,ceil,finishes);
      const bank=b.finish('Sink wall');bank.updateMatrixWorld(true);
      const bounds=new Box3().setFromObject(bank);
      near(bounds.max.y,ceil);near(bounds.min.x,workLeft);near(bounds.max.x,r);
      const front=(x:number,h:number)=>{
        const hit=new Raycaster(new Vector3(x,h,.60),new Vector3(0,0,-1)).intersectObjects(bank.children)[0];
        assert.ok(hit?.object instanceof Mesh&&hit.uv);
        return {material:hit.object.material,z:hit.point.z,uv:hit.uv};
      };
      const pitch=(r-workLeft)/n,first=front(workLeft+pitch/2,1.8);
      for(let j=0;j<n;j++){
        const x=workLeft+(j+.5)*pitch,upper=front(x,2.42);
        assert.equal(upper.material,sage);assert.equal(front(x,ceil-.22).material,sage);
        if(j===n-1)continue;
        const flap=front(x,1.8);
        assert.equal(flap.material,brushedOak);near(upper.z-flap.z,.08);
        near(flap.uv.x,first.uv.x);near(flap.uv.y-first.uv.y,j*pitch);
      }
      const back=front(r-pitch+.06,1.93);
      assert.equal(back.material,brushedOak);assert.ok(first.z-back.z>.25,'The end bay must be open');
      const plant=new Box3().setFromObject(bank.children.find(o=>o instanceof Mesh&&o.material===leaf)!);
      assert.ok(plant.max.z>first.z&&plant.min.y<1.45&&plant.min.y>1.21,'Vines should trail over the shelf but clear the worktop');
      assert.ok(hob&&plant.min.x>hob.x+hob.w/2,'Keep foliage to the window side of the hob');
      const x=r-.37,ventBottom=ceil-.149,slat=front(x,ventBottom+.015);
      assert.equal(front(x,ventBottom-.006).material,white);
      assert.equal(slat.material,white);assert.equal(front(x,ventBottom+.024).material,m);
      assert.ok(slat.z<front(x,2.42).z,'The central-air grille must not project past the cabinet doors');
      for(const o of bank.children)if(o instanceof Mesh)o.geometry.dispose();
    }
  });
  it('keeps the opal light on the floor, clear of the window, with its wash under the globe',()=>{
    const g=byId.G,lamp=g.items.find(i=>i.k==='lamp'&&i.style===1)!;
    const b=new Batch(),m=new MeshStandardMaterial(),opal=new MeshStandardMaterial(),travertine=new MeshPhysicalMaterial();
    b.at(lamp.x,lamp.y,0,lamp.a,()=>opalFloorLamp(b,lamp.w,lamp.d,{black:m,bronze:m,opal,travertine}));
    const model=b.finish('Lamp'),bounds=new Box3().setFromObject(model),r=footprint(lamp);
    near(bounds.min.y,0);near(bounds.max.y,1.50,.002);
    assert.ok(bounds.min.x>=r.x&&bounds.max.x<=r.X&&-bounds.max.z>=r.y&&-bounds.min.z<=r.Y);
    assert.ok(-bounds.min.z<15.94-.05&&!clearAt(lamp.x,lamp.y,g.ffl));
    const globe=new Box3().setFromObject(model.children.find(o=>o instanceof Mesh&&o.material===opal)!);
    const washes=fixtures(g).washes.filter(q=>q.source==='globe');
    assert.equal(washes.length,1);assert.deepEqual(washes[0].at,[lamp.x,lamp.y]);
    near(globe.min.y,washes[0].height,.005);
    assert.ok(!fixtures(byId.B).washes.some(q=>q.source==='globe'));
  });
  it('seats six per island, tucked under the overhang and outside the cabinet body',()=>{
    for(const i of byId.G.items)if(i.k==='island'){
      checkSeats(i);
      for(const s of islandSeats(i))assert.ok(!clearAt(...placedPoint(i,s.x,s.y),byId.G.ffl));
    }
  });
  it('keeps independent glazing, stone and individual stool choices in the plan URL',()=>{
    const url=new URLSearchParams('plan=living&chairs=sling&clawpilotTheme=dark');
    const base=readDesign(url);
    assert.equal(base.southDining,'west');assert.equal(base.southSetback,45);
    const design={...base,southDining:'island',southSetback:37,glazing:'panorama',islandFront:'glass',worktop:'marble',islandEnd:'fluted',stools:[0,2,4,5,12,34]} as const;
    writeDesign(url,design);assert.deepEqual(readDesign(url),design);
    writeDesign(url,{...design,southSetback:0});
    assert.equal(url.get('southSetback'),'0');assert.deepEqual(readDesign(url),{...design,southSetback:0});
    for(const value of ['','  ','-3','3.5','NaN',String(maxSetback+1)]){
      url.set('southSetback',value);assert.equal(readDesign(url).southSetback,45);
    }
    url.set('stools','-1,100,2,2,3,4');assert.deepEqual(readDesign(url).stools,tucked);
    writeDesign(url,base);assert.equal(url.toString(),'plan=living&chairs=sling&clawpilotTheme=dark');
  });
  it('wraps one marble end to the floor and retains a real open display and wine cooler across changes',()=>{
    const p=testPalette();
    const l=byId.G,i=l.items.find(isGardenIsland)!,k=buildGardenKitchen(l,p)!;
    const {cookEnd,face,start,displayEnd,wineX}=islandLayout(i);
    const kitchen=k.group,defaults=readDesign(new URLSearchParams());
    for(const islandEnd of ['waterfall','oak','fluted'] as const)for(const islandFront of ['oak','glass'] as const){
      k.select({...defaults,islandEnd,islandFront,worktop:'marble'});
      kitchen.updateMatrixWorld(true);
      const active:Mesh[]=[];kitchen.traverseVisible(o=>{if(o instanceof Mesh)active.push(o);});
      const marble=active.filter(m=>m.material===p.marble);
      const lowest=Math.min(...marble.map(m=>new Box3().setFromObject(m).min.y));
      near(lowest,islandEnd==='waterfall'?0:.887,.00001);
      assert.ok(!active.some(m=>m.material===p.paleQuartz));
      assert.ok(active.some(m=>m.material===p.gold));
      const first=(x:number,z:number)=>{
        const [X,Y]=placedPoint(i,x,-1),r=new Raycaster(new Vector3(X,z,-Y),new Vector3(-1,0,0),0,2);
        return r.intersectObjects(active,false)[0];
      };
      assert.equal(first(wineX,.45).object.material,p.smokedGlass);
      const door=first((start+displayEnd)/2,.45);
      assert.equal(door.object.material===p.smokedGlass,islandFront==='glass');
      if(islandFront==='glass'){
        near(door.distance,1+face-.024,.0001);
        const hits=new Raycaster(new Vector3(i.x-face-.01,.45,-(i.y+(start+displayEnd)/2)),new Vector3(-1,0,0)).intersectObjects(active,false);
        assert.equal(hits[0].object.material,p.litOak);
      }
      if(islandEnd==='waterfall')assert.equal(first(cookEnd-.010,.12).object.material,p.marble);
    }
    const facade=buildGardenFront(l,p)!;
    facade.select('panorama');assert.ok(facade.full.panorama.visible&&!facade.cut.plan.visible);
    const panel=facade.full.panorama.getObjectByName('Sliding garden panel')!;
    facade.position(true,5.98,16.05);near(panel.position.x,-2.73);
    facade.position(true,5.98,13.1);near(panel.position.x,0);
    facade.select('plan');assert.ok(!facade.full.panorama.visible&&facade.cut.plan.visible);
  });
  it('takes floor glazing to each ceiling without changing raised sills, doors or the source register',()=>{
    const original=JSON.stringify(levels.map(l=>l.walls));
    for(const l of levels){
      for(const w of visibleWalls(l,'plan'))for(const g of w.gaps){
        if(!g.id)continue;
        if(!g.leaf&&!sillOf(g)){
          near(g.h,l.clear);
          const mid=g.at+.25*g.w;
          assert.ok(wallParts(w,l.clear).some(p=>p.type==='glass'&&p.top===l.clear&&
            inside(p.bounds,...(w.axis==='x'?[mid,w.line]:[w.line,mid]) as Pt)));
        }else assert.deepEqual(g,l.walls.flatMap(s=>s.gaps).find(s=>s.id===g.id));
      }
    }
    assert.equal(JSON.stringify(levels.map(l=>l.walls)),original);
  });
  it('widens adjacent garden openings to the selected gap in both the full and cut models',()=>{
    const p=testPalette();
    const l=byId.G,model=buildGardenFront(l,p)!;
    near(gardenGapCm(l)!,54);
    for(const [mode,cm] of [['gap10',10],['gap30',30],['plan',54]] as const){
      model.select(mode);
      const [a,b,c]=gardenFront(l,mode)[0].gaps;
      near(a.at,.94);near(c.at+c.w,11.02);
      near(b.at-a.at-a.w,cm/100);near(c.at-b.at-b.w,cm/100);
      for(const groups of [model.full,model.cut]){
        assert.deepEqual(Object.keys(groups).filter(k=>groups[k as keyof typeof groups].visible),[mode]);
        const height=groups===model.full?l.clear-.075:.80;
        const ray=(x:number)=>new Raycaster(new Vector3(x,height,-15.5),new Vector3(0,0,-1),0,1)
          .intersectObject(groups[mode],true)[0]?.object.material;
        for(const center of [4.21,7.75]){
          const left=center-cm/200,right=center+cm/200;
          assert.equal(ray(left+.01),p.plaster);
          assert.equal(ray(right-.01),p.plaster);
          assert.equal(ray(right+.05),p.windowGlass);
          // The right side of the middle opening is the walk-through half.
          assert.equal(ray(left-.05),center===4.21?p.windowGlass:undefined);
        }
      }
    }
    near(l.walls.find(w=>w.line===16.05)!.gaps[0].h,2.8);
  });
  it('fits all six open steel flights and independent railings over the original walk surfaces',()=>{
    const p=testPalette();
    for(const s of stairs){
      const f=buildFlight(s,p);
      if(s.exterior){
        assert.equal(f.select,undefined);assert.ok(meshes(f.group).every(m=>[p.coal,p.concrete,p.pavers].includes(m.material)));
        continue;
      }
      for(const style of ['steel','original'] as const)for(const rail of ['mesh','bars','glass','slats','iron'] as const){
        f.select!(style,rail);
        const active=meshes(f.group),has=(m:Mesh['material'])=>active.some(o=>o.material===m);
        assert.equal(has(p.black),style==='steel');assert.equal(has(p.plaster),style==='original');
        assert.equal(has(p.glass),rail==='glass');assert.ok(has(p.stairRail));
        assert.equal(has(p.brushedOak),rail==='slats');
        if(style!=='steel'||rail!=='glass')continue;
        for(const t of s.steps){
          const r=t.r,x=t.triangle?t.triangle.reduce((n,v)=>n+v[0]/3,0):(r.x+r.X)/2;
          const y=t.triangle?t.triangle.reduce((n,v)=>n+v[1]/3,0):(r.y+r.Y)/2;
          const hit=new Raycaster(new Vector3(x,t.h+.03,-y),new Vector3(0,-1,0),0,.08).intersectObjects(active,false)[0];
          near(hit.point.y,t.h,.00001);assert.equal(hit.object.material,p.stairOak);
          if(!t.v[0]&&!t.v[1])continue;
          const [dx,dy]=t.v,from=new Vector3(x-dx*((r.X-r.x)/2+.045),t.h-.12,-y+dy*((r.Y-r.y)/2+.045));
          assert.equal(new Raycaster(from,new Vector3(dx,0,-dy),0,.09).intersectObjects(active,false).length,0);
        }
      }
    }
    for(const level of [byId.F,byId.A]){
      const rails=landingRails(level,p)!;
      for(const style of ['glass','iron','slats','bars','mesh'] as const){
        rails.select(style);
        const live=Object.values(rails.groups).filter(g=>g.visible);
        assert.equal(live.length,1);assert.equal(live[0],rails.groups[style]);
        assert.equal(meshes(live[0]).some(m=>m.material===p.glass),style==='glass');
      }
    }
  });
  it('leaves the glass edge exposed on pitched flights and at the turn',()=>{
    const p=testPalette(),guard=buildGuards([{line:[[0,0,0],[1,0,.6],[1,0,.95],[1,1,1.55]],side:0}],p);
    guard.select('glass');
    const active=meshes(guard.groups.glass);
    const hit=(x:number,z:number)=>new Raycaster(new Vector3(x,z,-.05),new Vector3(0,0,1),0,.1)
      .intersectObjects(active,false)[0]?.object.material;
    const top=railTop+.3;
    assert.equal(hit(.5,top),p.glassEdge);
    assert.equal(hit(.5,top-.018),p.glass);
    assert.equal(hit(.5,top+.01),undefined);
    assert.equal(hit(1,railTop+.8),p.glassEdge);
  });
  it('keeps iron loops open and upright with rounded ends and alternating rods on flights and landings',()=>{
    const metal=new MeshStandardMaterial();
    for(const rise of [0,.69]){
      const b=new Batch(),sill=rise?railBottom:.054;
      metalGuard(b,{line:[[0,0,0],[1.15,0,rise]],side:0},metal,'iron');
      const guard=b.finish('Iron test panel');
      const hit=(dx:number,z:number)=>new Raycaster(new Vector3(.575+dx,z+rise/2,-.05),new Vector3(0,0,1),0,.1)
        .intersectObject(guard,true).length>0;
      for(const z of [sill+.18,railTop-.18]){
        assert.ok(hit(-.05,z)&&hit(.05,z)&&!hit(0,z),'Two vertical legs around an open centre');
        assert.ok(hit(.115,z)&&!hit(.08,z),'Separate straight rod between loops');
      }
      for(const z of [sill+.07,railTop-.07])assert.ok(hit(-.035,z)&&hit(.035,z)&&!hit(.05,z));
      assert.ok(hit(0,sill+.025)&&hit(0,railTop-.025),'Short stems connect the loop to both rails');
    }
  });
  it('clads the treads and risers in oak over a stepped plaster underside, except outdoors',()=>{
    const oak=new MeshStandardMaterial(),plaster=new MeshStandardMaterial(),metal=new MeshStandardMaterial(),other=new MeshStandardMaterial();
    for(const s of stairs){
      const group=stairsMesh(s,{stairOak:oak,oakFloor:other,stairRail:metal,plaster,coal:other,pavers:other,concrete:other});
      group.updateMatrixWorld(true);
      if(s.exterior){
        assert.deepEqual(flightLine(s),[]);
        assert.ok(group.children.every(o=>o instanceof Mesh&&o.material===other));
        continue;
      }
      const rise=s.steps[0].h-byId[s.lower].ffl;
      const surface=(from:Vector3,dir:Vector3)=>{
        const hit=new Raycaster(from,dir,0,.09).intersectObjects(group.children)[0];
        assert.ok(hit?.object instanceof Mesh);
        return hit.object.material;
      };
      for(const t of s.steps){
        const r=t.r,x=t.triangle?t.triangle.reduce((a,v)=>a+v[0]/3,0):(r.x+r.X)/2;
        const y=t.triangle?t.triangle.reduce((a,v)=>a+v[1]/3,0):(r.y+r.Y)/2;
        assert.equal(surface(new Vector3(x,t.h+.04,-y),new Vector3(0,-1,0)),s===basementFlight&&t===s.steps.at(-1)?other:oak);
        assert.equal(surface(new Vector3(x,t.h-rise-.19,-y),new Vector3(0,1,0)),plaster);
        if(!t.triangle&&!t.v[0]&&!t.v[1])continue;
        let [dx,dy]=t.v,u=x-dx*(r.X-r.x)/2,v=y-dy*(r.Y-r.y)/2;
        if(t.triangle){
          const [[a,b],[c,d]]=t.triangle,len=Math.hypot(c-a,d-b);
          u=(a+c)/2;v=(b+d)/2;dx=(b-d)/len;dy=(c-a)/len;
        }
        assert.equal(surface(new Vector3(u-dx*.05,t.h-rise/2,-v+dy*.05),new Vector3(dx,0,-dy)),oak);
      }
      assert.ok(group.children.some(o=>o instanceof Mesh&&o.material===metal));
    }
  });
  it('leaves the first step clear and has two crossing wires with open diamonds inside the frame',()=>{
    const m=new MeshStandardMaterial(),metal=new MeshStandardMaterial();
    const g=stairsMesh(gardenUp,{stairOak:m,oakFloor:m,stairRail:metal,plaster:m,coal:m,pavers:m,concrete:m});
    const net=g.children.find(o=>o instanceof Mesh&&o.material===metal)!;
    const [[x,y,h],[X,,H]]=flightLine(gardenUp);
    const start=new Box3().setFromObject(net).min.x;
    assert.ok(start>gardenUp.steps[0].r.X&&start<gardenUp.steps[1].r.X);
    const hits=(u:number,z:number)=>new Raycaster(new Vector3(x+u,h+z,-y-.05),new Vector3(0,0,1),0,.10).intersectObject(net).length>0;
    const u=5*.086,z=railBottom+6*.106,grade=(H-h)/(X-x);
    assert.ok(hits(u,z)&&hits(u+.086/4,z+.106/4)&&hits(u+.086/4,z-.106/4));
    assert.ok(!hits(u,z+.106/2)&&!hits(u+.086/4,z));
    for(const sill of [railBottom,railTop])assert.ok(hits(u,sill+grade*u));
    assert.ok(!hits(u,railTop+grade*u+.03)&&!hits(u,railBottom+grade*u-.03));
  });
  it('joins the inclined frames to the guards across the main landing and attic opening',()=>{
    const upper=flightLine(stairs[5]),lower=flightLine(gardenUp);
    const [start,end]=landingLine(landingGuards.F[0]),[,atticEnd]=landingLine(landingGuards.A[0]);
    for(const [post,guard,level] of [[lower.at(-1)!,end,byId.F],[upper[0],start,byId.F],[upper.at(-1)!,atticEnd,byId.A]] as const){
      near(post[0],guard[0]);near(post[1],guard[1]);near(post[2],level.ffl);
    }
  });
  it('has clear sightlines from G and the actual ascending treads to the vaulted roof',()=>{
    const m=new MeshStandardMaterial(),p=testPalette(),roof=byId.A.ffl+byId.A.clear;
    const meshes=stairs.slice(3).map(s=>stairsMesh(s,{stairOak:m,oakFloor:m,stairRail:m,coal:m,plaster:m,pavers:m,concrete:m}));
    for(const l of levels.slice(1)){
      const b=new Batch();
      for(const ceiling of [false,true]){
        const base=ceiling?l.clear:-.195;
        b.plates(floorTiles(l,ceiling).map(t=>({r:t.r,mat:m})),base,base+(ceiling?.04:.195),m);
      }
      if(l.id==='A')tiledVault(b,l,p);
      const group=b.finish(l.id);group.position.set(l.offset[0],l.ffl,-l.offset[1]);meshes.push(group);
    }
    for(const g of meshes)g.updateMatrixWorld(true);
    const visible=(eye:Vector3,x:number,y:number)=>{
      const dir=new Vector3(x,roof,-y).sub(eye).normalize();
      const hit=new Raycaster(eye,dir).intersectObjects(meshes,true)[0];
      return hit&&hit.point.y>roof&&hit.object instanceof Mesh&&[p.whiteTimber,p.trim].includes(hit.object.material);
    };
    assert.ok(visible(new Vector3(5.66,byId.G.ffl+EYE,-11.68),5.66,10.84));
    assert.ok(ceilingHoles(byId.F).some(r=>inside(r,5.66,11.68)));
    assert.ok(!standing(byId.F,5.66,11.68)&&!standing(byId.A,5.66,11.68));
    for(const t of gardenUp.steps.filter(t=>t.v[0]===1&&t.n>=8)){
      const eye=new Vector3((t.r.x+t.r.X)/2,t.h+EYE,-(t.r.y+t.r.Y)/2);
      let rays=0;
      for(let i=0;i<9;i++)for(let j=0;j<16;j++)if(visible(eye,5.26+.1*i,10.56+.11*j))rays++;
      assert.ok(rays>20,`Roof obscured from step ${t.n}`);
    }
  });
});
describe('Tiled attic',()=>{
  const a=byId.A;
  it('opens the lounge to the white ridge, with curved clay courses above and sky over the three terraces',()=>{
    const p=testPalette(),model=buildLevel(a,p),ceiling=model.ceiling;
    const {ridge,ridgeBase,soffit,rafters}=vault(a);
    assert.deepEqual(floorTiles(a,true),[]);
    const parts=meshes(ceiling);
    const hit=(x:number,y:number,up=true)=>new Raycaster(new Vector3(x,up?1.62:7,-y),new Vector3(0,up?1:-1,0)).intersectObjects(parts)[0];
    assert.ok(ridgeBase>4.7);
    near(hit(ridge,1.1).point.y,ridgeBase);
    assert.equal(hit(ridge,1.1).object.material,p.whiteTimber);
    near(hit(7.4,1.84).point.y,soffit(7.4));
    for(const x of [1.72,7.4,9.57]){
      for(const y of rafters){
        const beam=hit(x,y);
        assert.equal(beam.object.material,p.whiteTimber);
        assert.ok(soffit(x)-beam.point.y>.15);
      }
      const tiles=Array.from({length:25},(_,j)=>hit(x,1.1+j*.012,false));
      assert.ok(tiles.every(t=>t.point.y>soffit(x)+.11&&[p.firedClay,p.sunClay,p.deepClay,p.terracotta].includes(t.object.material)));
      const heights=tiles.map(t=>t.point.y);
      assert.ok(Math.max(...heights)-Math.min(...heights)>.04,'Flat tile courses');
    }
    for(const [x,y] of [[5.47,-1.27],[11.7,3.5],[9.3,12.82]])assert.equal(hit(x,y),undefined);
    model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  });
  it('closes the gables and private rooms, and attaches all attic fixtures to the timber',()=>{
    const p=testPalette(),b=new Batch();
    tiledVault(b,a,p);
    const shell=b.finish('Roof'),parts=meshes(shell);
    assert.ok(new Box3().setFromObject(shell).min.x>=-.0001);
    const wall=(x:number,y:number,z:number,dx:number,dy:number)=>
      new Raycaster(new Vector3(x,z,-y),new Vector3(dx,0,-dy)).intersectObjects(parts)[0];
    near(wall(5.47,1,4.4,0,-1).distance,.80);
    near(wall(5,2,3.7,-1,0).distance,.60);
    near(wall(9,3.9,3.1,0,1).distance,.31);
    const plan=fixtures(a);
    for(const {at:[x,y],mount} of [...plan.spots,...plan.slots]){
      assert.ok(mount&&mount>a.clear);
      const hit=new Raycaster(new Vector3(x,2.4,-y),new Vector3(0,1,0)).intersectObjects(parts)[0];
      assert.ok(hit&&hit.point.y>=mount-.0001&&hit.point.y<=mount+.17,`Unattached fixture at ${x},${y}`);
    }
    for(const part of parts)part.geometry.dispose();
  });
});
describe('Southern house',()=>{
  const g=byId.G;
  const apart=(a:Rect,b:Rect)=>a.X<=b.x||a.x>=b.X||a.Y<=b.y||a.y>=b.Y;
  it('keeps the bench against the WC return, with a real cushion, shoe drawers, planter and no tall cabinet',()=>{
    const p=testPalette(),batch=new Batch(),{unit,seatX,potX}=shoeBench;
    assert.deepEqual(g.items.filter(i=>i.k==='shoeBench'),[unit]);
    const r=footprint(unit);
    near(r.X-r.x,1.30);near(r.Y-r.y,.30);near(r.Y,5.65);near(r.y-5.11,.24);
    assert.ok(!standing(g,unit.x,5.40)&&clearAt(unit.x,5.40,g.ffl+.50));
    follow(at('G',9.99,5.38),[[8.48,5.38],[8.48,5.12],[6.64,5.12],[5.70,5.12],[5.70,6.07]]);
    furnish(batch,unit,p,g.clear);
    const parts=meshes(batch.finish('South entry'));
    const cast=(x:number,y:number)=>new Raycaster(new Vector3(unit.x+x,2.5,-unit.y-y),new Vector3(0,-1,0)).intersectObjects(parts,false);
    const cushion=cast(seatX+.02,0)[0];
    assert.equal(cushion.object.material,p.whiteLinen);near(cushion.point.y,.45,.002);
    assert.ok(cast(potX+.112,-.019).some(hit=>hit.object.material===p.chalk));
    assert.ok(parts.some(m=>m.material===p.leaf));
    const oak=parts.find(m=>m.material===p.brushedOak)!;
    const fronts=new Box3().setFromObject(oak);
    near(-fronts.max.z,r.y,.001);assert.ok(fronts.max.y<.38);
    for(const mesh of parts)mesh.geometry.dispose();
  });
  it('separates the lounge and prep apron from the sliding exits, pedestrian gate, pool ladder and olive',()=>{
    const pool=site.southPool,counter=footprint(outdoorKitchen);
    near(counter.x-apron.x,1.20);near(apron.Y-apron.y,2.04);near(counter.X-counter.x,.62);
    assert.ok(apron.y-(pool.Y+.15)>=.90&&standing(g,apron.x,apron.Y));
    assert.ok(apron.x>5.27+.58&&counter.X<gardenGate.x);
    for(const i of patioItems){
      const r=footprint(i);
      assert.ok(g.items.includes(i)&&!standing(g,i.x,i.y));
      for(const other of patioItems)if(i!==other)assert.ok(apart(r,footprint(other)));
      if(i===outdoorKitchen)continue;
      assert.ok(r.y-(pool.Y+.15)>=1.00&&r.X<5.27-.58);
      assert.ok(r.x>.95+.53&&r.x>pool.x+.77);
    }
    for(let x=apron.x+.02;x<=counter.x-.17;x+=.09)for(let y=apron.y+.02;y<apron.Y;y+=.10){
      assert.ok(standing(g,x,y),`Obstructed work aisle ${x},${y}`);
      assert.ok(floors.get('G')!.some(t=>t.finish==='pavers'&&inside(t.r,x,y)));
    }
    const ladder:Pt=[pool.x+.52,pool.Y+.30];
    follow(at('G',5.27,1.60),[[5.27,-2.68],[ladder[0],-2.68],ladder]);
    follow(at('G',8.47,4.42),[[8.47,-2.7],[6.56,-2.7],[6.56,-.29],[5.27,-.29],[5.27,1.26]]);
    follow(at('G',...benchSpots.find(s=>s.outside)!.stand),[[2.105,-2.66],[6.20,-2.66],[6.20,-.22]]);
  });
  it('builds the garden furniture independently of indoor culling, with a recessed sink and a two-zone hob',()=>{
    const p=testPalette(),model=buildLevel(g,p),{sinkX,sinkW,hob}=outdoorFit;
    const patio=model.group.getObjectByName('Poolside seating and outdoor kitchen');
    assert.ok(patio&&patio.parent===model.group);
    model.furniture.visible=false;
    model.group.updateMatrixWorld(true);
    const top=(x:number,y:number)=>new Raycaster(new Vector3(x,g.ffl+2,-y),new Vector3(0,-1,0)).intersectObject(patio)[0].point.y-g.ffl;
    near(sinkX-sinkW/2-(hob.x+hob.w/2),.95);
    assert.equal(hobZones(hob).length,2);
    near(top(...placedPoint(outdoorKitchen,sinkX+.095,0)),.732);
    near(top(...placedPoint(outdoorKitchen,hob.x,hob.y)),.919);
    near(top(outdoorKitchen.x,outdoorKitchen.y),.91);
    near(top(patioTable.x,patioTable.y),.356);
    near(top(patioSofa.x,patioSofa.y-.09),.45,.003);
    model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  });
  it('walks past the former olive from parking along the east path to the north entrance',()=>{
    assert.ok(gardenTrees(defaultGarden).every(t=>t.y<0||t.y>17.93||Math.abs(t.x-13.8)>.6));
    for(const x of [13.56,13.63,14.03]){
      const start=at('G',x,-.22);
      near(move(start,0,18.15).y,17.93);
    }
    follow(at('G',13.63,-.22),[[13.63,2.08],[14.03,7.20],[14.03,11.79],[11.44,11.79]]);
  });
  it('screens the entire street at eye level, with a sliding pedestrian gate and a clear path to G08',()=>{
    const p=testPalette(),leaves=new MeshStandardMaterial({side:DoubleSide});
    const court=courtyard(p,{hedge:leaves,crown:leaves});
    const enclosure=meshes(court.group).filter(m=>m.parent!==court.plants);
    const streetVisible=(x:number)=>!new Raycaster(new Vector3(x,g.ffl+EYE,3.40),new Vector3(0,0,1),0,2.41)
      .intersectObjects(enclosure,false).length;
    for(let x=.04;x<site.plotWidth;x+=.07)assert.ok(!streetVisible(x),`Open street sightline at ${x}`);
    for(const r of [...southWalls,...southBeds,driveGate]){
      assert.ok(!standing(g,(r.x+r.X)/2,(r.y+r.Y)/2));
      assert.ok(apart(r,site.southPool));
    }
    assert.ok(poolBed.Y<=site.southPool.y-.15&&poolBed.x<=site.southPool.x&&poolBed.X>=site.southPool.X);
    const gateX=(gardenGate.x+gardenGate.X)/2;
    court.position(true,gateX,-5.36);court.group.updateMatrixWorld(true);
    assert.ok(streetVisible(gateX)&&!streetVisible(12));
    court.position(true,7.96,-4.29);court.group.updateMatrixWorld(true);
    assert.ok(!streetVisible(gateX));
    follow(at('G',gateX,-5.68),[[gateX,1.7],[10.1,1.7],[10.1,5.38],[8.48,5.38]]);
    const pool=site.southPool;
    for(let x=pool.x;x<=pool.X;x+=.25)for(const z of [2.15,3.60,4.60]){
      const ray=new Raycaster(new Vector3(x,z,4.48),new Vector3(0,0,1),0,1.32);
      assert.ok(ray.intersectObject(court.plants).length,`Missing tall foliage behind pool at ${x},${z}`);
    }
    for(const mesh of meshes(court.plants)){
      const v=mesh.geometry.attributes.position;
      for(let i=0;i<v.count;i++)if(inside(pool,v.getX(i),-v.getZ(i)))assert.ok(v.getY(i)>2,'Planting crosses the water');
    }
    court.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    leaves.dispose();
  });
  it('tucks four seats under the stone, keeping the pedestal and curved backs clear',()=>{
    const p=testPalette(),model=buildLevel(g,p);
    assert.equal(diningChairs.length,4);
    for(const c of diningChairs){
      const radius=Math.hypot(c.x,c.y);
      near(tableDiameter/2-radius,.04);
      assert.ok(radius-c.d/2>.212&&radius-c.d/2>c.w/2);
    }
    const dining=model.dining!,upholstery=meshes(dining.group).find(m=>m.material===p.sand)!;
    const v=upholstery.geometry.attributes.position;
    for(let j=0;j<v.count;j++){
      const r=Math.hypot(v.getX(j),v.getZ(j));
      assert.ok(r>.212);
      if(v.getY(j)>.706)assert.ok(r>tableDiameter/2,'Chair back cuts into the tabletop');
    }
    const group=model.seating!.group,north=model.armchairs!.group;
    near(group.position.x,.45);
    model.seating!.select(0,'upholstered');
    const start=new Box3().setFromObject(group),fixed=new Box3().setFromObject(north);
    const table=dining.group.position.clone();
    model.seating!.select(maxSetback,'sling');
    near(new Box3().setFromObject(group).min.x-start.min.x,maxSetback/100);
    assert.ok(meshes(group).some(m=>m.material===p.sling));
    assert.ok(new Box3().setFromObject(north).equals(fixed)&&dining.group.position.equals(table));
    model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  });
  it('moves only the seating group, preserving the rear aisle and both dining layouts at every position',()=>{
    assert.deepEqual(southSeating.map(i=>i.k),['rug','sofa','entryArmchair','entryArmchair','coffee']);
    const sofa=southSeating.find(i=>i.k==='sofa')!;
    near(6.03-footprint(withSetback(sofa,maxSetback)).X,1.01);
    const design={stools:tucked,glazing:'plan'} as const;
    const start=walkLimits({...design,southSetback:0}),end=walkLimits(design);
    for(const [x,y] of [[4.86,2.63],[3.70,1.03],[3.70,4.23]]){
      assert.ok(standing(g,x,y,start)&&!standing(g,x,y,end));
    }
    assert.ok(!standing(g,2.3,2.63,start)&&standing(g,2.3,2.63,end));
    for(const southDining of ['west','island'] as const)for(let cm=0;cm<=maxSetback;cm++){
      const limits=walkLimits({...design,southDining,southSetback:cm});
      for(const stop of g.stops.filter(s=>s.pos[1]<6.92))
        assert.ok(standing(g,...stop.pos,limits),`${stop.name} blocked at ${cm} cm`);
      for(const i of g.items){
        const moved=withSetback(i,cm);
        if(!southSeating.includes(i)){assert.equal(moved,i);continue;}
        near(moved.x-i.x,cm/100);near(moved.y,i.y);
        if(i.k!=='rug')for(const r of diningBounds(southDining))assert.ok(apart(r,footprint(moved)));
      }
      near(move(at('G',5.40,4.49),0,-6,undefined,limits).y,-1.51);
    }
    near(sofa.x,4.10);
  });
  it('frames the sink with two 60 cm towers per side and keeps the fridge in the WC recess clear of both flights',()=>{
    const run=g.items.find(i=>i.k==='kitchen'&&i.fit==='sink-niche');
    const fridge=g.items.find(i=>i.k==='fridge'&&i.fit==='recess');
    const island=g.items.find(i=>i.k==='island'&&i.fit==='pine');
    assert.ok(run?.k==='kitchen'&&fridge&&island);
    const {l,r,workLeft,workRight,sinkX,hob}=wallFit(run,false);
    near(tallBay,.60);near(workLeft-l,2*tallBay);near(r-workRight,2*tallBay);
    near(workRight-workLeft,1.72);near(sinkX,(workLeft+workRight)/2);assert.equal(hob,null);
    const cold=footprint(fridge),bar=footprint(island);
    near(cold.X,6.81);assert.ok(cold.y>=5.65&&cold.Y<=6.50);near(fridge.a,-90);
    assert.ok(cold.x-bar.X>1&&footprint(run).y-bar.Y>1);
    assert.ok(bar.x-.22>=.85&&5.53-bar.X>=.85);
    for(const i of [run,fridge,island])for(const flight of [stairs[1],stairs[4]])
      assert.ok(flight.steps.every(t=>apart(footprint(i),t.r)),`${i.k} crosses the stair`);
  });
  it('opens the former south pier to fixed glass and moves only the sliding panels on approach',()=>{
    const walls=permanentWalls(g),facade=walls.find(w=>w.gaps[0]?.id==='G04')!;
    const parts=wallParts(facade,g.clear);
    near(facade.gaps[0].h,g.clear);near(facade.gaps[0].w,5.81);
    assert.ok(parts.some(s=>s.type==='glass'&&inside(s.bounds,3,.11)));
    const original=g.walls.find(w=>w.gaps[0]?.id==='G04')!;
    assert.deepEqual(original.gaps.map(s=>s.id),['G04','G05']);
    assert.ok(wallParts(original,g.clear).some(s=>s.type==='wall'&&inside(s.bounds,3,.11)));
    const m=new MeshStandardMaterial(),panels=buildSouthPanels(walls,{windowGlass:m,gunmetal:m} as Palette);
    assert.equal(panels.length,2);
    for(const panel of panels){
      const main=panel.slider.name.endsWith('G04'),x=main?5.27:8.47,y=main?.11:3.11;
      panel.position(true,x,y);assert.ok(panel.slider.position.x< -1.40);
      panel.position(true,x,y+2);near(panel.slider.position.x,0);
      panel.slider.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    }
    m.dispose();
  });
  for(const southDining of ['west','island'] as const)it(`${southDining}: leaves the entrance, kitchen, stairs and both exits connected`,()=>{
    const limits=walkLimits({stools:tucked,glazing:'plan',southDining});
    const walk=(p:Pose,dx:number,dy:number)=>move(p,dx,dy,undefined,limits);
    const sofa=g.items.find(i=>i.k==='sofa'&&i.y<6)!;
    near(sofa.y,southHearth.y);near(sofa.a,-90);near(southHearth.a,90);near(tableDiameter,.96);
    const occupied=diningBounds(southDining);
    assert.equal(occupied.length,5);
    for(const r of occupied){
      assert.ok(!standing(g,(r.x+r.X)/2,(r.y+r.Y)/2,limits));
      assert.ok(r.x>.54&&r.y>.22);
      for(const i of g.items.filter(i=>i.k!=='rug'))assert.ok(apart(r,footprint(i)),`Dining overlaps ${i.k}`);
      assert.ok(r.Y<sofa.y-.55||r.y>sofa.y+.55,'Dining occupies the centre of the TV sightline');
    }
    assert.ok(standing(g,...diningLocations[southDining==='west'?'island':'west'],limits));
    const hall=follow(at('G',9.99,5.38),[[8.28,5.38],[8.28,4.49]],walk);
    follow(hall,[[7.91,4.49],[7.91,6.38]],walk);
    follow(hall,[[8.49,4.49],[8.49,1.00]],walk);
    const entry=follow(hall,[[5.40,4.49]],walk);
    follow(entry,[[5.40,2.58],[5.40,-1.58]],walk);
    follow(entry,[[5.10,4.85],[2.37,4.85]],walk);
    const fridge=follow(entry,[[5.65,4.94],[5.65,6.12]],walk);
    const sink=follow(fridge,[[5.05,6.12],[5.05,7.15],[3.32,7.15]],walk);
    const up=follow(sink,[[.72,7.15],[.72,8.77],...route(stairs[4])],walk);
    assert.equal(up.id,'F');assert.equal(follow(up,route(stairs[4],true),walk).id,'G');
    const down=follow(fridge,[[5.985,6.12],...route(stairs[1],true)],walk);
    assert.equal(down.id,'B');assert.equal(follow(down,route(stairs[1]),walk).id,'G');
    for(const [x,y] of [[3,.11],[6.14,1.30],[7.05,3.11]])assert.ok(!clearAt(x,y,g.ffl,limits));
    assert.ok(floors.get('G')!.some(t=>t.finish==='grass'&&inside(t.r,3,-2)));
    for(const f of [rearPool.water,site.southPool])assert.ok(!standing(g,(f.X+f.x)/2,(f.Y+f.y)/2,limits));
    assert.ok(walk(at('G',5.27,-1.50),0,-3).y>=site.southPool.Y);
  });
});
describe('Glass balconies',()=>{
  for(const l of [byId.F,byId.A])it(`${l.name}: closes every open deck edge with clear panels, not concrete`,()=>{
    const guards=l.walls.filter(w=>w.guard==='glass');
    assert.equal(guards.length,l.id==='F'?1:7);
    const p=testPalette(),model=buildLevel(l,p);
    model.group.updateMatrixWorld(true);
    for(const w of guards){
      const parts=wallParts(w,l.clear);
      assert.equal(parts.length,1);assert.equal(parts[0].type,'glass');
      const along=w.lo+.317*(w.hi-w.lo),horizontal=w.axis==='x';
      const x=l.offset[0]+(horizontal?along:w.line),y=l.offset[1]+(horizontal?w.line:along);
      assert.ok(!clearAt(x,y,l.ffl));
      const dir=horizontal?new Vector3(0,0,1):new Vector3(1,0,0);
      for(const shell of [model.full,model.cut]){
        const origin=new Vector3(x,l.ffl+.63,-y).addScaledVector(dir,-.20);
        const hit=new Raycaster(origin,dir,0,.4).intersectObject(shell)[0];
        assert.ok(hit?.object instanceof Mesh&&hit.object.material===p.glass);
      }
    }
    model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  });
});
describe('Walking the model',()=>{
  it('pins the descending treads to finished wall faces and closes the old living-room opening',()=>{
    const [rear,front,outside,up,firstFront,u,atticFront]=stairs;
    for(const s of [rear,up]){
      for(const t of s.steps){if(t.v[0]===1)near(t.r.y,9.42);if(t.v[1]===1)near(t.r.X,7.16);}
    }
    for(const t of front.steps){if(t.v[0]===1)near(t.r.Y,9.22);if(t.v[1]===-1)near(t.r.X,6.44);}
    for(const t of firstFront.steps)if(t.v[1]===-1)near(t.r.X,6.33);
    for(const t of outside.steps)near(t.r.x,11.90);
    for(const t of u.steps){if(t.v[1]===-1)near(t.r.x,4.27);if(t.v[1]===1)near(t.r.X,7.07);}
    for(const t of atticFront.steps){if(t.v[1]===1)near(t.r.x,2.67);if(t.v[1]===-1)near(t.r.X,6.35);}
    assert.ok(standing(byId.G,5.69,11.38),'Former detached opening must now be solid kitchen floor');
    assert.ok(!floorHoles(byId.G).some(r=>inside(r,5.69,11.38)));
    assert.ok(floorHoles(byId.G).some(r=>inside(r,7.11,10.90)),'No descent in the wall-side bay');
    const down=route(rear,true),p=follow(at('G',...down[0]),down.slice(1));assert.equal(p.id,'B');near(p.h,-2.95);
  });
  it('projects exactly 60 cm from the room wall, flush with the 60 cm welcome closet',()=>{
    const wall=byId.G.walls.find(w=>w.axis==='x'&&w.line===10.445)!;
    const face=wall.line+wall.t/2,lip=Math.max(...basementFlight.steps.map(t=>t.r.Y));
    near(lip-face,.60);near(lip,11.17);
    for(const i of [access.welcome,access.endCabinet]){
      assert.ok(byId.G.items.includes(i));const r=footprint(i);
      near(r.y,face);near(r.Y-r.y,.60);near(r.Y,lip);
      assert.ok(r.x>=access.east-.000001,'Storage must be beside the flight, not across the landing');
    }
    assert.equal(windowTreads.length,5);assert.equal(windowTreads.filter(t=>t.triangle).length,2);
    for(let i=1;i<5;i++)assert.ok(windowTreads[i].h>windowTreads[i-1].h);
    const [a,b]=windowTreads;
    assert.ok(onTread(a,6.40,9.57)&&!onTread(b,6.40,9.57));
    assert.ok(onTread(b,7.00,10.15)&&!onTread(a,7.00,10.15));
    near(windowTreads.at(-1)!.h,byId.G.ffl);
    near(gardenUp.path.at(-1)![1],12.45);assert.ok(gardenUp.steps.filter(t=>t.v[1]===1).length>5);
    for(const cuts of [floorHoles(byId.G),ceilingHoles(byId.B)])for(const y of [11.171,11.42,11.60,12.40])assert.ok(!cuts.some(r=>inside(r,6.71,y)),`Residual old opening at ${y}`);
  });
  it('walks directly from the front doorway to the open landing and down every return tread',()=>{
    const [x,y]=access.entryView.pos;
    let p=follow(at('G',x,y),[[8.30,11.79],[access.cx,11.79]]);
    for(const t of [...windowTreads].reverse()){
      const xy:Pt=t.triangle?[t.triangle.reduce((s,v)=>s+v[0],0)/3,t.triangle.reduce((s,v)=>s+v[1],0)/3]:[(t.r.x+t.r.X)/2,(t.r.y+t.r.Y)/2];
      p=follow(p,[xy]);near(p.h,t.h);
    }
    p=follow(p,[[6.10,9.87],[2.36,9.87]]);near(p.h,-2.95);
  });
  it('keeps both basement mesh runs on the open right side when descending, with one inside corner post',()=>{
    const s=basementFlight,edge=s.steps[0].r.Y,west=access.west;
    const line=flightLine(s),[start,low,high,top]=line;
    assert.equal(line.length,4);
    near(start[1],low[1]);near(top[0],high[0]);
    near(high[0],low[0]);near(high[1],low[1]);near(high[2]-low[2],2*(s.steps[0].h-byId.B.ffl));
    near(top[2],byId.G.ffl);
    assert.ok(top[1]>s.steps.at(-1)!.r.y&&top[1]<access.lip);
    assert.ok(!clearAt(top[0],top[1],byId.G.ffl));
    assert.ok(clearAt(access.cx,top[1],byId.G.ffl));
    const m=new MeshStandardMaterial(),metal=new MeshStandardMaterial();
    for(const limit of [Infinity,byId.B.ffl+.99]){
      const group=stairsMesh(s,{stairOak:m,oakFloor:m,stairRail:metal,plaster:m,coal:m,pavers:m,concrete:m},limit);
      const net=group.children.find(o=>o instanceof Mesh&&o.material===metal);
      assert.ok(net instanceof Mesh);
      const p=net.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=-p.getZ(i);
        assert.ok(Number.isFinite(p.getY(i))&&x<=west+.055&&y>=edge-.055);
        assert.ok(Math.abs(y-edge)<.055||Math.abs(x-west)<.055,`Off the open edge at ${x},${y}`);
      }
      if(limit===Infinity){
        const from=new Vector3(high[0]+.10,railTop+(low[2]+high[2])/2,-high[1]);
        assert.ok(new Raycaster(from,new Vector3(-1,0,0),0,.12).intersectObject(net).length);
      }
    }
  });
  it('screens the descending flight from the doorway but leaves it visible from its open landing',()=>{
    const m=new MeshStandardMaterial(),threshold=new MeshStandardMaterial();
    const palette={stairOak:m,oakFloor:threshold,stairRail:m,coal:m,plaster:m,concrete:m,pavers:m};
    const upper=stairsMesh(gardenUp,palette),lower=stairsMesh(basementFlight,palette);
    const cabinetry=new Batch(),finish=new MeshPhysicalMaterial();
    for(const i of [access.welcome,access.endCabinet])cabinetry.at(i.x,i.y,byId.G.ffl,i.a,()=>{
      if(i.k==='entryCloset')welcomeBench(cabinetry,i.w,i.d,byId.G.clear,{lacquer:finish,inset:finish,brushedOak:m,black:m,whiteLinen:finish,throwFlax:m,glow:m,leaf:m,leafLight:m,chalk:m,bark:m},i.style===1);
      else closedCloset(cabinetry,i.w,i.d,byId.G.clear,{edge:m,lacquer:finish,bronze:m});
    });
    const cases=cabinetry.finish('Welcome closet modules');
    const obstacles=[upper,cases,...lower.children.filter(o=>o instanceof Mesh&&o.material===threshold)];
    for(const o of obstacles)o.updateMatrixWorld(true);
    const l=byId.G,bounds=(r:Rect,lo:number,hi:number)=>new Box3(new Vector3(r.x,lo,-r.Y),new Vector3(r.X,hi,-r.y));
    const fixed=[...floors.get('G')!.map(t=>bounds(t.r,l.ffl-.195,l.ffl)),
      ...l.walls.flatMap(w=>wallParts(w,l.clear)).filter(p=>p.type==='wall').map(p=>bounds(p.bounds,l.ffl+p.bottom,l.ffl+p.top))];
    const targets:Vector3[]=[];
    for(const mesh of lower.children)if(mesh instanceof Mesh&&mesh.material!==threshold){
      const verts=mesh.geometry.attributes.position;
      for(let j=0;j<verts.count;j+=3)targets.push(new Vector3().fromBufferAttribute(verts,j).add(new Vector3().fromBufferAttribute(verts,j+1)).add(new Vector3().fromBufferAttribute(verts,j+2)).divideScalar(3));
    }
    const ray=new Raycaster(),hit=new Vector3();
    const visible=(eye:Vector3,to:Vector3,closet=true)=>{
      const length=eye.distanceTo(to);ray.set(eye,to.clone().sub(eye).normalize());ray.near=.0001;ray.far=length-.001;
      return !fixed.some(box=>ray.ray.intersectBox(box,hit)&&eye.distanceTo(hit)<ray.far)&&!ray.intersectObjects(closet?obstacles:obstacles.filter(o=>o!==cases),true).length;
    };
    for(const x of [11.69,11.86])for(const y of [11.50,11.79,12.04])for(const h of [1.48,1.63,1.78]){
      const leak=targets.find(t=>visible(new Vector3(x,h,-y),t));
      assert.ok(!leak,`Descent visible from doorway (${x},${y}) at ${h} m: ${leak?.toArray()}`);
    }
    const doorEye=new Vector3(access.entryView.pos[0],1.63,-access.entryView.pos[1]);
    assert.ok(targets.some(t=>visible(doorEye,t,false)),'The welcome closet must actually break the sightline');
    const landingEye=new Vector3(access.view.pos[0],1.63,-access.view.pos[1]);
    assert.ok(targets.some(t=>visible(landingEye,t)),'The same unchanged scene must expose the descent at the landing');
  });
  it('keeps closed full-height storage at the basement and north niches and clear entrance paths',()=>{
    const units=levels.flatMap(l=>l.items.filter(i=>i.k==='entryCloset').map(i=>({l,i})));
    assert.deepEqual(units.map(u=>u.l.id),['B','G']);
    assert.ok(units.find(u=>u.l.id==='G')!.i.y>10);
    for(const {l,i} of units){
      const b=benchLayout(i.w,i.d,l.clear,i.style===1);
      near(b.h,wardrobeHeight(l.clear));near(b.seatTop,.45);assert.ok(b.opening>=.63);
      assert.ok(b.seat.Y-b.seat.y>=.435&&b.soffit-b.seatTop>1.55);
      assert.ok(b.parts.filter(v=>v.low<1.6&&v.high>1.6).every(v=>!inside(v.r,(b.seat.x+b.seat.X)/2,0)),'Bench recess is blocked');
      assert.ok(!clearAt(i.x,i.y,l.ffl+1.00));
      const r=footprint(i);assert.ok(inside(r,i.x,i.y));assert.ok(i.w>=1.30&&i.d>=.46);
    }
    follow(at('G',9.99,5.49),[[8.56,5.49],[7.88,5.54],[7.88,6.18]]);
    follow(at('G',11.41,11.75),[[8.30,11.75],[8.14,11.39],[8.14,10.06]]);
    follow(at('B',12.46,11.13),[[10.83,11.13]]);
  });
  it('provides actual seated camera positions and clear standing floor at three benches and the garden sofa',()=>{
    assert.deepEqual(benchSpots.filter(b=>!b.outside).map(b=>b.id),['B','G','G']);
    assert.equal(benchSpots.filter(b=>b.outside).length,1);
    for(const b of benchSpots){
      near(b.eye,1.21);assert.ok(standing(byId[b.id],...b.stand));
      const p=at(b.id,...b.stand);assert.equal(reachableBench(p,b.yaw+Math.PI,1.1),b);assert.equal(reachableBench(p,b.yaw,1.1),undefined);
    }
    const v=byId.G.stops.find(s=>s.name==='Welcome bench')!;
    const yaw=Math.atan2(v.pos[0]-v.look[0],v.look[1]-v.pos[1]);
    assert.ok(reachableBench(at('G',...v.pos),yaw,3.2));
    for(const stop of [southEntry,poolLounge]){
      const angle=Math.atan2(stop.pos[0]-stop.look[0],stop.look[1]-stop.pos[1]);
      const seat=reachableBench(at('G',...stop.pos),angle,1.65);
      assert.ok(seat&&!seat.north);assert.equal(seat.outside,stop===poolLounge);
      if(!seat.outside){near(seat.seat[0],6.64);near(seat.stand[1],5.03);}
    }
  });
  it('fits a continuous garden appliance wall, a free work aisle and low cabinetry under the basement window',()=>{
    const runs=byId.G.items.filter(i=>i.k==='kitchen'),fridge=byId.G.items.find(i=>i.k==='fridge'&&i.fit==='tower')!,islands=byId.G.items.filter(i=>i.k==='island');
    assert.deepEqual(runs.map(i=>i.fit),['appliance-wall','sink-niche']);assert.deepEqual(islands.map(i=>i.fit),['oak','pine']);
    const tall=footprint(runs[0]),cold=footprint(fridge),isle=footprint(islands[0]);
    assert.ok(tall.y>=cold.Y&&tall.y-cold.Y<.015);assert.ok(isle.x-tall.X>1.05);assert.equal(byId.B.items.find(i=>i.k==='kitchen')?.fit,'window-run');
    for(const i of islands){const face=i.fit==='oak'?islandLayout(i).face:frontBody(i).front;assert.ok(face-(-i.d/2)>=.265,'Insufficient seating overhang');}
    for(const i of runs){const fit=wallFit(i,isGardenRun(byId.G,i));assert.ok(fit.sinkX-fit.sinkW/2>fit.workLeft&&fit.sinkX+fit.sinkW/2<fit.workRight);}
  });
  it('cuts the worktop around an actual recessed undermount sink in each kitchen run',()=>{
    for(const l of levels)for(const i of l.items)if(i.k==='kitchen'){
      const {sinkX,sinkW,workLeft,workRight}=wallFit(i,isGardenRun(l,i)),b=new Batch(),m=new MeshStandardMaterial();
      sinkSlab(b,workLeft,workRight,i.d,sinkX,sinkW,m,{steel:m,chrome:m});
      const mesh=b.finish('Test countertop');mesh.updateMatrixWorld(true);
      const hit=(x:number)=>new Raycaster(new Vector3(x,1.3,0),new Vector3(0,-1,0)).intersectObjects(mesh.children)[0]?.point.y;
      near(hit(sinkX+.095)!, .732);near(hit(sinkX+sinkW*.5+.030)!, .910);
      for(const o of mesh.children)if(o instanceof Mesh)o.geometry.dispose();m.dispose();
    }
  });
  it('starts every viewpoint on clear, supported floor, not in an object or overhead stair',()=>{
    for(const l of levels)for(const s of l.stops){
      const x=s.pos[0]+l.offset[0],y=s.pos[1]+l.offset[1];
      assert.ok(standing(l,x,y),`${l.id}: ${s.name}`);const support=tryStep(at(l.id,x,y),x,y);assert.ok(support,s.name);near(support.h,l.ffl);
    }
  });
  for(const [i,s] of stairs.entries())it(`walks ${s.lower}–${s.upper} stair ${i+1}, in both directions, including dismounts`,()=>{
    for(const reverse of [false,true]){
      const source=reverse?s.upper:s.lower,target=reverse?s.lower:s.upper,path=route(s,reverse);
      assert.ok(standing(byId[source],...path[0]),'No approach floor');let p=at(source,...path[0]);
      p=follow(p,path.slice(1));assert.equal(p.id,target);near(p.h,byId[target].ffl);assert.ok(standing(byId[target],p.x,p.y));
    }
    for(const t of s.steps){
      if(t.h+2.10<=byId[s.upper].ffl-.24)continue;
      const x=(t.r.x+t.r.X)/2,y=(t.r.y+t.r.Y)/2;
      for(const [l,cuts] of [[byId[s.upper],floorHoles(byId[s.upper])],[byId[s.lower],ceilingHoles(byId[s.lower])]] as const){
        assert.ok(cuts.some(r=>inside(r,x-l.offset[0],y-l.offset[1])),'No opening for flight');
      }
    }
  });
  it('walks continuously from basement lounge to the attic landing without a floor jump',()=>{
    const [bg,gf,fa]=[stairs[0],stairs[3],stairs[5]].map(s=>route(s));
    let p=at('B',...bg[0]);p=follow(p,bg.slice(1));p=follow(p,[[access.cx,12.11],[4.01,12.11],[4.01,10.64],[gf[0][0],10.64],...gf]);
    p=follow(p,[fa[0],...fa.slice(1)]);assert.equal(p.id,'A');near(p.h,6.61);
  });
  it('stops at solid walls, fixed glass, furniture, terrace guards and unsupported water',()=>{
    assert.ok(!clearAt(2.53,13.26,.01));
    const glass=move(at('G',9.74,15.10),0,3);assert.ok(glass.y<16.06);
    const west=move(at('G',.75,4.12),-2,0);assert.ok(west.x>.20);
    const edge=move(at('A',3.3,15.8),0,3);assert.ok(edge.y<16.16);
    const basin=move(at('G',5.38,23.1),0,2);assert.ok(basin.y<rearPool.water.y+.001);
  });
  it('has usable garden, side and basement external-stair entrances',()=>{
    follow(at('G',6.62,15.52),[[6.62,17.82]]);
    follow(at('G',11.40,11.72),[[12.15,11.72],[13.74,11.72]]);
    follow(at('B',11.25,11.18),[[12.52,11.18]]);
  });
});
describe('North entry dining study',()=>{
  it('keeps the 16 Dec TV wall between sidelights, with central seating and a walkable east dining bay',async()=>{
    const page=register({namespace:'plan-north-tv'});
    Object.defineProperty(globalThis,'window',{value:{location:{search:'?plan=north-tv&view=wall&centralTv=off'}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const space:typeof import('../src/diningSpace')=await page.import('../src/diningSpace.ts',import.meta.url);
      const g=model.byId.G,d=selected.initialDesign;
      assert.equal(selected.activePlan.id,'placement');assert.equal(selected.startCentralView?.name,'TV & fireplace');
      assert.ok(g.central&&d.centralTv);
      const sofa=g.items.find(i=>i.k==='sofa'&&i.y>11)!;
      near(sofa.x,centralHearth.x);near(15.94-footprint(sofa).y,3.49);assert.equal(sofa.a,180);
      const [west,east]=g.items.filter(i=>i.k==='entryArmchair'&&i.y>11);
      assert.ok(west.x<sofa.x&&sofa.x<east.x);near(west.y,east.y);
      assert.deepEqual([west.a,east.a],[90,-90]);near(footprint(east).X-footprint(west).x,4.51);
      const [,door,window]=frontEntrance(g,d)!.wall.gaps;
      near(door.at,11.37);near(window.at,12.77);near(window.w,3);assert.ok(!window.pass);
      assert.ok(d.northTable[0]>east.x&&d.northTable[1]>window.at&&d.northTable[1]<window.at+window.w);
      assert.equal(d.northSeats,6);
      const [source]=g.walls.filter(w=>w.line===16.05);
      assert.deepEqual(source.gaps.map(o=>[o.at,o.w,o.h]),[[.94,3,2.8],[4.47,.50,2.8],[6.97,.50,2.8],[8.02,3,2.8]]);
      const furniture=changeOpening(emptyVariations(),'G:G02-west',{width:60});
      assert.match(openingProblem(g,{...d,furniture}),/TV wall/);
      for(const glazing of ['plan','gap30','gap10','panorama'] as const){
        const [front]=gardenFront(g,glazing);
        const pier=wallParts(front,g.clear).find(s=>s.type==='wall'&&inside(s.bounds,sofa.x,front.line))!;
        near(pier.bounds.x,4.97);near(pier.bounds.X,6.97);near(pier.bottom,0);near(pier.top,g.clear);
        assert.equal(front.gaps.filter(o=>o.pass).length,1);
        const [lower]=gardenFront(g,glazing,undefined,{...d,tvHeight:180});
        const pane=wallParts(lower,g.clear).find(s=>s.type==='glass'&&inside(s.bounds,sofa.x,front.line))!;
        near(pane.bottom,1.8);near(pane.top,g.clear);near(pane.bounds.X-pane.bounds.x,2);
        assert.deepEqual(lower.gaps.filter(o=>o.pass),front.gaps.filter(o=>o.pass));
        assert.equal(openingProblem(g,{...d,glazing,tvHeight:180,furniture:changeOpening(emptyVariations(),'G:G02-west',{width:40})}),'');
        for(const office of ['office','bridge'] as const){
          const l=model.layouts[office].G,settings={...d,office,glazing,stools:tucked.map(()=>maxPull)};
          const limits=nav.walkLimits(settings);
          assert.ok(space.fits(l,settings,space.diningObstacles(l,settings)));
          for(const s of l.stops)assert.ok(nav.standing(l,...s.pos,limits),s.name);
          follow(at('G',13.64,11.87),[[6.71,11.87],[8.48,11.87],[8.48,18]],(p,a,b)=>nav.move(p,a,b,limits));
        }
      }
    }finally{
      Reflect.deleteProperty(globalThis,'window');await page.unregister();
    }
  });
  it('replaces the glazing and frame behind the TV with full-height plaster, including in cutaway and Panorama',()=>{
    const g={...byId.G,central:true},p=testPalette(),front=buildGardenFront(g,p)!;
    const {x,X,Y}=footprint(centralHearth),center=centralHearth.x;
    for(const glazing of ['plan','gap30','gap10','panorama'] as const){
      const [off]=gardenFront(g,glazing);
      const on=visibleWalls(g,glazing,{...defaultFrontDoor,centralTv:true}).find(w=>w.line===off.line)!;
      const parts=wallParts(on,g.clear);
      const pier=parts.find(s=>s.type==='wall'&&inside(s.bounds,center,on.line))!;
      near(pier.bounds.x,x);near(pier.bounds.X,X);near(pier.bounds.y,Y);near(pier.bounds.Y-Y,.22);
      near(pier.bottom,0);near(pier.top,g.clear);
      assert.ok(on.gaps.every(g=>g.at+g.w<=x||g.at>=X));
      near(on.gaps.find(g=>g.at>=X)!.at,X);
      const left=on.gaps.filter(g=>g.at<x).at(-1)!;
      near(left.at+left.w,x);
      assert.deepEqual(on.gaps.filter(g=>g.pass).map(g=>g.slider),[off.gaps.find(g=>g.slider)!.slider]);
      near(off.gaps.reduce((n,g)=>n+g.w,0)-on.gaps.reduce((n,g)=>n+g.w,0),centralHearth.w);
      for(const centralTv of [true,false]){
        front.select(glazing,undefined,{centralTv});
        assert.equal(front.full[glazing].getObjectsByProperty('name','Sliding garden panel').length,1);
        for(const group of [front.full[glazing],front.cut[glazing]]){
          const surfaces=meshes(group);
          const hit=(u:number,h:number)=>{
            const ray=new Raycaster(new Vector3(u,h,-on.line-.5),new Vector3(0,0,1),0,1);
            ray.layers.enableAll();
            return ray.intersectObjects<Mesh>(surfaces,false)[0];
          };
          const h=group===front.cut[glazing]?.6:2.8;
          assert.equal(hit(center,h)?.object.material,centralTv?p.plaster:p.windowGlass);
          if(centralTv){
            for(const u of [x+.01,center,X-.01]){
              const surface=hit(u,h);
              assert.equal(surface?.object.material,p.plaster);
              near(surface.point.z,-pier.bounds.Y,.00001);
            }
            for(const u of [x-.08,X+.08])assert.equal(hit(u,h)?.object.material,p.windowGlass);
          }
        }
      }
    }
  });
  it('glazes a lowered TV wall up to the ceiling without exposing the screen or leaving a fire beneath a low TV',()=>{
    const g={...byId.G,central:true},p=testPalette(),front=buildGardenFront(g,p)!;
    for(const mode of ['plan','gap10','gap30','panorama'] as const)for(const [cm,glazingDrop] of [[100,0],[175,20],[275,20],[280,20],[278,0],[295,0],[299,0],[300,0]]){
      front.select(mode,undefined,{centralTv:true,tvHeight:cm,glazingDrop});
      const surfaces=meshes(front.full[mode]);
      const material=(h:number)=>{
        const ray=new Raycaster(new Vector3(centralHearth.x,h,-16.55),new Vector3(0,0,1),0,1);
        ray.layers.enableAll();
        return ray.intersectObjects<Mesh>(surfaces,false)[0]?.object.material;
      };
      const top=Math.min(cm,295)/100,head=(295-glazingDrop)/100;
      assert.equal(material(top-.01),p.plaster);
      if(top<head)assert.equal(material((head+top)/2),p.windowGlass);
      assert.equal(material(head-.05),top<head?p.windowGlass:p.plaster);
      if(glazingDrop)assert.equal(material(g.clear-.05),p.plaster);
      const fit=screenFit(centralHearth.w,top);
      assert.ok(fit.bottom>0&&fit.bottom+mediaSize(centralHearth.w).height<top);
      assert.equal(fit.fire,cm!==100);
    }
    front.select('plan',undefined,{centralTv:false,tvHeight:100});
    assert.equal(gardenFront(g,'plan',undefined,{centralTv:false,tvHeight:100})[0].gaps.length,3);
  });
  it('centres the lounge on the fixed garden bay and keeps a real door beside the east dining set',async()=>{
    const page=register({namespace:'plan-central'});
    Object.defineProperty(globalThis,'window',{value:{location:{search:'?plan=central&glazing=gap10&northSofa=glass&tvWall=concrete&projector=on'}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const space:typeof import('../src/diningSpace')=await page.import('../src/diningSpace.ts',import.meta.url);
      const architecture:typeof import('../src/architecture')=await page.import('../src/architecture.ts',import.meta.url);
      const g=model.byId.G,d=selected.initialDesign;
      assert.equal(selected.activePlan.id,'placement');assert.equal(selected.selectedPlan.id,'central');
      assert.ok(g.central&&!g.cinema);assert.equal(selected.initialProjection,'up');
      assert.equal(d.centralTv,false);assert.equal(d.northSofa,'plan');assert.equal(selected.initialTvWall,'concrete');
      assert.deepEqual(g.walls,byId.G.walls);
      assert.deepEqual(g.items.filter(i=>i.k==='media'),[southHearth]);
      const east=visibleWalls(g,d.glazing).find(w=>w.line===11.86)!;
      assert.deepEqual(east.gaps.map(g=>g.id),['G10','G11',eastGlass]);
      const [,door,glass]=east.gaps;
      assert.equal(door.leaf,'entrance');near(door.w,1);near(glass.w,3.30);near(glass.h,g.clear);
      assert.equal(glass.pass,false);near(sillOf(glass),0);
      const sofa=g.items.find(i=>i.k==='sofa'&&i.y>11)!,island=g.items.find(isGardenIsland)!;
      const [x,y]=d.northTable;
      assert.ok(island.x<sofa.x&&sofa.x<x&&x<east.line&&y>glass.at&&y<glass.at+glass.w);
      near(sofa.x,centralHearth.x);assert.equal(sofa.a,180);assert.equal(sofa.style,3);
      const coffee=g.items.find(i=>i.k==='coffee'&&i.y>11)!;
      near(footprint(coffee).y-footprint(sofa).Y,.44);
      assert.ok(footprint(sofa).y>=12.45&&footprint(coffee).Y<footprint(centralHearth).y);
      const chairs=g.items.filter(i=>i.k==='entryArmchair'&&i.y>11);
      assert.equal(chairs.length,2);
      for(const i of chairs){
        const [u,v]=placedPoint(i,0,-1);
        assert.ok(Math.abs(u-sofa.x)<Math.abs(i.x-sofa.x)&&v>i.y);
      }
      const plan=new URLSearchParams();writeNorthDining(plan,d,'central');assert.equal(plan.toString(),'');
      const p=testPalette(),room=architecture.buildLevel(g,p,'upholstered',d);
      const wall=room.furniture.getObjectByName('Central TV & fireplace')!;
      const lights=room.ceiling.getObjectByName('Central fireplace spots')!;
      assert.ok(!wall.visible&&!lights.visible);
      room.selectWalls('original','plaster','stone',true);
      for(const drop of [15,50,0]){
        room.selectCeiling(drop?{ceiling:'ground',gypsumDrop:drop}:'none');
        room.group.updateMatrixWorld(true);
        assert.ok(lights.visible&&lights.parent===room.ceiling);
        near(new Box3().setFromObject(lights).max.y-g.ffl,g.clear-drop/100);
      }
      p.curtain.side=DoubleSide;
      for(const centralTv of [false,true,false]){
        room.selectCeiling({...d,ceiling:'ground',curtains:true,centralTv,tvHeight:180,glazing:'plan'});
        const parts=meshes(room.ceiling);
        assert.equal(parts.filter(m=>m.material===p.curtain).length,1);
        const north=(x:number,h:number)=>new Raycaster(new Vector3(x,h+g.ffl,-15),new Vector3(0,0,-1),0,1)
          .intersectObjects(parts,false)[0]?.object.material;
        assert.equal(north(5.99,2.94),centralTv?undefined:p.trim,'No rail over the TV transom');
        assert.equal(north(4.9,1)===p.curtain,centralTv);
        assert.equal(north(4.6,1)===p.curtain,!centralTv);
      }
      for(const finish of ['original','stone','concrete'] as const){
        room.selectWalls(finish,'plaster','stone',true);
        assert.ok(wall.visible&&lights.visible);
        const face={original:'Honed stone and oak',stone:'Natural stone',concrete:'Exposed concrete'}[finish];
        assert.ok(wall.getObjectByName(face)?.visible);
        const visible=meshes(wall);
        for(const material of [p.flame,p.television,p.ember])assert.ok(visible.some(m=>m.material===material));
        room.selectWalls(finish,'plaster','stone',false);
        assert.ok(!wall.visible&&!lights.visible);
        assert.equal(meshes(room.furniture).filter(m=>m.material===p.flame).length,1,'Only the south fire remains');
      }
      const front=room.gardenWall!;
      for(const glazing of ['plan','gap30','gap10','panorama'] as const){
        front.select(glazing);
        const [facade]=gardenFront(g,glazing),pane=facade.gaps.find(g=>g.id==='G02'||g.id==='Panorama')!;
        assert.ok(pane.at<footprint(centralHearth).x&&pane.at+pane.w>footprint(centralHearth).X);
        near(uncoveredGlass(pane).reduce((sum,g)=>sum+g.w,0),pane.w-centralHearth.w);
        const {lo,hi}=facade.gaps.find(g=>g.slider)!.slider!;
        near(hi-lo,1.42);assert.ok(lo>footprint(centralHearth).X&&lo<8.48&&8.48<hi);
        const panel=front.full[glazing].getObjectByName('Sliding garden panel')!;
        front.position(true,8.48,16.05);near(panel.position.x,hi-lo);
        front.position(true,8.48,12.20);near(panel.position.x,0);
        for(const office of ['office','bridge'] as const)for(const centralTv of [false,true]){
          const l=model.layouts[office].G,settings={...d,office,glazing,centralTv,stools:tucked.map(()=>maxPull)};
          const obstacles=space.diningObstacles(l,settings);
          assert.equal(obstacles.filter(o=>o.name==='TV unit').length,centralTv?2:1);
          const lighting=fixtures(l,false,settings);
          assert.equal(lighting.washes.filter(w=>w.source==='hearth').length,centralTv?2:1);
          assert.equal(lighting.spots.length,fixtures(l).spots.length+(centralTv?2:0));
          for(const northSeats of [4,6] as const)for(const northDiagonal of [false,true]){
            const setup={...settings,northSeats,northDiagonal},limits=nav.walkLimits(setup);
            assert.ok(space.fits(l,setup,obstacles));
            assert.equal(nav.standing(l,5.98,15.72,limits),!centralTv);
            assert.ok(!nav.standing(l,5.98,16.05,limits)&&!nav.standing(l,east.line,y,limits));
            for(const stop of l.stops)assert.ok(nav.standing(l,...stop.pos,limits),stop.name);
            follow(at('G',13.64,11.79),[[6.71,11.79],[8.48,11.79],[8.48,18]],(p,a,b)=>nav.move(p,a,b,limits));
            assert.ok(limits.floors.get('G')!.some(t=>t.finish==='pavers'&&inside(t.r,8.48,16.74)));
          }
        }
      }
    }finally{
      Reflect.deleteProperty(globalThis,'window');await page.unregister();
    }
  });
});
describe('North glass and cinema study',()=>{
  it('keeps the source openings and south hearth but clears the east TV bay for two facing three-seaters',async()=>{
    const page=register({namespace:'plan-cinema'});
    Object.defineProperty(globalThis,'window',{value:{location:{search:'?plan=cinema&view=sofa&projector=on'}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      assert.equal(selected.activePlan.id,'placement');assert.equal(selected.selectedPlan.id,'cinema');
      assert.equal(selected.initialProjection,'on');assert.equal(selected.startCinemaSeat,true);
      const g=model.byId.G;
      assert.deepEqual(g.walls,byId.G.walls);
      assert.deepEqual(g.items.filter(i=>i.k==='media'),[southHearth]);
      assert.equal(fixtures(g).washes.filter(w=>w.source==='hearth').length,1);
      const east=visibleWalls(g,'panorama').find(w=>w.line===11.86)!;
      assert.deepEqual(east.gaps.map(g=>g.id),['G10','G11',eastGlass]);
      const glass=east.gaps[2];
      near(glass.w,3.30);near(glass.h,g.clear);near(sillOf(glass),0);assert.ok(!glass.pass);
      const p=testPalette(),c=buildCinema(g.clear,p,new Texture(),'on');
      p.curtain.side=DoubleSide;
      for(const gypsumGap of [12,15,20,50]){
        const d={...selected.initialDesign,ceiling:'ground' as const,curtains:true,gypsumGap},b=new Batch();
        c.fitCeiling(g,d);
        const roller=new Box3().setFromObject(c.group.getObjectByName('Roller cassette')!);
        near(roller.max.y,gypsumGap<20?2.8:2.95);
        buildCurtains(g,b,p,ceilingPlan(g,d));
        const parts=meshes(b.finish('Curtains'));
        for(const h of [1,2.94]){
          const hit=new Raycaster(new Vector3(11,h,-12.73),new Vector3(1,0,0),0,1).intersectObjects(parts,false)[0];
          assert.equal(hit.object.material,h===1?p.curtain:p.trim);
          assert.ok(hit.point.x>roller.max.x&&hit.point.x<east.line-east.t/2);
        }
      }
      assert.ok(!nav.clearAt(east.line,cinemaScreen.y,g.ffl));
      const sofas=g.items.filter(i=>i.k==='sofa'&&i.y>11);
      assert.deepEqual(sofas.map(i=>[i.w,i.d,i.style,i.a]),[[2.64,.94,3,90],[2.64,.94,3,-90]]);
      const [west,eastSofa]=sofas;
      near(west.y,eastSofa.y);near(west.y,cinemaScreen.y);
      assert.ok(footprint(eastSofa).X<cinemaScreen.x&&cinemaScreen.x<east.line-east.t/2);
      for(const sofa of sofas){
        assert.ok(!nav.clearAt(sofa.x,sofa.y,g.ffl));
        for(const other of g.items.filter(i=>['entryArmchair','coffee','plant'].includes(i.k))){
          const a=footprint(sofa),b=footprint(other);
          assert.ok(a.X<=b.x||a.x>=b.X||a.Y<=b.y||a.y>=b.Y,`Sofa overlaps ${other.k}`);
        }
      }
      for(const office of ['office','bridge'] as const){
        const l=model.layouts[office].G,limits=nav.walkLimits({...selected.initialDesign,office});
        for(const s of l.stops)assert.ok(nav.standing(l,...s.pos,limits),s.name);
      }
    }finally{
      Reflect.deleteProperty(globalThis,'window');await page.unregister();
    }
  });
  it('reverses the roller in flight, lights only a deployed screen, and clears the sofa back',()=>{
    const c=buildCinema(byId.G.clear,testPalette(),new Texture(),'up');
    assert.ok(!c.picture.visible&&c.settled('up'));
    c.advance('on',.95);assert.ok(c.picture.visible&&!c.settled('on'));near(c.spill.intensity,0);
    const halfway=c.bar.position.y;
    c.advance('up',.3);assert.ok(c.bar.position.y>halfway);
    c.advance('down',2);assert.ok(c.settled('down'));near(c.spill.intensity,0);
    const bounds=new Box3().setFromObject(c.picture);
    near(bounds.min.y,1.02);near(bounds.max.y-bounds.min.y,1.35);near(bounds.max.z-bounds.min.z,2.40);
    c.advance('on',1);assert.ok(c.settled('on')&&c.spill.intensity>0&&c.picture.material.emissiveIntensity>0);
    for(const [drop,top] of [[15,2.37],[50,2.345],[0,2.37]]){
      c.fitCeiling(byId.G,drop?{ceiling:'ground',gypsumDrop:drop}:'none');
      assert.ok(c.settled('on')&&c.spill.intensity>0);
      bounds.setFromObject(c.picture);
      near(bounds.min.y,1.02);near(bounds.max.y,top);
      near(c.spill.position.y-c.spill.height/2,bounds.min.y);
      near(c.spill.position.y+c.spill.height/2,bounds.max.y);
      for(const name of ['Ceiling projector','Roller cassette'])
        near(new Box3().setFromObject(c.group.getObjectByName(name)!).max.y,byId.G.clear-drop/100);
    }
    c.advance('down',.1);assert.ok(c.picture.visible&&c.settled('down'));near(c.picture.material.emissiveIntensity,0);
    c.advance('up',2);assert.ok(!c.picture.visible&&c.settled('up'));
    near(c.spill.intensity,0);assert.ok(c.spill.height>0);
  });
});
describe('East entry kitchen',()=>{
  it('keeps a hidden position, clamps travel to the entrance and ignores east settings on other plans',()=>{
    const query=new URLSearchParams('plan=east&westWall=off&worktop=marble');
    const original={eastCabinets:false,eastOffset:0,worktopWindow:244};
    const changed={eastCabinets:true,eastOffset:120,worktopWindow:498};
    assert.deepEqual(readEastKitchen(query,true,defaultFrontDoor),original);
    writeEastKitchen(query,changed);
    assert.deepEqual(readEastKitchen(query,true,defaultFrontDoor),changed);
    assert.deepEqual(readEastKitchen(query,false,defaultFrontDoor),original);
    const wide={...defaultFrontDoor,doorLeaf:'half' as const,doorWidth:130,doorHalf:70};
    assert.equal(readEastKitchen(query,true,wide).eastOffset,20);
    const hidden={eastCabinets:false,eastOffset:47,worktopWindow:371};
    writeEastKitchen(query,hidden);
    assert.deepEqual(readEastKitchen(query,true,wide),{...hidden,eastOffset:20});
    assert.deepEqual(readEastKitchen(query,true,defaultFrontDoor),hidden);
    for(const value of ['-10','2.5','10cm']){
      query.set('eastOffset',value);assert.equal(readEastKitchen(query,true,defaultFrontDoor).eastOffset,0);
    }
    for(const [value,expected] of [['-1',244],['333.5',244],['4.98m',244],['243',244],['245',245],['499',498]] as const){
      query.set('worktopWindow',value);assert.equal(readEastKitchen(query,true,defaultFrontDoor).worktopWindow,expected);
    }
    writeEastKitchen(query,original);
    assert.equal(query.toString(),'plan=east&westWall=off&worktop=marble');
  });
  it('widens the raised window to both counter ends in 1 cm steps without changing the garden exit or east glass',async()=>{
    const page=register({namespace:'east-worktop'});
    const search='?plan=east&view=worktop-window&worktopWindow=498&glazing=gap10&entryDepth=40&doorLeaf=half&doorWidth=102&doorHalf=56';
    Object.defineProperty(globalThis,'window',{value:{location:{search}},configurable:true});
    try{
      const {initialDesign:base,startComparison}:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const {byId:{G:g}}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const east:typeof import('../src/eastKitchen')=await page.import('../src/eastKitchen.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const run=footprint(g.items.find(i=>i.k==='kitchen'&&i.fit==='window-run')!),source=JSON.stringify(g.walls);
      assert.equal(startComparison,east.worktopView);assert.ok(g.stops.includes(east.worktopView));
      assert.equal(base.worktopWindow,498);assert.equal(east.eastTravel(base),62);
      const side=frontEntrance(g,base)!.wall;
      for(const mode of ['plan','gap30','gap10'] as const){
        const [a,b,drawn]=gardenFront(g,mode)[0].gaps;
        assert.equal(drawn.id,'G03');near(drawn.at,7.98);near(drawn.w,2.44);assert.ok(b.pass);
        let left=drawn.at,right=left+drawn.w;
        for(let cm=244;cm<=498;cm++){
          const [first,exit,gap]=gardenFront(g,mode,cm)[0].gaps;
          assert.deepEqual(first,a);assert.deepEqual(exit,b);
          near(gap.w,cm/100);near(gap.sill!,1);near(gap.h,1.95);
          assert.ok(gap.muntins&&!gap.pass&&!gap.slider);
          if(cm>244)assert.ok(gap.at<left&&gap.at+gap.w>right);
          left=gap.at;right=gap.at+gap.w;
          assert.ok(left>=exit.at+exit.w+.23-1e-9&&right<=run.X+1e-9);
          if(cm===371){near(left,7.32);near(right,11.03);}
        }
        near(left,run.x);near(right,run.X);
        const walls=visibleWalls(g,mode,base);
        assert.deepEqual(walls.find(w=>w.axis===side.axis&&w.line===side.line&&w.lo===side.lo),side);
        const fitted=walls.flatMap(w=>w.gaps).find(a=>a.id==='G03')!;
        near(fitted.at,run.x);near(fitted.at+fitted.w,run.X);
      }
      assert.equal(JSON.stringify(g.walls),source);
      assert.deepEqual(gardenFront(g,'panorama',498),gardenFront(g,'panorama'));
      assert.deepEqual(gardenFront(byId.G,'plan',498),gardenFront(byId.G,'plan'));
      for(const eastCabinets of [false,true])for(const eastOffset of [0,62])for(const pull of [0,maxPull]){
        const limits=nav.walkLimits({...base,eastCabinets,eastOffset,stools:tucked.map(()=>pull),office:'office',furniture:emptyVariations()});
        assert.ok(nav.standing(g,...east.worktopView.pos,limits));
        near(nav.move(at('G',5.9,15.1),0,2,undefined,limits).y,17.1);
        for(const x of [6.9,9.15,11.4])assert.ok(!nav.standing(g,x,16.05,limits));
      }
      const p=testPalette();p.windowGlass.transparent=true;
      const facade=buildGardenFront(g,p)!,slider=facade.full.panorama.getObjectByName('Sliding garden panel')!;
      function hit(group:Group,x:number,h:number){
        const ray=new Raycaster(new Vector3(x,h,-15.5),new Vector3(0,0,-1),0,1);
        ray.layers.enableAll();
        return ray.intersectObjects(meshes(group),false)[0]?.object;
      }
      for(const mode of ['plan','gap30','gap10'] as const){
        const full=facade.full[mode];
        facade.select(mode,244);
        const old=hit(full,6.8,1.3)!;assert.equal(old.material,p.plaster);
        let disposed=0;old.geometry.addEventListener('dispose',()=>disposed++);
        for(const cm of [371,498]){
          facade.select(mode,cm);assert.equal(disposed,1);
          const gap=gardenFront(g,mode,cm)[0].gaps[2],end=gap.at+gap.w;
          for(const x of [gap.at+.12,end-.12]){
            const glass=hit(full,x,1.3)!;
            assert.equal(glass.material,p.windowGlass);assert.ok(glass.layers.isEnabled(1)&&!glass.layers.isEnabled(0));
            assert.equal(hit(full,x,.96)?.material,p.plaster);assert.equal(hit(facade.cut[mode],x,.96)?.material,p.plaster);
          }
          assert.equal(hit(full,gap.at-.05,1.3)?.material,p.plaster);assert.equal(hit(full,end+.05,1.3)?.material,p.plaster);
          assert.equal(hit(full,gap.at+gap.w/(cm===498?10:7),1.3)?.material,p.coal);
        }
        facade.select('panorama',498);facade.position(true,5.98,16.05);near(slider.position.x,-2.73);
        facade.select(mode,244);assert.equal(hit(full,6.8,1.3)?.material,p.plaster);
      }
    }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
  });
  it('keeps the door pier, counter, daylight and aisle clear as the actual cabinets and stools move',async()=>{
    const page=register({namespace:'east-glass'});
    Object.defineProperty(globalThis,'window',{value:{location:{search:'?plan=east&view=east-kitchen&eastCabinets=on&eastOffset=60&westWall=off'}},configurable:true});
    try{
      const {initialDesign:base,startComparison}:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const {byId:{G:g}}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const east:typeof import('../src/eastKitchen')=await page.import('../src/eastKitchen.ts',import.meta.url);
      const garden:typeof import('../src/gardenDesign')=await page.import('../src/gardenDesign.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const dining:typeof import('../src/diningSpace')=await page.import('../src/diningSpace.ts',import.meta.url);
      const editor:typeof import('../src/furnitureSpace')=await page.import('../src/furnitureSpace.ts',import.meta.url);
      const {piecesFor}:typeof import('../src/furniture')=await page.import('../src/furniture.ts',import.meta.url);
      const {furnitureTags}=await import('../src/measure');
      const {buildGardenKitchen}:typeof import('../src/gardenIsland')=await page.import('../src/gardenIsland.ts',import.meta.url);
      assert.equal(startComparison,east.eastKitchenView);assert.ok(g.stops.includes(startComparison!));
      assert.ok(base.eastCabinets&&base.openWest);assert.equal(base.eastOffset,60);
      const register=g.walls.flatMap(w=>w.gaps);
      assert.ok(!register.some(g=>g.id===east.eastKitchenGlass));
      assert.ok(register.some(g=>g.id==='G03'&&g.muntins&&g.sill===1&&g.w===2.44));
      const source=g.items.find(isGardenIsland)!,run=footprint(east.eastRun);
      const wide={...base,doorLeaf:'half' as const,doorWidth:130,doorHalf:70};
      for(const [design,max] of [[base,120],[{...base,doorWidth:80},120],[{...base,doorWidth:130},90],[wide,20]] as const){
        const {wall,gap}=garden.frontEntrance(g,design)!;
        const glass=wall.gaps.find(a=>a.id===east.eastKitchenGlass)!;
        assert.equal(wall.axis,'y');near(wall.line,11.86);near(glass.w,1.70+max/100);
        near(glass.h,2.95);near(glass.sill!,0);assert.equal(glass.pass,false);
        near(glass.at+glass.w,run.y-.05);assert.ok(glass.at>=gap!.at+gap!.w+.20-1e-9);
        near(east.eastGlassWidth(design),glass.w);assert.equal(east.eastTravel(design),max);
        for(let cm=0;cm<=max;cm++){
          const bank=footprint(east.eastBank({...design,eastOffset:cm}));
          near(bank.x,11.09);near(bank.X,11.73);near(bank.Y,15.28-cm/100);near(bank.Y-bank.y,1.70);
          assert.ok(bank.y>=glass.at-1e-9&&bank.Y<run.y);
          const lights=east.clearKitchenGlass(glass,bank);
          assert.equal(lights.length,cm===0||cm===max?1:2);
          near(lights.reduce((total,a)=>total+a.w,0),glass.w-1.70);
          for(const a of lights)assert.ok(a.at+a.w<=bank.y+1e-9||a.at>=bank.Y-1e-9);
        }
      }
      const p=testPalette(),kitchen=buildGardenKitchen(g,p)!;
      const storage=kitchen.group.getObjectByName('East tall cabinets & fridge')!;
      const island=kitchen.group.getObjectByName('Garden island')!;
      for(const settings of [{...base,eastCabinets:false},{...base,eastOffset:0},base,{...base,eastOffset:120},
        {...wide,eastOffset:20},{...base,eastCabinets:false}])for(const pull of [0,maxPull]){
        const d={...settings,stools:tucked.map(()=>pull),office:'office' as const,furniture:emptyVariations()};
        const items=garden.withFitOut(g,d,g.items),i=items.find(isGardenIsland)!,r=footprint(i);
        const bank=items.find(i=>i.k==='fridge'&&i.fit==='bank');
        assert.equal(!!bank,d.eastCabinets);near(i.x,bank?8.65:9.35);
        kitchen.select(d);near(island.position.x,i.x);assert.equal(storage.visible,!!bank);
        const limits=nav.walkLimits(d),obstacles=dining.diningObstacles(g,d);
        assert.ok(dining.fits(g,d,obstacles));
        assert.ok(obstacles.some(o=>o.name==='island'&&o.r.x===r.x));
        for(const s of g.stops)assert.ok(nav.standing(g,...s.pos,limits),`${s.name} with ${pull} cm pull-out, bank ${d.eastCabinets} at ${d.eastOffset}`);
        for(const s of islandSeats(i,d.stools))assert.ok(!nav.clearAt(...placedPoint(i,s.x,s.y),g.ffl,limits));
        assert.equal(nav.standing(g,10.62,13.62,limits),!!bank);
        const through=nav.move(at('G',bank?10.6:11.22,12.05),0,2.9,undefined,limits);near(through.y,14.95);
        if(!bank){
          assert.ok(nav.move(at('G',11.22,14.33),2.1,0,undefined,limits).x<11.75,'walked through the fixed glass');
          continue;
        }
        const bounds=footprint(bank);near(bounds.x-r.X,.985);
        near(storage.position.x,bank.x);near(-storage.position.z,bank.y);
        assert.ok(!nav.standing(g,bank.x,bank.y,limits));
        assert.ok(obstacles.some(o=>o.name==='fridge'&&o.r.y===bounds.y));
        assert.ok(furnitureTags(items).some(t=>t.text==='Tall cabinets & fridge · 170 × 64 cm'));
        if(!pull){
          const ray=new Raycaster(new Vector3(10.6,1.48,-bank.y-.20),new Vector3(1,0,0),0,1);
          assert.equal(ray.intersectObjects(meshes(kitchen.group),false)[0]?.object.material,p.gunmetal);
          const pieces=piecesFor(g,d),chair=pieces.find(q=>q.item.k==='entryArmchair'&&q.item.y>9)!;
          assert.equal(editor.placementTest(g,d,chair,pieces)({...chair.item,x:11.28,y:bank.y,a:0}),'fixed furniture');
        }
      }
      near(source.x,9.35);assert.ok(!g.items.some(i=>i.k==='fridge'&&i.fit==='bank'));
    }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
  });
});

describe('Walking the five plan options',()=>{
  for(const {id,label} of options)it(`${label}: enters both doors and reaches both upper landings`,async()=>{
    // Levels, slab cuts and colliders are constructed together on page load.
    const page=register({namespace:`plan-${id}`});
    const white=id!=='placement',sling=id==='living'||id==='east';
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}${white?'&mesh=white':''}${sling?'&chairs=sling':''}`}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      assert.equal(selected.activePlan.id,id);
      assert.equal(selected.initialRail,white?'white':'black');
      assert.equal(selected.initialChairs,sling?'sling':'upholstered');
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const g=model.byId.G;
      assert.equal(!!g.eastKitchen,id==='east');
      assert.equal(g.stops.some(s=>s.name==='East kitchen glass'),id==='east');
      assert.equal(g.stops.some(s=>s.name==='West stair wall'),id!=='placement');
      assert.equal(selected.initialDesign.openWest,false);
      const bridge=model.layouts.bridge,limits=nav.walkLimits({...selected.initialDesign,office:'bridge'});
      const shaded=nav.walkLimits({...selected.initialDesign,pergola:true});
      for(const stop of [model.northPergola,model.pergolaAbove]){
        assert.ok(g.stops.includes(stop));assert.ok(nav.standing(g,...stop.pos,shaded),`${id}: ${stop.name}`);
      }
      assert.equal(g.items.filter(i=>i.k==='shoeBench'&&i.d===.30).length,1);
      assert.equal(g.items.filter(i=>i.k==='patioSeat').length,2);
      assert.ok(g.items.some(i=>i.k==='outdoorKitchen'&&i.w===2.04));
      assert.equal(limits.benches.filter(b=>b.outside).length,1);
      near(nav.move(at('G',13.63,-.22),0,18.15,undefined,limits).y,17.93);
      for(const entryDepth of entryDepths)for(const entryStorage of ['all','bench-plus','bench'] as const)
      for(const entryBench of ['door','after'] as const)for(const entryEnd of ['plain','oak'] as const){
        const design={...selected.initialDesign,entryDepth,entryStorage,entryBench,entryEnd};
        const entry=nav.walkLimits({...design,office:'bridge'});
        assert.equal(nav.standing(g,7.40,10.81,entry),entryStorage!=='all');
        assert.equal(nav.standing(g,9.03,10.81,entry),entryStorage!=='all');
        assert.equal(nav.standing(g,10.22,10.81,entry),entryStorage==='bench'&&entryBench==='door'&&entryEnd==='plain');
        const oak=withEntry(g,design).find(s=>s.cubbies);
        assert.equal(!!oak,entryEnd==='oak');
        if(oak){
          const full=entryStorage==='all';near(oak.item.w,full&&id!=='placement'?.80:.48);
          if(full)near(footprint(oak.item).X,7.64);
          assert.equal(nav.standing(g,oak.item.x,10.81,entry),false);
        }
        const b=entry.benches.find(s=>s.north)!;
        near(b.stand[0],entryBench==='door'?10.9096:10.3096);
        near(b.stand[1],10.89+entryDepth/100);assert.ok(nav.standing(g,...b.stand,entry));
      }
      for(const l of [bridge.G,bridge.F])for(const s of l.stops)
        assert.ok(nav.standing(l,...s.pos,limits),`${id}: ${s.name} in bridge mode`);
      const lights=new Batch();
      downlights(bridge.G,lights,testPalette());
      for(const mesh of meshes(lights.finish('Ground ceiling lights'))){
        const v=mesh.geometry.attributes.position;
        for(let j=0;j<v.count;j++)assert.ok(!inside(bridge.G.openAbove!,v.getX(j),-v.getZ(j)),`${id}: ceiling light in the opening`);
      }
      const sink=g.stops.find(s=>s.name==='Sink wall & AC');
      assert.equal(!!sink,id==='placement'||id==='living');
      if(sink)assert.ok(nav.standing(g,...sink.pos)&&nav.clearAt(...sink.pos,g.ffl));
      assert.ok(g.stops.some(s=>s.name==='Opal floor lamp'),`${id}: opal floor lamp`);
      const chairs=g.items.filter(i=>i.k==='entryArmchair');
      assert.equal(chairs.filter(i=>i.y>9).length,2);
      assert.equal(chairs.filter(i=>i.y<5).length,2);
      assert.ok(chairs.every(i=>!nav.clearAt(i.x,i.y,g.ffl)&&nav.floors.get('G')!.some(t=>inside(t.r,i.x,i.y))));
      for(const seat of chairs)for(const neighbor of g.items.filter(i=>i!==seat&&['coffee','sofa','entryArmchair','media'].includes(i.k))){
        const a=footprint(seat),b=footprint(neighbor);
        assert.ok(a.X<=b.x||a.x>=b.X||a.Y<=b.y||a.y>=b.Y,`${id}: chair overlaps ${neighbor.k}`);
      }
      assert.equal(g.items.filter(i=>(i.k==='lounge'||i.k==='dining')&&i.y<6).length,0);
      assert.equal(model.levels.flatMap(l=>l.items).filter(i=>i.k==='entryArmchair').length,4);
      const islands=g.items.filter(i=>i.k==='island');
      assert.equal(islands.length,2);
      for(const i of islands){
        checkSeats(i);
        for(const s of islandSeats(i))assert.ok(!nav.clearAt(...placedPoint(i,s.x,s.y),g.ffl));
      }
      const island=g.items.find(isGardenIsland)!;
      for(const run of g.items)if(run.k==='kitchen'&&isGardenRun(g,run)){
        const {sinkX,sinkW,hob,workLeft,r}=wallFit(run,true);
        assert.ok(hob&&hob.w===.60&&hob.x-.30>workLeft&&hob.x+.30<r&&Math.abs(hob.x-sinkX)>.30+sinkW/2);
        assert.equal(hobZones(hob).length,4);
        assert.ok(run.a===0||placedPoint(run,hob.x,hob.y)[1]>placedPoint(run,sinkX,0)[1]);
      }
      const front=gardenFront(g,'panorama');
      assert.equal(front.length,1);near(front[0].gaps[0].w,11.53);near(front[0].gaps[0].h,g.clear);
      assert.equal(wallParts(front[0],g.clear).filter(p=>p.type==='wall').length,2);
      for(const southDining of ['west','island'] as const)for(const glazing of ['plan','gap30','gap10','panorama'] as const)for(const stools of [tucked,tucked.map(()=>maxPull)]){
        const limits=nav.walkLimits({stools,glazing,southDining});
        for(const positions of [limits,nav.walkLimits({stools,glazing,southDining,southSetback:0})])for(const s of g.stops){
          assert.ok(nav.standing(g,...s.pos,positions),`${id}: ${s.name} with ${glazing} and ${stools[0]} cm`);
          near(nav.tryStep(at('G',...s.pos),...s.pos,undefined,positions)!.h,g.ffl);
        }
        for(const seat of islandSeats(island,stools)){
          const box=placedRect(island,seat.bounds);
          for(const neighbor of g.items.filter(j=>j!==island&&j.k!=='rug')){
            const r=footprint(neighbor);
            assert.ok(box.X<=r.x||box.x>=r.X||box.Y<=r.y||box.y>=r.Y,`${id}: seat overlaps ${neighbor.k}`);
          }
          assert.ok(!nav.clearAt(...placedPoint(island,seat.x,seat.y),g.ffl,limits));
        }
        if(glazing==='panorama'){
          assert.ok(!nav.clearAt(3.2,16.05,g.ffl,limits)&&!nav.clearAt(9,16.05,g.ffl,limits));
          const walk=nav.move(at('G',5.98,16.84),0,-1.42,undefined,limits);near(walk.y,15.42);
        }
      }
      for(const [l,name] of [[g,'Living armchairs'],[g,'Oak bar stools'],[g,'Oak staircase'],[g,'Stair profile'],[model.byId.F,'Upper staircase']] as const){
        const {pos:[x,y]}=l.stops.find(s=>s.name===name)!;
        assert.ok(nav.standing(l,x,y));near(nav.tryStep(at(l.id,x,y),x,y)!.h,l.ffl);
      }
      for(const [name,past] of [['Entrance door',.4],['Concealed room door',1.05]] as const){
        const {pos,look}=g.stops.find(s=>s.name===name)!;
        const dx=look[0]-pos[0],dy=look[1]-pos[1],k=past/Math.hypot(dx,dy);
        const p=follow(at('G',...pos),[[look[0]+k*dx,look[1]+k*dy]],nav.move);
        near(p.h,g.ffl);assert.ok(g.floor.some(r=>inside(r,p.x,p.y)),name);
      }
      const [outside,...up]=route(nav.stairs.find(s=>s.exterior)!);
      near(follow(at('B',...outside),up,nav.move).h,g.ffl);
      const roof=g.stops.find(s=>s.name==='Stairwell to roof');
      const p=follow(at('G',...(roof??g.stops.find(s=>s.name==='Oak staircase')!).pos),[
        ...(roof?[[5.66,10.55],[3.45,10.55],[3.45,9.87]] as Pt[]:[]),...route(nav.gardenUp),...route(nav.roofStair),
      ],nav.move);
      assert.equal(p.id,'A');near(p.h,model.byId.A.ffl);
      // Every plan keeps the placement vitrines and has no recessed north entrance.
      const facade=g.walls.filter(w=>w.axis==='x'&&w.line===16.05);
      assert.equal(facade.length,1);assert.ok(!facade[0].gaps.some(gap=>gap.leaf),`${id}: north entrance`);
      const [g01,g02]=facade[0].gaps;
      near(g01.at,.94);near(g01.w,3);assert.ok(!g01.pass&&!g01.sill);
      near(g02.at,4.48);near(g02.w,id==='east'?1.95:3);assert.ok(g02.pass&&!g02.sill);
      // Worktops against a wall get a French-paned window from just above the counter to the ceiling.
      const runs=g.items.filter(i=>i.k==='kitchen'&&i.fit==='window-run');
      assert.equal(runs.length,id==='placement'||id==='living'?0:1);
      for(const run of runs){
        const [x,y]=placedPoint(run,wallFit(run,true).sinkX,0);
        const panes=g.walls.flatMap(w=>w.gaps.filter(gap=>{const u=w.axis==='x'?x:y;return gap.muntins&&gap.at<u&&gap.at+gap.w>u;}));
        assert.equal(panes.length,1,`${id}: window over the sink`);
        assert.ok(panes[0].sill!>.91&&panes[0].sill!<1.1);near(panes[0].sill!+panes[0].h,g.clear);
      }
      if(id==='placement')assert.equal(nav.gardenUp.path.length,3);
      else{
        // One stacked switchback shaft from the basement: up the east flight, across a full-width landing, up the west flight.
        const sw:typeof import('../src/switchback')=await page.import('../src/switchback.ts',import.meta.url);
        const ceiling:typeof import('../src/ceiling')=await page.import('../src/ceiling.ts',import.meta.url);
        for(const openWest of [false,true]){
          const plan=ceiling.ceilingPlan(g,{ceiling:'ground',openWest});
          near(plan.dropAt([4.61,10]),openWest?.15:0);
        }
        assert.ok(!nav.stairs.includes(nav.basementFlight)&&!g.stops.some(s=>s.name==='Basement stair landing'));
        const lower=nav.basementCore!;
        assert.ok(nav.stairs.includes(lower));assert.deepEqual(lower.holes,[sw.basementWell]);
        // Seven treads each way below ground; the lounge runs 0.50 m into the shaft.
        assert.equal(lower.steps.length,15);assert.ok(lower.steps.every(t=>t.r.Y<=sw.basementTop+1e-9));
        for(const s of [lower,nav.gardenUp,nav.roofStair]){
          if(s!==lower)assert.deepEqual(s.holes,[sw.coreWell]);
          const landing=s.steps.filter(t=>!t.v[0]&&!t.v[1]);
          assert.equal(landing.length,1);near(landing[0].r.x,sw.core.west);near(landing[0].r.X,sw.core.east);
          for(const t of s.steps)if(t!==landing[0])assert.ok(t.v[1]===-1?t.r.x>=sw.spine.hi:t.r.X<=sw.spine.lo);
        }
        const b=model.byId.B;
        const garden:typeof import('../src/gardenDesign')=await page.import('../src/gardenDesign.ts',import.meta.url);
        const rails:typeof import('../src/stairRails')=await page.import('../src/stairRails.ts',import.meta.url);
        near(sw.spine.hi-sw.spine.lo,.23);
        for(const l of model.levels){
          const y=l.offset[1];
          assert.ok(!l.walls.some(w=>{
            const r=wallRect(w,w.lo,w.hi);
            return r.X>sw.spine.lo+1e-6&&r.x<sw.spine.hi-1e-6&&r.Y+y>sw.landingEdge&&r.y+y<sw.basementTop;
          }),`${id}: ${l.id} solid wall between flights`);
          if(l!==b)assert.ok(nav.landingGuards[l.id].some(r=>r.x<=sw.spine.lo&&r.X>=sw.spine.hi));
          for(const openWest of [false,true]){
            const walls=garden.visibleWalls(l,'plan',{...selected.initialDesign,openWest});
            assert.equal(walls.some(w=>w.axis==='y'&&Math.abs(w.line+w.t/2-sw.core.west)<1e-6&&
              w.lo+y<=sw.core.south+.01&&w.hi+y>=sw.basementTop),l!==g||!openWest,`${id}: ${l.id} west side`);
          }
        }
        for(const s of [lower,nav.gardenUp,nav.roofStair]){
          const [inner,...outside]=rails.flightGuards(s,Infinity);
          const landing=s.steps.find(t=>!t.v[1])!;
          assert.equal(inner.side,-1);assert.equal(inner.line.length,4);
          assert.deepEqual(outside.map(a=>a.side),s===nav.gardenUp?[1]:[]);
          const [a,b,c,d]=inner.line;
          near(a[0],sw.spine.hi-.02);near(a[0],b[0]);near(c[0],sw.spine.lo+.02);near(c[0],d[0]);
          near(a[1],s.holes[0].Y+.02);near(a[1],d[1]);near(b[1],sw.landingEdge);near(c[1],sw.landingEdge);
          near(a[2],model.byId[s.lower].ffl);near(b[2],landing.h);near(c[2],landing.h);near(d[2],model.byId[s.upper].ffl);
          const cut=rails.flightGuards(s,a[2]+.99)[0];near(cut.line.at(-1)![2],a[2]+.99);assert.equal(cut.side,-1);
          for(const openWest of [false,true]){
            const limits=nav.walkLimits({...selected.initialDesign,openWest});
            assert.ok(!nav.clearAt(4.78,10.17,g.ffl,limits),'west edge has no barrier');
            assert.equal(nav.clearAt(4.85,12.60,g.ffl,limits),openWest);
            for(const reverse of [false,true]){
              const [start,...points]=route(s,reverse),to=reverse?s.lower:s.upper;
              const end=follow(at(reverse?s.upper:s.lower,...start),points,(q,x,y)=>nav.move(q,x,y,undefined,limits));
              assert.equal(end.id,to);near(end.h,model.byId[to].ffl);
            }
          }
        }
        // Down the west flight from the living room, back up the east flight from the lounge.
        for(const s of b.stops)assert.ok(nav.standing(b,...s.pos),`${id}: ${s.name}`);
        const top=g.stops.find(s=>s.name==='Basement stair')!,foot=b.stops.find(s=>s.name==='Foot of the stair')!;
        let q=follow(at('G',...top.pos),route(lower,true),nav.move);assert.equal(q.id,'B');near(q.h,b.ffl);
        q=follow(at('B',...foot.pos),route(lower),nav.move);assert.equal(q.id,'G');near(q.h,g.ffl);
        // Beside the welcome closet a stepped cheek closes the ground flight down to the floor.
        const arch:typeof import('../src/architecture')=await page.import('../src/architecture.ts',import.meta.url);
        const p=testPalette(),flight=arch.buildFlight(nav.gardenUp,p);
        if(id==='east'){
          const room=arch.buildLevel(g,p,'upholstered',selected.initialDesign);
          const landing=nav.gardenUp.steps.find(t=>!t.v[1])!;
          for(const railing of ['mesh','bars','glass','iron','slats'] as const){
            const top=railing==='glass'?p.glassEdge:p.stairRail;
            for(const style of ['original','steel'] as const){
              flight.select!(style,railing);
              const ray=new Raycaster(new Vector3(5.82,landing.h+railTop,-10.14),new Vector3(0,0,-1),0,.25);
              assert.equal(ray.intersectObjects(meshes(flight.group),false)[0]?.object.material,top,`${style} ${railing} inner return`);
            }
            for(const cut of [false,true])for(const open of [false,true,false]){
              room.cut.visible=cut;room.full.visible=!cut;
              room.selectWalls('original','concrete','concrete',false,open,railing);
              const live=meshes(room.group);
              const side=(z:number,x:number,len:number)=>new Raycaster(new Vector3(x,z,-9.80),new Vector3(-1,0,0),0,len)
                .intersectObjects(live,false)[0]?.object.material;
              if(!open)assert.equal(side(g.ffl+.55,4.90,.25),p.exposedConcrete);
              assert.equal(side(g.ffl+1.48,4.90,.25),open||cut?undefined:p.exposedConcrete);
              if(open)assert.equal(side(g.ffl+railTop,4.90,.25),top,`west rim · ${railing}`);
              assert.equal(side(landing.h+railTop,4.90,.09),open&&!cut?top:undefined,`west upper · ${railing}`);
            }
          }
        }
        for(const [style,finish] of [['original',p.plaster],['steel',p.black]] as const){
          flight.select!(style,'mesh');
          // This namespace loads its own three.js, so collect meshes by flag rather than class.
          const live:Mesh[]=[];flight.group.updateMatrixWorld(true);
          flight.group.traverseVisible(o=>{if((o as Mesh).isMesh)live.push(o as Mesh);});
          for(const y of [11.3,11.8,12.2]){
            const hit=new Raycaster(new Vector3(7.3,g.ffl+.05,-y),new Vector3(-1,0,0),0,1).intersectObjects(live,false)[0];
            assert.equal(hit?.object.material,finish,`${id}: ${style} cheek at ${y}`);near(hit.point.x,sw.core.east+.002,.001);
          }
        }
      }
    }finally{
      Reflect.deleteProperty(globalThis,'window');await page.unregister();
    }
  });
});

describe('Measuring',()=>{
  it('spans the primary suite wall to wall through its doors and ignores the full-width wardrobe',async()=>{
    const {roomSpan,furnitureTags}=await import('../src/measure');
    const l=byId.F,walls=visibleWalls(l,'plan');
    for(const [x,y] of [[3.91,13.28],[2.95,12.20],[1.10,15.50]] as Pt[]){
      const r=roomSpan(l,walls,x,y)!;
      near(r.x,.22,.001);near(r.X,4.17,.001);near(r.y,11.13,.001);near(r.Y,15.94,.02);
    }
    assert.equal(roomSpan(l,walls,4.22,13.28),null,'Standing in the doorway is not inside a room');
    assert.equal(roomSpan(l,walls,-3,13),null);
    const suite=roomSpan(l,walls,2.95,12.20)!,tags=furnitureTags(l.items,suite).map(t=>t.text);
    for(const text of ['Bed · 186 × 220 cm','Nightstand · 44 × 40 cm','Armchair · 74 × 76 cm'])assert.ok(tags.includes(text),text);
    assert.equal(tags.filter(t=>t.startsWith('Nightstand')).length,2);
    assert.ok(!tags.some(t=>/TV|Coffee/.test(t)),'Family corner pieces belong to another room');
  });
  it('reads total, floor and height and locks near-square runs onto an axis',async()=>{
    const {align,reading}=await import('../src/measure');
    const r=reading(new Vector3(0,0,0),new Vector3(3,4,-4));
    near(r.total,Math.hypot(3,4,4));near(r.run,5);near(r.rise,4);
    const a=new Vector3(1,.5,-2),square=align(a,new Vector3(3.9,.5+.06,-2.02))!;
    near(square.x,3.9);near(square.y,.5);near(square.z,-2);
    assert.equal(align(a,new Vector3(3,1.5,-2)),null);
    assert.equal(align(a,a.clone().add(new Vector3(.01,0,0))),null);
  });
});

describe('North dining',()=>{
  it('reads and writes the table position, chair count and arrangement, ignoring invalid values',async()=>{
    const nd=await import('../src/northDining');
    const base=nd.readNorthDining(new URLSearchParams());
    assert.deepEqual(base,{northTable:[5.15,14.05],northSeats:4,northDiagonal:false});
    assert.deepEqual(nd.readNorthDining(new URLSearchParams(),'north').northTable,[2.31,14.94]);
    const design={northTable:[4.87,13.6] as Pt,northSeats:6 as const,northDiagonal:true};
    const q=new URLSearchParams('plan=placement');nd.writeNorthDining(q,design);
    assert.equal(q.get('northTable'),'4.87,13.60');assert.equal(q.get('northSeats'),'6');assert.equal(q.get('northChairs'),'diagonal');
    assert.deepEqual(nd.readNorthDining(q),design);
    nd.writeNorthDining(q,base);assert.equal(q.toString(),'plan=placement');
    for(const bad of ['northTable=abc','northTable=1,2,3','northTable=500,1','northSeats=5'])
      assert.deepEqual(nd.readNorthDining(new URLSearchParams(bad)),base,bad);
  });
  it('tucks every chair half under the 1.20 m top, facing the centre without touching its neighbours',async()=>{
    const nd=await import('../src/northDining');
    for(const seats of [4,6] as const)for(const diagonal of [false,true]){
      const chairs=nd.northChairs(seats,diagonal),r=nd.northTableDiameter/2;
      assert.equal(chairs.length,seats);
      for(const c of chairs){
        const [fx,fy]=placedPoint({...c,k:'armchair',style:0},0,-c.d/2),dist=Math.hypot(c.x,c.y);
        assert.ok(Math.hypot(fx,fy)<dist-c.d/2+.001,'Chair does not face the table');
        assert.ok(dist-c.d/2<r-.15&&dist+c.d/2>r+.1,'Chair is not tucked under the edge');
      }
      for(let j=0;j<seats;j++){
        const a=chairs[j],b=chairs[(j+1)%seats],front=(c:typeof a,u:number)=>placedPoint({...c,k:'armchair',style:0},u*c.w/2,-c.d/2);
        assert.ok(Math.hypot(...front(a,-1).map((v,k)=>v-front(b,1)[k]) as [number,number])>.03&&
          Math.hypot(...front(a,1).map((v,k)=>v-front(b,-1)[k]) as [number,number])>.03,`Chairs ${j} and ${j+1} collide`);
      }
    }
  });
  it('starts in open floor between the island, sofa and garden glass with room to pull out every chair',async()=>{
    const nd=await import('../src/northDining'),space=await import('../src/diningSpace'),nav=await import('../src/navigation');
    const g=byId.G,design=nd.defaultNorthDining(),obstacles=space.diningObstacles(g,{glazing:'plan',stools:tucked});
    assert.ok(space.fits(g,design,obstacles));
    const gaps=Object.fromEntries(space.clearances(design.northTable,obstacles).map(q=>[q.dir,q]));
    assert.equal(gaps.west.name,'island');assert.equal(gaps.east.name,'sofa');assert.equal(gaps.north.name,'glass');
    for(const dir of ['west','east','north'])assert.ok(gaps[dir].distance>=1.3,`${dir}: ${gaps[dir].distance}`);
    for(const p of [[5.15,14.05],[5.15,14.95],[4.25,14.05]] as Pt[])assert.ok(!nav.standing(g,...p),'Walked through the dining set');
    assert.ok(nav.standing(g,5.15,15.55)&&nav.standing(g,6.62,14.05),'No room behind the chairs');
  });
  it('slides along walls and furniture instead of passing through them, and stays indoors',async()=>{
    const nd=await import('../src/northDining'),space=await import('../src/diningSpace');
    const g=byId.G,start=nd.defaultNorthDining(),obstacles=space.diningObstacles(g,{glazing:'plan',stools:tucked});
    for(const target of [[5.15,25],[-3,14.05],[15,14.05],[5.15,4],[1,9]] as Pt[]){
      const to=space.slide(g,start,target,obstacles);
      assert.ok(space.fits(g,{...start,northTable:to},obstacles),`Invalid stop toward ${target}`);
      const zone=(await import('../src/northDining')).northHouse;
      assert.ok(nd.diningRects({...start,northTable:to}).every(r=>r.y>=zone.y&&r.Y<=zone.Y),`Escaped the north house: ${to}`);
    }
    const north=space.slide(g,start,[5.15,25],obstacles),glass=space.clearances(north,obstacles).find(q=>q.dir==='north')!;
    assert.equal(glass.name,'glass');assert.ok(glass.distance<.4,'Did not reach the glazing');
    const six={...start,northSeats:6 as const};
    assert.deepEqual(space.nearestFit(g,six,obstacles),start.northTable);
    const tight={...six,northTable:north};
    const fit=space.nearestFit(g,tight,obstacles)!;assert.ok(fit&&space.fits(g,{...tight,northTable:fit},obstacles));
  });
  it('steps a covered viewpoint back and frames the table from open floor',async()=>{
    const nd=await import('../src/northDining'),space=await import('../src/diningSpace'),nav=await import('../src/navigation');
    const g=byId.G,design={...nd.defaultNorthDining(),northSeats:6 as const},limits=nav.walkLimits({glazing:'plan',stools:tucked,...design});
    const ok=(p:Pt)=>nav.standing(g,...p,limits),profile=g.stops.find(s=>s.name==='Stair profile')!;
    assert.ok(space.underTable(design,profile.pos)&&!ok(profile.pos));
    const moved=space.stepAside(profile.pos,profile.look,ok)!;
    assert.ok(ok(moved)&&Math.hypot(moved[0]-profile.pos[0],moved[1]-profile.pos[1])<1.2);
    const view=space.tableView(g,design,space.diningObstacles(g,{glazing:'plan',stools:tucked}),ok)!;
    assert.ok(view&&ok(view.pos));
    const r=Math.hypot(view.pos[0]-design.northTable[0],view.pos[1]-design.northTable[1]);
    assert.ok(r>2.2&&r<3.6&&view.pitch<-.25&&view.pitch>-.5);
  });
  it('builds a 76 cm oak pedestal table and moves, turns and swaps the chair rings',async()=>{
    const nd=await import('../src/northDining'),{buildNorthDining}=await import('../src/interiors');
    const p=testPalette(),{group,select}=buildNorthDining(p);
    const top=new Box3().setFromObject(meshes(group).find(m=>m.material===p.brushedOak)!);
    near(top.max.y,nd.northTableHeight,.005);
    select({northTable:[0,0],northSeats:4,northDiagonal:false});
    const box=new Box3().setFromObject(group);
    assert.ok(box.max.x-box.min.x<2.15&&box.max.x-box.min.x>1.9,'Chair ring span');
    const rings=group.children.filter(c=>c instanceof Group);assert.equal(rings.length,2);
    assert.deepEqual(rings.map(r=>r.visible),[true,false]);
    select({northTable:[5.15,14.05],northSeats:6,northDiagonal:true});
    assert.deepEqual(rings.map(r=>r.visible),[false,true]);near(rings[1].rotation.y,Math.PI/6);
    near(group.position.x,5.15);near(group.position.z,-14.05);
  });
});
