import assert from 'node:assert/strict';
import { MeshStandardMaterial,type Mesh,type Object3D } from 'three';
import type { Palette } from '../src/materials';
import type { Stair } from '../src/navigation';
import type { Pt } from '../src/plan';

export const near=(a:number,b:number,tol=.000001)=>assert.ok(Math.abs(a-b)<tol,`Expected ${a} to be within ${tol} of ${b}`);
export function testPalette(){
  const base:Pick<Palette,'stoneDepth'>={stoneDepth:()=>.02};
  return new Proxy(base as Palette,{get(target,key){
    if(!Reflect.has(target,key))Reflect.set(target,key,new MeshStandardMaterial());
    return Reflect.get(target,key);
  }});
}
export function meshes(group:Pick<Object3D,'updateMatrixWorld'|'traverseVisible'>){
  const out:Mesh[]=[];group.updateMatrixWorld(true);
  // The isolated plan imports have their own Three.js constructors.
  group.traverseVisible(o=>{if((o as Mesh).isMesh)out.push(o as Mesh);});return out;
}
export function route(s:Stair,reverse=false){
  const path=reverse?[...s.path].reverse():[...s.path];
  const a=path[0],b=path[1],z=path.at(-1)!,q=path.at(-2)!;
  const approach:Pt=[a[0]-.24*Math.sign(b[0]-a[0]),a[1]-.24*Math.sign(b[1]-a[1])];
  const exit:Pt=[z[0]+.24*Math.sign(z[0]-q[0]),z[1]+.24*Math.sign(z[1]-q[1])];
  return [approach,...path,exit];
}
