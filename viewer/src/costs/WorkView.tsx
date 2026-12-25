import { useState,type CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';
import { stageName } from './BillView';
import { Choice,Num,count,money,omit,short,type Change } from './controls';
import type { Estimate,Month } from './estimate';
import { crewOf,dayOf,phases,stageIds,type Phase,type StageId,type Task,type TaskEdit } from './schedule';
import { factorsOf,type Costs } from './store';

const dates=new Intl.DateTimeFormat('he-IL',{day:'numeric',month:'numeric',year:'2-digit',timeZone:'UTC'});
const months=new Intl.DateTimeFormat('he-IL',{month:'long',year:'numeric',timeZone:'UTC'}),monthShort=new Intl.DateTimeFormat('he-IL',{month:'short',timeZone:'UTC'});
export const dateOf=(day:number)=>dates.format(new Date(day*864e5));
export const monthName=(id:string)=>months.format(new Date(id+'-01T00:00:00Z'));
const phaseStyle=(p:Phase)=>({'--phase':`var(--p-${p})`}) as CSSProperties;

export function Timing({c,change}:{c:Costs;change:Change}){
  const slack=factorsOf(c).slack;
  return <div className="timing">
    <label>תחילת התכנון<input type="date" value={c.start} min="2020-01-01" max="2099-12-31" onChange={e=>{const start=e.target.value;if(/^20\d\d-\d\d-\d\d$/.test(start))change(old=>({...old,start}));}}/></label>
    <Choice label="ימי עבודה בשבוע" value={String(c.week) as '5'|'6'} select={v=>change(old=>({...old,week:v==='6'?6:5}))} options={[['5','5 ימים בשבוע'],['6','6 ימים']]}/>
    <label>מרווח לתיאום, %<Num label="מרווח לתיאום בין קבלנים באחוזים" value={slack} max={300} places={0} changed={c.factors.slack!==undefined}
      set={v=>change(old=>({...old,factors:{...old.factors,slack:v}}))} reset={()=>change(old=>({...old,factors:omit(old.factors,'slack')}))}/></label>
  </div>;
}

export function StageCard({task,e,c,change}:{task:Task;e:Estimate;c:Costs;change:Change}){
  const {id,stage}=task,edit=c.tasks[id]??{},rows=e.rows.filter(r=>r.stage===id),cost=rows.reduce((n,r)=>n+r.cost,0),labour=rows.reduce((n,r)=>n+r.kinds.labour,0);
  const set=(part:TaskEdit)=>change(old=>{
    const next={...edit,...part},kept=Object.fromEntries(Object.entries(next).filter(([,v])=>v!==undefined));
    return {...old,tasks:Object.keys(kept).length?{...old.tasks,[id]:kept}:omit(old.tasks,id)};
  });
  return <article className="stage" style={phaseStyle(stage.phase)}>
    <h3>{stage.name}{task.critical&&<small>קובע את מועד הכניסה</small>}</h3>
    <p className="when"><bdi>{dateOf(task.start)}</bdi> עד <bdi>{dateOf(task.end)}</bdi>{task.driver&&<> · אחרי {stageName(task.driver)}</>}</p>
    <p>{stage.what}</p>
    <div className="stageEdit">
      <label>ימי עבודה<Num label={`ימי עבודה: ${stage.name}`} value={task.days} min={1} max={600} places={0} changed={edit.days!==undefined} set={v=>set({days:Math.round(v)})} reset={()=>set({days:undefined})}/></label>
      {!stage.office&&<label>פועלים<Num label={`פועלים: ${stage.name}`} value={task.crew} min={1} max={60} places={0} changed={edit.crew!==undefined} set={v=>set({crew:Math.round(v)})} reset={()=>set({crew:undefined})}/></label>}
    </div>
    <dl>
      <div><dt>צוות</dt><dd>{stage.crew.map(([trade,n])=>`${n} ${trade}`).join(', ')}{task.crew!==crewOf(stage)&&`. שינית ל־${task.crew}`}</dd></div>
      {stage.tools&&<div><dt>ציוד</dt><dd>{stage.tools}</dd></div>}
      {stage.check&&<div><dt>נקודת בדיקה</dt><dd>{stage.check}</dd></div>}
      {cost>0&&<div><dt>עלות</dt><dd>{money(cost)}{labour>0&&`, מתוכם ${money(labour)} עבודה`}</dd></div>}
    </dl>
  </article>;
}

const some=(v:number)=>v>=.5?money(v):'–';
function MonthRow({m,e}:{m:Month;e:Estimate}){
  const [open,setOpen]=useState(false),name=monthName(m.id),names=m.tasks.map(t=>stageName(t.id));
  return <>
    <tr>
      <th scope="row"><button className="rowName" aria-expanded={open} onClick={()=>setOpen(!open)}><b>{name}</b><ChevronDown/></button></th>
      <td className="what">{names.slice(0,3).join(', ')}{names.length>3&&` ועוד ${names.length-3}`}</td>
      <td data-label="פועלים ביום">{m.workdays?`${count(Math.round(m.crewDays/m.workdays*10)/10)}, שיא ${m.peak}`:'–'}</td>
      <td data-label="ימי פועל">{m.crewDays>=.5?count(Math.round(m.crewDays)):'–'}</td>
      <td data-label="עבודה">{some(m.kinds.labour)}</td>
      <td data-label="חומרים">{some(m.kinds.material)}</td>
      <td data-label="ציוד והובלה">{some(m.kinds.plant+m.kinds.haul)}</td>
      <td data-label="תכנון ואגרות">{some(m.kinds.service)}</td>
      <td data-label="סה״כ"><b>{money(m.cost)}</b></td>
      <td data-label="מצטבר">{short(m.total)}</td>
    </tr>
    {open&&<tr className="opened"><td colSpan={10}><ul className="monthTasks">{m.tasks.map(({id,days})=>{const {stage,crew}=e.tasks[id];
      return <li key={id} style={phaseStyle(stage.phase)}><b>{stage.name}</b> · {days} ימים{!stage.office&&` · ${crew} פועלים`}<span>{stage.what}</span></li>;})}</ul>
      {Object.keys(m.trades).length>0&&<p className="tip">ימי פועל לפי מקצוע: {Object.entries(m.trades).filter(([,n])=>n>=.5).sort((a,b)=>b[1]-a[1]).map(([trade,n])=>`${trade} ${Math.round(n)}`).join(', ')}</p>}
    </td></tr>}
  </>;
}
export function WorkView({e,c,change}:{e:Estimate;c:Costs;change:Change}){
  const [view,setView]=useState<'months'|'stages'>('months');
  return <div className="page">
    <Timing c={c} change={change}/>
    <Choice label="תצוגת תוכנית העבודה" value={view} select={setView} options={[['months','לפי חודשים'],['stages','לפי שלבים']]}/>
    {view==='months'?<>
      <p className="lead">סכומים לפני מע״מ, ללא רווח קבלן, ביטוח ובלתי צפוי מראש. לחיצה על חודש מציגה מה קורה בו.</p>
      <div className="wide"><table className="plain monthly">
        <thead><tr><th>חודש</th><th>מה קורה</th><th>פועלים ביום</th><th>ימי פועל</th><th>עבודה</th><th>חומרים</th><th>ציוד והובלה</th><th>תכנון ואגרות</th><th>סה״כ</th><th>מצטבר</th></tr></thead>
        <tbody>{e.months.map(m=><MonthRow key={m.id} m={m} e={e}/>)}</tbody>
      </table></div>
    </>:<>
      <p className="lead">מספר ימי העבודה נגזר ממחיר העבודה חלקי מספר הפועלים. יותר פועלים מקצרים את השלב. לוח הזמנים הוא תמיד לשני הבתים.</p>
      {(Object.keys(phases) as Phase[]).map(p=><section key={p} className="phase"><h2 style={phaseStyle(p)}>{phases[p]}</h2>
        <div className="stages">{stageIds.filter(id=>e.tasks[id].stage.phase===p).map(id=><StageCard key={id} task={e.tasks[id]} e={e} c={c} change={change}/>)}</div></section>)}
    </>}
  </div>;
}

const milestones:Partial<Record<StageId,string>>={permit:'היתר',shellDone:'שלד גמור',form4:'טופס 4',movein:'כניסה'};
export function GanttView({e,c,change}:{e:Estimate;c:Costs;change:Change}){
  const [chosen,choose]=useState<StageId>('raft'),{tasks}=e;
  const first=dayOf(e.months[0].id+'-01'),lastMonth=new Date(e.months[e.months.length-1].id+'-01T00:00:00Z');
  lastMonth.setUTCMonth(lastMonth.getUTCMonth()+1);
  const length=Math.round(lastMonth.getTime()/864e5)-first,at=(day:number)=>`${(day-first)/length*100}%`,today=Math.floor(Date.now()/864e5);
  const bars=e.months.map(m=>{const start=dayOf(m.id+'-01'),d=new Date(start*864e5);d.setUTCMonth(d.getUTCMonth()+1);return {m,start,days:Math.round(d.getTime()/864e5)-start};});
  const topCost=Math.max(...e.months.map(m=>m.cost),1),topCrew=Math.max(...e.months.map(m=>m.peak),1);
  const place=(start:number,days:number)=>({insetInlineStart:at(start),inlineSize:`${days/length*100}%`});
  return <div className="page">
    <Timing c={c} change={change}/>
    <p className="lead">מתחילת התכנון ב־<bdi>{dateOf(tasks.design.start)}</bdi> ועד הכניסה ב־<bdi>{dateOf(tasks.movein.end)}</bdi>. בנייה בפועל: {count(e.time.all)} חודשים. מסגרת כהה מסמנת שלב שכל עיכוב בו דוחה את הכניסה.</p>
    <div className="gantt" tabIndex={0} role="group" aria-label="גאנט, אפשר לגלול לצדדים"><div className="ganttInner" style={{'--months':e.months.length} as CSSProperties}>
      <div className="gRow gHead"><span className="gName">שלב</span><div className="gTrack">{bars.map(({m,start,days},j)=><span key={m.id} className="gMonth" style={place(start,days)}>
        {(j===0||m.id.endsWith('-01'))&&<b>{m.id.slice(0,4)}</b>}{monthShort.format(new Date(start*864e5))}</span>)}</div></div>
      {(Object.keys(phases) as Phase[]).map(p=><div key={p} className="gPhase" style={phaseStyle(p)}>
        <div className="gRow gTitle"><span className="gName">{phases[p]}</span><div className="gTrack"/></div>
        {stageIds.filter(id=>tasks[id].stage.phase===p).map(id=>{const t=tasks[id],mark=milestones[id];
          return <div key={id} className="gRow" data-chosen={chosen===id||undefined}>
            <button className="gName" onClick={()=>choose(id)}>{t.stage.name}</button>
            <div className="gTrack">
              <button className="gBar" tabIndex={-1} data-critical={t.critical||undefined} style={place(t.start,t.end-t.start+1)} onClick={()=>choose(id)}
                title={`${t.stage.name}: ${dateOf(t.start)} עד ${dateOf(t.end)}, ${t.days} ימי עבודה`} aria-label={`${t.stage.name}, ${dateOf(t.start)} עד ${dateOf(t.end)}`}/>
              {mark&&<span className="gMark" data-end={id==='movein'||undefined} style={{insetInlineStart:at(t.end+1)}}><i/>{mark}</span>}
            </div>
          </div>;})}
      </div>)}
      <div className="gRow gChart"><span className="gName">פועלים בשיא החודש</span><div className="gTrack">{bars.map(({m,start,days})=><span key={m.id} className="gColumn" style={place(start,days)} title={`${monthName(m.id)}: עד ${m.peak} פועלים ביום`}><i style={{blockSize:`${m.peak/topCrew*100}%`}}/>{m.peak||''}</span>)}</div></div>
      <div className="gRow gChart"><span className="gName">עלות בחודש, אלפי ₪</span><div className="gTrack">{bars.map(({m,start,days})=><span key={m.id} className="gColumn" style={place(start,days)} title={`${monthName(m.id)}: ${money(m.cost)}`}><i style={{blockSize:`${m.cost/topCost*100}%`}}/>{Math.round(m.cost/1000)}</span>)}</div></div>
      {today>=first&&today<first+length&&<div className="gToday"><div style={{insetInlineStart:at(today)}} title="היום"/></div>}
    </div></div>
    <StageCard key={chosen} task={tasks[chosen]} e={e} c={c} change={change}/>
  </div>;
}
