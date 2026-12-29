import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeFurniture,encodeFurniture,type Variations } from '../src/edits';
import { capturePlan,createPlanStore,exportJSON,importJSON,restorePlanUrl } from '../src/planStore';
import { catalogue,categories,choose,readStyles,sections,selected,writeStyles } from '../src/designLibrary';
import { applyLook,studios } from '../src/styleLooks';

class FakeStorage implements Storage {
  data=new Map<string,string>();
  full=false;
  get length(){return this.data.size;}
  key(i:number){return [...this.data.keys()][i]??null;}
  getItem(k:string){return this.data.get(k)??null;}
  setItem(k:string,v:string){
    if(this.full)throw new DOMException('Full','QuotaExceededError');
    this.data.set(k,v);
  }
  removeItem(k:string){this.data.delete(k);}
  clear(){this.data.clear();}
}
const tab=(localStorage=new FakeStorage(),sessionStorage=new FakeStorage())=>createPlanStore({localStorage,sessionStorage});
const design=(query='plan=placement')=>new URLSearchParams(query);
const book:Variations={active:'original',A:{'G-sofa':[15,-3,90,120]},B:{'F-bed':[2,8,0,100,1]},
  openings:{A:{'G:G03':{offset:7,width:300,height:150,sill:70,glass:'reeded'}},
    B:{'G:Kitchen glass':{glass:'frosted'},'B:B09':{deleted:true}}}};
const east={plan:'east',light:'night',glazing:'gap10',worktop:'marble',islandEnd:'fluted',islandFront:'glass',
  personHeight:'178',thirdPerson:'on',glazingDrop:'25',ceiling:'ground',gypsumDrop:'20',gypsumGap:'24',perimeterLed:'off',curtains:'on',
  stools:'0,34,2,5,1,0',southSetback:'0',southDining:'island',entryDepth:'35',entryStorage:'bench-plus',
  entryBench:'after',entryEnd:'oak',doorLeaf:'half',doorWidth:'105',doorHeight:'260',doorHalf:'35',
  doorStyle:'glazed',doorColor:'petrol',eastCabinets:'on',eastOffset:'10',worktopWindow:'400',westWall:'off',
  northSofa:'garden',chairLayout:'split',coffeeGap:'60',northTable:'2.43,14.00',northSeats:'6',northChairs:'diagonal',
  pergolaType:'fabric',pergolaAlign:'east',pergolaFrame:'oak',pergolaRoof:'aluminum',
  pergolaRoofColor:'123abc',pergolaFrameColor:'natural',pergolaWidth:'1100',pergolaDepth:'250',pergolaHeight:'290',
  pergolaGap:'15',pergolaAngle:'0',pergolaExtension:'0',office:'bridge',railColor:'001234',stairs:'steel',
  railing:'iron',chairs:'sling',site:'study',tvWall:'concrete',southTv:'original',stairWall:'concrete',
  roofFloor:'original',furniture:encodeFurniture(book,'east')};

test('portable JSON retains presets and both inactive edit sets, never the view or a local ref',async()=>{
  const input=new URLSearchParams({...east,view:'sofa',wing:'south',camera:'x',screen:'down',projector:'on',
    clawpilotTheme:'dark',quality:'insane',debug:'true',url:'https://elsewhere.invalid/'});
  const files=createPlanStore({localStorage:null,sessionStorage:null});
  const json=files.exportJSON('  בית א׳  ',input);
  const item=await files.importJSON(new Blob([json]));
  assert.equal(item.name,'בית א׳');assert.equal(item.ref,undefined);
  assert.deepEqual(Object.fromEntries(item.params),east);
  assert.deepEqual(decodeFurniture(item.params.get('furniture')!,'east'),book);
  assert.equal(input.get('view'),'sofa');
  assert.throws(()=>files.save(item.name,item.params),{code:'storage'});
});

test('base-specific defaults, color formats and v1 moves round-trip exactly',async()=>{
  for(const q of ['plan=sketch&southDining=west','plan=central&centralTv=on&mesh=white',
    'plan=main&ceiling=ground','plan=main&glazingDrop=95&gypsumDrop=50','plan=placement&glazingDrop=1&ceiling=ground&gypsumDrop=5',
    'plan=central&personHeight=100&thirdPerson=on&gypsumGap=0&curtains=on','plan=main&personHeight=210&gypsumGap=50&perimeterLed=off',
    'plan=central&light=solar&sunDate=2026-06-21&sunTime=12%3A42',
    'plan=east&light=solar&sunDate=2028-02-29&sunTime=09%3A01&sunBearing=-3.5',
    'plan=north-tv','plan=north-tv&northSeats=4&northChairs=diagonal&tvWall=stone&tvHeight=100',
    'plan=central&centralTv=on&tvHeight=217','plan=main&railing=slats&railColor=825739',
    'plan=north&light=late&doorColor=abcdef&railing=glass','plan=kitchen&northSofa=glass',
    'plan=cinema&screen=down&projector=on&furniture=1~cinema~B~G-sofa:1:2:-5~G-sofa:4:5:90','plan=living&westWall=off']){
    const p=design(q);p.sort();
    assert.equal((await importJSON(exportJSON('test',p))).params.toString(),p.toString());
  }
  assert.equal(capturePlan(design('view=foo'),'sketch').toString(),'plan=sketch');
});

test('gardens, trees and green walls are saved with every plan, and plans from before keep their pergola',async()=>{
  for(const plan of ['main','central','sketch']){
    const p=design(`plan=${plan}&garden=lawn&trees=lawn.1.olive~front.none&greenWalls=wells`);p.sort();
    assert.equal((await importJSON(exportJSON('test',p))).params.toString(),p.toString(),plan);
  }
  // The defaults leave no trace, and a tree picked again in its own place is not a change.
  assert.equal(capturePlan(design('plan=central&garden=plan&trees=plan.2.willow')).toString(),'plan=central');
  for(const q of ['garden=moat','trees=plan.2.palm','trees=plan.99.olive','trees=plan.2.olive~plan.2.lemon','trees=','greenWalls=all'])
    assert.throws(()=>capturePlan(design(`plan=east&${q}`)),{code:'invalid'},q);
  const older=capturePlan(design('plan=placement&pergola=on&pergolaType=louvers'));
  assert.deepEqual(Object.fromEntries(older),{plan:'placement',pergolaType:'louvers'});
});

test('designer looks, individual overrides and scoped resets survive named plans and portable JSON',async()=>{
  const files=tab(),params=design('plan=main&gypsumGap=20');
  const original=applyLook(studios.find(s=>s.account==='samet_architects')!.looks[0]);
  const ground=choose(original,'exterior','G','cedar'),top=choose(ground,'exterior','A');
  const cabinets=choose(choose(top,'kitchen','all','ink'),'kitchen','S','jade');
  const final=choose(cabinets,'counter','N','nero');
  assert.deepEqual(original.exterior,{G:'fair',F:'lattice',A:'lattice',B:'fair'});
  assert.deepEqual(final.exterior,{G:'cedar',F:'lattice',B:'fair'});
  assert.deepEqual(final.kitchen,{N:'ink',S:'jade'});
  assert.deepEqual(final.counter,{N:'nero',S:'ivory'});
  writeStyles(params,final);
  const saved=files.save('Two homes',params);
  writeStyles(params,{});
  assert.equal(params.has('styles'),false);
  const restored=files.open(saved.id);
  assert.deepEqual(readStyles(restored.params),final);
  const portable=await importJSON(exportJSON(restored.name,restored.params));
  assert.deepEqual(readStyles(portable.params),final);
  assert.equal(portable.params.get('gypsumGap'),'20');
});

test('all designer and element selections have unambiguous, canonical share links',()=>{
  const params=design('plan=main');
  assert.deepEqual(readStyles(params),{});
  for(const {looks} of studios)for(const look of looks){
    const book=applyLook(look);
    writeStyles(params,book);
    assert.deepEqual(readStyles(capturePlan(params)),book,look.name);
  }
  for(const key of categories)for(const choice of catalogue[key]){
    writeStyles(params,choose({},key,'all',choice.id));
    const book=readStyles(params)!;
    for(const s of sections[key].scopes)assert.equal(selected(book,key,s),choice);
  }
  for(const raw of ['','exterior.G','floor.G.oak.more','window.G.nonsense','doors.N.ink','stairs.A.stone',
    'entry.NN.ox','kitchen.NS.ink~kitchen.S.jade','ground.G.fair','wall.G.rose&styles=wall.A.rose']){
    const bad=design(`plan=main&styles=${raw}`);
    assert.equal(readStyles(bad),null,raw);
    assert.throws(()=>capturePlan(bad),{code:'invalid'},raw);
  }
});

test('malformed options, ignored settings and clamping fail instead of changing the design',()=>{
  for(const q of ['','plan=unknown','plan=east&light=noon','plan=east&light=late&light=night',
    'plan=main&glazingDrop=96','plan=main&glazingDrop=-1','plan=main&glazingDrop=2.5','plan=main&ceiling=kitchen',
    'plan=main&gypsumDrop=4','plan=main&gypsumDrop=51','plan=main&gypsumDrop=15.5',
    'plan=main&personHeight=99','plan=main&personHeight=211','plan=central&thirdPerson=true',
    'plan=main&gypsumGap=51','plan=main&gypsumGap=-1','plan=main&perimeterLed=no','plan=main&curtains=1',
    'plan=east&eastOffset=999','plan=east&doorHeight=999','plan=north&worktopWindow=300',
    'plan=sketch&northSeats=6','plan=central&northSofa=glass','plan=cinema&chairLayout=split',
    'plan=north-tv&centralTv=on','plan=north-tv&northSofa=glass','plan=north-tv&westWall=off',
    'plan=north-tv&tvHeight=99','plan=central&tvHeight=301','plan=east&tvHeight=140',
    'plan=placement&railColor=abcdef&mesh=white','plan=east&stools=1,2,3,4,5,35',
    'plan=east&furniture=1~north~B~~','plan=east&pergolaAngle=86','plan=east&northTable=NaN,2'])
    assert.throws(()=>capturePlan(design(q)),{code:'invalid'},q);
});

test('saved solar lighting rejects invalid, ambiguous or unused fields',()=>{
  const q='plan=central&light=solar&sunDate=2026-03-27&sunTime=';
  for(const params of [q+'2:30',q+'02:30',q+'24:00',q+'08:60',q+'12:00&sunTime=12:01',
    q+'12:00&sunBearing=90.1',q+'12:00&sunBearing=14.02',q+'12:00&sunBearing=14',
    'plan=east&light=solar&sunDate=2026-02-29&sunTime=12:00','plan=east&light=solar',
    'plan=east&light=night&sunTime=21:00','plan=east&sunBearing=10'])
    assert.throws(()=>capturePlan(design(params)),{code:'invalid'},params);
});

test('strict import rejects invalid documents and opening edits before model validation',async()=>{
  const json=exportJSON('Home',new URLSearchParams(east)),doc=JSON.parse(json);
  const changed=JSON.parse(json);
  changed.design.furniture.openings.B['G:Kitchen glass'].glass='unknown';
  let checked=false;
  for(const value of [null,{},changed,{...doc,version:2},{...doc,url:'https://elsewhere.invalid/'},
    {...doc,ref:{id:'a'.repeat(32),revision:1}},{...doc,design:{...doc.design,settings:{view:'sofa'}}}])
    await assert.rejects(importJSON(JSON.stringify(value),()=>{checked=true;}));
  assert.equal(checked,false);
  await assert.rejects(importJSON('{'),{code:'invalid'});
  await assert.rejects(importJSON(json,async()=>false),{code:'model'});
});

test('restoration checks a private copy and keeps the current page, theme and graphics preference, including file:',async()=>{
  for(const base of ['file:///C:/My%20house/index.html','https://example.org/app/']){
    const current=new URL(base+'?view=sofa&clawpilotTheme=dark&quality=insane&debug=1#old');
    const url=await restorePlanUrl(design(),async p=>{
      assert.equal(p.get('plan'),'placement');p.set('wing','south');
    },current);
    assert.equal(url.href,base+'?plan=placement&clawpilotTheme=dark&quality=insane');
    await assert.rejects(restorePlanUrl(design(),()=>false,current),{code:'model'});
    assert.equal(current.hash,'#old');
  }
});

test('save as new never aliases a title; stale or missing revisions cannot overwrite',()=>{
  const shared=new FakeStorage(),a=tab(shared),b=tab(shared);
  const first=a.save('בית',design()),other=b.open(first.id);
  const copy=b.saveAs('בית',other.params);
  assert.notEqual(first.id,copy.id);
  const next=a.save('בית חדש',new URLSearchParams(east),first);
  assert.deepEqual(next,{id:first.id,revision:2});
  assert.throws(()=>b.save('Stale',design(),other.ref),{code:'conflict'});
  assert.deepEqual(Object.fromEntries(b.open(first.id).params),east);
  assert.equal(a.list().length,2);
  for(const name of ['  ','\u200b','a\nb','x'.repeat(101)])assert.throws(()=>a.save(name,design()),{code:'name'});
  assert.throws(()=>a.open('__proto__'),{code:'invalid'});
  shared.clear();assert.throws(()=>b.save('Gone',design(),next),{code:'conflict'});
});

test('draft survives reload without writing through to a named plan or another tab',()=>{
  const local=new FakeStorage(),session=new FakeStorage(),a=tab(local,session),b=tab(local);
  const ref=a.save('Home',design());
  a.draft('Work',new URLSearchParams(east),ref);b.draft('Other',design());
  const reload=tab(local,session);
  assert.deepEqual(reload.readDraft()?.ref,ref);
  assert.deepEqual(Object.fromEntries(reload.readDraft()!.params),east);
  assert.equal(reload.list().filter(p=>p.draft).length,1);
  assert.equal(b.open(ref.id).params.get('plan'),'placement');
  reload.draft('',null);assert.equal(a.readDraft(),null);assert.equal(b.readDraft()?.name,'Other');
});

test('quota, corrupt records and invalid saves leave prior bytes untouched',()=>{
  const db=new FakeStorage(),files=tab(db),ref=files.save('Original',design());
  db.full=true;
  assert.throws(()=>files.save('Changed',design(),ref),{code:'quota'});
  assert.throws(()=>files.save('Changed',design('plan=bogus'),ref),{code:'invalid'});
  assert.equal(files.open(ref.id).name,'Original');
  db.full=false;const key=db.key(0)!;db.setItem(key,'{');
  assert.throws(()=>files.list(),{code:'invalid'});
  assert.throws(()=>files.save('Overwritten',design(),ref),{code:'invalid'});
  files.save('Good',design());assert.deepEqual(files.list().map(p=>p.name),['Good']);
  assert.equal(db.getItem(key),'{');
});
