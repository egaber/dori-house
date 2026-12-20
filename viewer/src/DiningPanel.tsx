import { useMemo,useRef,useState } from 'react';
import type { KeyboardEvent,PointerEvent } from 'react';
import { ArrowDown,ArrowLeft,ArrowRight,ArrowUp,ArrowUpRight,Layers3,RotateCcw,X } from 'lucide-react';
import { FinishSwitch } from './KitchenPanel';
import { byId } from './levels';
import { clearances,diningObstacles,nearestFit } from './diningSpace';
import type { Gap,Obstacle } from './diningSpace';
import { defaultNorthDining,northChairs,northTableDiameter,northTableSize } from './northDining';
import type { NorthDiningDesign,NorthSeats } from './northDining';
import { selectedPlan } from './options';
import type { Finishes } from './engine';
import type { Pt } from './plan';

function tableSummary(d:NorthDiningDesign){
  const size=northTableSize(d.northSeats),metres=(n:number)=>(n*(d.northScale??1)).toFixed(2);
  return `${d.northSeats===8?`${metres(size.w)} × ${metres(size.d)} m`:`Ø ${metres(size.w)} m round`} oak · ${d.northSeats} chairs`;
}
export function NorthDiningMark({design}:{design:NorthDiningDesign}){
  if(design.northDeleted)return null;
  const [x,y]=design.northTable,turn=(design.northDiagonal?180/design.northSeats:0)+(design.northTurn??0);
  const size=northTableSize(design.northSeats);
  return <g data-north-dining={`${design.northSeats}${design.northDiagonal?'d':''}`} transform={`translate(${x} ${y})${design.northScale?` scale(${design.northScale})`:''}`}>
    <title>North dining · {tableSummary(design)}</title>
    <g transform={`rotate(${turn})`}>{northChairs(design.northSeats,false).map((c,j)=><rect key={j} transform={`translate(${c.x} ${c.y}) rotate(${c.a})`}
      x={-c.w/2} y={-c.d/2} width={c.w} height={c.d} rx=".08" className="fixture"/>)}</g>
    {design.northSeats===8?<rect x={-size.w/2} y={-size.d/2} width={size.w} height={size.d} rx=".035" className="fixture diningTop" transform={`rotate(${turn})`}/>:
      <circle r={northTableDiameter/2} className="fixture diningTop"/>}
  </g>;
}

const arrows={north:ArrowUp,south:ArrowDown,west:ArrowLeft,east:ArrowRight};
const order:Gap['dir'][]=['north','west','east','south'];
// The north house, in plan metres: kitchen to living room, stair to garden glass.
const view={x:-.15,y:9.15,w:12.3,h:7.2};
const shade=(o:Obstacle)=>o.name==='wall'?'wall':o.name==='glass'?'window':o.name==='stair'?'tread':'fixture';
type Props={design:Finishes;select:(change:Partial<Finishes>)=>void;place:(to:Pt)=>void;nudge:(dx:number,dy:number)=>void;
  frame:()=>void;overview:()=>void;close:()=>void;notice:(text:string)=>void};
export function DiningPanel({design,select,place,nudge,frame,overview,close,notice}:Props){
  const g=byId.G,[step,setStep]=useState(5),map=useRef<SVGGElement>(null),grab=useRef<{id:number;offset:Pt}|null>(null);
  const obstacles=useMemo(()=>diningObstacles(g,design),
    [g,design.glazing,design.stools,design.southDining,design.southSetback,design.entryDepth,design.entryStorage,design.entryBench,design.entryEnd,
      design.northSofa,design.chairLayout,design.coffeeGap,design.furniture,design.centralTv,
      design.doorLeaf,design.doorWidth,design.doorHalf,design.doorHeight]);
  const gaps=clearances(design.northTable,obstacles,6,design),home=defaultNorthDining(selectedPlan.id,design.northSofa).northTable;
  const [x,y]=design.northTable,atHome=x===home[0]&&y===home[1];
  const toPlan=(e:PointerEvent):Pt|null=>{
    const m=map.current?.getScreenCTM();if(!m)return null;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return [p.x,p.y];
  };
  function arrange(change:Partial<NorthDiningDesign>){
    const next={...design,...change},to=nearestFit(g,next,obstacles);
    if(!to){notice(change.northSeats===6?'Six chairs need more room here. Move the table toward open floor first.':'The chairs need more room here. Move the table first.');return;}
    select({...change,northTable:to});
  }
  function down(e:PointerEvent<SVGSVGElement>){
    const p=toPlan(e);if(!p||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const near=Math.hypot(p[0]-x,p[1]-y)<=(northTableSize(design.northSeats).w/2+.45)*(design.northScale??1);
    grab.current={id:e.pointerId,offset:near?[x-p[0],y-p[1]]:[0,0]};
    if(!near)place(p);
  }
  function drag(e:PointerEvent<SVGSVGElement>){
    const p=toPlan(e),held=grab.current;
    if(p&&held&&held.id===e.pointerId)place([p[0]+held.offset[0],p[1]+held.offset[1]]);
  }
  function key(e:KeyboardEvent<SVGSVGElement>){
    const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!d)return;
    e.preventDefault();e.stopPropagation();
    const m=(e.shiftKey?10:1)/100;nudge(d[0]*m,d[1]*m);
  }
  const move=(dx:number,dy:number)=>()=>nudge(dx*step/100,dy*step/100);
  return <aside className="kitchenPanel diningPanel" id="dining-options" aria-label="North dining table">
    <div className="kitchenTitle">
      <div><h2>Dining table</h2><span>{tableSummary(design)}</span></div>
      <button className="iconButton" onClick={()=>place(home)} aria-label="Reset table position" disabled={atHome} title="Return the table to its starting position"><RotateCcw/></button>
      <button className="iconButton" onClick={close} aria-label="Close dining options"><X/></button>
    </div>
    {design.northSeats!==8&&<div className="kitchenFinishes">
      <FinishSwitch<NorthSeats> label="Chairs" view={frame} value={design.northSeats} select={northSeats=>arrange({northSeats})}
        options={[[4,'4 chairs'],[6,'6 chairs']]}/>
      <FinishSwitch<'square'|'diagonal'> label="Arrangement" view={frame} value={design.northDiagonal?'diagonal':'square'}
        select={turn=>arrange({northDiagonal:turn==='diagonal'})} options={[['square','Square to room','Square'],['diagonal','Turned','Turned']]}/>
    </div>}
    <div className="diningMap">
      <svg viewBox={`${view.x} ${-view.y-view.h} ${view.w} ${view.h}`} tabIndex={0} role="application"
        aria-label={`Drag to move the table. Arrow keys move it 1 cm, with Shift 10 cm.`}
        onPointerDown={down} onPointerMove={drag} onPointerUp={()=>{grab.current=null;}} onPointerCancel={()=>{grab.current=null;}} onKeyDown={key}>
        <g ref={map} transform="scale(1 -1)">
          {g.floor.map((r,j)=><rect key={j} x={r.x} y={r.y} width={r.X-r.x} height={r.Y-r.y} className="slab"/>)}
          {obstacles.map((o,j)=><rect key={j} x={o.r.x} y={o.r.y} width={o.r.X-o.r.x} height={o.r.Y-o.r.y} className={shade(o)}/>)}
          {gaps.map(q=><path key={q.dir} d={`M${q.from[0]} ${q.from[1]}L${q.to[0]} ${q.to[1]}`} className="diningGap"/>)}
          <NorthDiningMark design={design}/>
        </g>
      </svg>
    </div>
    <div className="diningMove">
      <div className="nudge" role="group" aria-label="Move the table">
        <button onClick={move(0,1)} aria-label={`Move toward the garden glass ${step} cm`}><ArrowUp/></button>
        <button onClick={move(-1,0)} aria-label={`Move toward the ${g.central?'living room':'kitchen'} ${step} cm`}><ArrowLeft/></button>
        <button onClick={move(1,0)} aria-label={`Move toward the ${g.central?'east window':'living room'} ${step} cm`}><ArrowRight/></button>
        <button onClick={move(0,-1)} aria-label={`Move toward the stair ${step} cm`}><ArrowDown/></button>
      </div>
      <div className="seg stepChoice" role="group" aria-label="Step">
        {[1,5,10].map(cm=><button key={cm} aria-pressed={step===cm} onClick={()=>setStep(cm)}>{cm} cm</button>)}
      </div>
    </div>
    <ul className="diningGaps" aria-live="polite" aria-label="Distance from the table edge">
      {order.map(dir=>{
        const q=gaps.find(v=>v.dir===dir),Icon=arrows[dir];
        return <li key={dir} data-gap={dir}><Icon/><span>{q?q.name:'open'}</span><b>{q?`${q.distance.toFixed(2)} m`:'—'}</b></li>;
      })}
    </ul>
    <div className="stairViews">
      <button onClick={frame}>View table<ArrowUpRight/></button>
      <button onClick={overview}><Layers3/>From above</button>
    </div>
    <p className="stairNote">Drag the table here or in the 3D view. Distances run from the edge of the top to the nearest wall, glass or furniture.</p>
  </aside>;
}
