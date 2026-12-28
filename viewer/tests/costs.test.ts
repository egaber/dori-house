import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultFactors } from '../src/costs/assumptions';
import { bill } from '../src/costs/bill';
import { compareGrades,csv,estimate,measure } from '../src/costs/estimate';
import { area,plus,split,total } from '../src/costs/geometry';
import { priceKeys,prices,sources } from '../src/costs/prices';
import { dayOf,isoOf,schedule,stageIds,stages,working,type StageId } from '../src/costs/schedule';
import { grades,specIds } from '../src/costs/specs';
import { defaultCosts,readCosts,sameGrade,type Costs } from '../src/costs/store';
import { takeoff,wallKind,type Design } from '../src/costs/takeoff';
import { byId } from '../src/levels';
import { initialDesign } from '../src/options';
import { rect } from '../src/plan';
import { applyModelEdits,noEdits,wallKeyOf } from '../src/structure';

const design:Design={...initialDesign},base=estimate(design,defaultCosts);
const close=(a:number,b:number,within:number,what:string)=>assert.ok(Math.abs(a-b)<=within,`${what}: ${a} should be about ${b}`);
const row=(e:typeof base,key:string)=>e.rows.find(r=>r.key===key)!;

test('rectangles are joined, cut and divided between the two houses',()=>{
  close(total(area([rect(0,0,4,4),rect(2,2,6,6)],[rect(0,0,1,1)])),27,1e-9,'union less a hole');
  const both=area([rect(0,0,6.44,16.16)]);
  close(both.S,6.44*9.32,.01,'front house');close(both.N,6.44*(16.16-9.32),.01,'garden house');
});

test('the take-off follows the Main drawing',()=>{
  const t=takeoff(design,defaultFactors);
  close(total(t.levels.B.gross),175.04,.1,'basement outline');
  close(total(t.levels.F.gross),185.84,.1,'first-floor outline');
  assert.deepEqual(t.fittings.toilet,split(5,4));
  assert.deepEqual(t.stairs.flights.map(s=>s.risers),[17,17,20,20,19,19]);
  assert.equal(t.openings.length,28);
  assert.equal(t.openings.find(o=>o.id==='G10')?.kind,'safe');
  assert.deepEqual([.10,.20,.22,.25,.30].map(v=>wallKind('G',v)),['partition','concrete','block','concrete','concrete']);
  // Every square metre above the ground belongs to one house, and rooms are smaller than their outline.
  for(const id of ['G','F','A'] as const)assert.ok(total(t.levels[id].net)<total(t.levels[id].gross)&&t.levels[id].net.N>0&&t.levels[id].net.S>0);
  assert.ok(total(t.raft)>total(t.levels.B.gross),'the raft also carries the light wells');
});

test('quantities follow the plan editor',()=>{
  const w=byId.F.walls.find(v=>v.axis==='y'&&v.line===9.32&&v.t===.10)!,key=wallKeyOf('F',w);
  const before=total(measure(design,defaultCosts).partition.F);
  applyModelEdits({walls:{[key]:{deleted:true}}});
  try{close(before-total(measure(design,defaultCosts).partition.F),(5.87-2.86)*3,.05,'removed partition');}
  finally{applyModelEdits(noEdits);}
  close(total(measure(design,defaultCosts).partition.F),before,1e-9,'restored partition');
});

test('the estimate stays within published ranges',()=>{
  const {totals:t,facts}=base,shell=(t.shell+t.shellProfit)/t.area;
  assert.ok(shell>2300&&shell<3600,`shell ${shell} per m2`);
  assert.ok(t.net/t.area>6400&&t.net/t.area<13500,`whole house ${t.net/t.area} per m2`);
  assert.ok(facts.steel*1000/facts.concrete>85&&facts.steel*1000/facts.concrete<125);
  assert.ok(base.time.all>=14&&base.time.all<=24,`${base.time.all} months`);
});

test('rows, categories, months and houses add up',()=>{
  const sum=(v:readonly number[])=>v.reduce((a,b)=>a+b,0),rows=sum(base.rows.map(r=>r.cost)),{totals:t}=base;
  close(t.shell+t.finish+t.soft,rows,1,'sections');
  close(sum(Object.values(t.kinds)),rows,1,'categories');
  close(sum(base.months.map(m=>m.cost)),rows,1,'months');
  const [north,south]=(['N','S'] as const).map(scope=>estimate(design,{...defaultCosts,scope}));
  close(north.totals.gross+south.totals.gross,t.gross,5,'both houses');
  assert.equal(new Set(base.rows.map(r=>r.key)).size,base.rows.length);
  assert.equal(new Set(base.rows.map(r=>r.no)).size,base.rows.length);
  // Municipal fees carry no VAT.
  assert.equal(row(base,'permit').taxed,0);
  assert.ok(t.vat<t.net*.18);
});

test('every specification level costs at least as much as the one below it',()=>{
  const compared=compareGrades(design,defaultCosts,base.takeoff,base.time);
  for(const id of specIds)assert.ok(compared[id].low<=compared[id].regular&&compared[id].regular<=compared[id].high,id);
  const used=new Set(grades.flatMap(g=>bill(base.takeoff,defaultFactors,sameGrade(g),design,base.time).lines.flatMap(l=>l.parts.map(p=>p.key))));
  assert.deepEqual(priceKeys.filter(k=>!used.has(k)),[]);
  for(const k of priceKeys){
    const {low,value,high,src}=prices[k];
    assert.ok(low<=value&&value<=high,k);assert.ok(sources[src],k);
  }
});

test('edited prices, quantities and rows change only what they should',()=>{
  const e=(c:Partial<Costs>)=>estimate(design,{...defaultCosts,...c}),dig=row(base,'dig');
  const dearer=e({prices:{rebar:4300}});
  close(dearer.totals.shell-base.totals.shell,base.facts.steel*1.04*1000,30,'1,000 more per ton');
  close(dearer.totals.finish,base.totals.finish,1e-6,'finishes');
  assert.equal(isoOf(dearer.tasks.movein.end),isoOf(base.tasks.movein.end));
  close(row(e({lines:{dig:{qty:split(50,50)}}}),'dig').cost,100*dig.unitPrice,.01,'typed quantity');
  close(row(e({lines:{dig:{price:50}}}),'dig').cost,dig.count*50,.01,'typed price');
  assert.equal(row(e({lines:{dig:{on:false}}}),'dig').cost,0);
  assert.equal(row(base,'safeSecond').cost,0);
  assert.ok(row(e({lines:{safeSecond:{on:true}}}),'safeSecond').cost>0);
  const added={id:'c1',section:'finish' as const,title:'גנרטור',unit:'יח׳',qty:2,price:500,stage:'tests' as const};
  close(e({custom:[added]}).totals.finish-base.totals.finish,1000,.01,'added row');
  close(e({custom:[added],scope:'N'}).rows.find(r=>r.key==='c1')!.cost,500,.01,'half an added row');
});

test('the calendar respects order, rest days and crew size',()=>{
  for(const id of stageIds){
    const t=base.tasks[id];
    assert.equal(t.dates.length,t.days,id);
    for(const day of t.dates)assert.ok(working(day,5),`${id} works on ${isoOf(day)}`);
    for(const rule of stages[id].after){
      const [,before,sign,lag]=/^(\w+?)(?:([+~])(\d+))?$/.exec(rule)!;
      assert.ok(Object.hasOwn(stages,before),rule);
      if(sign!=='~')assert.ok(t.start>base.tasks[before as StageId].end+Number(lag??0),`${id} after ${rule}`);
    }
  }
  // Friday, Saturday, Passover eve and Yom Kippur 2027.
  for(const day of ['2027-01-01','2027-01-02','2027-04-21','2027-10-11'])assert.equal(working(dayOf(day),5),false,day);
  assert.equal(working(dayOf('2027-01-03'),5),true);
  const crew=schedule(base.effort,defaultCosts.start,5,{plaster:{crew:16}},defaultFactors.slack);
  assert.ok(crew.plaster.days<base.tasks.plaster.days);
  assert.equal(base.tasks.movein.critical,true);
  assert.ok(base.tasks.backfill.start>base.tasks.bslab.end,'the basement slab braces the walls before backfilling');
});

test('stored and imported estimates are checked',()=>{
  const saved:Costs={...defaultCosts,scope:'S',week:6,prices:{rebar:4000},factors:{raft:.5},lines:{dig:{price:44,on:true}},tasks:{raft:{crew:10}},
    custom:[{id:'c1',section:'shell',title:'בדיקה',unit:'יח׳',qty:1,price:2,stage:'raft'}]};
  assert.deepEqual(readCosts(JSON.parse(JSON.stringify(saved))),saved);
  for(const bad of [null,3,'x',[]])assert.equal(readCosts(bad),null);
  const hostile=readCosts(JSON.parse('{"__proto__":{"x":1},"scope":"Q","start":"2027-99-99","prices":{"rebar":-5,"none":3,"c30":"7"},"factors":{"raft":99},"lines":{"__proto__":{"price":1},"dig":{"qty":{"N":1}}},"tasks":{"raft":{"crew":1.5}},"custom":[{"id":"evil","qty":1,"price":1}]}'));
  assert.deepEqual(hostile,defaultCosts);
});

test('exports open safely in a spreadsheet',()=>{
  const e=estimate(design,{...defaultCosts,custom:[{id:'c1',section:'shell',title:'=HYPERLINK("x")',unit:'יח׳',qty:1,price:7,stage:'raft'}]});
  const full=csv(e,false),tender=csv(e,true);
  assert.ok(full.startsWith('\ufeff')&&full.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(full.includes('סה״כ כולל מע״מ')&&!tender.includes('סה״כ כולל מע״מ')&&!tender.includes('אדריכל'));
  assert.equal(plus(split(1,2),split(3,4)).S,6);
});

test('the rear garden and a chosen facade stone are priced from the design',()=>{
  const none=estimate({...design,yard:'lawn'},defaultCosts),yard=base.takeoff.yard,qty=(e:typeof base,key:string)=>row(e,key).qty;
  assert.deepEqual([yard.pools.N?.w.toFixed(2),yard.pools.N?.d.toFixed(2)],['6.60','3.10'],'water of the drawn pool');
  assert.equal(none.takeoff.yard.pools.N,undefined);
  assert.ok(qty(base,'poolSkin').N>qty(base,'poolSkin').S&&qty(none,'poolSkin').N===0,'each house pays for its own pool');
  assert.deepEqual([qty(base,'poolKit').N,qty(none,'poolKit').N],[1,0]);
  assert.ok(qty(none,'garden').N>qty(base,'garden').N&&qty(base,'garden').N>40&&qty(base,'gardenDeck').N>3);
  assert.ok(none.totals.gross<base.totals.gross-100000,'a garden without a pool costs less');
  const gold={stone:'jerusalem-gold',finish:'rock',laying:'courses'} as const,clad=estimate({...design,stones:{F:gold}},defaultCosts);
  close(total(qty(clad,'stone')),total(base.takeoff.facade.G),1e-6,'the whole ground floor');
  assert.match(row(clad,'stone').title,/Jerusalem Gold/);
  // Both walls of the front pool's house keep the share in the specification without a choice.
  assert.ok(total(qty(base,'stone'))<total(qty(clad,'stone')));
});
