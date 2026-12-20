import type { Gap,Id,Item,Level,Rect,Wall } from './plan';
import type { GlassStyle } from './edits';
import { catalog,isCatalogId,validCatalogSize } from './catalog';
import { installed } from './plan';
import { mainPlan } from './plans';
import { fitsMainStair } from './stairEdits';

// Structural edits from the plan editor. Every element is addressed by its
// original geometry, so a saved design still opens after unrelated model
// changes; an edit whose element no longer exists is ignored. The level and
// stair objects are edited in place: many renderers rely on their identity.
export type SlabKind='floor'|'deck'|'wet'|'raw';
export const slabKinds:readonly SlabKind[]=['floor','deck','wet','raw'];
export type Anchor='start'|'center'|'end';
export interface WallEdit { line?:number; lo?:number; hi?:number; t?:number; height?:number|null; deleted?:true }
export interface GapEdit { at?:number; w?:number; h?:number; sill?:number; swing?:1|-1; glass?:GlassStyle; deleted?:true }
export interface ItemEdit { x?:number; y?:number; a?:number; w?:number; d?:number; deleted?:true }
export interface StairEdit { dx?:number; dy?:number; width?:number; anchor?:Anchor; deleted?:true }
export interface SlabEdit { x?:number; y?:number; X?:number; Y?:number; deleted?:true }
export interface NewWall { id:string; level:Id; axis:'x'|'y'; line:number; lo:number; hi:number; t:number; height?:number }
export type NewGapKind='door'|'window'|'opening';
export interface NewGap { id:string; wall:string; kind:NewGapKind; at:number; w:number; h:number; sill?:number; swing?:1|-1; glass?:GlassStyle }
export interface NewItem { id:string; level:Id; from:string; x:number; y:number; a:number; w:number; d:number; mountCm?:number }
export interface NewSlab { id:string; level:Id; kind:SlabKind; x:number; y:number; X:number; Y:number }
export interface ModelEdits {
  readonly walls?:Readonly<Record<string,WallEdit>>;
  readonly gaps?:Readonly<Record<string,GapEdit>>;
  readonly items?:Readonly<Record<string,ItemEdit>>;
  readonly stairs?:Readonly<Record<string,StairEdit>>;
  readonly slabs?:Readonly<Record<string,SlabEdit>>;
  readonly newWalls?:readonly NewWall[];
  readonly newGaps?:readonly NewGap[];
  readonly newItems?:readonly NewItem[];
  readonly newSlabs?:readonly NewSlab[];
}
export const noEdits:ModelEdits={};
const lists=['newWalls','newGaps','newItems','newSlabs'] as const;

const ids=['B','G','F','A'] as const;
export const mm=(v:number)=>Math.round(v*1000)/1000;
const milli=(v:number)=>Math.round(v*1000);

// ---------- Keys ----------
export const wallKeyOf=(level:Id,w:Pick<Wall,'axis'|'line'|'lo'|'hi'>)=>`w:${level}:${w.axis}:${milli(w.line)}:${milli(w.lo)}:${milli(w.hi)}`;
export const gapKeyOf=(wallKey:string,g:Pick<Gap,'at'>)=>`${wallKey}/${milli(g.at)}`;
export const itemKeyOf=(level:Id,i:Pick<Item,'k'|'x'|'y'>)=>`${level}-${i.k}-${milli(i.x)}-${milli(i.y)}`;
export const slabKeyOf=(level:Id,kind:SlabKind,r:Rect)=>`r:${level}:${kind}:${milli(r.x)}:${milli(r.y)}:${milli(r.X)}:${milli(r.Y)}`;
const unique=(used:Set<string>,key:string)=>{
  let k=key;
  for(let n=2;used.has(k);n++)k=`${key}~${n}`;
  used.add(k);return k;
};

// ---------- Validation and wire format ----------
const num=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const fields=(v:Record<string,unknown>,allowed:Record<string,(x:unknown)=>boolean>)=>
  Object.entries(v).every(([k,x])=>Object.hasOwn(allowed,k)&&allowed[k](x));
const coord=(v:unknown)=>num(v,-80,80);
const glass=(v:unknown)=>v==='clear'||v==='frosted'||v==='reeded';
const yes=(v:unknown)=>v===true;
const side=(v:unknown)=>v===1||v===-1;
const levelId=(v:unknown):v is Id=>typeof v==='string'&&(ids as readonly string[]).includes(v);
const wallPattern=/^w:[BGFA]:[xy]:-?\d{1,6}:-?\d{1,6}:-?\d{1,6}(~\d{1,3})?$/;
const gapPattern=/^w:[BGFA]:[xy]:-?\d{1,6}:-?\d{1,6}:-?\d{1,6}(~\d{1,3})?\/-?\d{1,6}(~\d{1,3})?$/;
const itemPattern=/^[BGFA]-[a-zA-Z]{1,24}--?\d{1,6}--?\d{1,6}(~\d{1,3})?$/;
const stairPattern=/^s:[BGFA]{2}:-?\d{1,6}:-?\d{1,6}(~\d{1,3})?$/;
const slabPattern=/^r:[BGFA]:(floor|deck|wet|raw)(:-?\d{1,6}){4}(~\d{1,3})?$/;
const newWallId=/^n\d{1,6}$/,newGapId=/^d\d{1,6}$/,newItemId=/^c\d{1,6}$/,newSlabId=/^f\d{1,6}$/;
const checks={
  walls:{key:wallPattern,edit:{line:coord,lo:coord,hi:coord,t:(v:unknown)=>num(v,.02,2),
    height:(v:unknown)=>v===null||num(v,.05,12),deleted:yes}},
  gaps:{key:gapPattern,edit:{at:coord,w:(v:unknown)=>num(v,.1,25),h:(v:unknown)=>num(v,.1,12),
    sill:(v:unknown)=>num(v,0,12),swing:side,glass,deleted:yes}},
  items:{key:itemPattern,edit:{x:coord,y:coord,a:(v:unknown)=>num(v,-360,360),w:(v:unknown)=>num(v,.02,30),
    d:(v:unknown)=>num(v,.02,30),deleted:yes}},
  stairs:{key:stairPattern,edit:{dx:(v:unknown)=>num(v,-40,40),dy:(v:unknown)=>num(v,-40,40),
    width:(v:unknown)=>num(v,.4,4),anchor:(v:unknown)=>v==='start'||v==='center'||v==='end',deleted:yes}},
  slabs:{key:slabPattern,edit:{x:coord,y:coord,X:coord,Y:coord,deleted:yes}},
} as const;
type Section=keyof typeof checks;
const sections=Object.keys(checks) as Section[];

function validWall(v:unknown):v is NewWall{
  return plain(v)&&typeof v.id==='string'&&newWallId.test(v.id)&&levelId(v.level)&&(v.axis==='x'||v.axis==='y')&&
    fields(v,{id:()=>true,level:()=>true,axis:()=>true,line:coord,lo:coord,hi:coord,t:x=>num(x,.02,2),height:x=>num(x,.05,12)})&&
    coord(v.line)&&coord(v.lo)&&coord(v.hi)&&num(v.t,.02,2)&&(v.lo as number)<(v.hi as number);
}
function validGap(v:unknown):v is NewGap{
  return plain(v)&&typeof v.id==='string'&&newGapId.test(v.id)&&typeof v.wall==='string'&&
    (wallPattern.test(v.wall)||newWallId.test(v.wall))&&(v.kind==='door'||v.kind==='window'||v.kind==='opening')&&
    fields(v,{id:()=>true,wall:()=>true,kind:()=>true,at:coord,w:x=>num(x,.1,25),h:x=>num(x,.1,12),
      sill:x=>num(x,0,12),swing:side,glass})&&coord(v.at)&&num(v.w,.1,25)&&num(v.h,.1,12);
}
function validItem(v:unknown):v is NewItem{
  return plain(v)&&typeof v.id==='string'&&newItemId.test(v.id)&&levelId(v.level)&&typeof v.from==='string'&&
    fields(v,{id:()=>true,level:()=>true,from:()=>true,x:coord,y:coord,a:x=>num(x,-360,360),w:x=>num(x,.02,30),d:x=>num(x,.02,30),mountCm:Number.isInteger})&&
    coord(v.x)&&coord(v.y)&&num(v.a,-360,360)&&num(v.w,.02,30)&&num(v.d,.02,30)&&
    (isCatalogId(v.from)?validCatalogSize(v.from,v.level,v.w,v.d,v.a,v.mountCm):itemPattern.test(v.from)&&v.mountCm===undefined);
}
function validSlab(v:unknown):v is NewSlab{
  return plain(v)&&typeof v.id==='string'&&newSlabId.test(v.id)&&levelId(v.level)&&(slabKinds as readonly unknown[]).includes(v.kind)&&
    fields(v,{id:()=>true,level:()=>true,kind:()=>true,x:coord,y:coord,X:coord,Y:coord})&&
    coord(v.x)&&coord(v.y)&&coord(v.X)&&coord(v.Y)&&(v.x as number)<(v.X as number)&&(v.y as number)<(v.Y as number);
}
export function validModelEdits(doc:unknown,main=mainPlan):doc is ModelEdits{
  if(!plain(doc))return false;
  let count=0;
  for(const [key,value] of Object.entries(doc)){
    if((sections as string[]).includes(key)){
      const {key:pattern,edit}=checks[key as Section];
      if(!plain(value))return false;
      for(const [ref,e] of Object.entries(value)){
        if(++count>4000||!pattern.test(ref)||!plain(e)||!Object.keys(e).length||!fields(e,edit as Record<string,(x:unknown)=>boolean>))return false;
        if(main&&key==='stairs'&&!fitsMainStair(ref,e))return false;
      }
    }else if((lists as readonly string[]).includes(key)){
      if(!Array.isArray(value)||value.length>500)return false;
      const check={newWalls:validWall,newGaps:validGap,newItems:validItem,newSlabs:validSlab}[key as typeof lists[number]],seen=new Set<string>();
      for(const v of value){
        if(++count>4000||!check(v)||seen.has((v as {id:string}).id))return false;
        seen.add((v as {id:string}).id);
      }
    }else return false;
  }
  return true;
}
// Sorted keys and millimetre values give one string per design.
function canonical(value:unknown):unknown{
  if(typeof value==='number')return mm(value);
  if(Array.isArray(value))return value.map(canonical);
  if(plain(value))return Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])]));
  return value;
}
export function isEmpty(doc:ModelEdits){
  return !sections.some(s=>Object.keys(doc[s]??{}).length)&&!lists.some(s=>doc[s]?.length);
}
export function writeModelEdits(doc:ModelEdits){
  if(isEmpty(doc))return '';
  const trimmed:Record<string,unknown>={};
  for(const s of sections)if(Object.keys(doc[s]??{}).length)trimmed[s]=doc[s];
  for(const s of lists)if(doc[s]?.length)trimmed[s]=doc[s];
  return JSON.stringify(canonical(trimmed));
}
export function readModelEdits(raw:string|null|undefined,main=mainPlan):ModelEdits|null{
  if(!raw)return noEdits;
  if(raw.length>400000)return null;
  try{
    const doc:unknown=JSON.parse(raw);
    return validModelEdits(doc,main)?canonical(doc) as ModelEdits:null;
  }catch(e){
    if(e instanceof SyntaxError)return null;
    throw e;
  }
}

// ---------- Pristine snapshot ----------
interface WallHome {line:number;lo:number;hi:number;t:number;height?:number;gaps:Gap[];level:Id;key:string}
interface GapHome {at:number;w:number;h:number;sill?:number;swingSide?:1|-1;glass?:GlassStyle;slider?:Gap['slider'];pass:boolean;wall:Wall;key:string;level:Id}
interface ItemHome {x:number;y:number;a:number;w:number;d:number;deleted?:boolean;level:Id;key:string}
interface RectHome {x:number;y:number;X:number;Y:number;level:Id;kind:SlabKind;key:string}
interface Arrays {walls:Wall[];items:Item[];floor:Rect[];deck:Rect[];wet:Rect[];raw:Rect[]}
const wallHome=new Map<Wall,WallHome>(),gapHome=new Map<Gap,GapHome>(),itemHome=new Map<Item,ItemHome>(),rectHome=new Map<Rect,RectHome>();
const arrayHome=new Map<unknown[],unknown[]>();
const variants=new Map<Id,Level[]>();
const byKey={walls:new Map<string,Wall>(),gaps:new Map<string,Gap>(),items:new Map<string,Item>(),slabs:new Map<string,Rect>()};
const homeKeys=new WeakMap<Item,string>();
const created={walls:new WeakMap<Wall,string>(),gaps:new WeakMap<Gap,string>(),items:new WeakMap<Item,string>(),slabs:new WeakMap<Rect,{id:string;kind:SlabKind}>()};
let snapshotTaken=false;

// The first variant of each level is the reference (office) layout; the others
// (the bridge study) share or filter its arrays.
export function snapshotLevels(levels:readonly Level[]){
  if(snapshotTaken)throw new Error('The structure snapshot is taken once.');
  snapshotTaken=true;
  const used={walls:new Set<string>(),gaps:new Set<string>(),items:new Set<string>(),slabs:new Set<string>()};
  for(const l of levels){
    const list=variants.get(l.id)??[];
    list.push(l);variants.set(l.id,list);
    const arrays:Arrays=l;
    for(const name of ['walls','items',...slabKinds] as const){
      const array=arrays[name] as unknown[];
      if(!arrayHome.has(array))arrayHome.set(array,[...array]);
    }
    for(const w of l.walls){
      if(wallHome.has(w))continue;
      const key=unique(used.walls,wallKeyOf(l.id,w));
      wallHome.set(w,{line:w.line,lo:w.lo,hi:w.hi,t:w.t,height:w.height,gaps:[...w.gaps],level:l.id,key});
      byKey.walls.set(key,w);
      for(const g of w.gaps){
        if(gapHome.has(g))continue;
        const gk=unique(used.gaps,gapKeyOf(key,g));
        gapHome.set(g,{at:g.at,w:g.w,h:g.h,sill:g.sill,swingSide:g.swingSide,glass:g.glass,slider:g.slider,pass:g.pass,wall:w,key:gk,level:l.id});
        byKey.gaps.set(gk,g);
      }
    }
    for(const i of l.items){
      if(itemHome.has(i))continue;
      const home=itemKeyOf(l.id,i),key=unique(used.items,home);
      itemHome.set(i,{x:i.x,y:i.y,a:i.a,w:i.w,d:i.d,deleted:i.deleted,level:l.id,key});
      homeKeys.set(i,home);
      byKey.items.set(key,i);
    }
    for(const kind of slabKinds)for(const r of l[kind]){
      if(rectHome.has(r))continue;
      const key=unique(used.slabs,slabKeyOf(l.id,kind,r));
      rectHome.set(r,{x:r.x,y:r.y,X:r.X,Y:r.Y,level:l.id,kind,key});
      byKey.slabs.set(key,r);
    }
  }
}

// ---------- Pristine lookups for identity-by-geometry code ----------
export const homeKey=(i:Item)=>homeKeys.get(i);
export const isAddedWall=(w:Wall)=>created.walls.has(w);
export const homeLine=(w:Wall)=>wallHome.get(w)?.line??(created.walls.has(w)?NaN:w.line);
export function homeItem(i:Item):Pick<Item,'x'|'y'|'a'|'w'|'d'>{return itemHome.get(i)??i;}
export function pristineWalls(level:Id):{axis:Wall['axis'];line:number;lo:number;hi:number;t:number}[]{
  const l=variants.get(level)?.[0];
  if(!l)return [];
  return (arrayHome.get(l.walls) as Wall[]).map(w=>{const h=wallHome.get(w)!;return {axis:w.axis,line:h.line,lo:h.lo,hi:h.hi,t:h.t};});
}
export function pristineGap(key:string){
  const g=byKey.gaps.get(key),h=g&&gapHome.get(g);
  return g&&h?{...g,at:h.at,w:h.w,h:h.h,sill:h.sill,swingSide:h.swingSide,glass:h.glass}:undefined;
}
// The drawn openings of a wall, even if the plan editor moved or removed them.
export function homeGaps(w:Wall):Gap[]{
  return (wallHome.get(w)?.gaps??w.gaps).map(g=>{
    const h=gapHome.get(g);
    return h?{...g,at:h.at,w:h.w,h:h.h,sill:h.sill,swingSide:h.swingSide,glass:h.glass}:g;
  });
}
export function pristineWall(key:string){
  const w=byKey.walls.get(key),h=w&&wallHome.get(w);
  return w&&h?{axis:w.axis,line:h.line,lo:h.lo,hi:h.hi,t:h.t,height:h.height}:undefined;
}
export function pristineItem(key:string){
  const i=byKey.items.get(key),h=i&&itemHome.get(i);
  return i&&h?{...i,x:h.x,y:h.y,a:h.a,w:h.w,d:h.d,deleted:h.deleted}:undefined;
}
export function pristineSlab(key:string){
  const r=byKey.slabs.get(key),h=r&&rectHome.get(r);
  return h?{x:h.x,y:h.y,X:h.X,Y:h.Y,kind:h.kind,level:h.level}:undefined;
}

// ---------- In-place application ----------
let current:ModelEdits=noEdits,revision=0,raw='';
const listeners=new Set<(doc:ModelEdits)=>void>();
export const currentEdits=()=>current;
export const currentEditsRaw=()=>raw;
export const structureRevision=()=>revision;
export function onStructure(listener:(doc:ModelEdits)=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}

function restore(){
  for(const [w,h] of wallHome){
    w.line=h.line;w.lo=h.lo;w.hi=h.hi;w.t=h.t;
    if(h.height===undefined)delete w.height;else w.height=h.height;
    w.gaps.splice(0,w.gaps.length,...h.gaps);
  }
  for(const [g,h] of gapHome){
    g.at=h.at;g.w=h.w;g.h=h.h;g.pass=h.pass;
    if(h.sill===undefined)delete g.sill;else g.sill=h.sill;
    if(h.swingSide===undefined)delete g.swingSide;else g.swingSide=h.swingSide;
    if(h.glass===undefined)delete g.glass;else g.glass=h.glass;
    if(h.slider)g.slider=h.slider;else delete g.slider;
  }
  for(const [i,h] of itemHome){
    i.x=h.x;i.y=h.y;i.a=h.a;i.w=h.w;i.d=h.d;
    if(h.deleted===undefined)delete i.deleted;else i.deleted=h.deleted;
  }
  for(const [r,h] of rectHome){r.x=h.x;r.y=h.y;r.X=h.X;r.Y=h.Y;}
  for(const [array,members] of arrayHome)array.splice(0,array.length,...members);
}
// Shared arrays (the bridge study reuses most of the office arrays) change once.
function levelArrays(level:Id,name:keyof Arrays){
  return [...new Set((variants.get(level)??[]).map(l=>l[name] as unknown[]))];
}
function removeFrom(level:Id,name:keyof Arrays,value:unknown){
  for(const array of levelArrays(level,name)){
    const j=array.indexOf(value);
    if(j>=0)array.splice(j,1);
  }
}
const assign=<T extends object>(target:T,edit:object,props:readonly (keyof T)[])=>{
  for(const p of props){
    const v=(edit as Record<string,unknown>)[p as string];
    if(v!==undefined)(target as Record<string,unknown>)[p as string]=v;
  }
};
export const newWindowId=(id:string)=>`N${id.slice(1)}`;
function build(doc:ModelEdits){
  const touched=new Set<Wall>();
  for(const [key,e] of Object.entries(doc.walls??{})){
    const w=byKey.walls.get(key);if(!w)continue;
    if(e.deleted){removeFrom(wallHome.get(w)!.level,'walls',w);continue;}
    assign(w,e,['line','lo','hi','t']);
    if(e.height===null)delete w.height;else if(e.height!==undefined)w.height=e.height;
  }
  const added=new Map<string,Wall>();
  for(const n of doc.newWalls??[]){
    const w:Wall={axis:n.axis,line:n.line,lo:n.lo,hi:n.hi,t:n.t,gaps:[],...(n.height!==undefined?{height:n.height}:{})};
    created.walls.set(w,n.id);added.set(n.id,w);
    for(const array of levelArrays(n.level,'walls'))array.push(w);
  }
  for(const [key,e] of Object.entries(doc.gaps??{})){
    const g=byKey.gaps.get(key);if(!g)continue;
    const w=gapHome.get(g)!.wall;
    if(e.deleted){const j=w.gaps.indexOf(g);if(j>=0)w.gaps.splice(j,1);continue;}
    assign(g,e,['at','w','h','sill','glass']);
    if(e.swing!==undefined)g.swingSide=e.swing;
    const home=gapHome.get(g)!;
    // Like the Windows editor: a raised or low glazed door becomes fixed glass.
    if(home.pass&&!g.leaf&&(e.sill!==undefined||e.h!==undefined))g.pass=(g.sill??0)===0&&g.h>=2;
    // A sliding panel keeps its share of the opening.
    if(home.slider&&!g.pass)delete g.slider;
    else if(home.slider&&(e.at!==undefined||e.w!==undefined)){
      const track=(x:number)=>g.at+(x-home.at)*g.w/home.w;
      g.slider={...home.slider,lo:track(home.slider.lo),hi:track(home.slider.hi)};
    }
    touched.add(w);
  }
  for(const n of doc.newGaps??[]){
    const w=added.get(n.wall)??byKey.walls.get(n.wall);if(!w)continue;
    const g:Gap=n.kind==='door'?{at:n.at,w:n.w,h:n.h,pass:true,leaf:'interior',swingSide:n.swing??1}:
      n.kind==='window'?{id:newWindowId(n.id),at:n.at,w:n.w,h:n.h,sill:n.sill??0,pass:false,...(n.glass?{glass:n.glass}:{})}:
      {at:n.at,w:n.w,h:n.h,pass:true};
    created.gaps.set(g,n.id);w.gaps.push(g);touched.add(w);
  }
  for(const w of touched)w.gaps.sort((a,b)=>a.at-b.at);
  for(const [key,e] of Object.entries(doc.items??{})){
    const i=byKey.items.get(key);if(!i)continue;
    assign(i,e,['x','y','a','w','d']);
    if(e.deleted)i.deleted=true;
  }
  for(const n of doc.newItems??[]){
    const source=isCatalogId(n.from)?catalog[n.from].piece:byKey.items.get(n.from);if(!source)continue;
    const copy:Item={...source,x:n.x,y:n.y,a:n.a,w:n.w,d:n.d};
    if(installed(copy)&&n.mountCm!==undefined)copy.mountCm=n.mountCm;
    delete copy.deleted;delete copy.editScale;
    created.items.set(copy,n.id);homeKeys.set(copy,`${n.level}-${copy.k}-${n.id}`);
    for(const array of levelArrays(n.level,'items'))array.push(copy);
  }
  for(const [key,e] of Object.entries(doc.slabs??{})){
    const r=byKey.slabs.get(key);if(!r)continue;
    const h=rectHome.get(r)!;
    if(e.deleted){removeFrom(h.level,h.kind,r);continue;}
    assign(r,e,['x','y','X','Y']);
  }
  for(const n of doc.newSlabs??[]){
    const r:Rect={x:n.x,y:n.y,X:n.X,Y:n.Y};
    created.slabs.set(r,{id:n.id,kind:n.kind});
    for(const array of levelArrays(n.level,n.kind))array.push(r);
  }
}
// Apply a whole document (never a delta), so undo is a plain re-apply.
export function applyModelEdits(doc:ModelEdits){
  if(!snapshotTaken)throw new Error('Take the structure snapshot first.');
  if(mainPlan&&doc.stairs&&Object.entries(doc.stairs).some(([key,e])=>!fitsMainStair(key,e)))
    throw new Error('The selected width and alignment leave too little room for the measured stair runs.');
  restore();
  build(doc);
  current=doc;raw=writeModelEdits(doc);revision++;
  for(const listener of listeners)listener(doc);
}

// ---------- Element registry for the editor ----------
export interface WallRef {key:string;wall:Wall;added:boolean}
export interface GapRef {key:string;gap:Gap;wall:Wall;wallKey:string;added:boolean}
export interface ItemRef {key:string;item:Item;added:boolean}
export interface SlabRef {key:string;rect:Rect;kind:SlabKind;added:boolean}
export function wallRef(w:Wall):WallRef|undefined{
  const home=wallHome.get(w),id=created.walls.get(w);
  return home?{key:home.key,wall:w,added:false}:id?{key:id,wall:w,added:true}:undefined;
}
export function levelElements(l:Level){
  const walls=l.walls.map(wallRef).filter((r):r is WallRef=>!!r);
  const gaps=walls.flatMap(({key:wallKey,wall})=>wall.gaps.map(g=>{
    const home=gapHome.get(g),id=created.gaps.get(g);
    return home?{key:home.key,gap:g,wall,wallKey,added:false}:id?{key:id,gap:g,wall,wallKey,added:true}:undefined;
  }).filter((r):r is GapRef=>!!r));
  const items=l.items.map(i=>{
    const home=itemHome.get(i),id=created.items.get(i);
    return home?{key:home.key,item:i,added:false}:id?{key:id,item:i,added:true}:undefined;
  }).filter((r):r is ItemRef=>!!r);
  const slabs=slabKinds.flatMap(kind=>l[kind].map(r=>{
    const home=rectHome.get(r),made=created.slabs.get(r);
    return home?{key:home.key,rect:r,kind,added:false}:made?{key:made.id,rect:r,kind,added:true}:undefined;
  })).filter((r):r is SlabRef=>!!r);
  return {walls,gaps,items,slabs};
}
export const itemByKey=(key:string)=>byKey.items.get(key);
export const levelOfItem=(i:Item)=>itemHome.get(i)?.level;
export const isAddedItem=(i:Item)=>created.items.has(i);
// A height typed in the plan editor; drawings otherwise run floor-level glass to the ceiling.
export function fixedHeight(g:Gap){
  const home=gapHome.get(g);
  return home?current.gaps?.[home.key]?.h!==undefined:created.gaps.has(g);
}
// Window ids that the Windows editor may have edited: drawn ones even when
// removed here, and those added here that still exist.
export function editableWindowIds(level:Id){
  const ids=new Set<string>();
  for(const [g,h] of gapHome)if(h.level===level&&g.id&&!g.leaf)ids.add(g.id);
  for(const n of current.newGaps??[])if(n.kind==='window')ids.add(newWindowId(n.id));
  return ids;
}

// ---------- Document updates (pure) ----------
type EditMap<T>=Readonly<Record<string,T>>;
const same=(a:number|undefined,b:number|undefined)=>a===undefined||b!==undefined&&Math.abs(a-b)<.0005;
function setEntry<T extends object>(map:EditMap<T>|undefined,key:string,edit:T|undefined):EditMap<T>|undefined{
  const next={...map};
  if(edit&&Object.values(edit).some(v=>v!==undefined))next[key]=Object.fromEntries(Object.entries(edit).filter(([,v])=>v!==undefined)) as T;
  else delete next[key];
  return Object.keys(next).length?next:undefined;
}
function trim<T extends object>(doc:ModelEdits,section:Section,map:EditMap<T>|undefined):ModelEdits{
  const next={...doc,[section]:map};
  if(!map)delete (next as Record<string,unknown>)[section];
  return next;
}
// Drop values equal to the original so Reset and repeated edits stay minimal.
export function setWallEdit(doc:ModelEdits,key:string,edit:WallEdit|undefined):ModelEdits{
  const home=pristineWall(key);
  const e=edit&&home?{
    line:same(edit.line,home.line)?undefined:edit.line,lo:same(edit.lo,home.lo)?undefined:edit.lo,
    hi:same(edit.hi,home.hi)?undefined:edit.hi,t:same(edit.t,home.t)?undefined:edit.t,
    height:edit.height===undefined||(edit.height===null?home.height===undefined:same(edit.height,home.height))?undefined:edit.height,
    deleted:edit.deleted,
  }:edit;
  return trim(doc,'walls',setEntry(doc.walls,key,e));
}
export function setGapEdit(doc:ModelEdits,key:string,edit:GapEdit|undefined):ModelEdits{
  const home=pristineGap(key);
  // An explicit height can match the printed dimension but differ from the glazing preset.
  const preset=home?.id&&!home.leaf&&(!home.sill||home.muntins);
  const e=edit&&home?{
    at:same(edit.at,home.at)?undefined:edit.at,w:same(edit.w,home.w)?undefined:edit.w,h:!preset&&same(edit.h,home.h)?undefined:edit.h,
    sill:edit.sill===undefined||same(edit.sill,home.sill??0)?undefined:edit.sill,
    swing:edit.swing===undefined||edit.swing===(home.swingSide??1)?undefined:edit.swing,
    glass:edit.glass===undefined||edit.glass===(home.glass??'clear')?undefined:edit.glass,deleted:edit.deleted,
  }:edit;
  return trim(doc,'gaps',setEntry(doc.gaps,key,e));
}
export function setItemEdit(doc:ModelEdits,key:string,edit:ItemEdit|undefined):ModelEdits{
  const home=pristineItem(key);
  const e=edit&&home?{
    x:same(edit.x,home.x)?undefined:edit.x,y:same(edit.y,home.y)?undefined:edit.y,
    a:edit.a===undefined||Math.abs(((edit.a-home.a)%360+540)%360-180)<.005?undefined:edit.a,
    w:same(edit.w,home.w)?undefined:edit.w,d:same(edit.d,home.d)?undefined:edit.d,deleted:edit.deleted,
  }:edit;
  return trim(doc,'items',setEntry(doc.items,key,e));
}
export function setSlabEdit(doc:ModelEdits,key:string,edit:SlabEdit|undefined):ModelEdits{
  const home=pristineSlab(key);
  const e=edit&&home?{x:same(edit.x,home.x)?undefined:edit.x,y:same(edit.y,home.y)?undefined:edit.y,
    X:same(edit.X,home.X)?undefined:edit.X,Y:same(edit.Y,home.Y)?undefined:edit.Y,deleted:edit.deleted}:edit;
  return trim(doc,'slabs',setEntry(doc.slabs,key,e));
}
export function setStairEdit(doc:ModelEdits,key:string,edit:StairEdit|undefined,homeWidth?:number):ModelEdits{
  const e=edit&&{dx:edit.dx?edit.dx:undefined,dy:edit.dy?edit.dy:undefined,
    width:edit.width===undefined||same(edit.width,homeWidth)?undefined:edit.width,
    anchor:edit.width===undefined||same(edit.width,homeWidth)||edit.anchor==='center'?undefined:edit.anchor,deleted:edit.deleted};
  return trim(doc,'stairs',setEntry(doc.stairs,key,e));
}
const nextId=(prefix:string,list:readonly {id:string}[])=>`${prefix}${1+Math.max(0,...list.map(v=>Number(v.id.slice(1))))}`;
export function addWall(doc:ModelEdits,wall:Omit<NewWall,'id'>):[ModelEdits,string]{
  const list=doc.newWalls??[],id=nextId('n',list);
  return [{...doc,newWalls:[...list,{...wall,id}]},id];
}
export function changeNewWall(doc:ModelEdits,id:string,change:Partial<Omit<NewWall,'id'|'level'>>|null):ModelEdits{
  const walls=(doc.newWalls??[]).flatMap(w=>w.id!==id?[w]:change?[{...w,...change}]:[]);
  const gaps=change?doc.newGaps:(doc.newGaps??[]).filter(g=>g.wall!==id);
  const next:ModelEdits={...doc,newWalls:walls.length?walls:undefined,newGaps:gaps?.length?gaps:undefined};
  return clean(next);
}
export function addGap(doc:ModelEdits,gap:Omit<NewGap,'id'>):[ModelEdits,string]{
  const list=doc.newGaps??[],id=nextId('d',list);
  return [{...doc,newGaps:[...list,{...gap,id}]},id];
}
export function changeNewGap(doc:ModelEdits,id:string,change:Partial<Omit<NewGap,'id'|'wall'|'kind'>>|null):ModelEdits{
  const gaps=(doc.newGaps??[]).flatMap(g=>g.id!==id?[g]:change?[{...g,...change}]:[]);
  return clean({...doc,newGaps:gaps.length?gaps:undefined});
}
export function addItem(doc:ModelEdits,item:Omit<NewItem,'id'>):[ModelEdits,string]{
  const list=doc.newItems??[],id=nextId('c',list);
  return [{...doc,newItems:[...list,{...item,id}]},id];
}
export function changeNewItem(doc:ModelEdits,id:string,change:Partial<Omit<NewItem,'id'|'level'|'from'>>|null):ModelEdits{
  const items=(doc.newItems??[]).flatMap(i=>i.id!==id?[i]:change?[{...i,...change}]:[]);
  return clean({...doc,newItems:items.length?items:undefined});
}
export function addSlab(doc:ModelEdits,slab:Omit<NewSlab,'id'>):[ModelEdits,string]{
  const list=doc.newSlabs??[],id=nextId('f',list);
  return [{...doc,newSlabs:[...list,{...slab,id}]},id];
}
export function changeNewSlab(doc:ModelEdits,id:string,change:Partial<Pick<NewSlab,'x'|'y'|'X'|'Y'>>|null):ModelEdits{
  const slabs=(doc.newSlabs??[]).flatMap(s=>s.id!==id?[s]:change?[{...s,...change}]:[]);
  return clean({...doc,newSlabs:slabs.length?slabs:undefined});
}
function clean(doc:ModelEdits):ModelEdits{
  const next={...doc} as Record<string,unknown>;
  for(const [k,v] of Object.entries(next))if(v===undefined||Array.isArray(v)&&!v.length)delete next[k];
  return next as ModelEdits;
}
// Remove one entry; the section disappears when it becomes empty.
export function resetEntry(doc:ModelEdits,section:Section,key:string):ModelEdits{
  const map={...doc[section]} as Record<string,unknown>;
  delete map[key];
  return trim(doc,section,Object.keys(map).length?map as EditMap<object>:undefined);
}
export const sameEdits=(a:ModelEdits,b:ModelEdits)=>writeModelEdits(a)===writeModelEdits(b);
