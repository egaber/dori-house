import assert from 'node:assert/strict';
import { describe,it } from 'node:test';
import type { Id,Pt } from '../src/plan';

const search='?plan=sketch&view=approach&glazing=gap10&doorLeaf=half&doorWidth=102&doorHalf=56&doorHeight=300&entryDepth=40&entryBench=after&worktopWindow=498&eastCabinets=on&northSeats=6';
Object.defineProperty(globalThis,'window',{value:{location:{search}},configurable:true});
const {byId,layouts,eastReference}=await import('../src/levels');
const {initialDesign:d,startComparison}=await import('../src/options');
const {groundAreas,balances}=await import('../src/groundAreas');
const nav=await import('../src/navigation');
const {doorSpan,footprint,inside,wallRect}=await import('../src/plan');
const {visibleWalls,frontEntrance,isGardenIsland,islandSeats,readDesign,writeDesign}=await import('../src/gardenDesign');
const {defaultFrontDoor,doorLeaves,porchSide}=await import('../src/frontDoor');
const {withEntry}=await import('../src/entry');
const {entryDepths,northEntry}=await import('../src/homeDesign');
const {piecesFor,northSet,groundWing,southTable}=await import('../src/furniture');
const {chairRects,diningRects,northChairs,readNorthDining,writeNorthDining}=await import('../src/northDining');
const {placementTest}=await import('../src/furnitureSpace');
const {fixtures}=await import('../src/fixtures');
delete (globalThis as {window?:unknown}).window;
const g=byId.G;
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function walk(id:Id,[[x,y],...points]:Pt[],limits:ReturnType<typeof nav.walkLimits>){
  let p={id,x,y,h:byId[id].ffl};
  assert.ok(nav.standing(byId[id],x,y,limits),`${id} start ${x},${y}`);
  for(const [u,v] of points){
    p=nav.move(p,u-p.x,v-p.y,undefined,limits);
    assert.ok(Math.hypot(p.x-u,p.y-v)<.012,`${id} to ${u},${v} stopped at ${p.x},${p.y}`);
  }
  return p;
}

describe('Sketch · recessed entrance',()=>{
  it('retains both gross areas and measures walls and full stair bays once',()=>{
    assert.ok(eastReference?.eastKitchen&&g.sketch&&!g.eastKitchen);
    const before=groundAreas(eastReference),after=groundAreas(g);
    near(balances.given,2.146);near(balances.recovered,2.1462);near(balances.roomExtension,.2583);near(balances.recessed,2.4054);
    near(after.gross.south-before.gross.south,balances.recovered-balances.given);
    near(after.gross.north-before.gross.north,balances.given+balances.roomExtension-balances.recessed);
    near(before.gross.south,71.8133);near(after.gross.south,71.8135);
    near(before.gross.north,94.5443);near(after.gross.north,94.5432);
    near(before.clear.south,57.9691);near(after.clear.south,58.2787);
    near(before.clear.north,77.246);near(after.clear.north,77.7208);
    near(before.clear.total,135.2151);near(after.clear.total,135.9995);
    for(const wing of ['south','north','total'] as const){
      assert.equal(before.gross[wing].toFixed(2),after.gross[wing].toFixed(2));
      assert.ok(after.clear[wing]>before.clear[wing]);
    }
    near(groundAreas(g,true).clear.north-after.clear.north,.204);
    near(groundAreas(eastReference,true).clear.north-before.clear.north,.338);
    const face=(axis:'x'|'y',v:number,s:number)=>{
      const w=g.walls.find(w=>w.axis===axis&&Math.abs(w.line-v)<1e-6)!;
      return w.line+s*w.t/2;
    };
    near(face('y',9.75,-1)-face('y',6.54,1),3);
    near(face('x',9.705,-1)-face('x',6.305,1),3.15);
    near(face('y',11.86,-1)-face('y',9.75,1),1.89);
    near(10.83-face('x',9.705,1),1);
    assert.ok(!g.walls.some(w=>w.gaps.some(g=>g.leaf==='concealed')));
  });
  it('fits the 158 cm door, bench settings, three stools and both dining sets',()=>{
    assert.equal(startComparison?.name,'North approach');assert.equal(d.eastCabinets,false);assert.equal(d.worktopWindow,244);
    assert.equal(d.southDining,'entry');assert.equal(d.northSeats,8);assert.equal(diningRects(d).length,9);
    const island=g.items.find(isGardenIsland)!;
    assert.equal(islandSeats(island).length,3);
    const top=footprint(island),runs=g.items.filter(q=>q.k==='kitchen'&&q.fit!=='sink-niche').map(footprint);
    near(top.x-runs[0].X,1);near(top.y-runs[1].Y,.99);
    const pieces=piecesFor(g,d),table=pieces.find(p=>p.key===northSet)!.item;
    near(table.w,2.06);near(table.d,.90);near(footprint(table).y-top.Y,.97);
    near(Math.min(...chairRects(d).map(r=>r.y))-top.Y,.65);
    for(const c of northChairs(8,false)){
      const a=c.a*Math.PI/180;
      assert.ok(c.x*Math.sin(a)-c.y*Math.cos(a)<0,'Seat should face the dining table');
    }
    assert.equal(groundWing({x:7.81,y:6.64}),'North');assert.equal(groundWing(southTable(d)),'South');
    for(const p of pieces)assert.ok(!placementTest(g,{...d,office:'office'},p)(p.item),p.label);
    const front=frontEntrance(g,d)!;assert.equal(front.wall.axis,'x');assert.equal(front.limit,169);
    near(front.gap!.w,1.58);near(front.gap!.at,10.07);near(front.gap!.h,2.95);
    assert.equal(porchSide(front.wall,front.gap!).sign,-1);
    const {main}=doorLeaves(front.gap!,front.anchor,d);
    assert.ok(main.hand===-1&&front.wall.line+main.width<9.65);
    const units=g.items.filter(i=>northEntry(g,i));
    for(const entryDepth of entryDepths)for(const entryBench of ['door','after'] as const)
      for(const entryStorage of ['all','bench-plus','bench'] as const){
        const storage=withEntry(g,{...d,entryDepth,entryBench,entryStorage,entryEnd:'oak'},units);
        assert.equal(storage.length,2);
        for(const {item} of storage){
          const r=footprint(item);near(r.X,11.75);near(r.x,11.75-entryDepth/100);
          assert.ok(r.y>=9.65-1e-6&&r.Y<=12.29+1e-6);
        }
        assert.ok(footprint(storage[0].item).Y<=footprint(storage[1].item).y+1e-6);
      }
    const params=new URLSearchParams();
    writeDesign(params,{...d,southDining:'west'},'sketch');assert.equal(readDesign(params,'sketch').southDining,'west');
    writeDesign(params,d,'sketch');assert.ok(!params.has('southDining'));assert.equal(readDesign(params).southDining,'west');
    writeNorthDining(params,{...d,northTable:[2.47,14.48]},'sketch');
    assert.deepEqual(readNorthDining(params,'sketch').northTable,[2.47,14.48]);
  });
  it('clears the swing of each ground door, including the bath opening into the lobby',()=>{
    for(const design of [{...d,...defaultFrontDoor},d,{...d,doorWidth:130,doorHalf:39}]){
      const walls=visibleWalls(g,design.glazing,design),front=frontEntrance(g,design)!;
      const items=withEntry(g,design).map(e=>e.item).filter(i=>i.k!=='rug'&&i.k!=='art').map(footprint);
      const leaves=walls.flatMap(w=>w.gaps.filter(q=>q.leaf).map(q=>({w,q})));
      assert.equal(leaves.length,5);
      for(const {w,q} of leaves){
        const side=q.swingSide??1,{lo,hi}=doorSpan(q);
        const {hinge,width,hand}=q.id==='G11'?doorLeaves(q,front.anchor,front.design).main:
          q.leaf==='entrance'?{hinge:q.at+.045,width:q.w-.09,hand:1}:{hinge:lo,width:hi-lo,hand:1};
        const line=w.line+(q.leaf==='entrance'?0:side*.023);
        const hard=[...items,...walls.filter(other=>other!==w).map(v=>wallRect(v,v.lo,v.hi))];
        // In the hinge's coordinate frame the swept area is a quarter disc.
        for(const r of hard){
          const [a,b,c,e]=w.axis==='x'?[r.x,r.X,r.y,r.Y]:[r.y,r.Y,r.x,r.X];
          const u=hand>0?a-hinge:hinge-b,v=side>0?c-line:line-e;
          if(u+b-a<=-.025||v+e-c<=-.025)continue;
          assert.ok(Math.hypot(Math.max(u,0),Math.max(v,0))>=width+.025,`${q.id??q.at} swings into ${JSON.stringify(r)}`);
        }
      }
    }
  });
  it('keeps the newly turned flights clear and joins them to corridors in both directions',()=>{
    const shaft=nav.stairs.filter(s=>s.guards);
    assert.equal(shaft.length,3);
    for(const s of shaft){
      const [r]=s.holes;
      near(r.x,4.27);near(r.X,s.lower==='B'?7.15:7.65);near(r.y,10.83);near(r.Y,12.87);
      assert.ok(s.steps.every(t=>!t.v[1]));assert.equal(s.guards![0].line.length,4);
      const above=shaft.find(a=>a.lower===s.upper);
      if(above)for(const t of s.steps)for(const u of above.steps){
        const a=t.r,b=u.r;
        if(Math.min(a.X,b.X)-Math.max(a.x,b.x)>1e-6&&Math.min(a.Y,b.Y)-Math.max(a.y,b.y)>1e-6)
          assert.ok(nav.soffit(above,u)-t.h>=2.10,`${s.lower} stair headroom at ${t.n}`);
      }
      for(const l of [byId[s.lower],byId[s.upper]])for(const w of l.walls){
        const b=wallRect(w,w.lo,w.hi);
        assert.ok(b.x>=r.X-1e-6||b.X<=r.x+1e-6||b.y+l.offset[1]>=r.Y-1e-6||b.Y+l.offset[1]<=r.y+1e-6,`${l.id} shaft`);
      }
    }
    for(const office of ['bridge','office'] as const)for(const openWest of [true,false]){
      const setup={...d,office,openWest},limits=nav.walkLimits(setup);
      const west=visibleWalls(g,'plan',setup).some(w=>w.axis==='y'&&w.line===4.22&&w.hi>12);
      assert.equal(west,!openWest);
      for(const l of Object.values(layouts[office])){
        for(const s of l.stops)assert.ok(nav.standing(l,s.pos[0]+l.offset[0],s.pos[1]+l.offset[1],limits),s.name);
        const {spots,slots}=fixtures(l);
        for(const r of nav.ceilingHoles(l))for(const {at} of [...spots,...slots])assert.ok(!inside(r,...at),`${l.id} light ${at}`);
      }
      for(const s of nav.stairs)for(const reverse of [false,true]){
        const path=reverse?[...s.path].reverse():s.path,to=reverse?s.lower:s.upper;
        const beyond=([x,y]:Pt,[X,Y]:Pt):Pt=>[x+.24*Math.sign(x-X),y+.24*Math.sign(y-Y)];
        const end=walk(reverse?s.upper:s.lower,[beyond(path[0],path[1]),...path,beyond(path.at(-1)!,path.at(-2)!)],limits);
        assert.equal(end.id,to);near(end.h,byId[to].ffl);
      }
      walk('B',[[7.7,11.28],[7.7,13.45],[5.87,13.45],[3.62,13.16],[3.62,12.18],[2.77,12.18],[1.68,12.18],[1.68,10.59],[2.63,10.59]],limits);
      walk('B',[[12.44,11.2],[10.1,11.2],[9.4,11.32],[9.14,12.58],[9.14,14.29]],limits);
      walk('F',[[8.15,11.28],[8.15,13.46],[5.78,13.46],[4.77,13.46],[3.04,13.46]],limits);
      walk('A',[[8.25,12.42],[8.25,11.43],[8.25,9.83],[7.84,10.01],[5.73,10.01]],limits);
      walk('A',[[8.25,12.42],[8.25,13.37],[3.23,13.37]],limits);
    }
  });
  it('walks in from parking, reaches both gardens and wet rooms and preserves the full separating wall',()=>{
    for(const door of [defaultFrontDoor,d])for(const glazing of ['plan','gap10','panorama'] as const){
      const limits=nav.walkLimits({...d,...door,glazing});
      const go=(path:Pt[])=>walk('G',path,limits);
      go([[11.14,-4.55],[11.14,3.68],[11.14,8.95],[10.53,9.57],[10.53,10.29],[8.15,10.29],[7.90,10.30],[7.90,8.91],[7.75,7.18]]);
      go([[7.92,10.3],[6.18,10.3],[4.74,10.32]]);
      go([[10.42,10.32],[8.14,10.32],[8.14,11.28],[8.14,13.90],[6.50,14.50],[6.49,17.95]]);
      go([[8.14,13.90],[5,14.27],[4.05,13.62],[3.59,13.38],[1.30,13.38],[1.30,10.57],[3.73,10.57]]);
      go([[11.14,3.68],[9.02,3.68],[9.02,4.96],[9.02,3.68],[7.14,3.68],[7.14,4.02]]);
      go([[9.02,3.68],[5.58,3.68],[5.58,5.12],[5.15,5.12],[5.15,7.04],[3.43,7.04]]);
      go([[5.49,3.68],[5.49,4.86],[1.96,4.86],[1.96,2.40]]);
      go([[9.02,3.68],[8.9,2.2]]);
      for(let x=.15;x<9.86;x+=.03)assert.ok(!nav.clearAt(x,x<6.54?9.32:6.305,g.ffl,limits));
      for(let y=6.305;y<9.32;y+=.03)assert.ok(!nav.clearAt(6.54,y,g.ffl,limits));
    }
  });
});
