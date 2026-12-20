import { useRef,useState,type KeyboardEvent,type PointerEvent } from 'react';
import { ArrowDown,ArrowLeft,ArrowRight,ArrowUp,RotateCcw,Trash2,Undo2,X as Close } from 'lucide-react';
import { bayLength,bays,bayWidth,carLimits,carRect,changeCar,defaultParking,driveway,onePerUnit,vehicles,walkCenter,walkWidth,type Parking } from './parking';
import { parkingAbove,parkingApproach,southPorch } from './south';

const slotName=(i:number)=>`${bays[i].unit} · ${bays[i].inner?'Inner':'Street'}`;
const directions=[
  {key:'ArrowUp',label:'forward',Icon:ArrowUp,dx:0,dy:1},
  {key:'ArrowLeft',label:'left',Icon:ArrowLeft,dx:-1,dy:0},
  {key:'ArrowRight',label:'right',Icon:ArrowRight,dx:1,dy:0},
  {key:'ArrowDown',label:'back',Icon:ArrowDown,dx:0,dy:-1},
];

// Paint the cars after all four bays: a car may span the line into a vacant bay.
export function ParkingMarks({parking,selected}:{parking:Parking;selected?:number}){
  return <g className="parkingMarks">
    {bays.map(({x,y},i)=><rect key={i} data-bay={i} className="parkingBay" data-active={selected===i}
      x={x-bayWidth/2} y={y-bayLength/2} width={bayWidth} height={bayLength}>
      <title>{slotName(i)} · {bayWidth.toFixed(2)} × {bayLength.toFixed(2)} m</title>
    </rect>)}
    {parking.map((car,i)=>{
      if(car.removed)return null;
      const {x,y}=carRect(i,car),{width,length,id,name}=car.model;
      return <g key={i} data-bay={i} data-parked-car={id} data-active={selected===i} transform={`translate(${x} ${y})`}>
        <title>{slotName(i)} · {name}</title>
        <rect width={width} height={length} rx=".32"/>
        <g transform={`scale(${width} ${length})`}>
          <path d="M.08 .77 Q.5 .85 .92 .77 L.81 .63 H.19Z M.08 .17 Q.5 .11 .92 .17 L.81 .27 H.19Z M.06 .25 L.14 .31 V.6 L.06 .71Z M.94 .25 L.86 .31 V.6 L.94 .71Z"/>
          {id==='tesla'&&<rect x=".2" y=".29" width=".6" height=".32" rx=".045"/>}
          <path d="M.24 .89 L.5 .95 .76 .89 .5 .91Z"/>
        </g>
      </g>;
    })}
  </g>;
}

interface Props {
  parking:Parking;spot:string;select:(parking:Parking,dragging?:boolean)=>void;
  visit:(name:string)=>void;close:()=>void;openMain?:()=>void;
}
export function ParkingPanel({parking,spot,select,visit,close,openMain}:Props){
  const [selected,setSelected]=useState(0),[step,setStep]=useState(5);
  const map=useRef<SVGGElement>(null),grab=useRef<{id:number;index:number;x:number;y:number}|null>(null);
  const car=parking[selected],{model,removed}=car,limits=carLimits(parking,selected);
  const {x,y,X,Y}=driveway;
  function point(e:PointerEvent){
    const m=map.current?.getScreenCTM();
    return m&&new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
  }
  function down(e:PointerEvent<SVGSVGElement>){
    if(e.button!==0||!e.isPrimary||!(e.target instanceof Element))return;
    const slot=e.target.closest('[data-bay]'),p=point(e);
    if(!slot||!p)return;
    const index=Number(slot.getAttribute('data-bay')),c=parking[index];
    setSelected(index);e.currentTarget.focus({preventScroll:true});
    if(c.removed)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current={id:e.pointerId,index,x:p.x*100-c.dx,y:p.y*100-c.dy};
  }
  function drag(e:PointerEvent<SVGSVGElement>){
    const held=grab.current;
    if(!held||e.pointerId!==held.id)return;
    const p=point(e);
    if(p)select(changeCar(parking,held.index,{dx:p.x*100-held.x,dy:p.y*100-held.y}),true);
  }
  function nudge(dx:number,dy:number,cm=step){
    select(changeCar(parking,selected,{dx:car.dx+dx*cm,dy:car.dy+dy*cm}));
  }
  function key(e:KeyboardEvent){
    if(openMain||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLSelectElement)return;
    const d=directions.find(v=>v.key===e.key);
    if(!d&&e.key!=='Delete')return;
    e.preventDefault();e.stopPropagation();
    if(removed)return;
    if(d)nudge(d.dx,d.dy,e.shiftKey?10:step);
    else select(changeCar(parking,selected,{removed:true}));
  }
  function single(){
    const next=onePerUnit(parking,selected);
    if(next[selected].removed)setSelected(bays[selected].mate);
    select(next);
  }
  return <aside className="kitchenPanel parkingPanel" id="parking-options" aria-label="Parking" onKeyDown={key}>
    <div className="kitchenTitle">
      <div><h2>Parking</h2><span>4 bays · {bayWidth.toFixed(2)} × {bayLength.toFixed(2)} m</span></div>
      <button className="iconButton" onClick={close} aria-label="Close parking options"><Close/></button>
    </div>
    {openMain?<div className="parkingIntro">
      <p>The new entrance and four parking bays are on the 26-20 Main plan. This drawing keeps its original gates.</p>
      <button className="primary" onClick={openMain}>Open Main parking</button>
    </div>:<>
      <div className="stairViews" aria-label="Parking views">
        {([[parkingAbove,'Above'],[parkingApproach,'Entrance'],[southPorch,'South door']] as const).map(([v,label])=>
          <button key={v.name} title={v.name} aria-pressed={spot===v.name} onClick={()=>visit(v.name)}>{label}</button>)}
      </div>
      <div className="parkingLayout">
        <svg className="parkingMap" viewBox={`${x-.15} ${-Y-.94} ${X-x+.30} ${Y-y+1.88}`} tabIndex={0} role="application"
          aria-label={`Select or drag a car. Arrows move ${step} cm, Shift + arrows 10 cm. Delete removes the car.`}
          onPointerDown={down} onPointerMove={drag} onLostPointerCapture={()=>{grab.current=null;}}>
          <g transform="scale(1 -1)" ref={map}><ParkingMarks parking={parking} selected={selected}/></g>
          {bays.filter(b=>b.inner).map(b=><text key={b.unit} x={b.x} y={-Y-.33}>{b.unit}</text>)}
          <text transform={`translate(${walkCenter+.16} ${-(Y+y)/2}) rotate(-90)`}>{walkWidth.toFixed(2)} m path</text>
          <text x={walkCenter} y={-y+.68}>STREET</text>
        </svg>
        <div className="parkingSlots" role="group" aria-label="Choose a parking space">
          {bays.map((bay,i)=>bay.inner&&[i,bay.mate].map(j=><button key={j} aria-pressed={selected===j} onClick={()=>setSelected(j)}>
            <span>{slotName(j)}</span>{parking[j].removed?'Empty':parking[j].model.name}
          </button>))}
        </div>
      </div>
      <p className="parkingHint">Drag a car on the plan or use the arrows.</p>
      <div className="parkingModel">
        <select aria-label="Vehicle model" value={model.id} disabled={removed}
          onChange={e=>select(changeCar(parking,selected,{model:vehicles[e.currentTarget.selectedIndex]}))}>
          {vehicles.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <button onClick={()=>select(changeCar(parking,selected,{removed:!removed}))}>
          {removed?<><Undo2/>Restore</>:<><Trash2/>Remove</>}
        </button>
      </div>
      <div className="parkingSize">
        <b>{model.length.toFixed(3)} × {model.width.toFixed(3)} × {model.height.toFixed(3)} m</b>
        <span>Length × width × height · excludes mirrors</span>
      </div>
      <div className="parkingMove">
        <div className="nudge" role="group" aria-label="Move car">
          {directions.map(({key,label,Icon,dx,dy})=>{
            const room=dx<0?car.dx-limits.x:dx>0?limits.X-car.dx:dy<0?car.dy-limits.y:limits.Y-car.dy;
            return <button key={key} disabled={removed||!room} onClick={()=>nudge(dx,dy)}
              aria-label={`Move car ${label}`} title={`${room} cm available ${label}`}><Icon/></button>;
          })}
        </div>
        <div>
          <div className="seg stepChoice" role="group" aria-label="Parking step">
            {[1,5,10].map(cm=><button key={cm} aria-pressed={step===cm} onClick={()=>setStep(cm)}>{cm} cm</button>)}
          </div>
          <output aria-label="Offset from bay centre">{removed?'Empty bay':
            `${car.dx<0?'←':'→'} ${Math.abs(car.dx)} cm · ${car.dy<0?'↓':'↑'} ${Math.abs(car.dy)} cm`}</output>
        </div>
      </div>
      <div className="stairViews parkingActions">
        <button onClick={single} title="Keep the selected car and one from the other house">One car per unit</button>
        <button aria-label="Reset parking" title="Restore the four original cars and positions" onClick={()=>{setSelected(0);select(defaultParking);}}><RotateCcw/>Reset</button>
      </div>
    </>}
  </aside>;
}
