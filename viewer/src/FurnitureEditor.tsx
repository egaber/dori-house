import { memo,useEffect,useId,useLayoutEffect,useRef,useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Box,Check,Copy,Focus,Footprints,Grid2X2,Minus,Plus,Redo2,RotateCcw,RotateCw,Save,Undo2 } from 'lucide-react';
import { Drawing } from './PlanView';
import { PieceMark } from './PieceMark';
import { layouts,levels } from './levels';
import { selectedPlan } from './options';
import type { Id,Level,Pt } from './plan';
import type { State,Tour } from './engine';
import { changePose,encodeFurniture,FurnitureHistory,groundWing,moves,offsetTo,piecesFor,replaceMoves,shifted,turnAngle } from './furniture';
import type { Moves,Offset,Piece,Slot,Variations,Wing } from './furniture';
import { layoutProblem,placementTest,readFurniture } from './furnitureSpace';
import { claimTouches,type FurnitureDrag } from './furnitureDrag';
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
    <Drawing l={level} mini={false} structure {...design}/>
    {level.id==='G'&&<circle cx=".95" cy="-1.85" r=".53" className="screenBed"><title>Olive tree</title></circle>}
    <defs><pattern id={pattern} patternUnits="userSpaceOnUse" width=".5" height=".5">
      <circle cx=".25" cy=".25" r=".012" fill="var(--cp-border-strong)"/>
    </pattern></defs>
    <rect x="-10" y="-12" width="35" height="46" opacity=".52" fill={`url(#${pattern})`}/>
  </>;
});

interface Props {
  tour:Tour|null;design:State;initialId:Id;startWing:Wing;three:boolean;history:FurnitureHistory;
  changeView:(three:boolean)=>void;commit:(book:Variations)=>boolean;close:()=>void;walk:(id:Id,wing:Wing)=>void;
}
interface Grab { p:Piece; start:Pt; test:ReturnType<typeof placementTest>; delta?:Offset; obstacle?:string }
interface Draft { key:string;delta:Offset;obstacle:string }

export function FurnitureEditor({tour,design,initialId,startWing,three,history,changeView,commit,close,walk}:Props){
  const [id,setId]=useState(initialId),[wing,setWing]=useState(startWing);
  const [frame,setFrame]=useState(frames[id==='G'?wing:id]);
  const [step,setStep]=useState(5),[selected,setSelected]=useState('');
  const [draft,setDraft]=useState<Draft|null>(null);
  const [notice,setNotice]=useState(''),[warning,setWarning]=useState(false);
  const map=useRef<SVGGElement>(null),held=useRef<Grab|null>(null);
  const pointer=useRef<{id:number;pan?:{x:number;y:number;scale:number;frame:Frame}}|null>(null);
  const level=layouts[design.office][id],book=design.furniture,edits=moves(design);
  const active=book.active,original=active==='original',other:Slot=active==='A'?'B':'A';
  const pieces=piecesFor(level,design),home=frames[id==='G'?wing:id];
  const visible=pieces.filter(p=>id!=='G'||wingOf(p)===wing);
  const piece=pieces.find(p=>p.key===selected)??visible.find(p=>p.item.k==='sofa'||p.item.k==='patioSeat')??visible[0]??pieces[0];
  const delta=draft?.key===piece.key?draft.delta:edits[piece.key]??zero;
  const current=shifted(piece.home,delta),problem=draft?.obstacle;
  const [[cx,cy],[width,height]]=[frame.center,frame.size];
  function status(text='',bad=false){setNotice(text);setWarning(bad);}
  function apply(f:Variations){
    if(f.active===active&&f.A===book.A&&f.B===book.B){status();return true;}
    const error=layoutProblem({...design,furniture:f});
    if(error){status(`${error} Drag the piece clear first.`,true);return false;}
    if(!commit(f)){status('This placement conflicts with the current design.',true);return false;}
    status();return true;
  }
  function edit(next:Moves){
    if(original||next===edits)return;
    if(apply(replaceMoves(book,next)))history.record(book,next);
  }
  function undo(redo=false){
    const next=history.peek(active,redo);
    if(next&&apply(replaceMoves(book,next)))history.step(book,redo);
  }
  function move(dx:number,dy:number,turn=0){
    if(original||held.current)return;
    edit(changePose(edits,piece.key,[delta[0]+dx,delta[1]+dy,turnAngle(delta[2]+turn)]));
  }
  function copy(){
    const target={...book,active:other};
    if(apply({...target,[other]:edits}))history.record(target,edits);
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
      for(const slot of ['A','B'] as const)history.record({...book,active:slot},f[slot]);
      status('Restored both saved layouts.');
    }
  }
  function preview(g:Grab,next:Offset){
    if(g.delta?.every((v,k)=>v===next[k]))return;
    const obstacle=next.some(Boolean)?g.test(shifted(g.p.home,next)):'';
    g.delta=next;g.obstacle=obstacle;
    setDraft({key:g.p.key,delta:next,obstacle});
    if(three&&!obstacle)tour?.previewFurniture(replaceMoves(book,changePose(edits,g.p.key,next)));
  }
  const drag:FurnitureDrag={
    start(key,point){
      const p=pieces.find(i=>i.key===key);
      if(!p)return;
      if(id==='G')setWing(wingOf(p));
      setSelected(key);status();
      if(original)return;
      held.current={p,start:point,test:placementTest(level,design,p,pieces)};
    },
    move(point){
      const g=held.current;if(!g)return;
      const {p,start}=g,i=p.item;
      const angle=g.delta?p.home.a+g.delta[2]:i.a;
      preview(g,offsetTo(p.home,[i.x+point[0]-start[0],i.y+point[1]-start[1]],angle));
    },
    end(cancel){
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
    if(three)tour?.frameFurniture(id,frame.center,frame.size);
  },[three,tour,id,frame]);
  useLayoutEffect(()=>{
    if(three)tour?.highlightPiece({...piece,item:current},!!problem||warning);
  },[three,tour,piece.key,current.x,current.y,current.a,problem,warning]);
  function cancelDrag(){
    pointer.current=null;drag.end(true);
  }
  function go(place:Id,area:Wing){
    cancelDrag();status();setSelected('');setId(place);setWing(area);
    setFrame(frames[place==='G'?area:place]);
  }
  function focus(p:Piece){
    const i=p.item;
    setSelected(p.key);status();
    if(id==='G')setWing(wingOf(p));
    setFrame({center:[i.x,i.y],size:[Math.max(5.2,i.w+2.7),Math.max(4.4,i.d+2.5)]});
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
    const key=e.target instanceof Element?e.target.closest('[data-piece]')?.getAttribute('data-piece'):null;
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
      if(e.defaultPrevented||e.altKey)return;
      if(e.key==='Escape'){
        e.preventDefault();
        if(pointer.current||held.current)cancelDrag();else close();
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
      if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;
      if(e.ctrlKey||e.metaKey){
        if(e.code==='KeyZ'||e.code==='KeyY'){e.preventDefault();undo(e.shiftKey||e.code==='KeyY');}
        return;
      }
      const dir=directions.find(([key])=>e.key==='Arrow'+key);
      if(dir){e.preventDefault();const n=e.shiftKey?10:1;move(n*dir[2],n*dir[3]);}
      if(e.code==='KeyR'){e.preventDefault();move(0,0,e.shiftKey?15:-15);}
    }
    function blur(){if(pointer.current)cancelDrag();}
    window.addEventListener('keydown',key);window.addEventListener('blur',blur);
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',blur);};
  });
  const info=original?'Original is locked. Choose A or B to edit.':draft?<>Release to place.<span className="dragKeys"> R to rotate. Esc to cancel.</span></>:
    three?'Drag furniture to move it. Drag empty space to orbit.':'Drag furniture to move it. Drag the floor to pan.';
  return <>
    <header className="editHeader">
      <div className="editTitle"><Grid2X2/><h2>Furniture</h2></div>
      <select value={id} aria-label="Furniture floor" onChange={e=>{
        const floor=levels.find(l=>l.id===e.currentTarget.value);if(floor)go(floor.id,wing);
      }}>{levels.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>
      <div className="seg editView" aria-label="Furniture view">
        <button aria-pressed={!three} onClick={()=>changeView(false)}><Grid2X2/>2D plan</button>
        <button aria-pressed={three} disabled={!tour} onClick={()=>changeView(true)}><Box/>3D edit</button>
      </div>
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
          {draft&&<rect className="beforeMove" transform={`translate(${piece.item.x} ${piece.item.y}) rotate(${piece.item.a})`}
            x={-piece.item.w/2} y={-piece.item.d/2} width={piece.item.w} height={piece.item.d} rx=".08"/>}
          {pieces.slice().sort(bySize).map(p=><PieceMark key={p.key} id={p.key} i={p===piece?current:p.item} design={design} label={p.label}
            interactive selected={p===piece} blocked={p===piece&&!!problem}/>)}
        </g>
      </svg>}
      {id==='G'&&<div className="seg wingTools" aria-label="Focus room">
        {(['North','South','Garden'] as const).map(w=><button key={w} aria-pressed={wing===w} onClick={()=>go('G',w)}>{w}</button>)}
      </div>}
      <div className="mapZoom">
        <button aria-label="Zoom in" onClick={()=>zoom(1)}><Plus/></button>
        <button aria-label="Fit area" title="Fit area" onClick={()=>setFrame({...home})}><Focus/></button>
        <button aria-label="Zoom out" onClick={()=>zoom(-1)}><Minus/></button>
      </div>
      <div role="status" className={`editStatus${problem||warning?' conflict':''}`}>
        {problem?`Blocked by ${problem}. Release to cancel.`:notice||info}
      </div>
    </section>
    <aside className="editPanel" aria-label="Furniture controls">
      <section className="variations">
        <h3>Compare layouts</h3>
        <div className="seg">{(['original','A','B'] as const).map(slot=>
          <button key={slot} aria-pressed={active===slot} onClick={()=>apply({...book,active:slot})}>
            {slot==='original'?'Original':`Layout ${slot}`}
          </button>)}</div>
        <div className="editPair">
          <button disabled={original} onClick={copy} title="Copy into the other layout and switch to it. Undo to reverse."><Copy/>Copy to {other}</button>
          <button disabled={original||!Object.keys(edits).length} onClick={()=>edit({})}>Reset layout</button>
        </div>
      </section>
      <section className="chosenPiece">
        <h3>Selected piece</h3>
        <div className="pieceChoice">
          <select aria-label="Furniture piece" value={piece.key} onChange={e=>{
            const p=pieces.find(p=>p.key===e.currentTarget.value);if(p)focus(p);
          }}>{pieces.map(p=><option key={p.key} value={p.key}>{p.label}</option>)}</select>
          <button className="iconButton" title="Zoom to piece" aria-label="Zoom to piece" onClick={()=>focus(piece)}><Focus/></button>
        </div>
        <output className="pieceSize" data-key={piece.key} data-pose={`${current.x.toFixed(3)},${current.y.toFixed(3)},${current.a.toFixed(2)}`}>
          <span>{cm(current.w)} × {cm(current.d)} cm</span><b>{Math.round(turnAngle(current.a))}°</b>
        </output>
        <div className="editPair rotation">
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
        <button className="resetPiece" onClick={()=>edit(changePose(edits,piece.key,zero))} disabled={original||!edits[piece.key]}>Reset piece</button>
      </section>
      <section className="layoutTools">
        <div className="editPair"><button onClick={save} title="Save A and B for this plan in this browser"><Save/>Save A &amp; B</button><button onClick={restore}>Restore saved</button></div>
        <p>Save keeps both layouts on this device. Preset controls are shared between layouts.</p>
        <button disabled={!tour} className="planButton walkLayout" onClick={()=>walk(id,wing)}><Footprints/>Walk through</button>
      </section>
    </aside>
  </>;
}
