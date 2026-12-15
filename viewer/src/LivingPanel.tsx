import { ArrowUpRight,Move,RotateCcw,X } from 'lucide-react';
import { FinishSwitch } from './KitchenPanel';
import { byId } from './levels';
import { defaultLiving,livingAbove,livingChairs,livingOverview,livingPieces,livingRoom,maxCoffeeGap,minCoffeeGap,type LivingDesign } from './living';
import { moves,pieceKey,withFurniture } from './furniture';
import { footprint,type Item } from './plan';
import type { Finishes } from './engine';

type Controls={design:Finishes;select:(change:Partial<Finishes>)=>void;visit:(name:string)=>void};
export function LivingChoices({design,select,visit}:Controls){
  const original=design.northSofa==='plan';
  return <div className="livingChoices">
    <FinishSwitch<LivingDesign['northSofa']> label="North sofa" view={()=>visit(livingOverview)} value={design.northSofa}
      select={northSofa=>select(northSofa==='plan'?defaultLiving:{northSofa})}
      options={[['plan','Original'],['glass','North glass'],['garden','Garden view']]}/>
    <FinishSwitch<LivingDesign['chairLayout']|'plan'> label="Armchairs face" view={()=>visit(livingChairs)} value={original?'plan':design.chairLayout}
      select={chairLayout=>select(chairLayout==='plan'?defaultLiving:{northSofa:original?'glass':design.northSofa,chairLayout})}
      options={[['tv','Face TV'],['sofa','Face sofa'],['split','Split']]}/>
  </div>;
}

export function LivingSeat({i}:{i:Item}){
  const {w,d,x,y,a}=i,sofa=i.k==='sofa';
  return <g data-north-seat={sofa?'sofa':'armchair'} transform={`translate(${x} ${y}) rotate(${a})`}>
    <title>{sofa?'North sofa':'Armchair'} · {Math.round(w*100)} × {Math.round(d*100)} cm</title>
    <rect x={-w/2} y={-d/2} width={w} height={d} rx=".10" className="fixture"/>
    <path d={`M${-w/2+.09} ${-.24}V${d/2-.1}h${w-.18}V-.24`} fill="none" stroke="var(--cp-text-muted)" strokeWidth=".12" strokeLinejoin="round"/>
    {sofa&&[-1,1].map(sign=><path key={sign} d={`M${sign*.39} -.44v.74`} stroke="var(--cp-border-strong)" strokeWidth=".025"/>)}
    <path d="M-.145 -.045L0 -.19L.145 -.045" stroke="var(--cp-accent)" strokeWidth=".062" strokeLinecap="round" fill="none"/>
  </g>;
}

function LivingSketch({design,room,custom}:{design:Finishes;room:ReturnType<typeof livingRoom>;custom:boolean}){
  const {x,glass,tv,east}=room;
  const {sofa,chairs,table,rug}=custom?livingPieces(byId.G,withFurniture(byId.G,design)):room;
  const boxes=[sofa,...chairs,table,rug,tv].map(footprint);
  const low=Math.min(12,...boxes.map(b=>b.y-.16)),left=Math.min(x-2.68,...boxes.map(b=>b.x-.16)),right=Math.max(x+2.68,...boxes.map(b=>b.X+.16));
  const facing=custom?'Manually adjusted seating':design.northSofa==='plan'?'Original layout':`${design.northSofa==='glass'?'Sofa by the glass':'Sofa facing the garden'} · ${
    design.chairLayout==='tv'?'both chairs face the TV':design.chairLayout==='sofa'?'both chairs face the sofa':'one chair faces each'}`;
  return <svg className="livingSketch" viewBox={`${left} -16.53 ${right-left} ${16.53-low}`} role="img" aria-label={facing}>
    <text x={x} y={-16.16}>NORTH GLASS</text>
    <g transform="scale(1 -1)">
      <path d={`M${glass.at} 15.98h${glass.w}`} stroke="var(--cp-accent)" strokeWidth=".065"/>
      <rect transform={`rotate(${rug.a} ${rug.x} ${rug.y})`} x={rug.x-rug.w/2} y={rug.y-rug.d/2} width={rug.w} height={rug.d} rx=".06" fill="var(--cp-surface-soft)"
        stroke="var(--cp-border-strong)" strokeWidth=".023" strokeDasharray=".07 .06"/>
      <rect x={tv.x-tv.d/2} y={tv.y-tv.w/2} width={tv.d} height={tv.w} rx=".04" fill="var(--cp-text)"/>
      <ellipse transform={`rotate(${table.a} ${table.x} ${table.y})`} cx={table.x} cy={table.y} rx={table.w/2} ry={table.d/2} fill="var(--cp-surface)" stroke="var(--cp-border-strong)" strokeWidth=".03"/>
      {[sofa,...chairs].map((i,j)=><LivingSeat key={j} i={i}/>)}
    </g>
    <text transform={`translate(${tv.x} ${-tv.y}) rotate(${east?90:-90})`} y=".076" style={{fill:'var(--cp-bg)'}}>TV</text>
  </svg>;
}

export function LivingPanel({design,select,visit,arrange,close}:Controls&{arrange:()=>void;close:()=>void}){
  const original=design.northSofa==='plan',room=livingRoom(byId.G,design),edits=moves(design);
  const custom=[...room.positions.keys()].some(i=>edits[pieceKey(byId.G,i)]);
  return <aside className="kitchenPanel livingPanel" id="living-options" aria-label="North living room">
    <div className="kitchenTitle">
      <div><h2>North living room</h2><span>Garden side · Ground floor</span></div>
      <button className="iconButton" onClick={()=>select(defaultLiving)} aria-label="Reset seating layout" disabled={original} title="Restore the original seating layout"><RotateCcw/></button>
      <button className="iconButton" onClick={close} aria-label="Close living options"><X/></button>
    </div>
    <div className="kitchenFinishes">
      <LivingChoices design={design} select={select} visit={visit}/>
      <FinishSwitch label="Chair style" view={()=>visit(livingChairs)} value={design.chairs} select={chairs=>select({chairs})}
        options={[['upholstered','Upholstered'],['sling','Oak sling']]}/>
    </div>
    <div className="livingPreview">
      <LivingSketch design={design} room={room} custom={custom}/>
      {original?<p>{custom?'The sketch includes your moves in Furniture.':<>Choose <b>North glass</b> or a chair layout to move the sofa to the window.</>}</p>:
        <label>{custom?'Preset gap':'Sofa to coffee table'} <span>{design.coffeeGap} cm</span>
          <input type="range" min={minCoffeeGap} max={maxCoffeeGap} step={1} aria-label="Sofa to coffee table" aria-valuetext={`${design.coffeeGap} cm`}
            value={design.coffeeGap} onChange={e=>select({coffeeGap:e.target.valueAsNumber})}/>
        </label>}
    </div>
    <div className="stairViews">
      <button onClick={()=>visit(livingOverview)}>Overview<ArrowUpRight/></button>
      <button onClick={()=>visit(livingAbove)}>Above<ArrowUpRight/></button>
      <button onClick={()=>visit(livingChairs)}>Chairs<ArrowUpRight/></button>
      <button onClick={arrange} title="Move and rotate individual pieces in Furniture">Move<Move/></button>
    </div>
    <p className="stairNote">{custom?<>Manual moves in <b>Furniture</b> are applied on top of the selected layout.</>:<>Arrows show seat direction. <b>Split</b> faces one chair toward the TV and one toward the sofa.</>}</p>
  </aside>;
}
