import type { Id } from './plan';

// Positions are offsets from the current preset. Trailing defaults are omitted
// so a move-only arrangement still fits in a v1 bookmark.
export type Offset=readonly [eastCm:number,northCm:number,turn:number,percent?:number,deleted?:1];
export type Moves=Readonly<Record<string,Offset>>;
export type Slot='A'|'B';
export type GlassStyle='clear'|'frosted'|'reeded';
export interface OpeningEdit {
  offset?:number; width?:number; sill?:number; height?:number; // cm, offset measured from the preset centre
  glass?:GlassStyle; deleted?:boolean;
}
export type OpeningEdits=Readonly<Record<string,OpeningEdit>>;
export interface Variations { active:Slot|'original'; A:Moves; B:Moves; openings?:Partial<Record<Slot,OpeningEdits>> }
export interface Arrangement { furniture?:Variations }
export const emptyVariations=():Variations=>({active:'A',A:{},B:{}});
const empty:Moves={},noOpenings:OpeningEdits={};
export const moves=({furniture:f}:Arrangement)=>!f||f.active==='original'?empty:f[f.active];
export const openingKey=(level:Id,id:string)=>`${level}:${id}`;
export const openingEdits=({furniture:f}:Arrangement):OpeningEdits=>
  !f||f.active==='original'?noOpenings:f.openings?.[f.active]??noOpenings;
export const minScale=25,maxScale=250;
export const scaleOf=(delta?:Offset)=>(delta?.[3]??100)/100;
export const isDeleted=(delta?:Offset)=>delta?.[4]===1;

export function changePose(current:Moves,key:string,delta:Offset):Moves{
  const prev=current[key]??[0,0,0], [x,y,a,percent=prev[3]??100,deleted]=delta;
  const pose:Offset=deleted?[x,y,a,percent,1]:percent===100?[x,y,a]:[x,y,a,percent];
  if(prev.length===pose.length&&prev.every((n,k)=>n===pose[k]))return current;
  const next={...current};
  if(pose.some(Boolean))next[key]=pose;
  else delete next[key];
  return next;
}
export function replaceMoves(book:Variations,next:Moves):Variations{
  return book.active==='original'||next===book[book.active]?book:{...book,[book.active]:next};
}
export function replaceOpenings(book:Variations,next:OpeningEdits):Variations{
  if(book.active==='original'||openingEdits({furniture:book})===next)return book;
  const openings={...book.openings};
  if(Object.keys(next).length)openings[book.active]=next;
  else delete openings[book.active];
  const result={...book};
  if(openings.A||openings.B)result.openings=openings;
  else delete result.openings;
  return result;
}
export function changeOpening(book:Variations,key:string,edit:OpeningEdit|undefined):Variations{
  const entries=openingEdits({furniture:book}),next={...entries};
  if(edit&&Object.values(edit).some(v=>v!==undefined)){
    if(JSON.stringify(entries[key])===JSON.stringify(edit))return book;
    next[key]=edit;
  }else if(!Object.hasOwn(next,key))return book;
  else delete next[key];
  return replaceOpenings(book,next);
}
export function replaceLayout(book:Variations,source:Variations){
  return replaceOpenings(replaceMoves(book,moves({furniture:source})),openingEdits({furniture:source}));
}
// Drop entries for pieces and windows that are not in the current model.
export function keepKnown(book:Variations,known:Set<string>,windows:Set<string>):Variations{
  const pick=<T,>(map:Readonly<Record<string,T>>|undefined,keys:Set<string>)=>
    map&&Object.fromEntries(Object.entries(map).filter(([key])=>keys.has(key)));
  const next:Variations={active:book.active,A:pick(book.A,known)!,B:pick(book.B,known)!};
  const A=pick(book.openings?.A,windows),B=pick(book.openings?.B,windows);
  const openings={...(A&&Object.keys(A).length?{A}:{}),...(B&&Object.keys(B).length?{B}:{})};
  if(Object.keys(openings).length)next.openings=openings;
  return next;
}
export class FurnitureHistory {
  private past:Record<Slot,Variations[]>={A:[],B:[]};
  private future:Record<Slot,Variations[]>={A:[],B:[]};
  private gesture?:{id:object;next:Variations};
  record(book:Variations,next:Moves){return this.recordLayout(book,replaceMoves(book,next));}
  recordLayout(book:Variations,next:Variations,gesture?:object){
    const slot=book.active;
    if(slot==='original'||next[slot]===book[slot]&&next.openings?.[slot]===book.openings?.[slot])return book;
    const stack=this.past[slot];
    if(!gesture||this.gesture?.id!==gesture||this.gesture.next!==book)stack.push(book);
    this.gesture=gesture?{id:gesture,next}:undefined;
    if(stack.length>100)stack.shift();
    this.future[slot]=[];
    return next;
  }
  peek(slot:Variations['active'],redo=false){
    return slot==='original'?undefined:(redo?this.future:this.past)[slot].at(-1)?.[slot];
  }
  preview(book:Variations,redo=false){
    const slot=book.active;
    const target=slot==='original'?undefined:(redo?this.future:this.past)[slot].at(-1);
    return target?replaceLayout(book,target):undefined;
  }
  step(book:Variations,redo=false){
    const slot=book.active,next=this.preview(book,redo);
    if(slot==='original'||!next)return book;
    this.gesture=undefined;
    (redo?this.future:this.past)[slot].pop();
    (redo?this.past:this.future)[slot].push(book);
    return next;
  }
}

export function encodeFurniture(book:Variations,plan:string){
  if(book.openings||[book.A,book.B].some(slot=>Object.values(slot).some(v=>v.length>3)))
    return `2~${plan}~${JSON.stringify(book)}`;
  const pack=(slot:Moves)=>Object.entries(slot).map(([k,v])=>[k,...v].join(':')).join(',');
  const a=pack(book.A),b=pack(book.B);
  return a||b||book.active!=='A'?['1',plan,book.active,a,b].join('~'):'';
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
function validEdit(edit:unknown){
  return record(edit)&&Object.entries(edit).every(([key,value])=>{
    switch(key){
      case 'width':return integer(value,1,2000);
      case 'offset':return integer(value,-3600,3600);
      case 'height':return integer(value,1,500);
      case 'sill':return integer(value,0,500);
      case 'glass':return value==='clear'||value==='frosted'||value==='reeded';
      case 'deleted':return typeof value==='boolean';
      default:return false;
    }
  });
}
export function validVariations(book:unknown,known?:Set<string>,windows?:Set<string>):book is Variations{
  if(!record(book)||!['A','B','original'].some(v=>book.active===v)||
    Object.keys(book).some(k=>!['A','B','active','openings'].includes(k)))return false;
  const openings=book.openings;
  if(openings!==undefined&&(!record(openings)||Object.keys(openings).some(k=>k!=='A'&&k!=='B')))return false;
  for(const slot of ['A','B'] as const){
    const items=book[slot],edits=openings?.[slot];
    if(!record(items)||Object.keys(items).length>500)return false;
    for(const [key,v] of Object.entries(items)){
      if(!/^[BGFA]-[a-zA-Z0-9-]{1,80}$/.test(key)||known&&!known.has(key)||!Array.isArray(v)||v.length<3||v.length>5||
        !integer(v[0],-2000,2000)||!integer(v[1],-3600,3600)||!integer(v[2],-180,180)||
        v.length>3&&!integer(v[3],minScale,maxScale)||v.length>4&&v[4]!==1)return false;
    }
    if(edits===undefined)continue;
    if(!record(edits)||Object.keys(edits).length>100)return false;
    for(const [key,value] of Object.entries(edits)){
      if(!/^[BGFA]:[a-zA-Z0-9 -]{1,80}$/.test(key)||windows&&!windows.has(key)||!validEdit(value))return false;
    }
  }
  return true;
}
export function decodeFurniture(raw:string,plan:string,known?:Set<string>,windows?:Set<string>):Variations|null{
  if(!raw)return emptyVariations();
  if(raw.length>200000)return null;
  const prefix=`2~${plan}~`;
  if(raw.startsWith(prefix)){
    try{
      const book:unknown=JSON.parse(raw.slice(prefix.length));
      return validVariations(book,known,windows)?book:null;
    }catch(e){if(e instanceof SyntaxError)return null;throw e;}
  }
  const [version,sheet,active,a,b,...rest]=raw.split('~');
  if(version!=='1'||plan!==sheet||rest.length||b===undefined)return null;
  if(active!=='A'&&active!=='B'&&active!=='original')return null;
  const book:Variations={active,A:{},B:{}};
  for(const slot of ['A','B'] as const){
    const entries=slot==='A'?a:b;
    if(!entries)continue;
    const edits:Record<string,Offset>={};
    for(const row of entries.split(',')){
      const [key,...values]=row.split(':');
      if(!/^[BGFA]-[a-zA-Z0-9-]+$/.test(key)||Object.hasOwn(edits,key)||values.length!==3||values.some(v=>!/^[-]?\d{1,4}$/.test(v)))return null;
      const [x,y,turn]=values.map(Number);
      edits[key]=[x,y,turn];
    }
    book[slot]=edits;
  }
  return validVariations(book,known,windows)?book:null;
}
