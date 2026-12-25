import { useMemo,useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { assumptions,factorKeys } from './assumptions';
import { PriceField } from './BillView';
import { Choice,Num,money,omit,type Change } from './controls';
import { compareGrades,type Estimate } from './estimate';
import { kindNames,priceBook,sources,type Price,type PriceKey,type SourceId } from './prices';
import { gradeNames,grades,specIds,specs,type Grade } from './specs';
import { factorRange,factorsOf,sameGrade,type Costs } from './store';
import type { Design } from './takeoff';

const signed=(v:number)=>`${v<0?'−':'+'}${money(Math.abs(v))}`;
export function SpecView({design,e,c,change,totals}:{design:Design;e:Estimate;c:Costs;change:Change;totals:Record<Grade,number>}){
  const cost=useMemo(()=>compareGrades(design,c,e.takeoff,e.time),[design,c,e]);
  const same=grades.find(g=>specIds.every(id=>c.grades[id]===g));
  return <div className="page">
    <p className="lead">בחירה למעלה משנה את כל הבית. אפשר גם לבחור רמה שונה בכל נושא. המחירים לפני מע״מ, לפי הכמויות בבית הזה.</p>
    <div className="wholeHouse">{grades.map(g=><button key={g} aria-pressed={same===g} onClick={()=>change(old=>({...old,grades:sameGrade(g)}))}>
      <b>מפרט {gradeNames[g]}</b><span>{money(totals[g])} כולל מע״מ</span></button>)}</div>
    {(['shell','finish'] as const).map(part=><section key={part}><h2>{part==='shell'?'שלד':'גמרים, חצר ואכלוס'}</h2>
      {specIds.filter(id=>specs[id].part===part).map(id=>{const now=c.grades[id];
        return <fieldset key={id} className="spec"><legend>{specs[id].label}</legend>
          {grades.map(g=>{const choice=specs[id][g];return <label key={g} data-on={now===g||undefined}>
            <input type="radio" name={`spec-${id}`} checked={now===g} onChange={()=>change(old=>({...old,grades:{...old.grades,[id]:g}}))}/>
            <span className="grade">{gradeNames[g]}</span><b>{choice.name}</b><span>{choice.what}</span>
            <span className="cost">{money(cost[id][g])}{g!==now&&<small><bdi>{signed(cost[id][g]-cost[id][now])}</bdi></small>}</span>
          </label>;})}
        </fieldset>;})}
    </section>)}
  </div>;
}

function Source({id}:{id:SourceId}){
  const [name,url]=sources[id];
  return url?<a href={url} target="_blank" rel="noopener noreferrer">{name}</a>:<>{name}</>;
}
const factorGroups=[...new Set(factorKeys.map(k=>assumptions[k].group))];
export function PricesView({c,change}:{c:Costs;change:Change}){
  const [view,setView]=useState<'prices'|'factors'|'sources'>('prices'),[query,setQuery]=useState(''),words=query.trim(),f=factorsOf(c);
  const edited=Object.keys(c.prices).length+Object.keys(c.factors).length;
  return <div className="page">
    <Choice label="תצוגת המחירון" value={view} select={setView} options={[['prices','מחירים'],['factors','הנחות לחישוב'],['sources','מקורות']]}/>
    {view!=='sources'&&<div className="billTop"><p>{view==='prices'?'מחירי שוק מדצמבר 2026, לפני מע״מ. כשיש לך הצעה אמיתית, החלף את המחיר וכל הסעיפים יתעדכנו.':'ערכים שלא מופיעים בתוכניות. המידות והברזל ישתנו כשיהיו תוכניות קונסטרוקציה ודוח קרקע.'}{edited>0&&` שינית ${edited} ערכים.`}</p>
      <input type="search" value={query} onChange={x=>setQuery(x.target.value)} placeholder="חיפוש" aria-label="חיפוש במחירון"/></div>}
    {view==='prices'?Object.entries(priceBook).map(([group,items])=>{
      const list=(Object.entries(items) as [PriceKey,Price][]).filter(([,p])=>!words||`${group} ${p.label}`.includes(words));
      return list.length?<section key={group}><h2>{group}</h2><table className="plain book">
        <thead><tr><th>פריט</th><th>סוג</th><th>מחיר, ₪</th><th>יחידה</th><th>טווח בשוק</th><th>מקור</th></tr></thead>
        <tbody>{list.map(([key,p])=><tr key={key}><th scope="row">{p.label}{p.note&&<small>{p.note}</small>}</th><td data-label="סוג">{kindNames[p.kind]}</td><td data-label="מחיר"><PriceField id={key} c={c} change={change}/></td>
          <td data-label="יחידה">{p.unit}</td><td data-label="טווח"><bdi dir="ltr">{p.low.toLocaleString('he-IL')}–{p.high.toLocaleString('he-IL')}</bdi></td><td data-label="מקור"><Source id={p.src}/></td></tr>)}</tbody>
      </table></section>:null;}):
    view==='factors'?factorGroups.map(group=>{
      const list=factorKeys.filter(k=>assumptions[k].group===group&&(!words||`${group} ${assumptions[k].label}`.includes(words)));
      return list.length?<section key={group}><h2>{group}</h2><table className="plain book">
        <thead><tr><th>הנחה</th><th>ערך</th><th>יחידה</th><th>טווח מקובל</th></tr></thead>
        <tbody>{list.map(k=>{const a=assumptions[k];return <tr key={k}><th scope="row">{a.label}{a.note&&<small>{a.note}</small>}</th>
          <td data-label="ערך"><Num label={a.label} value={f[k]} {...factorRange(k)} changed={c.factors[k]!==undefined} set={v=>change(old=>({...old,factors:{...old.factors,[k]:v}}))} reset={()=>change(old=>({...old,factors:omit(old.factors,k)}))}/></td>
          <td data-label="יחידה">{a.unit}</td><td data-label="טווח"><bdi dir="ltr">{a.low}–{a.high}</bdi></td></tr>;})}</tbody>
      </table></section>:null;}):
      <><p className="lead">הקישורים דורשים אינטרנט. חלק מהמחירים מפורסמים אצל ספקים, ולכן כדאי להשוות לפחות שלוש הצעות.</p>
        <ul className="sources">{(Object.keys(sources) as SourceId[]).filter(id=>sources[id][1]).map(id=><li key={id}><a href={sources[id][1]} target="_blank" rel="noopener noreferrer">{sources[id][0]}<ExternalLink/></a></li>)}</ul></>}
  </div>;
}
