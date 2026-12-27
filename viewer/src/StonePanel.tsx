import { useEffect,useMemo,useRef,useState } from 'react';
import { ArrowUpRight,Check,RotateCcw,Search,Undo2,X } from 'lucide-react';
import { southHearth } from './south';
import { byId } from './levels';
import { selectedPlan } from './options';
import { dressings,layings,stoneSheet,type Dressing,type Laying } from './stoneMaps';
import { builtFacades,changeStone,describePick,dressingPhotos,findStones,finishesFor,layingsFor,pageUrl,photoUrl,pickOf,recipeOf,
  samePick,setStone,stoneById,stones,stoneTypes,suppliers,type Photo,type Stone,type StonePick,type StonePicks,type StoneSource,
  type StoneType,type StoneWall,type SupplierId } from './stones';

const links={target:'_blank',rel:'noopener noreferrer'};
const images=(query:string)=>`https://www.google.com/search?udm=2&q=${encodeURIComponent(query)}`;
const hex=(tone:number)=>`#${tone.toString(16).padStart(6,'0')}`;
const wallNames:Record<StoneWall,string>={F:'Ground-floor facade',T:'Garden TV wall',S:'Front TV wall'};
const optionalTv=selectedPlan.id==='central';
const gardenTv=optionalTv||!!byId.G.central||byId.G.items.some(i=>i.k==='media'&&i.style===1&&i!==southHearth);
const walls:StoneWall[]=gardenTv?['F','T','S']:['F','S'];
const counts=Object.fromEntries((Object.keys(stoneTypes) as StoneType[]).map(t=>[t,stones.filter(s=>s.type===t).length])) as Record<StoneType,number>;
const makers=(Object.keys(suppliers) as SupplierId[]).map(by=>({by,...suppliers[by],count:stones.filter(s=>s.sources.some(v=>v.by===by)).length}));
export const stoneViews=['Garden living','TV & fireplace','South TV & fire','Stone facade','In the garden','Garden terrace','Garden glazing','South front door'];

// One drawing per frame, so a page of swatches never blocks the walkthrough.
const drawn=new Map<string,string>(),jobs:(()=>void)[]=[];
let drawing=false;
function work(){
  const job=jobs.shift();
  if(!job){drawing=false;return;}
  job();setTimeout(work,0);
}
const pickKey=(p:StonePick)=>`${p.stone}.${p.finish}.${p.laying}`;
function draw(pick:StonePick){
  const size=256,{color}=stoneSheet(recipeOf(pick),size),c=document.createElement('canvas'),g=c.getContext('2d')!;
  // About 1.1 × 0.8 m, large enough to read both the dressing and the joints.
  c.width=176;c.height=132;g.drawImage(color,34,62,117,88,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.86);
}
function useSwatch(pick?:StonePick){
  const key=pick?pickKey(pick):'',[url,setUrl]=useState(()=>drawn.get(key)??'');
  useEffect(()=>{
    setUrl(drawn.get(key)??'');
    if(!pick||drawn.has(key))return;
    let live=true;
    jobs.push(()=>{
      if(!live)return;
      if(!drawn.has(key))drawn.set(key,draw(pick));
      setUrl(drawn.get(key)!);
    });
    if(!drawing){drawing=true;setTimeout(work,0);}
    return ()=>{live=false;};
  },[key]);
  return url;
}
function Swatch({pick,alt=''}:{pick:StonePick;alt?:string}){
  const url=useSwatch(pick),tone=hex(stoneById(pick.stone)!.tones[0]);
  return <span className="stonePhoto" style={{background:tone}}>{url&&<img src={url} alt={alt}/>}</span>;
}
/** The supplier's own photograph. Without a connection, the calculated material stands in for it. */
function StonePhoto({stone,by,photo,small=false,alt=''}:{stone:Stone;by:SupplierId;photo:Photo;small?:boolean;alt?:string}){
  const url=photoUrl(by,photo,small),[gone,setGone]=useState('');
  if(gone===url)return <Swatch pick={pickOf(stone)} alt={alt}/>;
  return <span className="stonePhoto" style={{background:hex(stone.tones[0])}}>
    <img src={url} alt={alt} loading={small?'lazy':'eager'} decoding="async" onError={()=>setGone(url)}/>
  </span>;
}

function Options<T extends string>({label,value,options,choose,pick,change}:{
  label:string;value:T;options:readonly T[];choose:(v:T)=>void;pick:StonePick;change:(v:T)=>StonePick;
}){
  const names=label==='Finish'?dressings as Record<string,{name:string;he:string}>:layings as Record<string,{name:string;he:string}>;
  const strip=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    // Keep the active choice in sight without moving the panel itself.
    const box=strip.current,on=box?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(box&&on)box.scrollLeft=on.offsetLeft-box.offsetLeft-(box.clientWidth-on.offsetWidth)/2;
  },[pick.stone]);
  return <div className="stoneOptions">
    <span className="eyebrow">{label}<b>{names[value].name} · <bdi lang="he">{names[value].he}</bdi></b></span>
    <div ref={strip} role="group" aria-label={label}>
      {options.map(v=><button key={v} data-stone-option={v} aria-pressed={v===value} title={`${names[v].name} · ${names[v].he}`} onClick={()=>choose(v)}>
        <Swatch pick={change(v)}/><span>{names[v].name}</span>
      </button>)}
    </div>
  </div>;
}

function Current({pick,mixed,change,clear}:{pick?:StonePick;mixed:boolean;change:(p:StonePick)=>void;clear:()=>void}){
  const stone=pick&&stoneById(pick.stone),[source,setSource]=useState(0),[shown,setShown]=useState(0);
  useEffect(()=>{setSource(0);setShown(0);},[pick?.stone]);
  if(!stone||!pick)return <div className="stoneEmpty">
    <b>{mixed?'The selected walls have different stones':'No stone chosen yet'}</b>
    <p>{mixed?'Choose one below to use it on all of them.':'Choose a stone below. It covers the ground floor outside and continues inside, behind the screen and the fireplace.'}</p>
  </div>;
  const from:StoneSource=stone.sources[source]??stone.sources[0],photo=from.photos[shown]??from.photos[0];
  return <section className="stoneCurrent" aria-label="Selected stone">
    <div className="stonePair">
      <a {...links} href={photoUrl(from.by,photo)} title={`Open the full photograph · ${suppliers[from.by].name}`}>
        <StonePhoto stone={stone} by={from.by} photo={photo} alt={`${stone.name}, photograph by ${suppliers[from.by].name}`}/>
        <small>Photo · {suppliers[from.by].name}</small>
      </a>
      <div><Swatch pick={pick} alt={`${describePick(pick)}, 3D material`}/><small>3D material</small></div>
    </div>
    {stone.sources.reduce((n,s)=>n+s.photos.length,0)>1&&<div className="stoneThumbs" role="group" aria-label="Catalogue photographs">
      {stone.sources.flatMap((s,i)=>s.photos.map((p,j)=><button key={`${s.by}-${j}`} aria-label={`${suppliers[s.by].name}, photograph ${j+1}`}
        aria-pressed={i===source&&j===shown} onClick={()=>{setSource(i);setShown(j);}}><StonePhoto stone={stone} by={s.by} photo={p} small/></button>))}
    </div>}
    <div className="stoneName">
      <h3>{stone.name}{stone.he&&<bdi lang="he">{stone.he}</bdi>}</h3>
      <button onClick={clear}>Remove</button>
    </div>
    <div className="stoneLinks">
      {stone.sources.map(s=><a key={s.by} {...links} href={pageUrl(s)}>{suppliers[s.by].name} catalogue<ArrowUpRight/></a>)}
      <a {...links} href={images(`${stone.he||stone.name} אבן חיפוי קיר חוץ`)}>More photos<ArrowUpRight/></a>
    </div>
    <Options<Dressing> label="Finish" value={pick.finish} options={finishesFor(stone)} pick={pick} change={finish=>({...pick,finish})} choose={finish=>change({...pick,finish})}/>
    <Options<Laying> label="Laying" value={pick.laying} options={layingsFor(stone)} pick={pick} change={laying=>({...pick,laying})} choose={laying=>change({...pick,laying})}/>
  </section>;
}

function Card({stone,current,choose}:{stone:Stone;current:boolean;choose:(s:Stone)=>void}){
  const [{by,photos}]=stone.sources;
  return <button className="stoneCard" data-stone={stone.id} aria-pressed={current} aria-label={stone.name}
    title={`${stone.name}${stone.he?` · ${stone.he}`:''} · ${stone.sources.map(s=>suppliers[s.by].name).join(', ')}`} onClick={()=>choose(stone)}>
    <StonePhoto stone={stone} by={by} photo={photos[0]} small/>
    <b>{stone.name}</b>{stone.he&&<bdi lang="he" dir="rtl">{stone.he}</bdi>}
    <small>{stone.sources.map(s=>suppliers[s.by].name).join(' · ')}</small><Check aria-hidden="true"/>
  </button>;
}

const wiki='https://thumb.wikimedia.org/wikipedia/';
// Openly licensed photographs of the traditional dressings, shown with their credit.
const dressedWalls=[
  {name:'Tubze',he:'טובזה',img:`${wiki}he/thumb/c/c3/Tubze.JPG/500px-Tubze.JPG`,page:'https://he.wikipedia.org/wiki/קובץ:Tubze.JPG',credit:'Ranbar · CC BY-SA 4.0'},
  {name:'Taltish',he:'תלטיש',img:`${wiki}he/thumb/0/05/P6100225.JPG/500px-P6100225.JPG`,page:'https://he.wikipedia.org/wiki/קובץ:P6100225.JPG',credit:'Ranbar · CC BY-SA 4.0'},
  {name:'Garden wall',he:'טיליאני, גדר',img:`${wiki}he/thumb/5/54/P6100222.JPG/500px-P6100222.JPG`,page:'https://he.wikipedia.org/wiki/קובץ:P6100222.JPG',credit:'Ranbar · CC BY-SA 4.0'},
  {name:'Sawn stone',he:'אבן נסורה',img:`${wiki}he/thumb/d/da/P6100223.JPG/500px-P6100223.JPG`,page:'https://he.wikipedia.org/wiki/קובץ:P6100223.JPG',credit:'Ranbar · CC BY-SA 4.0'},
  {name:'Sawn stone building',he:'חיפוי באבן נסורה',img:`${wiki}he/thumb/0/0c/P6100224.JPG/500px-P6100224.JPG`,page:'https://he.wikipedia.org/wiki/קובץ:P6100224.JPG',credit:'Ranbar · CC BY-SA 4.0'},
  {name:'Mamilla, Jerusalem',he:'ממילא, ירושלים',img:`${wiki}commons/thumb/e/e9/JerusalemgardesMamila2.JPG/500px-JerusalemgardesMamila2.JPG`,page:'https://commons.wikimedia.org/wiki/File:JerusalemgardesMamila2.JPG',credit:'Drall · Public domain'},
];
function Figure({img,name,he,page,credit}:{img:string;name:string;he?:string;page:string;credit:string}){
  const [gone,setGone]=useState(false);
  if(gone)return null;
  return <a className="stoneFigure" {...links} href={page}><img src={img} alt="" loading="lazy" decoding="async" onError={()=>setGone(true)}/>
    <b>{name}</b>{he&&<bdi lang="he" dir="rtl">{he}</bdi>}<small>{credit}</small></a>;
}
function Gallery(){
  return <>
    <p>The same dressings on real walls, then the finishes as Grebelsky photographs them, and houses clad by BraveStone.</p>
    <div className="stoneFigures">
      {dressedWalls.map(f=><Figure key={f.name} {...f}/>)}
      {(Object.keys(dressingPhotos) as Dressing[]).map(k=>{
        const s=dressingPhotos[k]!;
        return <Figure key={k} name={dressings[k].name} he={dressings[k].he} img={photoUrl(s.by,s.photos[0],true)} page={pageUrl(s)} credit="Grebelsky"/>;
      })}
      {builtFacades.map(f=><Figure key={f.name} name={f.name} img={photoUrl('brave',f.photo,true)} page={suppliers.brave.home} credit="BraveStone"/>)}
    </div>
  </>;
}

interface Design {stones:StonePicks}
export function StonePanel({design,spot,select,visit,exterior,close}:{
  design:Design;spot:string;select:(change:{stones:StonePicks;centralTv?:true})=>void;visit:(name:string)=>void;exterior:()=>void;close:()=>void;
}){
  const book=design.stones;
  const [active,setActive]=useState<StoneWall[]>(()=>{const used=walls.filter(w=>book[w]);return used.length?used:walls.filter(w=>w!=='S');});
  const [query,setQuery]=useState(''),[type,setType]=useState<StoneType|'all'>('all'),[by,setBy]=useState<SupplierId|'all'>('all');
  const [previous,setPrevious]=useState<StonePicks>(),[gallery,setGallery]=useState(false);
  const picks=active.map(w=>book[w]),pick=picks.every(p=>samePick(p,picks[0]))?picks[0]:undefined;
  const hits=useMemo(()=>findStones(query,type,by),[query,type,by]);
  const list=useRef<HTMLDivElement>(null),jump=stoneViews.filter(name=>byId.G.stops.some(s=>s.name===name));
  function apply(next:StonePicks){
    if(walls.every(w=>samePick(next[w],book[w])))return;
    setPrevious(book);
    select({stones:next,...(optionalTv&&next.T?{centralTv:true}:{})});
  }
  const put=(p?:StonePick)=>apply(setStone(book,active,p));
  function toggle(w:StoneWall){
    const next=walls.filter(v=>v===w?!active.includes(v):active.includes(v));
    if(next.length)setActive(next);
  }
  const labels:Record<string,string>={'Garden living':'Living room','TV & fireplace':'TV wall','South TV & fire':'Front TV','Stone facade':'Facade','In the garden':'Garden'};
  return <aside id="stone-options" className="kitchenPanel stonePanel" aria-label="Stone cladding">
    <div className="kitchenTitle">
      <div><h2>Stone cladding</h2><span>{stones.length} stones · {makers.length} catalogues</span></div>
      <button className="iconButton" aria-label="Undo stone change" title="Compare with the previous stone" disabled={!previous} onClick={()=>previous&&apply(previous)}><Undo2/></button>
      <button className="iconButton" aria-label="Reset all stone" title="Restore the original walls" disabled={!Object.keys(book).length} onClick={()=>apply({})}><RotateCcw/></button>
      <button className="iconButton" aria-label="Close stone options" onClick={close}><X/></button>
    </div>
    <div className="stoneWalls" role="group" aria-label="Apply to">
      {walls.map(w=><button key={w} data-stone-wall={w} aria-pressed={active.includes(w)} onClick={()=>toggle(w)}><Check aria-hidden="true"/>{wallNames[w]}</button>)}
    </div>
    <div className="stoneScroll" ref={list}>
      <Current pick={pick} mixed={picks.some(Boolean)&&!pick} change={put} clear={()=>put()}/>
      <div className="stoneViews" role="group" aria-label="Stone views">
        {jump.filter(name=>labels[name]).map(name=><button key={name} title={name} aria-pressed={spot===name} onClick={()=>visit(name)}>{labels[name]}</button>)}
        <button aria-pressed={spot==='exterior'} onClick={exterior}>Exterior</button>
      </div>
      <div className="stoneFilters">
        <label className="stoneSearch"><Search aria-hidden="true"/><input type="search" dir="auto" aria-label="Search stones" placeholder="Stone or supplier · עברית / English" value={query}
          onChange={e=>setQuery(e.currentTarget.value)}/><span aria-live="polite">{hits.length}</span></label>
        <div>
          <select aria-label="Stone type" value={type} onChange={e=>setType(e.currentTarget.value as StoneType|'all')}>
            <option value="all">All types · {stones.length}</option>
            {(Object.keys(stoneTypes) as StoneType[]).map(t=><option key={t} value={t}>{stoneTypes[t].name} · {stoneTypes[t].he} · {counts[t]}</option>)}
          </select>
          <select aria-label="Supplier" value={by} onChange={e=>setBy(e.currentTarget.value as SupplierId|'all')}>
            <option value="all">All suppliers</option>
            {makers.map(m=><option key={m.by} value={m.by}>{m.name} · {m.he} · {m.count}</option>)}
          </select>
        </div>
      </div>
      {!hits.length&&<div className="stoneEmpty"><b>No matching stone</b><button onClick={()=>{setQuery('');setType('all');setBy('all');}}>Clear filters</button></div>}
      <div className="stoneGrid" role="group" aria-label="Stone catalogue">
        {hits.map(s=><Card key={s.id} stone={s} current={pick?.stone===s.id} choose={s=>{
          put(changeStone(s,pick));
          list.current?.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
        }}/>)}
      </div>
      <details className="stoneMore" onToggle={e=>setGallery(e.currentTarget.open)}>
        <summary>Finishes and houses in photographs</summary>
        {gallery&&<Gallery/>}
      </details>
      <details className="stoneMore">
        <summary>Catalogues used</summary>
        <div className="stoneMakers">{makers.map(m=><a key={m.by} {...links} href={m.home}><b>{m.name}</b><bdi lang="he" dir="rtl">{m.he}</bdi><span>{m.count}</span><ArrowUpRight/></a>)}</div>
      </details>
      <p className="stoneNote">Photographs load from the suppliers’ websites and belong to them. The 3D material is calculated from the colours in the photograph, the finish and the laying. Stone varies between blocks, so compare real samples outdoors, and check exterior use, fixing and weight with the supplier.</p>
    </div>
  </aside>;
}
