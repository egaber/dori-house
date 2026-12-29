import { ArrowUpRight,RotateCcw,X } from 'lucide-react';
import { NumberField } from './ElementControls';
import { defaultHeights,eyeHeight,groundDrop,heightKeys,heightRanges,minCurtainGap,minLedGap,validHeight,type HeightDesign } from './homeDesign';
import { SwitchHeading } from './KitchenPanel';
import { groundClearCm } from './plan';

const height=(drop:number)=>`${((groundClearCm-drop)/100).toFixed(2)} m`;

export function HeightsPanel({design,select,notice,visit,close}:{
  design:HeightDesign;select:(change:Partial<HeightDesign>,sliding?:boolean)=>void;
  notice:(text:string)=>void;visit:(name:string)=>void;close:()=>void;
}){
  const on=design.ceiling==='ground',drop=groundDrop(design),difference=design.glazingDrop-drop;
  const led=on&&design.gypsumGap>=minLedGap,curtains=on&&design.gypsumGap>=minCurtainGap;
  function control(key:keyof typeof heightRanges,label:string,disabled=false){
    const {min,max}=heightRanges[key];
    return <div className="tvHeight">
      <NumberField label={label} value={design[key]} disabled={disabled} update={cm=>{
        if(validHeight(key,cm))select({[key]:cm});
        else notice(`Choose a whole number from ${min} to ${max} cm.`);
      }}/>
      <input type="range" aria-label={label} min={min} max={max} step={1} value={design[key]} disabled={disabled}
        aria-valuetext={`${design[key]} cm`} onChange={e=>select({[key]:e.currentTarget.valueAsNumber},true)}/>
      <small>{min}–{max} cm</small>
    </div>;
  }
  return <aside className="kitchenPanel heightsPanel" aria-label="Heights" id="heights-options">
    <div className="kitchenTitle">
      <div><h2>Heights</h2><span>Walk &amp; ground floor</span></div>
      <button className="iconButton" aria-label="Reset heights" title="Reset heights" onClick={()=>select(defaultHeights)}
        disabled={heightKeys.every(k=>design[k]===defaultHeights[k])}><RotateCcw/></button>
      <button className="iconButton" aria-label="Close heights" onClick={close}><X/></button>
    </div>
    <div className="fitOption">
      <div className="wallHeading"><b>Walk · All floors</b><small>Eye level {eyeHeight(design.personHeight).toFixed(2)} m</small></div>
      {control('personHeight','Person height')}
      <SwitchHeading label="Third-person walk" on={design.thirdPerson} toggle={()=>select({thirdPerson:!design.thirdPerson})}>
        <b>Third-person walk</b>
      </SwitchHeading>
      <small>{design.thirdPerson?'Follow Noam from behind, walking, sitting or lying down. V changes the view. Tight spaces return you to eye level.':'See through the person’s eyes. V changes the view.'}</small>
    </div>
    <div className="wallHeading"><b>Ground floor</b><small>Bare ceiling {height(0)}</small></div>
    <div className="fitOption">
      <div className="wallHeading">
        <b>Windows &amp; sliders</b>
        <button className="wallJump eyebrow" onClick={()=>visit('Facing the garden')}>Garden view<ArrowUpRight/></button>
      </div>
      {control('glazingDrop','Glazing drop')}
      <div className="wallHeading">Glazing top <output>{height(design.glazingDrop)}</output></div>
    </div>
    <div className="fitOption">
      <SwitchHeading label="Gypsum ceiling" on={on} toggle={()=>select({ceiling:on?'none':'ground'})}>
        <b>Gypsum ceiling</b>
      </SwitchHeading>
      {control('gypsumDrop','Gypsum drop',!on)}
      <div className="wallHeading">Finished ceiling <output>{height(drop)}</output></div>
    </div>
    <div className="fitOption">
      <b>Gypsum perimeter</b>
      {control('gypsumGap','Wall gap',!on)}
      <SwitchHeading label="Perimeter LEDs" on={led&&design.perimeterLed} disabled={!led} toggle={()=>select({perimeterLed:!design.perimeterLed})}>
        <b>Perimeter LEDs</b>
      </SwitchHeading>
      <SwitchHeading label="Concealed curtains" on={curtains&&design.curtains} disabled={!curtains} toggle={()=>select({curtains:!design.curtains})}>
        <b>Concealed curtains</b>
      </SwitchHeading>
      <small>{!on?'Turn on Gypsum ceiling to set the horizontal gap from the wall.':
        !curtains?`Allow ${minLedGap} cm for LEDs and ${minCurtainGap} cm for curtain tracks.`:
        'Curtains hang inside the gap at floor-level glazing.'}</small>
    </div>
    <div className="fitOption">
      <small aria-live="polite">{difference===0?'Glazing is level with the ceiling.':
        `Glazing ends ${Math.abs(difference)} cm ${difference>0?'below':'above'} the finished ceiling.`}</small>
      <button className="fitAction" disabled={!difference} onClick={()=>select({glazingDrop:drop})}>Match glazing to ceiling</button>
    </div>
    <p className="stairNote">Both drops start at the bare ceiling. Lowering full-height glass and worktop windows keeps the sills in place. Individual heights in Windows or Plan editor take priority.</p>
  </aside>;
}
