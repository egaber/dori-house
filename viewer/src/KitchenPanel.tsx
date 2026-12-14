import { useState } from 'react';
import { ArrowUpRight,RotateCcw,X } from 'lucide-react';
import { byId } from './levels';
import { islandSeats,isGardenIsland,islandLayout,maxPull,tucked } from './gardenDesign';
import type { GardenDesign } from './gardenDesign';

export function FinishSwitch<T extends string>({label,options,value,select,view}:{
  label:string; options:[T,string,string?][]; value:T; select:(choice:T)=>void; view?:()=>void;
}){
  const choices=<div className="seg" role="group" aria-label={label}>
    {!view&&<span className="eyebrow">{label}</span>}
    {options.map(([key,text,short])=><button key={key} data-finish={key} aria-label={text} aria-pressed={value===key} onClick={()=>select(key)}
      onPointerUp={e=>{
        // Chromium can suppress the first click after a two-finger walk.
        if(e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)select(key);
      }}>{short?<><span className="longName">{text}</span><span className="shortName">{short}</span></>:text}</button>)}
  </div>;
  return view?<div className="wallChoice">
    <button className="wallJump eyebrow" aria-label={`View ${label}`} title={`View ${label}`} onClick={view}>{label}<ArrowUpRight/></button>
    {choices}
  </div>:choices;
}

const island=byId.G.items.find(isGardenIsland)!;
const {hob}=islandLayout(island);
const scale=62;
const sx=(x:number)=>136+x*scale;
const sy=(y:number)=>70-y*scale;

export function KitchenPanel({design,select,visit,close}:{
  design:GardenDesign;select:(d:Partial<GardenDesign>)=>void;visit:(name:string)=>void;close:()=>void;
}){
  const [one,setOne]=useState<number|null>(null),[moving,setMoving]=useState(false);
  const {stools}=design,positions=islandSeats(island,stools);
  const mixed=one===null&&stools.some(n=>n!==stools[0]);
  const pull=one===null?Math.round(stools.reduce((a,b)=>a+b,0)/stools.length):stools[one];
  const move=(cm:number)=>select({stools:stools.map((n,j)=>one===null||one===j?cm:n)});
  const go=(name:string)=>()=>visit(name);
  return <aside className="kitchenPanel" aria-label="Garden kitchen options" id="kitchen-panel" data-moving={moving}>
    <div className="kitchenTitle">
      <div><h2>Garden kitchen</h2><span>{island.w.toFixed(2)} × {island.d.toFixed(2)} m · 6 seats</span></div>
      <div className="seg compactTabs">
        <button aria-pressed={!moving} onClick={()=>setMoving(false)}>Finishes</button>
        <button aria-pressed={moving} onClick={()=>setMoving(true)}>Move stools</button>
      </div>
      <button aria-label="Close kitchen options" className="iconButton" onClick={close}><X/></button>
    </div>
    <div className="kitchenFinishes">
      <FinishSwitch label="Island end" view={go('Island & wine')} value={design.islandEnd} select={islandEnd=>select({islandEnd})}
        options={[['waterfall','Waterfall'],['oak','Plain oak'],['fluted','Fluted oak']]}/>
      <FinishSwitch label="Worktop" view={go('Garden kitchen')} value={design.worktop} select={worktop=>select({worktop})}
        options={[['quartz','Milk quartz'],['marble','Veined marble']]}/>
      <FinishSwitch label="Island front" view={go('Island & wine')} value={design.islandFront} select={islandFront=>select({islandFront})}
        options={[['oak','Oak'],['glass','Glass display']]}/>
      <FinishSwitch label="Garden facade" view={go('Facing the garden')} value={design.glazing} select={glazing=>select({glazing})}
        options={[['plan','Plan openings'],['panorama','Panorama']]}/>
    </div>
    <div className="stoolControls">
      <div className="stoolTitle">
        <button className="wallJump eyebrow" title="View bar stools" onClick={go('Oak bar stools')}>Bar stools<ArrowUpRight/></button>
        <button aria-pressed={one===null} onClick={()=>setOne(null)}>All 6</button>
        <button onClick={()=>{select({stools:tucked});setOne(null);}} aria-label="Tuck all stools under the island" title="Tuck all stools under the island"><RotateCcw/>Reset</button>
      </div>
      <div className="stoolMap" role="group" aria-label="Select a stool to move">
        <svg viewBox="0 0 272 140" aria-hidden="true">
          <rect x={sx(-island.w/2)} y={sy(island.d/2)} width={island.w*scale} height={island.d*scale} rx="4" className="fixture"/>
          <g transform={`translate(${sx(hob.x)} ${sy(hob.y)})`}>
            <rect x="-10" y="-16" width="20" height="32" rx="3" fill="var(--cp-text-muted)"/>
            {[-7,7].map(v=><circle key={v} cy={v} r="5" fill="none" stroke="var(--cp-surface)"/>)}
          </g>
        </svg>
        {positions.map((s,j)=><button key={j} aria-label={`Stool ${j+1}`} aria-pressed={one===null||one===j}
          title={`Stool ${j+1} · ${stools[j]} cm`} style={{left:`${100*sx(s.x)/272}%`,top:`${100*sy(s.y)/140}%`}}
          onClick={()=>setOne(j)}>{j+1}</button>)}
      </div>
      <label className="pullLabel" htmlFor="stool-pull">{one===null?'All stools':`Stool ${one+1}`} <span>{mixed?'Mixed':`${pull} cm`}</span></label>
      <input type="range" id="stool-pull" aria-label="Stool pull-out" min="0" max={maxPull} step="1" value={pull}
        aria-valuetext={mixed?'Mixed':`${pull} cm`} onChange={e=>move(e.target.valueAsNumber)}/>
      <div className="pullActions"><button onClick={()=>move(0)}>Tuck in</button><button onClick={()=>move(maxPull)}>Pull out</button></div>
    </div>
    <p className="kitchenTip">Select a number to move one stool. Use the arrow beside a finish to face it.</p>
  </aside>;
}
