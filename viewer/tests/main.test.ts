import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3,Mesh,Raycaster,Vector3,type Object3D } from 'three';
import { byId,layouts,levels } from '../src/levels';
import { designSettings,initialDesign,selectedPlan } from '../src/options';
import { inside,pools,type Rect } from '../src/plan';
import { gardenFront } from '../src/gardenDesign';
import { EYE,ceilingSupport,floorTiles,landingGuards,move,soffit,stairs,standing,walkLimits,type Pose } from '../src/navigation';
import { fixtures } from '../src/fixtures';
import { piecesFor,type Offset } from '../src/furniture';
import { placementTest } from '../src/furnitureSpace';
import { buildFlight,buildLevel,landingRails } from '../src/architecture';
import { flightLines,landingLine } from '../src/stairRails';
import { editStair } from '../src/cadEdit';
import { applyModelEdits,noEdits,validModelEdits,writeModelEdits } from '../src/structure';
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
  const p=testPalette(),rails=['mesh','bars','glass','iron'] as const;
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
