import './placement';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh,MeshStandardMaterial,Raycaster,Vector3 } from 'three';
import { buildLevel,buildGardenFront } from '../src/architecture';
import { changeOpening,emptyVariations,openingKey } from '../src/edits';
import { byId } from '../src/levels';
import type { Palette } from '../src/materials';
import { initialDesign } from '../src/options';
import { clearAt,walkLimits } from '../src/navigation';
import { openingsFor } from '../src/gardenDesign';

function materials(){
  return new Proxy({stoneDepth:()=>.02} as Palette,{get(target,key){
    if(!Reflect.has(target,key))Reflect.set(target,key,new MeshStandardMaterial());
    return Reflect.get(target,key);
  }});
}
test('a changed high opening updates both wall meshes without touching adjacent glass and can be filled then restored',()=>{
  const p=materials(),l=byId.F,key=openingKey('F','F06');
  const state={...initialDesign,office:'office' as const,furniture:emptyVariations()};
  const model=buildLevel(l,p);
  const ray=(x:number,h:number,cut=false)=>{
    model.group.updateMatrixWorld(true);
    const caster=new Raycaster(new Vector3(x,l.ffl+h,-2),new Vector3(0,0,-1),0,1);
    caster.layers.enableAll();
    const hit=caster.intersectObject(cut?model.cut:model.full,true).find(hit=>hit.object instanceof Mesh);
    return hit?.object instanceof Mesh?hit.object.material:undefined;
  };
  const modified={...state,furniture:changeOpening(state.furniture,key,{glass:'reeded',sill:105,height:135,width:88})};
  assert.equal(ray(8.27,1.3),p.windowGlass);
  model.selectOpenings(modified);
  assert.equal(ray(8.27,1.3),p.reeded);
  assert.equal(ray(10.47,1.3),p.windowGlass);
  assert.equal(ray(8.27,.88,true),p.plaster);
  model.selectOpenings({...state,furniture:changeOpening(state.furniture,key,{deleted:true})});
  assert.equal(ray(8.27,1.3),p.plaster);
  model.selectOpenings(state);
  assert.equal(ray(8.27,.88,true),p.windowGlass);
  model.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
});
test('a raised sliding door blocks walking and removing its override restores the route',()=>{
  const l=byId.G,base={...initialDesign,furniture:emptyVariations()};
  const door=openingsFor(l,base).find(o=>o.gap.id==='G04')!;
  const slider=door.gap.slider!;
  const x=(slider.lo+slider.hi)/2,y=door.wall.line;
  const altered={...base,furniture:changeOpening(base.furniture,door.key,{sill:40,height:276})};
  const original=walkLimits(base);
  assert.ok(clearAt(x,y,l.ffl,original));
  assert.ok(!clearAt(x,y,l.ffl,walkLimits(altered)));
  assert.ok(clearAt(x,y,l.ffl,walkLimits(base)));
});
test('panorama changes the glass in the fixed and sliding parts, independently of original openings',()=>{
  const p=materials(),front=buildGardenFront(byId.G,p)!;
  const furniture=changeOpening(emptyVariations(),'G:Panorama',{glass:'frosted'});
  function has(id:'plan'|'panorama',slide:boolean){
    const group=front.full[id],root=slide?group.getObjectByName('Sliding garden panel')!:group;
    return root.children.some(o=>o instanceof Mesh&&o.material===p.frosted);
  }
  front.select('panorama',244,{furniture});
  assert.ok(has('panorama',false)&&has('panorama',true));
  front.select('plan',244,{furniture});
  assert.ok(!has('plan',false));
  front.select('panorama');
  assert.ok(!has('panorama',false)&&!has('panorama',true));
});
