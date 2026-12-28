import { mainServiceVoid,pools,rearLawn,rect,sillOf,site,southLawns,wallRect } from '../plan';
import type { DoorKind,Id,Item,Level,Rect } from '../plan';
import { mainPlan } from '../plans';
import type { designSettings } from '../options';
import { byId,levels } from '../levels';
import { visibleWalls } from '../gardenDesign';
import { floorHoles,landingGuards,stairs } from '../navigation';
import { withFurniture,type Arrangement } from '../furniture';
import { vault } from '../roof';
import { driveway } from '../parking';
import { southWalls } from '../south';
import { yardFacts,yardGrounds,yardPlan } from '../yardPlans';
import type { Factors } from './assumptions';
import { area,bayLine,clip,covers,cuts,frontHouse,grow,outline,partyLine,plus,sideAt,size,split,times,total,world,type Side,type Split } from './geometry';

export type Design=ReturnType<typeof designSettings>&Arrangement;
export type Element='basementOuter'|'basementInner'|'wells'|'safe'|'ground'|'first'|'attic';
export interface Opening {level:Id;side:Side;id:string;kind:'vitrine'|'window'|'small'|'safe';w:number;h:number;sill:number}
export interface Door {level:Id;side:Side;leaf:DoorKind;w:number;h:number}
interface Concrete {volume:Split;form:Split;oneSided:Split}
export interface Basin {w:number;d:number}
const concrete=():Concrete=>({volume:split(),form:split(),oneSided:split()});

// Wall colours on 26-20 Main: 20 cm and 25-30 cm are concrete, 22 cm is block, 10 cm is a partition.
export function wallKind(level:Id,t:number):'concrete'|'block'|'partition'{
  if(level==='B')return t>.12&&t!==.16?'concrete':'partition';
  if(t<.175)return 'partition';
  return t>.205&&t<.245||t>.45?'block':'concrete';
}
// Room side of the mamad, up to the centre lines of its walls.
export const safeRoom=mainPlan?rect(8.54,7.045,11.74,10.47):rect(8.70,7.045,11.86,10.445);
const safeWindow='G10';

const count=(sides:readonly Side[])=>split(sides.filter(s=>s==='N').length,sides.filter(s=>s==='S').length);
const polyline=(line:readonly (readonly number[])[])=>line.slice(1).reduce((sum,p,j)=>sum+Math.hypot(...p.map((v,k)=>v-line[j][k])),0);

export function takeoff(design:Design,f:Factors){
  const {B,G,F,A}=byId,roof=vault(A);
  const storey:Record<Id,number>={B:G.ffl-B.ffl-f.slab,G:F.ffl-G.ffl-f.slab,F:A.ffl-F.ffl-f.slab,A:A.clear};
  const elements=Object.fromEntries((['basementOuter','basementInner','wells','safe','ground','first','attic'] as const)
    .map(k=>[k,concrete()])) as Record<Element,Concrete>;
  const per=()=>Object.fromEntries(levels.map(l=>[l.id,split()])) as Record<Id,Split>;
  const block=per(),blockRun=per(),partition=per(),plaster=per(),tiles=per(),skirting=per(),facade=per(),guards=per();
  const soilFace=split(),wellFace=split(),joint=split(),safeFace=split();
  const openings:Opening[]=[],doors:Door[]=[];
  let lightSafeWall=0;

  for(const l of levels){
    const [ox,oy]=l.offset,at=(rs:readonly Rect[])=>rs.map(r=>world(l,r));
    const floor=at(l.floor),deck=at(l.deck),wet=at(l.wet),open=l.id==='B'?[]:at(l.raw);
    const zone=(x:number,y:number)=>covers(open,x,y)?'out':covers(floor,x,y)?'in':x<0?'joint':
      l.id!=='B'?'out':covers(deck,x,y)?'well':'soil';
    for(const w of visibleWalls(l,design.glazing,design)){
      const along=w.axis==='x',move=along?ox:oy,line=w.line+(along?oy:ox),lo=w.lo+move,hi=w.hi+move;
      const near=(d:number,m:number)=>along?[m,line+d] as const:[line+d,m] as const;
      const marks=cuts([lo,hi,...w.gaps.flatMap(g=>[g.at+move,g.at+g.w+move]),...(l.id==='A'&&along?[roof.ridge]:[]),
        ...[...floor,...deck,...wet,...open,...frontHouse,safeRoom].flatMap(r=>along?[r.x,r.X]:[r.y,r.Y])]
        .filter(v=>v>=lo&&v<=hi));
      if(w.guard){
        for(let j=1;j<marks.length;j++)guards[l.id][sideAt(...near(0,(marks[j]+marks[j-1])/2))]+=marks[j]-marks[j-1];
        continue;
      }
      const kind=wallKind(l.id,w.t),reach=w.t/2+.07;
      for(let j=1;j<marks.length;j++){
        const p=marks[j-1],q=marks[j],run=q-p,m=(p+q)/2;
        const faces=[-reach,reach].map(d=>{
          const [x,y]=near(d,m);
          return {zone:zone(x,y),side:sideAt(x,y),wet:covers(wet,x,y),safe:l.id==='G'&&covers([safeRoom],x,y)};
        });
        const rooms=faces.filter(v=>v.zone==='in'),owners=(rooms.length?rooms:faces.filter(v=>v.zone==='well')).map(v=>v.side);
        if(!owners.length)owners.push(faces[0].side);
        const share=(q:Split,v:number)=>{for(const s of owners)q[s]+=v/owners.length;};
        const height=w.height??(l.id==='A'?(along?roof.soffit(p)+roof.soffit(q):2*roof.soffit(line))/2:
          rooms.length?storey[l.id]:G.ffl-B.ffl+.20);
        const gap=w.gaps.find(g=>m>g.at+move&&m<g.at+g.w+move),sill=gap?sillOf(gap):0;
        const hole=gap?Math.max(0,Math.min(gap.h,height-sill)):0,solid=run*(height-hole);
        const safe=faces.some(v=>v.safe);
        if(safe||kind==='concrete'){
          const e=elements[safe?'safe':l.id==='G'?'ground':l.id==='F'?'first':l.id==='A'?'attic':
            rooms.length===2?'basementInner':rooms.length?'basementOuter':'wells'];
          // The drawing shows a light partition on one side of the mamad; a certified room needs concrete all round.
          if(safe&&kind==='partition')lightSafeWall+=run;
          share(e.volume,solid*(safe?Math.max(w.t,.20):w.t));
          if(faces.some(v=>v.zone==='joint'))share(e.oneSided,solid);
          else share(e.form,2*solid);
        }else{
          share(kind==='block'?block[l.id]:partition[l.id],solid);
          if(kind==='block')share(blockRun[l.id],run);
        }
        for(const v of faces){
          if(v.zone==='in'){
            const tiled=v.wet?Math.max(0,Math.min(height,f.tileHeight)-Math.min(hole,f.tileHeight))*run:0;
            tiles[l.id][v.side]+=tiled;plaster[l.id][v.side]+=solid-tiled;
            if(v.safe)safeFace[v.side]+=solid;
            if(!v.wet&&!(gap&&sill<.1))skirting[l.id][v.side]+=run;
          }else if(v.zone==='out')facade[l.id][v.side]+=solid;
          else if(v.zone==='well')wellFace[v.side]+=solid;
          else if(v.zone==='joint')joint[owners[0]]+=run*height;
          else soilFace[v.side]+=run*(height+f.raft);
        }
      }
      for(const g of w.gaps){
        const m=g.at+g.w/2+move,inner=[-reach,reach].map(d=>near(d,m)).find(([x,y])=>zone(x,y)==='in');
        const side=sideAt(...(inner??near(0,m)));
        if(g.leaf)doors.push({level:l.id,side,leaf:g.leaf,w:g.w,h:g.h});
        else if(g.id)openings.push({level:l.id,side,id:g.id,w:g.w,h:g.h,sill:sillOf(g),
          kind:g.id===safeWindow&&l.id==='G'?'safe':g.w*g.h<=1.05?'small':sillOf(g)<.1&&g.w>=1.8?'vitrine':'window'});
      }
    }
  }

  // Floors. Main's drawn slabs are the outer outlines, including the walls.
  const slabs=(l:Level)=>l.floor.map(r=>world(l,r)),holes=(l:Level)=>floorHoles(l).map(r=>world(l,r));
  const voids=mainPlan?[world(A,mainServiceVoid)]:A.raw.map(r=>world(A,r));
  const wallsOf=(l:Level)=>l.walls.filter(w=>!w.guard).map(w=>world(l,wallRect(w,w.lo,w.hi)));
  const levelAreas=Object.fromEntries(levels.map(l=>{
    const outside=l.id==='B'?[]:l.raw.map(r=>world(l,r));
    const wet=area(l.wet.map(r=>world(l,r)),wallsOf(l)),net=area(slabs(l),[...holes(l),...outside,...wallsOf(l)]);
    return [l.id,{gross:area(slabs(l),l.id==='A'?voids:[]),net,wet:l.id==='B'?split():wet,dry:l.id==='B'?net:plus(net,times(wet,-1))}];
  })) as Record<Id,{gross:Split;net:Split;wet:Split;dry:Split}>;
  const terraces=area(A.deck.map(r=>world(A,r)),[...slabs(A),...holes(A)]);
  const balcony=area(F.raw.map(r=>world(F,r)));
  const slab={
    G:area(slabs(B),holes(G)),F:area(slabs(F),holes(F)),A:area(slabs(F),[...holes(A),...voids]),
  };
  const basementRoof=area(slabs(B),slabs(G)),overhang=area(slabs(F),slabs(G));

  // Basement excavation.
  const basement=[...slabs(B),...B.deck.map(r=>world(B,r)),...wallsOf(B)],raft=area(basement),wells=area(B.deck.map(r=>world(B,r)));
  const plot=rect(0,site.front,site.plotWidth,site.yardEnd),plotArea=size(plot);
  const pitArea=area(basement.map(r=>clip(grow(r,f.workspace),grow(plot,-.30))),[rect(-9,-90,0,90)]);
  const depth=-B.ffl+.10+f.raft+f.lean+f.subbase-f.ground;
  const dig=times(pitArea,depth*(1+f.slope/100)),backfill=plus(dig,times(raft,-depth));
  // Too close to the east boundary for an open slope.
  const shoring=split(),rows=cuts([...basement.flatMap(r=>[r.y,r.Y]),bayLine]);
  for(let j=1;j<rows.length;j++){
    const y=(rows[j-1]+rows[j])/2,edge=Math.max(...basement.filter(r=>y>r.y&&y<r.Y).map(r=>r.X));
    if(site.plotWidth-edge<depth*.7)shoring[sideAt(edge,y)]+=rows[j]-rows[j-1];
  }
  for(const s of ['N','S'] as const)if(shoring[s])shoring[s]+=3;
  const neighbour=split(Math.max(...basement.map(r=>r.Y))-partyLine,partyLine-Math.min(...basement.map(r=>r.y)));

  // Stairs.
  const flights=stairs.filter(s=>s.steps.length).map(s=>{
    const c=s.steps[0].r,side=sideAt((c.x+c.X)/2,(c.y+c.Y)/2),scheduled=byId[s.lower].main;
    const risers=s.steps.reduce((n,t)=>Math.max(n,t.n),0)+(scheduled?1:0),rise=(byId[s.upper].ffl-byId[s.lower].ffl)/risers;
    let volume=0,form=0,treads=0,landing=0;
    for(const t of s.steps){
      const going=Math.abs(t.v[0])>Math.abs(t.v[1])?t.r.X-t.r.x:t.r.Y-t.r.y,slope=Math.hypot(going,rise)/going;
      if(t.v[0]||t.v[1]){volume+=size(t.r)*(f.stairWaist*slope+rise/2);form+=size(t.r)*slope;treads++;}
      else{const part=size(t.r)/(t.triangle?2:1);volume+=part*.18;form+=part;landing+=part;}
    }
    return {side,lower:s.lower,upper:s.upper,w:s.w,risers,treads,landing,volume,form:(form+risers*s.w*rise)*1.12,
      rail:(s.guards??[]).reduce((sum,g)=>sum+polyline(g.line),0)||s.steps.length*.32};
  });
  const perFlight=(value:(s:typeof flights[number])=>number)=>
    split(...(['N','S'] as const).map(side=>flights.filter(s=>s.side===side).reduce((sum,s)=>sum+value(s),0)));
  const edges=split();
  for(const l of levels)for(const r of landingGuards[l.id]??[])edges[sideAt((r.x+r.X)/2,(r.y+r.Y)/2)]+=Math.max(r.X-r.x,r.Y-r.y);

  // Tiled roof. Lengths are split where the party walls meet the eaves.
  const {eaves,overhang:verge,grade}=roof,cover=world(A,rect(eaves[0],roof.r.y-verge,eaves[1],roof.r.Y+verge));
  const eave=split(2*cover.Y-partyLine-bayLine,partyLine+bayLine-2*cover.y);
  const tiled=times(area([cover],voids),grade);

  // Fittings follow the furniture in the design, without deleted pieces.
  const pieces=levels.flatMap(l=>withFurniture(l,design).filter(i=>!i.deleted)
    .map(i=>({level:l.id,k:i.k,i,side:sideAt(i.x+l.offset[0],i.y+l.offset[1])})));
  const have=(...kinds:Item['k'][])=>pieces.filter(p=>kinds.includes(p.k));
  const number=(...kinds:Item['k'][])=>count(have(...kinds).map(p=>p.side));
  const width=(...kinds:Item['k'][])=>have(...kinds).reduce((q,p)=>{q[p.side]+=p.i.w*(p.i.editScale??1);return q;},split());
  const showers=have('shower').reduce((q,p)=>{q[p.side]+=(p.i.w+p.i.d)*.75*(p.i.editScale??1);return q;},split());

  // Yard. The driveway serves both houses; the side path belongs to the garden house.
  // Main's rear garden follows the layout chosen in the Garden panel.
  const rear=mainPlan?yardPlan(design.yard):undefined,facts=rear&&yardFacts(rear.id),basin=(r:Rect):Basin=>({w:r.X-r.x,d:r.Y-r.y});
  const built=slabs(G),lawns=[...southLawns,...(rearLawn?[rearLawn]:[])],pool=pools[pools.length-1];
  const covered=[...built,...lawns,...pools,...(rear?yardGrounds:[]),...B.deck.map(r=>world(B,r))],lane=total(area([driveway],covered))/2;
  const paving=area(G.deck.map(r=>clip(r,plot)),[...covered,driveway],[rect(-60,-60,11.89,bayLine)]);
  const garden=southWalls.reduce((sum,r)=>sum+Math.max(r.X-r.x,r.Y-r.y),0);

  return {
    storey,elements,block,blockRun,partition,plaster,tiles,skirting,facade,guards,soilFace,wellFace,joint,safeFace,openings,doors,lightSafeWall,
    levels:levelAreas,terraces,balcony,slab,basementRoof,overhang,raft,raftEdge:outline(basement),wells,wellCount:B.deck.length,depth,dig,backfill,pitArea,shoring,neighbour,
    gross:plus(...levels.map(l=>levelAreas[l.id].gross)),
    footprint:area(built),plotArea,
    stairs:{flights,volume:perFlight(s=>s.volume),form:perFlight(s=>s.form),treads:perFlight(s=>s.treads),
      landing:perFlight(s=>s.landing),rail:plus(perFlight(s=>s.rail),edges),width:flights[0]?.w??.9},
    roof:{area:tiled,eave,ridge:split(cover.Y-partyLine,partyLine-cover.y),verge:split((eaves[1]-eaves[0])*grade,(eaves[1]-eaves[0])*grade)},
    slabEdge:{G:outline(slabs(B)),F:outline(slabs(F)),A:outline(slabs(F))},
    safe:{w:3,d:3.15,area:size(safeRoom)},
    fittings:{toilet:number('toilet'),vanity:number('vanity'),vanityWidth:width('vanity'),shower:number('shower'),showerGlass:showers,
      kitchen:width('kitchen'),fridge:number('fridge'),fridgeWidth:width('fridge'),island:number('island'),islandWidth:width('island'),
      closet:width('closet','entryCloset'),media:number('media')},
    yard:{green:plus(area(lawns),split(facts?facts.lawn+facts.planting:0)),parking:split(lane,lane),paving:plus(paving,split(facts?.paving??0)),deck:split(facts?.deck??0),
      pools:{N:rear?.pool&&basin(rear.pool.water),S:basin(pool)} as {N?:Basin;S:Basin},streetWall:garden,
      fence:split(site.plotWidth+site.yardEnd-16.16,0),oldWall:split(site.yardEnd-bayLine,0),trees:3},
  };
}
export type Takeoff=ReturnType<typeof takeoff>;
