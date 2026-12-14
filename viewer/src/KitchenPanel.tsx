import { useId,useState } from 'react';
import { ArrowUpRight,RotateCcw,X } from 'lucide-react';
import { byId } from './levels';
import { gardenGapCm,islandSeats,isGardenIsland,islandLayout,maxPull,pierWidths,tucked } from './gardenDesign';
import type { GardenDesign,Glazing } from './gardenDesign';
import { defaultSetback,maxSetback } from './south';

export function FinishSwitch<T extends string|number>({label,options,value,select,view,samples,detail,children}:{
  label:string; options:[T,string,string?][]; value:T; select:(choice:T)=>void; view?:()=>void; children?:React.ReactNode;
  samples?:ReadonlyMap<T,string>; detail?:string;
}){
  const choices=<div className={samples?'seg samples':'seg'} role="group" aria-label={label}>
    {!view&&<span className="eyebrow">{label}</span>}
    {options.map(([key,text,short])=><button key={key} data-finish={key} aria-label={text} aria-pressed={value===key} onClick={()=>select(key)}
      onPointerUp={e=>{
        // Chromium can suppress the first click after a two-finger walk.
        if(e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)select(key);
      }}>{samples&&<img alt="" src={samples.get(key)}/>}{short?<><span className="longName">{text}</span><span className="shortName">{short}</span></>:text}</button>)}
    {children}
  </div>;
  return view?<div className="wallChoice">
    <button className="wallJump eyebrow" aria-label={`View ${label}`} title={`View ${label}`} onClick={view}>{label}<ArrowUpRight/>
      {detail&&<span className="finishDetail">{detail}</span>}
    </button>
    {choices}
  </div>:choices;
}

export function SouthDiningSwitch({design,select,visit}:{
  design:GardenDesign;select:(d:Partial<GardenDesign>)=>void;visit:(name:string)=>void;
}){
  return <FinishSwitch label="South dining" view={()=>visit('South dining')} value={design.southDining}
    select={southDining=>select({southDining})} options={[['west','West window','West'],['island','By island']]}/>;
}

export function SouthSetback({design,select}:{design:GardenDesign;select:(d:Partial<GardenDesign>)=>void}){
  const id=useId(),cm=design.southSetback;
  return <div className="setback">
    <label htmlFor={id}>Living room <span>{cm} cm back</span></label>
    <input id={id} type="range" aria-label="Move living room back" aria-valuetext={`${cm} cm back`}
      min={0} max={maxSetback} step={1} value={cm} onChange={e=>select({southSetback:e.target.valueAsNumber})}/>
    <button title={`Reset to ${defaultSetback} cm back`} aria-label="Reset living room position" disabled={cm===defaultSetback}
      onClick={()=>select({southSetback:defaultSetback})}><RotateCcw/></button>
  </div>;
}

const island=byId.G.items.find(isGardenIsland)!;
const front=byId.G.items.find(i=>i.k==='island'&&i.fit==='pine')!;
const planGap=gardenGapCm(byId.G);
const facadeChoices:[Glazing,string,string?][]=[['plan','Plan openings','Plan']];
if(planGap!==undefined)facadeChoices.push(['gap30','30 cm'],['gap10','10 cm']);
facadeChoices.push(['panorama','Panorama']);
const {hob}=islandLayout(island);
const scale=62;
const sx=(x:number)=>136+x*scale;
const sy=(y:number)=>70-y*scale;

export function KitchenPanel({design,select,visit,close,south=false}:{
  design:GardenDesign;select:(d:Partial<GardenDesign>)=>void;visit:(name:string)=>void;close:()=>void;south?:boolean;
}){
  const [one,setOne]=useState<number|null>(null),[moving,setMoving]=useState(false);
  const {stools}=design,positions=islandSeats(island,stools);
  const mixed=one===null&&stools.some(n=>n!==stools[0]);
  const pull=one===null?Math.round(stools.reduce((a,b)=>a+b,0)/stools.length):stools[one];
  const move=(cm:number)=>select({stools:stools.map((n,j)=>one===null||one===j?cm:n)});
  const go=(name:string)=>()=>visit(name);
  const glazing=design.glazing==='panorama'||planGap!==undefined?design.glazing:'plan';
  const gap=glazing==='panorama'?0:glazing==='plan'?planGap:pierWidths[glazing];
  const title=south?'South kitchen':'Garden kitchen',shown=south?front:island;
  const islandView=go(south?'Front kitchen':'Island & wine');
  return <aside className="kitchenPanel" aria-label={`${title} options`} id="kitchen-panel" data-moving={moving&&!south} data-south={south}>
    <div className="kitchenTitle">
      <div><h2>{title}</h2><span>{shown.w.toFixed(2)} × {shown.d.toFixed(2)} m · 6 seats</span></div>
      {!south&&<div className="seg compactTabs">
        <button aria-pressed={!moving} onClick={()=>setMoving(false)}>Finishes</button>
        <button aria-pressed={moving} onClick={()=>setMoving(true)}>Move stools</button>
      </div>}
      <button aria-label="Close kitchen options" className="iconButton" onClick={close}><X/></button>
    </div>
    <div className="kitchenFinishes">
      <FinishSwitch label="Island end" view={islandView} value={design.islandEnd} select={islandEnd=>select({islandEnd})}
        options={[['waterfall','Waterfall'],['oak','Plain oak'],['fluted','Fluted oak']]}/>
      <FinishSwitch label="Worktop" view={go(south?'South sink & fridge':'Garden kitchen')} value={design.worktop} select={worktop=>select({worktop})}
        options={[['quartz','Milk quartz'],['marble','Veined marble']]}/>
      <FinishSwitch label="Island front" view={islandView} value={design.islandFront} select={islandFront=>select({islandFront})}
        options={[['oak','Oak'],['glass','Glass display']]}/>
      {south?<SouthDiningSwitch design={design} select={select} visit={visit}/>:<div className="facadeChoice">
        <FinishSwitch label="Garden facade" view={go('Facing the garden')} value={glazing} select={glazing=>select({glazing})}
          options={facadeChoices}/>
        <span aria-live="polite">{gap===undefined?'Recessed entry':gap===0?'Continuous glass':`Gap: ${gap} cm`} · {byId.G.clear.toFixed(2)} m high</span>
      </div>}
    </div>
    {south?<>
      <SouthSetback design={design} select={select}/>
      <p className="kitchenTip">Both kitchens share the island finishes. Move the seating back for more room around the table. The TV and table stay put.</p>
    </>:<>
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
    </>}
  </aside>;
}
