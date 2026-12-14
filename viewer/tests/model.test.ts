import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'tsx/esm/api';
import { options } from '../src/options';
import { byId,levels } from '../src/levels';
import { clearAt,standing,move,tryStep,stairs,ceilingHoles,floorHoles,floors,basementFlight,gardenUp,onTread,windowTreads,benchSpots,reachableBench,landingGuards } from '../src/navigation';
import { flightLine,landingLine,railBottom,railTop } from '../src/stairRails';
import type { Pose,Stair } from '../src/navigation';
import { inside,site,sillOf,wallParts } from '../src/plan';
import type { Id,Pt,Rect } from '../src/plan';
import { footprint,wardrobeHeight } from '../src/plan';
import { basementAccess as access } from '../src/stairAccess';
import { stairsMesh } from '../src/architecture';
import { closedCloset } from '../src/atelier';
import { welcomeBench,benchLayout } from '../src/entry';
import { sinkSlab,wallFit,islandBody,islandSeats } from '../src/kitchen';
import { buildDoors,positionDoors } from '../src/doors';
import { mediaSize } from '../src/media';
import { EYE,floorTiles } from '../src/navigation';
import { placedPoint } from '../src/plan';
import { Batch } from '../src/batch';
import { MeshStandardMaterial,MeshPhysicalMaterial,Raycaster,Box3,Vector3,Mesh } from 'three';

const near=(a:number,b:number,tol=.000001)=>assert.ok(Math.abs(a-b)<tol,`Expected ${a} to be within ${tol} of ${b}`);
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
describe('Entry, media, seating and stairwell',()=>{
  it('aligns the concealed room leaves with the cabinet face and opens both entrances on approach',()=>{
    const l=byId.G,m=new MeshStandardMaterial();
    const white=new MeshPhysicalMaterial();
    const doors=buildDoors(l,{lacquer:white,inset:white,black:m,charredOak:m,brass:m,bronze:m,gunmetal:m});
    const room=doors.find(d=>d.concealed)!;
    const left=footprint(access.endCabinet),right=footprint(access.welcome);
    near(left.X,room.center-room.width/2);near(right.x,room.center+room.width/2);
    near(left.Y,room.line);near(right.Y,room.line);
    const closed=benchLayout(access.welcome.w,access.depth,l.clear);
    assert.ok(closed.parts.some(s=>s.finish==='brushedOak'&&s.low===closed.seatTop&&s.high===closed.soffit));
    assert.equal(room.pivots.length,2);
    assert.equal(doors.filter(d=>!d.concealed).length,2);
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
  it('seats six per island, tucked under the overhang and outside the cabinet body',()=>{
    for(const i of byId.G.items)if(i.k==='island'){
      const seats=islandSeats(i.w,i.d),body=islandBody(i.w,i.d);
      assert.equal(seats.length,6);
      for(const [j,s] of seats.entries()){
        const [x,y]=placedPoint(i,s.x,s.y);
        assert.ok(!clearAt(x,y,byId.G.ffl));
        assert.ok(s.bounds.Y<body.front||s.bounds.x>body.w/2||s.bounds.X< -body.w/2);
        assert.ok(Math.max(Math.abs(s.x)-i.w/2,Math.abs(s.y)-i.d/2)<.10);
        for(const other of seats.slice(j+1))assert.ok(Math.hypot(s.x-other.x,s.y-other.y)>.56);
      }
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
    const runs=byId.G.items.filter(i=>i.k==='kitchen'),fridge=byId.G.items.find(i=>i.k==='fridge')!,islands=byId.G.items.filter(i=>i.k==='island');
    assert.deepEqual(runs.map(i=>i.fit),['appliance-wall','low-galley']);assert.deepEqual(islands.map(i=>i.fit),['oak','pine']);
    const tall=footprint(runs[0]),cold=footprint(fridge),isle=footprint(islands[0]);
    assert.ok(tall.y>=cold.Y&&tall.y-cold.Y<.015);assert.ok(isle.x-tall.X>1.05);assert.equal(byId.B.items.find(i=>i.k==='kitchen')?.fit,'window-run');
    for(const i of islands){const body=islandBody(i.w,i.d);assert.ok(body.front-(-i.d/2)>=.265,'Insufficient seating overhang');}
    for(const i of runs){const fit=wallFit(i.w,i.fit);assert.ok(fit.sinkX-fit.sinkW/2>fit.workLeft&&fit.sinkX+fit.sinkW/2<fit.r);}
  });
  it('cuts the worktop around an actual recessed undermount sink in each kitchen run',()=>{
    for(const l of levels)for(const i of l.items)if(i.k==='kitchen'){
      const {sinkX,sinkW,workLeft,r}=wallFit(i.w,i.fit),b=new Batch(),m=new MeshStandardMaterial();
      sinkSlab(b,workLeft,r,i.d,sinkX,sinkW,m,{steel:m,chrome:m});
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
    const white=id!=='placement';
    Object.defineProperty(globalThis,'window',{value:{location:{search:`?plan=${id}${white?'&mesh=white':''}`}},configurable:true});
    try{
      const selected:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      assert.equal(selected.activePlan.id,id);
      assert.equal(selected.initialRail,white?'white':'black');
      const model:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const nav:typeof import('../src/navigation')=await page.import('../src/navigation.ts',import.meta.url);
      const g=model.byId.G;
      for(const [l,name] of [[g,'Oak staircase'],[g,'Stair profile'],[model.byId.F,'Upper staircase']] as const){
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
