import { Fragment,useState } from 'react';
import { ChevronDown,Plus,Trash2 } from 'lucide-react';
import { chapters,type Section } from './bill';
import { Choice,Num,count,money,omit,type Change } from './controls';
import { splitScope,type Estimate,type Row } from './estimate';
import { kindNames,prices,type PriceKey } from './prices';
import { spans,stages,type SpanId,type StageId,type WorkId } from './schedule';
import { gradeNames,specs } from './specs';
import type { Costs,LineEdit } from './store';

export const stageName=(id:WorkId)=>id in spans?spans[id as SpanId][0]:stages[id as StageId].name;
const setPrice=(change:Change,key:PriceKey,value?:number)=>change(c=>({...c,prices:value===undefined?omit(c.prices,key):{...c.prices,[key]:value}}));
export function PriceField({id,c,change}:{id:PriceKey;c:Costs;change:Change}){
  return <Num label={`מחיר: ${prices[id].label}`} value={c.prices[id]??prices[id].value} changed={c.prices[id]!==undefined}
    set={v=>setPrice(change,id,v)} reset={()=>setPrice(change,id)}/>;
}

function Detail({r,c,change,openSpec}:{r:Row;c:Costs;change:Change;openSpec:()=>void}){
  return <div className="rowDetail">
    {r.pieces.length>0&&<table>
      <thead><tr><th>ממה מורכב המחיר</th><th>סוג</th><th>כמות</th><th>מחיר, ₪</th><th>סה״כ</th></tr></thead>
      <tbody>{r.pieces.map(p=><tr key={p.key}>
        <th scope="row">{prices[p.key].label}</th><td>{kindNames[prices[p.key].kind]}</td>
        <td>{count(p.n)} {prices[p.key].unit}</td><td><PriceField id={p.key} c={c} change={change}/></td><td>{money(p.cost)}</td>
      </tr>)}</tbody>
    </table>}
    <dl>
      <div><dt>חישוב הכמות</dt><dd>{r.how}</dd></div>
      <div><dt>מתי</dt><dd>{stageName(r.stage)}</dd></div>
      {r.effort>=.5&&<div><dt>עבודה</dt><dd>כ־{count(r.effort)} ימי פועל</dd></div>}
      {r.spec&&<div><dt>מפרט {gradeNames[c.grades[r.spec]]}</dt><dd>{specs[r.spec][c.grades[r.spec]].name}. <button className="link" onClick={openSpec}>שינוי מפרט</button></dd></div>}
      {r.note&&<div><dt>לשים לב</dt><dd>{r.note}</dd></div>}
    </dl>
    {r.pieces.length>0&&<p className="tip">שינוי מחיר בטבלה הזאת מתעדכן בכל הסעיפים שמשתמשים בו.</p>}
  </div>;
}

function BillRow({r,c,change,openSpec}:{r:Row;c:Costs;change:Change;openSpec:()=>void}){
  const [open,setOpen]=useState(false),edit=c.lines[r.key]??{},half=c.scope==='all'?1:.5;
  const line=(e:LineEdit)=>change(old=>({...old,lines:Object.values(e).some(v=>v!==undefined)?{...old.lines,[r.key]:e}:omit(old.lines,r.key)}));
  const own=(part:object)=>change(old=>({...old,custom:old.custom.map(x=>x.id===r.key?{...x,...part}:x)}));
  return <>
    <tr data-off={!r.on||undefined}>
      <td className="pick"><input type="checkbox" checked={r.on} aria-label={`לכלול: ${r.title}`} onChange={e=>line({...edit,on:e.target.checked===!r.optional?undefined:e.target.checked})}/></td>
      <th scope="row">
        {r.custom?<span className="rowName"><i>{r.no}</i><b>{r.title}</b></span>:
          <button className="rowName" aria-expanded={open} onClick={()=>setOpen(!open)}><i>{r.no}</i><b>{r.title}</b><ChevronDown/></button>}
      </th>
      <td className="qty"><Num label={`כמות: ${r.title}`} value={r.count} changed={!r.custom&&!!edit.qty}
        set={v=>r.custom?own({qty:v/half}):line({...edit,qty:splitScope(v,r.qty,c.scope,edit.qty??r.qty)})} reset={()=>line({...edit,qty:undefined})}/><span>{r.unit}</span></td>
      <td className="each"><Num label={`מחיר יחידה: ${r.title}`} value={r.unitPrice} changed={!r.custom&&edit.price!==undefined}
        set={v=>r.custom?own({price:v}):line({...edit,price:v})} reset={()=>line({...edit,price:undefined})}/></td>
      <td className="sum">{r.on?money(r.cost):'לא כלול'}</td>
      <td className="end">{r.custom&&<button className="undoOne" aria-label={`מחיקה: ${r.title}`} title="מחיקת השורה"
        onClick={()=>change(old=>({...old,custom:old.custom.filter(x=>x.id!==r.key),lines:omit(old.lines,r.key)}))}><Trash2/></button>}</td>
    </tr>
    {open&&<tr className="opened"><td colSpan={6}><Detail r={r} c={c} change={change} openSpec={openSpec}/></td></tr>}
  </>;
}

function AddRow({section,change}:{section:Section;change:Change}){
  const [title,setTitle]=useState(''),[unit,setUnit]=useState('קומפ׳'),[qty,setQty]=useState(1),[price,setPriceOf]=useState(0);
  return <form className="addRow" onSubmit={e=>{
    e.preventDefault();
    if(!title.trim())return;
    const stage:StageId=section==='shell'?'shellDone':section==='soft'?'ready':'tests';
    change(c=>({...c,custom:[...c.custom,{id:`c${Math.max(0,...c.custom.map(x=>Number(x.id.slice(1))))+1}`,section,title:title.trim(),unit,qty,price,stage}]}));
    setTitle('');setPriceOf(0);
  }}>
    <label>סעיף משלך<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="למשל: גנרטור לאתר"/></label>
    <label>כמות<Num label="כמות לסעיף החדש" value={qty} set={setQty}/></label>
    <label>יחידה<input maxLength={20} value={unit} onChange={e=>setUnit(e.target.value)}/></label>
    <label>מחיר יחידה, ₪<Num label="מחיר לסעיף החדש" value={price} set={setPriceOf}/></label>
    <button className="planButton"><Plus/>הוספה</button>
  </form>;
}

function Concrete({e}:{e:Estimate}){
  const {facts}=e;
  return <>
    <p className="lead">שני הבתים יחד: {count(facts.concrete)} מ״ק בטון, {count(facts.steel)} טון ברזל, {facts.trucks} מערבלים ב־{facts.pours} ימי יציקה.</p>
    <table className="plain"><thead><tr><th>רכיב</th><th>בטון, מ״ק</th><th>ק״ג ברזל למ״ק</th><th>ברזל, טון</th><th>מערבלים</th></tr></thead>
      <tbody>{e.mixes.map(m=><tr key={m.key}><th scope="row">{m.title}</th><td>{count(m.volume)}</td><td>{count(m.kg)}</td><td>{count(m.steel)}</td><td>{m.trips}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">סה״כ</th><td>{count(facts.concrete)}</td><td>{count(facts.steel*1000/(facts.concrete||1))}</td><td>{count(facts.steel)}</td><td/></tr></tfoot>
    </table>
    <h3>איך מחשבים</h3>
    <ul className="notes">
      <li>קיר: אורך × עובי × גובה, פחות פתחים. הגובה הוא מרצפת הבטון עד תחתית התקרה.</li>
      <li>תקרה: שטח × עובי, פחות פתחי מדרגות. קורה נמדדת רק בחלק שמתחת לתקרה.</li>
      <li>ברזל: נפח הבטון × ק״ג למ״ק. היחס הזה מגיע מהקונסטרוקטור. עד אז אלה ערכים מקובלים שאפשר לשנות ב״מחירון והנחות״.</li>
      <li>הכמות בכתב הכמויות היא נטו. הפחת וההובלות נוספים במחיר.</li>
    </ul>
  </>;
}
function Machines({rows,c,change}:{rows:Row[];c:Costs;change:Change}){
  const all=new Map<PriceKey,{n:number;cost:number}>();
  for(const r of rows)if(r.on)for(const p of r.pieces)if(['haul','plant'].includes(prices[p.key].kind)){
    const old=all.get(p.key)??{n:0,cost:0};all.set(p.key,{n:old.n+p.n,cost:old.cost+p.cost});
  }
  const list=[...all].sort((a,b)=>b[1].cost-a[1].cost);
  return <>
    <p className="lead">כל ההובלות והכלים שמופיעים בסעיפי השלד: {money(list.reduce((n,[,v])=>n+v.cost,0))}</p>
    <table className="plain"><thead><tr><th>כלי או הובלה</th><th>סוג</th><th>כמות</th><th>מחיר, ₪</th><th>סה״כ</th></tr></thead>
      <tbody>{list.map(([key,v])=><tr key={key}><th scope="row">{prices[key].label}</th><td>{kindNames[prices[key].kind]}</td><td>{count(v.n)} {prices[key].unit}</td>
        <td><PriceField id={key} c={c} change={change}/></td><td>{money(v.cost)}</td></tr>)}</tbody>
    </table>
  </>;
}

const intro:Record<Section,string>={
  shell:'הכמויות נמדדות מהמודל ומתעדכנות כשמזיזים קיר או חלון בתוכנית. לחיצה על סעיף מציגה חומר, הובלה, ציוד ועבודה.',
  finish:'מערכות, גמרים, חצר, בריכה ואכלוס. המחירים לפי המפרט שבחרת.',
  soft:'אדריכל, יועצים, אגרות, פיקוח ומסירה. ביטוח ובלתי צפוי מראש מחושבים באחוזים בסקירה.',
};
export function BillView({section,e,c,change,openSpec}:{section:Section;e:Estimate;c:Costs;change:Change;openSpec:()=>void}){
  const [query,setQuery]=useState(''),[view,setView]=useState<'bill'|'concrete'|'machines'>('bill');
  const rows=e.rows.filter(r=>r.section===section),words=query.trim(),shown=words?rows.filter(r=>`${r.no} ${r.title} ${chapters[r.chapter]??''}`.includes(words)):rows;
  const groups=[...new Set(shown.map(r=>r.chapter))].sort(),sum=rows.reduce((n,r)=>n+r.cost,0);
  const profit=section==='shell'?e.totals.shellProfit:section==='finish'?e.totals.finishProfit:0;
  return <div className="page">
    {section==='shell'&&<Choice label="תצוגת השלד" value={view} select={setView} options={[['bill','כתב כמויות'],['concrete','בטון וברזל'],['machines','הובלות וכלים']]}/>}
    {section==='shell'&&view==='concrete'?<Concrete e={e}/>:section==='shell'&&view==='machines'?<Machines rows={rows} c={c} change={change}/>:<>
      <div className="billTop"><p>{intro[section]}</p><input type="search" value={query} onChange={x=>setQuery(x.target.value)} placeholder="חיפוש סעיף" aria-label="חיפוש סעיף"/></div>
      <table className="bill">
        <thead><tr><th><span className="sr">כלול</span></th><th>סעיף</th><th>כמות</th><th>מחיר יחידה, ₪</th><th>סה״כ לפני מע״מ</th><th/></tr></thead>
        {groups.map(id=><Fragment key={id}><tbody>
          <tr className="chapter"><th colSpan={4} scope="rowgroup"><i>{id==='99'?'':id}</i>{chapters[id]??'סעיפים שהוספת'}</th><td>{money(shown.filter(r=>r.chapter===id).reduce((n,r)=>n+r.cost,0))}</td><td/></tr>
          {shown.filter(r=>r.chapter===id).map(r=><BillRow key={r.key} r={r} c={c} change={change} openSpec={openSpec}/>)}
        </tbody></Fragment>)}
        {!words&&<tfoot>
          {profit>0&&<tr><th colSpan={4}>תקורה ורווח קבלן</th><td>{money(profit)}</td><td/></tr>}
          <tr><th colSpan={4}>סה״כ לפני מע״מ</th><td>{money(sum+profit)}</td><td/></tr>
        </tfoot>}
      </table>
      {!shown.length&&<p className="lead">אין סעיף שמתאים לחיפוש.</p>}
      <AddRow section={section} change={change}/>
    </>}
  </div>;
}
