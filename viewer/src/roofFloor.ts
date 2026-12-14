import * as T from 'three';
import { random,surface,texture } from './materials';
import type { Assets } from './assets';
import type { Palette } from './materials';

// Modules in centimetres, including the joint. The existing pavers retain their scan's layout.
export const roofFloors=[
  {id:'silver',label:'Silver stone',short:'Silver',width:120,depth:120,tone:[129,122,110],contrast:-.53,roughness:.46},
  {id:'travertine',label:'Travertine',short:'Travertine',width:120,depth:60,tone:[212,194,166],contrast:.63,roughness:.68},
  {id:'basalt',label:'Basalt',short:'Basalt',width:60,depth:60,tone:[77,74,68],contrast:.34,roughness:.84},
  {id:'teak',label:'Teak deck',short:'Teak',width:360,depth:15,tone:[157,110,70],contrast:.86,roughness:.62},
  {id:'original',label:'Original',short:'Original'},
] as const;
type Style=typeof roofFloors[number];
export type RoofFloor=Style['id'];
export const roofStyle=(value:string|null)=>roofFloors.find(s=>s.id===value)??roofFloors[0];
export function roofSize(s:Style){
  if(s.id==='original')return 'Sand pavers';
  return s.id==='teak'?`${s.depth} cm boards`:`${s.width} × ${s.depth} cm`;
}

// Centre the tile grid across the 6.94 m front terrace. The slab UVs are already
// in plan metres, so joints continue through the corner of the two rear strips.
export const roofOrigin=3.47;
function cutMap(s:Exclude<Style,{id:'original'}>,assets:Assets){
  const n=960,span=360,w=n*s.width/span,h=n*s.depth/span,{c,g}=surface(n);
  const timber=s.id==='teak',travertine=s.id==='travertine',basalt=s.id==='basalt';
  const source=timber?assets.joinery.image:assets.honedStone.image;
  const rng=random(1741+s.depth),shade:number[]=[];
  // Take different cuts from the embedded scans, keeping the timber grain lengthwise.
  for(let y=0;y<n;y+=h)for(let x=0;x<n;x+=w){
    const sw=source.width*(timber ? .075 : travertine ? .19 : .48+rng()*.39);
    const sh=timber?source.height:travertine?source.height*.72:sw;
    const left=rng()*(source.width-sw),top=rng()*(source.height-sh);
    g.save();g.translate(x+w/2,y+h/2);
    g.scale(rng()<.5?-1:1,rng()<.5?-1:1);
    if(timber||(!travertine&&rng()<.5))g.rotate(Math.PI/2);
    const a=timber?h:w,b=timber?w:h;
    g.drawImage(source,left,top,sw,sh,-a/2,-b/2,a,b);g.restore();
    shade.push((rng()-.5)*(timber?24:14));
  }
  const im=g.getImageData(0,0,n,n),p=im.data;
  for(let y=0;y<n;y++){
    const row=Math.floor(y/h),v=y%h;
    const strata=travertine?3*Math.sin(y*.17)+1.6*Math.sin(y*.71):0;
    for(let x=0;x<n;x++){
      const j=(y*n+x)*4,u=x%w;
      const grain=(.30*p[j]+.59*p[j+1]+.11*p[j+2]-(timber?121:189))*s.contrast;
      const fleck=(rng()-.5)*(basalt?24:5);
      let value=grain+shade[row*(n/w)+Math.floor(x/w)]+strata+fleck;
      if(!u||!v)value=timber?-86:basalt?-32:-49;
      else if(u===1||v===1)value+=11;
      else if(u===w-1||v===h-1)value-=17;
      for(let k=0;k<3;k++)p[j+k]=s.tone[k]+value;
    }
  }
  if(timber){
    // Offset the end joints instead of cutting a continuous line across the deck.
    for(let y=0;y<n;y+=h){
      const shift=(y/h%3)*n/3;
      for(const x of [shift,shift-n])g.putImageData(im,x,0,0,y,n,h);
    }
  }else g.putImageData(im,0,0);
  const map=texture(c,span/100);
  map.offset.x=-roofOrigin*map.repeat.x;map.anisotropy=8;
  return map;
}

export function roofFlooring(assets:Assets,p:Pick<Palette,'roofPaving'|'pavers'>){
  const maps=new Map<RoofFloor,T.Texture>(),samples=new Map<RoofFloor,string>();
  const {c,g}=surface(64),m=p.roofPaving;
  for(const s of roofFloors){
    const map=s.id==='original'?assets.tile:cutMap(s,assets);
    maps.set(s.id,map);
    const image=map.image,edge=image.width*(s.id==='original' ? .6 : .4);
    g.drawImage(image,0,0,edge,edge,0,0,c.width,c.height);
    samples.set(s.id,c.toDataURL('image/webp',.9));
  }
  function select(id:RoofFloor){
    const s=roofStyle(id);
    m.name=`Roof terrace · ${s.label}`;
    m.map=m.bumpMap=maps.get(id)!;
    m.roughness=s.id==='original'?p.pavers.roughness:s.roughness;
    m.bumpScale=s.id==='original'?p.pavers.bumpScale:s.id==='teak' ? .009 : .004;
    if(s.id==='original')m.color.copy(p.pavers.color);else m.color.setScalar(1);
  }
  return {select,maps,samples};
}
