import { Group,Mesh,MathUtils } from 'three';
import { Batch } from './batch';
import { furnish,buildSouthDining,buildNorthDining } from './interiors';
import { defaultSetback,patioItems,southHearth,southSeating } from './south';
import { buildArmchairs,placeFurniture } from './seating';
import { movable,northDiningAt,northSet,pieceKey,southSet,southTable,withFurniture,type Setup } from './furniture';
import { defaultLiving,livingRoom,northSeat,sideLiving,type LivingDesign } from './living';
import { buildGardenKitchen } from './gardenIsland';
import { frontEntrance,gardenFront,permanentWalls } from './gardenDesign';
import { openingEdits,type Arrangement } from './edits';
import { worktopSpan } from './eastKitchen';
import { separateGlass } from './glassLayer';
import type { Glazing,GroundOptions } from './gardenDesign';
import { atticMedia,buildTvWall } from './media';
import { centralHearth,tvTop,tvTransom } from './centralDesign';
import type { TvWall,StairWall,StairStyle,Railing,OfficeLayout } from './options';
import type { ArmchairStyle } from './seating';
import { floors, floorTiles, tiles, stairs,enclosureParts,basementFlight,landingGuards,soffit,gardenUp,westFlight } from './navigation';
import { hasWestWall,westWallFor,westRimFor } from './switchback';
import { buildDoors,interiorFrame } from './doors';
import { buildFrontEntrance } from './frontDoorMesh';
import { defaultFrontDoor,isFrontWall,porchSide,type FrontDoorDesign } from './frontDoor';
import { defaultEntry,northEntry,type Ceiling,type EntryDesign } from './homeDesign';
import { ceilingPlan } from './ceiling';
import { buildCurtains,buildEntry,buildCeilingSlab } from './homeGeometry';
import { buildPergola } from './pergola';
import { defaultPergola,type PergolaDesign } from './pergolaDesign';
import { yardGrounds } from './yardPlans';
import { welcomeWall } from './stairAccess';
import { centralFittings,downlights } from './fixtures';
import { gable,tiledVault,vault } from './roof';
import type { Stair,Step } from './navigation';
import { flightLines,landingLine,flightGuards,metalGuard,buildGuards } from './stairRails';
import { stairCheek,steelStairs } from './steelStairs';
import { byId,layouts,bridgeDeck,bridgeGuard,officeFront,officeDesks } from './levels';
import type { Item, Level, Wall, Gap, Pt, Rect } from './plan';
import { footprint,inside,wallParts,wallRect,sillOf } from './plan';
import type { Palette } from './materials';
import { paneGlass } from './materials';
import { selected,type Seat,type Styles } from './designLibrary';
import { envelope,grille,indoors,type Envelope } from './styleGeometry';
import type { StylePaints } from './styleMaps';

function porch(b:Batch,w:Wall,g:Gap,p:Palette){
  const alongX=w.axis==='x',{sign,lamp}=porchSide(w,g),face=w.line+sign*w.t/2,center=g.at+g.w/2,out=alongX?sign:-1;
  b.at(alongX?center:face,alongX?face:center,0,alongX?0:90,()=>{
    for(const hand of [-1,1])b.box(hand*(g.w/2+.014),out*.009,.014,.028,.020,g.h-.014,p.bronze,.002);
    b.box(0,out*.009,g.h,g.w+.056,.020,.028,p.bronze,.002);
    const x=lamp-center;
    b.box(x,out*.012,1.966,.115,.026,.398,p.coal,.005);
    b.box(x,out*.048,2.006,.076,.058,.318,p.led,.009);
    for(const z of [1.982,2.324])b.box(x,out*.048,z,.091,.078,.024,p.bronze,.003);
    b.box(x,out*.009,1.204,.075,.020,.138,p.black,.005);
    b.rod(x,out*.019,1.273,x,out*.027,1.273,.024,p.brass,.024,24);
    b.rod(x,out*.027,1.273,x,out*.031,1.273,.016,p.coal,.016,24);
  });
}

// Split only the stair-facing side of this solid. No second skin, changed
// stair clearances, or concrete on the reverse side of a shared partition.
export function stairPartition(b:Batch,w:Wall,r:Rect,bottom:number,top:number,p:Pick<Palette,'plaster'|'exposedConcrete'>,skin?:Envelope){
  const face=w.stairFace,lo=r[w.axis],hi=w.axis==='x'?r.X:r.Y;
  if(!skin&&(!face||face.hi<=lo||face.lo>=hi)){b.block(r,bottom,top-bottom,p.plaster);return;}
  const breaks=[...skin?.cuts(w)??[],...face?[face.lo,face.hi]:[]];
  const cuts=[lo,...new Set(breaks.filter(v=>v>lo+.00001&&v<hi-.00001)),hi].sort((a,b)=>a-b);
  const strips=cuts.slice(1).map((end,j)=>({r:wallRect(w,cuts[j],end),mat:p.plaster}));
  b.plates(strips,bottom,top,p.plaster,(x,y)=>{
    const along=w.axis==='x'?x:y,across=w.axis==='x'?y:x;
    if(face&&(across-w.line)*face.side>w.t/4&&along>=face.lo&&along<=face.hi)return p.exposedConcrete;
    return skin?.side(w,x,y)??p.plaster;
  });
}
function terraceGlass(b:Batch,w:Wall,top:number,p:Palette){
  const n=Math.ceil((w.hi-w.lo)/1.20),span=(w.hi-w.lo)/n,base=.058;
  b.block(wallRect(w,w.lo,w.hi),0,base,p.gunmetal);
  b.block(wallRect(w,w.lo,w.hi,.033),base,.006,p.coal);
  for(let j=0;j<n;j++){
    const lo=w.lo+j*span+.006,hi=w.lo+(j+1)*span-.006;
    b.block(wallRect(w,lo,hi,.016),base,top-base,p.glass);
    for(const edge of [lo,hi])b.block(wallRect(w,edge-.002,edge+.002,.017),base,top-base,p.glassEdge);
    b.block(wallRect(w,lo,hi,.017),top-.004,.004,p.glassEdge);
  }
}
function walls(l:Level,b:Batch,p:Palette,cap:number,sections:Wall[],skin?:Envelope){
  const roof=l.main&&l.id==='A'&&cap>=l.clear?vault(l):undefined;
  for(const w of sections){
    if(w.guard==='glass'){
      terraceGlass(b,w,Math.min(w.height??l.clear,cap),p);
      continue;
    }
    const parts=roof?wallParts(w,roof.soffit(roof.ridge)):enclosureParts(l,w);
    for(const s of parts){
      let top=Math.min(cap,s.top);
      if(roof&&s.type==='wall'&&s.top>=l.clear){
        top=Math.min(l.clear,roof.soffit(s.bounds.x),roof.soffit(s.bounds.X));
        gable(b,p,roof,s.bounds,Math.max(top,s.bottom),w,skin);
      }
      if(top<=s.bottom)continue;
      if(s.type==='wall')stairPartition(b,w,s.bounds,s.bottom,top,p,skin);
      else b.block(s.bounds,s.bottom,top-s.bottom,paneGlass(p,s.glass));
      if(s.type==='wall' && s.bottom===0){
        const r=s.bounds,edge=.011;
        b.block({x:r.x-edge,y:r.y-edge,X:r.X+edge,Y:r.Y+edge},0,Math.min(top,.077),p.trim);
      }
    }
    const bar=(lo:number,hi:number,t:number,bottom:number,h:number,m:typeof p.coal)=>{
      if(bottom<cap)b.block(wallRect(w,lo,hi,t),bottom,Math.min(h,cap-bottom),m);
    };
    for(const g of w.gaps){
      if(g.leaf&&g.leaf!=='entrance'){
        if(w===welcomeWall&&cap>g.h)continue;
        interiorFrame(b,w,g,l.clear,cap,g.leaf==='concealed'||!skin?p:skin.room);
        continue;
      }
      // A doorless opening added in the plan editor has plain plaster returns.
      if(!g.leaf&&!g.id)continue;
      const frame=g.leaf?undefined:skin?.frame(g);
      const lo=g.at,hi=g.at+g.w,s=sillOf(g),top=s+g.h;
      const jamb=g.leaf==='entrance'?.04:Math.min(frame?frame.style.bar*1.45:.035,g.h/4,g.w/4),mat=g.leaf==='entrance'?p.black:frame?.material??p.coal;
      const panoramic=g.id?.startsWith('Panorama');
      bar(lo,lo+jamb,g.id?.078:w.t+.017,s,g.h,mat);bar(hi-jamb,hi,g.id?.078:w.t+.017,s,g.h,mat);
      bar(lo,hi,g.id?.078:w.t+.017,top-jamb,jamb,mat);
      if(g.leaf==='entrance'){
        bar(lo,hi,w.t+.006,s,.014,p.bronze);
        if(l.id==='G'&&cap>top)porch(b,w,g,p);
      }else if(frame){
        bar(lo,hi,g.slider?.102:.083,s,g.pass||g.slider?.012:Math.min(.032,jamb),mat);
        if(g.slider)bar(lo,hi,.102,top-.040,.040,mat);
        // Use the actual panes, not the opening: a partially open door must stay unobstructed.
        for(const part of parts)if(part.type==='glass'){
          const a=part.bounds[w.axis],z=w.axis==='x'?part.bounds.X:part.bounds.Y;
          if(a<lo-.0001||z>hi+.0001)continue;
          const half=frame.style.bar/2;
          if(a>lo+.001)bar(a-half,a+half,.04,s,g.h,mat);
          if(z<hi-.001)bar(z-half,z+half,.04,s,g.h,mat);
          grille(b,w,a,z,part.bottom,part.top,cap,frame);
        }
      }else if(g.slider){
        bar(lo,hi,.102,s,.012,mat);
        bar(lo,hi,.102,top-.040,.040,mat);
        if(!panoramic){
          const fixed=g.slider.right?hi-g.slider.hi:g.slider.lo-lo,panes=Math.ceil(fixed/1.6);
          for(let j=1;j<=panes;j++){
            const x=g.slider.right?hi-j*fixed/panes:lo+j*fixed/panes;
            bar(x-.011,x+.011,.046,s+.012,g.h-.052,mat);
          }
        }
      }else if(g.id){
        bar(lo,hi,.083,s,g.pass?.012:Math.min(.032,jamb),mat);
        if(g.muntins){
          // Slim black steel glazing bars divide the worktop window into French panes.
          const cols=Math.max(2,Math.round(g.w/.5)),rows=Math.max(3,Math.round(g.h/.54));
          for(let j=1;j<cols;j++){const x=lo+g.w*j/cols;bar(x-.0105,x+.0105,.046,s,g.h,mat);}
          for(let k=1;k<rows;k++){const z=s+g.h*k/rows;bar(lo,hi,.046,z-.0105,.021,mat);}
        }else if(!panoramic&&g.id!==tvTransom&&g.w>=1.40){
          const n=g.pass?1:Math.max(1,Math.floor(g.w/1.26)),step=g.w/(n+1);
          for(let j=1;j<=n;j++){const pos=g.pass?lo+g.w*.46:lo+step*j;bar(pos-.011,pos+.011,.048,s,g.h,mat);}
        }
      }
    }
  }
}
function slidingPanel(wall:Wall,gap:Gap,p:Palette,name:string,skin?:Envelope){
  const {lo,hi,right}=gap.slider!;
  const center=(lo+hi)/2,width=hi-lo,leaf=new Batch();
  const frame=skin?.frame(gap),profile=frame?.material??p.gunmetal;
  leaf.box(center,wall.line-.028,.012,width,.012,gap.h-.052,paneGlass(p,gap.glass));
  for(const edge of [lo,hi])leaf.box(edge,wall.line-.028,.012,frame?.style.bar??.017,.027,gap.h-.052,profile);
  if(frame)grille(leaf,{...wall,line:wall.line-.028},lo,hi,0,gap.h,gap.h,frame,true);
  for(const side of [-1,1]){
    const at=wall.line-.028,handle=right?lo+.04:hi-.04;
    for(const h of [.90,1.27])leaf.rod(handle,at,h,handle,at+side*.044,h,.007,p.gunmetal);
    leaf.rod(handle,at+side*.044,.86,handle,at+side*.044,1.31,.009,p.gunmetal);
  }
  const slider=leaf.finish(name);
  function position(walking:boolean,x:number,y:number){
    const distance=Math.hypot(y-wall.line,Math.max(0,Math.abs(x-center)-width/2));
    const dx=walking?(right?width:-width)*(1-MathUtils.smoothstep(distance,.34,1.28)):0;
    if(slider.position.x===dx)return false;
    slider.position.x=dx;return true;
  }
  return {slider,position};
}
function releaseSection(section:Group){
  section.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  section.clear();
}

export function buildGardenFront(l:Level,p:Palette,initial:Arrangement&GroundOptions&{glazing?:Glazing}={},skin?:Envelope){
  if(!gardenFront(l,'plan').length)return;
  const panels=new Map<Glazing,ReturnType<typeof slidingPanel>>();
  const signatures=new Map<Glazing,string>();
  let selected:Glazing='plan';
  let design:Arrangement&GroundOptions={};
  const signature=(front:Wall[])=>JSON.stringify(front)+(skin?.signature()??'');
  function make(mode:Glazing,cap:number,front=gardenFront(l,mode)){
    const batch=new Batch();
    walls(l,batch,p,cap,front,skin);
    const group=batch.finish(`Garden glazing: ${mode}`);
    if(cap===l.clear){
      signatures.set(mode,signature(front));panels.delete(mode);
    }
    if(cap===l.clear)for(const wall of front){
      const gap=wall.gaps.find(g=>g.slider);
      if(!gap)continue;
      const panel=slidingPanel(wall,gap,p,'Sliding garden panel',skin);
      panels.set(mode,panel);group.add(panel.slider);
    }
    return group;
  }
  function variants(cap:number){
    return {plan:make('plan',cap),gap30:make('gap30',cap),gap10:make('gap10',cap),panorama:make('panorama',cap)};
  }
  const full=variants(l.clear),cut=variants(.99);
  function position(walking:boolean,x:number,y:number){
    return panels.get(selected)?.position(walking,x,y)??false;
  }
  function select(mode:Glazing,cm=worktopSpan.min,d:Arrangement&GroundOptions={}){
    design={furniture:d.furniture,centralTv:d.centralTv??design.centralTv,tvHeight:d.tvHeight,glazingDrop:d.glazingDrop};
    const front=gardenFront(l,mode,cm,design);
    if(signatures.get(mode)!==signature(front)){
      for(const [group,cap] of [[full[mode],l.clear],[cut[mode],.99]] as const){
        const next=make(mode,cap,front);
        separateGlass(next);releaseSection(group);group.add(...next.children);
      }
    }
    selected=mode;
    for(const parts of [full,cut])for(const group of Object.values(parts))group.visible=group===parts[mode];
  }
  function selectTv(centralTv:boolean,tvHeight?:number){
    if(l.central&&(!!design.centralTv!==centralTv||design.tvHeight!==tvHeight))select(selected,undefined,{...design,centralTv,tvHeight});
  }
  select(initial.glazing??'plan',initial.worktopWindow,initial);
  return {full,cut,select,selectTv,position,get slider(){return panels.get(selected)?.slider;}};
}
export function buildSouthPanels(walls:Wall[],p:Palette,skin?:Envelope){
  return walls.flatMap(w=>w.gaps.filter(g=>g.slider).map(g=>slidingPanel(w,g,p,`South slider ${g.id}`,skin)));
}

const glazed=(wall:Wall)=>wall.gaps.some(g=>g.id&&!g.leaf);
// Keep the slot of a solid infill even if the last window in its wall is deleted.
function editableFacades(l:Level,p:Palette,base:Wall[],full:Group,cut:Group,skin?:Envelope){
  const panels:ReturnType<typeof buildSouthPanels>=[];
  const sections=base.flatMap((wall,index)=>{
    if(!glazed(wall))return [];
    const high=new Group(),low=new Group();
    full.add(high);cut.add(low);
    return [{index,high,low,signature:'',panels:buildSouthPanels([],p)}];
  });
  let last:ReturnType<typeof openingEdits>|undefined,lastDrop=0,lastFrame='';
  function select(d:Arrangement&GroundOptions){
    const edits=openingEdits(d),drop=l.id==='G'?d.glazingDrop??0:0;
    const frame=skin?.signature()??'';
    if(edits===last&&drop===lastDrop&&frame===lastFrame)return;
    const effective=permanentWalls(l,d);
    panels.length=0;
    for(const section of sections){
      const wall=effective[section.index],signature=JSON.stringify(wall.gaps)+frame;
      if(signature!==section.signature){
        for(const [parent,cap] of [[section.high,l.clear],[section.low,.99]] as const){
          const batch=new Batch();
          walls(l,batch,p,cap,[wall],skin);
          releaseSection(parent);parent.add(batch.finish(`Opening wall ${l.id}/${section.index}`));
        }
        section.panels=buildSouthPanels([wall],p,skin);
        for(const unit of section.panels)section.high.add(unit.slider);
        separateGlass(section.high);separateGlass(section.low);
        section.signature=signature;
      }
      panels.push(...section.panels);
    }
    last=edits;lastDrop=drop;lastFrame=frame;
  }
  return {panels,select};
}
type StairPalette=Pick<Palette,'pavers'|'concrete'|'stairOak'|'oakFloor'|'stairRail'|'coal'|'plaster'>;
function foldedStep(b:Batch,s:Stair,t:Step,rise:number,p:StairPalette){
  const r=t.r,cap=.027,bottom=soffit(s,t);
  const finish=s===basementFlight&&!byId.G.main&&t===s.steps.at(-1)?p.oakFloor:p.stairOak;
  if(t.triangle){
    b.treadPrism(t.triangle,bottom,t.h-cap-bottom,p.plaster);
    b.treadPrism(t.triangle,t.h-cap,cap,finish);
    const [[x,y],[X,Y]]=t.triangle;
    b.at((x+X)/2,(y+Y)/2,0,Math.atan2(Y-y,X-x)*180/Math.PI,()=>{
      b.box(0,-.009,t.h-rise,Math.hypot(X-x,Y-y),.018,rise,p.stairOak,.001);
    });
    return;
  }
  // A raised landing has a riser facing the incoming flight.
  const [dx,dy]=t.incoming??t.v;
  b.block(r,bottom,t.h-cap-bottom,p.plaster);
  if(!dx&&!dy){b.block(r,t.h-cap,cap,finish);return;}
  const x=(r.x+r.X)/2,y=(r.y+r.Y)/2,w=dx?r.Y-r.y:r.X-r.x,d=dx?r.X-r.x:r.Y-r.y;
  // Use flight-local metres for continuous grain across the tread and riser.
  b.at(0,0,0,Math.atan2(-dx,dy)*180/Math.PI,()=>{
    const u=dy*x-dx*y,v=dx*x+dy*y;
    b.box(u,v-d/2-.008,t.h-rise,w,.018,rise-cap,p.stairOak,.001);
    if(s.lower==='G'&&t===s.steps[0])
      b.box(u-s.railSide*(w/2+.001),v,t.h-rise,.003,d,rise-cap,p.stairOak,.0008);
    b.box(u,v-.011,t.h-cap,w+.005,d+.022,cap,finish,.0025);
  });
}
export function stairsMesh(s:Stair,p:StairPalette,max=Infinity,includeMesh=true){
  const b=new Batch(),low=byId[s.lower].ffl, gap=s.steps[0].h-low;
  if(!s.exterior){
    for(const t of s.steps)if(t.h<=max)foldedStep(b,s,t,gap,p);
    const top=byId[s.upper];
    if(top.main&&top.ffl<=max){
      const [x,y]=s.path.at(-1)!,[dx,dy]=s.steps.at(-1)!.v;
      b.at(x,y,top.ffl-gap,Math.atan2(-dx,dy)*180/Math.PI,()=>{
        b.box(0,-.008,0,s.w,.018,gap,p.stairOak,.001);
      });
    }
    stairCheek(b,s,max,p.plaster,.12,.02);
    if(includeMesh)for(const run of flightGuards(s,max))metalGuard(b,run,p.stairRail,'mesh');
    return b.finish(`${s.lower}-${s.upper} stair`);
  }
  // The separate outside stair keeps its concrete flight and round rail.
  for(const t of s.steps){
    if(t.h>max)continue;
    const r=t.r,x=(r.x+r.X)/2,y=(r.y+r.Y)/2,d=r.Y-r.y,w=r.X-r.x;
    b.box(x,y,t.h-gap-.057,w,d,gap+.032,p.concrete);
    b.box(x-t.v[0]*.004,y-t.v[1]*.004,t.h-.025,w+.008*Math.abs(t.v[0]),d+.008*Math.abs(t.v[1]),.025,p.pavers);
  }
  // Keep the landing ends open. The handrail follows the rise of each straight run.
  for(let k=1;k<s.path.length;k++){
    const a=s.path[k-1],z=s.path[k],dx=Math.sign(z[0]-a[0]),dy=Math.sign(z[1]-a[1]);
    const run=s.steps.filter(t=>t.v[0]===dx && t.v[1]===dy&&t.h<=max);
    if(!run.length)continue;
    const first=run[0],last=run[run.length-1];
    const end=(t:typeof first,sign:number):Pt=>[(t.r.x+t.r.X)/2+dx*sign*(t.r.X-t.r.x)/2,(t.r.y+t.r.Y)/2+dy*sign*(t.r.Y-t.r.y)/2];
    const lowEnd=end(first,-1),highEnd=end(last,1);
    b.slope(...lowEnd,first.h-gap-.078,...highEnd,last.h-.078,s.w-.018,.16,p.concrete);
    const ctr=(t:typeof first):Pt=>[(t.r.x+t.r.X)/2-s.railSide*dy*(s.w/2-.030),(t.r.y+t.r.Y)/2+s.railSide*dx*(s.w/2-.030)];
    for(const [j,t] of run.entries())if(j%3===0 || j===run.length-1){
      const [x,y]=ctr(t);b.rod(x,y,t.h,x,y,t.h+.87,.012,p.coal);
    }
    const [x,y]=ctr(first),[X,Y]=ctr(last);b.rod(x,y,first.h+.87,X,Y,last.h+.87,.027,p.coal);
  }
  return b.finish(`${s.lower}-${s.upper} stair`);
}
export function landingRails(l:Level,p:Palette){
  if(!landingGuards[l.id].length)return;
  const posts=stairs.flatMap(s=>flightLines(s).flat()).filter(q=>Math.abs(q[2]-l.ffl)<.001);
  const joined=([x,y]:number[])=>posts.some(q=>Math.hypot(x-q[0],y-q[1])<.001);
  const rails=buildGuards(landingGuards[l.id].map(r=>{
    const line=landingLine(r);
    return {line,side:0,joinedStart:joined(line[0]),joinedEnd:joined(line[1])};
  }),p);
  for(const g of Object.values(rails.groups))g.position.set(-l.offset[0],0,l.offset[1]);
  return rails;
}
function buildFloor(l:Level,p:Palette,paints?:StylePaints,skin?:Envelope){
  const floor=new Batch(),all=l.openBelow?floorTiles(l):floors.get(l.id)!;
  // The rear garden is a separate model, rebuilt when another layout is chosen.
  const surfaces=l.id==='G'?tiles([...all,...yardGrounds.map(r=>({r,finish:null}))]):all;
  for(const t of surfaces){
    if(t.finish==='grate'){
      const r=t.r;floor.box(r.x+.019,(r.y+r.Y)/2,-.067,.035,r.Y-r.y,.064,p.steel);
      for(let x=Math.ceil(r.x/.069)*.069;x<r.X;x+=.069)floor.box(x,(r.y+r.Y)/2,-.06,.018,r.Y-r.y,.060,p.steel);
    }
  }
  const openings=stairs.filter(s=>s.upper===l.id&&!s.exterior).flatMap(s=>s.holes);
  const rim=(u:number,v:number)=>{
    if(l.openBelow&&inside(l.openBelow,u,v))return v===bridgeDeck.Y?p.black:p.plaster;
    const x=u+l.offset[0],y=v+l.offset[1];
    if(openings.some(r=>x>=r.x-.00001&&x<=r.X+.00001&&y>=r.y-.00001&&y<=r.Y+.00001))return p.plaster;
    return skin?.onEdge(u,v)?skin.slab:p.concrete;
  };
  floor.plates(surfaces.flatMap(({r,finish})=>{
    if(finish==='grate')return [];
    const mat=p[finish],interior=finish==='oakFloor'||finish==='limestone'||finish==='stairOak'||
      finish==='concrete'&&indoors(l,(r.x+r.X)/2,(r.y+r.Y)/2);
    return [{r,mat:paints&&interior?paints.bind(mat,'floor',l.id):mat}];
  }),-.195,0,p.concrete,rim);
  if(l.openBelow){
    const {x,X,Y}=bridgeDeck;
    floor.box((x+X)/2,Y+.006,-.038,X-x,.012,.038,paints?.bind(p.stairOak,'floor',l.id)??p.stairOak,.002);
  }
  return floor.finish(l.openBelow?'Oak bedroom bridge and floors':'Finish floors');
}
function buildCeiling(l:Level,p:Palette,mode:Ceiling,skin?:Envelope){
  const roof=new Batch();
  downlights(l,roof,p,mode);
  if(l.id==='A'){
    tiledVault(roof,l,p,skin);
    return roof.finish('Clay tile roof and exposed white timber vault');
  }
  const next=({B:'G',G:'F',F:'A'} as const)[l.id];
  const ceilingTop=byId[next].ffl-l.ffl-.195;
  const plan=buildCeilingSlab(l,roof,p,ceilingTop,mode,skin);
  buildCurtains(l,roof,p,plan);
  if(l.openAbove){
    // The recessed north entrance is outdoors. Keep its canopy below the high window.
    const porch=l.walls.find(w=>w.gaps.some(g=>g.id==='G02'&&g.leaf==='entrance'));
    if(porch)roof.block({x:porch.lo-porch.t,X:porch.hi+porch.t,y:porch.line-porch.t/2,Y:l.openAbove.Y},
      l.clear,byId.F.ffl-l.ffl-l.clear,p.roof);
  }
  return roof.finish(l.openAbove?'Double-height ceiling':'Ceiling and roof');
}
function looseModel(i:Item,p:Palette,clear:number,name:string,sofa?:Seat['sofa']){
  const b=new Batch();
  furnish(b,{...i,x:0,y:0,a:0},p,clear,sofa);
  const model=b.finish(name);
  placeFurniture(model,i);
  return model;
}
function buildSouthSeating(p:Palette,clear:number,style:ArmchairStyle,nodes:Map<Item,Group>,sofa?:Seat['sofa']){
  const group=new Group();group.name='South living room';
  const chairs=southSeating.filter(i=>i.k==='entryArmchair');
  const pair=buildArmchairs(chairs,p,style);
  chairs.forEach((i,j)=>nodes.set(i,pair.roots[j]));
  for(const i of southSeating)if(i.k!=='entryArmchair'){
    const model=looseModel(i,p,clear,`South living room: ${i.k}`,sofa);
    nodes.set(i,model);group.add(model);
  }
  group.add(pair.group);
  function select(cm:number,chairs:ArmchairStyle){
    group.position.x=cm/100;
    pair.select(chairs);
  }
  select(defaultSetback,style);
  return {group,select};
}
function buildNorthSeating(l:Level,p:Palette,style:ArmchairStyle,design:LivingDesign,nodes:Map<Item,Group>,sofa?:Seat['sofa']){
  const room=livingRoom(l,defaultLiving),group=new Group();
  const armchairs=buildArmchairs(room.chairs,p,style);
  room.chairs.forEach((i,j)=>nodes.set(i,armchairs.roots[j]));
  group.add(armchairs.group);
  // Keep the geometry in local coordinates so spacing and layout changes only move the pieces.
  const parts=(['sofa','rug','table'] as const).map(key=>{
    const model=looseModel(room[key],p,l.clear,`North living room: ${key}`,sofa);
    nodes.set(room[key],model);
    group.add(model);
    return {key,model};
  });
  function select(next:LivingDesign){
    const positions=livingRoom(l,next);
    for(const {key,model} of parts)placeFurniture(model,positions[key]);
    armchairs.place(positions.chairs);
  }
  select(design);
  return {group,armchairs,select};
}
function buildCentralWall(l:Level,p:Palette,mode:Ceiling,paints?:StylePaints){
  const group=new Group(),lights=new Group(),i=centralHearth;
  group.name='Central TV & fireplace';
  lights.name='Central fireplace spots';
  function fitLights(ceiling:Ceiling){
    const pair=new Batch();
    centralFittings(l,pair,p,ceiling);
    releaseSection(lights);lights.add(...pair.finish(lights.name).children);
  }
  fitLights(mode);
  let top=0,surround:ReturnType<typeof buildTvWall>|undefined;
  function select(visible:boolean,finish:TvWall,cm?:number){
    group.visible=lights.visible=visible;
    if(!visible)return;
    const h=tvTop(l,cm);
    if(!surround||top!==h){
      releaseSection(group);
      const unit=new Batch();
      furnish(unit,i,p,h);
      surround=buildTvWall(i,h,p);
      group.add(unit.finish('Screen and hearth'),surround.group);
      separateGlass(group);
      top=h;
    }
    surround.select(finish,paints?.tvWall('T'));
  }
  return {group,lights,select,fitLights};
}
function buildWestSide(l:Level,p:Palette,full:Group,cut:Group,group:Group,skin?:Envelope){
  const westPartition=westWallFor(l),westRim=westRimFor(l);
  const panel=(parent:Group,height:number)=>{
    const b=new Batch();walls(l,b,p,height,[westPartition],skin);
    const wall=b.finish('West stair wall');parent.add(wall);return wall;
  };
  const panels=[panel(full,10),panel(cut,.99)];
  const rim=buildGuards([{line:landingLine(westRim),side:0}],p);
  const run=buildGuards([{line:westFlight,steps:gardenUp.steps,side:0}],p);
  const edge=new Group(),returning=new Group();
  edge.add(...Object.values(rim.groups));group.add(edge);
  returning.add(...Object.values(run.groups));returning.position.y=-l.ffl;full.add(returning);
  return {panels,select(open:boolean,railing:Railing){
    for(const wall of panels)wall.visible=!open;
    edge.visible=returning.visible=open;
    rim.select(railing);run.select(railing);
  }};
}
export function buildLevel(l:Level,p:Palette,style:ArmchairStyle='upholstered',design:EntryDesign&Arrangement&GroundOptions&Partial<PergolaDesign&LivingDesign>&{glazing?:Glazing}=defaultEntry,paints?:StylePaints){
  const shell=new Batch(),short=new Batch(),decor=new Batch(),outside=new Batch();
  const nodes=new Map<Item,Group>();
  const skin=paints&&envelope(l,p,paints);
  const upholstery=paints?{...p,whiteLinen:paints.bind(p.whiteLinen,'seating',l.id),sand:paints.bind(p.sand,'seating',l.id),
    rose:paints.bind(p.rose,'seating',l.id),sling:paints.bind(p.sling,'seating',l.id)}:p;
  const seat=selected(paints?.book??{},'seating',l.id);
  style=seat?.chair??style;
  const loft=l.main&&l.id==='A'?vault(l):undefined;
  const fitMedia=new Map<Item,(pose:Item)=>void>();
  const shared=layouts.bridge[l.id],permanent=permanentWalls(shared);
  const fixed=permanent.filter(w=>!glazed(w));
  walls(l,shell,p,10,fixed,skin);walls(l,short,p,.99,fixed,skin);
  const seats=l.items.filter(i=>i.k==='entryArmchair'&&!southSeating.includes(i));
  for(const i of shared.items){
    // Fittings removed in the plan editor are omitted; loose pieces hide when arranged.
    if(i.deleted&&!movable(i))continue;
    if('mountCm' in i&&i.k!=='outlet')continue;
    if(northEntry(l,i)||northSeat(l,i))continue;
    if(southSeating.includes(i)||i.k==='entryArmchair'||(l.id==='G'&&(i.k==='island'||i.k==='kitchen'||(i.k==='fridge'&&i.fit==='tower'))))continue;
    const finishes=i.k==='sofa'||i.k==='lounge'||i.k==='armchair'?upholstery:p;
    if(loft&&i.k==='media'&&movable(i)){
      const unit=atticMedia(i,l.clear,p);
      const fit=(pose:Item)=>unit.fit(loft.cabinetHeight(footprint(pose))/(pose.editScale??1));
      fitMedia.set(i,fit);fit(i);
      placeFurniture(unit.group,i);nodes.set(i,unit.group);
    }else if(movable(i)||i.k==='sofa')nodes.set(i,looseModel(i,finishes,l.clear,`${l.id}: ${i.k}`,seat?.sofa));
    else furnish(patioItems.includes(i)?outside:decor,i,finishes,l.clear);
  }
  const group=new Group(), full=shell.finish('Full-height walls'),cut=short.finish('Section at 0.99 m'),ceiling=new Group(), furniture=decor.finish('Interiors');
  let ceilingMode:Ceiling=design;
  const floor=buildFloor(l,p,paints,skin),roof=buildCeiling(l,p,ceilingMode,skin);
  // Visible from upstairs too, even when indoor furniture is culled.
  const patio=outside.finish('Poolside seating and outdoor kitchen');
  if(l.id==='G')group.add(patio);
  for(const [source,node] of nodes)(patioItems.includes(source)?patio:furniture).add(node);
  ceiling.add(roof);
  const landing=landingRails(l,p);
  if(landing)group.add(...Object.values(landing.groups));
  const living=sideLiving(l)?buildNorthSeating(l,upholstery,style,{...defaultLiving,...design},nodes,seat?.sofa):undefined;
  // Armchairs outside the north seating preset, including plan editor copies.
  const loose=living?seats.filter(i=>!northSeat(l,i)):seats;
  const extra=loose.length?buildArmchairs(loose,upholstery,style):undefined;
  if(extra){
    loose.forEach((i,j)=>nodes.set(i,extra.roots[j]));
    furniture.add(extra.group);
  }
  if(living)furniture.add(living.group);
  const armchairs=living&&extra?{...living.armchairs,select:(chairs:ArmchairStyle)=>{living.armchairs.select(chairs);extra.select(chairs);}}:living?.armchairs??extra;
  let kitchen=buildGardenKitchen(l,p,nodes,paints);
  const gardenWall=buildGardenFront(l,p,design,skin);
  if(kitchen)furniture.add(kitchen.group);
  if(gardenWall){
    full.add(...Object.values(gardenWall.full));
    cut.add(...Object.values(gardenWall.cut));
  }
  const facades=editableFacades(shared,p,permanent,full,cut,skin),southPanels=facades.panels;
  facades.select(design);
  const dining=l.id==='G'?buildSouthDining(p,l.clear):undefined;
  if(dining)furniture.add(dining.group);
  const northDining=l.id==='G'?buildNorthDining(p,l.sketch||l.main):undefined;
  if(northDining)furniture.add(northDining.group);
  const seating=l.id==='G'?buildSouthSeating(upholstery,l.clear,style,nodes,seat?.sofa):undefined;
  if(seating)furniture.add(seating.group);
  const central=l.central?buildCentralWall(l,p,ceilingMode,paints):undefined;
  if(central){furniture.add(central.group);ceiling.add(central.lights);}
  const surrounds=l.items.filter(i=>i.k==='media'&&i.style===1&&!i.deleted).map(i=>{
    const tv=buildTvWall(i,l.clear,p,i===southHearth?1.20:0);
    furniture.add(tv.group);
    return {tv,south:i===southHearth};
  });
  const west=hasWestWall(l)?buildWestSide(l,p,full,cut,group,skin):undefined;
  const stairFaces=[...full.children,...cut.children,...(west?.panels.flatMap(q=>q.children)??[])].filter((o):o is Mesh=>o instanceof Mesh&&o.material===p.exposedConcrete);
  function selectWalls(tvWall:TvWall,stairWall:StairWall,southTv:TvWall='concrete',centralTv=false,openWest=false,railing:Railing='mesh',tvHeight?:number){
    gardenWall?.selectTv(centralTv,tvHeight);
    central?.select(centralTv,tvWall,tvHeight);
    west?.select(openWest,railing);
    for(const {tv,south} of surrounds)tv.select(south?southTv:tvWall,paints?.tvWall(south?'S':'T'));
    for(const face of stairFaces)face.material=stairWall==='concrete'?p.exposedConcrete:skin?.inner??p.plaster;
  }
  selectWalls('original','plaster','concrete',design.centralTv,design.openWest,undefined,design.tvHeight);
  group.add(floor,full,cut,ceiling,furniture);group.position.set(l.offset[0],l.ffl,-l.offset[1]);
  cut.visible=false;group.name=l.name;
  const officeOnly:Group[]=[],bridgeOnly:Group[]=[];
  const hinged=new Group(),officeLeaf=new Group();
  full.add(hinged,officeLeaf);officeOnly.push(officeLeaf);
  const wing=l.id==='B'?'B':'S';
  const doors:ReturnType<typeof buildDoors>=[];
  let ordinary=0;
  function fitDoors(){
    const book=paints?.book??{},entry=selected(book,'entry',wing);
    const next=buildDoors({...l,walls:l.walls.filter(w=>w!==welcomeWall&&!isFrontWall(l,w))},p,skin&&{
      room:skin.room,profile:selected(book,'doors',l.id)?.profile,
      entry:entry&&paints?{style:entry.style,steel:p.steel,material:paints.bind(p.charredOak,'entry',wing),satin:p.frosted}:undefined,
    });
    releaseSection(hinged);releaseSection(officeLeaf);
    doors.splice(0,ordinary,...next);ordinary=next.length;
    for(const door of next)for(const pivot of door.pivots)(door.kind==='belgian'?officeLeaf:hinged).add(pivot.mesh);
    separateGlass(hinged);separateGlass(officeLeaf);
  }
  fitDoors();
  let entry:ReturnType<typeof buildEntry>|undefined;
  function selectEntry(design:EntryDesign){
    if(l.id!=='G')return;
    const next=buildEntry(l,p,design);
    if(entry){
      if(entry.door)doors.splice(doors.indexOf(entry.door),1);
      entry.dispose();
    }
    entry=next;
    furniture.add(entry.storage);full.add(entry.frame);
    if(entry.door)doors.push(entry.door);
  }
  selectEntry(design);
  // The front door wall is rebuilt with its door, like the entry storage.
  let front:ReturnType<typeof buildFrontEntrance>;
  let frontKey='';
  const frontSignature=(d:FrontDoorDesign&Arrangement&GroundOptions)=>
    JSON.stringify(frontEntrance(shared,d)?.wall.gaps??[])+(skin?.signature()??'')+(paints?.book.entry?.N??'');
  function selectDoor(d:FrontDoorDesign&Arrangement&GroundOptions,colorOnly=false){
    const option=selected(paints?.book??{},'entry','N');
    const effective=option?{...d,doorColor:option.tone,doorStyle:option.style}:d;
    if(colorOnly&&front){front.paint(effective.doorColor);return;}
    frontKey=frontSignature(d);
    const next=buildFrontEntrance(shared,p,effective,(b,cap,ws)=>walls(l,b,p,cap,ws,skin));
    if(front){
      doors.splice(doors.indexOf(front.door),1);
      front.dispose();
    }
    front=next;
    if(front){full.add(front.full);cut.add(front.cut);doors.push(front.door);}
  }
  selectDoor({...defaultFrontDoor,...design});
  function selectOpenings(d:FrontDoorDesign&Arrangement&GroundOptions){
    facades.select(d);
    if(front&&frontKey!==frontSignature(d))selectDoor(d);
  }
  let pergola:ReturnType<typeof buildPergola>|undefined,uncovered=false;
  function selectPergola(d:PergolaDesign,tintOnly=false){
    if(l.id!=='G')return;
    if(tintOnly&&pergola){pergola.colors(d);return;}
    const next=d.pergola?buildPergola(p,d,l.clear):undefined;
    pergola?.dispose();pergola=next;
    if(pergola){group.add(pergola.group);pergola.open(uncovered);}
  }
  /** Lift the roof infill to look at the terrace from above. */
  function openPergola(open:boolean){uncovered=open;pergola?.open(open);}
  if(design.pergola)selectPergola({...defaultPergola,...design});
  const guard=l.id==='F'?buildGuards([{line:landingLine(bridgeGuard),side:0}],p):undefined;
  const openRoof=l.id==='G'?buildCeiling(shared,p,ceilingMode,skin):undefined;
  if(guard){
    // The office front can be removed or reshaped in the plan editor.
    const front=new Batch(),section=new Batch(),office=l.walls.includes(officeFront)?[officeFront]:[];
    walls(l,front,p,10,office,skin);walls(l,section,p,.99,office,skin);
    const work=new Group();work.name='Office desks';
    for(const i of officeDesks){
      const desk=looseModel(i,p,l.clear,'Office desk');
      nodes.set(i,desk);work.add(desk);
    }
    const screen=front.finish('Office glazing'),low=section.finish('Office section');
    full.add(screen);cut.add(low);furniture.add(work);
    const span=buildFloor(shared,p,paints,skin);
    span.add(...Object.values(guard.groups));group.add(span);
    officeOnly.push(floor,screen,low,work);bridgeOnly.push(span);
  }else if(openRoof){
    ceiling.add(openRoof);officeOnly.push(roof);bridgeOnly.push(openRoof);
  }
  function selectOffice(layout:OfficeLayout,railing:Railing){
    for(const part of officeOnly)part.visible=layout==='office';
    for(const part of bridgeOnly)part.visible=layout==='bridge';
    guard?.select(railing);
  }
  selectOffice('office','mesh');
  if(dining)dining.group.userData.furniture=southSet;
  if(northDining)northDining.group.userData.furniture=northSet;
  const pendants:Group[]=[];
  function indexFurniture(){
    for(const [source,node] of nodes)if(movable(source))node.userData.furniture=pieceKey(l,source);
    pendants.length=0;
    furniture.traverse(o=>{if(o instanceof Group&&o.userData.suspended)pendants.push(o);});
  }
  indexFurniture();
  function selectStyles(before:Styles,d:FrontDoorDesign&Arrangement&GroundOptions){
    if(!paints)return;
    const after=paints.book;
    selectOpenings(d);
    if(selected(before,'doors',l.id)?.profile!==selected(after,'doors',l.id)?.profile||
      (l.id==='G'||l.id==='B')&&selected(before,'entry',wing)?.style!==selected(after,'entry',wing)?.style)fitDoors();
    const sofa=selected(after,'seating',l.id)?.sofa;
    if(sofa!==selected(before,'seating',l.id)?.sofa){
      // Keep the original pivot, its saved transform and the furniture pick key.
      for(const [i,node] of nodes)if(i.k==='sofa'){
        const next=looseModel(i,upholstery,l.clear,node.name,sofa);
        separateGlass(next);releaseSection(node);node.add(...next.children);
      }
    }
    if(kitchen&&(['N','S'] as const).some(w=>
      (selected(before,'kitchen',w)?.profile??'slab')!==(selected(after,'kitchen',w)?.profile??'slab'))){
      kitchen.group.removeFromParent();releaseSection(kitchen.group);
      kitchen=buildGardenKitchen(l,p,nodes,paints);
      if(kitchen){separateGlass(kitchen.group);furniture.add(kitchen.group);}
      indexFurniture();
    }
  }
  function fitPendants(){
    const {dropAt}=ceilingPlan(l,ceilingMode);
    for(const light of pendants){
      light.updateWorldMatrix(true,false);
      const e=light.matrixWorld.elements,scale=light.parent!.matrixWorld.elements[5];
      const drop=dropAt([e[12]-l.offset[0],-e[14]-l.offset[1]]);
      // Island/table scale and position may change; keep the canopy on the finished ceiling.
      light.position.y=(l.clear-drop)/scale-l.clear;
    }
  }
  fitPendants();
  function selectCeiling(mode:Ceiling){
    if(!openRoof)return;
    ceilingMode=mode;
    // Preserve the groups toggled by selectOffice and the separate cinema and fireplace fixtures.
    for(const [parent,level] of [[roof,l],[openRoof,shared]] as const){
      const next=buildCeiling(level,p,mode,skin);
      releaseSection(parent);parent.add(...next.children);
    }
    central?.fitLights(mode);
    fitPendants();
  }
  function arrange(d:Setup){
    const positions=withFurniture(l,d);
    const dx=(d.southSetback??defaultSetback)/100;
    if(seating)seating.group.position.x=dx;
    l.items.forEach((source,j)=>{
      const node=nodes.get(source);
      if(!node||source.k==='island'&&source.fit==='oak')return; // kitchen.place includes the cabinet offset
      placeFurniture(node,positions[j]);
      fitMedia.get(source)?.(positions[j]);
      if(southSeating.includes(source))node.position.x-=dx;
    });
    if(dining)placeFurniture(dining.group,southTable(d));
    northDining?.select(northDiningAt(d));
    kitchen?.place(d);
    fitPendants();
  }
  return {group,full,cut,ceiling,furniture,doors,armchairs,get kitchen(){return kitchen;},dining,northDining,seating,living,gardenWall,southPanels,landing,selectWalls,selectOffice,selectCeiling,selectEntry,selectDoor,selectOpenings,selectStyles,selectPergola,openPergola,arrange};
}
export function buildFlight(s:Stair,p:Palette,max=Infinity){
  const original=stairsMesh(s,p,max,false);
  if(s.exterior)return {group:original};
  const group=new Group(),steel=steelStairs(s,p,max),rails=buildGuards(flightGuards(s,max),p);
  group.name=`${s.lower}-${s.upper} stair options`;
  group.add(original,steel,...Object.values(rails.groups));
  function select(style:StairStyle,railing:Railing){
    original.visible=style==='original';steel.visible=style==='steel';
    rails.select(railing);
  }
  select('original','mesh');
  return {group,select};
}
export function buildStairs(p:Palette,paints?:StylePaints){
  return stairs.map(s=>{
    const finishes=paints&&!s.exterior?{...p,stairOak:paints.bind(p.stairOak,'stairs',s.lower),oakFloor:paints.bind(p.oakFloor,'stairs',s.lower)}:p;
    return {s,full:buildFlight(s,finishes),cut:buildFlight(s,finishes,byId[s.lower].ffl+.99)};
  });
}
