import { useRef,useState } from 'react';
import { ArrowUpRight,Check,ChevronDown,RotateCcw,Undo2,X } from 'lucide-react';
import { catalogue,categories,choose,designCount,families,patterns,references,sections,selected,stainless,
  type Category,type DesignChoice,type Pattern,type Scope,type Styles } from './designLibrary';
import { applyLook,studios,type Look } from './styleLooks';
import { frameCategory } from './styleGeometry';
import { StylePreview } from './StylePreview';
import { visibleWalls } from './gardenDesign';
import { isFrontGap } from './frontDoor';
import { withFurniture } from './furniture';
import { layouts } from './levels';
import type { State } from './engine';
import type { Id } from './plan';

const labels:Record<Scope,string>={G:'Ground floor',F:'First floor',A:'Attic',B:'Basement',N:'North · garden',S:'South · front'};
const flights:Partial<Record<Scope,string>>={B:'Basement → ground',G:'Ground → first',F:'First → attic'};
const allLabel=(key:Category)=>key==='kitchen'||key==='counter'?'Both kitchens':key==='entry'?'All entrances':key==='stairs'?'All flights':'Whole house';
const scopeLabel=(key:Category,s:Scope)=>key==='stairs'?flights[s]:labels[s];
const looks=studios.flatMap(studio=>studio.looks.map(look=>({studio,look,styles:applyLook(look)})));
const same=(a:Styles,b:Styles)=>categories.every(key=>sections[key].scopes.every(s=>a[key]?.[s]===b[key]?.[s]));
const links={target:'_blank',rel:'noopener noreferrer'};
const images=(query:string)=>`https://www.google.com/search?udm=2&q=${encodeURIComponent(query)}`;

function available(key:Category,scope:Scope,state:State){
  const level=layouts[state.office][scope==='N'||scope==='S'?'G':scope];
  if(key==='seating')return withFurniture(level,state).some(i=>!i.deleted&&['sofa','lounge','armchair','entryArmchair'].includes(i.k));
  if(key==='kitchen'||key==='counter')return withFurniture(level,state).some(i=>!i.deleted&&
    (i.k==='kitchen'&&(i.fit==='sink-niche')===(scope==='S')||i.k==='island'&&(i.fit==='pine')===(scope==='S')));
  if(key!=='entry'&&key!=='glazing'&&key!=='window'&&key!=='doors')return true;
  return visibleWalls(level,state.glazing,state).some(w=>w.gaps.some(g=>{
    if(key==='entry')return g.leaf==='entrance'&&isFrontGap(g)===(scope==='N');
    if(key==='doors')return g.leaf==='country'||g.leaf==='interior';
    return g.id&&!g.leaf&&frameCategory(g)===key;
  }));
}

function viewpoint(key:Category,scope:Scope,state:State){
  const id:Id=scope==='N'||scope==='S'?'G':scope;
  const level=layouts[state.office][id],ground=layouts[state.office].G;
  const stop=(name:string)=>level.stops.find(s=>s.name===name)?.name??level.stops[0].name;
  if(key==='entry')return stop(scope==='S'?'South front door':scope==='B'?'Lower entrance':'Entrance door');
  if(key==='kitchen'||key==='counter')return stop(scope==='S'?'South sink & fridge':'Garden kitchen');
  if(key==='stairs')return stop(scope==='F'?'Upper staircase':scope==='B'?(ground.main?'Garden basement stair':'Foot of the stair'):'Oak staircase');
  if(key==='exterior')return id==='A'?stop('Terrace'):id==='B'?stop('Lightwell facade'):'In the garden';
  if(id==='G'){
    if(key==='wall')return stop('Living room wall');
    if(key==='window')return stop('Bedroom window');
    if(key==='doors')return stop(ground.sketch?'Room lobby':'Front interior door');
    return stop(key==='glazing'?'Facing the garden':'Garden living');
  }
  if(id==='F'){
    if(key==='window')return stop('East window');
    if(key==='glazing')return stop('Suite glazing');
    if(key==='seating')return stop('Family armchairs');
    return stop(key==='doors'?'Primary suite doors':'Garden suite');
  }
  if(id==='A'){
    if(key==='window')return stop('Attic window');
    if(key==='glazing')return stop('Terrace');
    return stop(key==='doors'?'Attic bedroom door':'Roof lounge');
  }
  if(key==='window')return stop('Lightwell window');
  if(key==='glazing')return stop('Lightwell glazing');
  if(key==='doors')return stop('Lower bedroom door');
  if(key==='seating')return stop('Lightwell lounge');
  return stop(ground.main?'Garden basement':'Lower apartment');
}

function description(c:DesignChoice){
  if('division' in c)return `${Math.round(c.bar*1000)} mm`;
  if('profile' in c)return c.profile;
  if('style' in c)return c.style;
  if('rail' in c)return `${c.construction==='steel'?'Open':'Folded'} · ${c.rail}`;
  if('chair' in c)return c.sofa??c.chair;
  return patterns[c.sample.pattern];
}

function matches(look:Look,key:Category,id:string){
  return look.picks[key]===id||key==='exterior'&&look.upper===id;
}

const materialTerms:Partial<Record<Pattern,string>>={
  lime:'טיח סיד',stucco:'טיח שליכט',cast:'בטון חשוף',form:'בטון חשוף תבניות עץ',
  sand:'אבן',blocks:'אבן',tooled:'אבן מסותתת',split:'אבן מבוקעת',rubble:'אבן פראית',ledge:'אבן לקט',
  vein:'אבן טרוורטין',marble:'אבן שיש',gabion:'אבן רשת גביון',green:'קיר ירוק צמחייה',expanded:'רשת אלומיניום',
  veneer:'עץ פורניר',boards:'לוחות עץ',battens:'סרגלי עץ',mixed:'סרגלי עץ',batten:'לוחות עץ',lap:'עץ',louvre:'רפפות עץ',
  plank:'פרקט עץ',diagonal:'פרקט עץ',herring:'פרקט עץ פישבון',chevron:'פרקט עץ שברון',basket:'פרקט עץ',versailles:'פרקט עץ ורסאי',
  terrazzo:'טרצו',checker:'שחמט',tiles:'אריחי פורצלן',zellige:'אריחי קרמיקה',framed:'קרניזים',strata:'אדמה נגוחה',
  spandrel:'זכוכית',glassblock:'לבני זכוכית',brushed:'מתכת',weave:'פשתן',boucle:'בוקלה',hide:'עור',padded:'עור מרופד',leaves:'טפט',
};
const sourceTerms:Partial<Record<DesignChoice['source'],string>>={
  cork:'שעם',corkboard:'שעם',brick:'בריקים לבנים',cane:'ראטן רטאן קש',display:'זכוכית',metal:'מתכת',ceramic:'קרמיקה',
};
const nameTerms:Record<string,string>={
  oak:'עץ אלון',walnut:'עץ אגוז',ash:'עץ מילה',cedar:'עץ ארז',pine:'עץ אורן',concrete:'בטון',basalt:'בזלת',
  aluminium:'אלומיניום',bronze:'ברונזה',brass:'פליז',iron:'ברזל',steel:'פלדה',quartz:'קוורץ',jerusalem:'ירושלמית',
};
function keywords(c:DesignChoice){
  const terms=[c.name,description(c),families[c.family],patterns[c.sample.pattern],materialTerms[c.sample.pattern],sourceTerms[c.source]];
  for(const word of c.name.toLowerCase().split(/\W+/))if(nameTerms[word])terms.push(nameTerms[word]);
  if('island' in c)terms.push(patterns[c.island.pattern],materialTerms[c.island.pattern]);
  if(c.sample===stainless||'island' in c&&c.island===stainless)terms.push('stainless נירוסטה');
  if('rail' in c)terms.push('מעקה '+({mesh:'רשת',bars:'מוטות',iron:'ברזל',glass:'זכוכית',slats:'סרגלי עץ'})[c.rail]);
  if('division' in c)terms.push('זכוכית',c.division==='french'?'בלגי צרפתי':'');
  if('style' in c&&c.style==='glazed')terms.push('זכוכית');
  if('profile' in c&&c.source==='glassdoor')terms.push(c.profile==='reeded'?'זכוכית סבתא מחורצת':'זכוכית חלבית');
  if(c.id==='concrete'||c.id==='micro')terms.push('בטון');
  return terms;
}

export function StylesPanel({design,select,visit,exterior,close}:{
  design:State;select:(book:Styles)=>void;visit:(name:string)=>void;exterior:()=>void;close:()=>void;
}){
  const [byStudio,setByStudio]=useState(false),[key,setKey]=useState<Category>('exterior');
  const [requested,setScope]=useState<Scope|'all'>('all'),[family,setFamily]=useState(''),[studio,setStudio]=useState('');
  const [search,setSearch]=useState(''),[previous,setPrevious]=useState<Styles>();
  const [filtersOpen,setFiltersOpen]=useState(false);
  const list=useRef<HTMLDivElement>(null);
  const book=design.styles,section=sections[key],targets=section.scopes.filter(s=>available(key,s,design));
  const scope=requested!=='all'&&targets.includes(requested)?requested:'all';
  const active=scope==='all'?targets:[scope],picked=active.map(s=>selected(book,key,s));
  const mixed=picked.some(p=>p!==picked[0]),current=mixed?undefined:picked[0];
  const filter=search.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const choices:readonly DesignChoice[]=catalogue[key];
  const hits=choices.filter(c=>{
    if(family&&family!==c.family)return false;
    if(!studio&&!filter.length)return true;
    const names=studios.filter(s=>s.looks.some(l=>matches(l,key,c.id)));
    if(studio&&!names.some(s=>s.account===studio))return false;
    if(!filter.length)return true;
    const text=[...keywords(c),...names.flatMap(s=>[s.name,s.hebrew,s.account])].join(' ').toLocaleLowerCase();
    return filter.every(word=>text.includes(word));
  });
  const visible=looks.filter(card=>(!studio||card.studio.account===studio)&&(!family||card.look.family===family));
  const sources=[...new Set(choices.map(c=>c.source))];
  const target=active.includes(design.id)?design.id:active[0];
  const jump=target&&viewpoint(key,target,design);
  const home=()=>{if(list.current)list.current.scrollTop=0;};
  function apply(next:Styles){
    if(!same(book,next)){setPrevious(book);select(next);}
  }
  function clearFilters(){setSearch('');setFamily('');setStudio('');home();}
  function category(next:Category){
    if(sections[next].scopes!==section.scopes||scope==='all'||!available(next,scope,design))setScope('all');
    setKey(next);setSearch('');home();
  }
  const studioFilter=<select aria-label="Filter by designer" value={studio} onChange={e=>{setStudio(e.target.value);home();}}>
    <option value="">All designers</option>
    {studios.map(s=><option key={s.account} value={s.account}>{s.name} · {s.hebrew}</option>)}
  </select>;
  const familyFilter=<select aria-label="Style family" value={family} onChange={e=>{setFamily(e.target.value);home();}}>
    <option value="">All styles</option>
    {Object.entries(families).map(([id,title])=><option value={id} key={id}>{title}</option>)}
  </select>;
  const empty=<div className="styleEmpty">No matches. <button onClick={clearFilters}>Clear filters</button></div>;
  return <aside id="styles-options" className="kitchenPanel stylesPanel" aria-label="Style library">
    <div className="kitchenTitle">
      <div><h2>Styles</h2><span>{designCount} designs · {looks.length} looks</span></div>
      <button className="iconButton" aria-label="Undo style change" title="Compare with previous selection" disabled={!previous} onClick={()=>previous&&apply(previous)}><Undo2/></button>
      <button className="iconButton" aria-label="Reset all styles" title="Restore all plan finishes" disabled={!Object.keys(book).length} onClick={()=>apply({})}><RotateCcw/></button>
      <button className="iconButton" aria-label="Close styles" onClick={close}><X/></button>
    </div>
    <div className="seg styleTabs" role="group" aria-label="Browse styles">
      <button aria-pressed={!byStudio} onClick={()=>{setByStudio(false);home();}}>By element</button>
      <button aria-pressed={byStudio} onClick={()=>{setByStudio(true);setFamily('');home();}}>By designer</button>
    </div>
    {!byStudio&&<>
      <div className="styleRow">
        <select aria-label="Design category" value={key} onChange={e=>category(e.target.value as Category)}>
          {categories.map(k=><option key={k} value={k}>{sections[k].title} · {catalogue[k].length}</option>)}
        </select>
        <select aria-label="Apply to" value={scope} onChange={e=>setScope(e.target.value as Scope|'all')}>
          <option value="all">{allLabel(key)}</option>
          {section.scopes.map(s=><option value={s} key={s} disabled={!targets.includes(s)}>{scopeLabel(key,s)}{!targets.includes(s)?' · not on plan':''}</option>)}
        </select>
      </div>
      <div className="styleSelection">
        <span role="status" title={active.map((s,j)=>`${scopeLabel(key,s)}: ${picked[j]?.name??'Plan finish'}`).join('\n')}>
          {current?<a {...links} href={references[current.source][1]} title={references[current.source][0]}>{current.name}<ArrowUpRight/></a>:
            !active.length?'Not on this plan':mixed?'Mixed finishes':'Plan finish'}
        </span>
        <button aria-label="Reset selected element" disabled={scope==='all'?!book[key]:!current} onClick={()=>apply(choose(book,key,scope))}>Reset</button>
        <button disabled={!jump} title={jump?`View ${jump}`:undefined} onClick={()=>visit(jump)}>View<ArrowUpRight/></button>
        {key==='exterior'&&<button onClick={exterior}>Exterior<ArrowUpRight/></button>}
      </div>
    </>}
    <div className="styleList" ref={list}>
      <button className="styleFilterToggle" aria-expanded={filtersOpen} aria-controls="style-filters" onClick={()=>setFiltersOpen(!filtersOpen)}>
        {byStudio?'Filter looks':'Filters & sources'}
        <span>{byStudio?`${visible.length} looks`:`${hits.length} / ${choices.length}`}</span><ChevronDown/>
      </button>
      <div id="style-filters">
        <div className="styleRow">{studioFilter}{familyFilter}</div>
        {byStudio?<p>Original combinations for this house, inspired by the studios. A look replaces all style selections, not the plan.</p>:<>
          <div className="styleSearch">
            <input type="search" dir="auto" aria-label="Search designs" placeholder="Material or designer · עברית / EN" value={search} onChange={e=>{setSearch(e.target.value);home();}}/>
            <span aria-live="polite">{hits.length} / {choices.length}</span>
          </div>
          <div className="styleLinks">
            <a {...links} href={images(`${section.title} residential architecture design types`)}>Google Images<ArrowUpRight/></a>
            <a {...links} lang="he" href={images(section.search)}>גוגל תמונות<ArrowUpRight/></a>
            <details key={key}><summary>Sources</summary><div>
              {current&&<a {...links} href={images(`${section.title} ${current.name} ${description(current)}`)}>Find similar · {current.name}<ArrowUpRight/></a>}
              {sources.map(src=><a key={src} {...links} href={references[src][1]}>{references[src][0]}<ArrowUpRight/></a>)}
            </div></details>
          </div>
        </>}
      </div>
      {byStudio?<>
        <div className="styleSelection">
          <span>{visible.length} full looks</span>
          <button onClick={()=>visit('Garden kitchen')}>Kitchen<ArrowUpRight/></button>
          <button onClick={exterior}>Exterior<ArrowUpRight/></button>
        </div>
        {!visible.length&&empty}
        {studios.map(s=>{
          const cards=visible.filter(card=>card.studio===s);
          if(!cards.length)return null;
          return <section key={s.account} className="styleStudio" aria-label={s.name}>
            <h3>{s.name}<bdi lang="he">{s.hebrew}</bdi></h3>
            <div className="styleGrid">{cards.map(({look,styles})=><div key={look.name}>
              <button aria-label={look.name} aria-pressed={same(styles,book)} onClick={()=>apply(styles)}>
                <StylePreview look={look}/><b>{look.name}</b><small>{families[look.family]}</small><Check/>
              </button>
              <a href={`https://www.instagram.com/${s.account}/reel/${look.reel}/`} {...links}>Reel · {look.name}<ArrowUpRight/></a>
            </div>)}</div>
            <div className="styleLinks">
              <a href={s.project} {...links}>Portfolio<ArrowUpRight/></a>
              <a href={`https://www.instagram.com/${s.account}/`} {...links}>Instagram<ArrowUpRight/></a>
              <button onClick={()=>{clearFilters();setStudio(s.account);setByStudio(false);}}>Browse elements</button>
            </div>
          </section>;
        })}
      </>:<>
        {!hits.length&&empty}
        <div className="styleGrid" role="group" aria-label={section.title}>
          {hits.map(c=><button key={`${key}-${c.id}`} aria-label={c.name} title={`${c.name} · ${families[c.family]}`} aria-pressed={current===c}
            disabled={!active.length} onClick={()=>apply(choose(book,key,scope,c.id))}>
            <StylePreview category={key} choice={c}/><b>{c.name}</b>
            <small>{description(c)} · {families[c.family]}</small><Check/>
          </button>)}
        </div>
      </>}
    </div>
  </aside>;
}
