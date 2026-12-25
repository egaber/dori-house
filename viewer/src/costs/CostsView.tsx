import { useEffect,useMemo,useRef,useState } from 'react';
import { ArrowLeft,FileDown,FileUp,Printer,TriangleAlert,Undo2 } from 'lucide-react';
import { selectedPlan } from '../options';
import { BillView } from './BillView';
import { Choice,count,money,short,type Change } from './controls';
import { buckets,csv,estimate,measure,type Bucket,type Estimate } from './estimate';
import { total } from './geometry';
import { gradeNames,grades,specIds,type Grade } from './specs';
import { PricesView,SpecView } from './SpecView';
import { defaultCosts,factorsOf,loadCosts,readCosts,sameGrade,saveCosts,type Costs } from './store';
import type { Design } from './takeoff';
import { GanttView,WorkView,dateOf,monthName } from './WorkView';
import './costs.css';

const tabs={overview:'סקירה',shell:'שלד',finish:'גמרים וחצר',soft:'תכנון ואגרות',spec:'מפרט',work:'תוכנית עבודה',gantt:'גאנט',prices:'מחירון והנחות'} as const;
type Tab=keyof typeof tabs;

function Bars({items}:{items:readonly (readonly [string,number])[]}){
  const all=items.reduce((n,[,v])=>n+v,0)||1,top=Math.max(...items.map(([,v])=>v),1);
  return <ul className="bars">{items.map(([name,v])=><li key={name}><span>{name}</span><i style={{inlineSize:`${v/top*100}%`}}/><b>{money(v)}</b><small>{Math.round(v/all*100)}%</small></li>)}</ul>;
}
function Overview({e,c,change,totals,go}:{e:Estimate;c:Costs;change:Change;totals:Record<Grade,number>;go:(t:Tab)=>void}){
  const {totals:t,tasks,takeoff:q,facts}=e,f=factorsOf(c),same=grades.find(g=>specIds.every(id=>c.grades[id]===g)),second=c.lines.safeSecond?.on===true;
  const sums=[['שלד, כולל רווח קבלן',t.shell+t.shellProfit],['גמרים, חצר ואכלוס',t.finish+t.finishProfit],['תכנון, אגרות וניהול',t.soft],
    [`ביטוח ובלתי צפוי מראש (${count(f.contingency)}%)`,t.insurance+t.contingency],[`מע״מ (${count(f.vat)}%)`,t.vat]] as const;
  const openings=q.openings.reduce((n,o)=>n+o.w*o.h,0),tiles=(['G','F','A'] as const).reduce((n,l)=>n+total(q.levels[l].net),0);
  return <div className="page overview">
    <div className="headline"><p>עלות משוערת כולל מע״מ</p><strong>{money(t.gross)}</strong>
      <p>{money(t.net)} לפני מע״מ · {money(t.net/(t.area||1))} למ״ר על {count(t.area)} מ״ר בנוי</p></div>
    <div className="wholeHouse">{grades.map(g=><button key={g} aria-pressed={same===g} onClick={()=>change(old=>({...old,grades:sameGrade(g)}))}><b>מפרט {gradeNames[g]}</b><span>{short(totals[g])}</span></button>)}
      <button className="link" onClick={()=>go('spec')}>מה ההבדל בין המפרטים</button></div>
    <div className="columns">
      <section><h2>על מה הולך הכסף</h2><Bars items={sums}/></section>
      <section><h2>עבודה, חומרים וציוד</h2><Bars items={(Object.keys(buckets) as Bucket[]).map(b=>[buckets[b],t.kinds[b]] as const)}/></section>
    </div>
    <section><h2>לוח הזמנים</h2><ol className="dates">
      <li><b>{dateOf(tasks.design.start)}</b>תחילת התכנון</li><li><b>{dateOf(tasks.setup.start)}</b>תחילת הבנייה</li><li><b>{dateOf(tasks.shellDone.end)}</b>שלד גמור</li>
      <li><b>{dateOf(tasks.form4.end)}</b>טופס 4</li><li><b>{dateOf(tasks.movein.end)}</b>כניסה לבית</li></ol>
      <p>{count(e.time.all)} חודשי בנייה. החודש היקר ביותר הוא {(m=>`${monthName(m.id)}, ${short(m.cost)}`)(e.months.reduce((a,b)=>b.cost>a.cost?b:a))}. <button className="link" onClick={()=>go('gantt')}>לגאנט המלא</button></p></section>
    <section><h2>כמויות עיקריות, שני הבתים</h2><dl className="facts">
      <div><dt>חפירה</dt><dd>{count(facts.dig)} מ״ק</dd></div><div><dt>משאיות עפר</dt><dd>{facts.soilTrips}</dd></div>
      <div><dt>בטון</dt><dd>{count(facts.concrete)} מ״ק</dd></div><div><dt>ברזל</dt><dd>{count(facts.steel)} טון</dd></div>
      <div><dt>מערבלים</dt><dd>{facts.trucks}</dd></div><div><dt>קירות בלוקים ומחיצות</dt><dd>{count((['G','F','A'] as const).reduce((n,l)=>n+total(q.block[l])+total(q.partition[l]),0))} מ״ר</dd></div>
      <div><dt>חלונות וויטרינות</dt><dd>{count(openings)} מ״ר</dd></div><div><dt>רצפות מעל הקרקע</dt><dd>{count(tiles)} מ״ר</dd></div></dl></section>
    <section className="warnings"><h2><TriangleAlert/>לפני שמסתמכים על המספר</h2><ul>
      <li><b>חסר ממ״ד בבית הדרומי.</b> בתוכנית מסומן ממ״ד אחד, בבית הצפוני. לברר עם האדריכל. {second?'התוספת כלולה בחישוב.':<button className="link" onClick={()=>change(old=>({...old,lines:{...old.lines,safeSecond:{...old.lines.safeSecond,on:true}}}))}>להוסיף את העלות</button>}</li>
      <li><b>אין עדיין תוכניות קונסטרוקציה ודוח קרקע.</b> עוביים, ברזל, דיפון וביסוס הם הנחות מקובלות. הם יכולים לשנות את מחיר השלד.</li>
      <li><b>היטלי רעננה והיטל השבחה הם הערכה.</b> הסכום המחייב מופיע בדף ההיטלים של העירייה.</li>
      <li><b>המחירים הם מחירי שוק, לא הצעת מחיר.</b> אפשר לייצא כתב כמויות ללא מחירים ולשלוח אותו לקבלנים.</li></ul></section>
  </div>;
}

function save(name:string,type:string,content:string){
  const link=document.createElement('a');
  link.download=name;link.href=URL.createObjectURL(new Blob([content],{type}));
  window.setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  link.click();
}
export function CostsView({design,close}:{design:Design;close:()=>void}){
  const [c,setC]=useState(()=>loadCosts(selectedPlan.id)),[past,setPast]=useState<Costs[]>([]),[tab,setTab]=useState<Tab>('overview'),[note,setNote]=useState('');
  const root=useRef<HTMLElement>(null),body=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),menu=useRef<HTMLDetailsElement>(null),stored=useRef(c);
  const change:Change=next=>{setPast(p=>[...p.slice(-60),c]);setC(typeof next==='function'?next(c):next);};
  const undo=()=>{if(past.length){setC(past[past.length-1]);setPast(past.slice(0,-1));}};
  const e=useMemo(()=>estimate(design,c,measure(design,c)),[design,c]);
  const totals=useMemo(()=>Object.fromEntries(grades.map(g=>[g,estimate(design,{...c,grades:sameGrade(g)},e.takeoff).totals.gross])) as Record<Grade,number>,[design,c,e]);
  useEffect(()=>{root.current?.focus({preventScroll:true});},[]);
  useEffect(()=>{root.current?.querySelector('nav [aria-current]')?.scrollIntoView({block:'nearest',inline:'center'});},[tab]);
  useEffect(()=>{
    if(stored.current===c)return;
    stored.current=c;setNote(saveCosts(selectedPlan.id,c)?'':'הדפדפן לא שומר את השינויים. כדאי לייצא קובץ לפני הסגירה.');
  },[c]);
  function go(next:Tab){setTab(next);body.current?.scrollTo({top:0});}
  function download(run:()=>void){run();if(menu.current)menu.current.open=false;}
  async function load(picked:File){
    const text=await picked.text();
    let next:Costs|null=null;
    try{next=readCosts(JSON.parse(text));}catch(x){if(!(x instanceof SyntaxError))throw x;}
    if(next){change(next);setNote(`נטען ${picked.name}`);}else setNote('הקובץ אינו אומדן שנשמר מכאן.');
  }
  return <section className="costs" ref={root} tabIndex={-1} dir="rtl" lang="he" aria-label="עלויות בנייה" onKeyDown={x=>{
    if(x.defaultPrevented)return;
    const typing=x.target instanceof HTMLInputElement;
    if(x.key==='Escape'){x.preventDefault();if(menu.current?.open)menu.current.open=false;else close();}
    else if((x.ctrlKey||x.metaKey)&&x.code==='KeyZ'&&!typing){x.preventDefault();undo();}
  }}>
    <header>
      <div className="costsTitle"><h1>עלויות בנייה</h1><span>{selectedPlan.label}</span></div>
      <Choice label="לאיזה בית" value={c.scope} select={scope=>change(old=>({...old,scope}))} options={[['all','שני הבתים'],['N','הבית הצפוני'],['S','הבית הדרומי']]}/>
      <output aria-live="polite"><b>{money(e.totals.gross)}</b>כולל מע״מ</output>
      <div className="costsActions">
        <button className="iconButton" disabled={!past.length} aria-label="ביטול השינוי האחרון" title="ביטול השינוי האחרון (Ctrl+Z)" onClick={undo}><Undo2/></button>
        <details ref={menu} className="files"><summary className="iconButton" aria-label="קבצים והדפסה" title="קבצים והדפסה"><FileDown/></summary><div>
          <button onClick={()=>download(()=>save('עלויות-בנייה.csv','text/csv',csv(e,false)))}>כתב כמויות עם מחירים (Excel)</button>
          <button onClick={()=>download(()=>save('כתב-כמויות-למכרז.csv','text/csv',csv(e,true)))}>כתב כמויות לקבלנים, ללא מחירים</button>
          <button onClick={()=>download(()=>save('אומדן-דורי.json','application/json',JSON.stringify({plan:selectedPlan.id,...c})))}>גיבוי של כל השינויים</button>
          <button onClick={()=>download(()=>file.current?.click())}><FileUp/>טעינת גיבוי</button>
          <button onClick={()=>download(()=>window.print())}><Printer/>הדפסת המסך הזה</button>
          <button className="danger" onClick={()=>download(()=>{change({...defaultCosts,scope:c.scope});setNote('כל השינויים אופסו. אפשר לבטל את האיפוס.');})}>איפוס כל השינויים</button>
        </div></details>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="קובץ גיבוי" onChange={x=>{const picked=x.target.files?.[0];x.target.value='';if(picked)void load(picked);}}/>
        <button className="planButton" onClick={close}>חזרה לבית<ArrowLeft/></button>
      </div>
      <nav aria-label="חלקי האומדן">{(Object.keys(tabs) as Tab[]).map(id=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>go(id)}>{tabs[id]}</button>)}</nav>
      {note&&<p className="costsNote" role="status">{note}</p>}
    </header>
    <div className="costsBody" ref={body}>
      {tab==='overview'?<Overview e={e} c={c} change={change} totals={totals} go={go}/>:
        tab==='spec'?<SpecView design={design} e={e} c={c} change={change} totals={totals}/>:
        tab==='work'?<WorkView e={e} c={c} change={change}/>:tab==='gantt'?<GanttView e={e} c={c} change={change}/>:
        tab==='prices'?<PricesView c={c} change={change}/>:<BillView key={tab} section={tab} e={e} c={c} change={change} openSpec={()=>go('spec')}/>}
    </div>
  </section>;
}
