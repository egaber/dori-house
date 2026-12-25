import { bill,chapters,type Line,type Mix,type Section,type Time } from './bill';
import { split,times,total,type Split } from './geometry';
import { prices,type PriceKey } from './prices';
import { monthOf,monthsBetween,schedule,spanDates,spans,stageIds,type SpanId,type StageId,type Tasks,type WorkId } from './schedule';
import { grades as gradeList,specIds,type Grade,type SpecId } from './specs';
import { factorsOf,priceOf,type Costs,type Scope } from './store';
import { takeoff,type Design,type Takeoff } from './takeoff';

export const buckets={material:'חומרים',labour:'עבודה',plant:'ציוד וכלים',haul:'הובלות',service:'תכנון, פיקוח ואגרות'} as const;
export type Bucket=keyof typeof buckets;
export type Amounts=Record<Bucket,number>;
const none=():Amounts=>({material:0,labour:0,plant:0,haul:0,service:0});
export interface Piece {key:PriceKey;n:number;price:number;cost:number}
export interface Row extends Omit<Line,'parts'> {on:boolean;count:number;measured:number;unitPrice:number;normal:number;cost:number;pieces:Piece[];kinds:Amounts;effort:number;taxed:number;custom?:true}
export const inScope=(q:Split,scope:Scope)=>scope==='all'?total(q):q[scope];

export function priced(line:Line,c:Costs,dayCost:number):Row{
  const edit=c.lines[line.key]??{},on=edit.on??!line.optional,measured=inScope(line.qty,c.scope);
  const count=edit.qty?inScope(edit.qty,c.scope):measured,scale=measured?count/measured:0;
  const pieces=line.parts.map(({key,n})=>{const k=inScope(n,c.scope)*scale,price=priceOf(c,key);return {key,n:k,price,cost:k*price};}).filter(p=>p.n);
  const plainCost=pieces.reduce((sum,p)=>sum+p.cost,0),normal=count?plainCost/count:line.parts.reduce((sum,p)=>sum+total(p.n)*priceOf(c,p.key),0)/(total(line.qty)||1);
  const unitPrice=edit.price??normal,cost=on?count*unitPrice:0,ratio=plainCost?cost/plainCost:0,kinds=none();
  let effort=0,untaxed=0;
  for(const p of pieces){
    const {kind,labour}=prices[p.key],value=p.cost*ratio;
    kinds.labour+=value*labour;
    kinds[kind==='sub'||kind==='labour'?'material':kind==='fee'?'service':kind]+=value*(1-labour);
    if(kind==='fee')untaxed+=value;
    // Crew days follow the norms in the price book, not a negotiated rate.
    if(on)effort+=p.n*prices[p.key].value*labour/dayCost;
  }
  if(!plainCost)kinds.material+=cost;
  const {parts:_,...rest}=line;
  return {...rest,on,count,measured,unitPrice,normal,cost,pieces,kinds,effort,taxed:cost-untaxed};
}
const sum=(rows:readonly Row[],value:(r:Row)=>number)=>rows.reduce((n,r)=>n+value(r),0);

export interface Month {id:string;cost:number;kinds:Amounts;workdays:number;crewDays:number;peak:number;tasks:{id:StageId;days:number}[];trades:Record<string,number>;total:number}
function monthly(rows:readonly Row[],tasks:Tasks,week:5|6){
  const months=new Map<string,Month>(),daily=new Map<number,number>();
  const month=(day:number)=>{
    const id=monthOf(day);
    if(!months.has(id))months.set(id,{id,cost:0,kinds:none(),workdays:0,crewDays:0,peak:0,tasks:[],trades:{},total:0});
    return months.get(id)!;
  };
  // Keep empty months between the first and last stage.
  for(let day=tasks.design.start;day<=tasks.movein.end;day+=20)month(day);
  month(tasks.movein.end);
  for(const id of stageIds){
    const task=tasks[id],{crew}=task,full=task.stage.crew.reduce((n,[,k])=>n+k,0);
    for(const day of task.dates){
      const m=month(day),seen=m.tasks.find(x=>x.id===id);
      if(seen)seen.days++;else m.tasks.push({id,days:1});
      if(task.stage.office)continue;
      m.crewDays+=crew*task.share;daily.set(day,(daily.get(day)??0)+crew);
      for(const [trade,k] of task.stage.crew)m.trades[trade]=(m.trades[trade]??0)+k*crew/full*task.share;
    }
  }
  for(const [day,crew] of daily){const m=month(day);m.workdays++;m.peak=Math.max(m.peak,crew);}
  const dates=new Map<WorkId,number[]>();
  for(const r of rows)if(r.cost){
    let days=dates.get(r.stage);
    if(!days){days=r.stage in spans?spanDates(tasks,r.stage as SpanId,week):tasks[r.stage as StageId].dates;dates.set(r.stage,days);}
    for(const day of days){
      const m=month(day);m.cost+=r.cost/days.length;
      for(const k of Object.keys(m.kinds) as Bucket[])m.kinds[k]+=r.kinds[k]/days.length;
    }
  }
  const list=[...months.values()].sort((a,b)=>a.id<b.id?-1:1);
  let running=0;
  for(const m of list){running+=m.cost;m.total=running;}
  return list;
}

export interface Totals {shell:number;shellProfit:number;finish:number;finishProfit:number;soft:number;insurance:number;contingency:number;net:number;vat:number;gross:number;kinds:Amounts;area:number}
function totals(rows:readonly Row[],c:Costs,t:Takeoff):Totals{
  const f=factorsOf(c),of=(s:Section)=>rows.filter(r=>r.section===s);
  const shell=sum(of('shell'),r=>r.cost),finish=sum(of('finish'),r=>r.cost),soft=sum(of('soft'),r=>r.cost);
  const shellProfit=shell*f.shellProfit/100,finishProfit=finish*f.finishProfit/100,works=shell+shellProfit+finish+finishProfit;
  const insurance=works*f.insurance/100,contingency=(works+soft+insurance)*f.contingency/100,net=works+soft+insurance+contingency;
  const kinds=none();
  for(const r of rows)for(const k of Object.keys(kinds) as Bucket[])kinds[k]+=r.kinds[k];
  const vat=(net-sum(rows,r=>r.cost-r.taxed))*f.vat/100;
  return {shell,shellProfit,finish,finishProfit,soft,insurance,contingency,net,vat,gross:net+vat,kinds,area:inScope(t.gross,c.scope)};
}

const firstGuess:Time={shell:9,finish:12,all:21};
// Added rows are shared equally between the houses.
function custom(c:Costs):Row[]{
  return c.custom.map(r=>{
    const on=c.lines[r.id]?.on??true,qty=split(r.qty/2,r.qty/2),count=inScope(qty,c.scope),cost=on?count*r.price:0;
    return {key:r.id,no:'נוסף',section:r.section,chapter:'99',title:r.title,unit:r.unit,qty,stage:r.stage,how:'שורה שהוספת',
      on,count,measured:count,unitPrice:r.price,normal:r.price,cost,pieces:[],kinds:{...none(),material:cost},effort:0,taxed:cost,custom:true as const};
  });
}
export interface Estimate {rows:Row[];totals:Totals;tasks:Tasks;months:Month[];mixes:Mix[];time:Time;takeoff:Takeoff;effort:Partial<Record<WorkId,number>>;
  facts:{concrete:number;steel:number;trucks:number;soilTrips:number;dig:number;haul:number;pours:number}}
export const measure=(design:Design,c:Costs)=>takeoff(design,factorsOf(c));
export function estimate(design:Design,c:Costs,t=measure(design,c)):Estimate{
  const f=factorsOf(c),whole:Costs={...c,scope:'all'};
  // The calendar always covers both houses. Time-based rows are filled in from it on the second pass.
  const effort:Partial<Record<WorkId,number>>={};
  for(const line of bill(t,f,c.grades,design,firstGuess).lines)effort[line.stage]=(effort[line.stage]??0)+priced(line,whole,f.dayCost).effort;
  const tasks=schedule(effort,c.start,c.week,c.tasks,f.slack);
  const time:Time={shell:monthsBetween(tasks.setup.start,tasks.shellDone.end),finish:monthsBetween(tasks.shellDone.end,tasks.clean.end),all:monthsBetween(tasks.setup.start,tasks.movein.end)};
  const b=bill(t,f,c.grades,design,time),rows=[...b.lines.map(line=>priced(line,c,f.dayCost)),...custom(c)];
  return {rows,totals:totals(rows,c,t),tasks,months:monthly(rows,tasks,c.week),mixes:b.mixes,time,takeoff:t,effort,
    facts:{concrete:b.mixes.reduce((n,m)=>n+m.volume,0),steel:b.mixes.reduce((n,m)=>n+m.steel,0),trucks:b.trucks,soilTrips:b.soilTrips,dig:total(t.dig),haul:b.haul,pours:b.pours}};
}
// Cost of each specification group at every level, with everything else unchanged.
export function compareGrades(design:Design,c:Costs,t:Takeoff,time:Time){
  const f=factorsOf(c),cost=Object.fromEntries(specIds.map(id=>[id,{low:0,regular:0,high:0}])) as Record<SpecId,Record<Grade,number>>;
  for(const grade of gradeList)for(const id of specIds){
    const lines=bill(t,f,{...c.grades,[id]:grade},design,time).lines;
    // Compare measured quantities; a hand-typed price would hide the difference.
    cost[id][grade]=lines.filter(l=>l.spec===id).reduce((n,l)=>n+l.parts.reduce((v,p)=>v+inScope(p.n,c.scope)*priceOf(c,p.key),0),0);
  }
  return cost;
}

const cell=(v:string|number)=>{
  const s=typeof v==='number'?String(Math.round(v*100)/100):v;
  // Spreadsheets run text that starts with these characters as a formula.
  return `"${(typeof v==='string'&&/^[=+\-@\t\r]/.test(s)?`'${s}`:s).replaceAll('"','""')}"`;
};
export function csv(e:Estimate,forTender:boolean){
  const head=['סעיף','פרק','תיאור','יחידה','כמות','מחיר יחידה','סה״כ','איך חושב'];
  const rows=e.rows.filter(r=>r.on&&(!forTender||r.section!=='soft')).map(r=>[r.no,chapters[r.chapter]??'שורות שהוספת',r.title,r.unit,r.count,...(forTender?['','']:[r.unitPrice,r.cost]),r.how]);
  const {totals:t}=e,foot=forTender?[]:([['תקורה ורווח קבלן שלד',t.shellProfit],['תקורה ורווח בגמרים',t.finishProfit],['ביטוח',t.insurance],['בלתי צפוי מראש',t.contingency],['סה״כ לפני מע״מ',t.net],['מע״מ',t.vat],['סה״כ כולל מע״מ',t.gross]] as const)
    .map(([name,v])=>['','',name,'','','',v,'']);
  return '\ufeff'+[head,...rows,...foot].map(r=>r.map(cell).join(',')).join('\r\n');
}
export const splitScope=(value:number,q:Split,scope:Scope,old=q):Split=>scope==='all'?(total(q)?times(q,value/total(q)):split(value/2,value/2)):{...old,[scope]:value};
