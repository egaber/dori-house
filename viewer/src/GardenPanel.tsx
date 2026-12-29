import { useState } from 'react';
import { ArrowUpRight,Check,Eye,EyeOff,Leaf,Minus,Pause,Plus,RotateCcw,Wind,X } from 'lucide-react';
import drawing from './assets/garden-plan.webp';
import { gardenAbove } from './levels';
import { pergolaLayout,type PergolaDesign } from './pergolaDesign';
import { TreeChoices } from './TreePicker';
import { TreeMap,YardMap,poolSize } from './YardMarks';
import { frontTree,frontTrees,greenOn,picksHere,rearTrees,toggleGreen,type GardenChoice } from './gardenChoices';
import { treeKind } from './trees';
import type { TreeChoice } from './engine';
import { sunDays,yard as inner,yardFacts,yardPlan,yardPlans,type YardId } from './yardPlans';

type Design=PergolaDesign&GardenChoice;
interface Props {
  design:Design;spot:string;select:(change:Partial<Design>)=>void;visit:(name:string)=>void;
  /** The tree that is being replaced. */
  tree:TreeChoice|null;chooseTree:(slot:string|null)=>void;
  breeze:boolean;air:(on:boolean)=>void;cover:()=>void;close:()=>void;
}
const views=[[gardenAbove.name,'Above'],['Garden terrace','Terrace'],['Garden view','Pool'],['Far end of the garden','Far end']] as const;
const area=(v:number)=>v<.05?'None':`${v.toFixed(v<10?1:0)} m²`;
const hours=(v:number)=>`${(Math.round(v*2)/2).toFixed(1).replace('.0','')} h`;
const roof={slats:'Slats',louvers:'Louvers',fabric:'Fabric'} as const;

function Comparison({current}:{current:YardId}){
  const facts=yardPlans.map(y=>({y,f:yardFacts(y.id)}));
  const rows:[string,(i:typeof facts[number])=>string][]=[
    ['Pool',({y})=>y.pool?poolSize(y).replace(' m',''):'None'],['Water',({f})=>area(f.water)],['Lawn',({f})=>area(f.lawn)],
    ['Paving',({f})=>area(f.paving)],['Deck',({f})=>area(f.deck)],['Planting',({f})=>area(f.planting)],
    ['To the glass',({f})=>f.distance===undefined?'–':`${f.distance.toFixed(1)} m`],
    ...sunDays.map(([,label],i)=>[`Sun ${label}`,({f}:typeof facts[number])=>hours(f.sun[i])] as [string,(i:typeof facts[number])=>string]),
  ];
  return <div className="yardTable"><table>
    <thead><tr><th scope="col">Layout</th>{facts.map(({y})=><th key={y.id} scope="col" data-current={y.id===current}>{y.name}</th>)}</tr></thead>
    <tbody>{rows.map(([label,value])=><tr key={label}><th scope="row">{label}</th>
      {facts.map(i=><td key={i.y.id} data-current={i.y.id===current}>{value(i)}</td>)}</tr>)}</tbody>
  </table></div>;
}

function TreeSection({design:d,select,tree,chooseTree}:Pick<Props,'design'|'select'|'tree'|'chooseTree'>){
  const [front]=frontTrees(d.trees),changed=picksHere(d),here=tree&&!tree.at&&tree.slot;
  function original(){
    const kept=Object.entries(d.trees).filter(([slot])=>!changed.includes(slot));
    select({trees:Object.fromEntries(kept)});
  }
  return <section className="yardTrees" aria-label="Trees">
    <h3>Trees</h3>
    <p>Click a tree in the garden, or here on the plan, to put another one in its place.</p>
    <TreeMap plan={yardPlan(d.yard)} picks={d.trees} chosen={tree?.slot} choose={slot=>chooseTree(slot===tree?.slot?null:slot)}/>
    <div className="treeActions">
      <button aria-pressed={tree?.slot===frontTree.slot} onClick={()=>chooseTree(tree?.slot===frontTree.slot?null:frontTree.slot)}>Beside the front pool: {front?treeKind(front.kind).name:'empty'}</button>
      {changed.length>0&&<button onClick={original}><RotateCcw/>Original trees</button>}
    </div>
    {here&&<TreeChoices slot={here} trees={d.trees} select={trees=>select({trees})}/>}
  </section>;
}
const greenParts=[['garden','Garden walls','Ivy over the walls of the garden','Garden view'],['wells','English courtyards','Ivy inside the lightwells of the basement','Lightwell facade']] as const;

export function GardenPanel({design:d,spot,select,visit,tree,chooseTree,breeze,air,cover,close}:Props){
  const [comparing,setComparing]=useState(false);
  const y=yardPlan(d.yard),facts=yardFacts(d.yard),{width,depth}=pergolaLayout(d);
  return <aside id="garden-options" className="kitchenPanel gardenPanel" aria-label="Garden and pool options">
    <div className="kitchenTitle">
      <div><h2>Garden &amp; pool</h2><span>{(inner.X-inner.x).toFixed(2)} × {(inner.Y-inner.y).toFixed(2)} m · rear garden</span></div>
      <button className="iconButton" aria-label="Close garden options" onClick={close}><X/></button>
    </div>
    <div className="stairViews gardenViews" role="group" aria-label="Garden views">
      {views.map(([name,label])=><button key={name} title={name} aria-pressed={spot===name} onClick={()=>visit(name)}>
        {name==='Garden view'&&!y.pool?'Lawn':label}<ArrowUpRight/></button>)}
    </div>
    <div className="yardCards" role="group" aria-label="Garden layout">
      {yardPlans.map(p=><button key={p.id} className="yardCard" data-yard-choice={p.id} aria-pressed={p.id===y.id} onClick={()=>select({yard:p.id})}>
        <span className="yardPicture"><YardMap plan={p} trees={rearTrees(p.id,d.trees)}/>{p.id==='plan'&&<em>Your drawing</em>}</span>
        <span className="yardName"><b>{p.name}</b>{p.id===y.id&&<Check aria-hidden="true"/>}</span>
        <bdi lang="he" dir="rtl">{p.he}</bdi>
      </button>)}
    </div>
    <section className="yardDetail" aria-live="polite" aria-label={`${y.name} details`}>
      <h3>{y.name}</h3>
      <p>{y.note}</p>
      <ul>
        {y.pros.map(t=><li key={t} data-good=""><Plus aria-hidden="true"/>{t}</li>)}
        {y.cons.map(t=><li key={t}><Minus aria-hidden="true"/>{t}</li>)}
      </ul>
      <dl className="yardFacts">
        <div><dt>Pool</dt><dd>{poolSize(y)||'None'}</dd></div>
        <div><dt>Water</dt><dd>{area(facts.water)}</dd></div>
        <div><dt>Lawn</dt><dd>{area(facts.lawn)}</dd></div>
        <div><dt>Paving</dt><dd>{area(facts.paving)}</dd></div>
        <div><dt>Timber deck</dt><dd>{area(facts.deck)}</dd></div>
        <div><dt>Planting</dt><dd>{area(facts.planting)}</dd></div>
      </dl>
      <div className="yardSun">
        <span>Direct sun on the {y.pool?'water':'lawn'}</span>
        {sunDays.map(([date,label],i)=><div key={date}><i style={{height:`${Math.max(4,facts.sun[i]/14*100)}%`}}/><b>{hours(facts.sun[i])}</b>{label}</div>)}
      </div>
      {facts.distance!==undefined&&<p className="yardNote">{facts.distance.toFixed(1)} m from the living room glass to the water.</p>}
    </section>
    <TreeSection design={d} select={select} tree={tree} chooseTree={chooseTree}/>
    <section className="yardGreen" aria-label="Green walls">
      <h3>Green walls <bdi lang="he" dir="rtl">קירות ירוקים</bdi></h3>
      {greenParts.map(([part,name,note,from])=>{
        const on=greenOn(d,part);
        return <div key={part} className="yardCover">
          <div><b>{name}</b><span>{on?note:'Bare walls'}</span></div>
          <button aria-label={`${on?'Remove':'Grow'} ivy: ${name}`} data-green={part} aria-pressed={on} onClick={()=>select({greenWalls:toggleGreen(d,part)})}><Leaf/>{on?'Green':'Bare'}</button>
          <button aria-label={`View: ${name}`} onClick={()=>visit(from)}>View<ArrowUpRight/></button>
        </div>;
      })}
    </section>
    <div className="yardCover">
      <div><b>Terrace cover</b><span>{d.pergola?`${width.toFixed(2)} × ${depth.toFixed(2)} m · ${roof[d.pergolaType]}`:'Hidden'}</span></div>
      <button aria-pressed={d.pergola} onClick={()=>select({pergola:!d.pergola})}>{d.pergola?<><EyeOff/>Hide</>:<><Eye/>Show</>}</button>
      <button onClick={cover}>Edit</button>
    </div>
    <div className="yardCover">
      <div><b>Breeze</b><span>{breeze?'Leaves, grass and water move while in view':'Still air and water'}</span></div>
      <button aria-label={breeze?'Pause the breeze':'Play the breeze'} aria-pressed={breeze} onClick={()=>air(!breeze)}>{breeze?<><Pause/>Pause</>:<><Wind/>Play</>}</button>
    </div>
    <details className="yardMore" onToggle={e=>setComparing(e.currentTarget.open)}>
      <summary>Compare all six layouts</summary>
      {comparing&&<Comparison current={y.id}/>}
      <p>Sun hours are for a clear day in Ra’anana, averaged over the water. They include the shade of this house, but not of neighbours, trees or the pergola. The same six layouts fit every plan of the house.</p>
    </details>
    <details className="yardMore">
      <summary>Supplied garden drawing</summary>
      <a href={drawing} target="_blank" rel="noreferrer"><img src={drawing} alt="Supplied plan of the rear garden with the pool, terrace, deck and planting"/></a>
      <p>The drawing uses the 16 December ground floor, with a second grate and an outside basement stair. The model keeps the 18 December house. No levels are given, so paving, deck and pool edge are flush at ±0.00.</p>
    </details>
    <p className="yardNote">Concept layouts. Check pool setbacks, fencing, structure and drainage with the architect and the pool engineer.</p>
  </aside>;
}
