import { ArrowUpRight,X } from 'lucide-react';
import type { Finishes } from './engine';
import { FinishSwitch,SwitchHeading } from './KitchenPanel';
import { belowBridge,bridgeView,officeView } from './levels';
import { railColor } from './materials';
import { mainPlan,readRailFinish,switchbackPlan } from './options';
import { westStairView } from './switchback';
import { selected } from './designLibrary';

type StairChoices={design:Finishes;select:(choice:Partial<Finishes>)=>void};
const finishLabels={mesh:'Stair mesh',bars:'Stair bars',glass:'Fittings',iron:'Iron railing',slats:'Slat frame'};
const mainStairViews={
  Garden:['Garden basement stair','Oak staircase','Upper staircase','Garden stair arrival'],
  South:['South basement stair','South staircase','South upper staircase','South stair arrival'],
};

export function MetalFinish({design,select,view}:StairChoices&{view?:()=>void}){
  const color=railColor(design.rail),custom=design.rail.startsWith('#');
  return <FinishSwitch label={view?'Metal finish':finishLabels[design.railing]} view={view} value={design.rail}
    select={rail=>select({rail})} options={[['black','Black'],['white','White']]}>
    <label className="railColor" data-custom={custom} title={`Custom railing color · ${color}`}>
      <input type="color" aria-label="Custom railing color" value={color} onChange={e=>select({rail:readRailFinish(e.currentTarget.value)})}/>
      {view&&<span>{custom?color.toUpperCase():'Custom'}</span>}
    </label>
  </FinishSwitch>;
}

export function OfficeSwitch({design,select,visit}:StairChoices&{visit:(name:string)=>void}){
  return <FinishSwitch label="Bedroom floor" view={()=>visit(design.office==='bridge'?bridgeView.name:officeView.name)}
    value={design.office} select={office=>select({office})} options={[['office','Office'],['bridge','Bridge']]}/>;
}

export function WestWall({design,select,visit}:StairChoices&{visit:(name:string)=>void}){
  return <div className="fitOption">
    <SwitchHeading label={westStairView.name} on={!design.openWest} toggle={()=>select({openWest:!design.openWest})}>
      <button className="wallJump eyebrow" aria-label="View west stair wall" onClick={()=>visit(westStairView.name)}>
        {westStairView.name}<ArrowUpRight/>
      </button>
    </SwitchHeading>
    <small>Open centre · {design.openWest?'Railing':'Wall'} on the west side of G</small>
  </div>;
}

export function StairPanel({design,select,visit,close}:StairChoices&{visit:(name:string)=>void;close:()=>void}){
  const flights=(['G','B','F'] as const).map(id=>selected(design.styles,'stairs',id));
  const flight=flights[0],mixed=flights.some(f=>f!==flight);
  const construction=flight?.construction??design.stairs,rail=flight?.rail??design.railing;
  return <aside className="kitchenPanel stairPanel" aria-label="Stair options" id="stair-options">
    <div className="kitchenTitle">
      <div><h2>Stairs &amp; railings</h2><span>Indoor flights and landings</span></div>
      <button aria-label="Close stair options" className="iconButton" onClick={close}><X/></button>
    </div>
    <div className="kitchenFinishes">
      {switchbackPlan&&<WestWall design={design} select={select} visit={visit}/>}
      {design.styles.stairs&&<small>{mixed?'Mixed flights':flight?.name} · Choosing a type or railing here replaces all flight styles. Metal finish keeps them.</small>}
      <FinishSwitch label="Stair type" view={()=>visit('Oak staircase')} value={flights.every(f=>(f?.construction??design.stairs)===construction)?construction:undefined} select={stairs=>select({stairs})}
        options={[['original','Original'],['steel','Steel & oak']]}/>
      <FinishSwitch label="Railing" view={()=>visit('Stair profile')} value={flights.every(f=>(f?.rail??design.railing)===rail)?rail:undefined} select={railing=>select({railing})}
        options={[['mesh','Mesh'],['bars','Vertical bars','Bars'],['glass','Glass'],['iron','Iron'],['slats','Oak slats','Slats']]}/>
      <MetalFinish design={design} select={select} view={()=>visit('Upper staircase')}/>
      <OfficeSwitch design={design} select={select} visit={visit}/>
    </div>
    {mainPlan?Object.entries(mainStairViews).map(([home,views])=>
      <div key={home} className="stairViews" role="group" aria-label={`${home} stairs`}>
        <span className="eyebrow">{home}</span>
        {views.map((name,j)=><button key={name} title={name} onClick={()=>visit(name)}>
          {['B1','G','01','02'][j]}<ArrowUpRight/>
        </button>)}
      </div>):<div className="stairViews">
      <button onClick={()=>visit('Oak staircase')}>Front<ArrowUpRight/></button>
      <button onClick={()=>visit('Stair profile')}>Side<ArrowUpRight/></button>
      <button onClick={()=>visit('Upper staircase')}>Landing<ArrowUpRight/></button>
    </div>}
    {design.office==='bridge'&&<div className="stairViews bridgeViews">
      <button onClick={()=>visit('Bridge overlook')}>Look down<ArrowUpRight/></button>
      <button onClick={()=>visit(belowBridge.name)}>From below<ArrowUpRight/></button>
    </div>}
    <p className="stairNote">On 01, <b>Bridge</b> opens the office floor to the room below. Its guard uses the selected railing.</p>
    {!design.styles.stairs&&<p className="stairNote">{design.stairs==='steel'?'Solid oak treads on open black steel supports.':'Oak treads and risers with a stepped plaster underside.'} {design.railing==='glass'?'Frameless glass with polished edges. The finish changes only the base fittings.':design.railing==='iron'?'Slim iron bars alternate with tall, rounded loops. The color applies to the entire railing.':design.railing==='slats'?'Vertical oak slats in a metal frame. The finish changes the frame, not the oak.':'The finish changes the railing, not the stairs.'}</p>}
  </aside>;
}
