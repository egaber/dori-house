import './placement';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { register } from 'tsx/esm/api';
import { changeOpening,emptyVariations,encodeFurniture,openingEdits,type OpeningEdit } from '../src/edits';
import { readFurniture } from '../src/furnitureSpace';
import { knownOpeningKeys,openingProblem,openingsFor,visibleWalls } from '../src/gardenDesign';
import { byId } from '../src/levels';
import { glazedGap,openingDimension } from '../src/openings';
import { initialDesign,planChoices } from '../src/options';
import { H,sillOf,wallParts,win,type Level } from '../src/plan';
import { applyModelEdits,levelElements,noEdits,setGapEdit } from '../src/structure';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const changed=(key:string,edit:OpeningEdit)=>({...initialDesign,furniture:changeOpening(emptyVariations(),key,edit)});

test('every base, floor and facade exposes exactly the active glazed openings, never doors or rails',async()=>{
  for(const {id} of planChoices){
    const page=register({namespace:'window-'+id});
    Object.defineProperty(globalThis,'window',{value:{location:{search:'?plan='+id}},configurable:true});
    try{
      const {levels}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
      const {initialDesign:base}:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
      const {knownOpeningKeys,openingsFor,visibleWalls,openingProblem}:typeof import('../src/gardenDesign')=await page.import('../src/gardenDesign.ts',import.meta.url);
      const keys=knownOpeningKeys(levels);
      for(const l of levels){
        const source=JSON.stringify(l.walls);
        for(const glazing of ['plan','gap10','gap30','panorama'] as const)for(const centralTv of l.central?[false,true]:[false]){
          const d={...base,glazing,centralTv};
          const openings=openingsFor(l,d),items=visibleWalls(l,glazing,d).flatMap(w=>w.gaps.filter(glazedGap));
          assert.deepEqual(openings.map(o=>o.home),items);
          if(id==='main'&&l.id==='B')assert.equal(items.length,0);
          else assert.ok(items.length>0);
          assert.equal(new Set(openings.map(o=>o.key)).size,items.length);
          let furniture=emptyVariations();
          for(const {key} of openings){
            assert.ok(keys.has(key),`${id}: ${key}`);
            furniture=changeOpening(furniture,key,{glass:'reeded'});
          }
          const edited={...d,furniture,glazingDrop:25,ceiling:'ground' as const};
          assert.equal(openingProblem(l,edited),'',`${id} / ${l.id} / ${glazing}: ${openingProblem(l,edited)}`);
          const panes=visibleWalls(l,glazing,edited).flatMap(w=>w.gaps.filter(glazedGap));
          assert.equal(panes.length,items.length);
          panes.forEach((g,j)=>{
            const original=items[j],sill=sillOf(original);
            assert.equal(g.glass,'reeded');near(g.at,original.at);near(g.w,original.w);near(sillOf(g),sill);
            near(g.h,l.id==='G'&&(sill===0||original.muntins)?2.70-sill:original.h);
            assert.equal(g.pass,items[j].pass,`${id} ${g.id} still has the same passage`);
            if(items[j].slider){near(g.slider!.lo,items[j].slider!.lo);near(g.slider!.hi,items[j].slider!.hi);}
          });
        }
        assert.equal(JSON.stringify(l.walls),source);
      }
    }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
  }
});

test('height-only plan edits keep merged glass, sliding tracks and layout overrides on older facades',()=>{
  const g={...byId.G,cinema:true};
  const design={...initialDesign,glazingDrop:25,furniture:changeOpening(emptyVariations(),'G:East glass',{glass:'reeded'})};
  const get=()=>openingsFor(g,design).filter(o=>o.key==='G:G04'||o.key==='G:East glass').map(o=>o.gap);
  const [south,east]=get();
  near(south.h,2.70);near(south.w,5.81);assert.ok(south.slider);
  near(east.h,2.70);near(east.w,3.30);assert.equal(east.glass,'reeded');
  const key=(id:string)=>levelElements(g).gaps.find(r=>r.gap.id===id)!.key;
  try{
    applyModelEdits(setGapEdit(setGapEdit(noEdits,key('G04'),{h:2.80}),key('G13'),{h:2.45}));
    assert.deepEqual(get(),[{...south,h:2.80},{...east,h:2.45}]);
    applyModelEdits(setGapEdit(noEdits,key('G04'),{h:1.8,sill:.5}));
    const [raised]=get();
    near(sillOf(raised),.5);near(raised.h,1.8);assert.ok(!raised.pass&&!raised.slider);
  }finally{applyModelEdits(noEdits);}
});

test('old ground-floor heads fit beneath the new slab without losing either saved layout',()=>{
  const d={...initialDesign,office:'office' as const,glazingDrop:35};
  const a=changeOpening(emptyVariations(),'G:G01',{height:316,sill:0,glass:'reeded'});
  const b=changeOpening({...a,active:'B'},'G:G04',{sill:40,height:270,width:450});
  const restored=readFurniture(encodeFurniture(b,'placement'),'placement',d);
  assert.ok(restored);
  assert.deepEqual(restored.openings?.A?.['G:G01'],{height:295,sill:0,glass:'reeded'});
  assert.deepEqual(restored.openings?.B?.['G:G04'],{sill:40,height:255,width:450});
  assert.equal(restored.active,'B');
  assert.ok(openingProblem(byId.G,changed('G:G01',{height:296})));
});

test('east worktop: asymmetric widening, linked heights, presets and the adjacent door stay independent',async()=>{
  const page=register({namespace:'edited-worktop'});
  const search='?plan=east&glazing=gap10&worktopWindow=498&doorLeaf=half&doorWidth=102&doorHalf=56&doorHeight=300';
  Object.defineProperty(globalThis,'window',{value:{location:{search}},configurable:true});
  try{
    const {byId:{G:g}}:typeof import('../src/levels')=await page.import('../src/levels.ts',import.meta.url);
    const {initialDesign:base}:typeof import('../src/options')=await page.import('../src/options.ts',import.meta.url);
    const key='G:G03',before=visibleWalls(g,base.glazing,base).flatMap(w=>w.gaps);
    let d={...base,furniture:emptyVariations()};
    const current=()=>openingsFor(g,d).find(o=>o.key===key)!;
    const apply=(edit:OpeningEdit)=>d={...base,furniture:changeOpening(d.furniture,key,edit)};
    const set=(k:Parameters<typeof openingDimension>[3],value:number)=>
      apply(openingDimension(g,current(),openingEdits(d)[key],k,value));
    near(current().gap.w,4.98);near(current().gap.at,6.66);
    set('top',20);near(current().gap.h,1.75);
    set('height',180);near(g.clear-sillOf(current().gap)-current().gap.h,.15);
    set('sill',110);near(current().gap.h,1.70);
    set('width',371);near(current().gap.at,7.32);set('offset',16);near(current().gap.at,7.48);
    apply({...openingEdits(d)[key],glass:'reeded'});
    assert.equal(openingProblem(g,d),'');
    const walls=visibleWalls(g,d.glazing,d),after=walls.flatMap(w=>w.gaps);
    assert.deepEqual(after.filter(a=>a.id!=='G03'),before.filter(a=>a.id!=='G03'));
    assert.equal(after.find(a=>a.id==='G03')!.glass,'reeded');
    const alternate={...d,glazing:'panorama' as const};
    assert.ok(!openingsFor(g,alternate).some(o=>o.key===key));
    assert.ok(!openingsFor(g,alternate).find(o=>o.home.id==='Panorama')!.gap.glass);
    assert.equal(current().gap.glass,'reeded');
    assert.equal(openingsFor(g,{...d,furniture:{...d.furniture,active:'B'}}).find(o=>o.key===key)!.gap.w,4.98);
    for(const edit of [{width:499},{width:243},{width:498,offset:1},{sill:99,height:180},{sill:-5},{height:196},{height:0}]){
      assert.ok(openingProblem(g,apply(edit)),JSON.stringify(edit));
    }
    const side=changeOpening(emptyVariations(),'G:Kitchen glass',{offset:-1});
    assert.match(openingProblem(g,{...base,furniture:side}),/20 cm.*G11/);
  }finally{Reflect.deleteProperty(globalThis,'window');await page.unregister();}
});

test('local wall height and piers bound independent edits; removing a pane fills its slot',()=>{
  const l:Level={...byId.F,walls:[H(5,0,6,.22,[win('one',1,1,1,.7),win('two',3,1,1,.7)],2.30)]};
  const o=openingsFor(l,initialDesign)[0];
  assert.equal(openingDimension(l,o,undefined,'top',30).height,130);
  for(const edit of [{width:10},{sill:-1},{height:161},{offset:-110},{offset:91},{offset:300}])
    assert.ok(openingProblem(l,changed(o.key,edit)));
  assert.equal(openingProblem(l,changed(o.key,{offset:90})),'');
  const d=changed(o.key,{deleted:true,offset:30});
  const [wall]=visibleWalls(l,d.glazing,d);
  assert.deepEqual(wall.gaps.map(g=>g.id),['two']);
  const removed=openingsFor(l,d)[0];assert.ok(removed.deleted);near(removed.gap.at,1.30);
  assert.ok(wallParts(wall,l.clear).some(p=>p.type==='wall'&&p.bounds.x===0&&p.bounds.X===3));
  assert.equal(openingsFor(l,initialDesign)[0].deleted,false);
});

test('sliding rails follow the new jambs; a raised or undersized passage becomes fixed glass',()=>{
  const g=byId.G,key='G:G04';
  const gap=(edit:OpeningEdit)=>openingsFor(g,changed(key,edit)).find(o=>o.key===key)!.gap;
  const home=gap({}),narrow=gap({width:450,offset:10});
  near(narrow.at,home.at+(home.w-4.50)/2+.10);
  assert.ok(narrow.slider&&narrow.pass);
  assert.ok(narrow.slider.lo-(narrow.slider.hi-narrow.slider.lo)>=narrow.at);
  near(narrow.slider.hi,narrow.at+(home.slider!.hi-home.at)*4.50/home.w);
  for(const edit of [{height:190},{sill:10,height:285},{width:250}]){
    const g=gap(edit);assert.equal(g.pass,false);assert.equal(g.slider,undefined);
  }
  assert.ok(gap({sill:0,height:295}).slider);
});

test('decode verifies both layouts, accepts dormant alternatives and rejects obsolete or forged IDs',()=>{
  const d={...initialDesign,office:'office' as const};
  const load=(id:string,edit:OpeningEdit)=>{
    const book=changeOpening({...emptyVariations(),active:'B'},id,edit);
    const raw=encodeFurniture({...book,active:'A'},'placement');
    return readFurniture(raw,'placement',d);
  };
  assert.equal(load('G:Panorama',{glass:'frosted'})?.openings?.B?.['G:Panorama'].glass,'frosted');
  for(const id of ['G:G05','G:G11','G:Unknown','F:G01'])assert.equal(load(id,{deleted:true}),null);
  assert.equal(load('G:G01',{width:999}),null);
  assert.equal(load('F:F06',{height:297}),null);
});

test('hidden edits must fit a real facade even when the active layout is Original',()=>{
  const d={...initialDesign,office:'office' as const,glazing:'panorama' as const,doorLeaf:'half' as const,doorWidth:130,doorHalf:70};
  const load=(key:string,edit:OpeningEdit)=>{
    const book=changeOpening(emptyVariations(),key,edit);
    return readFurniture(encodeFurniture({...book,active:'original'},'placement'),'placement',d);
  };
  assert.ok(load('G:G01',{width:300,offset:-94})); // Fits the 10 cm pier preset only.
  assert.equal(load('G:G01',{width:1800}),null);
  assert.ok(load('G:G12',{offset:-20})); // Fits the narrow single leaf.
  assert.equal(load('G:G12',{height:317}),null);
  const l={...byId.G,central:true};
  assert.equal(openingProblem(l,{...d,furniture:changeOpening(emptyVariations(),'G:G02-west',{glass:'reeded'})}),'');
  assert.match(openingProblem(l,{...d,furniture:changeOpening(emptyVariations(),'G:G02-west',{width:150})}),/G02-west/);
});
