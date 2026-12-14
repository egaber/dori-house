import * as T from 'three';
import { site } from './plan';
import type { Pt } from './plan';

export type SiteMode='real'|'study';
export const initialSite:SiteMode=new URLSearchParams(typeof location==='undefined'?'':location.search).get('site')==='study'?'study':'real';
export const siteBoundaries=[
  {key:1,name:'Hedged neighbour',from:[-.24,-8.6],to:[-.24,28.34],height:6.0},
  {key:8,name:'Timber-gabled neighbour and palms',from:[15.24,28.34],to:[15.24,-8.6],height:7.0},
  {key:5,name:'Rear green gate and planting',from:[-.26,28.34],to:[15.26,28.34],height:6.25},
  {key:10,name:'Street frontage',from:[15.26,-8.6],to:[-.26,-8.6],height:7.8},
] satisfies {key:number;name:string;from:Pt;to:Pt;height:number}[];

export function setSiteNight(group:T.Group,night:boolean){
  for(const mesh of group.children)if(mesh instanceof T.Mesh&&mesh.material instanceof T.MeshStandardMaterial){
    mesh.material.color.set(night?0x465676:0x777777);
    mesh.material.emissive.set(night?0x93b6ff:0xffffff);
    mesh.material.emissiveIntensity=night?.095:.75;
  }
}

export function photographedSite(textures:Record<number,T.Texture>){
  const group=new T.Group();group.name='Photographed real plot';
  for(const boundary of siteBoundaries){
    const {key,name,from,to,height}=boundary,texture=textures[key];
    if(!texture)throw new Error(`Missing site boundary photograph ${key}: ${name}`);
    const width=Math.hypot(to[0]-from[0],to[1]-from[1]);
    const geometry=new T.PlaneGeometry(width,height);
    // The source is already sunlit. Emission retains it in the refined photo too.
    const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,
      emissiveIntensity:.75,color:0x777777,roughness:1,metalness:0,alphaTest:.42,side:T.FrontSide});
    material.name='Site photograph';
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;mesh.position.set((from[0]+to[0])/2,height/2-.16,-(from[1]+to[1])/2);
    mesh.rotation.y=Math.atan2(to[1]-from[1],to[0]-from[0]);
    mesh.userData.sitePhoto=key;mesh.receiveShadow=false;mesh.castShadow=false;group.add(mesh);
  }
  group.userData.registration='Approximate photo registration; not a measured site reconstruction';
  group.userData.plot={width:site.plotWidth,front:site.front,rear:site.yardEnd};
  return group;
}
