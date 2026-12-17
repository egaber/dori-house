import { useState } from 'react';
import { RotateCcw,X } from 'lucide-react';
import { GardenViews } from './PergolaPanel';
import { gardenAbove } from './levels';
import { clock,mapBearing,sunAt,validBearing,type SunPosition,type SunSettings } from './solar';

const seasons=[['Spring','03-20'],['Summer','06-21'],['Autumn','09-22'],['Winter','12-21']];
function heading(angle:number){
  const compass=['N','NE','E','SE','S','SW','W','NW'];
  return `${Math.round(angle)%360}° ${compass[Math.round(angle/45)%8]}`;
}
function SunCompass({sun}:{sun:SunPosition}){
  const {azimuth,elevation,bearing}=sun;
  return <div className="sunCompass">
    <svg viewBox="-56 -56 112 112" aria-hidden="true" fill="none">
      <circle r="40" stroke="var(--cp-border)"/>
      {['N','E','S','W'].map((label,i)=><text key={label} textAnchor="middle" dominantBaseline="central"
        transform={`rotate(${90*i}) translate(0 -49) rotate(${-90*i})`}>{label}</text>)}
      <g transform={`rotate(${bearing})`}>
        <rect x="-10" y="-15" width="20" height="30" fill="var(--cp-surface)" stroke="var(--cp-border-strong)"/>
        <path d="M-10 -15H10" stroke="var(--cp-accent)" strokeWidth="4"/>
      </g>
      {elevation>0&&<g transform={`rotate(${azimuth})`} stroke="var(--cp-accent)" strokeWidth="2">
        <path d="M0 -30V0" strokeDasharray="3 3"/>
        <circle cy="-34" r="5" fill="var(--cp-warning)"/>
        <path d="M0 0V35m-5 -6 5 6 5 -6"/>
      </g>}
    </svg>
    <dl>
      <dt>Sun</dt><dd>{heading(azimuth)}</dd>
      <dt>Elevation</dt><dd>{elevation.toFixed(1)}°</dd>
      {elevation>0?<><dt>Shadow</dt><dd>{heading(azimuth+180)}</dd></>:<dd className="noSun">No direct sun</dd>}
    </dl>
  </div>;
}

export function SolarPanel({sun,select,visit,close,cutaway}:{
  sun:SunPosition;select:(value:SunPosition,sliding?:boolean)=>void;visit:(name:string)=>void;close:()=>void;cutaway:boolean;
}){
  const [problem,setProblem]=useState(''),[draft,setDraft]=useState<string|null>(null);
  const invalidBearing=draft!==null&&(draft===''||!validBearing(Number(draft)));
  function update(change:Partial<SunSettings>,sliding=false){
    let position=sunAt({...sun,...change});
    // Let keyboard steps on the slider cross the missing hour at the start of DST.
    if(!position&&sliding&&change.minute!==undefined){
      const hourStart=Math.floor(change.minute/60)*60;
      position=sunAt({...sun,minute:hourStart+(change.minute>sun.minute?60:-1)});
    }
    if(!position){
      setProblem('Choose a valid date (2000–2099) and time. Israel skips an hour when daylight saving starts.');
      return;
    }
    setProblem('');select(position,sliding);
  }
  const time=clock(sun.minute);
  return <aside id="solar-options" className="kitchenPanel solarPanel" aria-label="Sun and shadow options">
    <div className="kitchenTitle">
      <div><h2>Sun &amp; shadow</h2><span>Ra’anana · Israel time (UTC+{sun.offset})</span></div>
      <button className="iconButton" aria-label="Close sun and shadow options" onClick={close}><X/></button>
    </div>
    <GardenViews visit={visit} above={gardenAbove.name}/>
    <div className="seg" role="group" aria-label="Season">
      {seasons.map(([name,day])=><button key={day} aria-pressed={sun.date.endsWith(day)}
        onClick={()=>update({date:`${sun.date.slice(0,4)}-${day}`})}>{name}</button>)}
    </div>
    <div className="solarWhen">
      <input type="date" aria-label="Solar date" required min="2000-01-01" max="2099-12-31" value={sun.date}
        onChange={e=>update({date:e.currentTarget.value})}/>
      <input type="time" aria-label="Israel time" required value={time}
        onChange={e=>update({minute:e.currentTarget.valueAsNumber/60000})}/>
    </div>
    <div className="solarDay">
      <div className="sunTrack" aria-hidden="true">
        <span style={{left:`${100*sun.sunrise/1439}%`,width:`${100*(sun.sunset-sun.sunrise)/1439}%`}}/>
      </div>
      <input type="range" min="0" max="1439" value={sun.minute} aria-label="Time of day" aria-valuetext={`${time} Israel time`}
        onChange={e=>update({minute:e.currentTarget.valueAsNumber},true)}/>
      <div className="sunTimes">
        <span>Sunrise<b>{clock(sun.sunrise)}</b></span>
        <button onClick={()=>update({minute:sun.noon})} title="Jump to solar noon">Solar noon<b>{clock(sun.noon)}</b></button>
        <span>Sunset<b>{clock(sun.sunset)}</b></span>
      </div>
    </div>
    {problem&&<p role="alert">{problem}</p>}
    {cutaway&&<p>Cutaway removes roofs and walls. Choose Above or Inside for full building shadows.</p>}
    <SunCompass sun={sun}/>
    <div className="solarAxis">
      <label htmlFor="garden-bearing">Garden bearing (°)</label>
      <input id="garden-bearing" type="number" min="-90" max="90" step="0.1" required value={draft??sun.bearing} aria-invalid={invalidBearing}
        onBlur={()=>setDraft(null)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
        onChange={e=>{
          const field=e.currentTarget;
          setDraft(field.value);
          if(validBearing(field.valueAsNumber))update({bearing:field.valueAsNumber});
        }}/>
      <button className="iconButton" aria-label="Reset garden bearing" title="Use the map estimate" onClick={()=>update({bearing:mapBearing})}><RotateCcw/></button>
    </div>
    {invalidBearing&&<p role="alert">Enter −90° to 90° with at most one decimal place.</p>}
    <p>The bold edge faces the garden. Google Maps estimate: {mapBearing}° east of true north, not surveyed. Use negative angles for west. Boundary photos do not cast shadows.</p>
  </aside>;
}
