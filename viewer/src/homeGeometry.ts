import { DoubleSide,Mesh } from 'three';
import { Batch } from './batch';
import { ceilingOptions,gypsumZones,northEntry,entryProjection } from './homeDesign';
import type { HomeDesign,EntryDesign } from './homeDesign';
import { floorTiles } from './navigation';
import { downlights } from './fixtures';
import { welcomeBench,withEntry } from './entry';
import { interiorFrame,roomDoor } from './doors';
import { welcomeWall } from './stairAccess';
import { entryCubbies,furnish } from './interiors';
import { inside,sillOf } from './plan';
import type { Level } from './plan';
import type { Palette } from './materials';

export function buildCeilingSlab(l:Level,b:Batch,p:Palette,top:number,mode:HomeDesign['ceiling']='none'){
  const zones=gypsumZones(l,mode).sort((a,b)=>b.drop-a.drop);
  const tiles=floorTiles(l,true);
  const regions=tiles.flatMap(t=>zones.flatMap(({r,drop})=>{
    const bounds={x:Math.max(t.r.x,r.x),y:Math.max(t.r.y,r.y),X:Math.min(t.r.X,r.X),Y:Math.min(t.r.Y,r.Y)};
    return bounds.X>bounds.x&&bounds.Y>bounds.y?[{r:bounds,mat:p.roof,bottom:l.clear-drop}]:[];
  }));
  if(top>l.clear)for(const {r} of tiles)regions.push({r,mat:p.roof,bottom:l.clear});
  b.plates(regions,l.clear,top,p.roof);
}
export function buildCeilingChoices(l:Level,p:Palette){
  const modes=l.id==='G'?Object.keys(ceilingOptions) as HomeDesign['ceiling'][]:['none'] as const;
  return modes.map(mode=>{
    const b=new Batch();
    buildCeilingSlab(l,b,p,l.clear,mode);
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
export function buildEntry(l:Level,p:Palette,design:EntryDesign){
  const b=new Batch(),trim=new Batch(),projection=entryProjection(design);
  for(const {unit,item,bench,cubbies} of withEntry(l,design,l.items.filter(i=>northEntry(l,i)))){
    if(!bench&&!cubbies){furnish(b,item,p,l.clear);continue;}
    b.disc(item.x,item.y,.019,item.w*1.29,item.d*1.38,p.shadow);
    b.at(unit.x,unit.y,0,unit.a,()=>{
      if(cubbies)entryCubbies(b,item.w,item.d,p,cubbies);
      else welcomeBench(b,unit.w,unit.d,l.clear,p,unit.style===1,bench);
    });
  }
  const storage=b.finish('Northern entry storage'),gap=welcomeWall.gaps[0];
  const hidden=l.walls.includes(welcomeWall);
  if(hidden)interiorFrame(trim,welcomeWall,gap,l.clear,l.clear,p,projection);
  const frame=trim.finish('Entry bedroom doorway'),door=hidden?roomDoor(welcomeWall,gap,p,projection):undefined;
  if(door)for(const pivot of door.pivots)frame.add(pivot.mesh);
  function dispose(){
    for(const part of [storage,frame]){
      part.removeFromParent();
      part.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    }
  }
  return {storage,frame,door,dispose};
}
