import { memo, useRef } from 'react';
import type { MouseEvent } from 'react';
import { levels,byId } from './levels';
import { stairs,basementFlight,windowTreads } from './navigation';
import type { Step } from './navigation';
import { basementAccess } from './stairAccess';
import { benchLayout } from './entry';
import { islandSeats } from './kitchen';
import { wallParts,wallRect,footprint,placedRect,site } from './plan';
import type { Level,Pt,Rect } from './plan';

const box=(r:Rect)=>({x:r.x,y:r.y,width:r.X-r.x,height:r.Y-r.y});
function Tread({t,style,counted}:{t:Step;style:string;counted?:boolean}){
  const props={className:style,'data-window-tread':counted?t.n:undefined};
  return t.triangle?<polygon {...props} points={t.triangle.map(p=>p.join(',')).join(' ')}/>:<rect {...props} {...box(t.r)}/>;
}
const Drawing=memo(function Drawing({l,mini}:{l:Level;mini:boolean}){
  return <>
    {l.deck.map((r,j)=><rect key={`d${j}`} {...box(r)} className="plot"/>)}
    {l.id==='G'&&<rect {...box(site.yardFeature)} className="yardFeature"/>}
    {l.floor.map((r,j)=><rect key={`s${j}`} {...box(r)} className="slab"/>)}
    {[...l.wet,...l.raw].map((r,j)=><rect key={`r${j}`} {...box(r)} className="wet"/>)}
    {l.items.filter(i=>i.k!=='art'&&i.k!=='rug'&&i.k!=='lamp').map((i,j)=>{
      const r=footprint(i);
      if(i.k==='island')return <g key={j} data-island={i.fit}>
        {islandSeats(i.w,i.d).map((seat,n)=><rect key={n} {...box(placedRect(i,seat.bounds))} rx=".13" className="fixture" data-stool={n+1}/>)}
        <rect {...box(r)} className="fixture"><title>Six-seat island</title></rect>
      </g>;
      if(i.k==='entryCloset'){
        const seat=placedRect(i,benchLayout(i.w,i.d,l.clear,i.style===1).seat);
        return <g key={j} data-welcome-seat=""><rect {...box(r)} className="fixture"/><rect {...box(seat)} className="plot"><title>Built-in oak bench</title></rect></g>;
      }
      return ['coffee','dining','plant'].includes(i.k)?<ellipse key={j} cx={i.x} cy={i.y} rx={(r.X-r.x)/2} ry={(r.Y-r.y)/2} className="fixture"/>:
        <rect key={j} {...box(r)} rx={i.k==='sofa'||i.k==='bed'?.09:.015} className="fixture"/>;
    })}
    {stairs.filter(s=>s.lower===l.id).map((s,k)=><g key={k} transform={`translate(${-l.offset[0]} ${-l.offset[1]})`}>
      {s.steps.map((t,j)=><Tread key={j} t={t} style={t.h>byId[s.lower].ffl+.99?'treadOver':'tread'}/>)}
    </g>)}
    {stairs.filter(s=>s.upper===l.id).map((s,k)=>{
      const [x,y]=s.path[s.path.length-1],prev=s.path[s.path.length-2],dx=Math.sign(prev[0]-x),dy=Math.sign(prev[1]-y);
      return <g key={`down${k}`} data-stair-down={`${s.upper}-${s.lower}`} transform={`translate(${-l.offset[0]} ${-l.offset[1]})`}>
        {s.holes.map((r,j)=><rect key={j} {...box(r)} className="treadDown"/>)}
        {s===basementFlight&&windowTreads.map(t=><Tread key={`w${t.n}`} t={t} style="fiveTreads" counted/>)}
        <path className="descentArrow" d={`M${x},${y}l${dx*.83},${dy*.83}m${-.21*(dx+dy)},${-.21*(dy-dx)}l${.21*(dx+dy)},${.21*(dy-dx)}l${-.21*(dx-dy)},${-.21*(dy+dx)}`}/>
        {!mini&&<text className="descentLabel" transform={`translate(${x-dx*.34} ${y-dy*.34}) scale(1 -1)`} textAnchor="middle">{s===basementFlight?`DN · ${basementAccess.count}`:'DN'}</text>}
      </g>;
    })}
    {l.walls.map((w,j)=><g key={j}>
      {wallParts(w,l.clear).filter(s=>s.type==='wall'&&(s.bottom===0&&s.top>.09)).map((s,k)=><rect key={k} {...box(s.bounds)} className={s.top<1.6?'lowWall':'wall'}/>)}
      {w.gaps.filter(g=>g.id&&!g.leaf).map(g=><rect key={g.id} {...box(wallRect(w,g.at,g.at+g.w,.048))} className="window"/>)}
      {w.gaps.filter(g=>g.leaf).map(g=><g key={g.at} data-door={g.leaf}>
        <title>{g.leaf==='concealed'?'Concealed room door':'Entrance door'}</title>
        {g.leaf==='concealed'?<path className="treadOver" d={`M${g.at} ${basementAccess.lip}h${g.w}`}/>:
          <rect {...box(wallRect(w,g.at,g.at+g.w,.086))} className="lowWall"/>}
      </g>)}
    </g>)}
    {!mini&&l.stops.map((s,j)=><g key={j} transform={`translate(${s.pos[0]} ${s.pos[1]}) scale(1 -1)`}>
      <circle r=".265" className="pin"/><text className="pinText" y=".095" textAnchor="middle">{j+1}</text>
    </g>)}
  </>;
});
export function PlanView({l,mini=false,position,yaw=0,points=[],control,onPoint}:{l:Level;mini?:boolean;position?:Pt;yaw?:number;points?:Pt[];control?:number;onPoint?:(p:Pt)=>void}){
  const ref=useRef<SVGGElement>(null);
  const siteView=l.id==='G'&&(!mini||(position&&(position[1]>17.1||position[1]<-.6||position[0]>12.9)));
  const bounds=siteView?[-1.3,-29.3,17.6,36.4]:l.id==='A'?[-.94,-14.5,14.4,17.85]:[-1.05,l.id==='B'?-18.55:-17.1,l.id==='B'?15.5:14.6,l.id==='B'?19.6:18.15];
  const dim=control!==undefined?l.dims[control]:undefined;
  const measure=points.length===2?points:dim?[dim.from,dim.to]:null;
  function click(e:MouseEvent<SVGSVGElement>){
    if(!onPoint)return;const m=ref.current?.getScreenCTM();if(!m)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());onPoint([p.x,p.y]);
  }
  return <svg className={`planDrawing ${mini?'miniDrawing':''}`} aria-label={`${l.name} model plan, sheet-up orientation`} role="img" viewBox={bounds.join(' ')} onClick={click}>
    <g ref={ref} transform="scale(1 -1)">
      <Drawing l={l} mini={mini}/>
      {measure&&<g className="measureLine">
        <line x1={measure[0][0]} y1={measure[0][1]} x2={measure[1][0]} y2={measure[1][1]}/>
        {measure.map(([x,y],j)=><circle key={j} cx={x} cy={y} r=".12"/>)}
      </g>}
      {points.length===1&&<circle cx={points[0][0]} cy={points[0][1]} r=".15" className="measureDot"/>}
      {position&&<g transform={`translate(${position[0]} ${position[1]}) rotate(${yaw*180/Math.PI})`}>
        <path className="heading" d="M 0 0 L -.72 1.64 Q 0 1.99 .72 1.64 Z"/>
        <circle r={mini?.39:.23} className="you"/>
      </g>}
    </g>
    {!mini&&<g transform={`translate(${bounds[0]+.30} ${bounds[1]+bounds[3]-.24})`} className="scaleBar">
      <path d="M0 -.20V0H2V-.20" fill="none" stroke="var(--cp-text)" strokeWidth=".055"/>
      <text x="2.16" y=".02" fill="var(--cp-text)" fontSize=".38">2 m</text>
    </g>}
  </svg>;
}
export const floorTag=(id:string)=>({B:'B1',G:'G',F:'01',A:'02'})[id]??id;
export const elevation=(l:Level)=>`${l.ffl>0?'+':''}${l.ffl.toFixed(2)} m${l.id==='A'?'*':''}`;
export function FloorTabs({current,select}:{current:string;select:(id:Level['id'])=>void}){
  return <div className="floorTabs" aria-label="Drawing level">{levels.map(l=><button key={l.id} aria-pressed={current===l.id} onClick={()=>select(l.id)}>{l.name}</button>)}</div>;
}
