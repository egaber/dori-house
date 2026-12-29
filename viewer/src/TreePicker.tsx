import { useEffect,useLayoutEffect,useRef } from 'react';
import { RotateCcw,Shovel,X } from 'lucide-react';
import { treeAt } from './gardenChoices';
import { pickTree,treeKind,treeKinds,type TreePick,type TreePicks } from './trees';
import type { TreeChoice } from './engine';
import './yardPanel.css';

const pictures=import.meta.glob<string>('./assets/tree-*.webp',{eager:true,import:'default'});
export const treePicture=(id:TreePick)=>pictures[`./assets/tree-${id}.webp`];

interface Props {slot:string;trees:TreePicks;select:(trees:TreePicks)=>void}
/** What can grow in one place of the garden. */
export function TreeChoices({slot,trees,select}:Props){
  const place=treeAt(slot)!,now=trees[slot]??place.kind,choose=(pick:TreePick)=>select(pickTree(trees,place,pick));
  return <>
    <div className="treeChoices" role="group" aria-label="Kind of tree">
      {treeKinds.map(k=><button key={k.id} data-tree-choice={k.id} title={k.note} aria-pressed={now===k.id} onClick={()=>choose(k.id)}>
        <img src={treePicture(k.id)} alt="" width="76" height="76"/><b>{k.name}</b><bdi lang="he" dir="rtl">{k.he}</bdi>
      </button>)}
    </div>
    <p className="yardNote" aria-live="polite">{now==='none'?'Nothing is planted here.':treeKind(now).note}</p>
    <div className="treeActions">
      <button disabled={now==='none'} onClick={()=>choose('none')}><Shovel/>Remove</button>
      <button disabled={now===place.kind} onClick={()=>choose(place.kind)}><RotateCcw/>Original: {treeKind(place.kind).name}</button>
    </div>
  </>;
}

/** The same choices beside a tree that was clicked. */
export function TreePicker({choice,close,...props}:{choice:TreeChoice;close:()=>void}&Omit<Props,'slot'>){
  const card=useRef<HTMLElement>(null),{slot,at}=choice,now=props.trees[slot]??treeAt(slot)!.kind;
  useLayoutEffect(()=>{
    const el=card.current,view=el?.parentElement;
    if(!el||!view||!at)return;
    // Beside the pointer, on the side with more room, so that the tree stays in sight.
    const {offsetWidth:w,offsetHeight:h}=el,{clientWidth:W,clientHeight:H}=view,edge=12,gap=56,[x,y]=at;
    el.style.left=`${Math.max(edge,Math.min(W-w-edge,x<W/2?x+gap:x-gap-w))}px`;
    el.style.top=`${Math.max(edge,Math.min(H-h-edge,y-h/2))}px`;
  },[slot,at]);
  useEffect(()=>{
    function escape(e:KeyboardEvent){if(e.key==='Escape'&&!document.pointerLockElement){e.preventDefault();close();}}
    window.addEventListener('keydown',escape,true);
    return ()=>window.removeEventListener('keydown',escape,true);
  },[close]);
  return <section ref={card} className="treePicker" aria-label="Replace this tree">
    <header>
      <h2>{now==='none'?'Empty place':treeKind(now).name}{now!=='none'&&<bdi lang="he" dir="rtl">{treeKind(now).he}</bdi>}</h2>
      <button className="iconButton" aria-label="Close tree choices" onClick={close}><X/></button>
    </header>
    <TreeChoices slot={slot} {...props}/>
  </section>;
}
