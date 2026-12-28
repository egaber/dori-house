import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeStone,dressingPhotos,findStones,finishesFor,layingsFor,pageUrl,photoUrl,pickOf,readStones,recipeOf,setStone,stones,stoneTypes,suppliers,writeStones } from '../src/stones';

test('every stone has a published photograph, a source and a material',()=>{
  assert.ok(stones.length>=240);
  assert.equal(new Set(stones.map(s=>s.id)).size,stones.length);
  for(const s of stones){
    // Only the American thin-stone range has no Hebrew trade names.
    assert.ok(s.name&&stoneTypes[s.type]&&(s.he||s.sources.every(v=>v.by==='fifth')),s.id);
    assert.ok(s.sources.length&&s.sources.some(v=>v.photos.length),`${s.id} has no photograph`);
    assert.ok(finishesFor(s).includes(s.finish)&&layingsFor(s).includes(s.laying),`${s.id} is not made that way`);
    for(const v of s.sources){
      assert.ok(suppliers[v.by],s.id);assert.equal(new URL(pageUrl(v)).protocol,'https:',s.id);
      for(const p of v.photos)for(const small of [false,true])assert.equal(new URL(photoUrl(v.by,p,small)).protocol,'https:',s.id);
    }
    const recipe=recipeOf(pickOf(s));
    assert.ok(recipe.tones.length>=1&&recipe.mortar!==undefined&&recipe.mortar>=0&&recipe.mortar<=0xffffff,s.id);
  }
  assert.ok(Object.keys(dressingPhotos).length>0);
});

test('stone choices survive an address and damaged ones are refused',()=>{
  for(const s of stones){
    const q=new URLSearchParams(),book=setStone(setStone({},['F','T'],pickOf(s)),['S'],pickOf(stones[0]));
    writeStones(q,book);
    assert.deepEqual(readStones(q),book,s.id);
  }
  assert.deepEqual(readStones(new URLSearchParams()),{});
  for(const bad of ['F.nothing.rock.courses','F.jerusalem-gold.rock','X.jerusalem-gold.rock.courses','FF.jerusalem-gold.rock.courses'])
    assert.equal(readStones(new URLSearchParams({stone:bad})),null,bad);
});

test('a chosen finish follows to the next stone only where that stone is made so',()=>{
  const gold=stones.find(s=>s.id==='jerusalem-gold')!,finish=finishesFor(gold).find(f=>f!==gold.finish)!;
  for(const s of stones)assert.ok(finishesFor(s).includes(changeStone(s,{...pickOf(gold),finish}).finish),s.id);
});

test('the catalogue is searchable in Hebrew and English',()=>{
  assert.ok(findStones('jerusalem','all','all').length>3&&findStones('ירושלמית','all','all').length>3);
  assert.equal(findStones('zzzz','all','all').length,0);
  for(const type of Object.keys(stoneTypes) as (keyof typeof stoneTypes)[])assert.ok(findStones('',type,'all').length,type);
});
