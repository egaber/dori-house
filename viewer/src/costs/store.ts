import { assumptions,defaultFactors,factorKeys,type Factors } from './assumptions';
import type { Section } from './bill';
import { split,type Side,type Split } from './geometry';
import { priceKeys,prices,type PriceKey } from './prices';
import { stageIds,stages,type StageId,type TaskEdit } from './schedule';
import { grades as gradeList,specIds,type Grade,type Grades } from './specs';

export type Scope='all'|Side;
export interface LineEdit {qty?:Split;price?:number;on?:boolean}
export interface Custom {id:string;section:Section;title:string;unit:string;qty:number;price:number;stage:StageId}
export interface Costs {
  scope:Scope;grades:Grades;prices:Partial<Record<PriceKey,number>>;factors:Partial<Factors>;
  lines:Record<string,LineEdit>;custom:Custom[];start:string;week:5|6;tasks:Partial<Record<StageId,TaskEdit>>;
}
export const sameGrade=(grade:Grade)=>Object.fromEntries(specIds.map(id=>[id,grade])) as Grades;
export const defaultCosts:Costs={scope:'all',grades:sameGrade('regular'),prices:{},factors:{},lines:{},custom:[],start:'2027-01-03',week:5,tasks:{}};
export const factorsOf=(c:Costs):Factors=>({...defaultFactors,...c.factors});
export const priceOf=(c:Costs,key:PriceKey)=>c.prices[key]??prices[key].value;

// ---------- Stored and imported estimates ----------
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const amount=(v:unknown,max=1e8):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
const text=(v:unknown,max:number)=>typeof v==='string'?v.slice(0,max):'';
const entries=(v:unknown)=>plain(v)?Object.entries(v).slice(0,1000):[];
export const factorRange=(key:keyof Factors)=>{const {low,high}=assumptions[key];return {min:Math.min(0,low),max:Math.max(high*3,1)};};
// Keep every valid value and ignore the rest, so an older file still opens.
export function readCosts(value:unknown):Costs|null{
  if(!plain(value))return null;
  const c:Costs={...defaultCosts,grades:{...defaultCosts.grades},prices:{},factors:{},lines:{},custom:[],tasks:{}};
  if(value.scope==='N'||value.scope==='S')c.scope=value.scope;
  if(value.week===6)c.week=6;
  if(typeof value.start==='string'&&/^20\d\d-\d\d-\d\d$/.test(value.start)&&!Number.isNaN(Date.parse(value.start)))c.start=value.start;
  const from=(v:unknown):Record<string,unknown>=>plain(v)?v:{};
  const levels=from(value.grades),money=from(value.prices),factors=from(value.factors),tasks=from(value.tasks);
  for(const id of specIds)if((gradeList as readonly unknown[]).includes(levels[id]))c.grades[id]=levels[id] as Grade;
  for(const key of priceKeys)if(Object.hasOwn(money,key)&&amount(money[key]))c.prices[key]=money[key];
  for(const key of factorKeys){
    const v=factors[key],{min,max}=factorRange(key);
    if(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max)c.factors[key]=v;
  }
  for(const [key,edit] of entries(value.lines)){
    if(!/^[\w-]{1,40}$/.test(key)||key==='__proto__'||!plain(edit))continue;
    const e:LineEdit={},q=edit.qty;
    if(plain(q)&&amount(q.N)&&amount(q.S))e.qty=split(q.N,q.S);
    if(amount(edit.price))e.price=edit.price;
    if(typeof edit.on==='boolean')e.on=edit.on;
    if(Object.keys(e).length)c.lines[key]=e;
  }
  for(const id of stageIds){
    const edit=tasks[id];
    if(!plain(edit))continue;
    const e:TaskEdit={},whole=(v:unknown,max:number):v is number=>amount(v,max)&&Number.isInteger(v)&&v>=1;
    if(whole(edit.crew,60))e.crew=edit.crew;
    if(whole(edit.days,600))e.days=edit.days;
    if(Object.keys(e).length)c.tasks[id]=e;
  }
  if(Array.isArray(value.custom))for(const row of value.custom.slice(0,200)){
    if(!plain(row)||typeof row.id!=='string'||!/^c\d{1,6}$/.test(row.id)||c.custom.some(r=>r.id===row.id)||!amount(row.qty)||!amount(row.price))continue;
    c.custom.push({id:row.id,section:row.section==='shell'||row.section==='soft'?row.section:'finish',title:text(row.title,120),unit:text(row.unit,20),
      qty:row.qty,price:row.price,stage:typeof row.stage==='string'&&Object.hasOwn(stages,row.stage)?row.stage as StageId:'tests'});
  }
  return c;
}
const storageKey=(plan:string)=>`dori:costs:${plan}`;
export function loadCosts(plan:string):Costs{
  try{
    const raw=localStorage.getItem(storageKey(plan));
    return raw&&readCosts(JSON.parse(raw))||defaultCosts;
  }catch(e){
    if(!(e instanceof SyntaxError||e instanceof DOMException&&e.name==='SecurityError'))throw e;
    console.warn('Cannot read the saved cost estimate. Using the defaults.',e);
    return defaultCosts;
  }
}
// False when this browser refuses to store the estimate.
export function saveCosts(plan:string,c:Costs){
  try{localStorage.setItem(storageKey(plan),JSON.stringify(c));return true;}
  catch(e){
    if(!(e instanceof DOMException&&(e.name==='SecurityError'||e.name==='QuotaExceededError')))throw e;
    return false;
  }
}
