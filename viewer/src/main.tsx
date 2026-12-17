import { useState,useRef,useEffect,useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { Footprints,Layers3,Box,Map as MapIcon,HelpCircle,Sun,Sunset,Moon,Minus,Plus,Focus,Compass,SlidersHorizontal,ArrowUpRight,ArrowUp,ArrowLeft,ArrowRight,ArrowDown,X,ChevronDown,MousePointer2,Ruler,Proportions,Eraser,Navigation,Info,Move,RotateCcw,Camera,Aperture,Armchair,DoorOpen,DoorClosed,Power,Utensils,PanelsTopLeft } from 'lucide-react';
import { Tour,initial } from './engine';
import { FurnitureEditor } from './FurnitureEditor';
import { isDeleted,moves,openingEdits,changeOpening,openingKey } from './edits';
import { PlanLibrary,PlansButton } from './PlanLibrary';
import { usePlanLibrary } from './usePlanLibrary';
import { PencilRuler } from 'lucide-react';
import { PlanEditor,type CommitOptions } from './PlanEditor';
import { ModelHistory,type DesignState } from './modelHistory';
import { applyModelEdits,currentEdits,currentEditsRaw,readModelEdits,sameEdits,structureRevision } from './structure';
import { decodeFurniture } from './edits';
import type { PlanVersion } from './planVersions';
import { answerLayoutCheck } from './planNavigation';
import { encodeFurniture,FurnitureHistory,groundWing,northDiningAt,northSet,type Variations } from './furniture';
import { loadAssets } from './assets';
import { PhotoStudio,SaveImageButton } from './PhotoStudio';
import { EastKitchenOptions,FinishSwitch,KitchenPanel,SouthDiningSwitch,SouthSetback } from './KitchenPanel';
import { MetalFinish,OfficeSwitch,StairPanel,WestWall } from './StairPanel';
import { EntryPanel,EntryPlacement } from './EntryPanel';
import { LivingChoices,LivingPanel } from './LivingPanel';
import { defaultLiving,livingAbove,livingOverview,sideLiving,writeLiving } from './living';
import { centralViews,isCentralPlan } from './centralDesign';
import { writeEntry } from './homeDesign';
import { doorViews,writeFrontDoor } from './frontDoor';
import { PergolaPanel } from './PergolaPanel';
import { writePergola } from './pergolaDesign';
import { DiningPanel } from './DiningPanel';
import { AreaComparison } from './AreaComparison';
import { sketchViews } from './sketchStudy';
import { readNorthDining,writeNorthDining } from './northDining';
import { writeDesign } from './gardenDesign';
import { maxSetback } from './south';
import { SiteGallery,StreetLink } from './SiteGallery';
import type { State,Mode,Quality,Finishes } from './engine';
import { layouts,belowOffice,belowBridge,bridgeView,roofFloorView,northPergola,pergolaAbove } from './levels';
import { roofFloors,roofSize,roofStyle,type RoofFloor } from './roofFloor';
import { PlanView,FloorTabs,elevation,floorTag } from './PlanView';
import { activePlan,central,northTv,planChoices,referencePlan,selectedPlan,lightLabels,comparisonViews,switchbackPlan,sketch } from './options';
import { eastKitchenView,worktopView,writeEastKitchen } from './eastKitchen';
import { westStairView } from './switchback';
import type { Light } from './options';
import { cinemaScreen,cinemaView,type Projection } from './cinemaDesign';
const drawings=import.meta.glob<string>('./assets/plan-*.webp',{eager:true,import:'default'});
const drawing=(id:Id)=>drawings[`./assets/plan-${referencePlan.sheet}-${id}.webp`];
const inSouth=(s:State)=>s.id==='G'&&groundWing(s)!=='North';
const centralViewId=(s:State)=>central&&s.id==='G'?
  Object.entries(centralViews).find(([,v])=>v.name===s.spot&&s.mode===(v===centralViews.layout?'cutaway':'walk'))?.[0]:undefined;
const comparisonId=(s:State)=>s.id==='G'&&s.mode==='walk'?Object.entries(comparisonViews).find(([,v])=>v.name===s.spot)?.[0]:undefined;
function viewUrl(finish:State,designOnly=false){
  const {rail,chairs,site,tvWall,stairWall,light}=finish;
  const url=new URL(location.href);
  if(designOnly)url.search='';
  else if(finish.quality==='insane')url.searchParams.set('quality','insane');
  else url.searchParams.delete('quality');
  writeDesign(url.searchParams,finish,sketch);
  writeEntry(url.searchParams,finish);
  writeFrontDoor(url.searchParams,finish);
  writeEastKitchen(url.searchParams,finish);
  if(switchbackPlan&&finish.openWest)url.searchParams.set('westWall','off');
  else url.searchParams.delete('westWall');
  writeLiving(url.searchParams,finish);
  writePergola(url.searchParams,finish);
  writeNorthDining(url.searchParams,finish,selectedPlan.id);
  if(selectedPlan.id==='central'&&finish.centralTv)url.searchParams.set('centralTv','on');
  else url.searchParams.delete('centralTv');
  const furniture=encodeFurniture(finish.furniture,selectedPlan.id);
  if(furniture)url.searchParams.set('furniture',furniture);
  else url.searchParams.delete('furniture');
  // Walls, openings, fittings, stairs and floors changed in the plan editor.
  const model=currentEditsRaw();
  if(model)url.searchParams.set('model',model);
  else url.searchParams.delete('model');
  if(finish.office==='bridge')url.searchParams.set('office','bridge');
  else url.searchParams.delete('office');
  if(light!=='day')url.searchParams.set('light',light);
  else url.searchParams.delete('light');
  if(rail==='white')url.searchParams.set('mesh',rail);
  else url.searchParams.delete('mesh');
  if(rail.startsWith('#'))url.searchParams.set('railColor',rail.slice(1));
  else url.searchParams.delete('railColor');
  if(finish.stairs==='steel')url.searchParams.set('stairs',finish.stairs);
  else url.searchParams.delete('stairs');
  if(finish.railing!=='mesh')url.searchParams.set('railing',finish.railing);
  else url.searchParams.delete('railing');
  if(chairs==='sling')url.searchParams.set('chairs',chairs);
  else url.searchParams.delete('chairs');
  if(site==='study')url.searchParams.set('site',site);
  else url.searchParams.delete('site');
  if(tvWall!=='original')url.searchParams.set('tvWall',tvWall);
  else url.searchParams.delete('tvWall');
  if(finish.southTv!=='concrete')url.searchParams.set('southTv',finish.southTv);
  else url.searchParams.delete('southTv');
  if(inSouth(finish))url.searchParams.set('wing','south');
  else url.searchParams.delete('wing');
  const savedView=centralViewId(finish)??comparisonId(finish);
  if(savedView)url.searchParams.set('view',savedView);
  else if(finish.mode==='walk'&&finish.spot===roofFloorView.name)url.searchParams.set('view','terrace');
  else if(finish.spot===cinemaView.name)url.searchParams.set('view','sofa');
  else if(['sofa','terrace','east-kitchen','worktop-window','west-stair',...Object.keys(centralViews),...Object.keys(sketchViews)].includes(url.searchParams.get('view')??''))url.searchParams.delete('view');
  if(finish.projection!=='up')url.searchParams.set('screen','down');
  else url.searchParams.delete('screen');
  if(finish.projection==='on')url.searchParams.set('projector','on');
  else url.searchParams.delete('projector');
  if(finish.roofFloor!==roofFloors[0].id)url.searchParams.set('roofFloor',finish.roofFloor);
  else url.searchParams.delete('roofFloor');
  if(stairWall==='concrete')url.searchParams.set('stairWall',stairWall);
  else url.searchParams.delete('stairWall');
  if(designOnly){
    url.searchParams.set('plan',selectedPlan.id);
    url.searchParams.delete('view');url.searchParams.delete('wing');
  }
  return url;
}
function choosePlan(id:string,finish:State){
  const url=viewUrl(finish),nextCentral=isCentralPlan(id);
  url.searchParams.set('plan',id);
  url.searchParams.delete('furniture');
  // Plan editor changes belong to the drawing they were made on.
  url.searchParams.delete('model');
  if(id==='sketch'||sketch){
    for(const key of ['view','wing','northTable','northSeats','northChairs','southDining','stools'])url.searchParams.delete(key);
    writeLiving(url.searchParams,defaultLiving);
  }
  if(id!=='east'){
    url.searchParams.delete('eastCabinets');url.searchParams.delete('eastOffset');url.searchParams.delete('worktopWindow');
    if(['east-kitchen','worktop-window'].includes(url.searchParams.get('view')??''))url.searchParams.delete('view');
  }
  if(id==='placement'||nextCentral||id==='cinema'){
    url.searchParams.delete('westWall');
    if(url.searchParams.get('view')==='west-stair')url.searchParams.delete('view');
  }
  if(nextCentral||central){
    url.searchParams.delete('northTable');
    url.searchParams.delete('centralTv');
    url.searchParams.delete('view');
  }
  if(id==='north-tv'||northTv){
    url.searchParams.delete('northSeats');url.searchParams.delete('northChairs');
  }
  if(id==='north-tv')url.searchParams.delete('glazing');
  if(nextCentral)writeLiving(url.searchParams,defaultLiving);
  if(id==='cinema'||nextCentral){
    url.searchParams.delete('wing');url.searchParams.delete('view');
  }
  if(selectedPlan.id==='cinema'){
    url.searchParams.delete('screen');url.searchParams.delete('projector');
    if(url.searchParams.get('view')==='sofa')url.searchParams.delete('view');
  }
  location.assign(url.href);
}
import type { Id,Pt } from './plan';
import './style.css';

type Panel='plan'|'help'|'photo'|'site'|'library'|null;
type DesignPanel='kitchen'|'stairs'|'entry'|'pergola'|'living'|'dining';
const qualityLabels={standard:'Standard rendering',fast:'Fast rendering',insane:'Insane Reality'};
function PreparingGraphics({quality}:{quality:Quality}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=dialog.current!;d.showModal();
    return ()=>d.close();
  },[]);
  return <dialog className="graphicsProgress" ref={dialog} aria-labelledby="graphics-title" onCancel={e=>e.preventDefault()}>
    <Aperture/><h2 id="graphics-title" role="status">Preparing {qualityLabels[quality]}</h2>
    <p>Your graphics card is preparing the lighting and reflections. The first time takes longer.</p>
    <progress aria-label="Preparing graphics"/>
  </dialog>;
}
function CinemaControls({state,visit,select}:{state:State;visit:()=>void;select:(mode:Projection)=>void}){
  const down=state.projection!=='up',on=state.projection==='on';
  const roll=down?'Raise':'Lower',power=on?'Turn off':'Turn on';
  return <div className="wallChoice cinemaControls">
    <button className="wallJump eyebrow" aria-label="View from sofa" onClick={visit}>View from sofa<ArrowUpRight/>
      <span className="finishDetail">{cinemaScreen.width.toFixed(2)} × {cinemaScreen.height.toFixed(2)} m</span>
    </button>
    <div className="seg" role="group" aria-label="North cinema" aria-busy={state.cinemaBusy}>
      <button aria-label={`${roll} screen`} aria-pressed={down} onClick={()=>select(down?'up':'down')}>
        {down?<ArrowUp/>:<ArrowDown/>}{roll}<span className="longName">screen</span>
      </button>
      <button aria-label={`${power} projector`} aria-pressed={on} title={down?`${power} projector`:'Lower the screen and turn on the projector'} onClick={()=>select(on?'down':'on')}>
        <Power/><span className="longName">{power} projector</span><span className="shortName">Projector {on?'off':'on'}</span>
      </button>
    </div>
  </div>;
}
function Mark(){return <svg className="mark" viewBox="0 0 38 40" fill="none" aria-hidden="true"><g stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M3 32V13L21 5l14 7v19l-17 8zM3 13l15 7 17-8M18 20v19M3 20l15 7 17-8M3 26l15 7 17-8M9 10V7l12-5 9 4v4"/><path d="M9 16v5m4-3v5m11-6v5m5-7v5"/></g></svg>;}
function App(){
  const canvas=useRef<HTMLCanvasElement>(null),tour=useRef<Tour|null>(null),dialog=useRef<HTMLDialogElement>(null);
  const marks=useRef<HTMLDivElement>(null);
  const [s,setS]=useState<State>(initial),[ready,setReady]=useState(false),[error,setError]=useState(''),[msg,setMsg]=useState('');
  const [preparing,setPreparing]=useState<Quality|null>(null);
  // The latest state, also while a change without 3D waits for React.
  const stateRef=useRef(s);stateRef.current=s;
  const plans=usePlanLibrary(()=>viewUrl(tour.current?.state??stateRef.current,true).searchParams);
  const plansRef=useRef(plans);plansRef.current=plans;
  const byId=layouts[s.office],levels=Object.values(byId);
  const [panel,setPanel]=useState<Panel>(null),[sheet,setSheet]=useState<Id>('G'),[tab,setTab]=useState<'drawing'|'evidence'>('drawing');
  const [tool,setTool]=useState<'place'|'measure'>('place'),[pts,setPts]=useState<Pt[]>([]),[control,setControl]=useState<number|undefined>(undefined),[sheetMsg,setSheetMsg]=useState('');
  const [compare,setCompare]=useState(false);
  const [source,setSource]=useState(false);
  const [designOpen,setDesignOpen]=useState<DesignPanel|null>(null);
  const [editor,setEditor]=useState<{id:Id;three:boolean;windows?:boolean}|null>(null);
  const [undoStack]=useState(()=>new FurnitureHistory());
  // The plan editor: structural changes, their undo history and automatic saves.
  const [cad,setCad]=useState<Id|null>(null);
  const [modelHistory]=useState(()=>new ModelHistory());
  const [,setModelRev]=useState(0);
  const [saveNote,setSaveNote]=useState('');
  const built=useRef(structureRevision());
  const pendingNotes=useRef<string[]>([]),saveTimer=useRef<number|undefined>(undefined);
  const editStart=useRef<URLSearchParams|undefined>(undefined);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const message=useCallback((text:string)=>{
    if(dialog.current?.open){setSheetMsg(text);return;}
    setMsg(text);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setMsg(''),4600);
  },[]);
  useEffect(()=>{
    let active=true;
    async function prepare(){
      try{
        const assets=await loadAssets();if(!active)return;
        tour.current=new Tour(canvas.current!,assets,setS,message,marks.current??undefined);
        await tour.current.ready;
        if(active)setReady(true);
      }catch(e){
        if(!active)return;
        void tour.current?.dispose();tour.current=null;
        console.error('Walkthrough initialization failed:',e);setError(e instanceof Error?e.message:String(e));
      }
    }
    void prepare();
    return ()=>{active=false;void tour.current?.dispose();tour.current=null;if(timer.current)clearTimeout(timer.current);};
  },[message]);
  useEffect(()=>{
    const d=dialog.current;if(!d)return;tour.current?.pause(!ready||!!preparing||!!panel||!!editor&&!editor.three||!!cad);
    if(panel&&!d.open)d.showModal();else if(!panel&&d.open)d.close();
  },[panel,ready,editor,cad,preparing]);
  function arrange(id:Id,windows=false){
    tour.current?.measure(false);
    setDesignOpen(null);setPanel(null);setEditor({id,three:windows&&!!tour.current,windows});
  }
  function commitFurniture(furniture:Variations){
    const t=tour.current;
    if(!t){
      const next={...s,furniture};
      setS(next);saveView(next);return true;
    }
    if(!t.finishes({furniture}))return false;
    saveView(t.state);return true;
  }
  function resetSheet(id:Id){setSheet(id);setPts([]);setControl(undefined);setSheetMsg('');setCompare(false);}
  function open(p:Panel){resetSheet(s.id);setSource(false);setTab('drawing');setTool('place');setPanel(p);}
  function visit(id:Id,j:number){if(!tour.current)return;tour.current.visit(id,j);setPanel(null);canvas.current?.focus({preventScroll:true});}
  function viewWall(name:string){
    for(const l of levels){
      const j=l.stops.findIndex(stop=>stop.name===name);
      if(j>=0){visit(l.id,j);return;}
    }
  }
  function toggleDesign(which:DesignPanel){
    if(designOpen===which){setDesignOpen(null);return;}
    if(which==='dining'){
      if(isDeleted(moves(s)[northSet])){
        message('The north dining set is deleted. Select it in Furniture and choose Restore piece first.');return;
      }
      tour.current?.frameTable(true);
    }else if(which==='living'){
      if(!(s.mode==='walk'&&s.spot===livingOverview||s.mode==='cutaway'&&s.spot===livingAbove))viewWall(livingOverview);
    }else if(which==='pergola'){
      const comparing=s.id==='G'&&(s.mode==='cutaway'||s.spot===pergolaAbove.name||
        s.mode==='walk'&&[northPergola.name,'Garden glazing','In the garden','Facing the garden'].includes(s.spot));
      if(!comparing)viewWall(northPergola.name);
    }else if(which==='entry'){
      const comparing=s.id==='G'&&(s.mode==='cutaway'||(s.mode==='walk'&&['Garden entry closets','Welcome bench','Concealed room door','Room lobby',...doorViews].includes(s.spot)));
      if(!comparing&&!s.seated)viewWall('Garden entry closets');
    }else if(s.mode==='walk'&&!s.seated){
      if(which==='stairs'&&(s.spot==='Garden living'||s.spot===eastKitchenView.name||s.spot===worktopView.name||designOpen))viewWall(switchbackPlan?westStairView.name:'Oak staircase');
      if(which==='kitchen'&&(s.spot==='Garden living'||s.spot==='Front living'||s.spot===westStairView.name||designOpen))viewWall(south?'Front kitchen':byId.G.eastKitchen?eastKitchenView.name:'Island & wine');
    }
    setDesignOpen(which);
  }
  function saveView(state:State){
    const dori=plans.changed(viewUrl(state,true).searchParams);
    try{history.replaceState({...history.state,dori},'',viewUrl(state));}
    catch(e){
      if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
      message('Selection changed. This browser cannot save the selection in the local URL.');
    }
  }
  async function chooseQuality(quality:Quality){
    const current=tour.current;
    if(!current||preparing||quality===current.state.quality)return;
    setSheetMsg('');setPreparing(quality);
    try{
      // Paint the status before submitting shaders, even on synchronous drivers.
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      if(tour.current===current&&await current.quality(quality))saveView(current.state);
    }catch(e){
      console.error('Graphics preparation failed:',e);
      message(`Could not prepare ${qualityLabels[quality]}: ${e instanceof Error?e.message:String(e)}`);
    }finally{setPreparing(null);}
  }
  useEffect(()=>{
    function saveShortcut(e:KeyboardEvent){
      if(e.code!=='KeyS'||!(e.ctrlKey||e.metaKey)||e.altKey||!ready&&!error)return;
      e.preventDefault();
      if(!panel&&!preparing)setPanel('library');
    }
    window.addEventListener('keydown',saveShortcut);
    return ()=>window.removeEventListener('keydown',saveShortcut);
  },[panel,ready,error,preparing]);
  useEffect(()=>{
    if(!ready||!(byId.G.cinema||byId.G.central||switchbackPlan))return;
    const saved=new URLSearchParams(location.search).get('view');
    if(byId.G.cinema){
      if((saved==='sofa')!==(s.spot===cinemaView.name))saveView(s);
    }else if(switchbackPlan){
      if(comparisonId(s)!==(saved&&Object.hasOwn(comparisonViews,saved)?saved:undefined))saveView(s);
    }else if(centralViewId(s)!==(saved&&Object.hasOwn(centralViews,saved)?saved:undefined))saveView(s);
  },[ready,s.spot,s.mode]);
  useEffect(()=>{tour.current?.editTable(designOpen==='dining');},[designOpen,ready]);
  // The table also moves by dragging in 3D. Save its position once the drag settles.
  useEffect(()=>{
    if(!ready||!tour.current)return;
    const params=new URLSearchParams(location.search),saved=readNorthDining(params,selectedPlan.id).northTable;
    if(saved[0]===s.northTable[0]&&saved[1]===s.northTable[1]&&
      (params.get('furniture')??'')===encodeFurniture(s.furniture,selectedPlan.id))return;
    const wait=setTimeout(()=>{if(tour.current)saveView(tour.current.state);},300);
    return ()=>clearTimeout(wait);
  },[ready,s.northTable[0],s.northTable[1],s.furniture]);
  function chooseFinish(change:Partial<Finishes>,gesture?:object){
    const current=tour.current;
    const previous=current?.state.furniture;
    if(change.worktopWindow!==undefined&&current){
      const state=current.state,key=openingKey('G','G03'),edit=openingEdits(state)[key];
      if(edit){
        const next={...edit,width:change.worktopWindow};
        delete next.deleted;
        change={furniture:changeOpening(state.furniture,key,next)};
      }
    }
    if(!current?.finishes(change))return;
    if(previous&&change.furniture)undoStack.recordLayout(previous,current.state.furniture,gesture);
    if(panel==='plan')setSheetMsg('');
    if(change.office==='bridge'&&designOpen==='stairs'&&!panel&&s.mode==='walk'&&
      ['Oak staircase','Stair profile','Upper staircase'].includes(s.spot)){
      current.visit('F',layouts.bridge.F.stops.indexOf(bridgeView));
    }
    saveView(current.state);
  }
  function chooseLight(light:Light){
    if(!tour.current||light===tour.current.state.light)return;
    tour.current.light(light);saveView(tour.current.state);
  }
  // ---------- Plan editor ----------
  const liveState=()=>tour.current?.state??stateRef.current;
  const currentDesign=():DesignState=>({model:currentEdits(),furniture:liveState().furniture});
  function applyDesign(next:DesignState){
    const prev=currentDesign(),modelChanged=!sameEdits(prev.model,next.model);
    if(modelChanged)applyModelEdits(next.model);
    if(next.furniture!==prev.furniture){
      const t=tour.current;
      if(!t){stateRef.current={...stateRef.current,furniture:next.furniture};setS(stateRef.current);}
      else if(!t.finishes({furniture:next.furniture},true)){
        if(modelChanged)applyModelEdits(prev.model);
        return 'This change conflicts with the current design.';
      }
    }
    setModelRev(structureRevision());
    return '';
  }
  function rebuild3D(){
    const t=tour.current;
    if(!t||built.current===structureRevision())return;
    t.rebuildModel();built.current=structureRevision();
  }
  function flushSave(){
    window.clearTimeout(saveTimer.current);saveTimer.current=undefined;
    const notes=pendingNotes.current;
    if(!notes.length)return;
    pendingNotes.current=[];
    const note=notes.length===1?notes[0]:`${notes[notes.length-1]} (+${notes.length-1} more)`;
    const result=plansRef.current.autoSave(note,editStart.current);
    setSaveNote(result.ok?`Saved automatically in My plans as “${result.name}”.`:`Not saved: ${result.message}`);
  }
  const flushRef=useRef(flushSave);flushRef.current=flushSave;
  // Every change is saved as its own plan version, a moment after the last one.
  function changedDesign(note:string){
    saveView(liveState());
    pendingNotes.current.push(note);
    window.clearTimeout(saveTimer.current);
    saveTimer.current=window.setTimeout(()=>flushRef.current(),600);
    setSaveNote('Saving…');
  }
  function commitDesign(next:DesignState,note:string,options:CommitOptions={}){
    const before=options.before??currentDesign();
    const problem=applyDesign(next);
    if(problem||options.preview)return problem;
    if(sameEdits(before.model,next.model)&&before.furniture===next.furniture)return '';
    modelHistory.record(before,note);
    changedDesign(note);
    return '';
  }
  function stepDesign(redo:boolean){
    const step=redo?modelHistory.redo(currentDesign()):modelHistory.undo(currentDesign());
    if(!step)return;
    const problem=applyDesign(step);
    if(problem){modelHistory.cancel(step,redo);message(problem);return;}
    changedDesign(`${redo?'Redo':'Undo'}: ${step.note}`);
    if(!cad){rebuild3D();message(`${redo?'Redone':'Undone'}: ${step.note}`);}
  }
  function openPlanEditor(id:Id){
    tour.current?.measure(false);
    setDesignOpen(null);setPanel(null);setEditor(null);
    // The first saved version of a new plan is the design before editing.
    editStart.current=plans.editingName()?undefined:viewUrl(liveState(),true).searchParams;
    setCad(id);
  }
  function closePlanEditor(){
    flushSave();setCad(null);rebuild3D();
    canvas.current?.focus({preventScroll:true});
  }
  async function restoreVersion(v:PlanVersion){
    const params=new URLSearchParams(v.params),current=viewUrl(liveState(),true).searchParams;
    const rest=(p:URLSearchParams)=>{const c=new URLSearchParams(p);c.delete('model');c.delete('furniture');c.sort();return c.toString();};
    const note=`Restored the version from ${new Date(v.at).toLocaleString()}`;
    if(params.get('plan')===selectedPlan.id&&rest(params)===rest(current)){
      const model=readModelEdits(params.get('model')),furniture=decodeFurniture(params.get('furniture')??'',selectedPlan.id);
      if(model&&furniture){
        const problem=commitDesign({model,furniture},note);
        if(problem)message(problem);
        return;
      }
    }
    // Other settings differ too: reopen that version like a saved plan.
    try{flushSave();(await plans.restoreVersion(v))();}
    catch(e){if(!(e instanceof Error))throw e;message(e.message);setSaveNote(e.message);}
  }
  useEffect(()=>{
    const flush=()=>flushRef.current();
    window.addEventListener('pagehide',flush);
    return ()=>window.removeEventListener('pagehide',flush);
  },[]);
  useEffect(()=>{if(panel==='library')flushRef.current();},[panel]);
  // Ctrl/Cmd+Z and Ctrl/Cmd+Y also step through plan editor changes in the walkthrough.
  useEffect(()=>{
    function undoShortcut(e:KeyboardEvent){
      if(!(e.ctrlKey||e.metaKey)||e.altKey||cad||editor||panel||preparing||!ready&&!error||e.defaultPrevented)return;
      if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;
      const redo=e.code==='KeyY'||e.code==='KeyZ'&&e.shiftKey;
      if(e.code!=='KeyZ'&&e.code!=='KeyY'||!(redo?modelHistory.canRedo:modelHistory.canUndo))return;
      e.preventDefault();stepDesign(redo);
    }
    window.addEventListener('keydown',undoShortcut);
    return ()=>window.removeEventListener('keydown',undoShortcut);
  });
  function planClick(p:Pt){
    if(tool==='measure'){setControl(undefined);setPts(old=>old.length===1?[old[0],p]:[p]);setSheetMsg('');return;}
    if(!ready&&!error){setSheetMsg('The 3D view is still loading.');return;}
    if(!tour.current){setSheetMsg('3D is unavailable. Use Measure to inspect model distances.');return;}
    if(tour.current.place(sheet,...p)){setPanel(null);canvas.current?.focus({preventScroll:true});}
    else setSheetMsg('That point is not open floor. Choose a clear space away from furniture, walls and stairs.');
  }
  const here=byId[s.id],draw=byId[sheet],locked=s.locked,south=inSouth(s);
  const modelMap=sketch||!!here.central;
  const roofSwitch=ready&&tour.current&&<FinishSwitch<RoofFloor> label={roofFloorView.name}
    view={()=>viewWall(roofFloorView.name)} value={s.roofFloor} select={roofFloor=>chooseFinish({roofFloor})}
    options={roofFloors.map(f=>[f.id,f.label,f.short])} samples={tour.current.terrace.samples} detail={roofSize(roofStyle(s.roofFloor))}/>;
  const modeName={walk:'Walk',cutaway:'Cutaway',house:'Exterior'}[s.mode];
  const namedStop=levels.some(l=>l.stops.some(v=>v.name===s.spot));
  const seatAction=s.seated?'Stand up':s.canSit==='garden'?'Sit by pool':s.canSit==='cinema'?'Sit on sofa':'Sit on bench';
  const cinemaControls=ready&&byId.G.cinema&&<CinemaControls state={s} visit={()=>viewWall(cinemaView.name)} select={projection=>chooseFinish({projection})}/>;
  function tvControls(front:boolean){
    const optional=selectedPlan.id==='central'&&!front;
    return <FinishSwitch label="TV wall" view={()=>viewWall(front?'South TV & fire':'TV & fireplace')} value={front?s.southTv:s.tvWall}
      visibility={optional?{label:'TV & fireplace',on:s.centralTv,toggle:()=>chooseFinish({centralTv:!s.centralTv})}:undefined}
      select={tvWall=>chooseFinish(front?{southTv:tvWall}:optional?{tvWall,centralTv:true}:{tvWall})}
      options={[['original','Original'],['stone','Natural stone','Stone'],['concrete','Exposed concrete','Concrete']]}/>;
  }
  const plansButton=<PlansButton library={plans} show={()=>setPanel('library')}/>;
  function joy(e:React.PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect(),rx=(e.clientX-box.left-box.width/2)/(box.width*.42),ry=-(e.clientY-box.top-box.height/2)/(box.height*.42),v=Math.max(1,Math.hypot(rx,ry));
    tour.current?.joystick(rx/v,ry/v);
  }
  return <main className="app" data-editor={editor?(editor.three?'model':'plan'):cad?'plan':undefined} data-plan-editor={cad?'open':undefined} data-ready={ready?'yes':error?'error':'loading'} data-mode={s.mode} data-quality={s.quality} data-light={s.light} data-floor={s.id} data-site={s.site} data-seated={s.seated?'yes':'no'} data-measure={s.measuring?'on':'off'} data-dimensions={s.dimensions?'on':'off'} data-design={designOpen?'open':'closed'}>
    <header className="mast">
      <div className="identity"><Mark/><div><h1>Dori House</h1><span>ARCHITECTURAL WALKTHROUGH</span></div></div>
      <div className="modes" aria-label="3D view">{([['walk',Footprints,'Walk'],['cutaway',Layers3,'Cutaway'],['house',Box,'Exterior']] as const).map(([m,I,label])=><button key={m} disabled={!ready} aria-pressed={s.mode===m} onClick={()=>tour.current?.mode(m as Mode)}><I/>{label}</button>)}
        <button className="furnishButton" disabled={!ready&&!error} onClick={()=>arrange(s.id)} title="Move, rotate, resize or remove objects"><Move/>Furniture</button>
        <button className="furnishButton" disabled={!ready&&!error} onClick={()=>arrange(s.id,true)} title="Edit windows, glazed doors and privacy glass"><PanelsTopLeft/>Windows</button>
        <button className="furnishButton cadButton" disabled={!ready&&!error} onClick={()=>openPlanEditor(s.id)} title="Edit walls, rooms, doors, windows, stairs, floors and furniture on the plan"><PencilRuler/>Plan editor</button>
      </div>
      <div className="topActions">
        {ready&&<>
          <button className="planButton kitchenButton" aria-label="Kitchen" title={south?'South kitchen and dining':'Garden kitchen and glazing'} aria-controls="kitchen-panel" aria-expanded={designOpen==='kitchen'} aria-pressed={designOpen==='kitchen'} onClick={()=>toggleDesign('kitchen')}><SlidersHorizontal/><span>Kitchen</span></button>
          {sideLiving(byId.G)&&<button className="planButton kitchenButton" aria-label="Living" title="North sofa and armchairs" aria-controls="living-options" aria-expanded={designOpen==='living'} aria-pressed={designOpen==='living'} onClick={()=>toggleDesign('living')}><Armchair/><span>Living</span></button>}
          <button className="planButton kitchenButton" aria-label="Dining" title={sketch?'North house · eight-place oak table':'North house round oak dining table'} aria-controls="dining-options" aria-expanded={designOpen==='dining'} aria-pressed={designOpen==='dining'} onClick={()=>toggleDesign('dining')}><Utensils/><span>Dining</span></button>
          <button className="planButton kitchenButton" aria-label="Entry" title="North entry: front door, wardrobe and bench" aria-controls="entry-options" aria-expanded={designOpen==='entry'} aria-pressed={designOpen==='entry'} onClick={()=>toggleDesign('entry')}><DoorClosed/><span>Entry</span></button>
          <button className="planButton kitchenButton" aria-label="Stairs" title="Stairs, railings and bedroom bridge" aria-controls="stair-options" aria-expanded={designOpen==='stairs'} aria-pressed={designOpen==='stairs'} onClick={()=>toggleDesign('stairs')}>
            <svg className="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M2 21h6v-5h6v-5h6V6h2M3 14 18 2M5 13v8M17 3v8"/></svg>
            <span>Stairs</span>
          </button>
          <button className="planButton kitchenButton" aria-label="Pergola" title="North garden pergola" aria-controls="pergola-options" aria-expanded={designOpen==='pergola'} aria-pressed={designOpen==='pergola'} onClick={()=>toggleDesign('pergola')}>
            <svg className="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8h20M4 8v13M20 8v13M2 5h20M5 3v4M12 3v4M19 3v4M4 13l5-5M20 13l-5-5"/></svg>
            <span>Pergola</span>
          </button>
        </>}
        <button className="planButton" aria-label="Floor plan" onClick={()=>open('plan')}><MapIcon/><span>Floor plan</span></button><button className="iconButton" aria-label="Walkthrough help" title="Controls and model information" onClick={()=>open('help')}><HelpCircle/></button></div>
    </header>
    <section className="viewport" aria-label="Architectural viewer">
      <canvas ref={canvas} className="scene" tabIndex={0} aria-label="3D house. Use W A S D to move and arrow keys or drag to look. Scroll or pinch to zoom."/>
      <div ref={marks} className="marks" aria-hidden="true"/>
      {(!ready&&!error)&&<div className="splash" role="status"><Mark/><h2>{s.quality==='insane'?'Preparing Insane Reality':'Opening the house'}</h2><p>Preparing surfaces, lighting and four furnished levels.</p><progress aria-label="Preparing graphics"/></div>}
      {error&&<div className="splash"><Box/><h2>3D could not start</h2><p>Open this file in a current desktop browser with WebGL 2 and graphics acceleration enabled.</p><details><summary>Technical detail</summary>{error}</details><button className="primary" onClick={()=>open('plan')}>Explore the floor plans</button></div>}
      <div className="sceneChoices">
        <div className="planHandles"><label className="sceneLabel"><span className="indicator"/>PLAN
          <select aria-label="Plan option" value={selectedPlan.id} onChange={e=>{if(plans.canLeave())choosePlan(e.target.value,s);}}>
            {planChoices.map(o=><option key={o.id} value={o.id}>{o.label} · {o.date}</option>)}
          </select>
        </label>{(ready||error)&&plansButton}</div>
        {ready&&<>
          <MetalFinish design={s} select={chooseFinish}/>
          <FinishSwitch label="Armchairs" options={[['upholstered','Upholstered'],['sling','Oak sling']]} value={s.chairs} select={chairs=>chooseFinish({chairs})}/>
        </>}
      </div>
      {ready&&<>
        <div className="siteControls">
          <FinishSwitch label="Surroundings" options={[['real','Real site'],['study','Study']]} value={s.site} select={site=>chooseFinish({site})}/>
          <button className="siteReference" onClick={()=>open('site')} title="View the 14 original plot photographs"><Camera/>Site photos · 14</button>
          <StreetLink/>
          <span className="siteNotice">{s.site==='real'?'PHOTO + 3D · APPROXIMATE ALIGNMENT':'ILLUSTRATIVE SURROUNDINGS'}</span>
        </div>
        <nav className="rail" aria-label="Switch floor"><span>LEVEL</span>{[...levels].reverse().map(l=><button key={l.id} aria-label={`Go to ${l.name}`} aria-pressed={s.id===l.id} title={`${l.name} · ${elevation(l)}`} onClick={()=>tour.current?.level(l.id)}>{floorTag(l.id)}</button>)}</nav>
        <button className="mini" onClick={()=>{open('plan');setSource(!modelMap);}} title={modelMap?'View the interactive plan':'View the original drawing'} aria-label="Expand location map">
          <div className="miniHead"><span>{!modelMap&&drawing(s.id)?'PDF':'MODEL'} · {s.id}</span><ArrowUpRight/></div>
          {!modelMap&&drawing(s.id)?<div className="sourceMap">
            <img src={drawing(s.id)} alt={here.name}/>
            {s.id==='G'&&s.mode==='walk'&&s.x>=0&&s.x<=12&&s.y>=0&&s.y<=16.16&&
              <i style={{left:`${100*((activePlan.id==='east'?21:14)+s.x*28.35)/370}%`,top:`${100*(475-s.y*28.35)/490}%`,transform:`translate(-50%,-50%) rotate(${-s.yaw}rad)`}}/>}
          </div>:<PlanView l={here} design={s} mini position={s.mode==='walk'?[s.x,s.y]:undefined} yaw={s.yaw}/>}
        </button>
        <div className="viewDock">
          <div className="viewTools">
            {(s.officeOpen!==null||s.canSit||s.seated)&&<div className="sceneTools">
              {s.officeOpen!==null&&<button aria-label={s.officeOpen?'Close office door':'Open office door'} title="Open or close the office door (E)" aria-keyshortcuts="E" onClick={()=>{tour.current?.toggleOffice();canvas.current?.focus({preventScroll:true});}}>
                {s.officeOpen?<DoorClosed/>:<DoorOpen/>}<span>{s.officeOpen?'Close office door':'Open office door'}</span>
              </button>}
              {(s.canSit||s.seated)&&<button aria-label={seatAction} title="Sit or stand (E)" aria-keyshortcuts="E" onClick={()=>{tour.current?.useBench();canvas.current?.focus({preventScroll:true});}}><Armchair/><span>{seatAction}</span></button>}
            </div>}
            <div className="sceneTools measureTools" role="group" aria-label="Measuring">
              <button aria-label="Dimensions" aria-pressed={s.dimensions} title="Room, ceiling and furniture dimensions" onClick={()=>{tour.current?.showDimensions(!s.dimensions);canvas.current?.focus({preventScroll:true});}}><Proportions/><span>Dimensions</span></button>
              <button aria-label="Measure" aria-pressed={s.measuring} aria-keyshortcuts="M" title="Tape measure: click two points (M)" onClick={()=>{tour.current?.measure(!s.measuring);canvas.current?.focus({preventScroll:true});}}><Ruler/><span>Measure</span></button>
            </div>
            <div className="sceneTools zoomTools" role="group" aria-label="Zoom">
              <button aria-label="Zoom out" aria-keyshortcuts="-" title="Zoom out (−)" disabled={s.zoom<=s.minZoom+.001} onClick={()=>tour.current?.zoom(-1)}><Minus/></button>
              <button className="zoomValue" aria-label="Reset zoom" aria-keyshortcuts="0" title="Reset zoom to 100% (0)" onClick={()=>tour.current?.zoom(0)}>{Math.round(s.zoom)}%</button>
              <button aria-label="Zoom in" aria-keyshortcuts="+" title="Zoom in (+)" disabled={s.zoom>=s.maxZoom-.001} onClick={()=>tour.current?.zoom(1)}><Plus/></button>
            </div>
            <div className="sceneTools">
              {tour.current&&<SaveImageButton tour={tour.current} onError={message}/>}
              <button className="photoButton" aria-label="Take a photo" title="Open the photo studio to preview or refine lighting" onClick={()=>open('photo')}><Camera/><span>Photo</span></button>
              <button className="realityButton" aria-label="Insane Reality" aria-pressed={s.quality==='insane'} aria-busy={!!preparing} disabled={!!preparing} title="Insane Reality · Enhanced lighting and reflections (GPU intensive)" onClick={()=>chooseQuality(s.quality==='insane'?'standard':'insane')}><Aperture/><span>Insane Reality</span></button>
              <div className="lightChoices" role="group" aria-label="Lighting">
                {([['day',Sun],['late',Sunset],['night',Moon]] as const).map(([key,Icon])=>
                  <button key={key} aria-label={lightLabels[key]} title={lightLabels[key]} aria-pressed={s.light===key} onClick={()=>chooseLight(key)}><Icon/><span>{lightLabels[key]}</span></button>)}
              </div>
              {s.mode==='walk'&&<button className="immersive" aria-label="Toggle free look" title="Free look (Esc to release)" onClick={()=>tour.current?.immerse()}><Focus/></button>}
            </div>
          </div>
          {(s.measuring||(s.dimensions&&s.mode==='walk'))&&<div className="measureDock">
            {s.dimensions&&s.mode==='walk'&&<div className="roomRead" data-testid="room-size">{s.room?<><Proportions/><span>Room <b>{s.room.w.toFixed(2)} × {s.room.d.toFixed(2)} m</b>{s.room.h!==null&&<> · ceiling <b>{s.room.h.toFixed(2)} m</b></>}</span></>:<span>Step inside a room to see its size</span>}</div>}
            {s.measuring&&<div className="tapeBar" role="group" aria-label="Tape measure">
              <Ruler/>
              <output className="tapeTotal" data-testid="tape-total" data-aligned={s.aligned?'yes':'no'}>{s.tape?`${s.tape.total.toFixed(2)} m`:'— m'}</output>
              <span className="tapeParts">{s.tape&&!(s.anchored&&s.tape.total<.01)?<>Floor <b>{s.tape.run.toFixed(2)}</b> · height <b>{s.tape.rise.toFixed(2)}</b>{s.aligned&&' · square'}</>:s.anchored?'Click the end point':'Click a surface to start'}</span>
              <button onClick={()=>{tour.current?.clearTape();canvas.current?.focus({preventScroll:true});}} disabled={!s.tapes&&!s.anchored} title="Clear measurements (Esc)" aria-label="Clear measurements"><Eraser/></button>
              <button onClick={()=>{tour.current?.measure(false);canvas.current?.focus({preventScroll:true});}} title="Close the tape measure (M)" aria-label="Close tape measure"><X/></button>
            </div>}
          </div>}
        </div>
        {s.mode==='walk'&&<div className="joystick" role="group" aria-label="Touch movement pad" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);joy(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))joy(e);}} onPointerUp={()=>tour.current?.joystick(0,0)} onLostPointerCapture={()=>tour.current?.joystick(0,0)} onPointerCancel={()=>tour.current?.joystick(0,0)}><ArrowUp/><ArrowLeft/><Move/><ArrowRight/><ArrowDown/></div>}
      </>}
      {!!msg&&<div className="toast" role="status">{msg}</div>}
    </section>
    {designOpen==='kitchen'&&<KitchenPanel south={south} design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {designOpen==='entry'&&<EntryPanel design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)} door={s.mode==='walk'&&doorViews.includes(s.spot)}/>}
    {designOpen==='living'&&<LivingPanel design={s} select={chooseFinish} visit={viewWall} arrange={()=>arrange('G')} close={()=>setDesignOpen(null)}/>}
    {designOpen==='dining'&&<DiningPanel design={{...s,...northDiningAt(s)}} select={chooseFinish} notice={message} close={()=>setDesignOpen(null)}
      place={to=>{const t=tour.current;if(t){t.placeTable(to);saveView(t.state);}}}
      nudge={(dx,dy)=>{const t=tour.current;if(t){t.nudgeTable(dx,dy);saveView(t.state);}}}
      frame={()=>{tour.current?.frameTable();canvas.current?.focus({preventScroll:true});}}
      overview={()=>tour.current?.tableFromAbove()}/>}
    {designOpen==='stairs'&&<StairPanel design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {designOpen==='pergola'&&<PergolaPanel design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {cad&&<PlanEditor design={s} initialId={cad} hasTour={!!tour.current} commit={commitDesign}
      undo={()=>stepDesign(false)} redo={()=>stepDesign(true)} canUndo={modelHistory.canUndo} canRedo={modelHistory.canRedo}
      undoNote={modelHistory.undoNote} redoNote={modelHistory.redoNote} versions={plans.versions()} restore={v=>void restoreVersion(v)}
      planName={plans.editingName()} saveNote={saveNote} close={closePlanEditor} plansButton={plansButton}/>}
    {editor&&<FurnitureEditor tour={tour.current} design={s} initialId={editor.id} three={editor.three} startWindows={editor.windows} plansButton={plansButton}
      startWing={s.id==='G'?groundWing(s):'North'} history={undoStack} changeView={three=>setEditor({...editor,three})}
      commit={commitFurniture} close={()=>setEditor(null)} walk={(id,wing)=>{
        setEditor(null);
        if(id==='G'&&wing!=='North')viewWall(wing==='South'?'Front living':'Outdoor lounge');
        else visit(id,0);
      }}/>}
    <footer className="dock">
      <div className="dest"><div className="destinationIcon"><Compass/></div><div><label htmlFor="viewpoint">VIEWPOINT</label>
        <div className="selectWrap"><select id="viewpoint" value={namedStop?s.spot:''} disabled={!ready} onChange={e=>{
          for(const l of levels){const j=l.stops.findIndex(v=>v.name===e.target.value);if(j>=0){visit(l.id,j);break;}}
        }}>{!namedStop&&<option value="" disabled>{s.spot}</option>}{levels.map(l=><optgroup key={l.id} label={l.name}>{l.stops.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</optgroup>)}</select><ChevronDown/></div></div></div>
      {ready&&!designOpen&&(s.id==='F'||s.spot===belowOffice.name||s.spot===belowBridge.name)&&
        <OfficeSwitch design={s} select={chooseFinish} visit={viewWall}/>}
      {ready&&<div className="wallChoices">
        {s.id==='A'?roofSwitch:<>
        {!south&&cinemaControls?cinemaControls:tvControls(south)}
        {south&&designOpen!=='stairs'
          ?designOpen!=='kitchen'&&<SouthDiningSwitch design={s} select={chooseFinish} visit={viewWall}/>
          :<FinishSwitch label="Stair wall" view={()=>viewWall('Oak staircase')} value={s.stairWall} select={stairWall=>chooseFinish({stairWall})}
            options={[['plaster','Plaster'],['concrete','Exposed concrete','Concrete']]}/>}
        </>}
      </div>}
      {ready&&south&&!designOpen&&<SouthSetback design={s} select={chooseFinish}/>}
      <div className="hint desktopHint">{s.mode==='walk'?<><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move</span><span>{locked?<><kbd>Esc</kbd> release mouse</>:<><MousePointer2/> drag to look</>}</span></>:<><span><MousePointer2/> drag to orbit</span><span>Scroll to zoom</span></>}</div>
      <div className="hint touchHint">{s.mode==='walk'?'Pad to walk · drag to look':'Drag to orbit · pinch to zoom'}</div>
      <div className="levelRead"><span>FLOOR DATUM</span><strong>{elevation(here)}</strong></div>
      <button className="iconButton reset" disabled={!ready} title="Reset current level viewpoint" aria-label="Reset viewpoint" onClick={()=>{if(south)viewWall('Front living');else visit(s.id,0);tour.current?.zoom(0);}}><RotateCcw/></button>
    </footer>
    <dialog ref={dialog} onCancel={()=>setPanel(null)} onClose={()=>setPanel(null)} onClick={e=>{if(e.target===dialog.current)setPanel(null);}} aria-label={panel==='library'?'My plans':panel==='site'?'Real plot photographs':panel==='plan'?'Floor plan and dimensions':panel==='photo'?'Photo studio':'Walkthrough guide'}>
      <div className="dialogBody"><div className="dialogTitle"><div><span className="eyebrow">{panel==='library'?'PLAN LIBRARY':panel==='site'?'ON LOCATION':panel==='plan'?'DRAWING ROOM':panel==='photo'?'MODERN BOHO COLLECTION':'FIELD GUIDE'} &nbsp; / &nbsp; DORI HOUSE</span><h2>{panel==='library'?'My plans':panel==='site'?'The real plot':panel==='plan'?'Floor plan & dimensions':panel==='photo'?'Photo studio':'Inside the walkthrough'}</h2></div><button autoFocus className="iconButton" onClick={()=>setPanel(null)} aria-label="Close dialog"><X/></button></div>
      {panel==='library'?<PlanLibrary library={plans}/>:panel==='site'?<SiteGallery/>:panel==='photo'&&tour.current?<PhotoStudio tour={tour.current}/>:panel==='plan'?<>
        <FloorTabs current={sheet} select={resetSheet}/>
        <div className="seg planSwitch"><button aria-pressed={!source} onClick={()=>setSource(false)}>Interactive model</button><button aria-pressed={source} onClick={()=>setSource(true)}>{sketch?'19 Nov reference':'Original PDF'}</button></div>
        {source?(drawing(sheet)?<img className="sheetImage" src={drawing(sheet)} alt={`${referencePlan.label} · ${draw.name}`}/>:<p>The 19 November PDF has no attic plan. The interactive model {sketch?'adapts the December attic to the turned stair.':'uses the December attic.'}</p>):<>
        <div className="planGrid"><div className="mapPanel"><div className="mapHeading"><span>{draw.name}</span><span>Sheet up <ArrowUp/></span></div>
          <PlanView l={draw} design={s} compare={compare} position={sheet===s.id&&s.mode==='walk'?[s.x,s.y]:undefined} yaw={s.yaw} points={pts} control={control} onPoint={tab==='drawing'?planClick:undefined}/>
          {sketch&&sheet==='G'&&<div className="compareFootprint">
            <button className="planButton" aria-pressed={compare} onClick={()=>setCompare(!compare)}>Compare footprints</button>
            {compare&&<small>Dashed: 19 Nov · Solid: new party wall<br/>−74 cm at the room · +42 cm east and +21 cm south at the dining bay</small>}
          </div>}
          <div className="mapScale"><small>MODEL SPACE · METRES</small></div>
        </div><div className="mapInfo">
          <div className="seg"><button aria-pressed={tab==='drawing'} onClick={()=>setTab('drawing')}>Explore</button><button aria-pressed={tab==='evidence'} onClick={()=>setTab('evidence')}>Plan evidence</button></div>
          {sketch&&sheet==='G'&&<AreaComparison openWest={s.openWest}/>}
          {tab==='drawing'?<>
            <h3>{draw.subtitle}</h3><div className="toolRow"><button aria-pressed={tool==='place'} onClick={()=>{setTool('place');setPts([]);setSheetMsg('');}}><Navigation/>Place me</button><button aria-pressed={tool==='measure'} onClick={()=>{setTool('measure');setControl(undefined);setSheetMsg('');}}><Ruler/>Measure</button></div>
            <p className="toolHint" role="status">{sheetMsg || (tool==='place'?'Click clear floor to enter there, or choose a viewpoint below.':pts.length===2?`Model distance: ${Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1]).toFixed(2)} m. Click to start another measurement.`:pts.length?'Choose the second point.':'Choose two points for a level-local model distance.')}</p>
            <button className="planButton" disabled={!ready&&!error} onClick={()=>arrange(sheet)}><Move/>Arrange furniture</button>
            <button className="planButton" disabled={!ready&&!error} onClick={()=>openPlanEditor(sheet)}><PencilRuler/>Edit walls, stairs &amp; rooms</button>
            {ready&&sheet==='G'&&<>
              {cinemaControls}
              {draw.central&&tvControls(false)}
              {draw.eastKitchen&&<EastKitchenOptions design={s} select={chooseFinish} visit={viewWall}/>}
              {switchbackPlan&&<WestWall design={s} select={chooseFinish} visit={viewWall}/>}
              <EntryPlacement design={s} select={chooseFinish} visit={viewWall}/>
              {sideLiving(draw)&&<LivingChoices design={s} select={chooseFinish} visit={viewWall}/>}
              <SouthDiningSwitch design={s} select={chooseFinish} visit={viewWall}/>
              <SouthSetback design={s} select={chooseFinish}/>
            </>}
            {ready&&sheet==='F'&&<OfficeSwitch design={s} select={chooseFinish} visit={viewWall}/>}
            {sheet==='A'&&roofSwitch}
            <span className="eyebrow">VIEWPOINTS</span><ol className="stops">{draw.stops.map((v,j)=><li key={v.name}><button disabled={!ready} onClick={()=>visit(sheet,j)}><b>{j+1}</b>{v.name}<ArrowUpRight/></button></li>)}</ol>
          </>:<>
            <h3>Dimension controls</h3><p className="toolHint">Select a dimension to locate it on the model plan.</p><div className="dimList">{draw.dims.map((d,j)=><button key={d.text} aria-pressed={control===j} onClick={()=>{setControl(j);setPts([]);}}><Ruler/>{d.text}</button>)}</div>
            <h4>Placement notes</h4><p>{draw.notes}</p>
            <p>{draw.sketch?'These are the study’s base openings, not the 19 Nov reference or subsequent edits.':'Floor-level glazing reaches the ceiling in the model. The register and PDF retain the original opening heights and spacing.'}</p>
            {draw.cinema&&<p>The North cinema study joins G12 and G13 into 3.30 m of fixed east glazing behind a retractable screen. The two facing sofas are 2.64 × 0.94 m each.</p>}
            {draw.tvPier?<p>The 16 December drawing places the TV on a 2.00 m north wall between two 0.50 m windows. The sofa faces north. Six chairs surround the round table by the east entrance and its 3.00 m window. The garden exit is at G03.</p>:
              draw.central&&<p>The entry dining study joins G12 and G13 into one fixed east window (3.30 m with the original door). The TV and fireplace replace the middle 1.98 m of G02 with a solid wall. The automatic slider and paved garden crossing stay at G03. The PDF shows the original openings.</p>}
            {draw.eastKitchen&&<><p>The model adds a fixed east kitchen window beside the entrance, 2.90 m wide with the original door. The cabinets and fridge move along it. The island shifts 70 cm west when they are shown.</p>
              <p>G03 above the north counter can widen from the registered 2.44 m to the full 4.98 m run. Its sill stays at 1.00 m. Panorama replaces the separate openings.</p></>}
            {sheet==='G'&&<p>The south windows are combined into wide glazed openings. The narrow pool follows the front garden sketch; its dimensions are approximate.</p>}
            <details><summary>Facade opening register</summary><table><thead><tr><th>ID</th><th>W × H (m)</th><th>Sill (m)</th></tr></thead><tbody>{draw.walls.flatMap(w=>w.gaps).filter(g=>g.id).sort((a,b)=>a.id!.localeCompare(b.id!)).map(g=><tr key={g.id}><td>{g.id}</td><td>{g.w.toFixed(2)} × {g.h.toFixed(2)}</td><td>{g.sill===undefined?'Unknown':g.sill.toFixed(2)}</td></tr>)}</tbody></table></details>
          </>}
        </div></div>
        </>}
        <div className="sourceLine"><Info/><span>{sketch?'Paper sketch study · East entry, 19 Nov is the reference only. The transverse stair changes the basement and both upper floors.':
          `${referencePlan.label} · ${referencePlan.date} 2026. ${activePlan.id==='placement'?'Ground-floor design study. Other levels use':'Ground-floor and basement design study with the sheet’s switchback stair through every level. The upper floors otherwise use'} the December placement model.`} Dimensions are model distances, not site measurements.</span></div>
      </>:<>
        <div className="helpGrid"><div><h3>Moving around</h3>
          <p>Choose <b>Plan → North · Recessed entry</b> to approach from parking. Walk north to the lounge or turn left for the bedroom and stairs. Open the ground-floor map to compare both homes with <b>East entry · 19 Nov</b>.</p>
          <p>Scroll, pinch or use <b>− / +</b> to zoom. In Walk, zooming out shows more of the room from the same spot. Click the percentage or press <b>0</b> for the original framing.</p>
          <p>Choose <b>Daylight</b>, <b>Golden hour</b> or <b>Night</b>. Try Night from <b>Facing the garden</b> for the path lights, then <b>Real site · garden panorama</b> to look back at the lit house.</p>
          <p>Choose <b>Plan → North · TV wall · 16 Dec</b> for the fixed north TV wall, central sofa and six-seat table by the east entrance. Choose <b>Seating from above</b> to see the whole room.</p>
          <p>In <b>North · Entry dining</b>, turn on <b>TV &amp; fireplace</b> to replace the middle of the glass with a solid wall. Choose <b>Garden glazing</b> to see the white plaster outside, or <b>TV &amp; fireplace ↗</b> to compare finishes inside. Turn it off to restore the glass. The garden exit stays beside the dining area.</p>
          <p>Choose <b>Plan → North · Glass &amp; cinema</b> for two matching three-seat sofas and a glazed east wall in place of the garden TV and fireplace. Choose <b>View from sofa</b>, then <b>Lower screen</b> and <b>Turn on projector</b>. Turning it off leaves the screen down. Raising the screen turns the projector off. Choose <b>Alternate placement</b> for the original room.</p>
          <p>Open <b>Furniture</b> and drag a piece on the plan or in <b>3D edit</b>. Arrow keys move 1 cm, Shift + arrows 10 cm, and R turns 15°. Change <b>Scale</b> to resize. Press Delete to remove; select it in the list to restore. Esc cancels a drag. Compare <b>Layout A</b> and <b>Layout B</b> with the locked <b>Original</b>.</p>
          <p><b>Windows</b> lets you drag an opening along its wall and change the width, sill, height, top clearance and glass. Use <b>Wall view</b> to compare clear, frosted and reeded glass. <b>My plans</b> (Ctrl/Cmd+S) saves a named design with both layouts and all presets. Export JSON for a portable backup.</p>
          <p>Walk toward a door to open it. On 01, choose <b>Primary suite doors</b> for the white country pair or <b>Office glazing</b> for the steel and glass front opposite the stairs.</p>
          <p>In the office or on its landing, use the office door button or press <b>E</b> to hold it open or closed. Step clear before closing. Leave the area or choose a viewpoint to restore automatic operation.</p>
          <p>On <b>01</b> or in <b>Stairs</b>, switch <b>Bedroom floor</b> to <b>Bridge</b> for a double-height space. Try <b>Bridge overlook</b> upstairs or <b>Double height</b> from below. Choose <b>Office</b> to restore the desks, glazing and floor.</p>
          <p>Choose <b>Front living</b> for the south house. Click <b>South dining</b> to compare <b>West window</b> and <b>By island</b>. Drag <b>Living room</b> to move the seating without moving the dining table. The default and reset position is {maxSetback} cm back from the original layout.</p>
          <p>{sketch?<>Choose <b>South dining → Entry</b> to see the dining set in the enlarged bay. </>:<>Choose <b>Front entry bench</b> for the 30 cm-deep oak seat and planter. Select <b>Sit on bench</b> or press <b>E</b>. </>}Try <b>Outdoor lounge → Sit by pool</b> for the view from the garden sofa. Stand up with <b>E</b> or start walking. <b>Outdoor kitchen</b> faces the sink, preparation counter and two cooking zones.</p>
          <p>Try <b>Pool garden</b> by day and night. From <b>South gates</b>, walk toward the oak gate to slide it open. The glass guards on the first-floor balcony and all roof terraces are independent of the staircase. Choose <b>South roof terrace</b> to look over the planting.</p>
          <p>Follow <b>North approach</b> from the parking area to the north house. On <b>02</b>, choose <b>Tiled roof</b> to orbit above the terracotta tiles. Choose <b>White rafters</b> to look up at the exposed beams from inside, or <b>Cutaway</b> to lift off the roof.</p>
          <p>Choose <b>Viewpoint → Roof flooring</b> to compare large silver stone tiles, warm travertine, dark basalt, teak boards and the original pavers. The swatches on <b>02</b> change all three roof terraces without moving the camera. The arrow returns you to the comparison view.</p>
          {sketch?<p>The lounge has three chairs and a sofa by the north glass. Use <b>Furniture</b> to try a different arrangement.</p>:<p>Open <b>Living</b> to place the sofa along the <b>North glass</b> or turn it toward the garden. Face both chairs toward the TV, toward the sofa, or choose <b>Split</b>. Adjust the gap to the coffee table, or choose <b>Above</b> to compare the walkways. <b>Original</b> restores the drawing. The cinema study keeps its own layout.</p>}
          <p>Open <b>Dining</b> for the {sketch?'2.06 × 0.90 m eight-seat':'1.20 m round'} oak table in the north house. Drag it on the small plan or grab it in 3D, or nudge it 1, 5 or 10 cm. The panel shows the distance from the edge of the top to the nearest wall, glass or furniture.{!sketch&&' Choose 4 or 6 chairs, square or turned.'}</p>
          <p>Choose <b>Living armchairs</b> to compare <b>Upholstered</b> and <b>Oak sling</b> in both living rooms. Both the armchair choice and stair finish carry over to other plans and photos. <b>Oak bar stools</b> faces the garden island.</p>
          <p>Open <b>Kitchen</b> to change both islands and worktops. <b>Glass display</b> adds a lit cabinet under the island. In the garden kitchen, select one numbered stool or all {sketch?'three':'six'} and pull them out or tuck them in.</p>
          {byId.G.eastKitchen&&<><p>On <b>East entry</b>, choose <b>Kitchen → Worktop window ↗</b> to face the counter. Drag the width slider or choose <b>Full width</b> for 4.98 m. The reset arrow restores 2.44 m. In <b>Panorama</b>, choose <b>Use worktop window</b> to bring back the separate openings and your last width.</p>
            <p>Use <b>Kitchen → Tall cabinets &amp; fridge</b> to compare storage with clear east glass. Slide the cabinet bank towards the entry or reset it beside the counter.</p></>}
          {switchbackPlan&&<p>The U-shaped stair has railings instead of a middle wall. In <b>Stairs</b>, click <b>West stair wall</b> for the side view, then turn it off to open the ground floor to the stair.</p>}
          <p>Open <b>Entry</b> to try wardrobe depths from 30 to 60 cm at the north entrance. <b>Bench + 1</b> keeps one 60 cm wardrobe. Drag the bench in the sketch or choose <b>By door</b> or <b>60 cm in</b>. With <b>Bench only</b> the first bay stays clear when the bench moves in. <b>Oak cubbies</b> replaces the stair-side cabinet or extends a shorter run. Reset restores the original full run at 60 cm.</p>
          <p>In <b>Entry → Front door</b>, choose a <b>Paneled</b>, <b>Rustic</b> (with a window), <b>Modern</b> or <b>Glazed</b> door, a single leaf or <b>Leaf + half</b>, its width and height, and a wood, paint or custom color. <b>Outside</b> and <b>Inside</b> show both faces.</p>
          <p>Choose <b>Pergola → Add pergola</b> to shade the north terrace. Adjust the roof, materials, colors and dimensions. Use <b>Above</b> to see the roof, <b>Inside</b> to check the view through the glass, and <b>Hide</b> to compare without losing your settings.</p>
          <p>Click <b>Garden facade</b> in Kitchen to face the full-height glazing. Keep the plan spacing, narrow the wall between adjacent windows to <b>30 cm</b> or <b>10 cm</b>, or choose <b>Panorama</b> to remove those dividers. The TV wall stays solid while switched on.</p>
          <p>Click <b>TV wall</b> or <b>Stair wall</b> in the bottom bar to face that wall. The finish buttons keep your camera still. Compare the original oak and stone, natural stone or exposed concrete around the same fireplace. The main stair wall switches independently between plaster and exposed concrete.</p>
          <p>Open <b>Stairs</b> to compare the original staircase with open black steel and solid oak treads. Choose <b>Glass</b>, looped <b>Iron</b>, <b>Mesh</b> or <b>Vertical bars</b> with either stair type. Pick black (default), white or a custom color for the metalwork. Use <b>Front</b>, <b>Side</b> or <b>Landing</b> for another angle.</p>
          <dl><dt>Walk</dt><dd>W / A / S / D. Hold Shift to move faster. Up and Down also walk.</dd><dt>Measure</dt><dd>Choose <b>Measure</b> or press <b>M</b>, then click two surfaces. The live tape follows the cursor and snaps to corners and square runs. Esc clears; Backspace removes the last tape. <b>Dimensions</b> shows the room, ceiling and furniture sizes around you.</dd><dt>Look</dt><dd>Drag the scene, or turn with Left and Right. Free look follows your mouse until Esc.</dd><dt>Touch</dt><dd>Hold the movement pad and drag the scene with your other thumb.</dd>
          <dt>Basement stair</dt><dd>{sketch?'Face west from the east landing. The right (north) flight descends to B1. The left (south) flight climbs to 01.':
            activePlan.id==='placement'?'Compare Front door view with Basement stair landing. From the landing, walk straight down and turn along the divider. The welcome closet is beside the stair, not across it.':'From Basement stair, walk down the west flight, turn on the landing and continue down to the lounge. The east flight beside it climbs to 01.'}</dd>
          <dt>Change level</dt><dd>Take the stairs or choose B1, G, 01 or 02. Use Viewpoint to enter either living wing.</dd><dt>Inspect</dt><dd>Cutaway opens the selected floor. Exterior shows the stacked house. Drag to orbit; scroll or pinch to zoom.</dd></dl></div>
          <div><h3>What is to scale?</h3><p>One model unit equals one metre. The supplied 1:100 placement sheet and measurement extraction set the dimensioned runs, room cuts and 35 paired facade openings.</p>
          <p>Basement −2.95 m, ground +0.01 m and first +3.41 m use the printed spot levels. The attic’s +0.00 tags have an unresolved datum: <b>+6.61 m is assumed</b>.</p><p>Stacking follows the depicted stairs provisionally. Unscheduled partitions and doors, sill defaults, ceiling and roof heights, flights, joinery, furnishings, glazing and landscaping are interpretations. The open panels are for touring, not a door schedule.</p>
          <p className="note">A design visualization, not an as-built survey or construction drawing. See Plan evidence on each floor.</p></div></div>
        <div className="settings">
          <label><input type="checkbox" checked={(preparing??s.quality)==='insane'} disabled={!ready||!!preparing} onChange={e=>chooseQuality(e.target.checked?'insane':'standard')}/> Insane Reality</label><span>More realistic daylight, soft shadows and reflections. Uses more GPU power and sharpens when you stop moving.</span>
          <label><input type="checkbox" checked={(preparing??s.quality)==='fast'} disabled={!ready||!!preparing} onChange={e=>chooseQuality(e.target.checked?'fast':'standard')}/> Fast rendering</label><span>Lower resolution and simpler shadows for slower graphics hardware.</span>
        </div>
        {sheetMsg&&<p className="toolHint" role="alert">{sheetMsg}</p>}
        <div className="sourceLine"><Info/><span>Furniture is designed for this model. Surface photography and the lighting panorama are public-domain assets from Poly Haven. All assets are included locally.</span></div>
      </>}</div>
    </dialog>
    {preparing&&<PreparingGraphics quality={preparing}/>}
    <output className="sr" data-testid="pose" aria-live="off">{modeName} · {s.id} · {s.x.toFixed(3)}, {s.y.toFixed(3)} · {s.yaw.toFixed(3)}</output>
  </main>;
}
if(!answerLayoutCheck())createRoot(document.getElementById('root')!).render(<App/>);
