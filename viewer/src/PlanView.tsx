import { memo, useRef } from 'react';
import type { MouseEvent } from 'react';
import { levels,byId,bridgeDeck,bridgeGuard } from './levels';
import { stairs,basementFlight,windowTreads } from './navigation';
import type { Step } from './navigation';
import { basementAccess } from './stairAccess';
import { benchLayout,wardrobePanels } from './entry';
import { frontBody,hobZones,islandSeats,islandLayout,isGardenRun,visibleWalls,wallFit,tallBay } from './gardenDesign';
import type { GardenDesign } from './gardenDesign';
import { wallParts,wallRect,doorSpan,footprint,placedRect,pools,southLawns,wardrobeFront } from './plan';
import { diningChairs,diningLocations,tableDiameter } from './south';
import type { Level,Pt,Rect,Wall,Gap } from './plan';

const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});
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
const Drawing=memo(function Drawing({l,mini,stools,glazing,southDining}:{l:Level;mini:boolean}&Pick<GardenDesign,'stools'|'glazing'|'southDining'>){
  return <>
    {l.deck.map((r,j)=><rect key={`d${j}`} {...box(r)} className="plot"/>)}
    {l.id==='G'&&<>
      {southLawns.map((r,j)=><rect key={j} {...box(r)} className="lawn"><title>South lawn</title></rect>)}
      {pools.map((r,j)=><rect key={j} {...box(r)} className="yardFeature"><title>{j?'South pool · illustrative':'Garden pool'}</title></rect>)}
    </>}
    {l.floor.map((r,j)=><rect key={`s${j}`} {...box(r)} className="slab"/>)}
    <DoubleHeight l={l} mini={mini}/>
    {l.id==='G'&&<g data-south-dining={southDining} transform={`translate(${diningLocations[southDining].join(' ')})`}>
      <title>South dining · Ø 96 cm</title>
      {diningChairs.map(c=><rect key={c.a} transform={`translate(${c.x} ${c.y}) rotate(${c.a})`}
        x={-c.w/2} y={-c.d/2} width={c.w} height={c.d} rx=".09" className="fixture"/>)}
      <circle r={tableDiameter/2} className="fixture"/>
    </g>}
    {[...l.wet,...l.raw].map((r,j)=><rect key={`r${j}`} {...box(r)} className="wet"/>)}
    {l.items.filter(i=>i.k!=='art'&&i.k!=='rug'&&i.k!=='lamp').map((i,j)=>{
      const r=footprint(i);
      if(i.k==='fridge'&&i.fit==='recess')return <g key={j} data-south-fridge="">
        <rect {...box(r)} className="fixture"><title>Recessed refrigerator</title></rect>
        <path d={`M${r.x+.05} ${r.y}V${r.Y}M${r.x} ${i.y}h.05`} stroke="var(--cp-text)" strokeWidth=".042"/>
      </g>;
      if(i.k==='island'||(i.k==='kitchen'&&l.id==='G')){
        const sink=i.k==='kitchen'?wallFit(i,isGardenRun(l,i)):null;
        const hob=i.k==='island'?(i.fit==='oak'?islandLayout(i).hob:frontBody(i).hob):sink?.hob;
        return <g key={j} data-island={i.k==='island'?i.fit:undefined} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
          <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} className="fixture"><title>{sink?'Sink wall':'Six-seat island'}</title></rect>
          {sink&&i.fit==='sink-niche'&&[sink.l,sink.l+tallBay,sink.workRight,sink.workRight+tallBay].map(x=>
            <rect key={x} data-south-tall="" x={x} y={-i.d/2} width={tallBay} height={i.d} className="stoolFoot"><title>60 cm tall cabinet</title></rect>)}
          {i.k==='island'&&islandSeats(i,stools).map((seat,n)=><rect key={n} {...box(seat.bounds)} rx=".13" className="fixture stoolFoot" data-stool={n+1}/>)}
          {sink&&<rect x={sink.sinkX-sink.sinkW/2} y="-.20" width={sink.sinkW} height=".38" rx=".05" className="sinkBowl"><title>Sink</title></rect>}
          {hob&&<g data-hob={sink?'wall':i.fit==='pine'?'south-island':'island'}>
            <rect x={hob.x-hob.w/2} y={hob.y-hob.d/2} width={hob.w} height={hob.d} rx=".025" className="lowWall"/>
            {hobZones(hob).map(({x,y,rad},k)=><circle key={k} cx={x} cy={y} r={rad} stroke="var(--cp-surface)" strokeWidth=".03" fill="none"/>)}
          </g>}
        </g>;
      }
      if(i.k==='entryCloset'){
        const seat=placedRect(i,benchLayout(i.w,i.d,l.clear,i.style===1).seat);
        return <g key={j} data-welcome-seat=""><rect {...box(r)} className="fixture"/><rect {...box(seat)} className="plot"><title>Built-in oak bench</title></rect></g>;
      }
      if(!mini&&l.id==='F'&&i.k==='closet'&&i.style===1)return <g key={j} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} className="fixture"/>
        {wardrobePanels(i.w).map(({span,hand,hinge},k)=><path key={k} className="treadOver" data-wardrobe-swing=""
          transform={`translate(${hinge} ${-i.d/2}) scale(${hand} -1)`} d={`M0 0V${span} M${span} 0A${span} ${span} 0 0 1 0 ${span}`}>
          <title>Wardrobe swing · {Math.round(span*100)} cm</title>
        </path>)}
      </g>;
      if(i.k==='armchair'||(i.k==='bed'&&i.style===2))return <g key={j} transform={`translate(${i.x} ${i.y}) rotate(${i.a})`}>
        <title>{i.k==='bed'?'Primary bed':i.style===2?'Pink armchair':'Family armchair'}</title>
        <rect x={-i.w/2} y={-i.d/2} width={i.w} height={i.d} rx=".07" className="fixture"/>
        <rect x={-i.w/2+.06} y={i.d/2-.16} width={i.w-.12} height=".13" rx=".05" className="fixture"/>
      </g>;
      if(i.k==='wallTv')return <rect key={j} {...box(r)} className="lowWall"><title>Wall-mounted TV</title></rect>;
      if(i.k==='nightstand')return <rect key={j} {...box(r)} className="fixture"><title>Oak nightstand</title></rect>;
      if(i.k==='hamper')return <circle key={j} cx={i.x} cy={i.y} r={i.w/2} className="fixture"><title>Laundry basket</title></circle>;
      return ['coffee','dining','plant'].includes(i.k)?<ellipse key={j} cx={i.x} cy={i.y} rx={(r.X-r.x)/2} ry={(r.Y-r.y)/2} className="fixture"/>:
        <rect key={j} {...box(r)} rx={i.k==='sofa'||i.k==='bed'?.09:.015} className="fixture"/>;
    })}
    {stairs.filter(s=>s.lower===l.id).map((s,k)=><g key={k} transform={`translate(${-l.offset[0]} ${-l.offset[1]})`}>
      {s.steps.map((t,j)=><Tread key={j} t={t} style={t.h>byId[s.lower].ffl+.99?'treadOver':'tread'}/>)}
    </g>)}
    {stairs.filter(s=>s.upper===l.id).map((s,k)=>{
      const [x,y]=s.path[s.path.length-1],prev=s.path[s.path.length-2],dx=Math.sign(prev[0]-x),dy=Math.sign(prev[1]-y);
      return <g key={`down${k}`} data-stair-down={`${s.upper}-${s.lower}`} transform={`translate(${-l.offset[0]} ${-l.offset[1]})`}>
        {s.holes.map((r,j)=><rect key={j} {...box(r)} className="treadDown"/>)}
        {s===basementFlight&&windowTreads.map(t=><Tread key={`w${t.n}`} t={t} style="fiveTreads" counted/>)}
        <path className="descentArrow" d={`M${x},${y}l${dx*.83},${dy*.83}m${-.21*(dx+dy)},${-.21*(dy-dx)}l${.21*(dx+dy)},${.21*(dy-dx)}l${-.21*(dx-dy)},${-.21*(dy+dx)}`}/>
        {!mini&&<text className="descentLabel" transform={`translate(${x-dx*.34} ${y-dy*.34}) scale(1 -1)`} textAnchor="middle">{s===basementFlight?`DN · ${basementAccess.count}`:'DN'}</text>}
      </g>;
    })}
    {visibleWalls(l,glazing).map((w,j)=><g key={j}>
      {wallParts(w,l.clear).filter(s=>s.type==='wall'&&(s.bottom===0&&s.top>.09)).map((s,k)=><rect key={k} {...box(s.bounds)} className={s.top<1.6?'lowWall':'wall'}/>)}
      {w.gaps.filter(g=>g.id&&!g.leaf).map(g=><rect key={g.id} {...box(wallRect(w,g.at,g.at+g.w,.048))} className="window"/>)}
      {w.gaps.map(g=>g.slider&&<path key={g.id} data-garden-slider={g.id==='Panorama'?'':undefined} data-south-slider={g.id!=='Panorama'?g.id:undefined} stroke="var(--cp-text)" strokeWidth=".048" d={`M${g.slider.lo} ${w.line-.10}H${g.slider.hi}`}><title>Automatic sliding panel</title></path>)}
      {w.gaps.filter(g=>g.leaf).map(g=><g key={g.at} data-door={g.leaf}>
        {g.leaf==='concealed'?<><title>{l.id==='F'?'Concealed ensuite door':'Concealed room door'}</title><path className="treadOver" d={`M${g.at} ${wardrobeFront(w)}h${g.w}`}/></>:
          g.leaf==='entrance'?<rect {...box(wallRect(w,g.at,g.at+g.w,.086))} className="lowWall"><title>Entrance door</title></rect>:
          <InteriorDoor w={w} g={g}/>}
      </g>)}
    </g>)}
    {!mini&&l.stops.map((s,j)=><g key={j} transform={`translate(${s.pos[0]} ${s.pos[1]}) scale(1 -1)`}>
      <circle r=".265" className="pin"/><text className="pinText" y=".095" textAnchor="middle">{j+1}</text>
    </g>)}
  </>;
});
export function PlanView({l,design,mini=false,position,yaw=0,points=[],control,onPoint}:{l:Level;design:GardenDesign;mini?:boolean;position?:Pt;yaw?:number;points?:Pt[];control?:number;onPoint?:(p:Pt)=>void}){
  const ref=useRef<SVGGElement>(null);
  const siteView=l.id==='G'&&(!mini||(position&&(position[1]>17.1||position[1]<-.6||position[0]>12.9)));
  const bounds=siteView?[-1.3,-29.3,17.6,36.4]:l.id==='A'?[-.94,-14.5,14.4,17.85]:[-1.05,l.id==='B'?-18.55:-17.1,l.id==='B'?15.5:14.6,l.id==='B'?19.6:18.15];
  const dim=control!==undefined?l.dims[control]:undefined;
  const measure=points.length===2?points:dim?[dim.from,dim.to]:null;
  function click(e:MouseEvent<SVGSVGElement>){
    if(!onPoint)return;const m=ref.current?.getScreenCTM();if(!m)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());onPoint([p.x,p.y]);
  }
  return <svg className={`planDrawing ${mini?'miniDrawing':''}`} aria-label={`${l.name} model plan, sheet-up orientation`} role="img" viewBox={bounds.join(' ')} onClick={click}>
    <g ref={ref} transform="scale(1 -1)">
      <Drawing l={l} mini={mini} stools={design.stools} glazing={design.glazing} southDining={design.southDining}/>
      {measure&&<g className="measureLine">
        <line x1={measure[0][0]} y1={measure[0][1]} x2={measure[1][0]} y2={measure[1][1]}/>
        {measure.map(([x,y],j)=><circle key={j} cx={x} cy={y} r=".12"/>)}
      </g>}
      {points.length===1&&<circle cx={points[0][0]} cy={points[0][1]} r=".15" className="measureDot"/>}
      {position&&<g transform={`translate(${position[0]} ${position[1]}) rotate(${yaw*180/Math.PI})`}>
        <path className="heading" d="M 0 0 L -.72 1.64 Q 0 1.99 .72 1.64 Z"/>
        <circle r={mini?.39:.23} className="you"/>
      </g>}
    </g>
    {!mini&&<g transform={`translate(${bounds[0]+.30} ${bounds[1]+bounds[3]-.24})`} className="scaleBar">
      <path d="M0 -.20V0H2V-.20" fill="none" stroke="var(--cp-text)" strokeWidth=".055"/>
      <text x="2.16" y=".02" fill="var(--cp-text)" fontSize=".38">2 m</text>
    </g>}
  </svg>;
}
export const floorTag=(id:string)=>({B:'B1',G:'G',F:'01',A:'02'})[id]??id;
export const elevation=(l:Level)=>`${l.ffl>0?'+':''}${l.ffl.toFixed(2)} m${l.id==='A'?'*':''}`;
export function FloorTabs({current,select}:{current:string;select:(id:Level['id'])=>void}){
  return <div className="floorTabs" aria-label="Drawing level">{levels.map(l=><button key={l.id} aria-pressed={current===l.id} onClick={()=>select(l.id)}>{l.name}</button>)}</div>;
}
