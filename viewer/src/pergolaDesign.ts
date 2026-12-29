import { rearWell,rect } from './plan';
import { mainPlan } from './plans';
import type { RailFinish } from './materials';

export type PergolaMaterial='aluminum'|'oak';
export type PergolaColor='natural'|RailFinish;
// The paved terrace is 5.00 m deep and as wide as the garden facade, with every plan.
export const pergolaRanges={
  pergolaWidth:[240,1189],pergolaDepth:[180,500],pergolaHeight:[250,320],
  pergolaGap:[2,25],pergolaAngle:[0,85],pergolaExtension:[0,100],
} as const;
export type PergolaMeasure=keyof typeof pergolaRanges;
export interface PergolaDesign extends Record<PergolaMeasure,number> {
  pergola:boolean;
  pergolaType:'slats'|'louvers'|'fabric';
  pergolaAlign:'west'|'center'|'east';
  pergolaFrame:PergolaMaterial;
  pergolaRoof:PergolaMaterial;
  pergolaFrameColor:PergolaColor;
  pergolaRoofColor:PergolaColor;
}
// The supplied garden drawing roofs the whole 11.50 × 5.00 m terrace.
export const defaultPergola:PergolaDesign={
  pergola:true,pergolaType:'slats',pergolaAlign:'west',
  pergolaFrame:'aluminum',pergolaRoof:'oak',pergolaFrameColor:'black',pergolaRoofColor:'natural',
  pergolaWidth:1150,pergolaDepth:500,pergolaHeight:300,pergolaGap:7,pergolaAngle:35,pergolaExtension:100,
};
export const pergolaKeys=Object.keys(defaultPergola) as (keyof PergolaDesign)[];
export const pergolaPositionKeys=['pergola','pergolaWidth','pergolaDepth','pergolaAlign'] as const;

export function readPergola(params:URLSearchParams):PergolaDesign{
  const d:PergolaDesign={...defaultPergola,pergola:params.get('pergola')!=='off'};
  for(const key of Object.keys(pergolaRanges) as PergolaMeasure[]){
    const value=params.get(key),[min,max]=pergolaRanges[key];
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
export function writePergola(params:URLSearchParams,d:PergolaDesign){
  for(const key of pergolaKeys){
    if(d[key]===defaultPergola[key])params.delete(key);
    else params.set(key,key==='pergola'?d.pergola?'on':'off':String(d[key]).replace(/^#/,''));
  }
}

// The wall-side rail hangs from the slab above the glass. Only the garden edge
// needs feet, on the paving beyond the basement grilles, not across the doors.
export function pergolaLayout(d:Pick<PergolaDesign,'pergolaWidth'|'pergolaDepth'|'pergolaHeight'|'pergolaAlign'>){
  const width=d.pergolaWidth/100,depth=d.pergolaDepth/100,height=d.pergolaHeight/100;
  const margin=Math.max(0,(mainPlan?1169:1189)-d.pergolaWidth)/100;
  const x=(mainPlan?.20:.04)+margin*({west:0,center:.5,east:1}[d.pergolaAlign]),y=rearWell.y;
  const bounds=rect(x,y,x+width,y+depth);
  // Keep an open central bay even on the full-width design.
  const bays=width>6?3:1;
  const supports=Array.from({length:bays+1},(_,i)=>x+.09+(width-.18)*i/bays);
  const posts=supports.map(u=>rect(u-.065,bounds.Y-.155,u+.065,bounds.Y-.025));
  return {bounds,posts,supports,width,depth,height,clear:height-.26};
}
