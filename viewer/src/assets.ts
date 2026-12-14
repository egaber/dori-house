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
const boundaryUrls=import.meta.glob<string>('./assets/site/boundary-[158].webp',{eager:true,import:'default'});

async function scan(url:string,metres:number,normal=false) {
  const t=await new T.TextureLoader().loadAsync(url);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/metres);t.anisotropy=8;
  if(!normal)t.colorSpace=T.SRGBColorSpace;
  return t;
}
export async function loadAssets(){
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
  return {sky,wood,woodN,joinery,tile,lawn,cloth,flax,flaxN,woodR,honedStone,stoneR,sitePhotos,siteSky,rock,rockN,depth,cast,castN,hedgeLeaves,treeLeaves};
}
export type Assets=Awaited<ReturnType<typeof loadAssets>>;
