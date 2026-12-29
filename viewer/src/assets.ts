/// <reference types="vite/client" />
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import boards from './assets/boards.jpg';
import boardsNormal from './assets/boards-normal.jpg';
import stock from './assets/joinery.jpg';
import stone from './assets/stone.jpg';
import ground from './assets/ground.jpg';
import boucle from './assets/boucle.jpg';
import skyUrl from './assets/meadow.hdr?url';
import linen from './assets/linen.jpg';
import linenN from './assets/linen-n.jpg';
import boardR from './assets/boards-r.jpg';
import honed from './assets/honed.jpg';
import honedR from './assets/honed-r.jpg';
import fieldstone from './assets/fieldstone.webp';
import fieldstoneN from './assets/fieldstone-normal.webp';
import fieldstoneDepth from './assets/fieldstone-depth.webp';
import concrete from './assets/board-concrete.webp';
import concreteN from './assets/board-concrete-normal.webp';
import siteSkyUrl from './assets/site/sky.webp';
import hedge from './assets/site/leaves-5.webp';
import crown from './assets/site/leaves-7.webp';
import plantUrl from './assets/plants.bin?url';
import plantLeaves from './assets/plant-leaves.webp';
import turf from './assets/turf.webp';
import turfN from './assets/turf-normal.webp';
import mulch from './assets/mulch.webp';
import mulchN from './assets/mulch-normal.webp';
import stoneFace from './assets/stone-face.webp';
import stoneReliefA from './assets/stone-relief-a.webp';
import stoneReliefB from './assets/stone-relief-b.webp';
import teak from './assets/deck-teak.webp';
import ivy from './assets/ivy-wall.webp';
import ivyN from './assets/ivy-wall-normal.webp';
import { unpack } from './plants';
import type { BarkMaps } from './foliage';
import { PersonData,type PersonMaps } from './person';
import personUrl from './assets/person.bin?url';
const boundaryUrls=import.meta.glob<string>('./assets/site/boundary-[158].webp',{eager:true,import:'default'});

async function scan(url:string,metres:number,normal=false) {
  const t=await new T.TextureLoader().loadAsync(url);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/metres);t.anisotropy=8;
  if(!normal)t.colorSpace=T.SRGBColorSpace;
  return t;
}
const barkUrls=import.meta.glob<string>('./assets/bark-*.webp',{eager:true,import:'default'});
async function loadPlants(){
  const picture=async(url:string,repeat=false,colour=true)=>{
    const t=await new T.TextureLoader().loadAsync(url);
    t.flipY=false;t.anisotropy=4;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    if(colour)t.colorSpace=T.SRGBColorSpace;
    return t;
  };
  const bark=async(name:string)=>({map:await picture(barkUrls[`./assets/bark-${name}.webp`],true),
    normalMap:await picture(barkUrls[`./assets/bark-${name}-normal.webp`],true,false)});
  const [library,leaves,olive,shade,feather,plain,grass,grassN,soil,soilN,face,reliefA,reliefB,timber,climber,climberN]=await Promise.all([unpack(plantUrl),picture(plantLeaves),
    bark('olive'),bark('shade'),bark('feather'),bark('plain'),scan(turf,1.6),scan(turfN,1.6,true),scan(mulch,1.5),scan(mulchN,1.5,true),
    scan(stoneFace,1,true),scan(stoneReliefA,1,true),scan(stoneReliefB,1,true),scan(teak,1.35),scan(ivy,1.6),scan(ivyN,1.6,true)]);
  return {library,leaves,bark:{olive,shade,feather,plain} satisfies BarkMaps,ground:{grass,grassN,soil,soilN},ivy:{map:climber,normalMap:climberN},stone:{face,reliefA,reliefB,teak:timber}};
}
const personUrls=import.meta.glob<string>('./assets/person-*.webp',{eager:true,import:'default'});
async function loadPerson(){
  const picture=async(name:string,colour=false)=>{
    const t=await new T.TextureLoader().loadAsync(personUrls[`./assets/person-${name}.webp`]);
    t.anisotropy=8;if(colour)t.colorSpace=T.SRGBColorSpace;
    return t;
  };
  const [data,body,bodyNormal,bodyMaps,head,headNormal,headMaps,hair]=await Promise.all([fetch(personUrl).then(r=>r.arrayBuffer()),
    picture('body',true),picture('body-normal'),picture('body-maps'),picture('head',true),picture('head-normal'),picture('head-maps'),picture('hair',true)]);
  return {data:new PersonData(data),maps:{body,bodyNormal,bodyMaps,head,headNormal,headMaps,hair} satisfies PersonMaps};
}
export async function loadAssets(){
  const plants=loadPlants(),person=loadPerson();
  const sitePhotos:Record<number,T.Texture>={};
  await Promise.all(Object.entries(boundaryUrls).map(async([path,url])=>{
    const key=Number(/boundary-(\d+)\.webp$/.exec(path)![1]);
    const t=await new T.TextureLoader().loadAsync(url);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;sitePhotos[key]=t;
  }));
  const [sky,wood,woodN,joinery,tile,lawn,cloth,flax,flaxN,woodR,honedStone,stoneR,siteSky,rock,rockN,depth,cast,castN,hedgeLeaves,treeLeaves]=await Promise.all([
    new HDRLoader().loadAsync(skyUrl),scan(boards,2.4),scan(boardsNormal,2.4,true),scan(stock,1.35),scan(stone,2.8),scan(ground,3.8),scan(boucle,.38),
    scan(linen,.34),scan(linenN,.34,true),scan(boardR,2.4,true),scan(honed,1.34),scan(honedR,1.34,true),
    new T.TextureLoader().loadAsync(siteSkyUrl),
    scan(fieldstone,2.4),scan(fieldstoneN,2.4,true),new T.ImageLoader().loadAsync(fieldstoneDepth),
    scan(concrete,2.4),scan(concreteN,2.4,true),
    scan(hedge,1),scan(crown,1),
  ]);
  sky.mapping=T.EquirectangularReflectionMapping;
  siteSky.mapping=T.EquirectangularReflectionMapping;siteSky.colorSpace=T.SRGBColorSpace;
  return {sky,wood,woodN,joinery,tile,lawn,cloth,flax,flaxN,woodR,honedStone,stoneR,sitePhotos,siteSky,rock,rockN,depth,cast,castN,hedgeLeaves,treeLeaves,plants:await plants,person:await person};
}
export type Assets=Awaited<ReturnType<typeof loadAssets>>;
export type GardenScans=Awaited<ReturnType<typeof loadPlants>>;
