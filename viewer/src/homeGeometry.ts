import { DoubleSide,Group } from 'three';
import { Batch } from './batch';
import { ceilingOptions,ceilingZones,mainEntry,extraEntry,pergolaFootprint,pergolaPosts } from './homeDesign';
import type { HomeDesign } from './homeDesign';
import { floorTiles } from './navigation';
import { downlights } from './fixtures';
import { welcomeBench } from './entry';
import { furnish } from './interiors';
import { inside,sillOf } from './plan';
import type { Level } from './plan';
import type { Palette } from './materials';

export function buildPergola(p:Palette){
  const b=new Batch(),r=pergolaFootprint,h=2.91;
  for(const post of pergolaPosts)b.block(post,0,h,p.brushedOak);
  for(const y of [r.y+.11,r.Y-.11])b.box((r.x+r.X)/2,y,h,r.X-r.x,.14,.18,p.brushedOak);
  for(let x=r.x+.09;x<r.X;x+=.31)b.box(x,(r.y+r.Y)/2,h+.18,.065,r.Y-r.y,.12,p.brushedOak);
  return b.finish('Optional north garden pergola');
}
export function buildCeilingChoices(l:Level,p:Palette){
  const modes=l.id==='G'?Object.keys(ceilingOptions) as HomeDesign['ceiling'][]:['none'] as const;
  return modes.map(mode=>{
    const b=new Batch();
    const regions=floorTiles(l,true).flatMap(t=>ceilingZones(l,mode).flatMap(r=>{
      const bounds={x:Math.max(t.r.x,r.x),y:Math.max(t.r.y,r.y),X:Math.min(t.r.X,r.X),Y:Math.min(t.r.Y,r.Y)};
      return bounds.X>bounds.x&&bounds.Y>bounds.y?[{r:bounds,mat:p.roof}]:[];
    }));
    b.plates(regions,l.clear-.15,l.clear,p.roof);
    downlights(l,b,p,mode);
    return {mode,group:b.finish(`Ceiling lighting and gypsum: ${mode}`)};
  });
}
export function buildCurtains(l:Level,p:Palette){
  const b=new Batch(),linen=p.whiteLinen.clone();linen.side=DoubleSide;linen.name='White pleated curtains';
  for(const w of l.walls)for(const g of w.gaps){
    if(!g.id||g.leaf||g.h<1.3)continue;
    const along=w.axis==='x',at=g.at+g.w/2;
    const probe=(sign:number)=>along?[at,w.line+sign*(w.t/2+.12)]:[w.line+sign*(w.t/2+.12),at];
    const sign=[1,-1].find(s=>{const [x,y]=probe(s);return l.floor.some(r=>inside(r,x,y));});
    if(sign===undefined)continue;
    const [x,y]=along?[at,w.line+sign*(w.t/2+.11)]:[w.line+sign*(w.t/2+.11),at];
    const h=Math.min(l.clear-.05,sillOf(g)+g.h+.12),width=Math.min(.38,g.w*.19);
    b.at(x,y,0,along?0:90,()=>{
      b.box(0,0,h,g.w+.18,.026,.025,p.lacquer,.004);
      for(const side of [-1,1])b.surface(24,16,(u,v)=>[
        side*(g.w/2-width*.32)+(u-.5)*width,
        .026*Math.cos(u*10*Math.PI)+.007*Math.sin(v*Math.PI),
        .035+(h-.045)*v,
      ],linen,width*1.7,h);
    });
  }
  const group=b.finish('Optional white curtains');
  group.userData.curtainMaterial=linen;
  return group;
}
export function buildEntryChoices(l:Level,p:Palette){
  if(l.id!=='G')return [];
  return (['all','bench','bench-plus'] as const).map(mode=>{
    const b=new Batch();
    for(const i of l.items){
      if(mainEntry(l,i))b.at(i.x,i.y,0,i.a,()=>welcomeBench(b,i.w,i.d,l.clear,p,i.style===1,mode));
      else if(extraEntry(l,i)&&mode==='all')furnish(b,i,p,l.clear);
    }
    return {mode,group:b.finish(`Northern entry storage: ${mode}`)};
  });
}
