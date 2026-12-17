import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { byId } from './levels';
import { frontEntrance } from './gardenDesign';
import { eastGlass } from './cinemaDesign';
import { wallRect } from './plan';
import type { Gap,Rect,Wall } from './plan';
import { doorFinishes,doorHex,doorLeaves,doorRanges,doorStyles,fitFrontDoor,insideDoorView,maxOpening,pairMin,readDoorColor,woodFinishes } from './frontDoor';
import type { DoorFinish,DoorLeaf,DoorMeasure,FrontDoorDesign } from './frontDoor';
import './frontDoor.css';

type Select=(change:Partial<FrontDoorDesign>)=>void;
const fields={doorWidth:['Width','Door width'],doorHalf:['Half leaf','Half leaf width'],doorHeight:['Height','Door height']} as const;
const icons:Record<FrontDoorDesign['doorStyle'],string>={
  paneled:'M3 2h16v28H3zM6 5h10v13H6zM6 21h10v6H6zM14 9v9',
  rustic:'M3 2h16v28H3zM6 5h10v10H6zM11 5v10M6 10h10M6 18v9M9.3 18v9M12.6 18v9M16 18v9',
  modern:'M3 2h16v28H3zM3 8h16M3 14h16M3 20h16M3 26h16M15 6v19',
  glazed:'M4 2h14v28H4zM6.5 4.5h9v11h-9zM6.5 17h9v9.5h-9zM11 4.5v22M6.5 10h9',
};

function DoorSize({field,value,max,select}:{field:DoorMeasure;value:number;max:number;select:Select}){
  const min=doorRanges[field][0],[label,name]=fields[field];
  const [draft,setDraft]=useState<string|null>(null);
  const valid=(v:number)=>Number.isInteger(v)&&v>=min&&v<=max;
  const invalid=draft!==null&&(draft===''||!valid(Number(draft)));
  return <div className="pergolaMeasure">
    <label htmlFor={field}>{label}</label>
    <input type="range" aria-label={`Adjust ${name.toLowerCase()}`} min={min} max={max} value={value}
      aria-valuetext={`${value} cm`} onChange={e=>select({[field]:e.currentTarget.valueAsNumber})}/>
    <input id={field} type="number" inputMode="numeric" min={min} max={max} value={draft??value} aria-label={name}
      aria-invalid={invalid} aria-describedby={`${field}-unit`} onChange={e=>{
        setDraft(e.currentTarget.value);
        if(valid(e.currentTarget.valueAsNumber))select({[field]:e.currentTarget.valueAsNumber});
      }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}} onBlur={()=>setDraft(null)}/>
    <span id={`${field}-unit`}>cm</span>
    {invalid&&<small role="alert">Enter a whole number from {min} to {max} cm.</small>}
  </div>;
}

// Like FinishSwitch, but the half leaf is disabled where the plan has no room for it.
function LeafSwitch({value,room,select}:{value:DoorLeaf;room:boolean;select:(leaf:DoorLeaf)=>void}){
  return <div className="seg" role="group" aria-label="Leaves">
    <span className="eyebrow">Leaves</span>
    {([['single','Single leaf','Single'],['half','Leaf and a half','Leaf + half']] as const).map(([key,text,short])=>{
      const off=key==='half'&&!room;
      return <button key={key} aria-label={text} aria-pressed={value===key} disabled={off}
        title={off?`A half leaf needs an opening of at least ${pairMin} cm`:undefined} onClick={()=>select(key)} onPointerUp={e=>{
          // Chromium can suppress the first click after a two-finger walk.
          if(!off&&e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)select(key);
        }}><span className="longName">{text}</span><span className="shortName">{short}</span></button>;
    })}
  </div>;
}

const windowName=(id:string)=>id===eastGlass?'The east glass':`Window ${id}`;
export function FrontDoorOptions({design:d,select,visit}:{design:FrontDoorDesign;select:Select;visit:(name:string)=>void}){
  const entrance=frontEntrance(byId.G,d)!,f=entrance.design,{limit,stop}=entrance;
  const leaves=entrance.gap&&doorLeaves(entrance.gap,entrance.anchor,f);
  const half=f.doorLeaf==='half',room=limit>=pairMin;
  // Sizes start from the door as fitted to this plan. Style, color and height
  // keep a larger door chosen on another plan for when you return to it.
  const size=(change:Partial<FrontDoorDesign>)=>{
    const next=fitFrontDoor({...f,...change},limit);
    select({doorLeaf:next.doorLeaf,doorWidth:next.doorWidth,doorHalf:next.doorHalf});
  };
  const narrowed=d.doorLeaf!==f.doorLeaf||d.doorWidth!==f.doorWidth||half&&d.doorHalf!==f.doorHalf;
  const request=d.doorLeaf==='half'?`${d.doorWidth} + ${d.doorHalf}`:String(d.doorWidth);
  const cm=(m:number)=>Math.round(m*100),custom=d.doorColor.startsWith('#'),hex=doorHex(d.doorColor);
  const name=custom?hex.toUpperCase():doorFinishes[d.doorColor as DoorFinish][0];
  return <div className="doorOptions">
    <div role="group" aria-label="Door style" className="coverTypes doorStyles">
      {doorStyles.map(([id,label,title])=><button key={id} aria-pressed={d.doorStyle===id} title={title} onClick={()=>select({doorStyle:id})}>
        <svg viewBox="0 0 22 32" aria-hidden="true"><path d={icons[id]}/></svg>{label}
      </button>)}
    </div>
    <LeafSwitch value={f.doorLeaf} room={room} select={doorLeaf=>size({doorLeaf})}/>
    <div className="doorSize">
      <DoorSize field="doorWidth" value={f.doorWidth} max={Math.min(doorRanges.doorWidth[1],limit-(half?f.doorHalf:0))} select={size}/>
      {half&&<DoorSize field="doorHalf" value={f.doorHalf} max={Math.min(doorRanges.doorHalf[1],limit-f.doorWidth)} select={size}/>}
      <DoorSize field="doorHeight" value={f.doorHeight} max={doorRanges.doorHeight[1]} select={select}/>
    </div>
    {(limit<maxOpening||narrowed)&&<p className="doorLimit" aria-live="polite">
      {limit<maxOpening&&<>Up to <b>{limit} cm</b> wide here{stop&&`, clear of the ${stop}`}.{!room&&' No room for a half leaf.'}</>}
      {narrowed&&` Your ${request} cm door is narrowed to fit.`}
    </p>}
    <div className="doorColors" role="group" aria-label="Door color">
      <span className="eyebrow">Color <b>{name}</b></span>
      {(Object.entries(doorFinishes) as [DoorFinish,readonly [string,string]][]).map(([id,[label,swatch]])=>
        <button key={id} className="doorSwatch" aria-label={label} title={label} aria-pressed={d.doorColor===id}
          data-wood={woodFinishes.includes(id)||undefined} style={{'--swatch':swatch} as React.CSSProperties} onClick={()=>select({doorColor:id})}/>)}
      <label className="railColor" data-custom={custom} title={`Custom door color · ${hex}`}>
        <input type="color" aria-label="Custom door color" value={hex} onChange={e=>{
          const doorColor=readDoorColor(e.currentTarget.value);
          if(doorColor)select({doorColor});
        }}/>
      </label>
    </div>
    {entrance.gap&&leaves&&<div className="pergolaStats doorStats" aria-live="polite">
      <span>Opening <b>{cm(entrance.gap.w)} × {cm(entrance.gap.h)} cm</b></span>
      <strong>{leaves.half?`Leaves ${cm(leaves.main.width)} + ${cm(leaves.half.width)} cm`:`Leaf ${cm(leaves.main.width)} cm`}</strong>
    </div>}
    <p className="stairNote doorNote">{entrance.wall.axis==='x'?'South-facing entry. The leaf swings inward against the east wall.':entrance.anchor==='hi'?'Hung from the corner jamb; a wider door grows away from the corner.':
      'Hung beside the closets; a wider door grows away from them.'}{half&&' The half leaf stays bolted; the main leaf opens.'}
      {entrance.windows.map(c=><span key={c.id}> {c.to?`${windowName(c.id)} narrows from ${cm(c.from)} to ${cm(c.to)} cm.`:
        `${windowName(c.id)} (${cm(c.from)} cm) is omitted to fit the door.`}</span>)}</p>
    <div className="stairViews">
      <button onClick={()=>visit('Entrance door')}>Outside<ArrowUpRight/></button>
      <button onClick={()=>visit(insideDoorView)}>Inside<ArrowUpRight/></button>
      <button onClick={()=>visit('Garden entry closets')}>Entry<ArrowUpRight/></button>
    </div>
  </div>;
}

const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});
// Positive normal: outside on the east facade, inside in the south recess.
export function FrontDoorPlan({w,g,anchor,design}:{w:Wall;g:Gap;anchor:'lo'|'hi';design:FrontDoorDesign}){
  const {main,half}=doorLeaves(g,anchor,design),alongX=w.axis==='x',out=alongX?w.line:w.line+w.t/2;
  const pt=(along:number,across:number)=>alongX?`${along} ${across}`:`${across} ${along}`;
  const r=main.width,tip=pt(main.hinge,out+r),latch=pt(main.hinge+main.hand*r,out),sweep=(main.hand>0)===alongX?0:1;
  const label=doorStyles.find(([id])=>id===design.doorStyle)![1];
  return <g data-front-door={design.doorStyle} data-door-leaf={design.doorLeaf}>
    <title>Front door · {label} · {design.doorLeaf==='half'?`${design.doorWidth} + ${design.doorHalf}`:design.doorWidth} × {design.doorHeight} cm</title>
    <rect {...box(wallRect(w,g.at,g.at+g.w,.086))} className="lowWall"/>
    <path stroke="var(--cp-text-muted)" strokeWidth=".042" d={`M${pt(main.hinge,out)}L${tip}`}/>
    <path className="treadOver" d={`M${tip}A${r} ${r} 0 0 ${sweep} ${latch}`}/>
    {half&&<path data-half-leaf="" stroke="var(--cp-text)" strokeWidth=".05" d={`M${pt(half.hinge,w.line)}L${pt(half.hinge+half.hand*half.width,w.line)}`}/>}
  </g>;
}
