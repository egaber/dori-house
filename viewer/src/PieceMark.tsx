import { northSet,seatParts,southSet,type SeatDesign } from './furniture';
import { frontBody,islandLayout } from './gardenDesign';
import type { Item } from './plan';

function Seat({i}:{i:Item}){
  const {w,d}=i;
  return <>
    <rect x={-w/2} y={-d/2} width={w} height={d} rx=".10" className="fixture"/>
    <rect x={-w/2+.045} y={d/2-.19} width={w-.09} height=".145" rx=".066" className="seam"/>
    {w>1&&<path className="seam" d={`M0 ${d/2-.19}V${-d/2} M${-w/2+.14} ${d/2-.19}V${-d/2+.04} M${w/2-.14} ${d/2-.19}V${-d/2+.04}`}/>}
  </>;
}

export const pieceTransform=({x,y,a,editScale=1}:Item)=>
  `translate(${x} ${y}) rotate(${a})${editScale===1?'':` scale(${editScale})`}`;

export function PieceMark({i,id,design,label,selected=false,blocked=false,interactive=false}:{
  i:Item;id:string;design?:SeatDesign;label:string;selected?:boolean;blocked?:boolean;interactive?:boolean;
}){
  if(i.deleted)return null;
  const {w,d,x,y,a,k,style,editScale=1}=i;
  const hob=i.k==='island'?(i.fit==='oak'?islandLayout(i):frontBody(i)).hob:null;
  const chair=k==='armchair'||k==='entryArmchair'||k==='lounge'||k==='sofa'||k==='patioSeat';
  const oval=k==='coffee'||k==='patioTable'||k==='dining'&&!(id===northSet&&design?.northSeats===8||id===southSet&&w!==d)||k==='plant'||k==='hamper'||k==='lamp'||(k==='rug'&&style!==0);
  return <g transform={pieceTransform(i)} className={`pieceMark ${k}${selected?' selected':''}${blocked?' blocked':''}`}
    data-piece={interactive?id:undefined} data-pose={`${x.toFixed(3)},${y.toFixed(3)},${a.toFixed(2)}`} aria-label={label}>
    <title>{label} · {Math.round(w*editScale*100)} × {Math.round(d*editScale*100)} cm</title>
    {seatParts(i,id,design).map((c,j)=><g key={j} transform={pieceTransform(c)} data-stool={hob?j+1:undefined}><Seat i={c}/></g>)}
    {chair?<Seat i={i}/>:oval?<ellipse rx={w/2} ry={d/2} className="fixture"/>:
      <rect x={-w/2} y={-d/2} width={w} height={d} rx={k==='rug'?0:.045} className="fixture"/>}
    {k==='bed'&&<>
      <rect x={-w/2+.10} y={d/2-.47} width={w-.20} height=".35" rx=".09" className="seam"/>
      <path className="seam" d={`M${-w/2} ${d/2-.59}h${w}M${-w/2} ${-d/2+.4}h${w}`}/>
    </>}
    {k==='desk'&&<rect x="-.2" y={d/2-.14} width=".4" height=".045" rx=".02" className="seam"/>}
    {hob&&<rect x={hob.x-hob.w/2} y={hob.y-hob.d/2} width={hob.w} height={hob.d} rx=".025" className="seam"/>}
    {k==='plant'&&[0,60,120].map(a=><ellipse key={a} rx={w*.39} ry={d*.11} transform={`rotate(${a})`} className="seam"/>)}
    {(k==='coffee'||k==='dining'||k==='patioTable'||k==='lamp')&&<circle r={Math.min(w,d)*.125} className="seam"/>}
    {selected&&<>
      <rect className="pieceContour" x={-w/2-.06} y={-d/2-.06} width={w+.12} height={d+.12} rx=".11"/>
      {chair&&<path className="frontArrow" d={`M-.10 ${-d/2-.12}h.20l-.10 -.115Z`}/>}
    </>}
  </g>;
}
