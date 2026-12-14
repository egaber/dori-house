import * as T from 'three';
import type { Assets } from './assets';
import { random } from './materials';
import type { Palette } from './materials';
import type { Pt } from './plan';

export type StreetBase=Pick<Palette,'plaster'|'bark'|'grass'|'shadow'|'leaf'|'leafLight'|'leafDark'|'terracotta'>;
export type StreetPhotos=Pick<Assets,'hedgeLeaves'|'treeLeaves'>;

// Batch surfaces have metre UVs. Keep the small paver joints in the texture,
// not thousands of separate bevelled bricks along the length of the street.
function paving(kind:'asphalt'|'brick'|'stone'){
  const n=512,data=new Uint8ClampedArray(n*n*4),r=random(507);
  const stone=kind==='stone',road=kind==='asphalt',cols=stone?8:16,rows=2*cols;
  const blocks=Array.from({length:cols*rows},()=>r()*25-12);
  const base=road?[84,86,91]:stone?[198,176,147]:[151,102,85];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,k=(x+n*y)*4;
    let shade=(r()+r()-1)*(road?40:28);
    shade+=2*Math.sin((u*7+v*11)*Math.PI*2)+2*Math.sin((u*4-v)*Math.PI*2);
    if(!road){
      const row=Math.floor(v*rows),a=u*cols+(row%2)*.5,b=v*rows;
      shade+=blocks[row*cols+Math.floor(a)%cols];
      const joint=Math.min((a%1)*2,b%1);
      if(joint<.048)shade-=stone?54:37;
      else if(joint<.085)shade+=15;
    }else if(r()<.032)shade+=r()*87-40;
    data[k]=base[0]+shade;data[k+1]=base[1]+shade;data[k+2]=base[2]+shade;data[k+3]=255;
  }
  const t=new T.DataTexture(new Uint8Array(data.buffer),n,n);
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.setScalar(1/(road?5.6:stone?4:3.2));t.anisotropy=8;
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}

function lampSpill(lamps:Pt[]){
  const w=384,h=128,data=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/4-42,y=(j+.5)/4-32,k=(j*w+i)*4;
    let power=0;
    for(const [u,v] of lamps)power+=Math.max(0,1-((x-u)**2+(y-v)**2)/62)**3;
    data[k]=Math.min(255,230*power);data[k+1]=Math.min(255,132*power);data[k+2]=Math.min(255,57*power);data[k+3]=255;
  }
  const map=new T.DataTexture(data,w,h);
  map.repeat.set(4/w,4/h);map.offset.set(42*4/w,1);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return map;
}

export function streetMaterials(base:StreetBase,photos:StreetPhotos,lamps:Pt[]){
  const solid=(color:number,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const blocks=(name:string,map:T.Texture)=>new T.MeshStandardMaterial({name,map,bumpMap:map,bumpScale:.008,roughness:.94});
  const asphalt=blocks('Yaakov Dori asphalt',paving('asphalt')),walk=blocks('Brick footpath',paving('brick'));
  const parking=walk.clone();parking.color.set(0xb6b0ad);parking.name='Brick parking strip';
  const spill=lampSpill(lamps),curb=solid(0xb2aba0);
  const receivers=[asphalt,walk,parking,curb];
  for(const m of receivers){m.lightMap=spill;m.lightMapIntensity=0;}
  const lamp=solid(0xeae3d3),lit=solid(0x687783,.27,.21);
  lamp.name='Street lamp';lamp.emissive.set(0xffd797);
  lit.name='Apartment window';lit.emissive.set(0xffbb75);
  const spray=(map:T.Texture,color:number)=>new T.MeshStandardMaterial({map,color,side:T.DoubleSide,alphaTest:.47,
    roughness:1,emissiveMap:map,emissive:0xe4e8bf,emissiveIntensity:.32});
  const crown=spray(photos.treeLeaves,0xeff0cc),hedge=spray(photos.hedgeLeaves,0xb6ca9b);
  function setNight(night:boolean){
    for(const m of receivers)m.lightMapIntensity=night?5.5:0;
    lamp.emissiveIntensity=night?5:0;lit.emissiveIntensity=night?.88:0;
    crown.emissiveIntensity=hedge.emissiveIntensity=night?.012:.32;
  }
  setNight(false);
  const cream=base.plaster.clone();cream.color.set(0xfffcf7);
  const sand=base.plaster.clone();sand.color.set(0xe9d7c1);
  const recess=base.plaster.clone();recess.color.set(0xb2a694);
  return {...base,asphalt,walk,parking,curb,lit,lamp,crown,hedge,setNight,cream,sand,recess,
    limestone:blocks('Coursed limestone',paving('stone')),soil:solid(0x564233),marking:solid(0xd9d3bf),
    dark:solid(0x292b2b,.61,.27),aluminium:solid(0xa8a7a0,.46,.53),railing:solid(0x514941,.46,.45),
    window:solid(0x4e6474,.22,.31),blind:solid(0xa79b87),roofTile:solid(0xa65435),trunk:solid(0x837563),
    tyre:solid(0x191b1e),carGlass:solid(0x3e5262,.16,.44),pearl:solid(0xe8e8e2,.24,.31),graphite:solid(0x303945,.22,.49),
    plate:solid(0xf8b92b,.43),tail:solid(0xab241b,.27)};
}
export type StreetMaterials=ReturnType<typeof streetMaterials>;
