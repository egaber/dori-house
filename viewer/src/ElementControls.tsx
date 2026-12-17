import { useId,useRef,useState } from 'react';
import { ArrowLeft,ArrowRight,Focus,Minus,Plus,RotateCcw,Trash2 } from 'lucide-react';
import type { GlassStyle,OpeningEdit } from './edits';
import { maxScale,minScale } from './edits';
import type { Dimension,Opening } from './openings';
import { sillOf,type Level } from './plan';

const cm=(m:number)=>Math.round(m*100);

export function NumberField({label,value,disabled,unit='cm',update}:{label:string;value:number;disabled:boolean;unit?:string;update:(n:number)=>void}){
  const [text,setText]=useState<string|null>(null),cancel=useRef(false);
  return <label className="editNumber"><span>{label}</span>
    <span><input aria-label={`${label} (${unit})`} type="number" step={1} value={text??value} disabled={disabled}
      onFocus={e=>{cancel.current=false;e.currentTarget.select();}} onChange={e=>setText(e.currentTarget.value)}
      onKeyDown={e=>{
        if(e.key==='Enter'||e.key==='Escape'){
          cancel.current=e.key==='Escape';e.preventDefault();e.stopPropagation();e.currentTarget.blur();
        }
      }} onBlur={e=>{
        const n=e.currentTarget.valueAsNumber;
        if(!cancel.current&&text!==null&&n!==value)update(n);
        setText(null);
      }}/><small>{unit}</small></span>
  </label>;
}
export function ScaleControls({value,disabled,update}:{value:number;disabled:boolean;update:(v:number)=>void}){
  return <div className="scaleControls">
    <button disabled={disabled||value<=minScale} aria-label="Shrink piece" onClick={()=>update(Math.max(minScale,value-5))}><Minus/></button>
    <NumberField label="Scale" unit="%" value={value} disabled={disabled} update={update}/>
    <button disabled={disabled||value>=maxScale} aria-label="Enlarge piece" onClick={()=>update(Math.min(maxScale,value+5))}><Plus/></button>
  </div>;
}
export function ElementActions({deleted,original,changed,thing,remove,reset}:{
  deleted:boolean;original:boolean;changed:boolean;thing:'piece'|'opening';remove:()=>void;reset:()=>void;
}){
  return <div className="editPair elementActions">
    <button className="resetPiece" onClick={reset} disabled={original||!changed}>Reset {thing}</button>
    <button className={deleted?'bringBack':'removeElement'} disabled={original} onClick={remove}>
      {deleted?<RotateCcw/>:<Trash2/>}{deleted?'Restore':'Delete'} {thing}
    </button>
  </div>;
}
function Elevation({opening,clear}:{opening:Opening;clear:number}){
  const pattern=useId(),{gap:g,deleted}=opening;
  const scale=Math.min(69/clear,176/g.w),w=g.w*scale,h=g.h*scale,bottom=43+clear*scale/2;
  const x=108-w/2,y=bottom-(sillOf(g)+g.h)*scale;
  return <svg className="elevation" viewBox="0 0 216 88" role="img"
    aria-label={deleted?'Filled wall':`Elevation: ${cm(g.w)} by ${cm(g.h)} cm, ${cm(sillOf(g))} cm above floor`}>
    <defs><pattern id={pattern} patternUnits="userSpaceOnUse" width="4" height="8">
      <path d="M1 0V8" stroke="var(--cp-accent)" strokeOpacity=".45" strokeWidth="1.2"/>
    </pattern></defs>
    <rect x="8" y={86-bottom} width="200" height={scale*clear} fill="var(--cp-surface-soft)"/>
    <path d={`M6 ${86-bottom}H210 M6 ${bottom}H210`} stroke="var(--cp-border-strong)" strokeWidth="1.4"/>
    {!deleted&&<>
      <rect x={x} y={y} width={w} height={h} stroke="var(--cp-accent)" strokeWidth="1.7"
        fill={g.glass==='reeded'?`url(#${pattern})`:g.glass==='frosted'?'var(--cp-border)':'var(--cp-surface)'}/>
      <path d={`M${x+w/2} ${y}v${h}`} stroke="var(--cp-accent)" strokeWidth="1"/>
      {g.glass!=='reeded'&&g.glass!=='frosted'&&w>20&&h>16&&
        <path d={`M${x+w*.25-4} ${y+h/2+4}l8 -8m-4 10l6 -6`} stroke="var(--cp-border-strong)" strokeWidth="1.3"/>}
    </>}
  </svg>;
}
function openingName(l:Level,{home,deleted}:Opening){
  const id=home.id;
  const description=l.eastKitchen&&id==='G03'?'Worktop window':home.slider?'Sliding doors':home.pass?'Glazed passage':sillOf(home)>0?'Window':'Full-height glass';
  return `${id} · ${description}${deleted?' (deleted)':''}`;
}
interface WindowProps {
  level:Level;windows:Opening[];opening:Opening;edit?:OpeningEdit;original:boolean;wallView:boolean;hasTour:boolean;
  select:(w:Opening)=>void;focus:()=>void;toggleWall:()=>void;
  dimension:(field:Dimension,n:number)=>void;chooseGlass:(style:GlassStyle)=>void;remove:()=>void;reset:()=>void;
}
export function WindowControls({level,windows,opening,edit,original,wallView,hasTour,select,focus,toggleWall,dimension,chooseGlass,remove,reset}:WindowProps){
  const {gap:g,home,wall,deleted}=opening,clear=wall.height??level.clear;
  const locked=original||deleted,offset=edit?.offset??0;
  const field=(key:Dimension,label:string,value:number)=>
    <NumberField label={label} value={value} disabled={locked} update={n=>dimension(key,n)}/>;
  return <section className="windowControls" aria-label="Window properties">
    <div className="pieceChoice">
      <select aria-label="Window or glazed door" value={opening.key} onChange={e=>{
        const found=windows.find(w=>w.key===e.target.value);if(found)select(found);
      }}>{windows.map(w=><option key={w.key} value={w.key}>{openingName(level,w)}</option>)}</select>
      <button className="iconButton" title="Zoom to opening" aria-label="Zoom to opening" onClick={focus}><Focus/></button>
    </div>
    <div className="elevationCard">
      <Elevation opening={opening} clear={clear}/>
      <div><span>Wall · {cm(clear)} cm</span><button disabled={!hasTour} aria-pressed={wallView} onClick={toggleWall}>{wallView?'Overhead':'Wall view'}</button></div>
    </div>
    {!deleted?<><div className="apertureSizes">
      {field('width','Width',cm(g.w))}{field('height','Height',cm(g.h))}
      {field('sill','From floor',cm(sillOf(g)))}{field('top','From ceiling',cm(clear-sillOf(g)-g.h))}
    </div>
    <div className="scaleControls">
      <button disabled={locked} onClick={()=>dimension('offset',offset-5)} aria-label="Move opening back 5 cm"><ArrowLeft/></button>
      {field('offset','Along wall',offset)}
      <button disabled={locked} onClick={()=>dimension('offset',offset+5)} aria-label="Move opening forward 5 cm"><ArrowRight/></button>
    </div>
    <div className="seg glassPicker" role="group" aria-label="Glass type">
      {([['clear','Clear'],['frosted','Frosted'],['reeded','Reeded']] as const).map(([style,label])=>
        <button key={style} disabled={locked} aria-pressed={(g.glass??'clear')===style}
          title={style==='reeded'?'Vertical privacy glass · זכוכית סבתא':undefined} onClick={()=>chooseGlass(style)}>
          <i aria-hidden="true" data-glass={style}/>{label}
        </button>)}
    </div>
    <p>Reeded · <span lang="he" dir="rtl">זכוכית סבתא</span> · Vertical flutes for privacy</p>
    {home.pass&&<p>{g.pass?'Raising the sill closes this passage.':sillOf(g)>0?'Fixed glazing · lower the sill to reopen the passage.':
      'Fixed glazing · enlarge the opening to restore the passage.'}</p>}
    </>:<p>This opening has been filled with wall.</p>}
    <ElementActions thing="opening" deleted={deleted} original={original} changed={!!edit} remove={remove} reset={reset}/>
  </section>;
}
