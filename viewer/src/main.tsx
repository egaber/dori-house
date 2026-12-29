import { useState,useRef,useEffect,useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { Footprints,Layers3,Box,Map as MapIcon,HelpCircle,Sun,Sunset,Moon,Minus,Plus,Focus,Maximize,Minimize,SlidersHorizontal,ArrowUpRight,ArrowUp,ArrowLeft,ArrowRight,ArrowDown,X,ChevronDown,MousePointer2,Ruler,Proportions,Eraser,Navigation,Info,Move,RotateCcw,Camera,Aperture,Armchair,DoorOpen,DoorClosed,Power,Utensils,PanelsTopLeft } from 'lucide-react';
import { Tour,initial } from './engine';
import { FurnitureEditor } from './FurnitureEditor';
import { isDeleted,moves,openingEdits,changeOpening,openingKey } from './edits';
import { PlanLibrary,PlansButton } from './PlanLibrary';
import { usePlanLibrary } from './usePlanLibrary';
import { BedSingle,Eye,PersonStanding,Tv,Archive,Calculator,CarFront,PencilRuler,SwatchBook,SunMoon,Trees,Mountain,Wind } from 'lucide-react';
import { CostsView } from './costs/CostsView';
import { PlanEditor,type CommitOptions } from './PlanEditor';
import { ModelHistory,type DesignState } from './modelHistory';
import { applyModelEdits,currentEdits,currentEditsRaw,readModelEdits,sameEdits,structureRevision } from './structure';
import { restoreFurniture } from './furnitureSpace';
import type { PlanVersion } from './planVersions';
import { answerLayoutCheck } from './planNavigation';
import { encodeFurniture,FurnitureHistory,groundWing,northDiningAt,northSet,type Variations } from './furniture';
import { loadAssets } from './assets';
import { Here,moveTo } from './place';
import { PhotoStudio,SaveImageButton,CopyImageButton } from './PhotoStudio';
import { EastKitchenOptions,FinishSwitch,KitchenPanel,SouthDiningSwitch,SouthSetback } from './KitchenPanel';
import { MetalFinish,OfficeSwitch,StairPanel,WestWall } from './StairPanel';
import { EntryPanel,EntryPlacement } from './EntryPanel';
import { LivingChoices,LivingPanel } from './LivingPanel';
import { defaultLiving,livingAbove,livingOverview,sideLiving,writeLiving } from './living';
import { centralHearth,centralViews,isCentralPlan,tvHeightRange,tvTop,tvTransom,writeTvHeight } from './centralDesign';
import { screenFit } from './media';
import { NumberField } from './ElementControls';
import { writeEntry,writeHeights } from './homeDesign';
import { doorViews,writeFrontDoor } from './frontDoor';
import { PergolaPanel } from './PergolaPanel';
import { SolarPanel } from './SolarPanel';
import { clock,defaultSun,writeLighting,type Lighting } from './solar';
import { writePergola } from './pergolaDesign';
import { DiningPanel } from './DiningPanel';
import { ParkingPanel } from './ParkingPanel';
import { GardenPanel } from './GardenPanel';
import { TreePicker } from './TreePicker';
import { writeGarden } from './gardenChoices';
import { isYardView } from './yardPlans';
import { HeightsPanel } from './HeightsPanel';
import { writeParking } from './parking';
import { selected,writeStyles } from './designLibrary';
import { writeStones } from './stones';
import { StylesPanel } from './StylesPanel';
import { StonePanel,stoneViews } from './StonePanel';
import { AreaComparison } from './AreaComparison';
import { sketchViews } from './sketchStudy';
import { readNorthDining,writeNorthDining } from './northDining';
import { gardenFront,writeDesign } from './gardenDesign';
import { maxSetback,parkingAbove } from './south';
import { SiteGallery,StreetLink } from './SiteGallery';
import type { State,Mode,Quality,Finishes } from './engine';
import type { SeatKind } from './seats';
import { layouts,belowOffice,belowBridge,bridgeView,roofFloorView,northPergola,pergolaAbove,gardenAbove } from './levels';
import { roofFloors,roofSize,roofStyle,type RoofFloor } from './roofFloor';
import { PlanView,FloorTabs,elevation,floorTag } from './PlanView';
import { RoomIcon,StudioPanel,StudioShelf,Viewpoint,useAppearance,type StudioTool } from './Studio';
import { activePlan,central,mainPlan,northTv,planChoices,referencePlan,selectedPlan,lightLabels,comparisonViews,startComparison,switchbackPlan,sketch } from './options';
import { eastKitchenView,worktopView,writeEastKitchen } from './eastKitchen';
import { westStairView } from './switchback';
import { cinemaScreen,cinemaView,type Projection } from './cinemaDesign';
const drawings=import.meta.glob<string>('./assets/plan-*.webp',{eager:true,import:'default'});
const drawing=(id:Id)=>drawings[`./assets/plan-${referencePlan.sheet}-${id}.webp`];
const inSouth=(s:State)=>s.id==='G'&&groundWing(s)!=='North';
const centralViewId=(s:State)=>central&&s.id==='G'?
  Object.entries(centralViews).find(([,v])=>v.name===s.spot&&s.mode===(v===centralViews.layout?'cutaway':'walk'))?.[0]:undefined;
const comparisonId=(s:State)=>s.id==='G'?
  Object.entries(comparisonViews).find(([,v])=>v.name===s.spot&&s.mode===(v===parkingAbove?'cutaway':v===gardenAbove?'house':'walk'))?.[0]:undefined;
function viewUrl(finish:State,designOnly=false){
  const {rail,chairs,site,tvWall,stairWall,light}=finish;
  const url=new URL(location.href);
  if(designOnly)url.search='';
  else if(finish.quality==='insane')url.searchParams.set('quality','insane');
  else url.searchParams.delete('quality');
  writeDesign(url.searchParams,finish,selectedPlan.id);
  writeEntry(url.searchParams,finish);
  writeHeights(url.searchParams,finish);
  writeStyles(url.searchParams,finish.styles);
  writeStones(url.searchParams,finish.stones);
  writeFrontDoor(url.searchParams,finish);
  writeEastKitchen(url.searchParams,finish);
  if(switchbackPlan&&finish.openWest)url.searchParams.set('westWall','off');
  else url.searchParams.delete('westWall');
  writeLiving(url.searchParams,finish);
  writePergola(url.searchParams,finish);
  writeNorthDining(url.searchParams,finish,selectedPlan.id);
  if(mainPlan)writeParking(url.searchParams,finish.parking);
  else url.searchParams.delete('parking');
  writeGarden(url.searchParams,finish);
  if(selectedPlan.id==='central'&&finish.centralTv)url.searchParams.set('centralTv','on');
  else url.searchParams.delete('centralTv');
  writeTvHeight(url.searchParams,finish.tvHeight);
  const furniture=encodeFurniture(finish.furniture,selectedPlan.id);
  if(furniture)url.searchParams.set('furniture',furniture);
  else url.searchParams.delete('furniture');
  // Walls, openings, fittings, stairs and floors changed in the plan editor.
  const model=currentEditsRaw();
  if(model)url.searchParams.set('model',model);
  else url.searchParams.delete('model');
  if(finish.office==='bridge')url.searchParams.set('office','bridge');
  else url.searchParams.delete('office');
  writeLighting(url.searchParams,finish.solar??light);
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
  else if(['sofa','terrace','east-kitchen','worktop-window','west-stair',...Object.keys(centralViews),...Object.keys(sketchViews),...Object.keys(comparisonViews)].includes(url.searchParams.get('view')??''))url.searchParams.delete('view');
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
function choosePlan(id:string,finish:State,open?:'parking'){
  const url=viewUrl(finish),nextCentral=isCentralPlan(id);
  url.searchParams.set('plan',id);
  url.searchParams.delete('furniture');
  url.searchParams.delete('parking');
  // Plan editor changes belong to the drawing they were made on.
  url.searchParams.delete('model');
  if(id==='sketch'||sketch||id==='main'||mainPlan){
    for(const key of ['view','wing','northTable','northSeats','northChairs','southDining','stools'])url.searchParams.delete(key);
    writeLiving(url.searchParams,defaultLiving);
  }
  if(id!=='east'){
    url.searchParams.delete('eastCabinets');url.searchParams.delete('eastOffset');url.searchParams.delete('worktopWindow');
    if(['east-kitchen','worktop-window'].includes(url.searchParams.get('view')??''))url.searchParams.delete('view');
  }
  if(id==='placement'||id==='main'||nextCentral||id==='cinema'){
    url.searchParams.delete('westWall');
    if(url.searchParams.get('view')==='west-stair')url.searchParams.delete('view');
  }
  if(nextCentral||central){
    url.searchParams.delete('northTable');
    url.searchParams.delete('centralTv');
    url.searchParams.delete('tvHeight');
    url.searchParams.delete('view');
  }
  if(id==='north-tv'||northTv){
    url.searchParams.delete('northSeats');url.searchParams.delete('northChairs');
  }
  if(id==='north-tv'||id==='main'||mainPlan)url.searchParams.delete('glazing');
  if(nextCentral)writeLiving(url.searchParams,defaultLiving);
  if(id==='cinema'||nextCentral){
    url.searchParams.delete('wing');url.searchParams.delete('view');
  }
  if(selectedPlan.id==='cinema'){
    url.searchParams.delete('screen');url.searchParams.delete('projector');
    if(url.searchParams.get('view')==='sofa')url.searchParams.delete('view');
  }
  if(open&&id==='main')url.searchParams.set('view',open);
  location.assign(url.href);
}
import type { Id,Pt } from './plan';
import './style.css';
import './studio.css';
import './stylesPanel.css';
import './stonePanel.css';

type Panel='plan'|'help'|'photo'|'site'|'library'|null;
type RoomPanel='styles'|'stone'|'kitchen'|'stairs'|'entry'|'pergola'|'living'|'dining'|'parking'|'garden'|'heights';
type DesignPanel=RoomPanel|StudioTool|'solar';
const seatActions:Record<SeatKind,string>={entry:'Sit on bench',garden:'Sit by pool',cinema:'Sit on sofa',sofa:'Sit on sofa',armchair:'Sit in armchair',chair:'Sit at table',
  desk:'Sit at desk',stool:'Sit on bar stool',outdoor:'Sit in garden seat',bench:'Sit on bench',bed:'Sit on bed',sunbed:'Sit on sunbed',toilet:'Sit on toilet'};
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
  const [s,setS]=useState<State>(initial),[ready,setReady]=useState(false),[error,setError]=useState('');
  const [msg,setMsg]=useState<{text:string}|null>(null);
  const [preparing,setPreparing]=useState<Quality|null>(null);
  const graphicsControl=useRef<HTMLElement|null>(null);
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
  const lastSun=useRef(initial.solar??defaultSun),viewSave=useRef<number|undefined>(undefined);
  useEffect(()=>()=>window.clearTimeout(viewSave.current),[]);
  const [editor,setEditor]=useState<{id:Id;three:boolean;windows?:boolean}|null>(null);
  const [undoStack]=useState(()=>new FurnitureHistory());
  // The plan editor: structural changes, their undo history and automatic saves.
  const [cad,setCad]=useState<Id|null>(null);
  const [costs,setCosts]=useState(()=>location.hash==='#costs');
  const [modelHistory]=useState(()=>new ModelHistory());
  const [,setModelRev]=useState(0);
  const [saveNote,setSaveNote]=useState('');
  const built=useRef(structureRevision());
  const pendingNotes=useRef<string[]>([]),saveTimer=useRef<number|undefined>(undefined);
  const editStart=useRef<URLSearchParams|undefined>(undefined);
  const message=useCallback((text:string)=>{
    if(dialog.current?.open){setSheetMsg(text);return;}
    setMsg({text});
  },[]);
  const {appearance,studio,target,toggle}=useAppearance(message);
  const [focused,setFocused]=useState(false);
  const studioTool=designOpen==='finishes'||designOpen==='site'?designOpen:null;
  const closeTree=useCallback(()=>{tour.current?.chooseTree(null);canvas.current?.focus({preventScroll:true});},[]);
  function closeStyles(){
    setDesignOpen(null);
    // The compact layout hides the room shelf until the panel unmounts.
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[aria-controls="styles-options"]')?.focus({preventScroll:true}));
  }
  useEffect(()=>{
    if((!studio&&designOpen!=='solar'&&designOpen!=='parking'&&designOpen!=='garden'&&designOpen!=='stone'&&designOpen!=='heights'&&designOpen!=='styles')||panel||preparing||(!focused&&!designOpen))return;
    function escape(e:KeyboardEvent){
      if(e.key!=='Escape'||e.defaultPrevented||e.repeat||document.pointerLockElement||tour.current?.state.measuring||tour.current?.state.cabinet)return;
      if(focused)setFocused(false);
      else if(designOpen==='styles')closeStyles();
      else{
        document.querySelector<HTMLButtonElement>('.studioShelf [aria-expanded="true"],.topActions [aria-expanded="true"],.solarButton[aria-expanded="true"]')?.focus({preventScroll:true});
        setDesignOpen(null);
      }
    }
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[studio,focused,designOpen,panel,preparing]);
  useEffect(()=>{
    if(!msg||preparing||!ready&&!error)return;
    const timer=setTimeout(()=>setMsg(null),4600);
    return ()=>clearTimeout(timer);
  },[msg,preparing,ready,error]);
  useEffect(()=>{
    let active=true;
    async function prepare(){
      try{
        const assets=await loadAssets();if(!active)return;
        tour.current=new Tour(canvas.current!,assets,state=>{moveTo(state);setS(state);},message,marks.current??undefined,moveTo);
        if(import.meta.env.DEV)Object.assign(globalThis,{__tour:tour.current});
        await tour.current.ready;
        if(active){
          setReady(true);
          if(startComparison===parkingAbove)setDesignOpen('parking');
          if(startComparison===gardenAbove)setDesignOpen('garden');
        }
      }catch(e){
        if(!active)return;
        void tour.current?.dispose();tour.current=null;
        console.error('Walkthrough initialization failed:',e);setError(e instanceof Error?e.message:String(e));
      }
    }
    void prepare();
    return ()=>{active=false;void tour.current?.dispose();tour.current=null;};
  },[message]);
  useEffect(()=>{
    const d=dialog.current;if(!d)return;tour.current?.pause(!ready||!!preparing||!!panel||!!editor&&!editor.three||!!cad||costs);
    if(panel&&!d.open)d.showModal();else if(!panel&&d.open)d.close();
    if(!preparing&&graphicsControl.current){
      graphicsControl.current.focus({preventScroll:true});graphicsControl.current=null;
    }
  },[panel,ready,editor,cad,costs,preparing]);
  function arrange(id:Id,windows=false){
    tour.current?.measure(false);
    tour.current?.inspectCabinets(false);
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
    if(which==='parking'){
      if(mainPlan)viewWall(parkingAbove.name);
    }else if(which==='stone'){
      if(s.mode!=='house'&&!(s.id==='G'&&s.mode==='walk'&&stoneViews.includes(s.spot)))viewWall(south?'South TV & fire':mainPlan||northTv||s.centralTv?'TV & fireplace':'Garden living');
    }else if(which==='garden'){
      if(!(s.id==='G'&&isYardView(s.spot)))viewWall(gardenAbove.name);
    }else if(which==='heights'){
      if(s.mode!=='walk')viewWall('Facing the garden');
    }else if(which==='dining'){
      if(isDeleted(moves(s)[northSet])){
        message('The north dining set is deleted. Select it in Furniture and choose Restore piece first.');return;
      }
      tour.current?.frameTable(true);
    }else if(which==='living'){
      if(!(s.mode==='walk'&&s.spot===livingOverview||s.mode==='cutaway'&&s.spot===livingAbove))viewWall(livingOverview);
    }else if(which==='pergola'){
      const comparing=s.id==='G'&&(s.mode==='cutaway'||s.spot===pergolaAbove.name||s.spot===gardenAbove.name||
        s.mode==='walk'&&[northPergola.name,'Garden glazing','In the garden','Facing the garden'].includes(s.spot));
      if(!comparing)viewWall(northPergola.name);
    }else if(which==='entry'){
      const comparing=s.id==='G'&&(s.mode==='cutaway'||(s.mode==='walk'&&['Garden entry closets','Welcome bench','Concealed room door','Room lobby',...doorViews].includes(s.spot)));
      if(!comparing&&!s.seated)viewWall('Garden entry closets');
    }else if(s.mode==='walk'&&!s.seated){
      const switchingRoom=designOpen&&!studioTool;
      if(which==='stairs'&&(s.spot==='Garden living'||mainPlan&&s.spot==='Front living'||s.spot===eastKitchenView.name||s.spot===worktopView.name||switchingRoom))
        viewWall(mainPlan&&south?'South staircase':switchbackPlan?westStairView.name:'Oak staircase');
      if(which==='kitchen'&&(s.spot==='Garden living'||s.spot==='Front living'||s.spot===westStairView.name||switchingRoom))viewWall(south?'Front kitchen':byId.G.eastKitchen?eastKitchenView.name:'Island & wine');
    }
    setDesignOpen(which);
  }
  function saveView(state:State,sliding=false){
    window.clearTimeout(viewSave.current);
    if(sliding){
      viewSave.current=window.setTimeout(()=>saveView(state),200);
      return;
    }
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
    if(document.activeElement instanceof HTMLElement)graphicsControl.current=document.activeElement;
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
    if(!ready||!(byId.G.cinema||byId.G.central||switchbackPlan||mainPlan))return;
    const saved=new URLSearchParams(location.search).get('view');
    if(byId.G.cinema){
      if((saved==='sofa')!==(s.spot===cinemaView.name))saveView(s);
    }else if(switchbackPlan||mainPlan){
      if(comparisonId(s)!==(saved&&Object.hasOwn(comparisonViews,saved)?saved:undefined))saveView(s);
    }else if(centralViewId(s)!==(saved&&Object.hasOwn(centralViews,saved)?saved:undefined))saveView(s);
  },[ready,s.spot,s.mode]);
  useEffect(()=>{tour.current?.editTable(designOpen==='dining');},[designOpen,ready]);
  // A tree chosen on the plan of the Garden panel belongs to that panel.
  useEffect(()=>{if(designOpen!=='garden'&&tour.current?.state.tree&&!tour.current.state.tree.at)tour.current.chooseTree(null);},[designOpen]);
  // The table also moves by dragging in 3D. Save its position once the drag settles.
  useEffect(()=>{
    if(!ready||!tour.current)return;
    const params=new URLSearchParams(location.search),saved=readNorthDining(params,selectedPlan.id).northTable;
    if(saved[0]===s.northTable[0]&&saved[1]===s.northTable[1]&&
      (params.get('furniture')??'')===encodeFurniture(s.furniture,selectedPlan.id))return;
    const wait=setTimeout(()=>{if(tour.current)saveView(tour.current.state);},300);
    return ()=>clearTimeout(wait);
  },[ready,s.northTable[0],s.northTable[1],s.furniture]);
  // The V key changes the view inside the tour. Keep it in the address like the switch in Heights.
  useEffect(()=>{
    if(ready&&tour.current&&(new URLSearchParams(location.search).get('thirdPerson')==='on')!==s.thirdPerson)saveView(tour.current.state);
  },[ready,s.thirdPerson]);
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
  function chooseLight(light:Lighting,sliding=false){
    const current=tour.current;
    if(!current||light===(current.state.solar??current.state.light))return;
    if(typeof light!=='string')lastSun.current=light;
    else if(designOpen==='solar')setDesignOpen(null);
    current.light(light);
    saveView(current.state,sliding);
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
  const flushSave=useCallback(()=>{
    window.removeEventListener('beforeunload',flushSave);
    window.clearTimeout(saveTimer.current);saveTimer.current=undefined;
    const notes=pendingNotes.current;
    if(!notes.length)return;
    pendingNotes.current=[];
    const note=notes.length===1?notes[0]:`${notes[notes.length-1]} (+${notes.length-1} more)`;
    const result=plansRef.current.autoSave(note,editStart.current);
    setSaveNote(result.ok?`Saved automatically in My plans as “${result.name}”.`:`Not saved: ${result.message}`);
  },[]);
  // Every change is saved as its own plan version, a moment after the last one.
  function changedDesign(note:string){
    saveView(liveState());
    pendingNotes.current.push(note);
    // Reload captures history.state before pagehide. Save the new plan revision in time.
    window.addEventListener('beforeunload',flushSave);
    window.clearTimeout(saveTimer.current);
    saveTimer.current=window.setTimeout(flushSave,600);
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
    tour.current?.inspectCabinets(false);
    setDesignOpen(null);setPanel(null);setEditor(null);
    // The first saved version of a new plan is the design before editing.
    editStart.current=plans.editingName()?undefined:viewUrl(liveState(),true).searchParams;
    setCad(id);
  }
  function closePlanEditor(){
    flushSave();setCad(null);rebuild3D();
    canvas.current?.focus({preventScroll:true});
  }
  // The address ends with #costs while the estimate is open, so the link opens it directly.
  function showCosts(on:boolean){
    if(on){
      tour.current?.measure(false);tour.current?.inspectCabinets(false);
      setDesignOpen(null);setPanel(null);
    }
    setCosts(on);
    const url=new URL(location.href);url.hash=on?'costs':'';
    try{history.replaceState(history.state,'',url);}
    catch(e){if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;}
    if(!on)requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.costsButton')?.focus({preventScroll:true}));
  }
  async function restoreVersion(v:PlanVersion){
    const params=new URLSearchParams(v.params),current=viewUrl(liveState(),true).searchParams;
    const rest=(p:URLSearchParams)=>{const c=new URLSearchParams(p);c.delete('model');c.delete('furniture');c.sort();return c.toString();};
    const note=`Restored the version from ${new Date(v.at).toLocaleString()}`;
    if(params.get('plan')===selectedPlan.id&&rest(params)===rest(current)){
      const model=readModelEdits(params.get('model')),furniture=restoreFurniture(params.get('furniture')??'',selectedPlan.id);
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
    window.addEventListener('pagehide',flushSave);
    return ()=>{
      window.removeEventListener('pagehide',flushSave);
      window.removeEventListener('beforeunload',flushSave);
    };
  },[flushSave]);
  useEffect(()=>{if(panel==='library')flushSave();},[panel,flushSave]);
  // Ctrl/Cmd+Z and Ctrl/Cmd+Y also step through plan editor changes in the walkthrough.
  useEffect(()=>{
    function undoShortcut(e:KeyboardEvent){
      if(!(e.ctrlKey||e.metaKey)||e.altKey||cad||costs||editor||panel||preparing||!ready&&!error||e.defaultPrevented)return;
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
  const entryStyle=selected(s.styles,'entry','N');
  const entrance=entryStyle?{...s,doorStyle:entryStyle.style,doorColor:entryStyle.tone}:s;
  const modelMap=studio||sketch||mainPlan||!!here.central;
  const roofSwitch=ready&&tour.current&&<FinishSwitch<RoofFloor> label={roofFloorView.name}
    view={()=>viewWall(roofFloorView.name)} value={s.roofFloor} select={roofFloor=>chooseFinish({roofFloor})}
    options={roofFloors.map(f=>[f.id,f.label,f.short])} samples={tour.current.terrace.samples} detail={roofSize(roofStyle(s.roofFloor))}/>;
  const modeName={walk:'Walk',cutaway:'Cutaway',house:'Exterior'}[s.mode];
  const viewpoint=<Viewpoint studio={studio} here={here} levels={levels} spot={s.spot} ready={ready} visit={visit}/>;
  const seatAction=s.seated||!s.canSit?'Stand up':seatActions[s.canSit];
  const cinemaControls=ready&&byId.G.cinema&&<CinemaControls state={s} visit={()=>viewWall(cinemaView.name)} select={projection=>chooseFinish({projection})}/>;
  function tvControls(front:boolean){
    const optional=selectedPlan.id==='central'&&!front;
    const {min}=tvHeightRange,max=Math.round(byId.G.clear*100),adjustable=central&&!front&&s.centralTv;
    const cm=Math.round(tvTop(byId.G,s.tvHeight)*100);
    function chooseHeight(value:number){
      if(Number.isInteger(value)&&value>=min&&value<=max)chooseFinish({tvHeight:value===max?tvHeightRange.max:value});
      else message(`Choose a whole number from ${min} to ${max} cm.`);
    }
    const pane=adjustable?gardenFront(byId.G,s.glazing,s.worktopWindow,s).flatMap(w=>w.gaps).find(g=>g.id===tvTransom):undefined;
    const glass=Math.round((pane?.h??0)*100);
    const detail=glass?`${glass} cm glass above`:cm===max?'Full height':'No glass above';
    const height=adjustable&&<div className="tvHeight">
      <NumberField label="TV wall height" value={cm} disabled={false} update={chooseHeight}/>
      <input type="range" min={min} max={max} step={1} aria-label="TV wall height" value={cm}
        aria-valuetext={`${cm} cm, ${detail}`} onChange={e=>chooseHeight(e.currentTarget.valueAsNumber)}/>
      <small>{detail}{screenFit(centralHearth.w,cm/100).fire?'':' · TV only'}</small>
    </div>;
    return <FinishSwitch label="TV wall" view={()=>viewWall(front?'South TV & fire':'TV & fireplace')} value={s.stones[front?'S':'T']?undefined:front?s.southTv:s.tvWall}
      below={height}
      visibility={optional?{label:'TV & fireplace',on:s.centralTv,toggle:()=>chooseFinish({centralTv:!s.centralTv})}:undefined}
      select={tvWall=>chooseFinish(front?{southTv:tvWall}:optional?{tvWall,centralTv:true}:{tvWall})}
      options={[['original','Original'],['stone','Natural stone','Stone'],['concrete','Exposed concrete','Concrete']]}>
      <button aria-label="Stone catalogue" title="Choose from the stone catalogue" aria-pressed={!!s.stones[front?'S':'T']} onClick={()=>{if(designOpen!=='stone')toggleDesign('stone');}}>Catalogue</button>
    </FinishSwitch>;
  }
  const plansButton=<PlansButton library={plans} show={()=>setPanel('library')}/>;
  function joy(e:React.PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect(),rx=(e.clientX-box.left-box.width/2)/(box.width*.42),ry=-(e.clientY-box.top-box.height/2)/(box.height*.42),v=Math.max(1,Math.hypot(rx,ry));
    tour.current?.joystick(rx/v,ry/v);
  }
  const modes=([['walk',Footprints,'Walk'],['cutaway',Layers3,'Cutaway'],['house',Box,'Exterior']] as const).map(([m,I,label])=>
    <button key={m} disabled={!ready} aria-pressed={s.mode===m} onClick={()=>tour.current?.mode(m as Mode)}><I/>{label}</button>);
  const editors=<>
    <button className="furnishButton" disabled={!ready&&!error} onClick={()=>arrange(s.id)} title="Move, rotate, resize or remove objects"><Move/>Furniture</button>
    <button className="furnishButton" disabled={!ready&&!error} onClick={()=>arrange(s.id,true)} title="Edit windows, glazed doors and privacy glass"><PanelsTopLeft/>Windows</button>
    <button className="furnishButton cadButton" disabled={!ready&&!error} onClick={()=>openPlanEditor(s.id)} title="Edit walls, rooms, doors, windows, stairs, floors and furniture on the plan"><PencilRuler/>Plan editor</button>
    <button className="furnishButton costsButton" disabled={!ready&&!error} onClick={()=>showCosts(true)} title="Construction costs, bill of quantities, work plan and Gantt chart · עלויות בנייה"><Calculator/>Costs</button>
  </>;
  function room(key:RoomPanel,label:string,title:string,icon:React.ReactNode){
    return <button className="planButton kitchenButton" aria-label={label} title={title} aria-controls={key==='kitchen'?'kitchen-panel':`${key==='stairs'?'stair':key}-options`}
      aria-expanded={designOpen===key} aria-pressed={designOpen===key} onClick={()=>toggleDesign(key)}>
      {studio?<RoomIcon room={key}/>:icon}<span>{label}</span>
    </button>;
  }
  const rooms=ready&&<>
    {room('styles','Styles','Choose a designer look or change an individual finish',<SwatchBook/>)}
    {room('stone','Stone','Natural stone for the ground-floor facade and the TV walls · חיפוי אבן',<Mountain/>)}
    {room('kitchen','Kitchen',south?'South kitchen and dining':'Garden kitchen and glazing',<SlidersHorizontal/>)}
    {sideLiving(byId.G)&&room('living','Living','North sofa and armchairs',<Armchair/>)}
    {room('dining','Dining',s.northSeats===8?'North house · eight-place oak table':'North house round oak dining table',<Utensils/>)}
    {room('entry','Entry','North entry: front door, wardrobe and bench',<DoorClosed/>)}
    {room('parking','Parking',mainPlan?'South entrance and parking for both houses':'View parking on 26-20 Main',<CarFront/>)}
    {room('garden','Garden','Rear garden: pool position, trees, green walls, lawn and deck · גינה',<Trees/>)}
    {room('stairs','Stairs','Stairs, railings and bedroom bridge',
      <svg className="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M2 21h6v-5h6v-5h6V6h2M3 14 18 2M5 13v8M17 3v8"/></svg>)}
    {room('heights','Heights','Walking height and view, glazing, gypsum ceiling, LEDs and curtains',<Ruler/>)}
    {room('pergola','Pergola','North garden pergola',
      <svg className="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8h20M4 8v13M20 8v13M2 5h20M5 3v4M12 3v4M19 3v4M4 13l5-5M20 13l-5-5"/></svg>)}
  </>;
  const planButton=<button className="planButton" aria-label="Floor plan" title="Floor plan" onClick={()=>open('plan')}><MapIcon/><span>Floor plan</span></button>;
  const help=<button className="iconButton" aria-label="Walkthrough help" title="Controls and model information" onClick={()=>open('help')}><HelpCircle/></button>;
  const look=<button className="appearance" title={`Switch to the ${target} interface`} aria-label={`Switch to ${target}`} onClick={()=>{
    if(studioTool)setDesignOpen(null);
    toggle();
  }}>{target}</button>;
  const planPicker=<label className={studio?'planPicker':'sceneLabel'}>
    {studio?<><span>{selectedPlan.label}</span><ChevronDown/></>:<><span className="indicator"/>PLAN</>}
    <select aria-label="Plan option" title={`${selectedPlan.label} · ${selectedPlan.date}`} value={selectedPlan.id} onChange={e=>{if(plans.canLeave())choosePlan(e.target.value,s);}}>
      {planChoices.map(o=><option key={o.id} value={o.id}>{o.label} · {o.date}</option>)}
    </select>
  </label>;
  const photos=ready&&<>
    {tour.current&&<SaveImageButton tour={tour.current} onError={message}/>}
    {tour.current&&<CopyImageButton tour={tour.current} onError={message}/>}
    <button className="photoButton" aria-label="Take a photo" title="Open the photo studio to preview or refine lighting" onClick={()=>open('photo')}><Camera/><span>Photo</span></button>
  </>;
  const freeLook=s.mode==='walk'&&<button className="immersive" aria-label="Toggle free look" title="Free look (Esc to release)" onClick={()=>tour.current?.immerse()}><Focus/></button>;
  const reset=<button className="iconButton reset" disabled={!ready} title="Reset current level viewpoint" aria-label="Reset viewpoint" onClick={()=>{if(south)viewWall('Front living');else visit(s.id,0);tour.current?.zoom(0);}}><RotateCcw/></button>;
  const fittings=ready&&<>
    <MetalFinish design={s} select={chooseFinish}/>
    {!mainPlan&&<FinishSwitch label="Armchairs" options={[['upholstered','Upholstered'],['sling','Oak sling']]} value={selected(s.styles,'seating','G')?.chair??s.chairs} select={chairs=>chooseFinish({chairs})}/>}
  </>;
  const surroundings=<div className={studio?'siteOptions':'siteControls'}>
    <FinishSwitch label="Surroundings" options={[['real','Real site'],['study','Study']]} value={s.site} select={site=>chooseFinish({site})}/>
    <button className="siteReference" onClick={()=>open('site')} title="View the 14 original plot photographs"><Camera/>Site photos · 14</button>
    <StreetLink/>
    <span className="siteNotice">{s.site==='real'?'PHOTO + 3D · APPROXIMATE ALIGNMENT':'ILLUSTRATIVE SURROUNDINGS'}</span>
  </div>;
  const finishes=ready&&<>
    {(!designOpen||studioTool)&&(s.id==='F'||s.spot===belowOffice.name||s.spot===belowBridge.name)&&
      <OfficeSwitch design={s} select={chooseFinish} visit={viewWall}/>}
    <div className="wallChoices">
      {s.id==='A'?roofSwitch:<>
        {!south&&cinemaControls?cinemaControls:tvControls(south)}
        {south&&designOpen!=='stairs'
          ?designOpen!=='kitchen'&&<SouthDiningSwitch design={s} select={chooseFinish} visit={viewWall}/>
          :<FinishSwitch label="Stair wall" view={()=>viewWall('Oak staircase')} value={s.stairWall} select={stairWall=>chooseFinish({stairWall})}
            options={[['plaster','Plaster'],['concrete','Exposed concrete','Concrete']]}/>}
      </>}
    </div>
    {south&&(!designOpen||studioTool)&&<SouthSetback design={s} select={chooseFinish}/>}
  </>;
  return <main className="app" data-appearance={appearance} data-focus={focused?'on':undefined} data-editor={editor?(editor.three?'model':'plan'):cad?'plan':undefined} data-plan-editor={cad?'open':undefined} data-costs={costs?'open':undefined} data-ready={ready?'yes':error?'error':'loading'} data-mode={s.mode} data-quality={s.quality} data-light={s.light} data-floor={s.id} data-site={s.site} data-seated={s.seated?'yes':'no'} data-lying={s.lying?'yes':'no'} data-person={s.thirdPerson?'behind':'eyes'} data-tv={s.tv||'none'} data-measure={s.measuring?'on':'off'} data-dimensions={s.dimensions?'on':'off'} data-design={designOpen?'open':'closed'}>
    {studio?<header className="mast studioMast">
      <div className="studioProject">
        <h1><span className="studioMark" aria-hidden="true"/>Dori House</h1>
        {planPicker}{(ready||error)&&plansButton}
      </div>
      <nav className="studioModes" aria-label="3D view">{modes}{planButton}</nav>
      <div className="studioPreferences">{look}{help}</div>
      {ready&&<div className="studioCapture">{photos}</div>}
    </header>:<header className="mast">
      <div className="identity"><Mark/><div><h1>Dori House</h1><span>ARCHITECTURAL WALKTHROUGH</span></div></div>
      <div className="modes" aria-label="3D view">{modes}{editors}</div>
      <div className="topActions">{rooms}{planButton}{help}{look}</div>
    </header>}
    <section className="viewport" aria-label="Architectural viewer">
      <canvas ref={canvas} className="scene" tabIndex={0} aria-label="3D house. Use W A S D to move and arrow keys or drag to look. Scroll or pinch to zoom."/>
      <div ref={marks} className="marks" aria-hidden="true"/>
      {s.tree?.at&&<TreePicker choice={s.tree} trees={s.trees} select={trees=>chooseFinish({trees})} close={closeTree}/>}
      {(!ready&&!error)&&<div className="splash" role="status">{studio?<span className="studioMark"/>:<Mark/>}<h2>{s.quality==='insane'?'Preparing Insane Reality':'Opening the house'}</h2><p>Preparing surfaces and lighting on all four levels.</p><progress aria-label="Preparing graphics"/></div>}
      {error&&<div className="splash"><Box/><h2>3D could not start</h2><p>Open this file in a current desktop browser with WebGL 2 and graphics acceleration enabled.</p><details><summary>Technical detail</summary>{error}</details><button className="primary" onClick={()=>open('plan')}>Explore the floor plans</button></div>}
      {!studio&&<div className="sceneChoices">
        <div className="planHandles">{planPicker}{(ready||error)&&plansButton}</div>{fittings}
      </div>}
      {ready&&<>
        {studio?viewpoint:surroundings}
        <nav className={studio?'floorStack':'rail'} aria-label="Switch floor">
          {!studio&&<span>LEVEL</span>}
          {[...levels].reverse().map(l=><button key={l.id} aria-label={`Go to ${l.name}`} aria-pressed={s.id===l.id} title={`${l.name} · ${elevation(l)}`} onClick={()=>tour.current?.level(l.id)}>
            {studio&&<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 10 16 3 30 10 16 17Z"/><path d="M2 10v4l14 7 14-7v-4m-14 7v4"/>
            </svg>}
            {floorTag(l.id)}
          </button>)}
        </nav>
        <button className="mini" onClick={()=>{open('plan');setSource(!modelMap);}} title={modelMap?'View the interactive plan':'View the original drawing'} aria-label="Expand location map">
          <div className="miniHead"><span>{!modelMap&&drawing(s.id)?'PDF':'MODEL'} · {s.id}</span><ArrowUpRight/></div>
          <Here>{({x,y,yaw})=>!modelMap&&drawing(s.id)?<div className="sourceMap">
            <img src={drawing(s.id)} alt={here.name}/>
            {s.id==='G'&&s.mode==='walk'&&x>=0&&x<=12&&y>=0&&y<=16.16&&
              <i style={{left:`${100*((activePlan.id==='east'?21:14)+x*28.35)/370}%`,top:`${100*(475-y*28.35)/490}%`,transform:`translate(-50%,-50%) rotate(${-yaw}rad)`}}/>}
          </div>:<PlanView l={here} design={entrance} mini parkingView={s.spot===parkingAbove.name} position={s.mode==='walk'?[x,y]:undefined} yaw={yaw}/>}</Here>
        </button>
        <div className="viewDock">
          <div className="viewTools">
            {(s.officeOpen!==null||s.canSit||s.seated||s.tv)&&<div className="sceneTools contextTools">
              {s.officeOpen!==null&&<button aria-label={s.officeOpen?'Close office door':'Open office door'} title="Open or close the office door (E)" aria-keyshortcuts="E" onClick={()=>{tour.current?.toggleOffice();canvas.current?.focus({preventScroll:true});}}>
                {s.officeOpen?<DoorClosed/>:<DoorOpen/>}<span>{s.officeOpen?'Close office door':'Open office door'}</span>
              </button>}
              {(s.canSit||s.seated)&&<button aria-label={seatAction} title="Sit or stand (E)" aria-keyshortcuts="E" onClick={()=>{tour.current?.useBench();canvas.current?.focus({preventScroll:true});}}><Armchair/><span>{seatAction}</span></button>}
              {s.canLie&&<button aria-label={s.lying?'Sit up':'Lie down'} title="Lie down or sit up (L) · שכיבה" aria-keyshortcuts="L" onClick={()=>{tour.current?.lieDown();canvas.current?.focus({preventScroll:true});}}><BedSingle/><span>{s.lying?'Sit up':'Lie down'}</span></button>}
              {s.tv&&<button aria-label={s.tv==='on'?'Turn off TV':'Turn on TV'} aria-pressed={s.tv==='on'} title="Turn the TV on or off (T) · הדלקת הטלוויזיה" aria-keyshortcuts="T" onClick={()=>{tour.current?.switchTv();canvas.current?.focus({preventScroll:true});}}><Tv/><span>{s.tv==='on'?'Turn off TV':'Turn on TV'}</span></button>}
            </div>}
            <div className="sceneTools measureTools" role="group" aria-label="Measuring">
              <button aria-label="Dimensions" aria-pressed={s.dimensions} title="Room, ceiling and furniture dimensions" onClick={()=>{tour.current?.showDimensions(!s.dimensions);canvas.current?.focus({preventScroll:true});}}><Proportions/><span>Dimensions</span></button>
              <button aria-label="Measure" aria-pressed={s.measuring} aria-keyshortcuts="M" title="Tape measure: click two points (M)" onClick={()=>{tour.current?.measure(!s.measuring);canvas.current?.focus({preventScroll:true});}}><Ruler/><span>Measure</span></button>
              <button aria-label="Cabinets" aria-pressed={!!s.cabinet} aria-keyshortcuts="C" disabled={s.mode==='house'} title="Open drawers and wardrobe doors to check clearance (C)" onClick={()=>{
                setDesignOpen(null);tour.current?.inspectCabinets(!s.cabinet);canvas.current?.focus({preventScroll:true});
              }}><Archive/><span>Cabinets</span></button>
              <button aria-label={s.thirdPerson?'See through his eyes':'Follow from behind'} aria-keyshortcuts="V" disabled={s.mode!=='walk'} title={s.thirdPerson?'See through his eyes (V) · מבט מעיני הדמות':'Follow a person from behind (V) · מבט מאחורי הדמות'}
                onClick={()=>{chooseFinish({thirdPerson:!s.thirdPerson});canvas.current?.focus({preventScroll:true});}}>{s.thirdPerson?<Eye/>:<PersonStanding/>}<span>{s.thirdPerson?'Eyes':'Follow'}</span></button>
            </div>
            {studio&&<button className="focusMode" aria-label={focused?'Exit focus mode':'Enter focus mode'} title={focused?'Exit focus mode (Esc)':'Focus mode · hide the controls'} onClick={()=>{
              setDesignOpen(null);setFocused(!focused);
            }}>{focused?<Minimize/>:<Maximize/>}</button>}
            <div className="sceneTools zoomTools" role="group" aria-label="Zoom">
              {studio&&reset}
              <button aria-label="Zoom out" aria-keyshortcuts="-" title="Zoom out (−)" disabled={s.zoom<=s.minZoom+.001} onClick={()=>tour.current?.zoom(-1)}><Minus/></button>
              <button className="zoomValue" aria-label="Reset zoom" aria-keyshortcuts="0" title="Reset zoom to 100% (0)" onClick={()=>tour.current?.zoom(0)}>{Math.round(s.zoom)}%</button>
              <button aria-label="Zoom in" aria-keyshortcuts="+" title="Zoom in (+)" disabled={s.zoom>=s.maxZoom-.001} onClick={()=>tour.current?.zoom(1)}><Plus/></button>
              {studio&&freeLook}
            </div>
            <div className="sceneTools lightTools">
              {!studio&&photos}
              <button className="realityButton" aria-label="Insane Reality" aria-pressed={s.quality==='insane'} aria-busy={!!preparing} disabled={!!preparing} title="Insane Reality · Enhanced lighting and reflections (GPU intensive)" onClick={()=>chooseQuality(s.quality==='insane'?'standard':'insane')}><Aperture/><span>Insane Reality</span></button>
              <button className="breezeButton" aria-label="Breeze" aria-pressed={s.breeze} title={s.breeze?'Breeze is on: leaves, grass and water move. Click for still air · כיבוי הרוח':'Breeze is off, for the smoothest walk. Click to move leaves, grass and water · הפעלת הרוח'} onClick={()=>tour.current?.setBreeze(!s.breeze)}><Wind/><span>Breeze</span></button>
              <div className="lightChoices" role="group" aria-label="Lighting">
                {([['day',Sun],['late',Sunset],['night',Moon]] as const).map(([key,Icon])=>
                  <button key={key} aria-label={lightLabels[key]} title={lightLabels[key]} aria-pressed={!s.solar&&s.light===key} onClick={()=>chooseLight(key)}><Icon/><span>{lightLabels[key]}</span></button>)}
                <button className="solarButton" aria-label="Sun & shadow" aria-pressed={!!s.solar} aria-expanded={designOpen==='solar'} aria-controls="solar-options"
                  title={s.solar?`Sun & shadow · ${s.solar.date} · ${clock(s.solar.minute)} Israel time`:'Sun & shadow · choose a season and time of day'}
                  onClick={()=>{if(!s.solar)chooseLight(lastSun.current);toggleDesign('solar');}}>
                  <SunMoon/><span>{s.solar?`Sun · ${clock(s.solar.minute)}`:'Sun & shadow'}</span>
                </button>
              </div>
              {!studio&&freeLook}
            </div>
          </div>
          {(s.measuring||s.cabinet||(s.dimensions&&s.mode==='walk'))&&<div className="measureDock">
            {s.cabinet&&<div className="tapeBar cabinetBar" role="group" aria-label="Cabinet clearance">
              <output data-blocked={s.cabinet.blocked} aria-live="polite">{s.cabinet.label}</output>
              {s.id==='G'&&<button onClick={()=>{tour.current?.frameDrawers();canvas.current?.focus({preventScroll:true});}} title="Face the work side of the garden island">View drawers</button>}
              {s.cabinet.opened>0&&<button onClick={()=>{tour.current?.inspectCabinets(true);canvas.current?.focus({preventScroll:true});}}>Close all</button>}
              <button aria-label="Exit cabinets" title="Close all and exit (Esc)" onClick={()=>{tour.current?.inspectCabinets(false);canvas.current?.focus({preventScroll:true});}}><X/></button>
            </div>}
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
      {msg&&<div className="toast" role="status">{msg.text}</div>}
    </section>
    {studioTool&&<StudioPanel key={studioTool} tool={studioTool} detail={studioTool==='site'?'Ra’anana · Yaakov Dori':south?'South house':here.name} close={()=>setDesignOpen(null)}>
      {studioTool==='site'?surroundings:<>{finishes}<div className="fittingOptions">{fittings}</div></>}
    </StudioPanel>}
    {designOpen==='styles'&&<StylesPanel design={s} select={styles=>chooseFinish({styles})} visit={viewWall} exterior={()=>tour.current?.mode('house')} close={closeStyles}/>}
    {designOpen==='stone'&&<StonePanel design={s} spot={s.mode==='house'?'exterior':s.mode==='walk'?s.spot:''} select={chooseFinish} visit={viewWall} exterior={()=>tour.current?.mode('house')} close={()=>setDesignOpen(null)}/>}
    {designOpen==='kitchen'&&<KitchenPanel south={south} design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {designOpen==='heights'&&<HeightsPanel design={s} visit={viewWall} notice={message} close={()=>setDesignOpen(null)}
      select={(change,sliding)=>{const t=tour.current;if(t?.finishes(change))saveView(t.state,sliding);}}/>}
    {designOpen==='entry'&&<EntryPanel design={entrance} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)} door={s.mode==='walk'&&doorViews.includes(s.spot)}/>}
    {designOpen==='parking'&&<ParkingPanel parking={s.parking} spot={comparisonId(s)?s.spot:''} visit={viewWall} close={()=>setDesignOpen(null)}
      openMain={mainPlan?undefined:()=>{if(plans.canLeave())choosePlan('main',s,'parking');}}
      select={(parking,dragging)=>{const t=tour.current;if(t?.finishes({parking}))saveView(t.state,dragging);}}/>}
    {designOpen==='garden'&&<GardenPanel design={s} spot={s.id==='G'?s.spot:''} select={chooseFinish} visit={viewWall} cover={()=>toggleDesign('pergola')} close={()=>setDesignOpen(null)}
      tree={s.tree} chooseTree={slot=>tour.current?.chooseTree(slot)} breeze={s.breeze} air={on=>tour.current?.setBreeze(on)}/>}
    {designOpen==='living'&&<LivingPanel design={s} select={chooseFinish} visit={viewWall} arrange={()=>arrange('G')} close={()=>setDesignOpen(null)}/>}
    {designOpen==='dining'&&<DiningPanel design={{...s,...northDiningAt(s)}} select={chooseFinish} notice={message} close={()=>setDesignOpen(null)}
      place={to=>{const t=tour.current;if(t){t.placeTable(to);saveView(t.state);}}}
      nudge={(dx,dy)=>{const t=tour.current;if(t){t.nudgeTable(dx,dy);saveView(t.state);}}}
      frame={()=>{tour.current?.frameTable();canvas.current?.focus({preventScroll:true});}}
      overview={()=>tour.current?.tableFromAbove()}/>}
    {designOpen==='stairs'&&<StairPanel design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {designOpen==='pergola'&&<PergolaPanel design={s} select={chooseFinish} visit={viewWall} close={()=>setDesignOpen(null)}/>}
    {designOpen==='solar'&&s.solar&&<SolarPanel sun={s.solar} select={chooseLight} visit={viewWall} cutaway={s.mode==='cutaway'} close={()=>setDesignOpen(null)}/>}
    {cad&&<PlanEditor design={s} initialId={cad} hasTour={!!tour.current} commit={commitDesign}
      undo={()=>stepDesign(false)} redo={()=>stepDesign(true)} canUndo={modelHistory.canUndo} canRedo={modelHistory.canRedo}
      undoNote={modelHistory.undoNote} redoNote={modelHistory.redoNote} versions={plans.versions()} restore={v=>void restoreVersion(v)}
      planName={plans.editingName()} saveNote={saveNote} close={closePlanEditor} plansButton={plansButton}/>}
    {costs&&<CostsView design={s} close={()=>showCosts(false)}/>}
    {editor&&<FurnitureEditor tour={tour.current} design={s} initialId={editor.id} three={editor.three} startWindows={editor.windows} plansButton={plansButton}
      startWing={s.id==='G'?groundWing(s):'North'} history={undoStack} changeView={three=>setEditor({...editor,three})}
      commit={commitFurniture} close={()=>setEditor(null)} walk={(id,wing)=>{
        setEditor(null);
        if(id==='G'&&wing!=='North')viewWall(wing==='South'?'Front living':'Outdoor lounge');
        else visit(id,0);
      }}/>}
    {studio?<footer className="dock studioDock">
      {ready?<StudioShelf active={studioTool} toggle={toggleDesign} rooms={rooms} editors={editors}/>:error&&<div className="shelfEditors">{editors}</div>}
    </footer>:<footer className="dock">
      {viewpoint}{finishes}
      <div className="hint desktopHint">{s.mode==='walk'?<><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move</span><span>{locked?<><kbd>Esc</kbd> release mouse</>:<><MousePointer2/> drag to look</>}</span></>:<><span><MousePointer2/> drag to orbit</span><span>Scroll to zoom</span></>}</div>
      <div className="hint touchHint">{s.mode==='walk'?'Pad to walk · drag to look':'Drag to orbit · pinch to zoom'}</div>
      <div className="levelRead"><span>FLOOR DATUM</span><strong>{elevation(here)}</strong></div>
      {reset}
    </footer>}
    <dialog ref={dialog} onCancel={()=>setPanel(null)} onClose={()=>setPanel(null)} onClick={e=>{if(e.target===dialog.current)setPanel(null);}} aria-label={panel==='library'?'My plans':panel==='site'?'Real plot photographs':panel==='plan'?'Floor plan and dimensions':panel==='photo'?'Photo studio':'Walkthrough guide'}>
      <div className="dialogBody"><div className="dialogTitle"><div><span className="eyebrow">{panel==='library'?'PLAN LIBRARY':panel==='site'?'ON LOCATION':panel==='plan'?'DRAWING ROOM':panel==='photo'?(studio?'PHOTOGRAPHY':'MODERN BOHO COLLECTION'):'FIELD GUIDE'} &nbsp; / &nbsp; DORI HOUSE</span><h2>{panel==='library'?'My plans':panel==='site'?'The real plot':panel==='plan'?'Floor plan & dimensions':panel==='photo'?'Photo studio':'Inside the walkthrough'}</h2></div><button autoFocus className="iconButton" onClick={()=>setPanel(null)} aria-label="Close dialog"><X/></button></div>
      {panel==='library'?<PlanLibrary library={plans}/>:panel==='site'?<SiteGallery/>:panel==='photo'&&tour.current?<PhotoStudio tour={tour.current}/>:panel==='plan'?<>
        <FloorTabs current={sheet} select={resetSheet}/>
        <div className="seg planSwitch"><button aria-pressed={!source} onClick={()=>setSource(false)}>Interactive model</button><button aria-pressed={source} onClick={()=>setSource(true)}>{sketch?'19 Nov reference':'Original PDF'}</button></div>
        {source?(drawing(sheet)?<img className="sheetImage" src={drawing(sheet)} alt={`${referencePlan.label} · ${draw.name}`}/>:<p>The 19 November PDF has no attic plan. The interactive model {sketch?'adapts the December attic to the turned stair.':'uses the December attic.'}</p>):<>
        <div className="planGrid"><div className="mapPanel"><div className="mapHeading"><span>{draw.name}</span><span>Sheet up <ArrowUp/></span></div>
          <Here>{({x,y,yaw})=><PlanView l={draw} design={entrance} compare={compare} position={sheet===s.id&&s.mode==='walk'?[x,y]:undefined} yaw={yaw} points={pts} control={control} onPoint={tab==='drawing'?planClick:undefined}/>}</Here>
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
            {draw.main?<p>The floor plan follows the PDF tread lines and rectangular landings. The heights of individual risers are inferred from the levels, not a stair section.</p>:
              <p>{draw.sketch?'These are the study’s base openings, not the 19 Nov reference or subsequent edits.':'The register and PDF retain the original opening heights and spacing.'}</p>}
            {sheet==='G'&&<p>Floor-level glass reaches the bare 2.95 m ceiling by default. Heights adjusts the modeled glazing and gypsum ceiling without changing the drawing.</p>}
            {draw.cinema&&<p>The North cinema study joins G12 and G13 into 3.30 m of fixed east glazing behind a retractable screen. The two facing sofas are 2.64 × 0.94 m each.</p>}
            {draw.main&&draw.tvPier?<p>Two 4.00 m garden windows flank a solid 2.05 m TV wall. The garden exit is at G03. The eight-seat table stands by the east window.</p>:
              draw.tvPier?<p>The 16 December drawing places the TV on a 2.00 m north wall between two 0.50 m windows. The sofa faces north. Six chairs surround the round table by the east entrance and its 3.00 m window. The garden exit is at G03.</p>:
              draw.central&&<p>The entry dining study joins G12 and G13 into one fixed east window (3.30 m with the original door). The TV and fireplace replace the middle 1.98 m of G02 with a solid wall. The automatic slider and paved garden crossing stay at G03. The PDF shows the original openings.</p>}
            {draw.eastKitchen&&<><p>The model adds a fixed east kitchen window beside the entrance, 2.90 m wide with the original door. The cabinets and fridge move along it. The island shifts 70 cm west when they are shown.</p>
              <p>G03 above the north counter can widen from the registered 2.44 m to the full 4.98 m run. Its sill stays at 1.00 m. Panorama replaces the separate openings.</p></>}
            {sheet==='G'&&<p>{mainPlan?'The south pool is 6.50 × 2.20 m. Two pairs of 2.40 × 5.00 m parking bays flank the 1.10 m path from the street.':'The south windows are combined into wide glazed openings. The narrow pool follows the front garden sketch; its dimensions are approximate.'}</p>}
            {draw.walls.some(w=>w.gaps.some(g=>g.id))&&<details><summary>Facade opening register</summary><table><thead><tr><th>ID</th><th>W × H (m)</th><th>Sill (m)</th></tr></thead><tbody>{draw.walls.flatMap(w=>w.gaps).filter(g=>g.id).sort((a,b)=>a.id!.localeCompare(b.id!)).map(g=><tr key={g.id}><td>{g.id}</td><td>{g.w.toFixed(2)} × {g.h.toFixed(2)}</td><td>{g.sill===undefined?'Unknown':g.sill.toFixed(2)}</td></tr>)}</tbody></table></details>}
          </>}
        </div></div>
        </>}
        <div className="sourceLine"><Info/><span>{mainPlan?'26-20_Main.pdf · 18 Dec 2026. Both houses from basement to attic.':
          sketch?'Paper sketch study · East entry, 19 Nov is the reference only. The transverse stair changes the basement and both upper floors.':
          `${referencePlan.label} · ${referencePlan.date} 2026. ${activePlan.id==='placement'?'Ground-floor design study. Other levels use':'Ground-floor and basement design study with the sheet’s switchback stair through every level. The upper floors otherwise use'} the December placement model.`} Dimensions are model distances, not site measurements.</span></div>
      </>:<>
        <div className="helpGrid"><div><h3>{studio?'Design Studio':'Classic walkthrough'}</h3>
          <p>Choose <b>{target}</b> in the header to switch interfaces without moving the camera or changing the design. This browser remembers your choice separately from your plans.</p>
          {studio&&<>
            <p>Choose a plan by the house name. Click the viewpoint title to jump anywhere, or use the arrows to tour the current floor. The stack on the right changes levels.</p>
            <p>Use the shelf below the view to edit a room. <b>Finishes</b> shows materials and options for your current location. <b>Site</b> switches the surroundings and opens the photo collection. Press Esc to close a panel.</p>
            <p>Use the expanding corners for <b>Focus mode</b>. Click the corners again or press Esc to bring the controls back.</p>
          </>}
          <p>The camera opens <b>Photo studio</b> to preview or refine lighting. <b>Copy image</b> and <b>Save image</b> capture the view without controls.</p>
          <h3>Moving around</h3>
          <p>In <b>Heights</b>, set <b>Person height</b> to 100–210 cm on any floor without leaving your spot. The default 160 cm puts your eyes 1.50 m above the floor. Eye level scales with your height.</p>
          <p>Press <b>V</b> or choose <b>Follow</b> to see Noam, a person of that height, from behind. Use W A S D or the touch pad to walk, <b>Shift</b> to run and drag to look at him from any side; the zoom moves the camera closer. The view returns to his eyes while measuring, inspecting cabinets or when there is no room for the camera.</p>
          <p>Next to a sofa, chair, bar stool, garden seat or bed, press <b>E</b> to sit down and again to stand up. On a bed or sunbed, <b>L</b> lies down. Facing a television, <b>T</b> switches it on or off.</p>
          <p>Open <b>Parking</b> on <b>26-20 Main</b>. The model assumes the left pair serves the south house and the right pair the north house, looking in from the street. Choose a car and model, then drag it on the diagram or use the arrows. <b>One car per unit</b> leaves one car in each lane. The sizes exclude mirrors and open doors.</p>
          <p><b>Remove</b> frees the space for the other car in that lane. Select an empty slot to <b>Restore</b> it. <b>One car per unit</b> keeps your selected car and one for the other house. <b>Reset</b> returns all four cars to their starting positions.</p>
          <p>Scroll, pinch or use <b>− / +</b> to zoom. In Walk, zooming out shows more of the room from the same spot. Click the percentage or press <b>0</b> for the original framing.</p>
          <p>Choose <b>Daylight</b>, <b>Golden hour</b> or <b>Night</b>. Try Night from <b>Facing the garden</b> for the path lights, then <b>Real site · garden panorama</b> to look back at the lit house.</p>
          <p>Choose <b>Sun &amp; shadow</b> next to Night. Pick a season or date, then slide through the day in Israel time. Try <b>Above</b> for the north garden. The adjustable 14° bearing east of north is a map estimate. Only modeled objects cast shadows, not the boundary photographs. Close the panel to keep the sun, or choose a lighting preset to exit.</p>
          <p>Choose <b>Plan → North · TV wall · 16 Dec</b> for the north TV wall, central sofa and six-seat table by the east entrance. Choose <b>Seating from above</b> to see the whole room.</p>
          <p>In <b>North · Entry dining</b>, turn on <b>TV &amp; fireplace</b> to replace the middle of the glass with a solid wall. Choose <b>Garden glazing</b> to see the white plaster outside, or <b>TV &amp; fireplace ↗</b> to compare finishes inside. Turn it off to restore the glass. The garden exit stays beside the dining area.</p>
          <p>In either plan, use <b>TV wall height</b> in {studio?<b>Finishes</b>:'the bottom bar'}. Slide or type 100–295 cm. A window fills the gap up to the glazing top if the wall is lower. The screen resizes and the fireplace hides if it no longer fits.</p>
          <p>Choose <b>Plan → North · Glass &amp; cinema</b> for two matching three-seat sofas and a glazed east wall in place of the garden TV and fireplace. Choose <b>View from sofa</b>, then <b>Lower screen</b> and <b>Turn on projector</b>. Turning it off leaves the screen down. Raising the screen turns the projector off. Choose <b>Alternate placement</b> for the original room.</p>
          <p>Open <b>Furniture</b> and drag a piece on the plan or in <b>3D edit</b>. Arrow keys move 1 cm, Shift + arrows 10 cm, and R turns 15°. Change <b>Scale</b> to resize. Press Delete to remove; select it in the list to restore. Esc cancels a drag. Compare <b>Layout A</b> and <b>Layout B</b> with the locked <b>Original</b>.</p>
          <p>Choose <b>Heights → Garden view</b> to face the ground-floor glazing. Lower full-height glazing and worktop windows by 0–95 cm. Turn on <b>Gypsum ceiling</b> for a 15 cm drop (2.95 to 2.80 m), or set a different drop. Both drops start at 2.95 m. <b>Match glazing to ceiling</b> copies the current ceiling drop.</p>
          <p><b>Wall gap</b> sets the horizontal recess around the gypsum (0–50 cm, initially 15 cm). <b>Perimeter LEDs</b> light the edge by default from 2 cm. Allow at least 12 cm for <b>Concealed curtains</b> at floor-level glass. Reducing the gap pauses options that no longer fit. <b>Reset heights</b> also resets the walking view.</p>
          <p><b>Windows</b> lets you drag an opening along its wall and change the width, sill, height, top clearance and glass. Individual height edits override Heights. Use <b>Wall view</b> to compare clear, frosted and reeded glass. <b>My plans</b> (Ctrl/Cmd+S) saves a named design with both layouts and all presets. Export JSON for a portable backup.</p>
          <p>Walk toward a door to open it. On 01, choose <b>Primary suite doors</b> for the white country pair or <b>Office glazing</b> for the steel and glass front opposite the stairs.</p>
          <p>In the office or on its landing, use the office door button or press <b>E</b> to hold it open or closed. Step clear before closing. Leave the area or choose a viewpoint to restore automatic operation.</p>
          <p>On <b>01</b> or in <b>Stairs</b>, switch <b>Bedroom floor</b> to <b>Bridge</b> for a double-height space. Try <b>Bridge overlook</b> upstairs or <b>Double height</b> from below. Choose <b>Office</b> to restore the desks, glazing and floor.</p>
          <p>Choose <b>Front living</b> for the south house. {mainPlan?<>Choose <b>South dining</b> to see the six-seat table in the entry bay. Move it in <b>Furniture</b>.</>:<>Click <b>South dining</b> to compare <b>West window</b> and <b>By island</b>.</>} Drag <b>Living room</b> to move the seating without moving the dining table. The default and reset position is {maxSetback} cm back from the original layout.</p>
          <p>{sketch?<>Choose <b>South dining → Entry</b> to see the dining set in the enlarged bay. </>:<>Choose <b>Front entry bench</b> for the 30 cm-deep oak seat and planter. Select <b>Sit on bench</b> or press <b>E</b>. </>}Try <b>Outdoor lounge → Sit by pool</b> for the view from the garden sofa. Stand up with <b>E</b> or start walking. <b>Outdoor kitchen</b> faces the sink, preparation counter and two cooking zones.</p>
          <p>Try <b>Pool garden</b> by day and night. {mainPlan?<>From <b>Parking entrance</b>, walk up the path between the cars and turn left for the <b>South front door</b>.</>:<>From <b>South gates</b>, walk toward the oak gate to slide it open.</>} The glass guards on the first-floor balcony and all roof terraces are independent of the staircase. Choose <b>South roof terrace</b> to look over the planting.</p>
          <p>Follow <b>North approach</b> from the parking area to the north house. On <b>02</b>, choose <b>Tiled roof</b> to orbit above the terracotta tiles. Choose <b>White rafters</b> to look up at the exposed beams from inside, or <b>Cutaway</b> to lift off the roof.</p>
          <p>Choose <b>Viewpoint → Roof flooring</b> to compare large silver stone tiles, warm travertine, dark basalt, teak boards and the original pavers. The swatches on <b>02</b> change all three roof terraces without moving the camera. The arrow returns you to the comparison view.</p>
          {mainPlan||sketch?<p>{mainPlan?'The garden lounge has two sofas at right angles.':'The lounge has three chairs and a sofa by the north glass.'} Use <b>Furniture</b> to try a different arrangement.</p>:<p>Open <b>Living</b> to place the sofa along the <b>North glass</b> or turn it toward the garden. Face both chairs toward the TV, toward the sofa, or choose <b>Split</b>. Adjust the gap to the coffee table, or choose <b>Above</b> to compare the walkways. <b>Original</b> restores the drawing. The cinema study keeps its own layout.</p>}
          <p>Open <b>Dining</b> for the {s.northSeats===8?'2.06 × 0.90 m eight-seat':'1.20 m round'} oak table in the north house. Drag it on the small plan or grab it in 3D, or nudge it 1, 5 or 10 cm. The panel shows the distance from the edge of the top to the nearest wall, glass or furniture.{s.northSeats!==8&&' Choose 4 or 6 chairs, square or turned.'}</p>
          {!mainPlan&&<p>Choose <b>Living armchairs</b> to compare <b>Upholstered</b> and <b>Oak sling</b> in both living rooms. Both the armchair choice and stair finish carry over to other plans and photos. <b>Oak bar stools</b> faces the garden island.</p>}
          <p>Open <b>Kitchen</b> to change both islands and worktops. <b>Glass display</b> adds a lit cabinet under the island. In the garden kitchen, select one numbered stool or all {sketch?'three':'six'} and pull them out or tuck them in.</p>
          {byId.G.eastKitchen&&<><p>On <b>East entry</b>, choose <b>Kitchen → Worktop window ↗</b> to face the counter. Drag the width slider or choose <b>Full width</b> for 4.98 m. The reset arrow restores 2.44 m. In <b>Panorama</b>, choose <b>Use worktop window</b> to bring back the separate openings and your last width.</p>
            <p>Use <b>Kitchen → Tall cabinets &amp; fridge</b> to compare storage with clear east glass. Slide the cabinet bank towards the entry or reset it beside the counter.</p></>}
          {switchbackPlan&&<p>The U-shaped stair has railings instead of a middle wall. In <b>Stairs</b>, click <b>West stair wall</b> for the side view, then turn it off to open the ground floor to the stair.</p>}
          <p>Open <b>Entry</b> to try wardrobe depths from 30 to 60 cm at the north entrance. <b>Bench + 1</b> keeps one 60 cm wardrobe. Drag the bench in the sketch or choose <b>By door</b> or <b>60 cm in</b>. With <b>Bench only</b> the first bay stays clear when the bench moves in. <b>Oak cubbies</b> replaces the stair-side cabinet or extends a shorter run. Reset restores the original full run at 60 cm.</p>
          <p>In <b>Entry → Front door</b>, choose a <b>Paneled</b>, <b>Rustic</b> (with a window), <b>Modern</b> or <b>Glazed</b> door, a single leaf or <b>Leaf + half</b>, its width and height, and a wood, paint or custom color. <b>Outside</b> and <b>Inside</b> show both faces.</p>
          <p>Open <b>Garden</b> to choose one of six gardens for any plan of the house. Click a tree in the view, or on the small plan in the panel, to put another kind in its place or remove it. <b>Green walls</b> grows ivy over the garden walls and inside the English courtyards.</p>
          <p>The north terrace has a pergola. Choose <b>Pergola</b> to adjust the roof, materials, colors and dimensions. Use <b>Above</b> to see the roof, <b>Inside</b> to check the view through the glass, and <b>Hide</b> to compare without losing your settings.</p>
          <p>Click <b>Garden facade</b> in Kitchen to face the glazing. {mainPlan?<>Choose <b>Plan openings</b> for the two 4 m windows or <b>Panorama</b> to widen the glazing on both sides of the fixed 2.05 m TV wall.</>:<>Keep the plan spacing, narrow the wall between adjacent windows to <b>30 cm</b> or <b>10 cm</b>, or choose <b>Panorama</b> to remove those dividers. The TV wall keeps its chosen height.</>}</p>
          <p>In <b>Styles</b>, start with <b>By designer</b> for a coordinated interpretation, or <b>By element</b> to change just one surface, level, flight or kitchen. Search in English or Hebrew, for example <bdi>שעם</bdi> for cork. Use View or Exterior to inspect the result. The curved arrows compare the previous choice and restore plan finishes. Use My plans to save variations. Reference links need the internet; designs work offline.</p>
          <p>Click <b>TV wall</b> or <b>Stair wall</b> in {studio?<b>Finishes</b>:'the bottom bar'} to face that wall. The finish buttons keep your camera still. Compare the original oak and stone, natural stone or exposed concrete around the same fireplace. The main stair wall switches independently between the wall finish and exposed concrete.</p>
          <p>Open <b>Stairs</b> to compare the original staircase with open black steel and solid oak treads. Choose <b>Glass</b>, looped <b>Iron</b>, <b>Mesh</b>, vertical <b>Bars</b> or oak <b>Slats</b> with either stair type. Pick black (default), white or a custom color for the metalwork. {mainPlan?<>Use the <b>Garden</b> or <b>South</b> row to visit the stairs on each level from B1 to 02.</>:<>Use <b>Front</b>, <b>Side</b> or <b>Landing</b> for another angle.</>}</p>
          <dl><dt>Walk</dt><dd>W / A / S / D. Hold Shift to move faster. Up and Down also walk.</dd><dt>Measure</dt><dd>Choose <b>Measure</b> or press <b>M</b>, then click two surfaces. The live tape follows the cursor and snaps to corners and square runs. Esc clears; Backspace removes the last tape. <b>Dimensions</b> shows the room, ceiling and furniture sizes around you.</dd><dt>Look</dt><dd>Drag the scene, or turn with Left and Right. Free look follows your mouse until Esc.</dd><dt>Touch</dt><dd>Hold the movement pad and drag the scene with your other thumb.</dd>
          <dt>Basement stair</dt><dd>{mainPlan?'Choose Basement stair landing in the garden house or South basement landing in the front house. Descend three or four treads respectively, then turn west on the square landing.':
            sketch?'Face west from the east landing. The right (north) flight descends to B1. The left (south) flight climbs to 01.':
            activePlan.id==='placement'?'Compare Front door view with Basement stair landing. From the landing, walk straight down and turn along the divider. The welcome closet is beside the stair, not across it.':'From Basement stair, walk down the west flight, turn on the landing and continue down to the lounge. The east flight beside it climbs to 01.'}</dd>
          <dt>Change level</dt><dd>Take the stairs or choose B1, G, 01 or 02. Use Viewpoint to enter either living wing.</dd><dt>Inspect</dt><dd>Cutaway opens the selected floor. Exterior shows the stacked house. Drag to orbit; scroll or pinch to zoom.</dd></dl></div>
          <div><h3>Construction costs</h3>
          <p>Choose <b>Costs</b> beside <b>Plan editor</b> for the Hebrew estimate: the shell, finishes and yard, design and fees, the monthly work plan and a Gantt chart up to moving in. Quantities are measured from this model, so moving a wall or window updates them.</p>
          <p>Click a row to see its materials, transport, equipment and labor. Every price, quantity, crew and duration can be edited. Compare low, regular and high specifications, or mix them by subject. Changes stay in this browser; use the file button to export a backup or an Excel bill.</p>
          <p>These are December 2026 market prices, not quotes. Structural sizes and steel are assumptions until the engineer’s drawings arrive.</p>
          <h3>Ceilings, fittings and furniture</h3>
          <p>Open <b>Plan editor → Catalog</b>. Choose a light, ceiling speaker, plant or piece of furniture, then tap the plan. Set dimensions in <b>Properties</b>. Changes save automatically. Use <b>Back to 3D</b> to inspect them.</p>
          <p>For a local drop, drag a <b>Gypsum ceiling</b> rectangle or choose <b>Cover entire floor</b> after placing one. Set the drop to 5–50 cm. The deepest drop wins, including any ground-floor drop in Heights. Voids stay open and the vaulted attic has no flat panels.</p>
          <p>Lights and speakers can sit above furniture and follow the ceiling. Adjust <b>Pendant drop</b> below it. For a <b>Wall outlet</b>, tap beside a solid wall and set <b>Height above floor</b> to the centre of the plate.</p>
          <h3>Smooth movement</h3>
          <p>While you move, the picture adapts to your graphics card. Stand still for a moment and it sharpens to full detail, then the card rests. <b>Breeze</b> beside <b>Insane Reality</b> moves the leaves, grass and water. It is off until you turn it on, and this browser remembers your choice.</p>
          <p>If walking is still not smooth, turn on <b>Fast rendering</b> below. In the graphics settings of Windows, set your browser to <b>High performance</b> to use a separate graphics card.</p>
          <h3>Cabinet clearance</h3>
          <p>Choose <b>Cabinets</b> (C), then <b>View drawers</b> on G, or walk to a wardrobe. Tap a front to open or close it. <b>Full</b> shows the travel; <b>Blocked</b> shows how far it opens out of the total, in cm or degrees. Open fronts can block each other.</p>
          <p><b>Close all</b> resets the preview. Esc exits. This checks the model, not construction tolerances, and does not save open positions.</p>
          <h3>What is to scale?</h3>{mainPlan?<><p>One model unit equals one metre. The 18 December Main drawing sets the wall layout, stair widths, tread spacing and landings for both homes. The model uses −2.95 m, ±0.00 m, +3.40 m and +6.60 m for the four levels.</p>
          <p>The sheet has no full stair section. Riser heights, supports, guard details, opening heights, furniture and finishes are interpretations. Attic terrace glazing is modeled at 2.10 m under the sloping roof.</p></>:<>
          <p>One model unit equals one metre. The supplied 1:100 placement sheet and measurement extraction set the dimensioned runs, room cuts and 35 paired facade openings.</p>
          <p>Basement −2.95 m, ground +0.01 m and first +3.41 m use the printed spot levels. The attic’s +0.00 tags have an unresolved datum: <b>+6.61 m is assumed</b>.</p><p>Stacking follows the depicted stairs provisionally. Unscheduled partitions and doors, sill defaults, ceiling and roof heights, flights, joinery, furnishings, glazing and landscaping are interpretations. The open panels are for touring, not a door schedule.</p>
          </>}
          <p className="note">A design visualization, not an as-built survey or construction drawing. See Plan evidence on each floor.</p></div></div>
        <div className="settings">
          <label><input type="checkbox" checked={(preparing??s.quality)==='insane'} disabled={!ready||!!preparing} onChange={e=>chooseQuality(e.target.checked?'insane':'standard')}/> Insane Reality</label><span>More realistic daylight, soft shadows and reflections. Uses more GPU power and sharpens when you stop moving.</span>
          <label><input type="checkbox" checked={(preparing??s.quality)==='fast'} disabled={!ready||!!preparing} onChange={e=>chooseQuality(e.target.checked?'fast':'standard')}/> Fast rendering</label><span>Lower resolution, fewer leaves, and simpler light and reflections for slower graphics hardware.</span>
          <label><input type="checkbox" checked={s.breeze} disabled={!ready} onChange={e=>tour.current?.setBreeze(e.target.checked)}/> Breeze</label><span>Moving leaves, grass and water. Keeps the graphics card busy while the garden is in view.</span>
        </div>
        {sheetMsg&&<p className="toolHint" role="alert">{sheetMsg}</p>}
        <div className="sourceLine"><Info/><span>Furniture is designed for this model. Surface photography and the lighting panorama are public-domain assets from Poly Haven. All assets are included locally.</span></div>
      </>}</div>
    </dialog>
    {preparing&&<PreparingGraphics quality={preparing}/>}
    <output className="sr" data-testid="pose" aria-live="off"><Here>{({x,y,yaw})=><>{modeName} · {s.id} · {x.toFixed(3)}, {y.toFixed(3)} · {yaw.toFixed(3)}</>}</Here></output>
  </main>;
}
if(!answerLayoutCheck())createRoot(document.getElementById('root')!).render(<App/>);
