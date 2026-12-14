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

async function scan(url:string,metres:number,normal=false) {
  const t=await new T.TextureLoader().loadAsync(url);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/metres);t.anisotropy=8;
  if(!normal)t.colorSpace=T.SRGBColorSpace;
  return t;
}
export async function loadAssets(){
  const [sky,wood,woodN,joinery,tile,lawn,cloth,flax,flaxN,woodR,honedStone,stoneR]=await Promise.all([
    new HDRLoader().loadAsync(skyUrl),scan(boards,2.4),scan(boardsNormal,2.4,true),scan(stock,1.35),scan(stone,2.8),scan(ground,3.8),scan(boucle,.38),
    scan(linen,.34),scan(linenN,.34,true),scan(boardR,2.4,true),scan(honed,1.34),scan(honedR,1.34,true),
  ]);
  sky.mapping=T.EquirectangularReflectionMapping;
  return {sky,wood,woodN,joinery,tile,lawn,cloth,flax,flaxN,woodR,honedStone,stoneR};
}
export type Assets=Awaited<ReturnType<typeof loadAssets>>;
