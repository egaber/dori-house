import { groundClearCm,rect } from './plan';
import type { Item,Level,Rect } from './plan';
import type { Arrangement } from './edits';
import type { Glazing,GroundOptions } from './gardenDesign';
import { catalog,mounts } from './catalog';
import { mainPlan } from './plans';
import { defaultPergola,readPergola,writePergola,type PergolaDesign } from './pergolaDesign';

export const ceilingOptions={none:'ללא הנמכה',kitchen:'מטבח צפוני',living:'סלון צפוני',north:'מטבח וסלון צפוניים',ground:'כל קומת הקרקע'} as const;
export interface HeightDesign {
  personHeight:number;
  thirdPerson:boolean;
  glazingDrop:number;
  ceiling:'none'|'ground';
  gypsumDrop:number;
  gypsumGap:number;
  perimeterLed:boolean;
  curtains:boolean;
}
const dimensions=['personHeight','glazingDrop','gypsumDrop','gypsumGap'] as const;
const switches=['thirdPerson','perimeterLed','curtains'] as const;
export const heightKeys=[...dimensions,...switches,'ceiling'] as const;
export const defaultHeights:HeightDesign={
  personHeight:160,thirdPerson:false,glazingDrop:0,ceiling:'none',gypsumDrop:catalog.gypsum.piece.mountCm,
  gypsumGap:15,perimeterLed:true,curtains:false,
};
export const minLedGap=2,minCurtainGap=12;
// Scale the eye line with the figure: 10 cm below the crown at 1.60 m.
export const eyeHeight=(cm:number)=>cm/100*(1.50/1.60);
// A sliding passage needs at least 2 m of glass. Shorter individual edits become fixed panes.
export const heightRanges={personHeight:{min:100,max:210},glazingDrop:{min:0,max:groundClearCm-200},gypsumDrop:mounts.gypsum,gypsumGap:{min:0,max:50}};
export function validHeight(key:keyof typeof heightRanges,cm:number){
  const {min,max}=heightRanges[key];
  return Number.isInteger(cm)&&cm>=min&&cm<=max;
}
export function readHeights(params:URLSearchParams):HeightDesign{
  const d={...defaultHeights};
  if(params.get('ceiling')==='ground')d.ceiling='ground';
  for(const key of dimensions){
    const value=params.get(key);
    if(value&&/^\d+$/.test(value)&&validHeight(key,+value))d[key]=+value;
  }
  for(const key of switches){
    const value=params.get(key);
    if(value==='on'||value==='off')d[key]=value==='on';
  }
  return d;
}
export function writeHeights(params:URLSearchParams,d:HeightDesign){
  for(const key of heightKeys){
    if(d[key]===defaultHeights[key])params.delete(key);
    else params.set(key,typeof d[key]==='boolean'?(d[key]?'on':'off'):String(d[key]));
  }
}
export const groundDrop=(d:Partial<HeightDesign>)=>d.ceiling==='ground'?d.gypsumDrop??defaultHeights.gypsumDrop:0;
export function perimeterOptions(d:Partial<HeightDesign>){
  const gap=groundDrop(d)?d.gypsumGap??defaultHeights.gypsumGap:0;
  return {gap,led:gap>=minLedGap&&(d.perimeterLed??defaultHeights.perimeterLed),curtains:gap>=minCurtainGap&&!!d.curtains};
}
export const entryDepths=[30,35,40,45,50,55,60] as const;
export const entryBay=.60;
export interface EntryDesign {
  entryDepth:typeof entryDepths[number];
  entryStorage:'all'|'bench'|'bench-plus';
  entryBench:'door'|'after';
  entryEnd:'plain'|'oak';
}
export const entryKeys=['entryDepth','entryStorage','entryBench','entryEnd'] as const;
export const defaultEntry:EntryDesign={entryDepth:60,entryStorage:'all',entryBench:'door',entryEnd:'plain'};
export function readEntry(params:URLSearchParams):EntryDesign{
  const depth=params.get('entryDepth'),storage=params.get('entryStorage');
  return {
    entryDepth:entryDepths.find(cm=>String(cm)===depth)??defaultEntry.entryDepth,
    entryStorage:storage==='bench'||storage==='bench-plus'?storage:'all',
    entryBench:params.get('entryBench')==='after'?'after':'door',
    entryEnd:params.get('entryEnd')==='oak'?'oak':'plain',
  };
}
export function writeEntry(params:URLSearchParams,d:EntryDesign){
  for(const key of entryKeys){
    if(d[key]===defaultEntry[key])params.delete(key);
    else params.set(key,String(d[key]));
  }
}
// Main's door is recessed 10 cm behind the adjacent cupboard backing.
export const entryProjection=(d:EntryDesign)=>d.entryStorage==='all'?d.entryDepth/100+(mainPlan?.10:0):0;
export interface HomeDesign extends EntryDesign,PergolaDesign {
  gardenTrees:boolean;
  ceiling:keyof typeof ceilingOptions;
  kitchenSwap:boolean;
  curtains:boolean;
  flooring:'original'|'herringbone';
}
export const defaultHome:HomeDesign={gardenTrees:true,ceiling:'none',kitchenSwap:false,curtains:false,flooring:'original',...defaultEntry,...defaultPergola};
export function readHome(params:URLSearchParams):HomeDesign{
  const ceiling=params.get('ceiling');
  return {
    gardenTrees:params.get('gardenTrees')!=='off',...readPergola(params),
    ceiling:ceiling&&Object.hasOwn(ceilingOptions,ceiling)?ceiling as HomeDesign['ceiling']:'none',
    kitchenSwap:params.get('kitchenSwap')==='on',curtains:params.get('curtains')==='on',
    flooring:params.get('flooring')==='herringbone'?'herringbone':'original',
    ...readEntry(params),
  };
}
export function writeHome(params:URLSearchParams,d:HomeDesign){
  writePergola(params,d);
  for(const key of Object.keys(defaultHome) as (keyof HomeDesign)[]){
    if(Object.hasOwn(defaultPergola,key))continue;
    if(d[key]===defaultHome[key])params.delete(key);
    else params.set(key,typeof d[key]==='boolean'?(d[key]?'on':'off'):String(d[key]));
  }
}
export const mainEntry=(l:Level,i:Item)=>l.id==='G'&&i.k==='entryCloset'&&i.y>10;
export const extraEntry=(l:Level,i:Item)=>l.id==='G'&&i.k==='closet'&&i.style===1&&i.y>10;
export const northEntry=(l:Level,i:Item)=>mainEntry(l,i)||extraEntry(l,i);
export function ceilingZones(l:Level,mode:HomeDesign['ceiling']):Rect[]{
  if(l.id!=='G'||mode==='none')return [];
  if(mode==='ground')return l.floor;
  if(mode==='north')return [rect(0,10.58,11.97,16.16)];
  const kitchen=l.items.find(i=>i.k==='kitchen'&&i.fit!=='sink-niche');
  const leftKitchen=!!kitchen&&kitchen.x<6;
  return [(mode==='kitchen')===leftKitchen?rect(0,10.58,6.12,16.16):rect(6.12,10.58,11.97,16.16)];
}
export type Ceiling=HomeDesign['ceiling']|GroundOptions&Arrangement&{glazing?:Glazing};
