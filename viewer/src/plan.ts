// Level-local metres: x is sheet-right and y is sheet-up. Elevations are finished floors.
export type Id = 'B' | 'G' | 'F' | 'A';
export type Pt = [number, number];
export interface Rect { x: number; y: number; X: number; Y: number }
export const rect = (x: number, y: number, X: number, Y: number): Rect => ({ x, y, X, Y });
export const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.X && y >= r.y && y <= r.Y;
export interface Gap { at: number; w: number; h: number; sill?: number; id?: string; pass: boolean; leaf?:'entrance'|'concealed' }
export interface Wall { axis: 'x' | 'y'; line: number; lo: number; hi: number; t: number; gaps: Gap[]; height?: number }
export const H = (line: number, lo: number, hi: number, t: number, gaps: Gap[] = [], height?: number): Wall => ({ axis: 'x', line, lo, hi, t, gaps, height });
export const V = (line: number, lo: number, hi: number, t: number, gaps: Gap[] = [], height?: number): Wall => ({ axis: 'y', line, lo, hi, t, gaps, height });
export const door = (at: number, w = .84): Gap => ({ at, w, h: 2.12, pass: true });
export const entrance = (id:string,at:number,w=1):Gap => ({id,at,w,h:2.80,pass:true,leaf:'entrance'});
export const win = (id: string, at: number, w: number, h: number, sill?: number, pass = false): Gap => ({ id, at, w, h, sill, pass });
export const sillOf = (g: Gap) => g.sill ?? 0; // Display convention for unlabelled tall openings only.
export interface Part { bounds: Rect; bottom: number; top: number; type: 'wall' | 'glass' }
export function wallRect(w: Wall, lo: number, hi: number, t = w.t): Rect {
  const c = w.line;
  return w.axis === 'x' ? rect(lo, c-t/2, hi, c+t/2) : rect(c-t/2, lo, c+t/2, hi);
}
export function wallParts(w: Wall, clear: number): Part[] {
  const p: Part[] = [], top = w.height ?? clear;
  function add(lo: number, hi: number, b: number, h: number, glass = false) {
    if (hi-lo > .0001 && h-b > .0001) p.push({ bounds: wallRect(w, lo, hi, glass ? .032 : w.t), bottom: b, top: h, type: glass ? 'glass' : 'wall' });
  }
  let mark = w.lo;
  for (const g of w.gaps) {
    const b = sillOf(g), e = g.at+g.w;
    add(mark, g.at, 0, top); add(g.at,e,0,b); add(g.at,e,b+g.h,top);
    if (g.id && !g.leaf && (!g.pass || g.w >= 1.4)) add(g.at, g.pass ? g.at+g.w*.46 : e,b,b+g.h,true);
    mark = e;
  }
  add(mark,w.hi,0,top);
  return p;
}
type LooseKind = 'sofa'|'lounge'|'coffee'|'bed'|'desk'|'closet'|'entryCloset'|'dining'|'rug'|'media'|'vanity'|'shower'|'toilet'|'plant'|'art'|'shelf'|'lamp';
export type KitchenSpec = {k:'kitchen';fit:'appliance-wall'|'low-galley'|'window-run'} | {k:'island';fit:'oak'|'pine'} | {k:'fridge';fit:'tower'};
export type Kind = LooseKind | KitchenSpec['k'];
export const wardrobeHeight=(ceiling:number)=>ceiling-.015;
interface Placement {x:number;y:number;w:number;d:number;a:number;style:number}
export type FittedKitchen = Placement & KitchenSpec;
export type Item = (Placement & {k:LooseKind}) | FittedKitchen;
export const item = (k:LooseKind, x:number,y:number,w:number,d:number,a=0,style=0):Item => ({k,x,y,w,d,a,style});
export const fitted = (spec:KitchenSpec,x:number,y:number,w:number,d:number,a:number):FittedKitchen => ({...spec,x,y,w,d,a,style:0});
export function placedPoint(i:Item,x:number,y:number):Pt{
  const a=i.a*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return [i.x+c*x-s*y,i.y+s*x+c*y];
}
export function placedRect(i:Item,r:Rect):Rect {
  const pts=[placedPoint(i,r.x,r.y),placedPoint(i,r.x,r.Y),placedPoint(i,r.X,r.y),placedPoint(i,r.X,r.Y)];
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return rect(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
}
export function footprint(i: Item): Rect {
  const a = i.a*Math.PI/180, w = Math.abs(i.w*Math.cos(a))+Math.abs(i.d*Math.sin(a)), d = Math.abs(i.d*Math.cos(a))+Math.abs(i.w*Math.sin(a));
  return rect(i.x-w/2,i.y-d/2,i.x+w/2,i.y+d/2);
}
export interface Stop { name: string; pos: Pt; look: Pt; pitch: number }
export const stop = (name: string, pos: Pt, look: Pt, pitch = -.055): Stop => ({ name,pos,look,pitch });
export interface Control { text: string; from: Pt; to: Pt }
export const dim = (text: string, from: Pt, to: Pt): Control => ({text,from,to});
export interface Level {
  id: Id; name: string; subtitle: string; ffl: number; clear: number; offset: Pt;
  floor: Rect[]; deck: Rect[]; wet: Rect[]; raw: Rect[]; walls: Wall[]; items: Item[];
  stops: Stop[]; dims: Control[]; notes: string;
}
export const site = { plotWidth: 15, yardFeature: rect(1.0,23.65,8.0,27.15), yardEnd: 28.1, front: -5.8 };
export const externalWell = rect(11.9,7.15,13.21,17.62);
export const rearWell = rect(.2,16.16,11.70,17.42);
export const trees = [[2.08,21.05,3.68,42],[12.35,24.88,4.3,353],[13.88,19.73,2.92,79],[13.63,2.08,3.49,47],[2.31,-4.24,2.85,92]] as const;
