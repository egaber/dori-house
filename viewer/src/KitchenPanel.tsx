import { useId,useRef,useState } from 'react';
import { ArrowUpRight,RotateCcw,X } from 'lucide-react';
import { byId } from './levels';
import { gardenGapCm,glazingTop,islandSeats,isGardenIsland,islandLayout,maxPull,pierWidths,tucked } from './gardenDesign';
import type { HeightDesign } from './homeDesign';
import type { GardenDesign,Glazing } from './gardenDesign';
import type { CentralDesign } from './centralDesign';
import { defaultSetback,maxSetback } from './south';
import { eastGlassWidth,eastKitchenGlass,eastKitchenView,eastTravel,islandShift,worktopSpan,worktopView,type EastKitchenDesign } from './eastKitchen';
import type { FrontDoorDesign } from './frontDoor';
import { isDeleted,moves,openingEdits,openingKey,scaleOf,type Arrangement } from './edits';
import { pieceKey } from './furniture';
import { selected,type Styles } from './designLibrary';

interface Visibility {label:string;on:boolean;toggle:()=>void}
export function SwitchHeading({label,on,toggle,disabled,children}:Visibility&{disabled?:boolean;children:React.ReactNode}){
  return <div className="wallHeading">
    {children}
    <button role="switch" aria-checked={on} aria-label={label} onClick={toggle} disabled={disabled}
      title={`${on?'Hide':'Show'} ${label}`}>
      <span aria-hidden="true"/>{on?'On':'Off'}
    </button>
  </div>;
}

export function FinishSwitch<T extends string|number>({label,options,value,select,view,samples,detail,children,visibility,below}:{
  label:string; options:[T,string,string?][]; value:T|undefined; select:(choice:T)=>void; view?:()=>void; children?:React.ReactNode;
  samples?:ReadonlyMap<T,string>; detail?:string;
  visibility?:Visibility;below?:React.ReactNode;
}){
  const choices=<div className={samples?'seg samples':'seg'} role="group" aria-label={label}>
    {!view&&<span className="eyebrow">{label}</span>}
    {options.map(([key,text,short])=><button key={key} data-finish={key} aria-label={text} aria-pressed={visibility?.on!==false&&value===key} onClick={()=>select(key)}
      onPointerUp={e=>{
        // Chromium can suppress the first click after a two-finger walk.
        if(e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)select(key);
      }}>{samples&&<img alt="" src={samples.get(key)}/>}{short?<><span className="longName">{text}</span><span className="shortName">{short}</span></>:text}</button>)}
    {children}
  </div>;
  if(!view)return choices;
  const jump=<button className="wallJump eyebrow" aria-label={`View ${label}`} title={`View ${label}`} onClick={view}>{visibility?.label??label}<ArrowUpRight/>
    {detail&&<span className="finishDetail">{detail}</span>}
  </button>;
  return <div className="wallChoice">
    {visibility?<SwitchHeading {...visibility}>{jump}</SwitchHeading>:jump}
    {choices}{below}
  </div>;
}

export function SouthDiningSwitch({design,select,visit}:{
  design:GardenDesign;select:(d:Partial<GardenDesign>)=>void;visit:(name:string)=>void;
}){
  if(byId.G.main)return <div className="wallChoice">
    <button className="wallJump eyebrow" aria-label="View South dining" onClick={()=>visit('South dining')}>South dining<ArrowUpRight/></button>
    <small>6 seats · Move in Furniture</small>
  </div>;
  return <FinishSwitch label="South dining" view={()=>visit('South dining')} value={design.southDining}
    select={southDining=>select({southDining})} options={byId.G.sketch?
      [['entry','Entry bay','Entry'],['west','West window','West'],['island','By island','Island']]:
      [['west','West window','West'],['island','By island']]}/>;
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

export function EastKitchenOptions({design,select,visit}:{
  design:EastKitchenDesign&FrontDoorDesign&Pick<GardenDesign,'glazing'>&Arrangement&HeightDesign;
  select:(d:Partial<EastKitchenDesign&Pick<GardenDesign,'glazing'>>,gesture?:object)=>void;visit:(name:string)=>void;
}){
  const edit=openingEdits(design)[openingKey('G',worktopSpan.id)];
  const gesture=useRef<object|undefined>(undefined);
  const id=useId(),{min,max}=worktopSpan,cm=edit?.width??design.worktopWindow,panorama=design.glazing==='panorama';
  const metres=(width:number)=>`${(width/100).toFixed(2)} m`;
  return <>
    <div className="fitOption">
      <div className="wallHeading">
        <button className="wallJump eyebrow" aria-label="View worktop window" onClick={()=>visit(worktopView.name)}>
          {worktopView.name}<ArrowUpRight/>
        </button>
        {!panorama&&!edit?.deleted&&<button className="fitAction" disabled={cm===max} title={`Cover the entire ${metres(max)} counter`}
          onClick={()=>select({worktopWindow:max})}>Full width</button>}
      </div>
      {panorama?<><small>Panorama replaces the {metres(cm)} window with continuous glass.</small>
        <button className="fitAction" onClick={()=>select({glazing:'plan'})}>Use worktop window</button>
      </>:edit?.deleted?<><small>This opening has been filled with wall.</small>
        <button className="fitAction" onClick={()=>select({worktopWindow:cm})}>Restore worktop window</button>
      </>:<div className="setback">
        <label htmlFor={id}>Width above counter <span>{metres(cm)}</span></label>
        <input id={id} type="range" aria-label="Worktop window width" aria-valuetext={metres(cm)}
          min={min} max={max} step={1} value={cm} onPointerDown={()=>{gesture.current={};}}
          onPointerUp={()=>{gesture.current=undefined;}} onPointerCancel={()=>{gesture.current=undefined;}}
          onChange={e=>select({worktopWindow:e.target.valueAsNumber},gesture.current)}/>
        <button aria-label="Reset worktop window width" title={`Reset to ${metres(min)}`} disabled={cm===min}
          onClick={()=>select({worktopWindow:min})}><RotateCcw/></button>
      </div>}
    </div>
    <EastStorage design={design} select={select} visit={visit}/>
  </>;
}
function EastStorage({design,select,visit}:{
  design:EastKitchenDesign&FrontDoorDesign&Arrangement&HeightDesign;select:(d:Partial<EastKitchenDesign>)=>void;visit:(name:string)=>void;
}){
  const id=useId(),on=design.eastCabinets,cm=design.eastOffset,max=eastTravel(design);
  const glass=openingEdits(design)[openingKey('G',eastKitchenGlass)];
  const width=glass?.width===undefined?eastGlassWidth(design):glass.width/100;
  const height=glass?.height===undefined?glazingTop(byId.G,design.glazingDrop):glass.height/100;
  const label='Tall cabinets & fridge';
  return <div className="fitOption">
    <SwitchHeading label={label} on={on} toggle={()=>select({eastCabinets:!on})}>
      <button className="wallJump eyebrow" aria-label="View east kitchen glass" onClick={()=>visit(eastKitchenView.name)}>
        {label}<ArrowUpRight/>
      </button>
    </SwitchHeading>
    {on?<div className="setback">
      <label htmlFor={id}>Counter → Entry <span>{cm} / {max} cm</span></label>
      <input id={id} type="range" aria-label="Move tall cabinets and fridge" aria-valuetext={`${cm} cm toward the entry`}
        value={cm} min={0} max={max} step={1} onChange={e=>select({eastOffset:e.target.valueAsNumber})}/>
      <button aria-label="Reset cabinet position" title="Return to counter" disabled={!cm} onClick={()=>select({eastOffset:0})}><RotateCcw/></button>
    </div>:null}
    <small>{on?`Island shifts ${Math.round(islandShift*100)} cm west to keep the aisle clear.`:
      glass?.deleted?'East glass · filled wall':`East glass · ${width.toFixed(2)} × ${height.toFixed(2)} m`}</small>
  </div>;
}
export function KitchenPanel({design,select,visit,close,south=false}:{
  design:GardenDesign&EastKitchenDesign&FrontDoorDesign&CentralDesign&Arrangement&HeightDesign&{styles:Styles};select:(d:Partial<GardenDesign&EastKitchenDesign>,gesture?:object)=>void;visit:(name:string)=>void;close:()=>void;south?:boolean;
}){
  const [one,setOne]=useState<number|null>(null),[moving,setMoving]=useState(false);
  const {stools}=design,positions=islandSeats(island,stools);
  const active=stools.slice(0,positions.length);
  const mixed=one===null&&active.some(n=>n!==active[0]);
  const pull=one===null?Math.round(active.reduce((a,b)=>a+b,0)/active.length):active[one];
  const move=(cm:number)=>select({stools:stools.map((n,j)=>j<positions.length&&(one===null||one===j)?cm:n)});
  const go=(name:string)=>()=>visit(name);
  const glazing=design.glazing==='panorama'||planGap!==undefined?design.glazing:'plan';
  const gap=glazing==='panorama'?0:glazing==='plan'?planGap:pierWidths[glazing];
  const panorama=byId.G.tvPier||design.centralTv?'Glass beside TV wall':'Continuous glass';
  const fixed=byId.G.main?'2.05 m TV wall':'Recessed entry';
  const title=south?'South kitchen':'Garden kitchen',shown=south?front:island;
  const edit=moves(design)[pieceKey(byId.G,shown)],size=scaleOf(edit),removed=isDeleted(edit);
  const islandView=go(south?'Front kitchen':'Island & wine');
  const counter=selected(design.styles,'counter',south?'S':'N'),cabinet=selected(design.styles,'kitchen',south?'S':'N');
  return <aside className="kitchenPanel" aria-label={`${title} options`} id="kitchen-panel" data-moving={moving&&!south} data-south={south}>
    <div className="kitchenTitle">
      <div><h2>{title}</h2><span>{removed?'Island deleted · Restore in Furniture':
        `${(shown.w*size).toFixed(2)} × ${(shown.d*size).toFixed(2)} m · ${south?6:positions.length} seats`}</span></div>
      {!south&&<div className="seg compactTabs">
        <button aria-pressed={!moving} onClick={()=>setMoving(false)}>Finishes</button>
        <button aria-pressed={moving} disabled={removed} onClick={()=>setMoving(true)}>Move stools</button>
      </div>}
      <button aria-label="Close kitchen options" className="iconButton" onClick={close}><X/></button>
    </div>
    <div className="kitchenFinishes">
      {!south&&byId.G.eastKitchen&&<EastKitchenOptions design={design} select={select} visit={visit}/>}
      <FinishSwitch label="Island end" view={islandView} value={design.islandEnd} select={islandEnd=>select({islandEnd})}
        options={[['waterfall','Waterfall'],['oak',cabinet?'Plain':'Plain oak'],['fluted',cabinet?'Fluted':'Fluted oak']]}/>
      <FinishSwitch label="Worktop" view={go(south?'South sink & fridge':'Garden kitchen')} value={counter?undefined:design.worktop} select={worktop=>select({worktop})}
        detail={counter?.name} below={design.styles.counter&&<small>These buttons replace the finishes for both kitchens. Use Styles to change just one.</small>}
        options={[['quartz','Milk quartz'],['marble','Veined marble']]}/>
      <FinishSwitch label="Island front" view={islandView} detail={cabinet?.name} value={design.islandFront} select={islandFront=>select({islandFront})}
        options={[['oak',cabinet?'Solid':'Oak'],['glass','Glass display']]}/>
      {south?<SouthDiningSwitch design={design} select={select} visit={visit}/>:<div className="facadeChoice">
        <FinishSwitch label="Garden facade" view={go('Facing the garden')} value={glazing} select={glazing=>select({glazing})}
          options={facadeChoices}/>
        <span aria-live="polite">{gap===undefined?fixed:gap===0?panorama:`Gap: ${gap} cm`} · {glazingTop(byId.G,design.glazingDrop).toFixed(2)} m high</span>
      </div>}
    </div>
    {south?<>
      <SouthSetback design={design} select={select}/>
      <p className="kitchenTip">Both kitchens share the island finishes. Move the seating back for more room around the table. The TV and table stay put.</p>
    </>:<>
    <div className="stoolControls">
      <div className="stoolTitle">
        <button className="wallJump eyebrow" title="View bar stools" onClick={go('Oak bar stools')}>Bar stools<ArrowUpRight/></button>
        <button aria-pressed={one===null} onClick={()=>setOne(null)}>All {positions.length}</button>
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
