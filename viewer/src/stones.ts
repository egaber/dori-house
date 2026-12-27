import { dressings,layings,type Dressing,type Laying,type StoneRecipe } from './stoneMaps';
import { stones,type Photo,type Stone,type StoneSource,type StoneType,type SupplierId } from './stoneCatalogue';

export { builtFacades,dressingPhotos,stones,type Photo,type Stone,type StoneSource,type StoneType,type SupplierId } from './stoneCatalogue';

export const suppliers:Record<SupplierId,{name:string;he:string;base:string;home:string}>={
  grebelsky:{name:'Grebelsky',he:'גרבלסקי',base:'https://grebelsky.com/',home:'https://grebelsky.com/he/'},
  linco:{name:'LINCO',he:'לינקו',base:'https://lincostone.com/',home:'https://lincostone.com/he/gallery'},
  arch:{name:'Arch Stones',he:'ארץ׳ סטונס',base:'https://arch-stones.com/',home:'https://arch-stones.com/he/'},
  izy:{name:'Izy Pardo',he:'איזי פרדו',base:'https://www.izy-pardo.co.il/',home:'https://www.izy-pardo.co.il/stones/avnei-leket'},
  brave:{name:'BraveStone',he:'ברייבסטון',base:'https://bravestone.co.il/',home:'https://bravestone.co.il/wall-cladding/'},
  atlas:{name:'Atlas',he:'אטלס אבן',base:'https://astone.co.il/',home:'https://astone.co.il/'},
  nofei:{name:'Nofei Even',he:'נופי אבן ושיש',base:'https://www.nstone.co.il/',home:'https://www.nstone.co.il/'},
  milstone:{name:'Milstone',he:'מילסטון',base:'https://milstone.co.il/',home:'https://milstone.co.il/'},
  absoluto:{name:'Absoluto',he:'אבסולוטו',base:'https://absoluto.co.il/',home:'https://absoluto.co.il/'},
  fifth:{name:'The Fifth Wall',he:'הקיר החמישי',base:'https://www.thefifthwall.co.il/',home:'https://www.thefifthwall.co.il/catalog/natural-stone'},
};
export const stoneTypes:Record<StoneType,{name:string;he:string}>={
  jerusalem:{name:'Jerusalem stone & limestone',he:'אבן ירושלמית וגיר'},travertine:{name:'Travertine',he:'טרוורטין'},
  basalt:{name:'Basalt & bluestone',he:'בזלת ובלוסטון'},slate:{name:'Slate & quartzite',he:'צפחה וקוורציט'},
  field:{name:'Fieldstone',he:'אבני לקט'},marble:{name:'Marble & granite',he:'שיש וגרניט'},
  carved:{name:'Carved CNC',he:'אבן בחיתוך CNC'},thin:{name:'Thin natural stone',he:'אבן טבעית דקה'},
};
const carving=['wave','flute','groove','weave'] as const;
const all=Object.keys(dressings) as Dressing[];
// What a mason or a supplier can reasonably do to each family of stone.
const worked:Record<StoneType,readonly Dressing[]>={
  jerusalem:all,travertine:['honed','brushed','sand','tumbled','antique','lined','split','rock',...carving],
  basalt:['honed','brushed','sand','water','flamed','bush','fine','combed','lined','split','tumbled',...carving],
  slate:['cleft','honed','brushed','water','split','tumbled'],field:['rock','split','cleft'],
  marble:['honed','brushed','sand','water','flamed','bush','fine','combed','lined','split','tumbled',...carving],
  carved:[...carving,'lined','combed'],thin:['cleft','honed'],
};
const laid:Record<StoneType,readonly Laying[]>={
  jerusalem:['courses','mixed','tiles','large','small','bricks','ledge','wild'],travertine:['courses','mixed','tiles','large','small','bricks','ledge','wild'],
  basalt:['courses','mixed','tiles','large','small','bricks','ledge','wild'],slate:['mixed','tiles','large','small','ledge','wild'],
  field:['field','wild'],marble:['courses','tiles','large','small','ledge'],carved:['courses','tiles','large'],thin:['tiles','large'],
};
export const finishesFor=(s:Stone)=>worked[s.type];
export const layingsFor=(s:Stone)=>laid[s.type];
const byId=new Map(stones.map(s=>[s.id,s]));
export const stoneById=(id:string)=>byId.get(id);

export interface StonePick {stone:string;finish:Dressing;laying:Laying}
export type StoneWall='F'|'T'|'S';
/** Ground-floor facade, the TV wall behind it, and the front house's TV wall. */
export type StonePicks=Partial<Record<StoneWall,StonePick>>;
export const stoneWalls=['F','T','S'] as const;
export const pickOf=(s:Stone):StonePick=>({stone:s.id,finish:s.finish,laying:s.laying});
export const samePick=(a?:StonePick,b?:StonePick)=>a===b||!!a&&!!b&&a.stone===b.stone&&a.finish===b.finish&&a.laying===b.laying;
/** Keep a finish and laying the visitor chose, where the next stone is also made that way. */
export function changeStone(s:Stone,last?:StonePick):StonePick{
  const old=last&&stoneById(last.stone),pick=pickOf(s);
  if(!old||!last)return pick;
  if(last.finish!==old.finish&&worked[s.type].includes(last.finish))pick.finish=last.finish;
  if(last.laying!==old.laying&&laid[s.type].includes(last.laying))pick.laying=last.laying;
  return pick;
}
export function setStone(book:StonePicks,walls:readonly StoneWall[],pick?:StonePick):StonePicks{
  const next={...book};
  for(const w of walls){if(pick)next[w]=pick;else delete next[w];}
  return next;
}
export function writeStones(params:URLSearchParams,book:StonePicks){
  const groups:{walls:string;pick:StonePick}[]=[];
  for(const w of stoneWalls){
    const pick=book[w];
    if(!pick)continue;
    const same=groups.find(g=>samePick(g.pick,pick));
    if(same)same.walls+=w;
    else groups.push({walls:w,pick});
  }
  if(groups.length)params.set('stone',groups.map(({walls,pick:p})=>[walls,p.stone,p.finish,p.laying].join('.')).join('~'));
  else params.delete('stone');
}
export function readStones(params:URLSearchParams):StonePicks|null{
  const raw=params.get('stone'),book:StonePicks={};
  if(raw===null)return book;
  for(const part of raw.split('~')){
    const [walls,id,finish,laying,more]=part.split('.'),s=stoneById(id);
    if(!s||more!==undefined||!/^[FTS]+$/.test(walls)||!worked[s.type].includes(finish as Dressing)||!laid[s.type].includes(laying as Laying))return null;
    for(const w of walls as Iterable<StoneWall>){
      if(book[w])return null;
      book[w]={stone:s.id,finish:finish as Dressing,laying:laying as Laying};
    }
  }
  const check=new URLSearchParams();
  writeStones(check,book);
  return check.get('stone')===raw?book:null;
}

const mean=(tones:readonly number[],shift:number)=>tones.reduce((n,t)=>n+(t>>shift&255),0)/tones.length;
/** The 3D material for a pick. Joints take a mortar near the colour of the stone. */
export function recipeOf(pick:StonePick):StoneRecipe{
  const s=stoneById(pick.stone)!,light=(mean(s.tones,16)+mean(s.tones,8)+mean(s.tones,0))/3;
  // Fieldstone is packed close with raked, shaded joints instead of pointed mortar.
  const dark=pick.laying==='field'||pick.laying==='wild';
  const blend=(shift:number,base:number)=>Math.round(dark?mean(s.tones,shift)*.46:mean(s.tones,shift)*.45+base*.55*(light<90?.62:1));
  return {tones:s.tones,grain:s.grain,finish:pick.finish,laying:pick.laying,seed:7,
    mortar:blend(16,190)<<16|blend(8,180)<<8|blend(0,164)};
}

/** The published photograph, loaded from the supplier's own site. */
export function photoUrl(by:SupplierId,photo:Photo,small=false){
  const path=typeof photo==='string'?photo:small?photo[photo.length-1]:photo[0],{base}=suppliers[by];
  if(by==='linco')return `${base}_next/image?url=${encodeURIComponent(`/images/stones/${path}`)}&w=${small?384:828}&q=75`;
  if(by==='fifth')return small?`${base}catalog/img/ladder/${path}-w384.webp`:`${base}images/materials/thin-natural-stone/primary/${path}-primary.webp`;
  return encodeURI(base+path);
}
export const pageUrl=(s:Pick<StoneSource,'by'|'page'>)=>encodeURI(suppliers[s.by].base+s.page);
export const describePick=(p:StonePick)=>`${stoneById(p.stone)!.name} · ${dressings[p.finish].name} · ${layings[p.laying].name}`;

const plain=(v:string)=>v.toLowerCase().replace(/[׳״'"`’“”־-]/g,' ').replace(/\s+/g,' ').trim();
const index=new Map(stones.map(s=>[s,plain([s.name,s.he,stoneTypes[s.type].name,stoneTypes[s.type].he,
  ...s.sources.flatMap(({by})=>[suppliers[by].name,suppliers[by].he])].join(' '))]));
export function findStones(query:string,type:StoneType|'all',by:SupplierId|'all'){
  const words=plain(query).split(' ').filter(Boolean);
  return stones.filter(s=>(type==='all'||s.type===type)&&(by==='all'||s.sources.some(v=>v.by===by))&&words.every(w=>index.get(s)!.includes(w)));
}
