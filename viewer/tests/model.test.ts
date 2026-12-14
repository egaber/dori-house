import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'tsx/esm/api';
import { options } from '../src/options';
import { byId,levels,layouts,officeFront,bridgeGuard } from '../src/levels';
import { clearAt,standing,move,tryStep,stairs,ceilingHoles,floorHoles,floors,basementFlight,gardenUp,onTread,windowTreads,benchSpots,reachableBench,landingGuards,atOffice,onOfficeThreshold,closedOffice } from '../src/navigation';
import { flightLine,landingLine,metalGuard,railBottom,railTop } from '../src/stairRails';
import type { Pose,Stair } from '../src/navigation';
import { inside,item,site,sillOf,wallParts } from '../src/plan';
import type { Id,Pt,Rect } from '../src/plan';
import { footprint,wardrobeHeight } from '../src/plan';
import { basementAccess as access } from '../src/stairAccess';
import { buildLevel,buildFlight,landingRails,stairsMesh,stairPartition } from '../src/architecture';
import { gardenGapCm,visibleWalls } from '../src/gardenDesign';
import { closedCloset } from '../src/atelier';
import { welcomeBench,benchLayout,paneledCloset,wardrobePanels } from '../src/entry';
import { sinkSlab,sinkUppers } from '../src/kitchen';
import { frontBody,gardenFront,hobZones,isGardenIsland,isGardenRun,islandLayout,islandSeats,maxPull,tucked,wallFit,readDesign,writeDesign } from '../src/gardenDesign';
import type { Island } from '../src/gardenDesign';
import { buildGardenKitchen } from '../src/gardenIsland';
import { buildGardenFront } from '../src/architecture';
import { buildSouthPanels } from '../src/architecture';
import { walkLimits } from '../src/navigation';
import { diningBounds,diningLocations,southHearth,tableDiameter } from '../src/south';
import { permanentWalls,tallBay } from '../src/gardenDesign';
import type { Palette } from '../src/materials';
import { downlights,fixtures,opalFloorLamp } from '../src/fixtures';
import { buildArmchairs,counterStool } from '../src/seating';
import { buildDoors,interiorFrame,positionDoors } from '../src/doors';
import { mediaSize,buildTvWall } from '../src/media';
import { photographedSite,siteBoundaries,setSiteNight } from '../src/site';
import { southStreet } from '../src/street';
import { gardenIrradiance,pathLights } from '../src/night';
import { EYE,floorTiles } from '../src/navigation';
import { placedPoint,placedRect } from '../src/plan';
import { Batch } from '../src/batch';
import { Group,MeshBasicMaterial,MeshStandardMaterial,MeshPhysicalMaterial,Raycaster,Box3,Vector3,Mesh,Texture } from 'three';

const near=(a:number,b:number,tol=.000001)=>assert.ok(Math.abs(a-b)<tol,`Expected ${a} to be within ${tol} of ${b}`);
function testPalette(){
  return new Proxy({stoneDepth:()=>.02} as Palette,{get(target,key){
    if(!Reflect.has(target,key))Reflect.set(target,key,new MeshStandardMaterial());
    return Reflect.get(target,key);
  }});
}
function meshes(group:Group){
  const out:Mesh[]=[];group.updateMatrixWorld(true);
  group.traverseVisible(o=>{if(o instanceof Mesh)out.push(o);});return out;
}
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
describe('Night lighting',()=>{
  it('places warm path lights on dry ground and cool light along the pool',()=>{
    const map=gardenIrradiance(),{width,height,data}=map.image;
    function rgb(x:number,y:number){
      const u=Math.floor(width*(x*map.repeat.x+map.offset.x)),v=Math.floor(height*(y*map.repeat.y+map.offset.y));
      return data.slice(4*(u+v*width),4*(u+v*width)+3);
    }
    assert.ok(pathLights.length>=24);
    for(const [x,y] of pathLights){
      assert.ok(byId.G.deck.some(r=>inside(r,x,y))&&!inside(site.yardFeature,x,y)&&!inside(site.southPool,x,y));
      const [r,g,b]=rgb(x,y);assert.ok(r>175&&r>g&&g>b,`Missing amber spill at ${x},${y}`);
    }
    for(const f of [site.yardFeature,site.southPool]){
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
function follow(p:Pose,points:Pt[],walk=move){
  for(const [x,y] of points){
    p=walk(p,x-p.x,y-p.y);near(p.x,x,.012);near(p.y,y,.012);
  }return p;
}
function route(s:Stair,reverse=false){
  const path=reverse?[...s.path].reverse():[...s.path];
  const a=path[0],b=path[1],z=path.at(-1)!,q=path.at(-2)!;
  const approach:Pt=[a[0]-.24*Math.sign(b[0]-a[0]),a[1]-.24*Math.sign(b[1]-a[1])];
  const exit:Pt=[z[0]+.24*Math.sign(z[0]-q[0]),z[1]+.24*Math.sign(z[1]-q[1])];
  return [approach,...path,exit];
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
    near(site.plotWidth,15);near(site.yardFeature.X-site.yardFeature.x,7);near(site.yardFeature.Y-site.yardFeature.y,3.5);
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
  const p={lacquer,inset,glass,black,brass,bronze:brass,gunmetal:black,charredOak:black};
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
      assert.equal(hit(6.2,13,byId.F.ffl+railTop,1,0).object.material,!open?p.glass:rail==='glass'?p.stairOak:p.stairRail);
      assert.equal(hit(5.2,13,byId.F.ffl+EYE,1,0).distance<1.5,!open);
      assert.equal(hit(4.61,15.05,5,0,-1).point.y>byId.F.ffl+.7,!open);
    }
  });
});
describe('Entry, media, seating and stairwell',()=>{
  it('aligns the concealed room leaves with the cabinet face and opens both entrances on approach',()=>{
    const l=byId.G,m=new MeshStandardMaterial();
    const white=new MeshPhysicalMaterial();
    const doors=buildDoors(l,{lacquer:white,inset:white,glass:white,black:m,charredOak:m,brass:m,bronze:m,gunmetal:m});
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
    assert.equal(base.southDining,'west');
    const design={...base,southDining:'island',glazing:'panorama',islandFront:'glass',worktop:'marble',islandEnd:'fluted',stools:[0,2,4,5,12,34]} as const;
    writeDesign(url,design);assert.deepEqual(readDesign(url),design);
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
  it('fits all six open steel flights and four independent railings over the original walk surfaces',()=>{
    const p=testPalette();
    for(const s of stairs){
      const f=buildFlight(s,p);
      if(s.exterior){
        assert.equal(f.select,undefined);assert.ok(meshes(f.group).every(m=>[p.coal,p.concrete,p.pavers].includes(m.material)));
        continue;
      }
      for(const style of ['steel','original'] as const)for(const rail of ['mesh','bars','glass','iron'] as const){
        f.select!(style,rail);
        const active=meshes(f.group),has=(m:Mesh['material'])=>active.some(o=>o.material===m);
        assert.equal(has(p.black),style==='steel');assert.equal(has(p.plaster),style==='original');
        assert.equal(has(p.glass),rail==='glass');assert.ok(has(p.stairRail));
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
      for(const style of ['glass','iron','bars','mesh'] as const){
        rails.select(style);
        const live=Object.values(rails.groups).filter(g=>g.visible);
        assert.equal(live.length,1);assert.equal(live[0],rails.groups[style]);
        assert.equal(meshes(live[0]).some(m=>m.material===p.glass),style==='glass');
      }
    }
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
  it('has clear sightlines from G and the actual ascending treads to the intact roof',()=>{
    const m=new MeshStandardMaterial(),roof=byId.A.ffl+byId.A.clear;
    const meshes=stairs.slice(3).map(s=>stairsMesh(s,{stairOak:m,oakFloor:m,stairRail:m,coal:m,plaster:m,pavers:m,concrete:m}));
    for(const l of levels.slice(1)){
      const b=new Batch();
      for(const ceiling of [false,true]){
        const base=ceiling?l.clear:-.195;
        b.plates(floorTiles(l,ceiling).map(t=>({r:t.r,mat:m})),base,base+(ceiling?.04:.195),m);
      }
      const group=b.finish(l.id);group.position.set(l.offset[0],l.ffl,-l.offset[1]);meshes.push(group);
    }
    for(const g of meshes)g.updateMatrixWorld(true);
    const visible=(eye:Vector3,x:number,y:number)=>{
      const dir=new Vector3(x,roof,-y).sub(eye).normalize();
      const hit=new Raycaster(eye,dir).intersectObjects(meshes,true)[0];
      return hit&&Math.abs(hit.point.y-roof)<.001;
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
describe('Southern house',()=>{
  const g=byId.G;
  const apart=(a:Rect,b:Rect)=>a.X<=b.x||a.x>=b.X||a.Y<=b.y||a.y>=b.Y;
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
    for(const f of [site.yardFeature,site.southPool])assert.ok(!standing(g,(f.X+f.x)/2,(f.Y+f.y)/2,limits));
    assert.ok(walk(at('G',5.27,-1.50),0,-3).y>=site.southPool.Y);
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
  it('keeps closed full-height storage alongside each open seating niche and clear entrance paths',()=>{
    const units=levels.flatMap(l=>l.items.filter(i=>i.k==='entryCloset').map(i=>({l,i})));
    assert.deepEqual(units.map(u=>u.l.id),['B','G','G']);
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
  it('provides actual seated camera positions and unobstructed standing floor at all three benches',()=>{
    assert.equal(benchSpots.length,3);
    for(const b of benchSpots){
      near(b.eye,1.21);assert.ok(standing(byId[b.id],...b.stand));
      const p=at(b.id,...b.stand);assert.equal(reachableBench(p,b.yaw+Math.PI,1.1),b);assert.equal(reachableBench(p,b.yaw,1.1),undefined);
    }
    const v=byId.G.stops.find(s=>s.name==='Welcome bench')!;
    const yaw=Math.atan2(v.pos[0]-v.look[0],v.look[1]-v.pos[1]);
    assert.ok(reachableBench(at('G',...v.pos),yaw,3.2));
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
    const basin=move(at('G',5.38,23.1),0,2);assert.ok(basin.y<site.yardFeature.y+.001);
  });
  it('has usable garden, side and basement external-stair entrances',()=>{
    follow(at('G',6.62,15.52),[[6.62,17.82]]);
    follow(at('G',11.40,11.72),[[12.15,11.72],[13.74,11.72]]);
    follow(at('B',11.25,11.18),[[12.52,11.18]]);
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
      const bridge=model.layouts.bridge,limits=nav.walkLimits({...selected.initialDesign,office:'bridge'});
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
      assert.equal(g.stops.some(s=>s.name==='Opal floor lamp'),id==='placement');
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
        for(const s of g.stops){
          assert.ok(nav.standing(g,...s.pos,limits),`${id}: ${s.name} with ${glazing} and ${stools[0]} cm`);
          near(nav.tryStep(at('G',...s.pos),...s.pos,undefined,limits)!.h,g.ffl);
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
      const start=g.stops.find(s=>s.name==='Stairwell to roof')!;
      const p=follow(at('G',...start.pos),[
        [5.66,10.55],[3.45,10.55],[3.45,9.87],...route(nav.gardenUp),...route(nav.stairs[5]),
      ],nav.move);
      assert.equal(p.id,'A');near(p.h,model.byId.A.ffl);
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
