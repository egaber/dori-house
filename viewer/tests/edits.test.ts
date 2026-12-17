import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeOpening,changePose,emptyVariations,encodeFurniture,decodeFurniture,FurnitureHistory,replaceMoves } from '../src/edits';
import { furnitureTags } from '../src/measure';
import { item } from '../src/plan';

test('one slider gesture moving an edited window is one undo step, with separate keyboard changes',()=>{
  const history=new FurnitureHistory(),gesture={},key='G:G03';
  const a=changeOpening(emptyVariations(),key,{width:371});
  const b=history.recordLayout(a,changeOpening(a,key,{width:380}),gesture);
  const c=history.recordLayout(b,changeOpening(b,key,{width:420}),gesture);
  const d=history.recordLayout(c,changeOpening(c,key,{width:419}));
  const rolledBack=history.step(d);
  assert.deepEqual(rolledBack,c);
  assert.deepEqual(history.step(rolledBack),a);
  assert.deepEqual(history.step(a,true),c);
});

test('measurements use the actual scaled dimensions and omit deleted pieces',()=>{
  const table={...item('coffee',3,2,1.2,.6,90),editScale:.75};
  const tags=furnitureTags([table,{...table,deleted:true}]);
  assert.equal(tags.length,1);
  assert.equal(tags[0].text,'Coffee table · 90 × 45 cm');
  assert.equal(tags[0].height,.46*.75);
});

test('A/B undo can span edited windows and scaled or deleted pieces without touching the other layout',()=>{
  const old=emptyVariations(),key='G-bed-230-120',known=new Set([key]),windows=new Set(['G:G03']);
  const history=new FurnitureHistory();
  const one=history.recordLayout(old,changeOpening(old,'G:G03',{sill:100,height:196,glass:'reeded'}));
  const scaled=changePose(one.A,key,[0,0,0,70]);
  const two=history.recordLayout(one,replaceMoves(one,changePose(scaled,key,[5,-1,15])));
  const three=history.recordLayout(two,replaceMoves(two,changePose(two.A,key,[5,-1,15,70,1])));
  const modified={...three,B:{[key]:[1,0,0] as const}};
  const undone=history.step(modified);
  assert.deepEqual(undone,{...two,B:modified.B});
  assert.deepEqual(history.step(undone,true),modified);
  assert.deepEqual(two.A[key],[5,-1,15,70]);
  const raw=encodeFurniture(modified,'east');
  assert.deepEqual(decodeFurniture(raw,'east',known,windows),modified);
  for(const bad of [raw+'!',raw.replace('G:G03','G:G05'),raw.replace('reeded','other'),raw.replace('70','0')])
    assert.equal(decodeFurniture(bad,'east',known,windows),null);
  const original={...three,active:'original' as const};
  assert.equal(changeOpening(original,'G:G03',{deleted:true}),original);
  const v1=`1~east~A~${key}:4:-5:15~`;
  assert.equal(encodeFurniture(decodeFurniture(v1,'east',known)!,'east'),v1);
});
