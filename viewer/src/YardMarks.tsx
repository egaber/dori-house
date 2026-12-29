import type { KeyboardEvent } from 'react';
import { rearTrees } from './gardenChoices';
import type { WallFace } from './gardenWalls';
import { byId } from './levels';
import { rearWell } from './plan';
import type { Pt,Rect } from './plan';
import { treeKind,type TreePicks,type YardTree } from './trees';
import { barCounter,yardGrounds,yardWalls,type Fitting,type YardPlan } from './yardPlans';
import './yardPanel.css';

const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});
const points=(shape:Pt[])=>shape.map(p=>p.map(v=>+v.toFixed(3)).join()).join(' ');
const labels:Record<Fitting['k'],string>={
  bar:'Outdoor bar and grill',stool:'Bar stool',dining:'Dining table for eight',chair:'Dining chair',sofa:'Garden sofa',armchair:'Armchair',
  coffee:'Coffee table',sunbed:'Sunbed',lounge:'Lounge chair',side:'Side table',shower:'Outdoor shower',planter:'Raised bed',bench:'Bench',firepit:'Fire pit',
};

function FittingMark({f}:{f:Fitting}){
  const {k,w,d}=f;
  return <g className="yardPiece" data-yard-piece={k} transform={`translate(${f.x} ${f.y}) rotate(${f.a})`}>
    <title>{labels[k]}</title>
    {k==='shower'||k==='firepit'||k==='stool'?<circle r={w/2}/>:<rect x={-w/2} y={-d/2} width={w} height={d} rx={k==='bar'||k==='bench'||k==='planter'?.02:.09}/>}
    {k==='sunbed'&&<path d={`M${-w/2} ${d/2-.62}H${w/2}M${-w*.33} ${d/2-.10}H${w*.33}`}/>}
    {k==='planter'&&<path className="yardCrop" d={[-.3,0,.3].map(v=>`M${-w*.42} ${v*Math.min(w,d)*.9}H${w*.42}`).join('')}/>}
    {k==='firepit'&&<circle className="yardFire" r={w/4}/>}
    {k==='sofa'&&<path d={`M${-w/2+.12} ${-d/2+.26}H${w/2-.12}M${-w/6} ${-d/2+.26}V${d/2}M${w/6} ${-d/2+.26}V${d/2}`} transform="scale(1 -1)"/>}
    {(k==='armchair'||k==='lounge')&&<path d={`M${-w/2+.10} ${d/2-.22}H${w/2-.10}`}/>}
    {k==='chair'&&<path d={`M${-w/2+.05} ${d/2-.10}H${w/2-.05}`}/>}
  </g>;
}
export function TreeMark({t:{x,y,r,kind}}:{t:YardTree}){
  return <g className={`yardTree ${kind}`}><title>{treeKind(kind).name}</title><circle cx={x} cy={y} r={r}/><circle cx={x} cy={y} r=".07" className="yardTrunk"/></g>;
}
/** A climber along walls, on the side that it covers. */
export function IvyMarks({faces}:{faces:readonly WallFace[]}){
  const deep=.13;
  return <g className="yardIvy"><title>Green wall · ivy</title>
    {faces.map(({axis,line,out,lo,hi},i)=>{
      const near=Math.min(line,line+out*deep);
      return <rect key={i} {...(axis==='x'?{x:lo,y:near,width:hi-lo,height:deep}:{x:near,y:lo,width:deep,height:hi-lo})}/>;
    })}
  </g>;
}

/** The rear garden in plan metres, y up. Used on the plan and in the layout cards. */
export function YardMarks({plan,trees=plan.trees}:{plan:YardPlan;trees?:readonly YardTree[]}){
  const pool=plan.pool,patches=(deck:boolean)=>plan.patches.map((p,i)=>(p.kind==='deck')===deck&&
    <polygon key={i} className={`yard-${p.kind}`} points={points(p.shape)}/>);
  return <g data-yard={plan.id}>
    {yardGrounds.map((r,i)=><rect key={i} {...box(r)} className="yard-bed"><title>Planting</title></rect>)}
    {patches(false)}
    {pool&&<g>
      <title>{`Garden pool · ${poolSize(plan)}`}</title>
      <rect {...box(pool.outer)} className="yardCoping"/><rect {...box(pool.water)} className="yardWater"/>
      {pool.steps.map((s,i)=><rect key={i} {...box(s.r)} className="yardStep"/>)}
    </g>}
    {patches(true)}
    <rect {...box(barCounter.back)} className="yardPiece"/>
    {plan.fittings.map((f,i)=><FittingMark key={i} f={f}/>)}
    {trees.map(t=><TreeMark key={t.slot} t={t}/>)}
    {yardWalls.map((r,i)=><rect key={i} {...box(r)} className="yardWall"/>)}
  </g>;
}

const labelAt=(r:Rect):Pt=>[(r.x+r.X)/2,(r.y+r.Y)/2];
/** Overall size to the outside of the coping, the way the garden drawing dimensions it. */
export function poolSize({pool}:YardPlan){
  if(!pool)return '';
  const {x,y,X,Y}=pool.outer,w=X-x,d=Y-y;
  return `${Math.max(w,d).toFixed(2)} × ${Math.min(w,d).toFixed(2)} m`;
}
const house=byId.G.floor.reduce((X,r)=>Math.max(X,r.X),0);
const glass=byId.G.walls.filter(w=>w.axis==='x'&&w.line>15.9).flatMap(w=>w.gaps);
function Miniature({plan,trees}:{plan:YardPlan;trees?:readonly YardTree[]}){
  return <>
    <rect x="0" y="14.7" width={house} height="1.24" className="yardHouse"/>
    <rect x="0" y="15.94" width={house} height=".22" className="yardFacade"/>
    {glass.map(g=><rect key={g.at} x={g.at} y="15.96" width={g.w} height=".18" className="yardGlass"/>)}
    <YardMarks plan={plan} trees={trees}/>
    <rect {...box(rearWell)} className="yardGrate"/>
  </>;
}
const west=yardWalls[0].x,frame=`${west-.1} -28.2 15.6 13.4`;
/** A complete miniature: the rear rooms, their glass and the garden behind them. */
export function YardMap({plan,trees}:{plan:YardPlan;trees?:readonly YardTree[]}){
  const pool=plan.pool&&labelAt(plan.pool.water),tall=plan.pool&&plan.pool.outer.Y-plan.pool.outer.y>plan.pool.outer.X-plan.pool.outer.x;
  return <svg className="yardMap" viewBox={frame} aria-hidden="true">
    <g transform="scale(1 -1)"><Miniature plan={plan} trees={trees}/></g>
    {pool&&<text transform={`translate(${pool[0]} ${-pool[1]})${tall?' rotate(-90)':''}`} dy=".22" textAnchor="middle">{poolSize(plan)}</text>}
  </svg>;
}

/** The places for trees in a garden, to choose one from. An empty place shows as a dashed circle. */
export function TreeMap({plan,picks,chosen,choose}:{plan:YardPlan;picks:TreePicks;chosen?:string;choose:(slot:string)=>void}){
  const now=new Map(rearTrees(plan.id,picks).map(t=>[t.slot,t]));
  return <svg className="yardMap treeMap" viewBox={frame} role="group" aria-label="Trees in the rear garden">
    <g transform="scale(1 -1)">
      <Miniature plan={plan} trees={[]}/>
      {plan.trees.map((place,i)=>{
        const t=now.get(place.slot),r=t?.r??.5,name=t?treeKind(t.kind).name:'Empty place';
        const press=(e:KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(place.slot);}};
        return <g key={place.slot} className={`yardTree ${t?.kind??'empty'}`} role="button" tabIndex={0} aria-pressed={place.slot===chosen} aria-label={`${name}, place ${i+1}`}
          data-tree-slot={place.slot} onClick={()=>choose(place.slot)} onKeyDown={press}>
          <title>{`${name} · click to ${t?'replace':'plant'}`}</title>
          <circle cx={place.x} cy={place.y} r={r}/><circle cx={place.x} cy={place.y} r=".10" className="yardTrunk"/>
        </g>;
      })}
    </g>
  </svg>;
}
