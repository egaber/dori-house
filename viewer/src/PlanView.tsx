import { memo, useId, useRef } from 'react';
import type { MouseEvent } from 'react';
import { NorthDiningMark } from './DiningPanel';
import { ParkingMarks } from './ParkingPanel';
import { driveway,type Parking } from './parking';
import type { NorthDiningDesign } from './northDining';
import { levels,byId,bridgeDeck,bridgeGuard } from './levels';
import { cinemaScreen,eastGlass,type Projection } from './cinemaDesign';
import { centralCrossing,centralHearth,tvTop,type CentralDesign } from './centralDesign';
import { eastKitchenGlass,pantry,refrigerator,withEastKitchen,worktopSpan } from './eastKitchen';
import { westOpen,westWallFor,westRimFor } from './switchback';
import { approach,landing } from './sketchStudy';
import { roofOrigin,roofStyle,type RoofFloor } from './roofFloor';
import { stairs,basementFlight,windowTreads,ceilingSupport,landingGuards } from './navigation';
import { stairKey } from './stairEdits';
import { catalog } from './catalog';
import type { Point3 } from './batch';
import type { Stair,Step } from './navigation';
import { basementAccess } from './stairAccess';
import { flightLines } from './stairRails';
import { withEntry,wardrobePanels } from './entry';
import { northSeat,livingStop,type LivingDesign } from './living';
import { movable,moves,northDiningAt,pieceKey,southSet,southTable,withFurniture,type Arrangement } from './furniture';
import { PieceMark,pieceTransform } from './PieceMark';
import { LivingSeat } from './LivingPanel';
import { entryProjection,mainEntry } from './homeDesign';
import type { EntryDesign } from './homeDesign';
import { pergolaLayout,type PergolaDesign } from './pergolaDesign';
import { frontBody,frontEntrance,hobZones,islandSeats,islandLayout,isGardenRun,isGardenWall,visibleWalls,wallFit,tallBay } from './gardenDesign';
import { defaultFrontDoor,isFrontGap } from './frontDoor';
import { FrontDoorPlan } from './FrontDoorPanel';
import { FootprintChanges } from './AreaComparison';
import { IvyMarks,TreeMark,YardMarks } from './YardMarks';
import { yardPlan } from './yardPlans';
import { defaultGarden,frontTrees,greenOn,rearTrees,type GardenChoice } from './gardenChoices';
import { gardenFaces,wellFaces } from './gardenWalls';
import type { GardenDesign,GroundOptions } from './gardenDesign';
import { wallParts,wallRect,doorSpan,footprint,placedRect,mainWells,pools,southLawns,wardrobeFront,installed,inside } from './plan';
import { apron,bins,diningChairs,driveGate,drivePaving,foyer,gardenGate,outdoorFit,shoeBench,southBeds,southSeating,southWalls,tableDiameter } from './south';
import type { Level,Pt,Rect,Wall,Gap } from './plan';
import { isAddedItem,structureRevision } from './structure';

const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});
export function DeviceMarks({l}:{l:Level}){
  const devices=l.items.filter(installed).filter(i=>!i.deleted&&i.k!=='gypsum');
  if(!devices.length)return null;
  const support=ceilingSupport(l);
  return <g className="deviceMarks">{devices.map(i=>{
    const outlet=i.k==='outlet',missing=!outlet&&!support.some(r=>inside(r,i.x,i.y));
    return <g key={pieceKey(l,i)} data-device={i.k} transform={pieceTransform(i)} stroke={missing?'var(--cp-danger)':'var(--cp-accent)'}
      strokeWidth=".035" fill="var(--cp-bg-elevated)">
      <title>{catalog[i.k].name}{i.mountCm?` · ${i.mountCm} cm`:''}{missing?' · No ceiling here':''}</title>
      {outlet?<path d="M-.14 0H.14V-.09A.14 .14 0 0 0 -.14 -.09Z M-.05 0V-.12M.05 0V-.12"/>:<circle r=".165"/>}
      {i.k==='downlight'&&<path d="M-.11 -.11L.11 .11M.11 -.11L-.11 .11"/>}
      {i.k==='speaker'&&<circle r=".088"/>}
      {i.k==='pendant'&&<path d="M0 -.095L.095 0 0 .095 -.095 0Z" fill="var(--cp-accent)"/>}
    </g>;
  })}</g>;
}
function GypsumMarks({l}:{l:Level}){
  const clip=useId(),zones=l.items.filter(i=>i.k==='gypsum'&&!i.deleted);
  if(!zones.length)return null;
  return <g>
    <defs><clipPath id={clip}>{ceilingSupport(l).map((r,j)=><rect key={j} {...box(r)}/>)}</clipPath></defs>
    <g clipPath={`url(#${clip})`}>{zones.map(i=>i.k==='gypsum'&&
      <rect key={pieceKey(l,i)} data-gypsum={i.mountCm} {...box(footprint(i))} fill="var(--cp-accent-soft)" stroke="var(--cp-accent)" strokeWidth=".035" strokeDasharray=".14 .09">
        <title>Gypsum · {i.mountCm} cm drop</title>
      </rect>)}</g>
  </g>;
}
function InteriorDoor({w,g}:{w:Wall;g:Gap}){
  const {lo,hi}=doorSpan(g),alongX=w.axis==='x',side=(g.swingSide??1)*(alongX?1:-1);
  const pair=g.leaf==='country',office=g.leaf==='belgian',radius=(hi-lo)/(pair?2:1);
  return <>
    <title>{pair?'Primary suite double doors':office?'Glazed office door':'White interior door'} · {g.h.toFixed(2)} m</title>
    {office&&<>
      <rect {...box(wallRect(w,g.at,lo,.048))} className="window"/>
      <rect {...box(wallRect(w,hi,g.at+g.w,.048))} className="window"/>
    </>}
    <g transform={`translate(${alongX?lo:w.line} ${alongX?w.line:lo}) rotate(${alongX?0:90}) scale(1 ${side})`}>
      {(pair?[1,-1]:[1]).map(hand=><g key={hand} transform={hand===1?undefined:`translate(${hi-lo} 0) scale(-1 1)`}>
        <path stroke="var(--cp-text-muted)" strokeWidth=".042" d={`M0 0V${radius}`}/>
        <path className="treadOver" d={`M${radius} 0A${radius} ${radius} 0 0 1 0 ${radius}`}/>
      </g>)}
    </g>
  </>;
}
function Tread({t,style,counted}:{t:Step;style:string;counted?:boolean}){
  const props={className:style,'data-window-tread':counted?t.n:undefined};
  return t.triangle?<polygon {...props} points={t.triangle.map(p=>p.join(',')).join(' ')}/>:<rect {...props} {...box(t.r)}/>;
}
// The sheet cuts each ascent on its eastward run, after different treads on 01.
function mainCut(s:Stair){
  const n=s.lower==='B'?10:s.lower==='G'?6:s.railSide===1?8:7;
  return s.steps[n-1];
}
function StairArrow({from:[x,y],to,label,mini,cut}:{from:Pt;to:Pt;label:string;mini:boolean;cut?:Step}){
  const dx=Math.sign(to[0]-x),dy=Math.sign(to[1]-y);
  // Keep the south stair labels below the arrows but between the dashed attic nosings.
  const gap=byId.G.main&&dy>0?.25:.34;
  return <>
    {cut?<path className="descentArrow" d={`M${x} ${y}V${(cut.r.y+cut.r.Y)/2}H${cut.r.X}m-.21 .21l.21 -.21-.21 -.21`}/>:
      <path className="descentArrow" transform={`translate(${x} ${y}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`} d="M0 0H.83m-.21 .21L.83 0 .62 -.21"/>}
    {!mini&&<text className="descentLabel" transform={`translate(${x-dx*gap} ${y-dy*gap}) scale(1 -1)`} textAnchor="middle">{label}</text>}
  </>;
}
function StairDown({s,mini}:{s:Stair;mini:boolean}){
  const clip=useId(),main=byId[s.upper].main,winding=s===basementFlight&&windowTreads.length>0;
  return <g data-stair-down={`${s.upper}-${s.lower}`}>
    {s.holes.map((r,j)=><rect key={j} {...box(r)} className="treadDown"/>)}
    {main&&<>
      <defs><clipPath id={clip}>{s.holes.map((r,j)=><rect key={j} {...box(r)}/>)}</clipPath></defs>
      <g clipPath={`url(#${clip})`}>{s.steps.map(t=><Tread key={t.n} t={t} style="tread"/>)}</g>
    </>}
    {winding&&windowTreads.map(t=><Tread key={t.n} t={t} style="fiveTreads" counted/>)}
    <StairArrow from={s.path.at(-1)!} to={s.path.at(-2)!} label={winding?`DN · ${basementAccess.count}`:'DN'} mini={mini}/>
  </g>;
}
function StairMarks({l,mini}:{l:Level;mini:boolean}){
  const down=stairs.filter(s=>s.upper===l.id).map(s=><StairDown key={stairKey(s)} s={s} mini={mini}/>);
  const pitch=(line:Point3[],j:number)=><polyline key={j} points={line.map(([x,y])=>`${x} ${y}`).join(' ')}/>;
  return <g transform={`translate(${-l.offset[0]} ${-l.offset[1]})`}>
    {l.main&&down}
    {stairs.filter(s=>s.lower===l.id).map(s=>{
      const cut=l.main?mainCut(s):undefined;
      return <g key={stairKey(s)} data-stair-up={`${s.lower}-${s.upper}`}>
        {s.steps.map((t,j)=>{
          const overhead=cut?t.n>cut.n:t.h>l.ffl+.99;
          return <Tread key={j} t={t} style={overhead?'treadOver':'tread'}/>;
        })}
        {cut&&<StairArrow from={s.path[0]} to={s.path[1]} label="UP" mini={mini} cut={cut}/>}
      </g>;
    })}
    {!l.main&&down}
    {stairs.filter(s=>s.guards&&(s.lower===l.id||l.id==='A'&&s.upper===l.id)).map(s=>{
      const cut=l.main&&s.lower===l.id?mainCut(s):undefined;
      return <g key={stairKey(s)} data-open-stair="" fill="none" stroke="var(--cp-text-muted)" strokeWidth=".035">
        <title>Open centre · stair railing</title>
        {cut&&<g className="treadOver">{flightLines(s).map(pitch)}</g>}
        {flightLines(s,cut?.h).map(pitch)}
      </g>;
    })}
    {l.main&&landingGuards[l.id].map((r,j)=><rect key={j} data-landing-guard="" {...box(r)} className="lowWall"><title>Landing guard</title></rect>)}
  </g>;
}
function DoubleHeight({l,mini}:{l:Level;mini:boolean}){
  if(l.openAbove)return <rect {...box(l.openAbove)} className="treadOver" data-double-height="above"><title>Double height above</title></rect>;
  if(!l.openBelow)return null;
  const {x,y,X,Y}=l.openBelow;
  return <g data-double-height="below">
    <rect {...box(bridgeDeck)} className="fiveTreads"><title>Bedroom bridge</title></rect>
    <rect {...box(l.openBelow)} className="plot"><title>Open to ground floor</title></rect>
    <path d={`M${x} ${y}L${X} ${Y}M${x} ${Y}L${X} ${y}`} className="treadOver"/>
    <rect {...box(bridgeGuard)} className="window"><title>Bridge railing</title></rect>
    {!mini&&<text className="descentLabel" transform={`translate(${(x+X)/2} ${(y+Y)/2+.31}) scale(1 -1)`} textAnchor="middle">OPEN</text>}
  </g>;
}
function RoofJoints({decks,finish}:{decks:Rect[];finish:RoofFloor}){
  const pattern=useId(),s=roofStyle(finish);
  if(s.id==='original')return null;
  const w=s.width/100,h=s.depth/100;
  return <g data-roof-floor={finish}>
    <defs><pattern id={pattern} patternUnits="userSpaceOnUse" width={w} height={h} x={roofOrigin}>
      <path d={s.id==='teak'?`M0 0H${w}`:`M0 ${h}V0H${w}`} fill="none" stroke="var(--cp-border-strong)" strokeWidth=".04"/>
    </pattern></defs>
    {decks.map((r,i)=><rect key={i} {...box(r)} fill={`url(#${pattern})`}><title>{s.label}</title></rect>)}
  </g>;
}
// rev changes when the plan editor edits the level in place, so the memo redraws.
export const Drawing=memo(function Drawing({l,mini,structure=false,stools,glazing,southDining,southSetback,roofFloor,parking,yard=defaultGarden.yard,trees=defaultGarden.trees,greenWalls=defaultGarden.greenWalls,rev:_rev,...entry}:{l:Level;mini:boolean;structure?:boolean;roofFloor:RoofFloor;parking:Parking;rev?:number}&Partial<GardenChoice>&Pick<GardenDesign,'stools'|'glazing'|'southDining'|'southSetback'>&EntryDesign&LivingDesign&Arrangement&GroundOptions){
  const projection=l.id==='G'?entryProjection(entry):undefined;
  const door={...defaultFrontDoor,...entry},front=frontEntrance(l,door);
  const table=southTable({...entry,southDining}),edits=moves(entry);
  const items=withEastKitchen(l,entry,structure?l.items.filter(i=>!movable(i)):withFurniture(l,{...entry,southSetback}));
  const sourceOf=new Map(items.map((i,j)=>[i,structure?i:l.items[j]]));
  return <>
    {l.deck.map((r,j)=><rect key={`d${j}`} {...box(r)} className="plot"/>)}
    {l.central&&<rect {...box(centralCrossing)} className="tread"><title>Paved garden crossing</title></rect>}
    {l.id==='A'&&!mini&&<RoofJoints decks={l.deck} finish={roofFloor}/>}
    {l.id==='G'&&<>
      {southLawns.map((r,j)=><rect key={j} {...box(r)} className="lawn"><title>South lawn</title></rect>)}
      <rect data-prep-apron="" {...box(apron)} className="plot"><title>Outdoor kitchen paving</title></rect>
      {pools.map((r,j)=><rect key={j} {...box(r)} className="yardFeature"><title>{l.main?'South pool · 6.50 × 2.20 m':'South pool · illustrative'}</title></rect>)}
      {drivePaving.map((r,j)=><rect key={j} {...box(r)} className="plot"/>)}
      {l.sketch&&<g data-entry-paving="">
        <rect {...box(approach)} className="plot"/><rect {...box(landing)} className="plot"/>
        <path d="M11.15 5.3V7.65m-.24-.31l.24.31.24-.31" stroke="var(--cp-accent)" strokeWidth=".06" fill="none"/>
      </g>}
      {southWalls.map((r,j)=><rect key={j} {...box(r)} className="lowWall"><title>Courtyard wall</title></rect>)}
      {southBeds.map((r,j)=><rect key={j} {...box(r)} className="screenBed"><title>Tall privacy planting</title></rect>)}
      <YardMarks plan={yardPlan(yard)} trees={rearTrees(yard,trees)}/>
      {frontTrees(trees).map(t=><TreeMark key={t.slot} t={t}/>)}
      {greenOn({greenWalls},'garden')&&<IvyMarks faces={gardenFaces}/>}
      {l.main?<>
        {mainWells.map((r,j)=><g key={j} className="tread">
          <title>Grated lightwell</title><rect {...box(r)}/>
          {!mini&&Array.from({length:Math.floor((r.X-r.x)/.1)},(_,k)=>
            <path key={k} d={`M${r.x+.05+.1*k} ${r.y}V${r.Y}`}/>)}
        </g>)}
        {bins.map((r,j)=><rect key={j} {...box(r)} className="fixture" rx=".06"><title>Refuse bin · 360 L</title></rect>)}
        <ParkingMarks parking={parking}/>
      </>:<>
        <rect data-south-gate="walk" {...box(gardenGate)} className="window"><title>Sliding pedestrian gate</title></rect>
        <rect data-south-gate="drive" {...box(driveGate)} className="window"><title>Double vehicle gate</title></rect>
      </>}
    </>}
    {l.floor.map((r,j)=><rect key={`s${j}`} {...box(r)} className="slab"/>)}
    {l.id==='B'&&greenOn({greenWalls},'wells')&&<IvyMarks faces={wellFaces(l)}/>}
    <DoubleHeight l={l} mini={mini}/>
    {!structure&&l.id==='G'&&!table.deleted&&(l.main?<g data-south-dining={southDining}>
      <PieceMark i={table} id={southSet} label="South dining · six seats"/>
    </g>:<g data-south-dining={southDining} transform={pieceTransform(table)}>
      <title>South dining · Ø {Math.round(tableDiameter*(table.editScale??1)*100)} cm</title>
      {diningChairs.map(c=><rect key={c.a} transform={`translate(${c.x} ${c.y}) rotate(${c.a})`}
        x={-c.w/2} y={-c.d/2} width={c.w} height={c.d} rx=".09" className="fixture"/>)}
      <circle r={tableDiameter/2} className="fixture"/>
    </g>)}
    {[...l.wet,...l.raw].map((r,j)=><rect key={`r${j}`} {...box(r)} className="wet"/>)}
    {!structure&&<GypsumMarks l={l}/>}
    {items.filter(i=>i.k==='rug').map(i=>{
      const base=sourceOf.get(i)??i,id=pieceKey(l,base);
      return (isAddedItem(base)||edits[id])&&<PieceMark key={id} id={id} i={i} label="Rug"/>;
    })}
    {withEntry(l,entry,items).map(({item:i,unit,bench,cubbies},j)=>{
      if(i.deleted||installed(i)||i.k==='rug'||i.k==='art')return null;
      const base=sourceOf.get(i)??i,id=pieceKey(l,base);
      if(i.k==='lamp'||i.k==='desk'||i.k==='dining'||isAddedItem(base)||edits[id]&&movable(base)&&i.k!=='island'&&i.k!=='outdoorKitchen')
        return <PieceMark key={id} id={id} i={i} label={i.k}/>;
      if(northSeat(l,i)&&(i.k==='sofa'||i.k==='entryArmchair'))return <LivingSeat key={j} i={i}/>;
      const r=footprint(i);
      if(i.k==='shoeBench')return <g key={j} data-welcome-seat="" data-shoe-bench="" transform={`translate(${i.x} ${i.y})`}>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} className="fixture"><title>Oak storage bench · 130 × 30 cm</title></rect>
        <rect x={shoeBench.seatX-shoeBench.seatW/2} y={-i.d/2+.018} width={shoeBench.seatW} height={i.d-.036} rx=".06" className="plot"/>
        <circle cx={shoeBench.potX} r=".119" fill="var(--cp-success)"><title>Planter</title></circle>
      </g>;
      if(i.k==='patioSeat')return <g key={j} data-patio-seat="" transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <title>Garden seating</title>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} rx=".055" className="fixture"/>
        <rect x={-i.w/2+.063} y={i.d/2-.20} width={i.w-.126} height=".16" rx=".045" className="plot"/>
      </g>;
      if(i.k==='patioTable')return <ellipse key={j} data-patio-table="" cx={i.x} cy={i.y} rx={i.w/2} ry={i.d/2} className="fixture"><title>Garden table</title></ellipse>;
      if(i.k==='fridge'&&i.fit==='bank')return <g key={j} data-east-bank="" transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <title>Tall cabinets and refrigerator · {i.w.toFixed(2)} × {i.d.toFixed(2)} m</title>
        {[-i.w/2,refrigerator/2].map(x=><rect key={x} x={x} y={-i.d/2} width={pantry} height={i.d} className="fixture"/>)}
        <rect x={-refrigerator/2} y={-i.d/2} width={refrigerator} height={i.d} className="lowWall"/>
        <path d={`M0 ${-i.d/2}v${i.d}`} stroke="var(--cp-text)" strokeWidth=".032"/>
      </g>;
      if(i.k==='fridge'&&i.fit==='recess')return <g key={j} data-south-fridge="">
        <rect {...box(r)} className="fixture"><title>Recessed refrigerator</title></rect>
        <path d={`M${r.x+.05} ${r.y}V${r.Y}M${r.x} ${i.y}h.05`} stroke="var(--cp-text)" strokeWidth=".042"/>
      </g>;
      if(i.k==='island'||i.k==='outdoorKitchen'||(i.k==='kitchen'&&l.id==='G')){
        const outside=i.k==='outdoorKitchen';
        const sink=i.k==='kitchen'&&i.fit!=='return'?wallFit(i,isGardenRun(l,i)):null;
        const fit=outside?outdoorFit:sink;
        const hob=i.k==='island'?(i.fit==='oak'?islandLayout(i).hob:frontBody(i).hob):fit?.hob;
        return <g key={j} data-island={i.k==='island'?i.fit:undefined} data-outdoor-kitchen={outside?'':undefined} transform={pieceTransform(i)}>
          <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} className="fixture"><title>{outside?'Outdoor kitchen · 204 × 62 cm':sink?'Sink wall':
            i.k==='kitchen'?'Kitchen return':i.k==='island'&&i.row?'Three-seat island':'Six-seat island'}</title></rect>
          {sink&&i.k==='kitchen'&&i.integratedFridge&&<rect data-south-fridge="" x={sink.l} y={-i.d/2} width={2*tallBay} height={i.d} className="lowWall"><title>Integrated refrigerator</title></rect>}
          {sink&&i.k==='kitchen'&&i.fit==='sink-niche'&&[sink.l,sink.l+tallBay,sink.workRight,sink.workRight+tallBay].filter(x=>!i.integratedFridge||x>=sink.workRight).map(x=>
            <rect key={x} data-south-tall="" x={x} y={-i.d/2} width={tallBay} height={i.d} className="stoolFoot"><title>60 cm tall cabinet</title></rect>)}
          {i.k==='island'&&islandSeats(i,stools).map((seat,n)=><rect key={n} {...box(seat.bounds)} rx=".13" className="fixture stoolFoot" data-stool={n+1}/>)}
          {fit&&<rect x={fit.sinkX-fit.sinkW/2} y="-.203" width={fit.sinkW} height=".382" rx=".05" className="sinkBowl"><title>Sink</title></rect>}
          {hob&&<g data-hob={outside?'outdoor':sink?'wall':i.k==='island'&&i.fit==='pine'?'south-island':'island'}>
            <rect x={hob.x-hob.w/2} y={hob.y-hob.d/2} width={hob.w} height={hob.d} rx=".025" className="lowWall"/>
            {hobZones(hob).map(({x,y,rad},k)=><circle key={k} cx={x} cy={y} r={rad} stroke="var(--cp-surface)" strokeWidth=".03" fill="none"/>)}
          </g>}
        </g>;
      }
      if(cubbies)return <g key={j} data-entry-end="oak">
        <rect {...box(r)} className="fixture"><title>Open oak cubbies · {Math.round(i.w*100)} × {Math.round(i.d*100)} cm</title></rect>
        <path d={`M${r.x} ${i.y}H${r.X}M${i.x} ${r.y}V${r.Y}`} stroke="var(--cp-accent)" strokeWidth=".04"/>
      </g>;
      if(bench){
        const seat=placedRect(unit,bench.seat),north=mainEntry(l,i);
        return <g key={j} data-welcome-seat="" data-entry-storage={north?entry.entryStorage:undefined} data-entry-bench={north?entry.entryBench:undefined}>
          <rect {...box(r)} className="fixture"><title>Bench unit · {Math.round(i.w*100)} × {Math.round(i.d*100)} cm</title></rect>
          <rect {...box(seat)} className={north?'seatOpening':'plot'}><title>Built-in oak bench</title></rect>
        </g>;
      }
      if(!mini&&l.id==='F'&&i.k==='closet'&&i.style===1)return <g key={j} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} className="fixture"/>
        {wardrobePanels(i.w).map(({span,hand,hinge},k)=><path key={k} className="treadOver" data-wardrobe-swing=""
          transform={`translate(${hinge} ${-i.d/2}) scale(${hand} -1)`} d={`M0 0V${span} M${span} 0A${span} ${span} 0 0 1 0 ${span}`}>
          <title>Wardrobe swing · {Math.round(span*100)} cm</title>
        </path>)}
      </g>;
      if(i.k==='armchair'||i.k==='entryArmchair'||(i.k==='bed'&&i.style===2))return <g key={j} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <title>{i.k==='bed'?'Primary bed':i.k==='entryArmchair'?'Living room armchair':i.style===2?'Pink armchair':'Family armchair'}</title>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} rx=".07" className="fixture"/>
        <rect x={-i.w/2+.06} y={i.d/2-.16} width={i.w-.12} height=".13" rx=".05" className="fixture"/>
      </g>;
      if(i.k==='wallTv')return <rect key={j} {...box(r)} className="lowWall"><title>Wall-mounted TV</title></rect>;
      if(i.k==='nightstand')return <rect key={j} {...box(r)} className="fixture"><title>Oak nightstand</title></rect>;
      if(i.k==='hamper')return <circle key={j} cx={i.x} cy={i.y} r={i.w/2} className="fixture"><title>Laundry basket</title></circle>;
      if(i.k==='sofa'&&southSeating.includes(base))return <rect key={j} data-south-sofa="" {...box(r)} rx=".09" className="fixture"><title>South sofa · {southSetback} cm back</title></rect>;
      if(i.k==='sofa'&&i.style===3&&(l.cinema||l.central||l.sketch))return <g key={j} data-cinema-sofa={l.cinema?'':undefined} data-central-sofa={l.central?'':undefined} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <title>Three-seat sofa · {i.w} × {i.d} m</title>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} rx=".09" className="fixture"/>
        <rect x={-i.w/2+.04} y={i.d/2-.18} width={i.w-.08} height=".15" rx=".05" className="fixture"/>
        {[-1,1].map(hand=><path key={hand} stroke="var(--cp-border-strong)" strokeWidth=".03" d={`M${hand*i.w/6} ${-i.d/2}v${i.d-.18}`}/>)}
      </g>;
      return ['coffee','dining','plant'].includes(i.k)?<ellipse key={j} cx={i.x} cy={i.y} rx={(r.X-r.x)/2} ry={(r.Y-r.y)/2} className="fixture"/>:
        <rect key={j} {...box(r)} rx={i.k==='sofa'||i.k==='bed'?.09:.015} className="fixture"/>;
    })}
    {l.central&&entry.centralTv&&<rect data-central-tv="" {...box(footprint(centralHearth))} className="lowWall">
      <title>TV wall · {centralHearth.w.toFixed(2)} m wide · {Math.round(tvTop(l,entry.tvHeight)*100)} cm high</title>
    </rect>}
    <StairMarks l={l} mini={mini}/>
    {westOpen(l,entry)&&<rect data-west-rail="" {...box(westRimFor(l))} className="window"><title>West stair railing</title></rect>}
    {visibleWalls(l,glazing,door).map((w,j)=><g key={j} data-west-wall={w===westWallFor(l)?'':undefined}>
      {w.guard==='glass'&&<rect data-glass-guard="" {...box(wallRect(w,w.lo,w.hi))} className="window"><title>Clear glass guard · {w.height} m</title></rect>}
      {wallParts(w,l.clear).filter(s=>s.type==='wall'&&(s.bottom===0&&s.top>.09)).map((s,k)=><rect key={k} {...box(s.bounds)} className={s.top<1.6?'lowWall':'wall'}/>)}
      {w.gaps.filter(g=>g.id&&!g.leaf).map(g=>{
        const worktop=l.eastKitchen&&g.id===worktopSpan.id;
        const label=worktop?'Worktop window':g.id===eastGlass||g.id===eastKitchenGlass?'East glazing':g.id;
        return <rect key={g.id} data-kitchen-glass={g.id===eastKitchenGlass?'':undefined}
          data-worktop-window={worktop?'':undefined} data-glass-type={g.glass??'clear'}
          {...box(wallRect(w,g.at,g.at+g.w,.048))} className="window">
          <title>{label} · {g.w.toFixed(2)} × {g.h.toFixed(2)} m{g.glass==='reeded'?' · Reeded':g.glass==='frosted'?' · Frosted':''}</title>
        </rect>;
      })}
      {w.gaps.map(g=>g.slider&&<path key={g.id} data-garden-slider={isGardenWall(l,w)?'':undefined} data-south-slider={!isGardenWall(l,w)?g.id:undefined} stroke="var(--cp-text)" strokeWidth=".048" d={`M${g.slider.lo} ${w.line-.10}H${g.slider.hi}`}><title>Automatic sliding panel</title></path>)}
      {w.gaps.filter(g=>g.leaf).map(g=><g key={g.at} data-door={g.leaf==='concealed'&&projection===0?'interior':g.leaf}>
        {g.leaf==='concealed'&&projection!==0?<><title>{l.id==='F'?'Concealed ensuite door':'Concealed room door'}</title><path className="treadOver" d={`M${g.at} ${wardrobeFront(w,projection)}h${g.w}`}/></>:
          g.leaf==='entrance'?(isFrontGap(g)&&front?<FrontDoorPlan w={w} g={g} anchor={front.anchor} design={front.design}/>:
            <rect {...box(wallRect(w,g.at,g.at+g.w,.086))} className="lowWall"><title>Entrance door</title></rect>):
          <InteriorDoor w={w} g={g}/>}
      </g>)}
    </g>)}
    {!mini&&!structure&&l.stops.map(s=>livingStop(l,s,{...entry,yard})).map((s,j)=><g key={j} transform={`translate(${s.pos[0]} ${s.pos[1]}) scale(1 -1)`}>
      <circle r=".265" className="pin"/><text className="pinText" y=".095" textAnchor="middle">{j+1}</text>
    </g>)}
  </>;
});
function PergolaOutline({design}:{design:PergolaDesign}){
  const {bounds:r,posts,width,depth}=pergolaLayout(design);
  return <g data-pergola={design.pergolaType} fill="var(--cp-accent)">
    <title>North pergola · {width.toFixed(2)} × {depth.toFixed(2)} m</title>
    <rect {...box(r)} fill="var(--cp-highlight)" stroke="var(--cp-accent)" strokeWidth=".05" strokeDasharray=".20 .10"/>
    {posts.map(post=><rect key={post.x} {...box(post)} stroke="var(--cp-accent)" strokeWidth=".04"/>)}
    <text transform={`translate(${(r.x+r.X)/2} ${(r.y+r.Y)/2-.1}) scale(1 -1)`} fontSize=".31" textAnchor="middle">
      {width>=3.6?`${width.toFixed(2)} × ${depth.toFixed(2)} m`:'Pergola'}
    </text>
  </g>;
}
export function PlanView({l,design,mini=false,parkingView=false,compare=false,position,yaw=0,points=[],control,onPoint}:{l:Level;design:GardenDesign&EntryDesign&LivingDesign&PergolaDesign&NorthDiningDesign&Arrangement&CentralDesign&GroundOptions&{roofFloor:RoofFloor;projection:Projection;parking:Parking}&Partial<GardenChoice>;mini?:boolean;parkingView?:boolean;compare?:boolean;position?:Pt;yaw?:number;points?:Pt[];control?:number;onPoint?:(p:Pt)=>void}){
  const ref=useRef<SVGGElement>(null);
  const overlay=compare&&l.sketch&&l.id==='G'&&!mini;
  const siteView=l.id==='G'&&!overlay&&(!mini||(position&&(position[1]>17.1||position[1]<-.6||position[0]>12.9)));
  const parkingMap=mini&&l.id==='G'&&l.main&&(parkingView||position&&position[0]>=driveway.x&&position[1]<=foyer.Y);
  const bounds=parkingMap?[4.5,-7.6,11.7,14.4]:siteView?[-1.3,-29.3,17.6,36.4]:l.id==='A'?[-.94,-14.5,14.4,17.85]:[-1.05,l.id==='B'?-18.55:-17.1,l.id==='B'?15.5:14.6,l.id==='B'?19.6:18.15];
  const dim=control!==undefined?l.dims[control]:undefined;
  const measure=points.length===2?points:dim?[dim.from,dim.to]:null;
  const north=northDiningAt(design);
  function click(e:MouseEvent<SVGSVGElement>){
    if(!onPoint)return;const m=ref.current?.getScreenCTM();if(!m)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());onPoint([p.x,p.y]);
  }
  const visitor=position&&<g transform={`translate(${position[0]} ${position[1]}) rotate(${yaw*180/Math.PI})`}>
    <path className="heading" d="M 0 0 L -.72 1.64 Q 0 1.99 .72 1.64 Z"/>
    <circle r={mini?.39:.23} className="you"/>
  </g>;
  const plan=<svg className={`planDrawing ${mini?'miniDrawing':''}`} aria-label={`${l.name} model plan, sheet-up orientation`} role="img" viewBox={bounds.join(' ')} onClick={click}>
    <g ref={ref} transform="scale(1 -1)">
      <Drawing l={l} mini={mini||!!overlay} rev={structureRevision()} parking={design.parking} yard={design.yard} trees={design.trees} greenWalls={design.greenWalls} furniture={design.furniture} roofFloor={design.roofFloor} stools={design.stools} glazing={design.glazing} southDining={design.southDining} southSetback={design.southSetback}
        northSofa={design.northSofa} chairLayout={design.chairLayout} coffeeGap={design.coffeeGap} centralTv={design.centralTv} tvHeight={design.tvHeight} glazingDrop={design.glazingDrop}
        eastCabinets={design.eastCabinets} eastOffset={design.eastOffset} worktopWindow={design.worktopWindow} openWest={design.openWest}
        entryDepth={design.entryDepth} entryStorage={design.entryStorage} entryBench={design.entryBench} entryEnd={design.entryEnd}
        doorStyle={design.doorStyle} doorLeaf={design.doorLeaf} doorWidth={design.doorWidth} doorHalf={design.doorHalf} doorHeight={design.doorHeight}/>
      {siteView&&design.pergola&&<PergolaOutline design={design}/>}
      {l.id==='G'&&<NorthDiningMark design={north}/>}
      {!mini&&<DeviceMarks l={l}/>}
      {overlay&&<FootprintChanges/>}
      {l.cinema&&<path data-cinema-screen={design.projection} stroke="var(--cp-accent)" strokeWidth=".07" strokeDasharray={design.projection==='up'?'.16 .09':undefined}
        d={`M${cinemaScreen.x} ${cinemaScreen.y-cinemaScreen.width/2}v${cinemaScreen.width}`}>
        <title>Retractable screen · {design.projection==='on'?'projector on':design.projection}</title>
      </path>}
      {measure&&<g className="measureLine">
        <line x1={measure[0][0]} y1={measure[0][1]} x2={measure[1][0]} y2={measure[1][1]}/>
        {measure.map(([x,y],j)=><circle key={j} cx={x} cy={y} r=".12"/>)}
      </g>}
      {points.length===1&&<circle cx={points[0][0]} cy={points[0][1]} r=".15" className="measureDot"/>}
      {!mini&&visitor}
    </g>
    {!mini&&<g transform={`translate(${bounds[0]+.30} ${bounds[1]+bounds[3]-.24})`} className="scaleBar">
      <path d="M0 -.20V0H2V-.20" fill="none" stroke="var(--cp-text)" strokeWidth=".055"/>
      <text x="2.16" y=".02" fill="var(--cp-text)" fontSize=".38">2 m</text>
    </g>}
  </svg>;
  // The small map follows a walk. The visitor has a drawing of his own there, or every step would paint the whole plan again.
  return mini?<div className="miniPlan">{plan}
    <svg className="planDrawing miniDrawing whereabouts" viewBox={bounds.join(' ')} aria-hidden="true"><g transform="scale(1 -1)">{visitor}</g></svg>
  </div>:plan;
}
export const floorTag=(id:string)=>({B:'B1',G:'G',F:'01',A:'02'})[id]??id;
export const elevation=(l:Level)=>`${l.ffl>0?'+':''}${l.ffl.toFixed(2)} m${l.id==='A'&&!l.main?'*':''}`;
export function FloorTabs({current,select}:{current:string;select:(id:Level['id'])=>void}){
  return <div className="floorTabs" aria-label="Drawing level">{levels.map(l=><button key={l.id} aria-pressed={current===l.id} onClick={()=>select(l.id)}>{l.name}</button>)}</div>;
}
