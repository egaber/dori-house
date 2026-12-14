import { useState,useRef,useEffect,useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { Footprints,Layers3,Box,Map as MapIcon,HelpCircle,Sun,Sunset,Focus,Compass,ArrowUpRight,ArrowUp,ArrowLeft,ArrowRight,ArrowDown,X,ChevronDown,MousePointer2,Ruler,Navigation,Info,Move,RotateCcw,Camera,Armchair } from 'lucide-react';
import { Tour,initial } from './engine';
import { loadAssets } from './assets';
import { PhotoStudio } from './PhotoStudio';
import type { State,Mode } from './engine';
import type { RailFinish } from './materials';
import { levels,byId } from './levels';
import { PlanView,FloorTabs,elevation,floorTag } from './PlanView';
import { activePlan,options } from './options';
const drawings=import.meta.glob<string>('./assets/plan-*.webp',{eager:true,import:'default'});
const drawing=(id:Id)=>drawings[`./assets/plan-${activePlan.sheet}-${id}.webp`];
function finishUrl(finish:RailFinish){
  const url=new URL(location.href);
  if(finish==='white')url.searchParams.set('mesh',finish);
  else url.searchParams.delete('mesh');
  return url;
}
function choosePlan(id:string,finish:RailFinish){
  const url=finishUrl(finish);
  url.searchParams.set('plan',id);
  location.assign(url.href);
}
import type { Id,Pt } from './plan';
import './style.css';

type Panel='plan'|'help'|'photo'|null;
function Mark(){return <svg className="mark" viewBox="0 0 38 40" fill="none" aria-hidden="true"><g stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M3 32V13L21 5l14 7v19l-17 8zM3 13l15 7 17-8M18 20v19M3 20l15 7 17-8M3 26l15 7 17-8M9 10V7l12-5 9 4v4"/><path d="M9 16v5m4-3v5m11-6v5m5-7v5"/></g></svg>;}
function App(){
  const canvas=useRef<HTMLCanvasElement>(null),tour=useRef<Tour|null>(null),dialog=useRef<HTMLDialogElement>(null);
  const [s,setS]=useState<State>(initial),[ready,setReady]=useState(false),[error,setError]=useState(''),[msg,setMsg]=useState('');
  const [panel,setPanel]=useState<Panel>(null),[sheet,setSheet]=useState<Id>('G'),[tab,setTab]=useState<'drawing'|'evidence'>('drawing');
  const [tool,setTool]=useState<'place'|'measure'>('place'),[pts,setPts]=useState<Pt[]>([]),[control,setControl]=useState<number|undefined>(undefined),[sheetMsg,setSheetMsg]=useState('');
  const [fast,setFast]=useState(false),[source,setSource]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const message=useCallback((text:string)=>{setMsg(text);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setMsg(''),4600);},[]);
  useEffect(()=>{
    let active=true;
    async function prepare(){
      try{const assets=await loadAssets();if(!active)return;tour.current=new Tour(canvas.current!,assets,setS,message);setReady(true);}
      catch(e){if(!active)return;const detail=e instanceof Error?e.message:String(e);console.error('Walkthrough initialization failed:',e);setError(detail);}
    }
    void prepare();
    return ()=>{active=false;tour.current?.dispose();if(timer.current)clearTimeout(timer.current);};
  },[message]);
  useEffect(()=>{
    const d=dialog.current;if(!d)return;tour.current?.pause(!!panel);
    if(panel&&!d.open)d.showModal();else if(!panel&&d.open)d.close();
  },[panel,ready]);
  function resetSheet(id:Id){setSheet(id);setPts([]);setControl(undefined);setSheetMsg('');}
  function open(p:Panel){resetSheet(s.id);setSource(false);setTab('drawing');setTool('place');setPanel(p);}
  function visit(id:Id,j:number){if(!tour.current)return;tour.current.visit(id,j);setPanel(null);canvas.current?.focus({preventScroll:true});}
  function chooseRail(finish:RailFinish){
    if(!tour.current||tour.current.state.rail===finish)return;
    tour.current.rail(finish);
    try{history.replaceState(history.state,'',finishUrl(finish));}
    catch(e){
      if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
      message('Mesh changed. This browser cannot save the finish in the local URL.');
    }
  }
  function planClick(p:Pt){
    if(tool==='measure'){setControl(undefined);setPts(old=>old.length===1?[old[0],p]:[p]);setSheetMsg('');return;}
    if(!tour.current){setSheetMsg('3D is unavailable. Use Measure to inspect model distances.');return;}
    if(tour.current.place(sheet,...p)){setPanel(null);canvas.current?.focus({preventScroll:true});}
    else setSheetMsg('That point is not open floor. Choose a clear space away from furniture, walls and stairs.');
  }
  const here=byId[s.id],draw=byId[sheet],locked=s.locked;
  const modeName={walk:'Walk',cutaway:'Cutaway',house:'Exterior'}[s.mode];
  function joy(e:React.PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect(),rx=(e.clientX-box.left-box.width/2)/(box.width*.42),ry=-(e.clientY-box.top-box.height/2)/(box.height*.42),v=Math.max(1,Math.hypot(rx,ry));
    tour.current?.joystick(rx/v,ry/v);
  }
  return <main className="app" data-ready={ready?'yes':error?'error':'loading'} data-mode={s.mode} data-floor={s.id} data-seated={s.seated?'yes':'no'}>
    <header className="mast">
      <div className="identity"><Mark/><div><h1>Dori House</h1><span>ARCHITECTURAL WALKTHROUGH</span></div></div>
      <div className="modes" aria-label="3D view">{([['walk',Footprints,'Walk'],['cutaway',Layers3,'Cutaway'],['house',Box,'Exterior']] as const).map(([m,I,label])=><button key={m} disabled={!ready} aria-pressed={s.mode===m} onClick={()=>tour.current?.mode(m as Mode)}><I/>{label}</button>)}</div>
      <div className="topActions"><button className="planButton" onClick={()=>open('plan')}><MapIcon/><span>Floor plan</span></button><button className="iconButton" aria-label="Walkthrough help" title="Controls and model information" onClick={()=>open('help')}><HelpCircle/></button></div>
    </header>
    <section className="viewport" aria-label="Architectural viewer">
      <canvas ref={canvas} className="scene" tabIndex={0} aria-label="3D house. Use W A S D to move and arrow keys or drag to look."/>
      {(!ready&&!error)&&<div className="splash"><Mark/><h2>Opening the house</h2><p>Preparing surfaces, daylight and four furnished levels.</p></div>}
      {error&&<div className="splash"><Box/><h2>3D could not start</h2><p>Open this file in a current desktop browser with WebGL 2 and graphics acceleration enabled.</p><details><summary>Technical detail</summary>{error}</details><button className="primary" onClick={()=>open('plan')}>Explore the floor plans</button></div>}
      <div className="sceneChoices">
        <label className="sceneLabel"><span className="indicator"/>PLAN
          <select aria-label="Plan option" value={activePlan.id} onChange={e=>choosePlan(e.target.value,s.rail)}>
            {options.map(o=><option key={o.id} value={o.id}>{o.label} · {o.date}</option>)}
          </select>
        </label>
        {ready&&<div className="seg stairFinish" role="group" aria-label="Stair mesh">
          <span className="eyebrow">STAIR MESH</span>
          {(['black','white'] as const).map(finish=><button key={finish} aria-pressed={s.rail===finish} onClick={()=>chooseRail(finish)}
            onPointerUp={e=>{
              // Chromium can suppress the first click after a two-finger walk.
              if(e.pointerType==='touch'&&e.isPrimary&&document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)chooseRail(finish);
            }}>
            {finish==='black'?'Black':'White'}
          </button>)}
        </div>}
      </div>
      {ready&&<>
        <nav className="rail" aria-label="Switch floor"><span>LEVEL</span>{[...levels].reverse().map(l=><button key={l.id} aria-label={`Go to ${l.name}`} aria-pressed={s.id===l.id} title={`${l.name} · ${elevation(l)}`} onClick={()=>tour.current?.level(l.id)}>{floorTag(l.id)}</button>)}</nav>
        <button className="mini" onClick={()=>{open('plan');setSource(true);}} title="View the original drawing" aria-label="Expand location map">
          <div className="miniHead"><span>{drawing(s.id)?'PDF':'MODEL'} · {s.id}</span><ArrowUpRight/></div>
          {drawing(s.id)?<div className="sourceMap">
            <img src={drawing(s.id)} alt={here.name}/>
            {s.id==='G'&&s.mode==='walk'&&s.x>=0&&s.x<=12&&s.y>=0&&s.y<=16.16&&
              <i style={{left:`${100*((activePlan.id==='east'?21:14)+s.x*28.35)/370}%`,top:`${100*(475-s.y*28.35)/490}%`,transform:`translate(-50%,-50%) rotate(${-s.yaw}rad)`}}/>}
          </div>:<PlanView l={here} mini position={s.mode==='walk'?[s.x,s.y]:undefined} yaw={s.yaw}/>}
        </button>
        <div className="sceneTools">
          {(s.canSit||s.seated)&&<button aria-label={s.seated?'Stand up':'Sit on bench'} title="Sit or stand (E)" aria-keyshortcuts="E" onClick={()=>{tour.current?.useBench();canvas.current?.focus({preventScroll:true});}}><Armchair/>{s.seated?'Stand up':'Sit on bench'}</button>}
          <button className="photoButton" aria-label="Take a photo" title="Capture this view without controls" onClick={()=>open('photo')}><Camera/>Photo</button>
          <button aria-label={`Lighting: ${s.light==='day'?'Daylight':'Golden hour'}. Switch lighting`} title="Switch daylight" onClick={()=>tour.current?.light(s.light==='day'?'late':'day')}>{s.light==='day'?<Sun/>:<Sunset/>}<span>{s.light==='day'?'Daylight':'Golden hour'}</span></button>
          {s.mode==='walk'&&<button className="immersive" aria-label="Toggle free look" title="Free look (Esc to release)" onClick={()=>tour.current?.immerse()}><Focus/></button>}
        </div>
        {s.mode==='walk'&&<div className="joystick" role="group" aria-label="Touch movement pad" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);joy(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))joy(e);}} onPointerUp={()=>tour.current?.joystick(0,0)} onLostPointerCapture={()=>tour.current?.joystick(0,0)} onPointerCancel={()=>tour.current?.joystick(0,0)}><ArrowUp/><ArrowLeft/><Move/><ArrowRight/><ArrowDown/></div>}
      </>}
      {!!msg&&<div className="toast" role="status">{msg}</div>}
    </section>
    <footer className="dock">
      <div className="dest"><div className="destinationIcon"><Compass/></div><div><label htmlFor="viewpoint">VIEWPOINT</label>
        <div className="selectWrap"><select id="viewpoint" value={levels.flatMap(l=>l.stops.map(t=>t.name)).includes(s.spot)?s.spot:''} disabled={!ready} onChange={e=>{
          for(const l of levels){const j=l.stops.findIndex(v=>v.name===e.target.value);if(j>=0){visit(l.id,j);break;}}
        }}><option value="" disabled>{s.spot}</option>{levels.map(l=><optgroup key={l.id} label={l.name}>{l.stops.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</optgroup>)}</select><ChevronDown/></div></div></div>
      <div className="hint desktopHint">{s.mode==='walk'?<><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move</span><span>{locked?<><kbd>Esc</kbd> release mouse</>:<><MousePointer2/> drag to look</>}</span></>:<><span><MousePointer2/> drag to orbit</span><span>Scroll to zoom</span></>}</div>
      <div className="hint touchHint">{s.mode==='walk'?'Pad to walk · drag to look':'Drag to orbit · pinch to zoom'}</div>
      <div className="levelRead"><span>FLOOR DATUM</span><strong>{elevation(here)}</strong></div>
      <button className="iconButton reset" disabled={!ready} title="Reset current level viewpoint" aria-label="Reset viewpoint" onClick={()=>visit(s.id,0)}><RotateCcw/></button>
    </footer>
    <dialog ref={dialog} onCancel={()=>setPanel(null)} onClose={()=>setPanel(null)} onClick={e=>{if(e.target===dialog.current)setPanel(null);}} aria-label={panel==='plan'?'Floor plan and dimensions':panel==='photo'?'Photo studio':'Walkthrough guide'}>
      <div className="dialogBody"><div className="dialogTitle"><div><span className="eyebrow">{panel==='plan'?'DRAWING ROOM':panel==='photo'?'MODERN BOHO COLLECTION':'FIELD GUIDE'} &nbsp; / &nbsp; DORI HOUSE</span><h2>{panel==='plan'?'Floor plan & dimensions':panel==='photo'?'Photo studio':'Inside the walkthrough'}</h2></div><button autoFocus className="iconButton" onClick={()=>setPanel(null)} aria-label="Close dialog"><X/></button></div>
      {panel==='photo'&&tour.current?<PhotoStudio tour={tour.current}/>:panel==='plan'?<>
        <FloorTabs current={sheet} select={resetSheet}/>
        <div className="seg planSwitch"><button aria-pressed={!source} onClick={()=>setSource(false)}>Interactive model</button><button aria-pressed={source} onClick={()=>setSource(true)}>Original PDF</button></div>
        {source?(drawing(sheet)?<img className="sheetImage" src={drawing(sheet)} alt={`${activePlan.label} · ${draw.name}`}/>:<p>The 19 November PDF has no attic plan. The interactive model uses the December attic.</p>):<>
        <div className="planGrid"><div className="mapPanel"><div className="mapHeading"><span>{draw.name}</span><span>Sheet up <ArrowUp/></span></div>
          <PlanView l={draw} position={sheet===s.id&&s.mode==='walk'?[s.x,s.y]:undefined} yaw={s.yaw} points={pts} control={control} onPoint={tab==='drawing'?planClick:undefined}/>
          <div className="mapScale"><small>MODEL SPACE · METRES</small></div>
        </div><div className="mapInfo">
          <div className="seg"><button aria-pressed={tab==='drawing'} onClick={()=>setTab('drawing')}>Explore</button><button aria-pressed={tab==='evidence'} onClick={()=>setTab('evidence')}>Plan evidence</button></div>
          {tab==='drawing'?<>
            <h3>{draw.subtitle}</h3><div className="toolRow"><button aria-pressed={tool==='place'} onClick={()=>{setTool('place');setPts([]);setSheetMsg('');}}><Navigation/>Place me</button><button aria-pressed={tool==='measure'} onClick={()=>{setTool('measure');setControl(undefined);setSheetMsg('');}}><Ruler/>Measure</button></div>
            <p className="toolHint" role="status">{sheetMsg || (tool==='place'?'Click clear floor to enter there, or choose a viewpoint below.':pts.length===2?`Model distance: ${Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1]).toFixed(2)} m. Click to start another measurement.`:pts.length?'Choose the second point.':'Choose two points for a level-local model distance.')}</p>
            <span className="eyebrow">VIEWPOINTS</span><ol className="stops">{draw.stops.map((v,j)=><li key={v.name}><button disabled={!ready} onClick={()=>visit(sheet,j)}><b>{j+1}</b>{v.name}<ArrowUpRight/></button></li>)}</ol>
          </>:<>
            <h3>Dimension controls</h3><p className="toolHint">Select a dimension to locate it on the model plan.</p><div className="dimList">{draw.dims.map((d,j)=><button key={d.text} aria-pressed={control===j} onClick={()=>{setControl(j);setPts([]);}}><Ruler/>{d.text}</button>)}</div>
            <h4>Placement notes</h4><p>{draw.notes}</p>
            <details><summary>Facade opening register</summary><table><thead><tr><th>ID</th><th>W × H (m)</th><th>Sill (m)</th></tr></thead><tbody>{draw.walls.flatMap(w=>w.gaps).filter(g=>g.id).sort((a,b)=>a.id!.localeCompare(b.id!)).map(g=><tr key={g.id}><td>{g.id}</td><td>{g.w.toFixed(2)} × {g.h.toFixed(2)}</td><td>{g.sill===undefined?'Unknown':g.sill.toFixed(2)}</td></tr>)}</tbody></table></details>
          </>}
        </div></div>
        </>}
        <div className="sourceLine"><Info/><span>{activePlan.label} · {activePlan.date} 2026. Ground-floor design study. Stairs and other levels use the December placement model. Dimensions are model distances, not site measurements.</span></div>
      </>:<>
        <div className="helpGrid"><div><h3>Moving around</h3>
          <p>Walk straight toward an entrance or the paired wardrobe doors beside the welcome bench to open them.</p>
          <p>Choose <b>Oak staircase</b> or <b>Upper staircase</b> and switch <b>Stair mesh</b> between Black and White to compare the frames and nets from the same spot. Choose <b>Stairwell to roof</b> to look up through the landings.</p>
          <dl><dt>Walk</dt><dd>W / A / S / D. Hold Shift to move faster. Up and Down also walk.</dd><dt>Look</dt><dd>Drag the scene, or turn with Left and Right. Free look follows your mouse until Esc.</dd><dt>Touch</dt><dd>Hold the movement pad and drag the scene with your other thumb.</dd><dt>Basement stair</dt><dd>Compare Front door view with Basement stair landing. From the landing, walk straight down and turn along the divider. The welcome closet is beside the stair, not across it.</dd><dt>Change level</dt><dd>Take the stairs or choose B1, G, 01 or 02. Use Viewpoint to enter either living wing.</dd><dt>Inspect</dt><dd>Cutaway opens the selected floor. Exterior shows the stacked house. Drag to orbit; scroll or pinch to zoom.</dd></dl></div>
          <div><h3>What is to scale?</h3><p>One model unit equals one metre. The supplied 1:100 placement sheet and measurement extraction set the dimensioned runs, room cuts and 35 paired facade openings.</p>
          <p>Basement −2.95 m, ground +0.01 m and first +3.41 m use the printed spot levels. The attic’s +0.00 tags have an unresolved datum: <b>+6.61 m is assumed</b>.</p><p>Stacking follows the depicted stairs provisionally. Unscheduled partitions and doors, sill defaults, ceiling and roof heights, flights, joinery, furnishings, glazing and landscaping are interpretations. The open panels are for touring, not a door schedule.</p>
          <p className="note">A design visualization, not an as-built survey or construction drawing. See Plan evidence on each floor.</p></div></div>
        <div className="settings"><label><input type="checkbox" checked={fast} disabled={!ready} onChange={e=>{setFast(e.target.checked);tour.current?.performanceMode(e.target.checked);}}/> Fast rendering</label><span>Lower resolution and simpler shadows for slower graphics hardware.</span></div>
        <div className="sourceLine"><Info/><span>Furniture is designed for this model. Surface photography and the lighting panorama are public-domain assets from Poly Haven. All assets are included locally.</span></div>
      </>}</div>
    </dialog>
    <output className="sr" data-testid="pose" aria-live="off">{modeName} · {s.id} · {s.x.toFixed(3)}, {s.y.toFixed(3)} · {s.yaw.toFixed(3)}</output>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
