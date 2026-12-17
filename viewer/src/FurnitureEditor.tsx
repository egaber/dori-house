import { memo,useEffect,useId,useLayoutEffect,useRef,useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Box,Check,Copy,Focus,Footprints,Grid2X2,Minus,Plus,Redo2,RotateCcw,RotateCw,Save,Undo2 } from 'lucide-react';
import { Drawing } from './PlanView';
import { PieceMark } from './PieceMark';
import { layouts,levels } from './levels';
import { selectedPlan } from './options';
import type { Id,Level,Pt } from './plan';
import { wallRect } from './plan';
import { openingsFor } from './gardenDesign';
import { changeOpening,emptyVariations,isDeleted,maxScale,minScale,openingEdits,replaceLayout } from './edits';
import { openingDimension,type Dimension,type Opening } from './openings';
import { ElementActions,ScaleControls,WindowControls } from './ElementControls';
import type { State,Tour } from './engine';
import { changePose,encodeFurniture,FurnitureHistory,groundWing,moves,offsetTo,piecesFor,replaceMoves,shifted,turnAngle } from './furniture';
import type { Moves,Offset,Piece,Slot,Variations,Wing } from './furniture';
import { layoutProblem,placementTest,readFurniture } from './furnitureSpace';
import { claimTouches,type FurnitureDrag } from './furnitureDrag';
import { structureRevision } from './structure';
import './furniture.css';

type Frame={center:Pt;size:Pt};
const frames:Record<Wing|'B'|'F'|'A',Frame>={
  North:{center:[6,11.56],size:[12.96,10.18]},
  South:{center:[4.63,4.62],size:[10.44,10.1]},
  Garden:{center:[4.86,-2.63],size:[10.4,7.25]},
  B:{center:[5.98,8.11],size:[13.12,17.28]},
  F:{center:[6.2,8.1],size:[13.52,17.28]},
  A:{center:[6.19,5.59],size:[13.42,17.22]},
};
const wingOf=(p:Piece)=>groundWing(p.source);
const bySize=(a:Piece,b:Piece)=>Number(b.item.k==='rug')-Number(a.item.k==='rug');
const cm=(v:number)=>Math.round(v*100);
const signed=(v:number)=>v>0?`+${v}`:String(v);
const zero:Offset=[0,0,0];
const storageKey=`dori.furniture.1.${selectedPlan.id}`;
const directions=[['Up',ArrowUp,0,1],['Left',ArrowLeft,-1,0],['Right',ArrowRight,1,0],['Down',ArrowDown,0,-1]] as const;

const Background=memo(function Background({level,design}:{level:Level;design:State}){
  const pattern=useId();
  return <>
    <Drawing l={level} mini={false} structure rev={structureRevision()} {...design}/>
    {level.id==='G'&&<circle cx=".95" cy="-1.85" r=".53" className="screenBed"><title>Olive tree</title></circle>}
    <defs><pattern id={pattern} patternUnits="userSpaceOnUse" width=".5" height=".5">
      <circle cx=".25" cy=".25" r=".012" fill="var(--cp-border-strong)"/>
    </pattern></defs>
    <rect x="-10" y="-12" width="35" height="46" opacity=".52" fill={`url(#${pattern})`}/>
  </>;
});

interface Props {
  tour:Tour|null;design:State;initialId:Id;startWing:Wing;three:boolean;history:FurnitureHistory;
  startWindows?:boolean;plansButton?:React.ReactNode;
  changeView:(three:boolean)=>void;commit:(book:Variations)=>boolean;close:()=>void;walk:(id:Id,wing:Wing)=>void;
}
interface Grab { p:Piece; start:Pt; test:ReturnType<typeof placementTest>; delta?:Offset; obstacle?:string }
interface Draft { key:string;delta:Offset;obstacle:string }
interface Slide { window:Opening;start:Pt;next?:Variations }
const windowCenter=({wall:w,gap:g}:Opening):Pt=>w.axis==='x'?[g.at+g.w/2,w.line]:[w.line,g.at+g.w/2];

export function FurnitureEditor({tour,design,initialId,startWing,three,history,startWindows,plansButton,changeView,commit,close,walk}:Props){
  const [id,setId]=useState(initialId),[wing,setWing]=useState(startWing);
  const [frame,setFrame]=useState(frames[id==='G'?wing:id]);
  const [step,setStep]=useState(5),[selected,setSelected]=useState(startWindows?'windows':'');
  const [wallView,setWallView]=useState(!!startWindows&&three);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [slidePreview,setSlidePreview]=useState<{window:Opening;offset:number;error:string}|null>(null);
  const [notice,setNotice]=useState(''),[warning,setWarning]=useState(false);
  const map=useRef<SVGGElement>(null),held=useRef<Grab|null>(null);
  const sliding=useRef<Slide|null>(null);
  const pointer=useRef<{id:number;pan?:{x:number;y:number;scale:number;frame:Frame}}|null>(null);
  const level=layouts[design.office][id],book=design.furniture,edits=moves(design);
  const active=book.active,original=active==='original',other:Slot=active==='A'?'B':'A';
  const pieces=piecesFor(level,design),home=frames[id==='G'?wing:id];
  const windows=openingsFor(level,design),changes=openingEdits(design);
  const defaultWindow=windows.find(o=>level.eastKitchen&&wing==='North'&&o.home.id==='G03')??
    windows.find(o=>!o.deleted&&(id!=='G'||groundWing({x:windowCenter(o)[0],y:windowCenter(o)[1]})===wing))??windows[0];
  const opening=selected==='windows'?defaultWindow:windows.find(o=>o.key===selected);
  const windowEdit=opening?changes[opening.key]:undefined;
  const target=slidePreview?.window??opening;
  const visible=pieces.filter(p=>id!=='G'||wingOf(p)===wing);
  const available=(p:Piece)=>!isDeleted(edits[p.key]);
  const piece=pieces.find(p=>p.key===selected)??visible.find(p=>available(p)&&(p.item.k==='sofa'||p.item.k==='patioSeat'))??
    visible.find(available)??pieces.find(available)??pieces[0];
  const delta=draft&&draft.key===piece?.key?draft.delta:piece?edits[piece.key]??zero:zero;
  const removed=isDeleted(delta),current=piece&&shifted(piece.home,delta),problem=slidePreview?.error||draft?.obstacle;
  const scale=current?.editScale??1;
  const [[cx,cy],[width,height]]=[frame.center,frame.size];
  function status(text='',bad=false){setNotice(text);setWarning(bad);}
  function apply(f:Variations){
    if(f.active===active&&f.A===book.A&&f.B===book.B&&f.openings===book.openings){status();return true;}
    const error=layoutProblem({...design,furniture:f});
    if(error){status(error,true);return false;}
    if(!commit(f)){status('This change conflicts with the current design.',true);return false;}
    status();return true;
  }
  function update(next:Variations){
    if(!original&&next!==book&&apply(next))history.recordLayout(book,next);
  }
  function edit(next:Moves){
    update(replaceMoves(book,next));
  }
  function undo(redo=false){
    const next=history.preview(book,redo);
    if(next&&apply(next))history.step(book,redo);
  }
  function move(dx:number,dy:number,turn=0){
    if(original||held.current||sliding.current)return;
    if(opening){
      if(!turn&&!opening.deleted)dimension('offset',(windowEdit?.offset??0)+dx+dy);
      return;
    }
    if(!piece||removed)return;
    edit(changePose(edits,piece.key,[delta[0]+dx,delta[1]+dy,turnAngle(delta[2]+turn)]));
  }
  function resize(percent:number){
    if(!Number.isInteger(percent)||percent<minScale||percent>maxScale){
      status(`Enter a whole number between ${minScale} and ${maxScale}%.`,true);return;
    }
    edit(changePose(edits,piece.key,[delta[0],delta[1],delta[2],percent]));
  }
  function remove(){
    if(original)return;
    if(opening){
      setSelected(opening.key);
      const edit={...windowEdit};
      if(opening.deleted)delete edit.deleted;else edit.deleted=true;
      update(changeOpening(book,opening.key,edit));
    }else if(piece){
      setSelected(piece.key);
      const [x,y,a,size=100]=delta;
      edit(changePose(edits,piece.key,removed?[x,y,a,size]:[x,y,a,size,1]));
    }
  }
  function dimension(field:Dimension,value:number){
    if(!opening||original)return;
    if(!Number.isInteger(value)){status('Enter whole centimetres.',true);return;}
    update(changeOpening(book,opening.key,openingDimension(level,opening,windowEdit,field,value)));
  }
  function copy(){
    const target={...book,active:other};
    const next=replaceLayout(target,book);
    if(apply(next))history.recordLayout(target,next);
  }
  function save(){
    try{
      localStorage.setItem(storageKey,encodeFurniture(book,selectedPlan.id));
      status('A and B saved in this browser for this plan.');
    }catch(e){
      if(!(e instanceof DOMException))throw e;
      status('Browser storage is blocked. Bookmark the current address instead.',true);
    }
  }
  function restore(){
    let saved:string|null;
    try{saved=localStorage.getItem(storageKey);}
    catch(e){
      if(!(e instanceof DOMException))throw e;
      status('This browser does not allow local storage.',true);return;
    }
    if(saved===null){status('No layouts saved yet for this plan.',true);return;}
    const f=readFurniture(saved,selectedPlan.id,design);
    if(!f){status('Saved furniture does not fit these presets. Restore the previous presets first.',true);return;}
    if(apply(f)){
      for(const slot of ['A','B'] as const)history.recordLayout({...book,active:slot},{...f,active:slot});
      status('Restored both saved layouts.');
    }
  }
  function preview(g:Grab,next:Offset){
    const percent=edits[g.p.key]?.[3];
    if(percent!==undefined)next=[next[0],next[1],next[2],percent];
    if(g.delta?.every((v,k)=>v===next[k]))return;
    const obstacle=next.some(Boolean)?g.test(shifted(g.p.home,next)):'';
    g.delta=next;g.obstacle=obstacle;
    setDraft({key:g.p.key,delta:next,obstacle});
    if(three&&!obstacle)tour?.previewFurniture(replaceMoves(book,changePose(edits,g.p.key,next)));
  }
  const drag:FurnitureDrag={
    start(key,point){
      const window=windows.find(w=>w.key===key);
      if(window){
        setSelected(key);status();
        if(!original&&!window.deleted)sliding.current={window,start:point};
        return;
      }
      const p=pieces.find(i=>i.key===key);
      if(!p||!available(p))return;
      if(id==='G')setWing(wingOf(p));
      setSelected(key);status();
      if(original)return;
      held.current={p,start:point,test:placementTest(level,design,p,pieces)};
    },
    move(point){
      const slide=sliding.current;
      if(slide){
        const {window:w,start}=slide,axis=w.wall.axis==='x'?0:1,change=cm(point[axis]-start[axis]);
        const origin=changes[w.key],offset=(origin?.offset??0)+change;
        const next=change?changeOpening(book,w.key,{...origin,offset}):book;
        const d={...design,furniture:next},candidate=openingsFor(level,d).find(o=>o.key===w.key);
        slide.next=next;
        if(candidate)setSlidePreview({window:candidate,offset,error:layoutProblem(d)});
        return;
      }
      const g=held.current;if(!g)return;
      const {p,start}=g,i=p.item;
      const angle=g.delta?p.home.a+g.delta[2]:i.a;
      preview(g,offsetTo(p.home,[i.x+point[0]-start[0],i.y+point[1]-start[1]],angle));
    },
    end(cancel){
      const slide=sliding.current;
      if(slide){
        sliding.current=null;setSlidePreview(null);
        if(!cancel&&slide.next)update(slide.next);
        return;
      }
      const g=held.current;held.current=null;setDraft(null);
      if(!g)return;
      if(three)tour?.previewFurniture(book);
      if(cancel||!g.delta)return;
      if(g.obstacle){status(`Blocked by ${g.obstacle}. Position restored.`,true);return;}
      edit(changePose(edits,g.p.key,g.delta));
    },
  };
  // Keep the pointer capture alive across intermediate React previews.
  const handler=useRef(drag);
  useLayoutEffect(()=>{handler.current=drag;});
  useLayoutEffect(()=>{
    if(!three){
      const surface=map.current?.ownerSVGElement;
      if(surface)return claimTouches(surface);
      return;
    }
    if(!tour)return;
    return tour.editFurniture(id,{
      start:(k,at)=>handler.current.start(k,at),move:at=>handler.current.move(at),end:cancel=>handler.current.end(cancel),
    });
  },[id,three,tour]);
  useLayoutEffect(()=>{
    // Picking a different pane must not move the camera under a held pointer.
    // The list, zoom and view switches all set a new frame explicitly.
    if(three)tour?.frameFurniture(id,frame.center,frame.size,wallView?opening:undefined);
  },[three,tour,id,frame,wallView]);
  useLayoutEffect(()=>{
    if(three)tour?.highlightPiece(!target&&piece&&!removed?{...piece,item:current}:undefined,!!problem||warning,target);
  },[three,tour,piece?.key,current?.x,current?.y,current?.a,current?.w,problem,warning,removed,target?.key,slidePreview,book]);
  function cancelDrag(){
    pointer.current=null;drag.end(true);
  }
  function go(place:Id,area:Wing){
    cancelDrag();status();setSelected(opening?'windows':'');setId(place);setWing(area);setWallView(false);
    setFrame(frames[place==='G'?area:place]);
  }
  function focus(p:Piece){
    const i=p.item;
    setSelected(p.key);status();setWallView(false);
    if(id==='G')setWing(wingOf(p));
    const size=i.editScale??1;
    setFrame({center:[i.x,i.y],size:[Math.max(5.2,i.w*size+2.7),Math.max(4.4,i.d*size+2.5)]});
  }
  function focusWindow(w:Opening){
    const center=windowCenter(w);
    setSelected(w.key);status();
    if(id==='G')setWing(groundWing({x:center[0],y:center[1]}));
    const size=Math.max(4.5,w.gap.w+2.6);
    setFrame({center,size:[size,size]});
  }
  function switchView(model:boolean){
    setWallView(model&&!!opening);changeView(model);
  }
  function zoom(sign:-1|1,at?:Pt){
    if(three){tour?.zoom(sign);return;}
    const factor=Math.max(2.8/width,Math.min(27/width,1.28**-sign));
    const [x,y]=at??[cx,cy];
    setFrame({center:[x+(cx-x)*factor,y+(cy-y)*factor],size:[width*factor,height*factor]});
  }
  function toPlan(x:number,y:number):Pt|undefined{
    const m=map.current?.getScreenCTM();if(!m)return;
    const p=new DOMPoint(x,y).matrixTransform(m.inverse());return [p.x,p.y];
  }
  function down(e:ReactPointerEvent<SVGSVGElement>){
    if(e.button!==0||pointer.current||!e.isPrimary)return;
    const at=toPlan(e.clientX,e.clientY),m=map.current?.getScreenCTM();if(!at||!m)return;
    const hit=e.target instanceof Element?e.target.closest('[data-piece],[data-opening]'):null;
    const key=hit?.getAttribute('data-piece')??hit?.getAttribute('data-opening');
    e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current={id:e.pointerId};
    if(key)drag.start(key,at);
    else pointer.current.pan={x:e.clientX,y:e.clientY,scale:m.a,frame};
  }
  function slide(e:ReactPointerEvent<SVGSVGElement>){
    const g=pointer.current;if(!g||g.id!==e.pointerId)return;
    if(g.pan){
      const {x,y,scale,frame:f}=g.pan;
      setFrame({...f,center:[f.center[0]-(e.clientX-x)/scale,f.center[1]+(e.clientY-y)/scale]});
    }else{
      const at=toPlan(e.clientX,e.clientY);if(at)drag.move(at);
    }
  }
  function end(e:ReactPointerEvent<SVGSVGElement>){
    if(pointer.current?.id!==e.pointerId)return;
    pointer.current=null;drag.end(e.type!=='pointerup');
  }
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.defaultPrevented||e.altKey||document.querySelector('dialog[open]'))return;
      if(e.key==='Escape'){
        e.preventDefault();
        if(pointer.current||held.current||sliding.current)cancelDrag();else close();
        return;
      }
      const grab=held.current;
      if(grab){
        if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey){
          e.preventDefault();
          const [dx,dy,a]=grab.delta??edits[grab.p.key]??zero;
          preview(grab,[dx,dy,turnAngle(a+(e.shiftKey?15:-15))]);
        }
        return;
      }
      if(sliding.current||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;
      if(e.ctrlKey||e.metaKey){
        if(e.code==='KeyZ'||e.code==='KeyY'){e.preventDefault();undo(e.shiftKey||e.code==='KeyY');}
        return;
      }
      const dir=directions.find(([key])=>e.key==='Arrow'+key);
      if(e.key==='Delete'&&!e.repeat&&!(opening?opening.deleted:removed)){e.preventDefault();remove();return;}
      if(dir){e.preventDefault();const n=e.shiftKey?10:1;move(n*dir[2],n*dir[3]);}
      if(e.code==='KeyR'){e.preventDefault();move(0,0,e.shiftKey?15:-15);}
    }
    function blur(){if(pointer.current)cancelDrag();}
    window.addEventListener('keydown',key);window.addEventListener('blur',blur);
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',blur);};
  });
  const info=original?'Original is locked. Choose A or B to edit.':draft?<>Release to place.<span className="dragKeys"> R to rotate. Esc to cancel.</span></>:
    opening?opening.deleted?'Opening filled in. Restore it in the panel.':'Drag along the wall or enter dimensions in centimetres.':
    removed?'Piece removed. Restore it in the panel.':
    three?'Drag furniture to move it. Drag empty space to orbit.':'Drag furniture to move it. Drag the floor to pan.';
  return <>
    <header className="editHeader">
      <div className="editTitle"><Grid2X2/><h2>Edit house</h2></div>
      <select value={id} aria-label="Furniture floor" onChange={e=>{
        const floor=levels.find(l=>l.id===e.currentTarget.value);if(floor)go(floor.id,wing);
      }}>{levels.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>
      <div className="seg editView" aria-label="Furniture view">
        <button aria-pressed={!three} onClick={()=>switchView(false)}><Grid2X2/>2D plan</button>
        <button aria-pressed={three} disabled={!tour} onClick={()=>switchView(true)}><Box/>3D edit</button>
      </div>
      {plansButton}
      <button className="iconButton" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!history.peek(active)} onClick={()=>undo()}><Undo2/></button>
      <button className="iconButton" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!history.peek(active,true)} onClick={()=>undo(true)}><Redo2/></button>
      <button className="primary finishEditing" onClick={close}><Check/>Done</button>
    </header>
    <section className="editSurface" aria-label="Furniture workspace">
      {!three&&<svg className="planDrawing editPlan" role="application" aria-label="Furniture plan. Drag a piece or select it in the list and use the arrow keys." tabIndex={0}
        viewBox={`${cx-width/2} ${-cy-height/2} ${width} ${height}`}
        onPointerDown={down} onPointerMove={slide} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onWheel={e=>{if(!held.current&&e.deltaY&&!e.ctrlKey)zoom(e.deltaY<0?1:-1,toPlan(e.clientX,e.clientY));}}>
        <g ref={map} transform="scale(1 -1)" data-furniture-plane="">
          <Background level={level} design={design}/>
          {draft&&<rect className="beforeMove" transform={`translate(${piece.item.x} ${piece.item.y}) rotate(${piece.item.a}) scale(${piece.item.editScale??1})`}
            x={-piece.item.w/2} y={-piece.item.d/2} width={piece.item.w} height={piece.item.d} rx=".08"/>}
          {pieces.filter(available).sort(bySize).map(p=><PieceMark key={p.key} id={p.key} i={p===piece?current:p.item} design={design} label={p.label}
            interactive selected={!opening&&p===piece} blocked={!opening&&p===piece&&!!problem}/>)}
          {windows.map(w=>{
            const on=target?.key===w.key,{gap:g,wall,deleted}=on?target:w;
            if(deleted&&!on)return null;
            const r=wallRect(wall,g.at,g.at+g.w,Math.max(.32,wall.t));
            return <rect key={w.key} data-opening={w.key} x={r.x} y={r.y} width={r.X-r.x} height={r.Y-r.y} rx=".045"
              className={`editOpening${on?' selected':''}${deleted?' deleted blocked':on&&problem?' blocked':''}`}>
              <title>{g.id} · {cm(g.w)} × {cm(g.h)} cm</title>
            </rect>;
          })}
        </g>
      </svg>}
      {id==='G'&&<div className="seg wingTools" aria-label="Focus room">
        {(['North','South','Garden'] as const).map(w=><button key={w} aria-pressed={wing===w} onClick={()=>go('G',w)}>{w}</button>)}
      </div>}
      <div className="mapZoom">
        <button aria-label="Zoom in" onClick={()=>zoom(1)}><Plus/></button>
        <button aria-label="Fit area" title="Fit area" onClick={()=>{setWallView(false);setFrame({...home});}}><Focus/></button>
        <button aria-label="Zoom out" onClick={()=>zoom(-1)}><Minus/></button>
      </div>
      <div role="status" className={`editStatus${problem||warning?' conflict':''}`}>
        {problem?slidePreview?problem:`Blocked by ${problem}. Release to cancel.`:notice||info}
      </div>
    </section>
    <aside className="editPanel" aria-label="Furniture controls">
      <div className="seg elementType" role="group" aria-label="Edit selection">
        <button aria-pressed={!opening} disabled={!piece} onClick={()=>{setSelected('');setWallView(false);setFrame({...home});status();}}>Objects</button>
        <button aria-pressed={!!opening} disabled={!defaultWindow} onClick={()=>{focusWindow(defaultWindow);setWallView(three);}}>Windows</button>
      </div>
      {opening?<WindowControls key={opening.key} opening={target??opening} windows={windows}
        edit={slidePreview?{...windowEdit,offset:slidePreview.offset}:windowEdit} level={level}
        original={original} wallView={wallView} hasTour={!!tour} select={focusWindow} focus={()=>focusWindow(opening)}
        toggleWall={()=>{if(!three)changeView(true);setWallView(!wallView);}} dimension={dimension}
        chooseGlass={glass=>update(changeOpening(book,opening.key,{...windowEdit,glass}))} remove={remove}
        reset={()=>update(changeOpening(book,opening.key,undefined))}/>:piece?<section className="chosenPiece">
        <h3>Selected piece</h3>
        <div className="pieceChoice">
          <select aria-label="Furniture piece" value={piece.key} onChange={e=>{
            const p=pieces.find(p=>p.key===e.currentTarget.value);if(p)focus(p);
          }}>{pieces.map(p=><option key={p.key} value={p.key}>{p.label}{!available(p)?' (deleted)':''}</option>)}</select>
          <button className="iconButton" title="Zoom to piece" aria-label="Zoom to piece" onClick={()=>focus(piece)}><Focus/></button>
        </div>
        <output className="pieceSize" data-key={piece.key} data-pose={`${current.x.toFixed(3)},${current.y.toFixed(3)},${current.a.toFixed(2)}`}>
          <span>{cm(current.w*scale)} × {cm(current.d*scale)} cm</span><b>{Math.round(turnAngle(current.a))}°</b>
        </output>
        {!removed&&<><div className="editPair rotation">
          <button disabled={original} onClick={()=>move(0,0,15)} aria-label="Rotate left 15 degrees"><RotateCcw/>15°</button>
          <button disabled={original} onClick={()=>move(0,0,-15)} aria-label="Rotate right 15 degrees"><RotateCw/>15°</button>
          <button disabled={original} onClick={()=>move(0,0,-90)} aria-label="Rotate right 90 degrees"><RotateCw/>90°</button>
        </div>
        <div className="editMove">
          <div className="nudge" role="group" aria-label="Nudge furniture">
            {directions.map(([name,Arrow,x,y])=><button key={name} aria-label={`Move ${name.toLowerCase()} ${step} cm`} disabled={original} onClick={()=>move(step*x,step*y)}><Arrow/></button>)}
          </div>
          <div className="stepControls">
            <span>Step · cm</span>
            <div className="seg" aria-label="Nudge distance">{[1,5,10].map(n=><button key={n} aria-pressed={step===n} onClick={()=>setStep(n)}>{n}</button>)}</div>
            <span>X {signed(delta[0])} · Y {signed(delta[1])} cm</span>
          </div>
        </div>
        <ScaleControls value={delta[3]??100} disabled={original} update={resize}/></>}
        <ElementActions thing="piece" deleted={removed} original={original} changed={!!edits[piece.key]} remove={remove}
          reset={()=>edit(changePose(edits,piece.key,[0,0,0,100]))}/>
      </section>:<p>No editable objects on this floor.</p>}
      <section className="variations">
        <h3>Compare layouts</h3>
        <div className="seg">{(['original','A','B'] as const).map(slot=>
          <button key={slot} aria-pressed={active===slot} onClick={()=>apply({...book,active:slot})}>
            {slot==='original'?'Original':`Layout ${slot}`}
          </button>)}</div>
        <div className="editPair">
          <button disabled={original} onClick={copy} title="Copy into the other layout and switch to it. Undo to reverse."><Copy/>Copy to {other}</button>
          <button disabled={original||!Object.keys(edits).length&&!Object.keys(changes).length} onClick={()=>update(replaceLayout(book,emptyVariations()))}>Reset layout</button>
        </div>
      </section>
      <section className="layoutTools">
        <div className="editPair"><button onClick={save} title="Save A and B for this plan in this browser"><Save/>Save A &amp; B</button><button onClick={restore}>Restore saved</button></div>
        <p>Save A &amp; B keeps just these layouts. Use My plans to save the entire design.</p>
        <button disabled={!tour} className="planButton walkLayout" onClick={()=>walk(id,wing)}><Footprints/>Walk through</button>
      </section>
    </aside>
  </>;
}
