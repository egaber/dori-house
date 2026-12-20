import { ceilingZones,defaultHeights,perimeterOptions,type Ceiling } from './homeDesign';
import { floorTiles,tiles } from './navigation';
import { footprint,inside,rect,wallRect,type Level,type Pt,type Rect } from './plan';
import { westWallFor } from './switchback';

interface Edge {axis:'x'|'y';line:number;lo:number;hi:number;out:number}

// Only a shared edge between lowered gypsum and supported, bare ceiling is a
// cove. This excludes scanline seams, stair reliefs and the open bridge bay.
function coveEdges(panels:Rect[],bare:Rect[]){
  const edges:Edge[]=[];
  function add(axis:Edge['axis'],line:number,lo:number,hi:number,out:number){
    if(hi>lo)edges.push({axis,line,lo,hi,out});
  }
  for(const a of panels)for(const b of bare){
    if(a.y===b.Y||a.Y===b.y)add('x',a.y===b.Y?a.y:a.Y,Math.max(a.x,b.x),Math.min(a.X,b.X),a.y===b.Y?-1:1);
    if(a.x===b.X||a.X===b.x)add('y',a.x===b.X?a.x:a.X,Math.max(a.y,b.y),Math.min(a.Y,b.Y),a.x===b.X?-1:1);
  }
  const runs:Edge[]=[];
  for(const edge of edges.sort((a,b)=>a.axis.localeCompare(b.axis)||a.line-b.line||a.out-b.out||a.lo-b.lo)){
    const last=runs.at(-1);
    if(last&&last.axis===edge.axis&&last.line===edge.line&&last.out===edge.out&&last.hi===edge.lo)last.hi=edge.hi;
    else runs.push(edge);
  }
  return runs;
}

export function ceilingPlan(l:Level,mode:Ceiling='none'){
  const design=typeof mode==='string'?{}:mode;
  const ceiling=typeof mode==='string'?mode:mode.ceiling??'none';
  const drop=(design.gypsumDrop??defaultHeights.gypsumDrop)/100;
  const detail=perimeterOptions(ceiling==='ground'&&l.id==='G'?{...design,ceiling}:{});
  const gap=detail.gap/100,whole=l.id==='G'&&ceiling==='ground';
  const support=whole?floorTiles(l,true,drop):[];
  // Subtract expanded wall footprints from the *union* of floor rectangles.
  const cuts=whole?l.walls.flatMap(w=>{
    if(w.guard||(w.height??l.clear)<l.clear-drop||design.openWest&&w===westWallFor(l))return [];
    const {x,y,X,Y}=wallRect(w,w.lo,w.hi);
    return [{r:rect(x-gap,y-gap,X+gap,Y+gap),finish:null}];
  }):[];
  const panels=whole?tiles([...support,...cuts]).map(t=>t.r):[];
  const zones=panels.map(r=>({r,drop}));
  function clip(panel:Rect,depth:number){
    for(const {r} of floorTiles(l,true,depth)){
      const area=rect(Math.max(r.x,panel.x),Math.max(r.y,panel.y),Math.min(r.X,panel.X),Math.min(r.Y,panel.Y));
      if(area.X>area.x&&area.Y>area.y)zones.push({r:area,drop:depth});
    }
  }
  if(!whole)for(const r of ceilingZones(l,ceiling))clip(r,drop);
  for(const i of l.items)if(i.k==='gypsum'&&!i.deleted)clip(footprint(i),i.mountCm/100);
  zones.sort((a,b)=>b.drop-a.drop);
  const dropAt=(at:Pt)=>zones.find(({r})=>inside(r,...at))?.drop??0;
  const edges=()=>{
    const bare=tiles([...support,...zones.map(({r})=>({r,finish:null}))]);
    return coveEdges(panels,bare.map(t=>t.r));
  };
  return {zones,dropAt,edges,gap,drop,design,led:detail.led,curtains:detail.curtains};
}
export type CeilingPlan=ReturnType<typeof ceilingPlan>;
