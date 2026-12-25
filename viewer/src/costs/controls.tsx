import { useRef,useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Costs } from './store';

export type Change=(next:Costs|((c:Costs)=>Costs))=>void;
const digits=(n:number)=>new Intl.NumberFormat('he-IL',{maximumFractionDigits:n}),formats=[digits(0),digits(1),digits(2)];
export const count=(v:number)=>formats[Math.abs(v)>=100?0:Math.abs(v)>=10?1:2].format(v);
export const money=(v:number)=>`${formats[0].format(Math.round(v)||0)} ₪`;
export const short=(v:number)=>Math.abs(v)>=1e6?`${formats[2].format(v/1e6)} מיליון ₪`:Math.abs(v)>=1e4?`${formats[0].format(v/1e3)} אלף ₪`:money(v);
export const omit=<T extends object>(o:T,key:string)=>Object.fromEntries(Object.entries(o).filter(([k])=>k!==key)) as T;

// Typing is committed on Enter or when leaving the field. Escape keeps the old value.
export function Num({value,label,set,min=0,max=1e8,places=2,changed=false,reset}:{
  value:number;label:string;set:(v:number)=>void;min?:number;max?:number;places?:0|1|2;changed?:boolean;reset?:()=>void;
}){
  const [text,setText]=useState<string|null>(null),cancel=useRef(false);
  const parsed=text===null||!text.trim()?NaN:Number(text.replaceAll(',','')),valid=Number.isFinite(parsed)&&parsed>=min&&parsed<=max;
  return <span className="num" data-changed={changed||undefined}>
    <input inputMode="decimal" dir="ltr" autoComplete="off" aria-label={label} aria-invalid={text!==null&&!valid} value={text??formats[places].format(value)}
      onFocus={e=>{cancel.current=false;e.currentTarget.select();}} onChange={e=>setText(e.currentTarget.value)}
      onKeyDown={e=>{
        if(e.key!=='Enter'&&e.key!=='Escape')return;
        cancel.current=e.key==='Escape';e.preventDefault();e.stopPropagation();e.currentTarget.blur();
      }} onBlur={()=>{
        if(!cancel.current&&valid&&Math.abs(parsed-value)>.004)set(parsed);
        setText(null);
      }}/>
    {changed&&reset&&<button className="undoOne" aria-label={`איפוס: ${label}`} title="חזרה לערך המקורי" onClick={reset}><RotateCcw/></button>}
  </span>;
}
export function Choice<T extends string>({label,value,options,select}:{label:string;value:T;options:readonly (readonly [T,string])[];select:(v:T)=>void}){
  return <div className="seg" role="group" aria-label={label}>
    {options.map(([id,name])=><button key={id} aria-pressed={value===id} onClick={()=>select(id)}>{name}</button>)}
  </div>;
}
