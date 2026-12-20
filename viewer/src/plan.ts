import type { GlassStyle } from './edits';
import { mainPlan } from './plans';

// Level-local metres: x is sheet-right and y is sheet-up. Elevations are finished floors.
export type Id = 'B' | 'G' | 'F' | 'A';
export type Pt = [number, number];
export interface Rect { x: number; y: number; X: number; Y: number }
export const rect = (x: number, y: number, X: number, Y: number): Rect => ({ x, y, X, Y });
export const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.X && y >= r.y && y <= r.Y;
export type DoorKind = 'entrance'|'concealed'|'interior'|'country'|'belgian';
export interface Gap { at: number; w: number; h: number; sill?: number; id?: string; pass: boolean; leaf?:DoorKind; swingSide?:1|-1; slider?:{lo:number;hi:number;right?:boolean}; muntins?:boolean; glass?:GlassStyle }
export interface Wall {
  axis: 'x' | 'y'; line: number; lo: number; hi: number; t: number; gaps: Gap[]; height?: number;
  guard?: 'glass';
  stairFace?: {side:1|-1; lo:number; hi:number};
}
export const H = (line: number, lo: number, hi: number, t: number, gaps: Gap[] = [], height?: number): Wall => ({ axis: 'x', line, lo, hi, t, gaps, height });
export const V = (line: number, lo: number, hi: number, t: number, gaps: Gap[] = [], height?: number): Wall => ({ axis: 'y', line, lo, hi, t, gaps, height });
export const glassRail=(axis:Wall['axis'],line:number,lo:number,hi:number,height=1.02):Wall=>
  ({axis,line,lo,hi,t:.08,height,gaps:[],guard:'glass'});
export const interiorHeight = 2.40;
export const groundClearCm = 295;
// Positive swing is toward increasing plan Y on a horizontal wall, X on a vertical wall.
export const door = (at:number,w=.84,swingSide:1|-1=1,leaf:Exclude<DoorKind,'entrance'>='interior'):Gap =>
  ({at,w,h:interiorHeight,pass:true,leaf,swingSide});
export const entrance = (id:string|undefined,at:number,w=1,h=2.80):Gap => ({id,at,w,h,pass:true,leaf:'entrance'});
export function doorSpan(g:Gap) {
  const inset=g.leaf==='belgian'?(g.w-.94)/2:g.leaf==='country'?.034:.028;
  return {lo:g.at+inset,hi:g.at+g.w-inset};
}
export const win = (id: string, at: number, w: number, h: number, sill?: number, pass = false): Gap => ({ id, at, w, h, sill, pass });
export const sillOf = (g: Gap) => g.sill ?? 0; // Display convention for unlabelled tall openings only.
export interface Part { bounds: Rect; bottom: number; top: number; type: 'wall' | 'glass'; glass?:GlassStyle }
export function wallRect(w: Wall, lo: number, hi: number, t = w.t): Rect {
  const c = w.line;
  return w.axis === 'x' ? rect(lo, c-t/2, hi, c+t/2) : rect(c-t/2, lo, c+t/2, hi);
}
export function wallParts(w: Wall, clear: number): Part[] {
  const p: Part[] = [], top = w.height ?? clear;
  if(w.guard==='glass')return [{bounds:wallRect(w,w.lo,w.hi),bottom:0,top,type:'glass'}];
  function add(lo: number, hi: number, b: number, h: number, thickness = 0,glass?:GlassStyle) {
    if (hi-lo > .0001 && h-b > .0001) p.push({ bounds: wallRect(w, lo, hi, thickness || w.t), bottom: b, top: h,
      type: thickness ? 'glass' : 'wall',...(glass?{glass}:{}) });
  }
  let mark = w.lo;
  for (const g of w.gaps) {
    const b = sillOf(g), e = g.at+g.w;
    add(mark, g.at, 0, top); add(g.at,e,0,b); add(g.at,e,b+g.h,top);
    if (g.slider) {
      add(g.at,g.slider.lo,b,b+g.h,.014,g.glass);add(g.slider.hi,e,b,b+g.h,.014,g.glass);
    } else if (g.leaf==='belgian') {
      const {lo,hi}=doorSpan(g);
      add(g.at,lo,b,b+g.h,.010);add(hi,e,b,b+g.h,.010);
    } else if (g.id && !g.leaf && (!g.pass || g.w >= 1.4)) add(g.at, g.pass ? g.at+g.w*.46 : e,b,b+g.h,.032,g.glass);
    mark = e;
  }
  add(mark,w.hi,0,top);
  return p;
}
type LooseKind = 'sofa'|'lounge'|'entryArmchair'|'armchair'|'coffee'|'hamper'|'bed'|'nightstand'|'desk'|'closet'|'entryCloset'|'dining'|'rug'|'media'|'wallTv'|'vanity'|'shower'|'toilet'|'plant'|'art'|'shelf'|'lamp'
  |'shoeBench'|'patioSeat'|'patioTable'|'outdoorKitchen';
export type KitchenSpec = {k:'kitchen';fit:'appliance-wall'|'sink-niche'|'window-run'|'return';integratedFridge?:boolean} | {k:'island';fit:'oak'|'pine';row?:boolean;sourceAngle?:number} | {k:'fridge';fit:'tower'|'recess'|'bank'};
export type InstallationKind='gypsum'|'downlight'|'pendant'|'speaker'|'outlet';
export type Kind = LooseKind | KitchenSpec['k'] | InstallationKind;
export const wardrobeHeight=(ceiling:number)=>ceiling-.015;
export const wardrobeDepth=.60;
export const wardrobeFront=(w:Wall,depth=wardrobeDepth)=>w.line+w.t/2+depth;
export const wallTvCenter=1.14;
export const screenHeight=(width:number)=>width*9/16;
// Dimensions and child offsets remain in model units. Apply the edit once at the pivot.
interface Placement {x:number;y:number;w:number;d:number;a:number;style:number;editScale?:number;deleted?:boolean}
export type FittedKitchen = Placement & KitchenSpec;
export type Installation = Placement & {k:InstallationKind;mountCm:number};
export type Item = (Placement & {k:LooseKind}) | FittedKitchen | Installation;
export const installed=(i:Item):i is Installation=>'mountCm' in i;
// Leave a walk-in at the end of a short shower screen beside a wall.
export function showerScreen(d:number,style:number){
  const gap=style===1||style===2?Math.min(.70,d*.56):0;
  return {length:d-gap,center:(style===1?-gap:gap)/2};
}
export const item = (k:LooseKind, x:number,y:number,w:number,d:number,a=0,style=0):Item => ({k,x,y,w,d,a,style});
export const fitted = (spec:KitchenSpec,x:number,y:number,w:number,d:number,a:number):FittedKitchen => ({...spec,x,y,w,d,a,style:0});
export function placedPoint(i:Item,x:number,y:number):Pt{
  const a=i.a*Math.PI/180,scale=i.editScale??1,c=Math.cos(a)*scale,s=Math.sin(a)*scale;
  return [i.x+c*x-s*y,i.y+s*x+c*y];
}
export function placedRect(i:Item,r:Rect):Rect {
  const pts=[placedPoint(i,r.x,r.y),placedPoint(i,r.x,r.Y),placedPoint(i,r.X,r.y),placedPoint(i,r.X,r.Y)];
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return rect(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
}
export function footprint(i: Item): Rect {
  const a = i.a*Math.PI/180, w = Math.abs(i.w*Math.cos(a))+Math.abs(i.d*Math.sin(a)), d = Math.abs(i.d*Math.cos(a))+Math.abs(i.w*Math.sin(a));
  const half=(i.editScale??1)/2;
  return rect(i.x-w*half,i.y-d*half,i.x+w*half,i.y+d*half);
}
export interface Stop { name: string; pos: Pt; look: Pt; pitch: number; minHorizontalFov?:number; minVerticalFov?:number }
export const stop = (name: string, pos: Pt, look: Pt, pitch = -.055,minHorizontalFov?:number,minVerticalFov?:number): Stop => ({ name,pos,look,pitch,minHorizontalFov,minVerticalFov });
export interface Control { text: string; from: Pt; to: Pt }
export const dim = (text: string, from: Pt, to: Pt): Control => ({text,from,to});
export interface Level {
  id: Id; name: string; subtitle: string; ffl: number; clear: number; offset: Pt;
  floor: Rect[]; deck: Rect[]; wet: Rect[]; raw: Rect[]; walls: Wall[]; items: Item[];
  openAbove?: Rect; openBelow?: Rect;
  cinema?: boolean;
  central?: boolean;
  tvPier?: Pick<Rect,'x'|'X'>;
  eastKitchen?: boolean;
  sketch?: boolean;
  main?: boolean;
  stops: Stop[]; dims: Control[]; notes: string;
}
export const site = {
  plotWidth:mainPlan?15.40:15, yardEnd:28.1, front:mainPlan?-5.855:-5.8, yardFeature:rect(1.0,23.65,8.0,27.15),
  southPool:mainPlan?rect(.22,-5.30,6.72,-3.10):rect(.45,-5.08,6.95,-3.28),
};
export const pools=mainPlan?[site.southPool]:[site.yardFeature,site.southPool];
export const southLawns=mainPlan?[rect(0,-1.858,2.07,-1.18),rect(2.07,-1.858,9.09,0),rect(8.30,-4.755,9.09,-1.858)]:
  [rect(0,-2.95,7.48,-.72),rect(9.55,site.front,site.plotWidth,3.05),rect(12,3.05,site.plotWidth,6.92)];
export const rearLawn=mainPlan?rect(0,21.22,9.75,site.yardEnd):rect(0,20.25,15,site.yardEnd);
export const externalWell=mainPlan?rect(11.89,7.12,13.67,15.96):rect(11.9,7.15,13.21,17.62);
export const rearWell=mainPlan?rect(.20,16.16,6.77,17.44):rect(.2,16.16,11.70,17.42);
export const frontWells=mainPlan?[rect(.20,-.98,1.87,0),rect(9.49,1.82,11.69,3.00)]:[];
export const mainWells=[rearWell,externalWell,...frontWells];
// Attic-local opening over the first-floor service balcony, also cut through the tiles.
export const mainServiceVoid=rect(.90,3.88,2.48,6.58);
export const trees=mainPlan?[[2.08,22.05,3.68,42],[7.35,24.88,4.3,353],[.95,-1.85,2.85,92]] as const:
  [[2.08,21.05,3.68,42],[12.35,24.88,4.3,353],[13.88,19.73,2.92,79],[.95,-1.85,2.85,92]] as const;
