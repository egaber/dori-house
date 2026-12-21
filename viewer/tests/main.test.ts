import assert from 'node:assert/strict';
import test from 'node:test';
import { AdditiveBlending,Box3,BoxGeometry,DoubleSide,Group,Mesh,PerspectiveCamera,Raycaster,Vector3,type Object3D } from 'three';
import { byId,layouts,levels } from '../src/levels';
import { designSettings,initialDesign,selectedPlan } from '../src/options';
import { inside,pools,type Rect } from '../src/plan';
import { gardenFront,isGardenIsland,openingsFor,visibleWalls } from '../src/gardenDesign';
import { changeOpening,emptyVariations } from '../src/edits';
import { eyeHeight } from '../src/homeDesign';
import { ceilingPlan } from '../src/ceiling';
import { buildCeilingSlab,buildCurtains } from '../src/homeGeometry';
import { Batch } from '../src/batch';
import { buildWalker,walkCamera } from '../src/walker';
import { Picker } from '../src/measure';
import { EYE,ceilingSupport,floorTiles,landingGuards,move,soffit,stairs,standing,walkLimits,type Pose } from '../src/navigation';
import { downlights,fixtures } from '../src/fixtures';
import { pieceKey,piecesFor,type Offset } from '../src/furniture';
import { placementTest } from '../src/furnitureSpace';
import { buildFlight,buildGardenFront,buildLevel,landingRails } from '../src/architecture';
import { cabinetAt } from '../src/cabinets';
import { catalogue } from '../src/designLibrary';
import { positionDoors } from '../src/doors';
import { divisions,envelope,grille,indoors } from '../src/styleGeometry';
import { StylePaints } from '../src/styleMaps';
import { flightLines,landingLine } from '../src/stairRails';
import { editStair } from '../src/cadEdit';
import { applyModelEdits,levelElements,noEdits,setGapEdit,validModelEdits,writeModelEdits } from '../src/structure';
import { capturePlan,exportJSON,importJSON } from '../src/planStore';
import { vault } from '../src/roof';
import { meshes,near,route,testPalette } from './geometry';

test('bare startup uses the four Main floors, empty basement, four grates and fixed garden TV wall',()=>{
  assert.equal(selectedPlan.id,'main');
  assert.deepEqual(levels.map(l=>[l.id,l.ffl,...l.offset]),[['B',-2.95,0,0],['G',0,0,0],['F',3.40,0,0],['A',6.60,0,2.64]]);
  assert.equal(byId.B.items.length,0);
  assert.ok(byId.B.walls.every(w=>!w.gaps.length));
  assert.equal(fixtures(byId.B).spots.length,8);
  const floor=floorTiles(byId.G);
  for(const [x,y] of [[1,-.5],[10,2],[12.5,12],[4,17]])assert.equal(floor.find(t=>inside(t.r,x,y))?.finish,'grate');
  assert.equal(pools.length,1);assert.ok(inside(pools[0],3,-4));
  for(const style of ['plan','panorama'] as const){
    const gaps=gardenFront(byId.G,style,undefined,{tvHeight:120}).flatMap(w=>w.gaps);
    assert.equal(gaps.length,2);
    near(gaps[0].at+gaps[0].w,4.92);near(gaps[1].at,6.97);
    if(style==='plan')for(const g of gaps)near(g.w,4);
  }
});

test('Walk scales floor to crown on a tread, steps on actual travel and rests with both soles down',()=>{
  const visitor=buildWalker(testPalette()),{group}=visitor;
  const pose:Pose={id:'G',x:3.57,y:9.87,h:.68};
  const bounds=(o:Object3D)=>{o.updateWorldMatrix(true,false);return new Box3().setFromObject(o,true);};
  for(const cm of [initialDesign.personHeight,185,120]){
    visitor.place(pose,Math.PI/2,cm);
    near(bounds(group).min.y,pose.h);near(bounds(group).max.y,pose.h+cm/100);
    const feet:Object3D[]=[];
    group.traverse(o=>{if(o.name==='Walker · sneaker')feet.push(o);});
    assert.equal(feet.length,2);
    const start=bounds(feet[0]).min.x;
    assert.ok(visitor.advance(.13,.16));
    assert.ok(Math.abs(bounds(feet[0]).min.x-start)>.06);
    near(Math.min(...feet.map(o=>bounds(o).min.y)),pose.h);
    assert.ok(!visitor.advance(0,.2));
    for(const foot of feet)near(bounds(foot).min.y,pose.h);
    near(bounds(group).max.y,pose.h+cm/100);
  }
});

test('Walk keeps the same heading and eye line, ignores the visitor and retracts before a wall',()=>{
  const scene=new Group(),camera=new PerspectiveCamera(65,1.6,.038,176),picker=new Picker(scene);
  const pose:Pose={id:'F',x:4,y:10,h:3.4},yaw=Math.PI;
  const walker=buildWalker(testPalette());
  walker.place(pose,yaw,160);walker.group.visible=true;scene.add(walker.group);scene.updateMatrixWorld(true);
  const follow=()=>walkCamera(camera,pose,pose.h+EYE,yaw,-.05,160,picker);
  assert.ok(follow());assert.ok(camera.position.z<-pose.y-1.5);
  assert.equal(picker.cast(new Vector3(4,6,-10),new Vector3(0,-1,0),camera),null);
  const wall=new Mesh(new BoxGeometry(4,4,.1));scene.add(wall);
  wall.position.set(4,5,-11.1);scene.updateMatrixWorld(true);picker.invalidate();
  assert.ok(follow());assert.ok(camera.position.z>-11.05&&camera.position.z<-10.5);
  wall.position.z=-10.35;scene.updateMatrixWorld(true);
  assert.ok(!follow());near(camera.position.z,-10);near(camera.position.y,4.90);near(camera.rotation.y,yaw);
  walkCamera(camera,pose,pose.h+eyeHeight(192),yaw,-.05,192);
  near(camera.position.y,5.20);near(camera.position.x,4);near(camera.rotation.x,-.05);
});

test('Walk uses the full person height, not just eye level, under lowered sliding glass',()=>{
  const from:Pose={x:5.1,y:.49,h:0,id:'G'};
  const pass=(personHeight:number)=>move(from,0,-.85,undefined,walkLimits({...initialDesign,glazingDrop:95,personHeight}));
  near(pass(160).y,-.36);assert.ok(pass(205).y>.22);
});

test('Main glazing follows the bare ceiling unless a window has its own height',()=>{
  const g=byId.G,base=visibleWalls(g,'plan').flatMap(w=>w.gaps);
  const a=changeOpening(emptyVariations(),'G:G01',{width:360});
  const furniture=changeOpening(a,'G:G03',{height:245,glass:'frosted'});
  const key=levelElements(g).gaps.find(r=>r.gap.id==='G04')!.key;
  try{
    applyModelEdits(setGapEdit(noEdits,key,{h:2.80}));
    for(const glazingDrop of [0,25,95]){
      const d={...initialDesign,glazingDrop,ceiling:'ground' as const,furniture};
      const panes=openingsFor(g,d),gap=(id:string)=>panes.find(o=>o.home.id===id)!.gap;
      for(const id of ['G01','G05','G06','G07','G12'])near(gap(id).h,(295-glazingDrop)/100);
      near(gap('G01').w,3.60);near(gap('G03').h,2.45);near(gap('G04').h,2.80);
      assert.ok(gap('G03').slider&&gap('G05').slider);
      const unchanged=(a:typeof base)=>a.filter(g=>g.leaf||g.id==='G09'||g.id==='G10');
      assert.deepEqual(unchanged(visibleWalls(g,'plan',d).flatMap(w=>w.gaps)),unchanged(base));
    }
  }finally{applyModelEdits(noEdits);}
});

test('wall finishes separate the two faces, floors and detached basement well walls',()=>{
  const p=testPalette(),paints=new StylePaints({});
  const ground=envelope(byId.G,p,paints),upper=envelope(byId.F,p,paints),basement=envelope(byId.B,p,paints);
  const garden=byId.G.walls.find(w=>w.gaps.some(g=>g.id==='G01'))!;
  assert.notEqual(ground.inner,ground.outer);
  assert.notEqual(ground.outer,upper.outer);
  assert.equal(ground.side(garden,6,16.16),ground.outer);
  assert.equal(ground.side(garden,6,15.94),ground.inner);
  const well=byId.B.walls.find(w=>w.line===17.54)!;
  assert.ok(indoors(byId.B,3,15));
  assert.equal(basement.side(well,3,17.44),p.plaster);
  assert.equal(basement.side(well,3,17.64),p.plaster);
});

test('divisions fit narrow panes and the moving grille clears G03 without a fixed bar in the passage',()=>{
  for(const {division} of catalogue.glazing)for(const [w,h] of [[.17,.35],[.60,1.5],[4,2.95]]){
    const members=divisions(division,w,h);
    assert.equal(members.length>0,division!=='clear',division);
    for(const [x,y,X,Y] of members){
      assert.ok([x,X].every(v=>v>=-1e-8&&v<=w+1e-8)&&[y,Y].every(v=>v>=-1e-8&&v<=h+1e-8),division);
      assert.ok((y<Y||y===Y&&x<X)&&Math.hypot(X-x,Y-y)>.001,division);
    }
  }
  const p=testPalette(),paints=new StylePaints({}),skin=envelope(byId.G,p,paints);
  const front=buildGardenFront(byId.G,p,initialDesign,skin)!;
  const opening=front.full.plan,frame=paints.bind(p.coal,'glazing','G');
  const ray=(x:number,z:number)=>new Raycaster(new Vector3(x,z,-15.5),new Vector3(0,0,-1),0,1).intersectObjects(meshes(opening),false);
  for(const [id,rail] of [['belgian',2.95/5],['medallion',2.95*.43]] as const){
    const old=opening.getObjectByName('Sliding garden panel');
    paints.select({glazing:{G:id}});
    front.select('plan',undefined,initialDesign);
    const panel=opening.getObjectByName('Sliding garden panel')!;
    assert.notEqual(panel,old);
    const bars=meshes(panel).find(m=>m.material===frame)!;
    assert.ok(ray(8.61,rail).some(hit=>hit.object===bars));
    if(id==='medallion')assert.ok(ray(8.61,2.74+1.42*.068).some(hit=>hit.object===bars));
    assert.ok(front.position(true,8.61,16));
    near(panel.position.x,1.42);
    for(const x of [8,8.61,9.20])for(const z of [rail,1.50,2.84])assert.equal(ray(x,z).length,0);
    assert.ok(ray(10.03,rail).some(hit=>hit.object===bars));
    front.position(true,8.61,13);
    near(panel.position.x,0);
  }
});

test('curved and diagonal glazing bars stop at the cut plane, including the thickness of the stock',()=>{
  const wall=byId.G.walls.find(w=>w.gaps.some(g=>g.id==='G03'))!,material=testPalette().coal;
  for(const style of catalogue.glazing.filter(f=>['diamond','arch','roundels','medallion','bullseye','kite','gothic','craftsman','artisan','victorian'].includes(f.division))){
    const b=new Batch();
    grille(b,wall,7.90,9.32,.18,1.08,.99,{style,material});
    const section=b.finish(style.name);
    near(new Box3().setFromObject(section,true).max.y,.99);
    for(const m of meshes(section))m.geometry.dispose();
  }
});

test('live door and cabinet replacements keep pivots, moving trim and both islands’ worktop bindings',()=>{
  const p=testPalette(),g=byId.G;
  const plain=buildLevel(g,p,'upholstered',initialDesign);
  const hinges=(model:typeof plain)=>model.doors.map(d=>[d.kind,d.center,d.pivots.length]);
  const original=hinges(plain);
  plain.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  const island=g.items.find(isGardenIsland)!,key=pieceKey(g,island);
  const offset:Offset=[8,-7,15,95],stools=[20,15,30,10,25,5];
  const design={...initialDesign,ceiling:'ground' as const,gypsumDrop:25,stools,furniture:{...emptyVariations(),A:{[key]:offset}}};
  const paints=new StylePaints({doors:{G:'ink'}}),model=buildLevel(g,p,'upholstered',design,paints);
  const old=model.kitchen!.group;
  const positions=()=>{
    const group=model.kitchen!.group;
    model.kitchen!.select(design);model.arrange(design);model.group.updateMatrixWorld(true);
    const garden=group.getObjectByName('Garden island')!;
    assert.equal(garden.userData.furniture,key);
    near(garden.position.x,island.x+.08);near(-garden.position.z,island.y-.07);
    const parts=[garden,...stools.map((_,i)=>garden.getObjectByName(`Oak stool ${i+1}`)!)];
    const pendants:Object3D[]=[];
    group.traverse(o=>{if(o.userData.suspended)pendants.push(o);});
    assert.ok(pendants.length);
    for(const light of pendants)near(new Box3().setFromObject(light).max.y,2.70);
    return [...parts,...pendants].map(part=>part.getWorldPosition(new Vector3()));
  };
  const startPositions=positions();
  model.kitchen!.place({...design,stools:initialDesign.stools});
  stools.forEach((pull,i)=>{
    const tucked=old.getObjectByName(`Oak stool ${i+1}`)!.getWorldPosition(new Vector3());
    near(tucked.distanceTo(startPositions[i+1]),pull/100*.95);
  });
  model.kitchen!.place(design);
  const before=paints.book;
  paints.select({doors:{G:'blue'},entry:{S:'petrol',N:'sage'},kitchen:{N:'jade',S:'white'}});
  model.selectStyles(before,design);
  assert.deepEqual(hinges(model),original);
  assert.equal(old.parent,null);
  assert.deepEqual(positions(),startPositions);
  for(const d of model.doors){
    const [x,y]=d.axis==='x'?[d.center,d.line]:[d.line,d.center];
    positionDoors(model.doors,true,x,y);
    for(const q of d.pivots)near(q.mesh.rotation.y,q.closed+q.swing);
  }
  const kitchen=model.kitchen!;
  for(const worktop of ['marble','quartz'] as const){
    kitchen.select({...design,worktop});
    const base=worktop==='marble'?p.marble:p.paleQuartz;
    for(const [wing,name] of [['N','Garden island'],['S','South island']] as const){
      const island=meshes(kitchen.group.getObjectByName(name)!);
      assert.ok(island.some(m=>m.material===paints.bind(base,'counter',wing)));
      assert.ok(!island.some(m=>m.material===paints.bind(base,'counter',wing==='N'?'S':'N')));
    }
  }
  const face=meshes(kitchen.group).find(m=>m.material===paints.bind(p.sage,'kitchen','N')&&cabinetAt(m)?.motion.kind==='drawer')!;
  const drawer=cabinetAt(face)!;
  assert.ok(drawer.motion.kind==='drawer');
  const start=face.getWorldPosition(new Vector3());
  drawer.set(1);
  near(face.getWorldPosition(new Vector3()).distanceTo(start),drawer.motion.depth);
  model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
});

test('live Heights moves the glazing, infill, sliders, ceiling and pendants independently',()=>{
  const p=testPalette(),m=buildLevel(byId.G,p,'upholstered',initialDesign);
  const pendants:Object3D[]=[];
  m.furniture.traverse(o=>{if(o.userData.suspended)pendants.push(o);});
  assert.ok(pendants.length);
  const above=(x:number,y:number)=>new Raycaster(new Vector3(x,0,-y),new Vector3(0,1,0)).intersectObjects(meshes(m.ceiling),false)[0]?.distance;
  for(const [glazingDrop,gypsumDrop,finished] of [[0,0,2.95],[25,15,2.80],[25,20,2.75],[5,50,2.45],[0,5,2.90],[0,0,2.95]]){
    const d={...initialDesign,glazingDrop,...(gypsumDrop?{ceiling:'ground' as const,gypsumDrop}:{})};
    m.selectOpenings(d);m.gardenWall!.select('plan',undefined,d);m.selectCeiling(d);m.group.updateMatrixWorld(true);
    near(above(9.07,11.82),finished);
    for(const o of pendants)near(new Box3().setFromObject(o).max.y,finished);
    const walls=meshes(m.full),top=2.95-glazingDrop/100;
    for(const [x,y,u,v] of [[1.72,15.4,0,1],[1.41,1,0,-1],[11,13.4,1,0]]){
      const material=(h:number)=>{
        const ray=new Raycaster(new Vector3(x,h,-y),new Vector3(u,0,-v),0,1);
        ray.layers.enableAll();return ray.intersectObjects(walls,false)[0].object.material;
      };
      assert.equal(material(top-.10),p.windowGlass);
      assert.equal(material(top-.02),p.coal);
      if(glazingDrop)assert.equal(material(top+.02),p.plaster);
    }
    for(const name of ['Sliding garden panel','South slider G05'])
      near(new Box3().setFromObject(m.full.getObjectByName(name)!).max.y,top-.04);
    if(gypsumDrop===15){
      near(above(3.79,9.87),2.95);
      near(above(5.9,15.2),finished);
      m.selectOffice('bridge','mesh');
      assert.equal(above(5.9,15.2),undefined);
      near(above(9.07,11.82),finished);
      m.selectOffice('office','mesh');
    }
  }
  m.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
});

test('Gypsum perimeter follows wall faces, not floor seams, and only physical LEDs intercept measurements',()=>{
  const g=byId.G,p=testPalette(),camera=new PerspectiveCamera();
  p.coveGlow.blending=AdditiveBlending;p.coveGlow.side=DoubleSide;
  for(const [gypsumGap,gypsumDrop,perimeterLed] of [[0,15,true],[1,15,true],[2,5,true],[15,15,true],[15,15,false],[50,50,true]] as const){
    const d={...initialDesign,ceiling:'ground' as const,gypsumGap,gypsumDrop,perimeterLed},b=new Batch();
    const plan=buildCeilingSlab(g,b,p,3.205,d);
    downlights(g,b,p,d);
    const roof=b.finish('Roof'),picker=new Picker(roof);
    roof.updateMatrixWorld(true);
    const hit=(x:number,y:number)=>picker.cast(new Vector3(x,0,-y),new Vector3(0,1,0),camera,1,4)!;
    const gap=gypsumGap/100,north=15.94-gap,west=.22+gap,bottom=2.95-gypsumDrop/100;
    for(const x of [2,6.19,9.29])near(hit(x,north-.01).point.y,bottom);
    near(hit(west+.01,13).point.y,bottom);
    if(gap>=.12){
      near(hit(west-.03,13).point.y,2.95);
      near(hit(2,north+.03).point.y,2.95);
    }
    const strip=hit(2,north+.007),enabled=gypsumGap>=2&&perimeterLed;
    assert.equal((strip.object as Mesh).material,enabled?p.led:p.roof);
    near(strip.point.y,enabled?bottom-.001:2.95);
    const runs=plan.edges().filter(e=>e.axis==='x'&&e.line>15);
    assert.equal(runs.length,1);
    near(runs[0].line,north);near(runs[0].lo,west);near(runs[0].hi,11.67-gap);
  }
  const d={...initialDesign,ceiling:'ground' as const};
  const strips=fixtures(layouts.bridge.G,false,d).washes.filter(w=>w.source==='perimeter'&&w.angle===0&&w.at[1]>15);
  assert.equal(strips.length,2);
  near(strips[0].at[0]+strips[0].length/2,4.32);near(strips[1].at[0]-strips[1].length/2,8.07);
});

test('Concealed curtain tracks fit the recess and gathered linen clears sliders, TV pier and edited openings',()=>{
  const p=testPalette(),d={...initialDesign,ceiling:'ground' as const,curtains:true};
  p.curtain.side=DoubleSide;
  function curtains(design:Parameters<typeof ceilingPlan>[1],g=byId.G){
    const b=new Batch();
    buildCurtains(g,b,p,ceilingPlan(g,design));
    return meshes(b.finish('Curtains'));
  }
  for(const off of [{ceiling:'none' as const},{gypsumGap:11},{curtains:false}])assert.equal(curtains({...d,...off}).length,0);
  const north=(parts:Mesh[],x:number,h=1)=>new Raycaster(new Vector3(x,h,-15),new Vector3(0,0,-1),0,1).intersectObjects(parts,false)[0];
  for(const gypsumGap of [12,15,50]){
    const parts=curtains({...d,gypsumGap}),cloth=parts.find(m=>m.material===p.curtain)!;
    const bounds=new Box3().setFromObject(cloth);
    near(bounds.min.y,.035);near(bounds.max.y,2.926);
    const track=north(parts,2,2.94);
    assert.equal(track.object.material,p.trim);
    near(-track.point.z,15.94-gypsumGap/200-.0135);
    for(const x of [1.12,4.72,7.18,10.78]){
      const point=north(parts,x).point;
      assert.ok(-point.z<15.94&&-point.z>15.94-gypsumGap/100);
    }
    assert.equal(north(parts,5.9,2.94),undefined);
    const pos=cloth.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=-pos.getZ(i);
      if(y>15.4)assert.ok(x<4.92||x>6.97&&x<7.9||x>9.32);
      if(y<.72)assert.ok(x<4.57||x>5.63);
    }
  }
  const resized=changeOpening(emptyVariations(),'G:G01',{width:220,offset:-20});
  const furniture=changeOpening(resized,'G:G03',{deleted:true}),edited=curtains({...d,furniture});
  assert.ok(north(edited,1.8));assert.equal(north(edited,1.12,2.94),undefined);
  assert.equal(north(edited,7.18,2.94),undefined);
  assert.ok(north(curtains({...d,furniture:{...furniture,active:'B'}}),7.18));
  const bridge=curtains({...d,glazing:'panorama'},layouts.bridge.G);
  assert.ok(north(bridge,.55));assert.equal(north(bridge,4.6,2.94),undefined);
});

test('both Main staircases match the PDF nosings, rectangular landings and slab cuts in plan millimetres',()=>{
  const mm=({x,y,X,Y}:Rect)=>[x,y,X,Y].map(n=>Math.round(1000*n));
  const east=(x:number,y:number,n:number,d=270)=>Array.from({length:n},(_,j)=>[x+d*j,y,x+d*(j+1),y+900]);
  const alongY=(x:number,y:number,n:number,d:number)=>Array.from({length:n},(_,j)=>{
    const start=y+d*j+Math.min(0,d);
    return [x,start,x+900,start+Math.abs(d)];
  });
  const garden=[5840,9420,6740,10320],south=[5440,8320,6340,9220];
  const surfaces=[
    [...east(2600,9420,12),garden,...alongY(5840,10320,3,270)],
    [...east(2470,8320,11),south,...alongY(5440,8320,4,-270)],
    [...east(2600,9420,12),garden,...alongY(5840,10320,6,270)],
    [...east(1660,8320,14),south,...alongY(5440,8320,4,-270)],
    [...alongY(4320,11940,6,-270),[4320,9420,5220,10320],...east(5220,9420,2),[5760,9420,6740,10320],...alongY(5840,10320,8,270)],
    [...alongY(2700,7770,2,275),[2700,8320,3600,9220],...east(3600,8320,6,275),[5250,8320,6340,9220],...alongY(5440,8320,8,-275)],
  ];
  const openings=[
    [[3410,9420,6740,10320],[4320,10320,6740,11130]],
    [[3280,8320,6340,9220],[5440,7240,6340,8320]],
    [[4320,9420,6740,11940],[4220,9420,4320,10320]],
    [[2700,8320,6340,9220],[5440,7240,6340,8320]],
    [[4320,9420,6740,12480]],
    [[2700,8320,6340,9220],[5440,6120,6340,8320]],
  ];
  assert.deepEqual(stairs.map(s=>s.lower+s.upper),['BG','BG','GF','GF','FA','FA']);
  for(const [j,s] of stairs.entries()){
    assert.ok(!s.exterior&&s.steps.every(t=>!t.triangle));
    near(s.w,.90);
    assert.deepEqual(s.steps.map(t=>mm(t.r)),surfaces[j]);
    assert.deepEqual(s.holes.map(mm),openings[j]);
    const low=byId[s.lower].ffl,rise=(byId[s.upper].ffl-low)/(surfaces[j].length+1);
    s.steps.forEach((t,k)=>near(t.h,low+(k+1)*rise));
  }
});

test('the slab and the next folded flight leave at least 2.10 m above each Main tread and landing',()=>{
  const overlaps=(a:Rect,b:Rect)=>Math.min(a.X,b.X)-Math.max(a.x,b.x)>1e-5&&Math.min(a.Y,b.Y)-Math.max(a.y,b.y)>1e-5;
  for(const s of stairs){
    const l=byId[s.lower],slab=floorTiles(l,true),above=stairs.filter(f=>f.lower===s.upper);
    for(const t of s.steps){
      const clearance=Math.min(
        ...slab.filter(a=>overlaps(a.r,t.r)).map(()=>l.ffl+l.clear-t.h),
        ...above.flatMap(f=>f.steps.filter(a=>overlaps(a.r,t.r)).map(a=>soffit(f,a)-t.h)),
      );
      assert.ok(clearance>=2.10,`${s.lower} ${s.path[0]} tread ${t.n}: ${clearance} m`);
    }
  }
});

test('gypsum preserves 2.10 m stair headroom and the relief follows moved and deleted flights',()=>{
  const g=byId.G,flight=stairs.find(s=>s.lower==='G')!;
  for(const drop of [.15,.50]){
    const slab=floorTiles(g,true,drop);
    for(const s of stairs.filter(s=>s.lower==='G'))for(const {h,r} of s.steps){
      if(g.clear-drop-h>=2.10)continue;
      assert.ok(!slab.some(({r:t})=>Math.min(t.X,r.X)-Math.max(t.x,r.x)>1e-5&&Math.min(t.Y,r.Y)-Math.max(t.y,r.y)>1e-5));
    }
  }
  const drop=(x:number)=>ceilingPlan(g,{ceiling:'ground',gypsumDrop:50}).dropAt([x,9.87]);
  try{
    near(drop(3.25),0);
    applyModelEdits(editStair(noEdits,flight,{dx:.5}));
    near(drop(3.25),.5);near(drop(3.75),0);
    applyModelEdits(editStair(noEdits,flight,{deleted:true}));
    near(drop(3.75),.5);
  }finally{applyModelEdits(noEdits);}
});

for(const office of ['office','bridge'] as const)test(`Main ${office}: walk every flight both ways and check viewpoints, furniture and light supports`,()=>{
  const design={...initialDesign,office},limits=walkLimits(design);
  for(const l of Object.values(layouts[office])){
    for(const {pos:[x,y],name} of l.stops)assert.ok(standing(l,x+l.offset[0],y+l.offset[1],limits),name);
    const pieces=piecesFor(l,design);
    for(const p of pieces)assert.equal(placementTest(l,design,p,pieces)(p.item),'',p.key);
    const support=ceilingSupport(l),{spots,slots}=fixtures(l,false,design);
    for(const {at} of [...spots,...slots])assert.ok(support.some(r=>inside(r,...at)),`${l.id} light at ${at}`);
  }
  for(const s of stairs)for(const down of [false,true]){
    const [[x,y],...path]=route(s,down),id=down?s.upper:s.lower,target=down?s.lower:s.upper;
    let p:Pose={x,y,id,h:byId[id].ffl};
    assert.ok(standing(byId[id],x,y,limits));
    for(const [u,v] of path){
      p=move(p,u-p.x,v-p.y,undefined,limits);
      near(p.x,u);near(p.y,v);
    }
    assert.equal(p.id,target);near(p.h,byId[target].ffl);
  }
});

test('each ground-floor stair shortcut looks at its flight before any wall or cabinet',()=>{
  const l=byId.G,p=testPalette(),room=meshes(buildLevel(l,p).group);
  for(const s of stairs.filter(s=>s.lower==='G')){
    const name=s.railSide===1?'Oak staircase':'South staircase';
    const {pos:[x,y],look,pitch}=l.stops.find(v=>v.name===name)!;
    const direction=new Vector3(look[0]-x,0,y-look[1]).normalize();
    direction.y=Math.tan(pitch);
    const ray=new Raycaster(new Vector3(x,l.ffl+EYE,-y),direction.normalize());
    ray.layers.enableAll();
    const flight=meshes(buildFlight(s,p).group);
    const hit=ray.intersectObjects<Mesh>([...room,...flight],false)[0];
    assert.ok(hit&&flight.includes(hit.object),`${name} faces ${hit?.object.parent?.name??'empty space'}`);
  }
});

test('both stair finishes meet the walking surfaces, landing frames and upper thresholds with each railing',()=>{
  const p=testPalette(),rails=['mesh','bars','glass','iron','slats'] as const;
  for(const s of stairs){
    const flight=buildFlight(s,p);
    flight.group.traverse(o=>{
      if(o instanceof Mesh)assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite));
    });
    for(const style of ['original','steel'] as const){
      for(const rail of rails){
        flight.select!(style,rail);
        const live=meshes(flight.group),has=(m:Mesh['material'])=>live.some(o=>o.material===m);
        assert.equal(has(p.plaster),style==='original');assert.equal(has(p.black),style==='steel');
        assert.equal(has(p.glass),rail==='glass');assert.ok(has(p.stairRail));
        assert.equal(has(p.brushedOak),rail==='slats');
      }
      const live=meshes(flight.group),steel=live.filter(o=>o.material===p.black);
      for(const [k,t] of s.steps.entries()){
        const {r,h}=t,x=(r.x+r.X)/2,y=(r.y+r.Y)/2;
        const top=new Raycaster(new Vector3(x,h+.03,-y),new Vector3(0,-1,0),0,.08).intersectObjects<Mesh>(live,false)[0];
        near(top.point.y,h,1e-5);assert.equal(top.object.material,p.stairOak);
        const [dx,dy]=t.incoming??t.v,u=x-dx*(r.X-r.x)/2,v=y-dy*(r.Y-r.y)/2;
        const face=new Raycaster(new Vector3(u-dx*.05,h-.12,-v+dy*.05),new Vector3(dx,0,-dy),0,.10);
        assert.equal(face.intersectObjects<Mesh>(live,false)[0]?.object.material,style==='original'?p.stairOak:undefined);
        if(!t.incoming||style!=='steel')continue;
        const out=s.steps[k+1],{v:[a,b],r:q}=out;
        const X=(q.x+q.X-a*(q.X-q.x))/2,Y=(q.y+q.Y-b*(q.Y-q.y))/2;
        for(const side of [-.418,.418]){
          const fold=new Vector3(u-dy*side-dx*.05,h-.12,-v-dx*side+dy*.05);
          assert.ok(new Raycaster(fold,new Vector3(dx,0,-dy),0,.10).intersectObjects(steel,false).length);
          // Probe 6 mm inside the frame where the outgoing stringer meets it.
          const joint=new Vector3(X-b*side-.006*a,h-.14,-Y-a*side+.006*b);
          assert.ok(new Raycaster(joint,new Vector3(0,1,0),0,.043).intersectObjects(steel,false).length);
        }
      }
      const [x,y]=s.path.at(-1)!,{v:[dx,dy],h}=s.steps.at(-1)!;
      for(const side of style==='steel'?[-.418,.418]:[0]){
        const from=new Vector3(x-dy*side-dx*.05,h+.03,-y-dx*side+dy*.05);
        const lip=new Raycaster(from,new Vector3(dx,0,-dy),0,.08).intersectObjects<Mesh>(live,false)[0];
        assert.equal(lip?.object.material,style==='steel'?p.black:p.stairOak);
      }
    }
  }
  for(const l of [byId.G,byId.F,byId.A]){
    const landing=landingRails(l,p)!;
    for(const rail of rails){
      landing.select(rail);
      assert.deepEqual(rails.filter(k=>landing.groups[k].visible),[rail]);
      const live=meshes(landing.groups[rail]);
      assert.ok(live.length&&live.every(m=>m.geometry.getAttribute('position').array.every(Number.isFinite)));
      assert.equal(live.some(m=>m.material===p.glass),rail==='glass');
      assert.equal(live.some(m=>m.material===p.brushedOak),rail==='slats');
    }
  }
});

test('Main width edits keep the wells and shared landing rails on the treads; movement and removal are reversible',()=>{
  const state=()=>JSON.stringify({stairs,landingGuards}),original=state();
  const [bg,bs,gg,gs,fg]=stairs,well=gg.holes[0],guard=landingGuards.F[0];
  function check(){
    assert.equal(gg.holes[0],well);assert.equal(landingGuards.F[0],guard);
    for(const s of stairs){
      const last=s.steps.at(-1)!,edge=last.v[1]>0?'Y':'y';
      const hole=s.holes.find(r=>Math.abs(r[edge]-last.r[edge])<1e-6)!;
      near(hole.X,last.r.X);assert.ok(hole.x<=last.r.x+1e-6);
    }
    const {G,F,A}=landingGuards;
    for(const [s,r,i,j] of [[bg,G[1],-1,-1],[bs,G[2],-1,0],[gg,F[0],-1,-1],[gs,F[3],-1,0],[fg,F[0],0,0],[fg,A[0],-1,-1]] as const){
      const [x,y,h]=flightLines(s)[0].at(i)!,[u,v]=landingLine(r).at(j)!;
      near(x,u);near(y,v);near(h,byId[i===0?s.lower:s.upper].ffl);
    }
    for(const r of [...G,...F,...A])near(Math.min(r.X-r.x,r.Y-r.y),.04);
  }
  try{
    check();
    for(const s of stairs)for(const [width,anchor] of [[.7,'start'],[1,'center'],[.7,'end'],[1,'end']] as const){
      applyModelEdits(editStair(noEdits,s,{width,anchor}));
      near(s.steps.at(-1)!.r.X-s.steps.at(-1)!.r.x,width);check();
    }
    applyModelEdits(stairs.reduce((doc,s,j)=>editStair(doc,s,{width:j%2?1:.7,anchor:'end'}),noEdits));check();
    applyModelEdits(editStair(noEdits,gg,{dx:.5,dy:-.2}));
    near(guard.x,5.72);near(well.Y,11.74);near(gg.path[0][0],3.10);
    applyModelEdits(editStair(noEdits,gg,{deleted:true}));
    assert.ok(!stairs.includes(gg)&&!landingGuards.F.includes(guard));
  }finally{applyModelEdits(noEdits);}
  assert.equal(state(),original);check();
});

test('Main saves measured edits, but rejects collapsed or reversed runs and historical-only settings',async()=>{
  const model=(width:number)=>editStair(noEdits,stairs[4],{width});
  const params=new URLSearchParams({plan:'main',model:writeModelEdits(model(.70)),stairs:'steel',railing:'glass',office:'bridge',glazing:'panorama'});
  params.sort();
  assert.equal((await importJSON(exportJSON('Main stairs',params))).params.toString(),params.toString());
  for(const width of [1.40,2]){
    const bad=model(width);assert.equal(validModelEdits(bad),false);
    assert.throws(()=>applyModelEdits(bad),/measured stair runs/);
    params.set('model',writeModelEdits(bad));
    assert.throws(()=>capturePlan(params),{code:'invalid'});
    assert.equal(capturePlan(params,'placement').get('model'),params.get('model'));
  }
  for(const choice of ['southDining=island','southDining=west','glazing=gap10','glazing=gap30']){
    const url=new URLSearchParams('plan=main&'+choice),d=designSettings(url);
    assert.equal(d.southDining,'entry');assert.equal(d.glazing,'plan');
    assert.throws(()=>capturePlan(url),{code:'invalid'});
  }
});

test('the Main roof spans the attic, clears both stairs and service void, and fits the walls and movable TV',()=>{
  const l=byId.A,m=buildLevel(l,testPalette()),{soffit,ridge}=vault(l);
  m.group.position.set(0,0,0);m.group.updateMatrixWorld(true);
  near(ridge,5.47);near(soffit(ridge)-soffit(1.47),1.60);near(soffit(ridge)-soffit(9.47),1.60);
  near(new Box3().setFromObject(m.ceiling,true).max.y+l.ffl,10.50);
  const up=(x:number,y:number)=>new Raycaster(new Vector3(x,0,-y),new Vector3(0,1,0)).intersectObject(m.ceiling,true);
  for(const y of [-.29,11.66])assert.ok(up(5.47,y).length);
  for(const y of [4.26375,5.21125,6.15875]){
    for(const x of [.901,1.67,2.479])assert.equal(up(x,y).length,0,`service opening at ${x}, ${y}`);
    for(const x of [.89,2.49])assert.ok(up(x,y).length);
  }
  for(const s of stairs.filter(s=>s.upper==='A')){
    const [x,y]=s.path.at(-1)!;
    assert.ok(up(x,y-l.offset[1])[0].distance>2.10);
  }
  function belowRoof(obj:Object3D,tolerance=0){
    const v=new Vector3();
    let excess=-Infinity;
    for(const mesh of meshes(obj)){
      const attr=mesh.geometry.getAttribute('position');
      for(let j=0;j<attr.count;j++){
        v.fromBufferAttribute(attr,j).applyMatrix4(mesh.matrixWorld);
        if(v.x>=.50&&v.x<=11.24&&-v.z>=-.30&&-v.z<=11.67)excess=Math.max(excess,v.y-soffit(v.x));
      }
    }
    assert.ok(Number.isFinite(excess)&&excess<=tolerance,`${obj.name}: ${excess} m above lining`);
  }
  belowRoof(m.full,.012);belowRoof(m.furniture);
  const media=m.furniture.getObjectByName('A: media')!,screen=media.getObjectByName('Screen')!;
  const poses:Offset[]=[[50,0,0],[85,100,90],[65,110,90,135],[0,0,0]];
  for(const offset of poses){
    m.arrange({...initialDesign,furniture:{active:'A',A:{[media.userData.furniture]:offset},B:{}}});
    belowRoof(media);near(screen.scale.x,screen.scale.y);
  }
});
