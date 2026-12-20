import { useEffect,useLayoutEffect,useRef,useState } from 'react';
import type { PointerEvent as ReactPointerEvent,ReactNode } from 'react';
import { Armchair,ArrowLeftRight,Box,Check,Copy,Focus,History,LampCeiling,Layers,Leaf,Magnet,Minus,MousePointer2,PenLine,Plus,Redo2,RotateCcw,RotateCw,Scan,Trash2,Undo2 } from 'lucide-react';
import { DeviceMarks,Drawing } from './PlanView';
import { NorthDiningMark } from './DiningPanel';
import { layouts,levels } from './levels';
import type { Id,Item,Level,Pt,Rect } from './plan';
import { footprint,installed,inside,placedPoint,sillOf,wallRect } from './plan';
import type { State } from './engine';
import { ceilingSupport,stairs,type Stair } from './navigation';
import { catalog,catalogIds,isCatalogId,mountRange,outletPose,type CatalogId } from './catalog';
import { presetHeight,visibleWalls } from './gardenDesign';
import { anchorNames,stairKey } from './stairEdits';
import { addWall,changeNewItem,currentEdits,homeItem,resetEntry,structureRevision,validModelEdits } from './structure';
import type { Anchor,GapRef,ItemRef,ModelEdits,SlabKind,SlabRef,WallRef } from './structure';
import { NumberField } from './ElementControls';
import { claimTouches } from './furnitureDrag';
import { changePose,groundWing,moves,northDiningAt,northSet,pieceKey,replaceMoves,southSet,southTable,turnAngle,withFurniture } from './furniture';
import type { Offset,Variations } from './furniture';
import { withEastKitchen } from './eastKitchen';
import type { DesignState } from './modelHistory';
import type { PlanVersion } from './planVersions';
import {
  addCatalogItem,addFloor,alignLine,box,canCopy,cm,copyItem,deleteGap,deleteItem,deleteWall,drawnWall,editGap,editItem,editSlab,editStair,editWall,
  elementsOf,findGap,findItem,findSlab,findWall,followers,gapBox,gapKind,gapName,gapWarning,itemName,levelStairs,managed,moveWall,
  newOpening,pruneFurniture,restoreItem,slabNames,snap,snapPoint,stairRect,wallBox,type Follower,type Selection,
} from './cadEdit';
import './planEditor.css';

type Frame={center:Pt;size:Pt};
const frames:Record<Id,Frame>={
  B:{center:[6.6,8.8],size:[16,19.5]},G:{center:[6.4,8.2],size:[17,20.5]},
  F:{center:[6.4,8.1],size:[15.5,19]},A:{center:[6.2,5.6],size:[15.5,19.5]},
};
const tag=(id:Id)=>({B:'B1',G:'G',F:'01',A:'02'})[id];
const steps=[{label:'1 cm',value:.01},{label:'5 cm',value:.05},{label:'10 cm',value:.10},{label:'Off',value:0}];
const arrows:Record<string,Pt>={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
type Tool='select'|'wall'|'floor'|'place';
type Handle='move'|'lo'|'hi'|'rotate'|'w'|'d'|'x'|'X'|'y'|'Y'|'gapLo'|'gapHi';
interface Origin {
  x:number;y:number;a:number;w:number;d:number;lo:number;hi:number;line:number;at:number;gw:number;
  // Where the piece is drawn: layouts and presets place it relative to the plan.
  sx:number;sy:number;sa:number;scale:number;rect?:Rect;offset?:Offset;book?:Variations;
}
interface Drag {pointer:number;sel:Selection;handle:Handle;start:Pt;before:DesignState;moved:boolean;follow?:Follower[];o:Origin}
export interface CommitOptions {preview?:boolean;before?:DesignState}
interface Props {
  design:State;initialId:Id;hasTour:boolean;
  commit:(next:DesignState,note:string,options?:CommitOptions)=>string;
  undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;undoNote?:string;redoNote?:string;
  versions:PlanVersion[];restore:(v:PlanVersion)=>void;planName?:string;saveNote:string;
  close:()=>void;plansButton?:ReactNode;
}
// Editing a layout offset from Original starts Layout A, like the Furniture editor.
const layoutBook=(f:Variations):Variations=>f.active==='original'?{...f,active:'A'}:f;

export function PlanEditor({design,initialId,hasTour,commit,undo,redo,canUndo,canRedo,undoNote,redoNote,versions,restore,planName,saveNote,close,plansButton}:Props){
  const [id,setId]=useState<Id>(initialId);
  const [frame,setFrame]=useState<Frame>(frames[initialId]);
  const [sel,setSel]=useState<Selection|null>(null);
  const [tool,setTool]=useState<Tool>('select');
  const [step,setStep]=useState(.05);
  const [floorKind,setFloorKind]=useState<SlabKind>('floor');
  const [notice,setNotice]=useState({text:'',bad:false});
  const [panel,setPanel]=useState<'properties'|'catalog'|'versions'>('properties');
  const [product,setProduct]=useState<CatalogId>('downlight');
  const [draft,setDraft]=useState<{a:Pt;b:Pt}|null>(null);
  const [cursor,setCursor]=useState<Pt|null>(null);
  const map=useRef<SVGGElement>(null),svg=useRef<SVGSVGElement>(null);
  // Gestures live in refs: pointerup and lostpointercapture arrive back to back.
  const drag=useRef<Drag|null>(null),drawing=useRef<{pointer:number;a:Pt;b:Pt}|null>(null);
  const pan=useRef<{pointer:number;x:number;y:number;scale:number;frame:Frame;tap?:Selection}|null>(null);
  const lastPoint=useRef<Pt|null>(null);
  const level:Level=layouts[design.office][id];
  const rev=structureRevision();
  const doc=currentEdits();
  const elements=elementsOf(level),flights=levelStairs(level,stairs);
  const shownList=withEastKitchen(level,design,withFurniture(level,design));
  const shown=new Map(level.items.map((i,j)=>[i,shownList[j]]));
  const [[cx,cy],[width,height]]=[frame.center,frame.size];
  const unit=width/100,tolerance=width/90;

  useLayoutEffect(()=>{
    const surface=svg.current;
    if(surface)return claimTouches(surface);
  },[]);
  function status(text='',bad=false){setNotice({text,bad});}
  function apply(model:ModelEdits,note:string,furniture:Variations=design.furniture,options:CommitOptions={}){
    const reject=(why:string)=>{
      if(options.before)commit(options.before,'',{preview:true});
      status(why,true);return false;
    };
    if(model.newItems!==doc.newItems&&model.newItems){
      for(const n of model.newItems){
        if(n.level!==id||doc.newItems?.includes(n)||!isCatalogId(n.from))continue;
        const piece=catalog[n.from].piece;
        if(!installed(piece))continue;
        const range=mountRange(piece);
        if(range&&n.mountCm!==undefined&&(!Number.isInteger(n.mountCm)||n.mountCm<range.min||n.mountCm>range.max))
          return reject(`${range.label}: choose ${range.min}–${range.max} whole cm.`);
        if(piece.k==='outlet'){
          const pose=outletPose(level,visibleWalls(level,design.glazing,design),n.x,n.y,n.mountCm??piece.mountCm);
          if(!pose)return reject('Place the outlet beside a solid wall at this height.');
          model=changeNewItem(model,n.id,pose);
        }else if(!ceilingSupport(level).some(r=>piece.k==='gypsum'?
          n.x+n.w/2>r.x&&n.x-n.w/2<r.X&&n.y+n.d/2>r.y&&n.y-n.d/2<r.Y:inside(r,n.x,n.y)))
          return reject('Choose a point under the ceiling, away from openings and stairs.');
      }
      if(!validModelEdits(model))return reject('The dimensions, position or number of objects exceed the plan limits.');
    }
    const problem=commit({model,furniture},note,options);
    if(problem){status(problem,true);return false;}
    if(!options.preview){
      const warning=elementsOf(level).walls.map(r=>gapWarning(r.wall)).find(Boolean);
      status(warning?`${note}. ${warning}`:note,!!warning);
    }
    return true;
  }

  // ---------- Selection ----------
  const wallSel=sel?.kind==='wall'?elements.walls.find(r=>r.key===sel.key):undefined;
  const gapSel=sel?.kind==='gap'?elements.gaps.find(r=>r.key===sel.key):undefined;
  const itemSel=sel?.kind==='item'?elements.items.find(r=>r.key===sel.key):undefined;
  const slabSel=sel?.kind==='slab'?elements.slabs.find(r=>r.key===sel.key):undefined;
  const stairSel=sel?.kind==='stair'?flights.find(s=>stairKey(s)===sel.key):undefined;
  const setKey=sel?.kind==='set'?sel.key:undefined;
  const lock=sel?managed(level,sel):'';
  const looks=(r:ItemRef)=>shown.get(r.item)??r.item;
  // Readable, unique names: the wing on the ground floor, then a number.
  const names=new Map<string,string>();
  {
    const base=elements.items.map(r=>{
      const p=r.added?r.item:homeItem(r.item);
      const from=r.added&&doc.newItems?.find(n=>n.id===r.key)?.from;
      const product=from&&isCatalogId(from)?catalog[from].name:undefined,label=product??itemName(r.item);
      return {r,product,name:level.id==='G'?`${label} · ${groundWing(p)}`:label};
    });
    const counts=new Map<string,number>(),seen=new Map<string,number>();
    for(const {name} of base)counts.set(name,(counts.get(name)??0)+1);
    for(const {r,name,product} of base){
      const n=(seen.get(name)??0)+1;seen.set(name,n);
      names.set(r.key,`${name}${counts.get(name)!>1?` ${n}`:''}${r.added&&!product?' (copy)':''}`);
    }
  }
  const nameOf=(r:ItemRef)=>names.get(r.key)??itemName(r.item);
  const objects=elements.items.filter(r=>!looks(r).deleted).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
  const removed=elements.items.filter(r=>r.item.deleted&&!r.added);
  const north=level.id==='G'?northDiningAt(design):undefined,south=level.id==='G'?southTable(design):undefined;
  const sets:[string,Pt][]=[];
  if(north&&!north.northDeleted)sets.push([northSet,north.northTable]);
  if(south&&!south.deleted)sets.push([southSet,[south.x,south.y]]);

  function select(next:Selection|null){
    setSel(next);setPanel('properties');
    const problem=next?managed(level,next):'';
    status(problem,!!problem);
  }
  function focusOn([x,y]:Pt,size=4.5){setFrame({center:[x,y],size:[Math.max(size,4),Math.max(size,4)*height/width]});}
  function zoom(sign:-1|1,at?:Pt){
    const factor=Math.max(2/width,Math.min(60/width,1.25**-sign));
    const [x,y]=at??[cx,cy];
    setFrame({center:[x+(cx-x)*factor,y+(cy-y)*factor],size:[width*factor,height*factor]});
  }
  function go(next:Id){
    cancel();setId(next);setSel(null);setFrame(frames[next]);status();
    if(tool==='place')setTool('select');
  }
  function changeTool(next:Tool){
    cancel();setTool(next);setSel(null);status();
  }

  // ---------- Pointer ----------
  function toPlan(x:number,y:number):Pt|undefined{
    const m=map.current?.getScreenCTM();if(!m)return;
    const p=new DOMPoint(x,y).matrixTransform(m.inverse());return [p.x,p.y];
  }
  function pick(target:EventTarget):{sel:Selection;handle:Handle}|undefined{
    const hit=target instanceof Element?target.closest('[data-cad]'):null;
    if(!hit)return;
    const [kind,key]=hit.getAttribute('data-cad')!.split('|') as [Selection['kind'],string];
    return {sel:{kind,key},handle:(hit.getAttribute('data-handle')??'move') as Handle};
  }
  function down(e:ReactPointerEvent<SVGSVGElement>){
    if(!e.isPrimary||e.button!==0&&e.button!==1||drag.current||pan.current||drawing.current)return;
    const at=toPlan(e.clientX,e.clientY),m=map.current?.getScreenCTM();if(!at||!m)return;
    e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);
    lastPoint.current=at;
    const target=e.button===0&&tool!=='place'?pick(e.target):undefined;
    if(e.button===0&&!target&&tool!=='select'){
      const a=tool==='wall'?snapPoint(level,at,step,tolerance):[snap(at[0],step),snap(at[1],step)] as Pt;
      drawing.current={pointer:e.pointerId,a,b:a};setDraft({a,b:a});
      return;
    }
    // Keep a full-floor ceiling pannable. A tap selects it, and its 8 px rim moves it.
    const piece=target?.sel.kind==='item'&&target.handle==='move'?findItem(level,target.sel.key)?.item:undefined;
    const rim=8/m.a;
    if(!target||piece?.k==='gypsum'&&Math.abs(at[0]-piece.x)<piece.w/2-rim&&Math.abs(at[1]-piece.y)<piece.d/2-rim){
      if(e.button===0&&!target)select(null);
      pan.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,scale:m.a,frame,tap:target?.sel};
      return;
    }
    select(target.sel);
    if(!managed(level,target.sel))begin(e.pointerId,target.sel,target.handle,at);
  }
  function begin(pointer:number,s:Selection,handle:Handle,at:Pt){
    const o:Origin={x:0,y:0,a:0,w:0,d:0,lo:0,hi:0,line:0,at:0,gw:0,sx:0,sy:0,sa:0,scale:1};
    let follow:Follower[]|undefined;
    if(s.kind==='wall'){
      const r=findWall(level,s.key);if(!r)return;
      Object.assign(o,{lo:r.wall.lo,hi:r.wall.hi,line:r.wall.line});
      if(handle==='move')follow=followers(level,r);
    }else if(s.kind==='gap'){
      const r=findGap(level,s.key);if(!r)return;
      Object.assign(o,{at:r.gap.at,gw:r.gap.w});
    }else if(s.kind==='item'){
      const r=findItem(level,s.key);if(!r)return;
      const v=looks(r);if(v.deleted)return;
      Object.assign(o,{x:r.item.x,y:r.item.y,a:r.item.a,w:r.item.w,d:r.item.d,sx:v.x,sy:v.y,sa:v.a,scale:v.editScale??1});
    }else if(s.kind==='slab'){
      const r=findSlab(level,s.key);if(!r)return;
      o.rect={...r.rect};
    }else if(s.kind==='stair'){
      const e=currentEdits().stairs?.[s.key];
      Object.assign(o,{x:e?.dx??0,y:e?.dy??0});
    }else if(s.kind==='set'){
      o.book=layoutBook(design.furniture);
      o.offset=moves({furniture:o.book})[s.key]??[0,0,0];
    }
    drag.current={pointer,sel:s,handle,start:at,before:{model:currentEdits(),furniture:design.furniture},moved:false,follow,o};
  }
  function moveTo(at:Pt,final:boolean,g=drag.current){
    if(!g)return;
    const dx=at[0]-g.start[0],dy=at[1]-g.start[1];
    if(!g.moved&&Math.hypot(dx,dy)<tolerance*.35)return;
    g.moved=true;
    const {o,sel:s,handle}=g,base=g.before.model,grid=(v:number)=>snap(v,step);
    let model=base,furniture=g.before.furniture,note='';
    if(s.kind==='wall'){
      const r=findWall(level,s.key);if(!r)return;
      if(handle==='move'){
        let line=grid(o.line+(r.wall.axis==='x'?dy:dx));
        if(step)line=alignLine(level,r,line,tolerance*.6);
        model=moveWall(base,r,o.line,line,g.follow??[]);
        note=`Moved wall ${cm(Math.abs(line-o.line))} cm`;
      }else{
        const v=snapPoint(level,at,step,tolerance,r.wall)[r.wall.axis==='x'?0:1];
        model=editWall(base,r,handle==='lo'?{lo:Math.min(v,o.hi-.1)}:{hi:Math.max(v,o.lo+.1)});
        note=`Wall length ${cm(handle==='lo'?o.hi-Math.min(v,o.hi-.1):Math.max(v,o.lo+.1)-o.lo)} cm`;
      }
    }else if(s.kind==='gap'){
      const r=findGap(level,s.key);if(!r)return;
      const d=r.wall.axis==='x'?dx:dy,name=gapName(r.gap).toLowerCase();
      if(handle==='move'){model=editGap(base,r,{at:grid(o.at+d)});note=`Moved ${name}`;}
      else if(handle==='gapLo'){const lo=Math.min(grid(o.at+d),o.at+o.gw-.2);model=editGap(base,r,{at:lo,w:o.at+o.gw-lo});note=`Resized ${name}`;}
      else{model=editGap(base,r,{w:Math.max(.2,grid(o.gw+d))});note=`Resized ${name}`;}
    }else if(s.kind==='item'){
      const r=findItem(level,s.key);if(!r)return;
      const name=itemName(r.item).toLowerCase();
      if(handle==='move'){
        // Snap the drawn position; the plan position moves by the same amount.
        const x=grid(o.sx+dx),y=grid(o.sy+dy);
        model=editItem(base,r,{x:o.x+x-o.sx,y:o.y+y-o.sy});note=`Moved ${name}`;
      }else if(handle==='rotate'){
        const angle=Math.atan2(at[1]-o.sy,at[0]-o.sx)*180/Math.PI-90;
        const a=step?Math.round(angle/15)*15:Math.round(angle);
        model=editItem(base,r,{a:turnAngle(o.a+a-o.sa)});note=`Rotated ${name}`;
      }else{
        const rad=o.sa*Math.PI/180,c=Math.cos(rad),sn=Math.sin(rad);
        const u=(dx*c+dy*sn)/o.scale,v=(-dx*sn+dy*c)/o.scale;
        if(handle==='w'){
          const w=Math.max(.05,grid(o.w+u)),shift=(w-o.w)*o.scale/2;
          model=editItem(base,r,{w,x:o.x+shift*c,y:o.y+shift*sn});
        }else{
          const depth=Math.max(.05,grid(o.d-v)),shift=(o.d-depth)*o.scale/2;
          model=editItem(base,r,{d:depth,x:o.x-shift*sn,y:o.y+shift*c});
        }
        note=`Resized ${name}`;
      }
    }else if(s.kind==='slab'){
      const r=findSlab(level,s.key);if(!r||!o.rect)return;
      const R=o.rect;
      if(handle==='move')model=editSlab(base,r,{x:grid(R.x+dx),X:grid(R.x+dx)+R.X-R.x,y:grid(R.y+dy),Y:grid(R.y+dy)+R.Y-R.y});
      else{
        const [px,py]=snapPoint(level,at,step,tolerance);
        model=editSlab(base,r,handle==='x'?{x:Math.min(px,R.X-.1)}:handle==='X'?{X:Math.max(px,R.x+.1)}:
          handle==='y'?{y:Math.min(py,R.Y-.1)}:{Y:Math.max(py,R.y+.1)});
      }
      note=`Changed ${slabNames[r.kind].toLowerCase()}`;
    }else if(s.kind==='stair'){
      const f=flights.find(q=>stairKey(q)===s.key);if(!f)return;
      model=editStair(base,f,{dx:grid(o.x+dx)||undefined,dy:grid(o.y+dy)||undefined});note='Moved stair';
    }else if(s.kind==='set'&&o.book&&o.offset){
      const [x,y,a,...rest]=o.offset,edits=moves({furniture:o.book});
      const pose=[x+Math.round(grid(dx)*100),y+Math.round(grid(dy)*100),a,...rest] as unknown as Offset;
      furniture=replaceMoves(o.book,changePose(edits,s.key,pose));note='Moved dining set';
    }
    apply(model,note,furniture,final?{before:g.before}:{preview:true});
  }
  function move(e:ReactPointerEvent<SVGSVGElement>){
    const at=toPlan(e.clientX,e.clientY);
    const d=drawing.current;
    if(d&&d.pointer===e.pointerId&&at){
      d.b=tool==='wall'?snapPoint(level,at,step,tolerance):[snap(at[0],step),snap(at[1],step)];
      setDraft({a:d.a,b:d.b});return;
    }
    if(at&&tool==='wall'&&!d)setCursor(snapPoint(level,at,step,tolerance));
    const p=pan.current;
    if(p&&p.pointer===e.pointerId){
      const {x,y,scale,frame:f}=p;
      if(p.tap&&Math.hypot(e.clientX-x,e.clientY-y)<=6)return;
      p.tap=undefined;
      setFrame({...f,center:[f.center[0]-(e.clientX-x)/scale,f.center[1]+(e.clientY-y)/scale]});
      return;
    }
    if(drag.current?.pointer===e.pointerId&&at)moveTo(at,false);
  }
  function up(e:ReactPointerEvent<SVGSVGElement>){
    const d=drawing.current;
    if(d&&d.pointer===e.pointerId){
      drawing.current=null;setDraft(null);
      if(e.type==='pointerup')finishDrawing(d.a,d.b);
      return;
    }
    const p=pan.current;
    if(p?.pointer===e.pointerId){
      pan.current=null;
      if(p.tap&&e.type==='pointerup')select(p.tap);
      return;
    }
    const g=drag.current;
    if(!g||g.pointer!==e.pointerId)return;
    drag.current=null;
    if(!g.moved)return;
    const at=e.type==='pointerup'?toPlan(e.clientX,e.clientY):undefined;
    if(at)moveTo(at,true,g);
    else revert(g);
  }
  function finishDrawing(a:Pt,b:Pt){
    if(tool==='place'){
      const area=product==='gypsum'&&Math.abs(a[0]-b[0])>=.2&&Math.abs(a[1]-b[1])>=.2?
        {x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),X:Math.max(a[0],b[0]),Y:Math.max(a[1],b[1])}:undefined;
      const [model,key]=addCatalogItem(currentEdits(),id,product,b,area);
      if(apply(model,`Added ${catalog[product].name.toLowerCase()}`)){
        setTool('select');setPanel('properties');setSel({kind:'item',key});
      }
    }else if(tool==='wall'){
      if(Math.hypot(b[0]-a[0],b[1]-a[1])<.2){status('Drag farther to draw a wall.');return;}
      const span=drawnWall(a,b,.10);
      const [model,key]=addWall(currentEdits(),{level:id,...span});
      if(apply(model,`Added a ${cm(span.hi-span.lo)} cm wall`))setSel({kind:'wall',key});
    }else if(tool==='floor'){
      if(Math.abs(b[0]-a[0])<.2||Math.abs(b[1]-a[1])<.2){status('Drag a rectangle at least 20 cm on each side.');return;}
      const [model,key]=addFloor(currentEdits(),id,floorKind,a,b);
      if(apply(model,`Added ${slabNames[floorKind].toLowerCase()} · ${cm(Math.abs(b[0]-a[0]))} × ${cm(Math.abs(b[1]-a[1]))} cm`))
        setSel({kind:'slab',key});
    }
  }
  function revert(g:Drag){
    commit(g.before,'',{preview:true});
    status('Change cancelled.');
  }
  function cancel(){
    const g=drag.current;drag.current=null;
    if(g?.moved)revert(g);
    drawing.current=null;pan.current=null;setDraft(null);
  }

  // ---------- Commands ----------
  function remove(){
    if(!sel||lock)return;
    const d=currentEdits(),book=design.furniture;
    if(wallSel){
      // Openings added to a new wall go with it, including their Windows edits.
      const windows=wallSel.added?elements.gaps.filter(g=>g.wallKey===wallSel.key&&g.gap.id).map(g=>g.gap.id!):[];
      apply(deleteWall(d,wallSel),'Deleted wall',windows.reduce((f,w)=>pruneFurniture(f,level.id,undefined,w),book));
    }else if(gapSel){
      apply(deleteGap(d,gapSel),`Deleted ${gapName(gapSel.gap).toLowerCase()}`,
        gapSel.added&&gapSel.gap.id?pruneFurniture(book,level.id,undefined,gapSel.gap.id):book);
    }else if(itemSel){
      if(itemSel.item.deleted)return;
      apply(deleteItem(d,itemSel),`Deleted ${itemName(itemSel.item).toLowerCase()}`,
        itemSel.added?pruneFurniture(book,level.id,pieceKey(level,itemSel.item)):book);
    }else if(slabSel)apply(editSlab(d,slabSel,{deleted:true}),`Deleted ${slabNames[slabSel.kind].toLowerCase()}`);
    else if(stairSel)apply(editStair(d,stairSel,{deleted:true}),'Deleted stair');
    else if(setKey){
      const f=layoutBook(book),edits=moves({furniture:f}),[x=0,y=0,a=0,size=100]=edits[setKey]??[];
      apply(d,'Deleted dining set',replaceMoves(f,changePose(edits,setKey,[x,y,a,size,1])));
    }
    setSel(null);
  }
  function nudge(dx:number,dy:number){
    if(!sel||lock)return;
    const d=currentEdits(),n=step||.01;
    if(wallSel){
      const along=wallSel.wall.axis==='x'?dy:dx;
      if(along)apply(moveWall(d,wallSel,wallSel.wall.line,wallSel.wall.line+along*n,followers(level,wallSel)),'Moved wall');
    }else if(gapSel){
      const along=gapSel.wall.axis==='x'?dx:dy;
      if(along)apply(editGap(d,gapSel,{at:gapSel.gap.at+along*n}),`Moved ${gapName(gapSel.gap).toLowerCase()}`);
    }else if(itemSel&&!looks(itemSel).deleted)
      apply(editItem(d,itemSel,{x:itemSel.item.x+dx*n,y:itemSel.item.y+dy*n}),`Moved ${itemName(itemSel.item).toLowerCase()}`);
    else if(slabSel){
      const r=slabSel.rect;
      apply(editSlab(d,slabSel,{x:r.x+dx*n,X:r.X+dx*n,y:r.y+dy*n,Y:r.Y+dy*n}),`Moved ${slabNames[slabSel.kind].toLowerCase()}`);
    }else if(stairSel){
      const e=d.stairs?.[sel.key];
      apply(editStair(d,stairSel,{dx:(e?.dx??0)+dx*n||undefined,dy:(e?.dy??0)+dy*n||undefined}),'Moved stair');
    }else if(setKey){
      const f=layoutBook(design.furniture),edits=moves({furniture:f}),[x=0,y=0,a=0,...rest]=edits[setKey]??[];
      const pose=[x+Math.round(dx*n*100),y+Math.round(dy*n*100),a,...rest] as unknown as Offset;
      apply(d,'Moved dining set',replaceMoves(f,changePose(edits,setKey,pose)));
    }
  }
  function rotate(turn:number){
    if(lock||itemSel&&installed(itemSel.item))return;
    if(itemSel&&!looks(itemSel).deleted)
      apply(editItem(currentEdits(),itemSel,{a:turnAngle(itemSel.item.a+turn)}),`Rotated ${itemName(itemSel.item).toLowerCase()}`);
    else if(setKey){
      const f=layoutBook(design.furniture),edits=moves({furniture:f}),[x=0,y=0,a=0,...rest]=edits[setKey]??[];
      const pose=[x,y,turnAngle(a+turn),...rest] as unknown as Offset;
      apply(currentEdits(),'Rotated dining set',replaceMoves(f,changePose(edits,setKey,pose)));
    }
  }
  function duplicate(){
    if(!itemSel||lock||!canCopy(itemSel.item)||looks(itemSel).deleted)return;
    const [model,key]=copyItem(currentEdits(),level,itemSel);
    if(apply(model,`Copied ${itemName(itemSel.item).toLowerCase()}`))setSel({kind:'item',key});
  }
  function addOpening(kind:'door'|'window'|'opening'){
    if(!wallSel||lock)return;
    const w=wallSel.wall,p=lastPoint.current;
    const near=p&&Math.abs((w.axis==='x'?p[1]:p[0])-w.line)<w.t/2+tolerance?(w.axis==='x'?p[0]:p[1]):undefined;
    const made=newOpening(currentEdits(),wallSel,kind,level.clear,near);
    if(!made){status('There is no room on this wall. Lengthen it or move another opening.',true);return;}
    if(apply(made[0],`Added ${kind==='opening'?'an opening':`a ${kind}`}`))setSel({kind:'gap',key:made[1]});
  }

  // ---------- Keyboard ----------
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
      const typing=e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement;
      if((e.ctrlKey||e.metaKey)&&!e.altKey){
        if(e.code==='KeyZ'||e.code==='KeyY'){
          if(typing&&e.target instanceof HTMLInputElement)e.target.blur();
          e.preventDefault();cancel();
          if(e.code==='KeyY'||e.shiftKey)redo();else undo();
          return;
        }
        if(e.code==='KeyD'&&!typing){e.preventDefault();duplicate();}
        return;
      }
      if(typing||e.altKey)return;
      if(e.key==='Escape'){
        e.preventDefault();
        if(drag.current||drawing.current){cancel();return;}
        if(tool!=='select'){changeTool('select');return;}
        if(sel){select(null);return;}
        close();return;
      }
      if(drag.current||drawing.current)return;
      if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();remove();return;}
      const dir=arrows[e.key];
      if(dir&&sel){e.preventDefault();const n=e.shiftKey?10:1;nudge(dir[0]*n,dir[1]*n);return;}
      if(e.code==='KeyR'&&sel){e.preventDefault();rotate(e.shiftKey?15:-15);return;}
      if(e.code==='KeyW'){e.preventDefault();changeTool(tool==='wall'?'select':'wall');return;}
      if(e.code==='KeyF'){e.preventDefault();changeTool(tool==='floor'?'select':'floor');return;}
      if(e.code==='KeyV'){e.preventDefault();changeTool('select');}
    }
    function blur(){cancel();}
    window.addEventListener('keydown',key);window.addEventListener('blur',blur);
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',blur);};
  });

  // ---------- Drawing ----------
  const handle=(kind:Selection['kind'],key:string,name:Handle,p:Pt,round=false)=>{
    const r=unit*.8;
    return round?<circle key={name} className="cadHandle round" data-cad={`${kind}|${key}`} data-handle={name} cx={p[0]} cy={p[1]} r={r*1.1}/>:
      <rect key={name} className="cadHandle" data-cad={`${kind}|${key}`} data-handle={name} x={p[0]-r} y={p[1]-r} width={2*r} height={2*r}/>;
  };
  const dimension=(a:Pt,b:Pt,text:string,[ox,oy]:Pt)=>{
    const m:Pt=[(a[0]+b[0])/2+ox,(a[1]+b[1])/2+oy];
    return <g className="cadDim">
      <line x1={a[0]+ox} y1={a[1]+oy} x2={b[0]+ox} y2={b[1]+oy}/>
      <line x1={a[0]} y1={a[1]} x2={a[0]+ox} y2={a[1]+oy}/><line x1={b[0]} y1={b[1]} x2={b[0]+ox} y2={b[1]+oy}/>
      <text transform={`translate(${m[0]} ${m[1]}) scale(1 -1)`} fontSize={unit*1.9} textAnchor="middle" dy={-unit*.6}>{text}</text>
    </g>;
  };
  function along(axis:'x'|'y',line:number,lo:number,hi:number,t:number,text:string){
    const p=(v:number):Pt=>axis==='x'?[v,line]:[line,v],gap=t/2+unit*3.2;
    return dimension(p(lo),p(hi),text,axis==='x'?[0,gap]:[-gap,0]);
  }
  const draftWall=draft&&tool==='wall'?drawnWall(draft.a,draft.b,.10):undefined;
  const draftRect=draft&&(tool==='floor'||tool==='place'&&product==='gypsum')?{x:Math.min(draft.a[0],draft.b[0]),y:Math.min(draft.a[1],draft.b[1]),
    X:Math.max(draft.a[0],draft.b[0]),Y:Math.max(draft.a[1],draft.b[1])}:undefined;
  const order=(i:Item)=>i.k==='gypsum'?-2:i.k==='rug'?-1:installed(i)?1:0;
  const itemOrder=[...elements.items].sort((a,b)=>order(a.item)-order(b.item));
  const itemHit=(r:ItemRef)=>{
    const i=looks(r);if(i.deleted)return null;
    const size=order(i)===1?unit*2:0,w=Math.max(i.w,size),d=Math.max(i.d,size);
    return <g key={r.key} data-cad={`item|${r.key}`} data-item={r.item.k} className={`cadItem${sel?.key===r.key?' selected':''}`}
      transform={`translate(${i.x} ${i.y}) rotate(${i.a}) scale(${i.editScale??1})`}>
      <rect x={-w/2} y={-d/2} width={w} height={d} rx=".03"/>
      <title>{nameOf(r)} · {cm(i.w*(i.editScale??1))} × {cm(i.d*(i.editScale??1))} cm</title>
    </g>;
  };
  const selectedShown=itemSel&&looks(itemSel);
  const hint=tool==='place'?(product==='gypsum'?'Drag a rectangle, or tap for a 3 × 3 m panel. Set the drop in Properties.':
    product==='outlet'?'Tap beside a solid wall, on the side facing the room.':`Tap the plan to place: ${catalog[product].name}`):
    tool==='wall'?'Drag to draw a 10 cm wall. Ends snap to other walls and the grid. Esc ends drawing.':
    tool==='floor'?'Select a floor area to move it or drag its edges, or drag on empty space to add one.':
    selectedShown?.k==='gypsum'?'Drag the outline to move · handles resize · drag inside to pan.':
    selectedShown&&installed(selectedShown)?'Drag to move · arrows nudge · Delete removes · Ctrl+D copies.':
    sel?'Drag to move · handles resize · arrows nudge · R rotates · Delete removes · Ctrl+D copies.':
    'Click anything to select it. Drag empty space to pan, scroll to zoom.';

  return <>
    <header className="editHeader cadHeader">
      <div className="editTitle"><PenLine/><h2>Plan editor</h2></div>
      <div className="seg cadFloors" role="group" aria-label="Floor">
        {levels.map(l=><button key={l.id} aria-pressed={id===l.id} title={l.name} onClick={()=>go(l.id)}>{tag(l.id)}<span className="longName"> {l.name}</span></button>)}
      </div>
      <div className="seg cadTools" role="group" aria-label="Tool">
        <button aria-pressed={tool==='select'} title="Select, move and resize (V)" onClick={()=>changeTool('select')}><MousePointer2/>Select</button>
        <button aria-pressed={tool==='wall'} title="Draw walls (W)" onClick={()=>changeTool('wall')}><PenLine/>Wall</button>
        <button aria-pressed={tool==='floor'} title="Edit floor areas (F)" onClick={()=>changeTool('floor')}><Scan/>Floor</button>
      </div>
      {tool==='floor'&&<select className="cadKind" aria-label="New floor area" value={floorKind} onChange={e=>setFloorKind(e.currentTarget.value as SlabKind)}>
        {(Object.keys(slabNames) as SlabKind[]).map(k=><option key={k} value={k}>{slabNames[k]}</option>)}
      </select>}
      <label className="cadSnap" title="Snap to the grid and to walls"><Magnet/>
        <select aria-label="Snap" value={step} onChange={e=>setStep(Number(e.currentTarget.value))}>
          {steps.map(s=><option key={s.label} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      {plansButton}
      <button className="iconButton" title={`Undo${undoNote?`: ${undoNote}`:''} (Ctrl+Z)`} aria-label="Undo" disabled={!canUndo} onClick={()=>{cancel();undo();}}><Undo2/></button>
      <button className="iconButton" title={`Redo${redoNote?`: ${redoNote}`:''} (Ctrl+Y)`} aria-label="Redo" disabled={!canRedo} onClick={()=>{cancel();redo();}}><Redo2/></button>
      <button className="primary finishEditing" onClick={close} title={hasTour?'Back to the 3D walkthrough with your changes (Esc)':'Close the plan editor'}>
        {hasTour?<><Box/>Back to 3D</>:<><Check/>Done</>}
      </button>
    </header>
    <section className="editSurface cadSurface" aria-label="Plan editor workspace">
      <svg ref={svg} className="planDrawing editPlan cadPlan" data-tool={tool} role="application" tabIndex={0}
        aria-label="Editable floor plan. Drag walls, openings, furniture, stairs and floors. Arrow keys nudge the selection."
        viewBox={`${cx-width/2} ${-cy-height/2} ${width} ${height}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
        onPointerLeave={()=>setCursor(null)}
        onWheel={e=>{if(e.deltaY&&!e.ctrlKey)zoom(e.deltaY<0?1:-1,toPlan(e.clientX,e.clientY));}}>
        <g ref={map} transform="scale(1 -1)" data-rev={rev}>
          <Drawing l={level} mini={false} rev={rev} {...design}/>
          {north&&<NorthDiningMark design={north}/>}
          <CadGrid frame={frame} step={step}/>
          <DeviceMarks l={level}/>
          <g className="cadLayer">
            {elements.slabs.map(r=><rect key={r.key} data-cad={`slab|${r.key}`} {...box(r.rect)}
              className={`cadSlab ${r.kind}${sel?.key===r.key?' selected':''}`}>
              <title>{slabNames[r.kind]} · {cm(r.rect.X-r.rect.x)} × {cm(r.rect.Y-r.rect.y)} cm</title></rect>)}
            {itemOrder.filter(r=>r.item.k==='gypsum').map(itemHit)}
            {flights.map(s=>{
              const key=stairKey(s)!;
              return <rect key={key} data-cad={`stair|${key}`} {...box(stairRect(level,s))} className={`cadStair${sel?.key===key?' selected':''}`}>
                <title>Stair {s.lower}–{s.upper} · {cm(s.w)} cm wide</title></rect>;
            })}
            {itemOrder.filter(r=>!installed(r.item)).map(itemHit)}
            {sets.map(([key,[x,y]])=><circle key={key} data-cad={`set|${key}`} cx={x} cy={y} r=".62" className={`cadSet${sel?.key===key?' selected':''}`}>
              <title>{key===northSet?'North':'South'} dining set</title></circle>)}
            {elements.walls.map(r=>{
              const w=r.wall,a:Pt=w.axis==='x'?[w.lo,w.line]:[w.line,w.lo],b:Pt=w.axis==='x'?[w.hi,w.line]:[w.line,w.hi];
              return <g key={r.key} data-cad={`wall|${r.key}`} className={`cadWall${r.added?' added':''}${w.guard?' guard':''}${sel?.key===r.key?' selected':''}`}>
                <rect {...box(wallBox(w))}/><line className="cadHit" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}/>
                <title>{w.guard?'Glass guard':'Wall'} · {cm(w.hi-w.lo)} cm long · {cm(w.t)} cm thick</title>
              </g>;
            })}
            {elements.gaps.map(r=><rect key={r.key} data-cad={`gap|${r.key}`} {...box(gapBox(r.wall,r.gap))}
              className={`cadGap ${gapKind(r.gap)}${sel?.key===r.key?' selected':''}`}>
              <title>{gapName(r.gap)} · {cm(r.gap.w)} × {cm(presetHeight(level,r.wall,r.gap,design.glazingDrop))} cm</title></rect>)}
            {itemOrder.filter(r=>order(r.item)>0).map(itemHit)}
          </g>
          <g className="cadOverlay">
            {wallSel&&<>
              {along(wallSel.wall.axis,wallSel.wall.line,wallSel.wall.lo,wallSel.wall.hi,wallSel.wall.t,`${cm(wallSel.wall.hi-wallSel.wall.lo)} cm`)}
              {!lock&&[wallSel.wall.lo,wallSel.wall.hi].map((v,j)=>handle('wall',wallSel.key,j?'hi':'lo',wallSel.wall.axis==='x'?[v,wallSel.wall.line]:[wallSel.wall.line,v]))}
            </>}
            {gapSel&&<>
              {along(gapSel.wall.axis,gapSel.wall.line,gapSel.gap.at,gapSel.gap.at+gapSel.gap.w,gapSel.wall.t,`${cm(gapSel.gap.w)} cm`)}
              {!lock&&[gapSel.gap.at,gapSel.gap.at+gapSel.gap.w].map((v,j)=>handle('gap',gapSel.key,j?'gapHi':'gapLo',gapSel.wall.axis==='x'?[v,gapSel.wall.line]:[gapSel.wall.line,v]))}
            </>}
            {itemSel&&selectedShown&&!selectedShown.deleted&&!lock&&(!installed(selectedShown)||selectedShown.k==='gypsum')&&(()=>{
              const i=selectedShown,reach=i.d/2+Math.max(.30,unit*3.5)/(i.editScale??1);
              const top=placedPoint(i,0,i.d/2),knob=placedPoint(i,0,reach);
              return <g>
                {i.k!=='gypsum'&&<><line className="cadGuide" x1={top[0]} y1={top[1]} x2={knob[0]} y2={knob[1]}/>
                  {handle('item',itemSel.key,'rotate',knob,true)}</>}
                {handle('item',itemSel.key,'w',placedPoint(i,i.w/2,0))}
                {handle('item',itemSel.key,'d',placedPoint(i,0,-i.d/2))}
              </g>;
            })()}
            {slabSel&&(()=>{
              const r=slabSel.rect,mx=(r.x+r.X)/2,my=(r.y+r.Y)/2;
              return <g>{handle('slab',slabSel.key,'x',[r.x,my])}{handle('slab',slabSel.key,'X',[r.X,my])}
                {handle('slab',slabSel.key,'y',[mx,r.y])}{handle('slab',slabSel.key,'Y',[mx,r.Y])}
                {along('x',r.y,r.x,r.X,0,`${cm(r.X-r.x)} cm`)}{along('y',r.x,r.y,r.Y,0,`${cm(r.Y-r.y)} cm`)}</g>;
            })()}
            {draftWall&&<>
              <rect {...box(wallRect({...draftWall,gaps:[]},draftWall.lo,draftWall.hi))} className="cadDraft"/>
              {along(draftWall.axis,draftWall.line,draftWall.lo,draftWall.hi,draftWall.t,`${cm(draftWall.hi-draftWall.lo)} cm`)}
            </>}
            {draftRect&&<>
              <rect {...box(draftRect)} className="cadDraft"/>
              {along('x',draftRect.y,draftRect.x,draftRect.X,0,`${cm(draftRect.X-draftRect.x)} cm`)}
              {along('y',draftRect.x,draftRect.y,draftRect.Y,0,`${cm(draftRect.Y-draftRect.y)} cm`)}
            </>}
            {tool==='wall'&&cursor&&!draft&&<circle className="cadCursor" cx={cursor[0]} cy={cursor[1]} r={unit*.7}/>}
          </g>
        </g>
      </svg>
      <div className="mapZoom">
        <button aria-label="Zoom in" onClick={()=>zoom(1)}><Plus/></button>
        <button aria-label="Fit floor" title="Fit floor" onClick={()=>setFrame(frames[id])}><Focus/></button>
        <button aria-label="Zoom out" onClick={()=>zoom(-1)}><Minus/></button>
      </div>
      <div role="status" className={`editStatus${notice.bad?' conflict':''}`}>{notice.text||hint}</div>
    </section>
    <aside className="editPanel cadPanel" aria-label="Plan editor properties">
      <div className="seg elementType" role="group" aria-label="Panel">
        <button aria-pressed={panel==='properties'} onClick={()=>{if(tool==='place')changeTool('select');setPanel('properties');}}><Layers/>Properties</button>
        <button aria-pressed={panel==='catalog'} onClick={()=>{changeTool('select');setPanel('catalog');}}><Plus/>Catalog</button>
        <button aria-pressed={panel==='versions'} onClick={()=>{if(tool==='place')changeTool('select');setPanel('versions');}}><History/>Versions</button>
      </div>
      {panel==='catalog'?<section className="cadProps cadCatalog">
        <p>Choose an object, then tap the plan. Drag to draw a gypsum ceiling.</p>
        {(['Ceiling & electrical','Plants & decor','Furniture'] as const).map((group,j)=><div key={group}>
          <h3>{j===0?<LampCeiling/>:j===1?<Leaf/>:<Armchair/>}{group}</h3>
          {catalogIds.filter(id=>catalog[id].group===group).map(key=>{
            const {name,piece:i}=catalog[key];
            return <button key={key} aria-label={name} aria-pressed={tool==='place'&&product===key} disabled={key==='gypsum'&&id==='A'}
              onClick={()=>{changeTool(tool==='place'&&product===key?'select':'place');setProduct(key);}}>
              {name}<small>{key==='gypsum'&&id==='A'?'Sloped roof':`${cm(i.w)} × ${cm(i.d)} cm`}</small>
            </button>;
          })}
        </div>)}
      </section>:panel==='versions'?<VersionList versions={versions} restore={restore} planName={planName}/>:<>
        <div className="pieceChoice">
          <select aria-label="Find object" value={itemSel?.key??''} onChange={e=>{
            const r=objects.find(o=>o.key===e.currentTarget.value);
            if(r){changeTool('select');select({kind:'item',key:r.key});const i=looks(r);focusOn([i.x,i.y],Math.max(4.5,i.w+3,i.d+3));}
          }}>
            <option value="" disabled>Find object…</option>
            {objects.map(r=><option key={r.key} value={r.key}>{nameOf(r)}</option>)}
          </select>
        </div>
        {lock&&<p className="cadLock" role="note">{lock}</p>}
        {wallSel&&<WallPanel key={wallSel.key} r={wallSel} level={level} locked={!!lock} doc={doc} apply={apply} remove={remove} addOpening={addOpening}/>}
        {gapSel&&<GapPanel key={gapSel.key} r={gapSel} level={level} glazingDrop={design.glazingDrop} locked={!!lock} doc={doc} apply={apply} remove={remove}/>}
        {itemSel&&<ItemPanel key={itemSel.key} level={level} r={itemSel} name={nameOf(itemSel)} shown={looks(itemSel)} locked={!!lock} doc={doc} apply={apply} remove={remove}
          rotate={rotate} duplicate={duplicate}/>}
        {slabSel&&<SlabPanel key={slabSel.key} r={slabSel} doc={doc} apply={apply} remove={remove}/>}
        {stairSel&&<StairPanel key={stairKey(stairSel)} s={stairSel} doc={doc} apply={apply} remove={remove}/>}
        {setKey&&<section className="cadProps">
          <h3>{setKey===northSet?'North':'South'} dining set</h3>
          <p>Drag the circle to move the table and its chairs together. Change the chairs in Dining.</p>
          <div className="editPair rotation">
            <button onClick={()=>rotate(15)} aria-label="Rotate left 15 degrees"><RotateCcw/>15°</button>
            <button onClick={()=>rotate(-15)} aria-label="Rotate right 15 degrees"><RotateCw/>15°</button>
          </div>
          <button className="removeElement" onClick={remove}><Trash2/>Delete dining set</button>
        </section>}
        {!sel&&<section className="cadProps cadHelp">
          <h3>{level.name}</h3>
          <ul>
            <li><b>Walls</b>: drag to move them; the walls ending on them and the floor follow. Drag the square ends to change the length.</li>
            <li><b>Doors and windows</b>: drag along the wall or drag their ends. Set the height from the floor and from the ceiling in the panel.</li>
            <li><b>Furniture and fittings</b>: drag, turn with the round handle, resize with the square handles, copy with Ctrl+D.</li>
            <li><b>Stairs</b>: drag to move, or set the flight width to make them narrower.</li>
            <li><b>Rooms</b>: move their walls, or use <b>Floor</b> to change and add floor areas.</li>
          </ul>
        </section>}
        {removed.length>0&&<section className="cadProps cadDeleted">
          <h3>Deleted on this floor</h3>
          <select aria-label="Restore a deleted object" value="" onChange={e=>{
            const r=removed.find(d=>d.key===e.currentTarget.value);
            if(r&&apply(restoreItem(currentEdits(),r.key),`Restored ${itemName(r.item).toLowerCase()}`))select({kind:'item',key:r.key});
          }}><option value="">Restore…</option>{removed.map(r=><option key={r.key} value={r.key}>{nameOf(r)}</option>)}</select>
        </section>}
        <p className="cadSaved" role="status">{saveNote}</p>
      </>}
    </aside>
  </>;
}

function CadGrid({frame,step}:{frame:Frame;step:number}){
  const [[cx,cy],[w,h]]=[frame.center,frame.size];
  const minor=w>26?1:w>10||step>=.1?.5:.1,per=Math.round(1/minor),lines:ReactNode[]=[];
  for(let k=Math.floor((cx-w/2)/minor);k*minor<=cx+w/2;k++)
    lines.push(<line key={`x${k}`} className={k%per===0?'major':undefined} x1={k*minor} y1={cy-h/2} x2={k*minor} y2={cy+h/2}/>);
  for(let k=Math.floor((cy-h/2)/minor);k*minor<=cy+h/2;k++)
    lines.push(<line key={`y${k}`} className={k%per===0?'major':undefined} x1={cx-w/2} y1={k*minor} x2={cx+w/2} y2={k*minor}/>);
  return <g className="cadGrid" aria-hidden="true">{lines}</g>;
}

type Apply=(model:ModelEdits,note:string)=>boolean;
const m=(n:number)=>n/100;

function Actions({reset,changed,remove,locked,thing}:{reset:()=>void;changed:boolean;remove:()=>void;locked:boolean;thing:string}){
  return <div className="editPair elementActions">
    <button className="resetPiece" disabled={locked||!changed} onClick={reset}>Reset</button>
    <button className="removeElement" disabled={locked} onClick={remove}><Trash2/>Delete {thing}</button>
  </div>;
}

function WallPanel({r,level,locked,doc,apply,remove,addOpening}:{r:WallRef;level:Level;locked:boolean;doc:ModelEdits;apply:Apply;remove:()=>void;addOpening:(k:'door'|'window'|'opening')=>void}){
  const w=r.wall,top=w.height??level.clear;
  const set=(change:Parameters<typeof editWall>[2],note:string)=>apply(editWall(doc,r,change),note);
  return <section className="cadProps">
    <h3>{w.guard?'Glass guard':r.added?'New wall':'Wall'} · {w.axis==='x'?'horizontal':'vertical'}</h3>
    <div className="apertureSizes">
      <NumberField label="Length" value={cm(w.hi-w.lo)} disabled={locked} update={v=>{if(v>=10)set({hi:w.lo+m(v)},`Wall length ${v} cm`);}}/>
      <NumberField label="Thickness" value={cm(w.t)} disabled={locked} update={v=>{if(v>=2&&v<=200)set({t:m(v)},`Wall thickness ${v} cm`);}}/>
      <NumberField label="Height" value={cm(top)} disabled={locked} update={v=>{if(v>=5)set({height:Math.abs(m(v)-level.clear)<.0005?null:m(v)},`Wall height ${v} cm`);}}/>
      <NumberField label={w.axis==='x'?'Position Y':'Position X'} value={cm(w.line)} disabled={locked}
        update={v=>apply(moveWall(doc,r,w.line,m(v),followers(level,r)),'Moved wall')}/>
      <NumberField label="Start" value={cm(w.lo)} disabled={locked} update={v=>{if(m(v)<w.hi-.1)set({lo:m(v)},'Moved wall start');}}/>
      <NumberField label="End" value={cm(w.hi)} disabled={locked} update={v=>{if(m(v)>w.lo+.1)set({hi:m(v)},'Moved wall end');}}/>
    </div>
    {!w.guard&&<>
      <h3>Add to this wall</h3>
      <div className="editPair">
        <button disabled={locked} onClick={()=>addOpening('door')}>Door</button>
        <button disabled={locked} onClick={()=>addOpening('window')}>Window</button>
        <button disabled={locked} onClick={()=>addOpening('opening')}>Opening</button>
      </div>
    </>}
    <p>Walls that end on this one and the floor edge along it move with it.</p>
    <Actions thing="wall" locked={locked} changed={!r.added&&!!doc.walls?.[r.key]} remove={remove}
      reset={()=>apply(resetEntry(doc,'walls',r.key),'Reset wall')}/>
  </section>;
}

function GapPanel({r,level,glazingDrop,locked,doc,apply,remove}:{r:GapRef;level:Level;glazingDrop:number;locked:boolean;doc:ModelEdits;apply:Apply;remove:()=>void}){
  const g=r.gap,w=r.wall,top=w.height??level.clear,sill=sillOf(g),door=!!g.leaf,name=gapName(g),lower=name.toLowerCase();
  const high=presetHeight(level,w,g,glazingDrop);
  const set=(change:Parameters<typeof editGap>[2],note:string)=>apply(editGap(doc,r,change),note);
  return <section className="cadProps">
    <h3>{name}{r.added?' · new':''}</h3>
    <div className="apertureSizes">
      <NumberField label="Width" value={cm(g.w)} disabled={locked} update={v=>{if(v>=20)set({w:m(v),at:g.at+(g.w-m(v))/2},`${name} width ${v} cm`);}}/>
      <NumberField label="Height" value={cm(high)} disabled={locked} update={v=>{if(v>=20&&sill+m(v)<=top+.0005)set({h:m(v)},`${name} height ${v} cm`);}}/>
      <NumberField label="From floor" value={cm(sill)} disabled={locked||door}
        update={v=>{const h=sill+high-m(v);if(v>=0&&h>=.2)set({sill:m(v),h},`${name} ${v} cm from the floor`);}}/>
      <NumberField label="From ceiling" value={cm(top-sill-high)} disabled={locked}
        update={v=>{const h=top-m(v)-sill;if(v>=0&&h>=.2)set({h},`${name} ${v} cm from the ceiling`);}}/>
      <NumberField label="From wall start" value={cm(g.at-w.lo)} disabled={locked} update={v=>set({at:w.lo+m(v)},`Moved ${lower}`)}/>
      <NumberField label="To wall end" value={cm(w.hi-g.at-g.w)} disabled={locked} update={v=>set({at:w.hi-g.w-m(v)},`Moved ${lower}`)}/>
    </div>
    <p className="cadMeta">Wall {cm(top)} cm high · {cm(w.t)} cm thick</p>
    {door&&g.leaf!=='entrance'&&<button disabled={locked} onClick={()=>set({swing:(g.swingSide??1)===1?-1:1},'Flipped door swing')}><ArrowLeftRight/>Flip swing</button>}
    {!door&&g.id&&<div className="seg glassPicker" role="group" aria-label="Glass type">
      {([['clear','Clear'],['frosted','Frosted'],['reeded','Reeded']] as const).map(([style,label])=>
        <button key={style} disabled={locked} aria-pressed={(g.glass??'clear')===style} onClick={()=>set({glass:style},`${label} glass`)}>
          <i aria-hidden="true" data-glass={style}/>{label}</button>)}
    </div>}
    <Actions thing={door?'door':g.id?'window':'opening'} locked={locked} changed={!r.added&&!!doc.gaps?.[r.key]} remove={remove}
      reset={()=>apply(resetEntry(doc,'gaps',r.key),`Reset ${lower}`)}/>
  </section>;
}

function ItemPanel({r,level,name:title,shown,locked,doc,apply,remove,rotate,duplicate}:{r:ItemRef;level:Level;name:string;shown:Item;locked:boolean;doc:ModelEdits;apply:Apply;remove:()=>void;rotate:(t:number)=>void;duplicate:()=>void}){
  const i=r.item,name=itemName(i),lower=name.toLowerCase(),scale=shown.editScale??1;
  const set=(change:Parameters<typeof editItem>[2],note:string)=>apply(editItem(doc,r,change),note);
  if(i.deleted)return <section className="cadProps">
    <h3>{title}</h3><p>This object is deleted.</p>
    <button className="bringBack" disabled={locked} onClick={()=>apply(restoreItem(doc,r.key),`Restored ${lower}`)}><RotateCcw/>Restore</button>
  </section>;
  const f=footprint(shown),mounted=installed(i),range=mounted&&mountRange(i);
  const fixed=locked||mounted&&i.k!=='gypsum';
  return <section className="cadProps">
    <h3>{title}</h3>
    <div className="apertureSizes">
      <NumberField label="Width" value={cm(i.w)} disabled={fixed} update={v=>{if(v>=2)set({w:m(v)},`${name} width ${v} cm`);}}/>
      <NumberField label="Depth" value={cm(i.d)} disabled={fixed} update={v=>{if(v>=2)set({d:m(v)},`${name} depth ${v} cm`);}}/>
      <NumberField label="X" value={cm(shown.x)} disabled={locked} update={v=>set({x:i.x+m(v)-shown.x},`Moved ${lower}`)}/>
      <NumberField label="Y" value={cm(shown.y)} disabled={locked} update={v=>set({y:i.y+m(v)-shown.y},`Moved ${lower}`)}/>
      {!mounted&&<NumberField label="Angle" unit="°" value={Math.round(turnAngle(shown.a))} disabled={locked}
        update={v=>set({a:turnAngle(i.a+v-shown.a)},`Rotated ${lower}`)}/>}
      {mounted&&range&&<NumberField label={range.label} value={i.mountCm} disabled={locked}
        update={v=>set({mountCm:v},`${name} · ${range.label} ${v} cm`)}/>}
    </div>
    {range&&<p>{range.label}: {range.min}–{range.max} cm.
      {i.k==='gypsum'&&` Panel underside ${(level.clear-i.mountCm/100).toFixed(2)} m. Voids stay open; the deepest drop wins, including Heights.`}
      {i.k==='outlet'&&' Drag beside a wall to snap to its face.'}</p>}
    {i.k==='gypsum'&&<button disabled={!level.floor.length} onClick={()=>{
      const lo=Math.min(...level.floor.map(r=>r.x)),hi=Math.max(...level.floor.map(r=>r.X));
      const bottom=Math.min(...level.floor.map(r=>r.y)),top=Math.max(...level.floor.map(r=>r.Y));
      set({x:(lo+hi)/2,y:(bottom+top)/2,w:hi-lo,d:top-bottom},'Extended gypsum across floor');
    }}>Cover entire floor</button>}
    <p className="cadMeta">Takes {cm(f.X-f.x)} × {cm(f.Y-f.y)} cm{scale!==1?` · ${Math.round(scale*100)}% in this layout`:''}</p>
    {!mounted&&<div className="editPair rotation">
      <button disabled={locked} onClick={()=>rotate(15)} aria-label="Rotate left 15 degrees"><RotateCcw/>15°</button>
      <button disabled={locked} onClick={()=>rotate(-15)} aria-label="Rotate right 15 degrees"><RotateCw/>15°</button>
      <button disabled={locked} onClick={()=>rotate(-90)} aria-label="Rotate right 90 degrees"><RotateCw/>90°</button>
    </div>}
    {canCopy(i)&&<button disabled={locked} onClick={duplicate}><Copy/>Copy (Ctrl+D)</button>}
    <Actions thing="object" locked={locked} changed={!r.added&&!!doc.items?.[r.key]} remove={remove}
      reset={()=>apply(resetEntry(doc,'items',r.key),`Reset ${lower}`)}/>
  </section>;
}

function SlabPanel({r,doc,apply,remove}:{r:SlabRef;doc:ModelEdits;apply:Apply;remove:()=>void}){
  const R=r.rect,name=slabNames[r.kind],set=(change:Parameters<typeof editSlab>[2])=>apply(editSlab(doc,r,change),`Changed ${name.toLowerCase()}`);
  return <section className="cadProps">
    <h3>{name}{r.added?' · new':''}</h3>
    <div className="apertureSizes">
      <NumberField label="Width" value={cm(R.X-R.x)} disabled={false} update={v=>{if(v>=10)set({X:R.x+m(v)});}}/>
      <NumberField label="Depth" value={cm(R.Y-R.y)} disabled={false} update={v=>{if(v>=10)set({Y:R.y+m(v)});}}/>
      <NumberField label="Left" value={cm(R.x)} disabled={false} update={v=>{if(m(v)<R.X-.1)set({x:m(v)});}}/>
      <NumberField label="Bottom" value={cm(R.y)} disabled={false} update={v=>{if(m(v)<R.Y-.1)set({y:m(v)});}}/>
    </div>
    <p className="cadMeta">{((R.X-R.x)*(R.Y-R.y)).toFixed(2)} m²</p>
    <Actions thing="area" locked={false} changed={!r.added&&!!doc.slabs?.[r.key]} remove={remove}
      reset={()=>apply(resetEntry(doc,'slabs',r.key),`Reset ${name.toLowerCase()}`)}/>
  </section>;
}

function StairPanel({s,doc,apply,remove}:{s:Stair;doc:ModelEdits;apply:Apply;remove:()=>void}){
  const key=stairKey(s)!,e=doc.stairs?.[key],names=anchorNames(s),anchor:Anchor=e?.anchor??'center';
  const set=(change:Parameters<typeof editStair>[2],note:string)=>apply(editStair(doc,s,change),note);
  return <section className="cadProps">
    <h3>Stair {s.lower} → {s.upper}{s.exterior?' · outdoor':''}</h3>
    <div className="apertureSizes">
      <NumberField label="Flight width" value={cm(s.w)} disabled={false} update={v=>{if(v>=40&&v<=400)set({width:m(v),anchor},`Stair ${v} cm wide`);}}/>
      <NumberField label="Treads" unit="" value={s.steps.length} disabled update={()=>{}}/>
      <NumberField label="Shift X" value={cm(e?.dx??0)} disabled={false} update={v=>set({dx:m(v)||undefined},'Moved stair')}/>
      <NumberField label="Shift Y" value={cm(e?.dy??0)} disabled={false} update={v=>set({dy:m(v)||undefined},'Moved stair')}/>
    </div>
    <label className="cadAnchor"><span>When changing the width, keep</span>
      <select value={anchor} onChange={ev=>set({anchor:ev.currentTarget.value as Anchor},'Changed stair alignment')}>
        <option value="center">the centre line</option><option value="start">the {names.start}</option><option value="end">the {names.end}</option>
      </select>
    </label>
    <p>The slab opening and railings follow the flight. Headroom and structure are not checked.</p>
    <Actions thing="stair" locked={false} changed={!!e} remove={remove} reset={()=>apply(resetEntry(doc,'stairs',key),'Reset stair')}/>
  </section>;
}

function VersionList({versions,restore,planName}:{versions:PlanVersion[];restore:(v:PlanVersion)=>void;planName?:string}){
  const list=[...versions].reverse();
  return <section className="cadProps cadVersions">
    <h3>{planName?<bdi>{planName}</bdi>:'Versions'}</h3>
    {!list.length?<p>Your first change here is saved as a new plan in My plans. Every later change adds a version to this list.</p>:
      <ol>{list.map((v,j)=><li key={`${v.at}-${j}`}>
        <span><b>{v.note}</b><small>{new Date(v.at).toLocaleString()}</small></span>
        {j===0?<em>Current</em>:<button onClick={()=>restore(v)}>Restore</button>}
      </li>)}</ol>}
    <p>Restoring adds a new version, so you can always come back.</p>
  </section>;
}
