import { rearWell,rect } from './plan';
import { mainPlan } from './plans';
import type { RailFinish } from './materials';

export type PergolaMaterial='aluminum'|'oak';
export type PergolaColor='natural'|RailFinish;
export const pergolaRanges={
  pergolaWidth:[240,1189],pergolaDepth:[180,320],pergolaHeight:[250,320],
  pergolaGap:[2,25],pergolaAngle:[0,85],pergolaExtension:[0,100],
} as const;
export type PergolaMeasure=keyof typeof pergolaRanges;
// Main's paved terrace is 5.00 m deep, between the west garden wall and the side lightwell.
const terraceRanges={...pergolaRanges,pergolaWidth:[240,1169],pergolaDepth:[180,500]} as const;
export const rangesFor=(plan:string):Record<PergolaMeasure,readonly [number,number]>=>plan==='main'?terraceRanges:pergolaRanges;
export interface PergolaDesign extends Record<PergolaMeasure,number> {
  pergola:boolean;
  pergolaType:'slats'|'louvers'|'fabric';
  pergolaAlign:'west'|'center'|'east';
  pergolaFrame:PergolaMaterial;
  pergolaRoof:PergolaMaterial;
  pergolaFrameColor:PergolaColor;
  pergolaRoofColor:PergolaColor;
}
export const defaultPergola:PergolaDesign={
  pergola:false,pergolaType:'slats',pergolaAlign:'center',
  pergolaFrame:'aluminum',pergolaRoof:'oak',pergolaFrameColor:'black',pergolaRoofColor:'natural',
  pergolaWidth:800,pergolaDepth:320,pergolaHeight:300,pergolaGap:7,pergolaAngle:35,pergolaExtension:100,
};
// The supplied garden drawing roofs the whole 11.50 × 5.00 m terrace.
export const terraceCover:PergolaDesign={...defaultPergola,pergola:true,pergolaAlign:'west',pergolaWidth:1150,pergolaDepth:500};
export const pergolaDefaults=(plan:string)=>plan==='main'?terraceCover:defaultPergola;
export const pergolaKeys=Object.keys(defaultPergola) as (keyof PergolaDesign)[];
export const pergolaPositionKeys=['pergola','pergolaWidth','pergolaDepth','pergolaAlign'] as const;

export function readPergola(params:URLSearchParams,plan=''):PergolaDesign{
  const main=plan==='main',shown=params.get('pergola');
  // Links to Main from before the terrace had a cover add one explicitly, with the older starting size.
  const d=main&&shown!=='on'?{...terraceCover,pergola:shown!=='off'}:{...defaultPergola,pergola:shown==='on'};
  const ranges=rangesFor(plan);
  for(const key of Object.keys(ranges) as PergolaMeasure[]){
    const value=params.get(key),[min,max]=ranges[key];
    if(value&&/^\d+$/.test(value)&&+value>=min&&+value<=max)d[key]=+value;
  }
  const type=params.get('pergolaType'),align=params.get('pergolaAlign');
  if(type==='slats'||type==='louvers'||type==='fabric')d.pergolaType=type;
  if(align==='west'||align==='center'||align==='east')d.pergolaAlign=align;
  for(const key of ['pergolaFrame','pergolaRoof'] as const){
    const value=params.get(key);
    if(value==='aluminum'||value==='oak')d[key]=value;
  }
  for(const key of ['pergolaFrameColor','pergolaRoofColor'] as const){
    const value=params.get(key),rgb=value?.match(/^#?([a-f0-9]{6})$/i);
    if(value==='natural'||value==='black'||value==='white')d[key]=value;
    else if(rgb)d[key]=`#${rgb[1].toLowerCase()}`;
  }
  return d;
}
export function writePergola(params:URLSearchParams,d:PergolaDesign,plan=''){
  const home=pergolaDefaults(plan);
  for(const key of pergolaKeys){
    if(d[key]===home[key])params.delete(key);
    else params.set(key,key==='pergola'?d.pergola?'on':'off':String(d[key]).replace(/^#/,''));
  }
}

// The wall-side rail hangs from the slab above the glass. Only the garden edge
// needs feet, on the paving beyond the basement grilles, not across the doors.
export function pergolaLayout(d:Pick<PergolaDesign,'pergolaWidth'|'pergolaDepth'|'pergolaHeight'|'pergolaAlign'>){
  const width=d.pergolaWidth/100,depth=d.pergolaDepth/100,height=d.pergolaHeight/100;
  const margin=(rangesFor(mainPlan?'main':'').pergolaWidth[1]-d.pergolaWidth)/100;
  const x=(mainPlan?.20:.04)+margin*({west:0,center:.5,east:1}[d.pergolaAlign]),y=rearWell.y;
  const bounds=rect(x,y,x+width,y+depth);
  // Keep an open central bay even on the full-width design.
  const bays=width>6?3:1;
  const supports=Array.from({length:bays+1},(_,i)=>x+.09+(width-.18)*i/bays);
  const posts=supports.map(u=>rect(u-.065,bounds.Y-.155,u+.065,bounds.Y-.025));
  return {bounds,posts,supports,width,depth,height,clear:height-.26};
}
