import { useRef,useState } from 'react';
import { ArrowUpRight,RotateCcw,X } from 'lucide-react';
import { FinishSwitch } from './KitchenPanel';
import { FrontDoorOptions } from './FrontDoorPanel';
import { defaultFrontDoor,frontDoorKeys,type FrontDoorDesign } from './frontDoor';
import { withEntry } from './entry';
import { defaultEntry,entryBay,entryDepths,entryKeys,northEntry } from './homeDesign';
import type { EntryDesign } from './homeDesign';
import { byId } from './levels';
import { welcomeWall } from './stairAccess';
import { footprint } from './plan';

const ground=byId.G,original=ground.items.filter(i=>northEntry(ground,i));
const fullArea=original.reduce((sum,i)=>sum+i.w*i.d,0);
const cm=(m:number)=>Math.round(m*100);
const edge=Math.max(...original.map(i=>footprint(i).X));
const gap=welcomeWall.gaps[0],door=cm(edge-gap.at-gap.w),end=door+cm(gap.w);
const span=ground.sketch?cm(original.reduce((w,i)=>w+i.w,0)):cm(edge-Math.min(...original.map(i=>footprint(i).x)));
const step=cm(entryBay);
type Controls={design:EntryDesign;select:(choice:Partial<EntryDesign>)=>void;visit:(name:string)=>void};

export function EntryPlacement({design,select,visit}:Controls){
  const full=design.entryStorage==='all';
  return <div className="entryPlacement">
    <FinishSwitch label="Bench position" view={()=>visit('Welcome bench')} value={design.entryBench} select={entryBench=>select({entryBench})}
      options={[['door','By door'],['after',`${step} cm in`]]}/>
    <FinishSwitch label="End unit" view={()=>visit('Garden entry closets')} value={design.entryEnd} select={entryEnd=>select({entryEnd})}
      options={[['plain',full?'White cabinet':'No cubbies'],['oak','Oak cubbies']]}/>
  </div>;
}

// Facing the cabinetry, the entrance jamb is on the left, at 0 cm.
function EntrySketch({items,design,select}:Pick<Controls,'design'|'select'>&{items:ReturnType<typeof withEntry>}){
  const {entryBench,entryDepth:depth}=design,offset=entryBench==='after'?step:0;
  const main=items.find(s=>s.bench)!,bench=main.bench!;
  const u=(x:number)=>cm(main.unit.w/2+(bench.reverse?-x:x)),seat=u(bench.reverse?bench.seat.X:bench.seat.x),opening=cm(bench.opening);
  const drag=useRef<{id:number;x:number;start:number}|null>(null);
  function move(value:number){
    const entryBench=value>step/2?'after':'door';
    if(entryBench!==design.entryBench)select({entryBench});
  }
  return <svg className="entrySketch" viewBox={`-3 -4 ${span+6} 98`} role="slider" tabIndex={0}
    aria-label="Move bench from entrance" aria-valuemin={0} aria-valuemax={step} aria-valuenow={offset}
    aria-valuetext={offset?`${step} cm in`:'By door'}
    onKeyDown={e=>{
      if(['ArrowLeft','ArrowDown','Home'].includes(e.key))move(0);
      else if(['ArrowRight','ArrowUp','End'].includes(e.key))move(step);
      else return;
      e.preventDefault();e.stopPropagation();
    }}
    onPointerDown={e=>{
      if(e.button!==0||!e.isPrimary)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={id:e.pointerId,x:e.clientX,start:offset};
    }}
    onPointerMove={e=>{
      const start=drag.current;if(!start||start.id!==e.pointerId)return;
      const scale=e.currentTarget.getScreenCTM()!.a;
      move(start.start+(e.clientX-start.x)/scale);
    }}
    onPointerUp={e=>{
      const start=drag.current;if(!start||start.id!==e.pointerId)return;
      const {a,e:left}=e.currentTarget.getScreenCTM()!;
      if(Math.abs(e.clientX-start.x)<5)move((e.clientX-left)/a-opening/2);
      else move(start.start+(e.clientX-start.x)/a);
      drag.current=null;
    }}
    onLostPointerCapture={()=>{drag.current=null;}} strokeWidth="2">
    <title>Tap a position or drag the bench by one bay</title>
    <path d={`M0 0H${span}`} stroke="var(--cp-text)"/>
    <path d={ground.sketch?`M0 0V60H${span}V0`:`M0 0V60H${door}V0M${end} 0V60H${span}V0`} stroke="var(--cp-border-strong)" strokeDasharray="6 5" fill="none"/>
    {items.map(({item,cubbies},j)=>{
      const x=ground.sketch?cm(footprint(item).y-footprint(main.unit).y):cm(edge-footprint(item).X),w=cm(item.w);
      return <g key={j} stroke={cubbies?'var(--cp-accent)':'var(--cp-text-muted)'} fill={cubbies?'var(--cp-highlight)':'var(--cp-surface-soft)'}>
        <rect x={x} width={w} height={depth}/>
        {cubbies&&<path d={`M${x+w*.4} 0V${depth}M${x} ${depth/2}h${w}`}/>}
      </g>;
    })}
    {bench.towers.map(({r,doors})=>Array.from({length:doors-1},(_,j)=>
      <path key={`${r.x}-${j}`} stroke="var(--cp-border-strong)" d={`M${u(r.x+(j+1)*(r.X-r.x)/doors)} 0V${depth}`}/>))}
    {!ground.sketch&&<path d={`M${door} ${design.entryStorage==='all'?depth:0}H${end}`} stroke="var(--cp-text)" strokeDasharray="7 4" strokeWidth="3"/>}
    <rect x={seat} width={opening} height={depth} fill="var(--cp-accent)" rx="4"/>
    <text x={seat+opening/2} y={depth/2+7} fontSize="21" fontWeight="600" textAnchor="middle" fill="var(--cp-accent-fg)">{offset?'‹  Bench':'Bench  ›'}</text>
    <g fill="var(--cp-text-muted)" fontSize="19">
      <text y="85">Entrance</text>
      {!ground.sketch&&<><text x="190" y="85" fill="var(--cp-accent)" textAnchor="middle">Drag bench</text><text x={(door+end)/2} y="85" textAnchor="middle">Room</text></>}
      <text x={span} y="85" textAnchor="end">{ground.sketch?'Lounge':'Stairs'}</text>
    </g>
  </svg>;
}

type PanelControls={design:EntryDesign&FrontDoorDesign;select:(choice:Partial<EntryDesign&FrontDoorDesign>)=>void;visit:(name:string)=>void;close:()=>void;door?:boolean};
export function EntryPanel({design,select,visit,close,door:atDoor=false}:PanelControls){
  const [tab,setTab]=useState<'wardrobe'|'door'>(atDoor?'door':'wardrobe'),door=tab==='door';
  const {entryStorage,entryDepth:depth}=design,full=entryStorage==='all';
  const items=withEntry(ground,design,original),main=items.find(s=>s.bench)!;
  const width=cm(main.item.w),shelf=items.find(s=>s.cubbies)?.item;
  const gain=fullArea-items.reduce((sum,{item})=>sum+item.w*item.d,0);
  return <aside className="kitchenPanel entryPanel" id="entry-options" aria-label="Entry options" data-tab={tab}>
    <div className="kitchenTitle">
      <div><h2>{door?'Front door':'Entry wardrobe'}</h2><span>North house · Ground floor</span></div>
      {door?<button className="iconButton" aria-label="Reset front door" title="Paneled charred oak door, 100 × 280 cm" disabled={frontDoorKeys.every(k=>design[k]===defaultFrontDoor[k])} onClick={()=>select(defaultFrontDoor)}><RotateCcw/></button>:
        <button className="iconButton" aria-label="Reset entry wardrobe" title="Full white run at 60 cm, bench by the door" disabled={entryKeys.every(k=>design[k]===defaultEntry[k])} onClick={()=>select(defaultEntry)}><RotateCcw/></button>}
      <button className="iconButton" aria-label="Close entry options" onClick={close}><X/></button>
    </div>
    <div className="seg entryTabs" role="group" aria-label="Entry settings">
      <button aria-pressed={!door} onClick={()=>{if(door){setTab('wardrobe');visit('Garden entry closets');}}}>Wardrobe</button>
      <button aria-pressed={door} onClick={()=>{if(!door){setTab('door');visit('Entrance door');}}}>Front door</button>
    </div>
    {door?<FrontDoorOptions design={design} select={select} visit={visit}/>:<>
    <div className="kitchenFinishes">
      <div className="entryDepth">
        <FinishSwitch<EntryDesign['entryDepth']> label="Depth (cm)" view={()=>visit('Welcome bench')} value={depth}
          select={entryDepth=>select({entryDepth})} options={entryDepths.map(n=>[n,`${n} cm`,String(n)])}/>
      </div>
      <FinishSwitch label="Storage" view={()=>visit('Garden entry closets')} value={entryStorage} select={entryStorage=>select({entryStorage})}
        options={[['all','Full run'],['bench-plus','Bench + 1'],['bench','Bench only']]}/>
      <EntryPlacement design={design} select={select} visit={visit}/>
    </div>
    <div className="entryResult">
      <EntrySketch design={design} select={select} items={items}/>
      <div className="entryStats" aria-live="polite" aria-atomic="true">
        <div className="pullLabel">Bench unit <span>{width} × {depth} cm</span></div>
        {shelf&&<div className="pullLabel">Oak cubbies <span>{cm(shelf.w)} × {depth} cm</span></div>}
        <div className="pullLabel">Floor freed<span className="entryBaseline"> vs. full 60 cm</span> <span>{gain.toFixed(2)} m²</span></div>
      </div>
    </div>
    <div className="stairViews">
      <button onClick={()=>visit('Garden entry closets')}>Overview<ArrowUpRight/></button>
      <button onClick={()=>visit('Welcome bench')}>Bench<ArrowUpRight/></button>
      <button onClick={()=>visit(ground.sketch?'Room lobby':'Concealed room door')}>Room door<ArrowUpRight/></button>
    </div>
    <p className="stairNote">{ground.sketch?'The bench follows the east wall. The bedroom and shower open off a separate lobby.':full?(shelf?'The oak cubbies replace the white end cabinet by the stairs.':'The bedroom door stays flush with the cabinet fronts.'):
      <>{entryStorage==='bench-plus'?'One 60 cm-wide wardrobe stays beside the bench.':design.entryBench==='after'?'The first 60 cm by the entrance stays clear.':'The bench keeps its drawers and overhead cupboards.'} {shelf?'The oak cubbies add 48 cm at the end.':'The bedroom door moves back to the wall.'}</>}</p>
    </>}
  </aside>;
}
