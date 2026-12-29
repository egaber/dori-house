import * as T from 'three';

/**
 * Most finishes of the house are plain: they have the same pictures, or none, and differ only in colour,
 * roughness and metalness. These three can travel with the corners of each part. Dozens of finishes then
 * share one material and one draw call, and look exactly as they do on their own.
 */

/** Linear colour, then roughness and metalness together, as four 16-bit numbers. */
export type Paint=readonly [number,number,number,number];
/** Parts with the same key can share a draw call. Those with a paint wear a `coat`. */
export interface Look {key:string;paint?:Paint}

const untouched=T.Material.prototype.onBeforeCompile;
// What the paint carries, what `follow` keeps up to date, and what does not show.
const apart=new Set(['uuid','name','version','userData','color','roughness','metalness','envMap','envMapIntensity','lightMapIntensity']);
const text=(v:unknown)=>v instanceof T.Texture?v.uuid:v instanceof T.Color||v instanceof T.Vector2||v instanceof T.Euler?v.toArray().join():typeof v==='object'?JSON.stringify(v):String(v);
const usual=new Map<string,[string,unknown,string][]>();
/** Every property of a new material of this kind, with its value. */
function defaults(m:T.MeshStandardMaterial){
  let list=usual.get(m.type);
  if(!list){
    const fresh=m instanceof T.MeshPhysicalMaterial?new T.MeshPhysicalMaterial():new T.MeshStandardMaterial();
    usual.set(m.type,list=Object.entries(fresh).filter(([k])=>!apart.has(k)).map(([k,v])=>[k,v,text(v)]));
  }
  return list;
}
function paintable(m:T.Material):m is T.MeshStandardMaterial{
  return m instanceof T.MeshStandardMaterial&&!m.transparent&&!m.alphaTest&&(m.onBeforeCompile===untouched||!!m.userData.sharedShader)&&
    m.emissive.r+m.emissive.g+m.emissive.b===0&&Math.max(m.color.r,m.color.g,m.color.b)<=1;
}
export function lookOf(m:T.Material):Look{
  if(!paintable(m))return {key:`${m.uuid}/${m.transparent}/${m.side}/${m.alphaTest>0}`};
  let key=m.type;
  for(const [k,value,same] of defaults(m)){
    const v=(m as unknown as Record<string,unknown>)[k];
    if(v!==value){const s=text(v);if(s!==same)key+=`/${k}=${s}`;}
  }
  // The room probe changes the reflections of its own finishes, all at once.
  key+=m.userData.reflectsRoom?'/room':m.envMap?`/${m.envMap.uuid}/${m.envMapIntensity}`:'';
  if(m.userData.sharedShader)key+=`/${m.customProgramCacheKey()}`;
  const {color:{r,g,b},roughness,metalness}=m,part=(v:number,most:number)=>Math.round(T.MathUtils.clamp(v,0,1)*most);
  return {key,paint:[part(r,65535),part(g,65535),part(b,65535),part(roughness,1023)*64+part(metalness,63)]};
}

function after(shader:string,line:string,more:string){
  if(!shader.includes(line))throw new Error(`Unexpected surface shader: ${line} is missing`);
  return shader.replace(line,()=>`${line}\n${more}`);
}
/** The material that a group of plain finishes shares. */
export function coat(m:T.MeshStandardMaterial){
  const {userData}=m;
  let shared:T.MeshStandardMaterial;
  // Notes on the original are not part of its look, and some of them cannot be copied.
  m.userData={};
  try{shared=m.clone();}finally{m.userData=userData;}
  shared.color.setRGB(1,1,1);shared.roughness=shared.metalness=1;
  const {onBeforeCompile}=m,key=`${m.customProgramCacheKey()}/painted`;
  shared.customProgramCacheKey=()=>key;
  shared.onBeforeCompile=(shader,renderer)=>{
    onBeforeCompile.call(m,shader,renderer);
    shader.vertexShader=after(after(shader.vertexShader,'#include <common>','attribute vec4 paint;\nvarying vec3 vPaint;\nvarying vec2 vGloss;'),'#include <begin_vertex>',/* glsl */`
      vPaint = paint.rgb;
      float gloss = floor(paint.a*65535.+.5);
      vGloss = vec2(floor(gloss/64.)/1023.,mod(gloss,64.)/63.);`);
    shader.fragmentShader=after(after(after(after(shader.fragmentShader,'#include <common>','varying vec3 vPaint;\nvarying vec2 vGloss;'),
      'vec4 diffuseColor = vec4( diffuse, opacity );','diffuseColor.rgb *= vPaint;'),'#include <roughnessmap_fragment>','roughnessFactor *= vGloss.x;'),'#include <metalnessmap_fragment>','metalnessFactor *= vGloss.y;');
  };
  return shared;
}
/** Reflections of the room and the light of the garden lamps change while the look stays the same. */
export function follow(shared:T.MeshStandardMaterial,{envMap,envMapIntensity,lightMapIntensity}:T.MeshStandardMaterial){
  shared.envMap=envMap;shared.envMapIntensity=envMapIntensity;shared.lightMapIntensity=lightMapIntensity;
}
