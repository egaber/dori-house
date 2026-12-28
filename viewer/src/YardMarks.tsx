import { rearWell } from './plan';
import type { Pt,Rect } from './plan';
import { barCounter,yard,yardGrounds,type Fitting,type YardPlan } from './yardPlans';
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

/** The rear garden in plan metres, y up. Used on the plan and in the layout cards. */
export function YardMarks({plan,fittings=true}:{plan:YardPlan;fittings?:boolean}){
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
    {fittings&&<>
      <rect {...box(barCounter.back)} className="yardPiece"/>
      {plan.fittings.map((f,i)=><FittingMark key={i} f={f}/>)}
      {plan.trees.map((t,i)=><g key={i} className={`yardTree ${t.crown}`}><title>{t.crown==='screen'?'Evergreen screen':t.crown==='willow'?'Weeping willow':'Tree'}</title>
        <circle cx={t.x} cy={t.y} r={t.r}/><circle cx={t.x} cy={t.y} r=".07" className="yardTrunk"/></g>)}
    </>}
    <path className="yardWall" d={`M0 ${yard.y}H${yard.x}V${yard.Y}H${yard.X}V${yardGrounds[2].y}H15.40V28.06H0Z`}/>
  </g>;
}

const labelAt=(r:Rect):Pt=>[(r.x+r.X)/2,(r.y+r.Y)/2];
/** Overall size to the outside of the coping, the way the garden drawing dimensions it. */
export function poolSize({pool}:YardPlan){
  if(!pool)return '';
  const {x,y,X,Y}=pool.outer,w=X-x,d=Y-y;
  return `${Math.max(w,d).toFixed(2)} × ${Math.min(w,d).toFixed(2)} m`;
}
/** A complete miniature: the rear rooms, their glass and the garden behind them. */
export function YardMap({plan}:{plan:YardPlan}){
  const pool=plan.pool&&labelAt(plan.pool.water),tall=plan.pool&&plan.pool.outer.Y-plan.pool.outer.y>plan.pool.outer.X-plan.pool.outer.x;
  return <svg className="yardMap" viewBox="-.1 -28.2 15.6 13.4" aria-hidden="true">
    <g transform="scale(1 -1)">
      <rect x="0" y="14.7" width="11.89" height="1.24" className="yardHouse"/>
      <rect x="0" y="15.94" width="11.89" height=".22" className="yardFacade"/>
      {[[.92,4.92],[6.97,10.97]].map(([x,X])=><rect key={x} x={x} y="15.96" width={X-x} height=".18" className="yardGlass"/>)}
      <YardMarks plan={plan}/>
      <rect {...box(rearWell)} className="yardGrate"/>
    </g>
    {pool&&<text transform={`translate(${pool[0]} ${-pool[1]})${tall?' rotate(-90)':''}`} dy=".22" textAnchor="middle">{poolSize(plan)}</text>}
  </svg>;
}
