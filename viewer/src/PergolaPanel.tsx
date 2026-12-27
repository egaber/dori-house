import { useState } from 'react';
import { ArrowUpRight,EyeOff,Plus,RotateCcw,X } from 'lucide-react';
import { FinishSwitch } from './KitchenPanel';
import { northPergola,pergolaAbove } from './levels';
import { readRailFinish } from './options';
import { pergolaColor } from './pergola';
import { pergolaDefaults,pergolaLayout,rangesFor } from './pergolaDesign';
import { selectedPlan } from './options';
import type { PergolaColor,PergolaDesign,PergolaMaterial,PergolaMeasure } from './pergolaDesign';

type Select=(change:Partial<PergolaDesign>)=>void;
const covers=[
  ['slats','Slats','M2 16H42M6 4V16M14 4V16M22 4V16M30 4V16M38 4V16'],
  ['louvers','Louvers','M2 16H42M3 13L9 4M11 13L17 4M19 13L25 4M27 13L33 4M35 13L41 4'],
  ['fabric','Fabric','M2 5H42M2 5Q7 23 12 5Q17 23 22 5Q27 23 32 5Q37 23 42 5'],
] as const;
const adjust={slats:'pergolaGap',louvers:'pergolaAngle',fabric:'pergolaExtension'} as const;
const fields={
  pergolaWidth:['Width','cm'],pergolaDepth:['Depth','cm'],pergolaHeight:['Roof height','cm'],
  pergolaGap:['Slat gap','cm'],pergolaAngle:['Blade angle','°'],pergolaExtension:['Extension','%'],
} as const;

function Measure({field,design,select}:{field:PergolaMeasure;design:PergolaDesign;select:Select}){
  const [min,max]=rangesFor(selectedPlan.id)[field],[label,unit]=fields[field],value=design[field];
  const [draft,setDraft]=useState<string|null>(null);
  const valid=(v:number)=>Number.isInteger(v)&&v>=min&&v<=max;
  const invalid=draft!==null&&(draft===''||!valid(Number(draft)));
  return <div className="pergolaMeasure">
    <label htmlFor={field}>{label}</label>
    <input type="range" aria-label={`Adjust ${label.toLowerCase()}`} min={min} max={max} value={value}
      aria-valuetext={`${value} ${unit}`} onChange={e=>select({[field]:e.currentTarget.valueAsNumber})}/>
    <input id={field} type="number" inputMode="numeric" min={min} max={max} value={draft??value}
      aria-invalid={invalid} aria-describedby={`${field}-unit`} onChange={e=>{
        setDraft(e.currentTarget.value);
        if(valid(e.currentTarget.valueAsNumber))select({[field]:e.currentTarget.valueAsNumber});
      }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}} onBlur={()=>setDraft(null)}/>
    <span id={`${field}-unit`}>{unit}</span>
    {invalid&&<small role="alert">Enter a whole number from {min} to {max} {unit}.</small>}
  </div>;
}
function Finish({name,material,finish,onMaterial,onColor}:{
  name:string;material:PergolaMaterial|'fabric';finish:PergolaColor;
  onMaterial:(v:PergolaMaterial)=>void;onColor:(v:PergolaColor)=>void;
}){
  const color=pergolaColor(material,finish);
  return <div className="pergolaFinish">
    {material==='fabric'?<div className="pergolaCloth"><span className="eyebrow">{name}</span>Woven fabric</div>:
      <FinishSwitch label={name} options={[['aluminum','Aluminum'],['oak','Oak']]} value={material} select={onMaterial}/>}
    <FinishSwitch label={`${name} color`} options={[['natural','Natural'],['black','Black'],['white','White']]} value={finish} select={onColor}>
      <label className="railColor" data-custom={finish.startsWith('#')} title={`Custom ${name.toLowerCase()} color · ${color}`}>
        <input type="color" aria-label={`Custom ${name.toLowerCase()} color`} value={color}
          onChange={e=>onColor(readRailFinish(e.currentTarget.value))}/>
      </label>
    </FinishSwitch>
  </div>;
}

export function GardenViews({visit,above=pergolaAbove.name}:{visit:(name:string)=>void;above?:string}){
  return <div className="stairViews">
    <button onClick={()=>visit(northPergola.name)}>Garden<ArrowUpRight/></button>
    <button onClick={()=>visit(above)} title={above}>Above<ArrowUpRight/></button>
    <button onClick={()=>visit('Facing the garden')}>Inside<ArrowUpRight/></button>
  </div>;
}

export function PergolaPanel({design:d,select,visit,close}:{
  design:PergolaDesign;select:Select;visit:(name:string)=>void;close:()=>void;
}){
  const [section,setSection]=useState('Roof');
  const {width,depth,height,clear}=pergolaLayout(d);
  const measure=(field:PergolaMeasure)=><Measure key={field} field={field} design={d} select={select}/>;
  return <aside id="pergola-options" className="kitchenPanel pergolaPanel" aria-label="Pergola options" data-section={section}>
    <div className="kitchenTitle">
      <div><h2>North pergola</h2><span>Garden facade · G</span></div>
      {d.pergola&&<><button className="hidePergola" aria-label="Hide pergola" onClick={()=>select({pergola:false})}><EyeOff/>Hide</button>
        <button className="iconButton" aria-label="Reset pergola" title="Restore the original pergola settings"
          onClick={()=>select({...pergolaDefaults(selectedPlan.id),pergola:true})}><RotateCcw/></button></>}
      <button className="iconButton" aria-label="Close pergola options" onClick={close}><X/></button>
    </div>
    <div className="pergolaStats">
      <span>{width.toFixed(2)} × {depth.toFixed(2)} × {height.toFixed(2)} m</span>
      <strong>{(width*depth).toFixed(2)} m²</strong>
    </div>
    {!d.pergola&&<div className="pergolaStart">
      <p>Add shade outside the north windows. Compare fixed slats, tilting louvers and retractable fabric.</p>
      <button className="primary" onClick={()=>select({pergola:true})}><Plus/>Add pergola</button>
    </div>}
    <GardenViews visit={visit}/>
    {d.pergola&&<>
      <div className="seg compactTabs" role="group" aria-label="Pergola settings">
        {['Roof','Materials','Size'].map(name=><button key={name} aria-pressed={name===section} onClick={()=>setSection(name)}>{name}</button>)}
      </div>
      <div className="pergolaCover">
        <div role="group" aria-label="Roof type" className="coverTypes">
          {covers.map(([key,label,path])=><button key={key} aria-pressed={d.pergolaType===key} onClick={()=>select({pergolaType:key})}>
            <svg viewBox="0 0 44 20" aria-hidden="true"><path d={path}/></svg>{label}
          </button>)}
        </div>
        {measure(adjust[d.pergolaType])}
      </div>
      <div className="pergolaMaterials">
        <Finish name="Frame" material={d.pergolaFrame} finish={d.pergolaFrameColor}
          onMaterial={pergolaFrame=>select({pergolaFrame})} onColor={pergolaFrameColor=>select({pergolaFrameColor})}/>
        <Finish name="Roof" material={d.pergolaType==='fabric'?'fabric':d.pergolaRoof} finish={d.pergolaRoofColor}
          onMaterial={pergolaRoof=>select({pergolaRoof})} onColor={pergolaRoofColor=>select({pergolaRoofColor})}/>
      </div>
      <div className="pergolaSize">
        {measure('pergolaWidth')}{measure('pergolaDepth')}{measure('pergolaHeight')}
        <FinishSwitch label="Position" value={d.pergolaAlign} select={pergolaAlign=>select({pergolaAlign})}
          options={[['west','West'],['center','Center'],['east','East']]}/>
        <p>Clear height under beams: <b>{clear.toFixed(2)} m</b></p>
      </div>
    </>}
  </aside>;
}
