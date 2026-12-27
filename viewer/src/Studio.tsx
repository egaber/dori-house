import { useState,type ReactNode } from 'react';
import { ArrowLeft,ArrowRight,ChevronDown,Compass,X } from 'lucide-react';
import { elevation } from './PlanView';
import type { Id,Level } from './plan';

type Appearance='studio'|'classic';
const appearanceKey='dori:appearance';

function readAppearance():Appearance{
  try{
    return localStorage.getItem(appearanceKey)==='classic'?'classic':'studio';
  }catch(e){
    if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
    console.warn('Cannot read the interface preference. Using Studio.',e);
    return 'studio';
  }
}

export function useAppearance(notify:(text:string)=>void){
  const [appearance,setAppearance]=useState(readAppearance);
  const studio=appearance==='studio',target=studio?'Classic':'Studio';
  function toggle(){
    const next=studio?'classic':'studio';
    setAppearance(next);
    try{localStorage.setItem(appearanceKey,next);}
    catch(e){
      if(!(e instanceof DOMException&&(e.name==='SecurityError'||e.name==='QuotaExceededError')))throw e;
      notify(`${target} is active. This browser could not save your interface preference.`);
    }
  }
  return {appearance,studio,target,toggle};
}

export function Viewpoint({studio,here,levels,spot,ready,visit}:{
  studio:boolean;here:Level;levels:Level[];spot:string;ready:boolean;visit:(id:Id,j:number)=>void;
}){
  const index=here.stops.findIndex(v=>v.name===spot),count=here.stops.length;
  const previous=(index<1?count:index)-1,next=(index+1)%count;
  return <div className={studio?'locationTitle':'dest'}>
    {!studio&&<div className="destinationIcon"><Compass/></div>}
    <div>
      <label className={studio?'sr':undefined} htmlFor="viewpoint">VIEWPOINT</label>
      {studio&&<div className="floorDatum">{here.name}<span>{elevation(here)}</span></div>}
      <div className={studio?'locationPicker':'selectWrap'}>
        {studio&&<span key={spot} aria-hidden="true">{spot}</span>}
        <select id="viewpoint" value={index<0?'':spot} title={studio?`Viewpoint: ${spot}`:undefined} disabled={!ready} onChange={e=>{
          for(const l of levels){
            const j=l.stops.findIndex(v=>v.name===e.target.value);
            if(j>=0){visit(l.id,j);break;}
          }
        }}>
          {index<0&&<option value="" disabled>{spot}</option>}
          {levels.map(l=><optgroup key={l.id} label={l.name}>{l.stops.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</optgroup>)}
        </select><ChevronDown/>
      </div>
    </div>
    {studio&&count>1&&<div className="stepView">
      <button aria-label="Previous viewpoint" title={`Previous: ${here.stops[previous].name}`} onClick={()=>visit(here.id,previous)}><ArrowLeft/></button>
      <button aria-label="Next viewpoint" title={`Next: ${here.stops[next].name}`} onClick={()=>visit(here.id,next)}><ArrowRight/></button>
    </div>}
  </div>;
}

export type StudioTool='finishes'|'site';
const names={finishes:'Finishes',site:'Site'};

const elevations={
  styles:'M2 5h8v16H2zM10 6l6-3 6 12-12 6M19 9h7v12H10M6 17v1',
  stone:'M2 4h24v16H2zM2 9.300h24M2 14.700h24M10 4v5.300M19 4v5.300M6 9.300v5.400M15 9.300v5.400M22 9.300v5.400M11 14.700V20M19 14.700V20',
  kitchen:'M2 11h24v11H2zM10 11v11m8-11v11M2 16.5h8M6 11V6a2 2 0 0 1 4 0v1m6-4h10v5H16z',
  living:'M5 11V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4M14 4v10M3 10a2 2 0 0 1 2 2v4h18v-4a2 2 0 0 1 4 0v5a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3v-5a2 2 0 0 1 2-2M5 20v2m18-2v2',
  dining:'M14 2v3m-5 4a5 4 0 0 1 10 0zM7 13h14m-7 0v9m-4 0h8M2 10v12m0-5h6v5m18-12v12m0-5h-6v5',
  entry:'M3 22h22M6 22V3h16v19M9 22V11a5 5 0 0 1 10 0v11m-3-7v2',
  parking:'M3 18V12l2-2 2-6h14l2 6 2 2v6H3zM5 10h18M5 18v3h4v-3m10 0v3h4v-3M6 13l3 1m13-1-3 1m-7 1h4M2 9l3 1m18 0 3-1',
  garden:'M2 22h24M8 22v-7M8 15a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zM15 13v9M25 13v9M15 17c1.700-1.300 3.300-1.300 5 0s3.300 1.300 5 0',
  stairs:'M2 22h6v-5h6v-5h6V7h6M3 15 19 2h6M5 13.5V22m12-18v8',
  heights:'M2 2h24M2 22h24M3 22V7h13v15M9.5 7v15M22 5v14M19 8l3-3 3 3M19 16l3 3 3-3',
  pergola:'M2 7h24M5 7v15M23 7v15M2 4h24M6 2v4m8-4v4m8-4v4M5 13l6-6m12 6-6-6M2 22h24',
};
export function RoomIcon({room}:{room:keyof typeof elevations}){
  return <svg viewBox="0 0 28 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={elevations[room]}/>
  </svg>;
}

export function StudioShelf({active,toggle,rooms,editors}:{
  active:StudioTool|null;toggle:(tool:StudioTool)=>void;rooms:ReactNode;editors:ReactNode;
}){
  function tool(key:StudioTool){
    return <button className="sampleTool" aria-controls={`studio-${key}`} aria-expanded={active===key} aria-pressed={active===key}
      title={key==='finishes'?'Materials, fittings and furniture styles':'Surroundings and site photographs'} onClick={()=>toggle(key)}>
      {key==='finishes'?<span className="sampleStack" aria-hidden="true"><i/><i/><i/></span>:<span className="sitePrint" aria-hidden="true"/>}
      {names[key]}<ChevronDown/>
    </button>;
  }
  return <div className="studioShelf">
    {tool('finishes')}
    <div className="shelfRooms" role="group" aria-label="Design by room">{rooms}</div>
    <div className="shelfEditors" role="group" aria-label="Edit the model">{editors}</div>
    {tool('site')}
  </div>;
}

export function StudioPanel({tool,detail,close,children}:{
  tool:StudioTool;detail:string;close:()=>void;children:ReactNode;
}){
  return <aside className="studioPanel" id={`studio-${tool}`} aria-label={names[tool]}>
    <div className="kitchenTitle">
      <div><h2>{names[tool]}</h2><span>{detail}</span></div>
      <button className="iconButton" aria-label={`Close ${tool}`} onClick={close}><X/></button>
    </div>
    {children}
  </aside>;
}
