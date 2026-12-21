import { Mesh } from 'three';
import { Batch } from './batch';
import { ceilingOptions,northEntry,entryProjection } from './homeDesign';
import type { Ceiling,HomeDesign,EntryDesign } from './homeDesign';
import { ceilingPlan,type CeilingPlan } from './ceiling';
import { cinemaScreen,eastGlass } from './cinemaDesign';
import { visibleWalls } from './gardenDesign';
import { glazedGap } from './openings';
import { floorTiles } from './navigation';
import { downlights } from './fixtures';
import { welcomeBench,withEntry } from './entry';
import { interiorFrame,roomDoor } from './doors';
import { welcomeWall } from './stairAccess';
import { entryCubbies,furnish } from './interiors';
import { sillOf,wallParts } from './plan';
import type { Level } from './plan';
import type { Palette } from './materials';
import type { Envelope } from './styleGeometry';

export function buildCeilingSlab(l:Level,b:Batch,p:Palette,top:number,mode:Ceiling='none',skin?:Envelope){
  const plan=ceilingPlan(l,mode);
  const regions=plan.zones.map(({r,drop})=>({r,mat:p.roof,bottom:l.clear-drop}));
  if(top>l.clear)for(const {r} of floorTiles(l,true))regions.push({r,mat:p.roof,bottom:l.clear});
  b.plates(regions,l.clear,top,p.roof,skin?(x,y)=>skin.onEdge(x,y)?skin.cap:p.roof:undefined);
  return plan;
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
export function buildCurtains(l:Level,b:Batch,p:Palette,plan:CeilingPlan){
  if(!plan.curtains)return;
  const {design,gap}=plan,edges=plan.edges(),top=l.clear-.024,hem=.035;
  for(const w of visibleWalls(l,design.glazing??'plan',design)){
    const along=w.axis==='x',end=along?'X':'Y';
    const glass=wallParts(w,l.clear).filter(part=>part.type==='glass').map(part=>part.bounds);
    for(const g of w.gaps){
      if(!glazedGap(g)||sillOf(g)!==0||g.muntins||g.h<1.3)continue;
      // The east curtain in the cinema shares its pocket with the motorised screen.
      const pocket=l.cinema&&g.id===eastGlass?Math.min(gap,w.line-w.t/2-cinemaScreen.x-cinemaScreen.cassetteDepth/2):gap;
      if(pocket<.05)continue;
      const depth=Math.min(.027,pocket/2-.012);
      for(const edge of edges){
        if(edge.axis!==w.axis||Math.abs(edge.line+edge.out*(gap+w.t/2)-w.line)>.00001)continue;
        const lo=Math.max(g.at,edge.lo)+.015,hi=Math.min(g.at+g.w,edge.hi)-.015;
        if(hi-lo<.20)continue;
        const at=(lo+hi)/2,line=edge.line+edge.out*(gap-pocket/2);
        b.at(along?at:line,along?line:at,0,along?0:90,()=>{
          b.box(0,0,top,hi-lo,.027,l.clear-top,p.trim,.003);
          // Gather only against fixed panes, never in the moving leaf's clear opening.
          for(const side of [-1,1]){
            const jamb=side<0?lo:hi,pane=glass.find(r=>r[w.axis]<=jamb&&r[end]>=jamb);
            if(!pane)continue;
            const width=Math.min(.38,(hi-lo)*.21,side<0?pane[end]-lo-.02:hi-pane[w.axis]-.02);
            if(width<.08)continue;
            const folds=Math.max(2,Math.round(width/.067));
            b.surface(folds*8,12,(u,v)=>[
              jamb-at-side*width*u*(1-.09*v),
              depth*Math.cos(u*folds*2*Math.PI+.18*(1-v))+.006*Math.sin(v*Math.PI),
              hem+(top-hem)*v,
            ],p.curtain,width*1.7,top-hem);
          }
        });
      }
    }
  }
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
