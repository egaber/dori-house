import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { separateGlass } from './glassLayer';
import { byShader,compiling,depthLayer,Stage } from './stage';
import { enough,Viewfinder } from './viewfinder';
import { Pace,Stopwatch } from './pace';
import { Reality } from './reality';
import { RoomLight } from './roomLight';
import { gardenLights,nightLighting } from './night';
import { fixtures } from './fixtures';
import { positionDoors } from './doors';
import { dimensions,png } from './photograph';
import type { PhotoSet } from './photograph';
import type { Assets } from './assets';
import { palette,railColor } from './materials';
import type { Palette,RailFinish } from './materials';
import type { ArmchairStyle } from './seating';
import { initialRail,initialStairs,initialRailing,initialOffice,initialChairs,initialTvWall,initialSouthTv,initialStairWall,initialDesign,initialLight,startSouth } from './options';
import { initialProjection,initialRoofFloor,startCinemaSeat,startCentralView,startComparison,startTerrace } from './options';
import type { CentralDesign } from './centralDesign';
import { eastTravel,worktopWidth,type EastKitchenDesign } from './eastKitchen';
import type { SwitchbackDesign } from './switchback';
import { buildCinema,sunsetFrame } from './cinema';
import { cinemaSeat,cinemaView,type Projection } from './cinemaDesign';
import { roofFlooring,type RoofFloor } from './roofFloor';
import { outdoorKitchen,parkingAbove,patioTable,poolLounge,southEntry,southLiving } from './south';
import type { Parking } from './parking';
import type { GardenDesign } from './gardenDesign';
import { defaultHeights,entryKeys,eyeHeight,groundDrop,perimeterOptions,type EntryDesign,type HeightDesign } from './homeDesign';
import { doorOpeningKeys,frontDoorKeys,type FrontDoorDesign } from './frontDoor';
import { livingAbove,livingChairs,livingKeys,livingStop,type LivingDesign } from './living';
import { changePose,emptyVariations,groundWing,moves,northDiningAt,northSet,partsOf,pieceKey,piecesFor,replaceMoves,shifted,southSet,withFurniture,type Piece,type Variations } from './furniture';
import { readFurniture,variationProblem } from './furnitureSpace';
import { bindFurniture,type FurnitureDrag,type OpeningTarget } from './furnitureDrag';
import { isDeleted,openingEdits,scaleOf } from './edits';
import { selectedPlan } from './options';
import { defaultPergola,pergolaKeys,pergolaLayout,pergolaPositionKeys,type PergolaDesign } from './pergolaDesign';
import { withEntry } from './entry';
import type { TvWall,StairWall,StairStyle,Railing,Light,OfficeLayout } from './options';
import type { Lighting,SunPosition } from './solar';
import { buildLevel,buildStairs } from './architecture';
import { Annotator,Picker,align,furnitureTags,metres,reading,roomSpan } from './measure';
import type { Reading } from './measure';
import { cabinetAt,type CabinetPart } from './cabinets';
import { isGardenIsland,islandLayout,openingsFor,visibleWalls,withFitOut } from './gardenDesign';
import { garden } from './garden';
import { buildYard,yardMaterials,type Yard,type YardMaterials } from './yard';
import { isYardView,yardPlan } from './yardPlans';
import { gardenTrees,greenOn,picksHere,treeAt,type GardenChoice } from './gardenChoices';
import { gardenFaces,wellFaces } from './gardenWalls';
import { greenWall,ivyMaterial,type GreenWall } from './greenWalls';
import { strike } from './treePicking';
import { treeKind,type YardTree } from './trees';
import { breeze,Glimpse,initialBreeze,rememberBreeze } from './breeze';
import { Nursery } from './foliage';
import { frontGarden,type FrontGarden } from './frontGarden';
import { Ripples } from './ripples';
import { clearWater,poolUniforms,setBasins,setPoolLamps } from './poolWater';
import { PoolMirror } from './reflections';
import { photographedSite,initialSite,setSiteNight } from './site';
import { southStreet } from './street';
import type { SiteMode } from './site';
import { levels,byId,layouts,bridgeView,officeView,bridgeDeck,roofView,roofFloorView,pergolaAbove,gardenAbove } from './levels';
import { stairs,footing,move,standing,tryStep,reachableBench,atOffice,closedOffice,onOfficeThreshold,walkLimits,clearAt,ensureNavigation } from './navigation';
import type { Pose } from './navigation';
import { Person } from './person';
import { Follow } from './follow';
import { perchFor,seatNear,seatsIn,sittingEye,type Offer,type Seat,type SeatKind } from './seats';
import { screensIn,Televisions } from './television';
import { inside,placedPoint,pools,sillOf } from './plan';
import { defaultNorthDining,northDiningKeys,northTableDiameter,northTableHeight } from './northDining';
import type { NorthDiningDesign } from './northDining';
import { clearances,diningObstacles,fits,slide,stepAside,tableView,underTable } from './diningSpace';
import type { Obstacle } from './diningSpace';
import type { Id, Pt, Level, Stop } from './plan';
import { currentEdits,isEmpty } from './structure';
import { modelUnreadable,parkingUnreadable,stonesUnreadable,stylesUnreadable,gardenUnreadable } from './options';
import { choose,selected,type Styles } from './designLibrary';
import { StylePaints } from './styleMaps';
import { setStone,type StonePicks } from './stones';

export type Mode='walk'|'cutaway'|'house';
export type Quality='standard'|'fast'|'insane';
export interface Finishes extends GardenDesign,EntryDesign,HeightDesign,PergolaDesign,LivingDesign,NorthDiningDesign,FrontDoorDesign,CentralDesign,EastKitchenDesign,SwitchbackDesign,GardenChoice {
  furniture:Variations;
  styles:Styles;
  stones:StonePicks;
  parking:Parking;
  office:OfficeLayout;
  projection:Projection;
  roofFloor:RoofFloor;
  rail:RailFinish; stairs:StairStyle; railing:Railing; chairs:ArmchairStyle; site:SiteMode; tvWall:TvWall; southTv:TvWall; stairWall:StairWall;
}
export interface Room { w:number; d:number; h:number|null }
interface CabinetPreview { level:Id; label:string; blocked:boolean; opened:number }
export interface Measuring { measuring:boolean; dimensions:boolean; tape:Reading|null; anchored:boolean; aligned:boolean; tapes:number; room:Room|null; cabinet:CabinetPreview|null }
/** A place for a tree that the visitor has chosen, and where they clicked on it. */
export interface TreeChoice {slot:string;at?:Pt}
export interface State extends Finishes, Measuring { tree:TreeChoice|null; id:Id; mode:Mode; quality:Quality; light:Light; solar:SunPosition|null; zoom:number; minZoom:number; maxZoom:number; x:number; y:number; yaw:number; spot:string; locked:boolean; seated:boolean; canSit:false|SeatKind; lying:boolean; canLie:boolean; tv:false|'on'|'off'; officeOpen:boolean|null; cinemaBusy:boolean; breeze:boolean }
function lightingState(choice:Lighting){
  return typeof choice==='string'?{light:choice,solar:null}:{light:choice.sky,solar:choice};
}
const noMeasure:Measuring={measuring:false,dimensions:false,tape:null,anchored:false,aligned:false,tapes:0,room:null,cabinet:null};
export const initial:State={...initialDesign,...noMeasure,tree:null,...lightingState(initialLight??'day'),id:'G',mode:'walk',quality:'standard',rail:initialRail,chairs:initialChairs,site:initialSite,
  stairs:initialStairs,railing:initialRailing,office:initialOffice,roofFloor:initialRoofFloor,
  projection:initialProjection,cinemaBusy:false,furniture:emptyVariations(),
  tvWall:initialTvWall,southTv:initialSouthTv,stairWall:initialStairWall,zoom:100,minZoom:50,maxZoom:200,x:11.19,y:11.75,yaw:0,spot:'Garden living',locked:false,seated:false,canSit:false,lying:false,canLie:false,tv:false,officeOpen:null,breeze:initialBreeze()};
const params=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
const furnitureParam=params.get('furniture');
const loaded=furnitureParam?readFurniture(furnitureParam,selectedPlan.id,initial):initial.furniture;
if(loaded)initial.furniture=loaded;
// A shared link can carry a table from a different lounge. Check the actual
// arrangement, not a default table overlaid on the unedited furniture.
const tableConflict=isEmpty(currentEdits())&&(initial.northSofa!=='plan'||initial.eastCabinets||byId.G.sketch)&&!byId.G.cinema&&!byId.G.central&&
  !moves(initial)[northSet]&&!fits(byId.G,initial,diningObstacles(byId.G,initial));
if(tableConflict)initial.northTable=defaultNorthDining(selectedPlan.id,initial.northSofa).northTable;
const keys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
const up=new T.Vector3(0,1,0);

export class Tour {
  private scene=new T.Scene();
  private renderer:T.WebGLRenderer;
  private camera=new T.PerspectiveCamera(65,1,.038,176);
  private minHorizontalFov=0;
  private minVerticalFov=57;
  private walkZoom=100;
  private orbitDistance=1;
  private officeHeld?:boolean;
  private limits=walkLimits(initial);
  private lighting=new Map([...levels,layouts.bridge.G,layouts.bridge.F].map(l=>[l,fixtures(l,false,initial)]));
  private get rooms(){return layouts[this.state.office];}
  private finishRefresh?:number;
  private orbit:OrbitControls;
  private models=new Map<Id,ReturnType<typeof buildLevel>>();
  private cinema?:ReturnType<typeof buildCinema>;
  private cinemaTime=0;
  private steps:ReturnType<typeof buildStairs>;
  private stairRail:T.MeshStandardMaterial;
  readonly terrace:ReturnType<typeof roofFlooring>;
  private landscape:ReturnType<typeof garden>;
  private night:ReturnType<typeof nightLighting>;
  private ripples?:Ripples;
  private pool=poolUniforms();
  private poolMirror=new PoolMirror();
  private mirrorAge=0;
  private airs=0;
  private glimpse=new Glimpse();
  private engaged=false;
  private yardPaint:YardMaterials;
  private nursery:Nursery;
  private yard?:Yard;
  private front?:FrontGarden;
  private ivy:T.Material;
  private green:Partial<Record<'garden'|'wells',GreenWall>>={};
  /** The place for a tree under the pointer. */
  private pointed?:string;
  private pointing=0;
  private realSite:T.Group;
  private street:ReturnType<typeof southStreet>;
  private sky:T.Texture;
  private siteSky:T.Texture;
  /** What is drawn, and how: the parts in view by finish, the samples of the picture, and its size on the move. */
  private stage:Stage;
  private finder:Viewfinder;
  private pace=new Pace();
  private watch:Stopwatch;
  private roomLight:RoomLight;
  private lastLightAt:Pt=[Infinity,Infinity];
  private sun=new T.DirectionalLight();
  private hemi=new T.HemisphereLight();
  private lamps:T.SpotLight[]=[];
  private washes:T.RectAreaLight[]=[];
  private environment:T.WebGLRenderTarget;
  private nightEnvironment:T.WebGLRenderTarget;
  private ro:ResizeObserver;
  private events=new AbortController();
  private pressed=new Set<string>();
  private joy:Pt=[0,0];
  private pointers=new Map<number,Pt>();
  private disabled=true;
  private get fast(){return this.state.quality==='fast';}
  private reality?:Reality;
  private preparing=true;
  ready:Promise<void>;
  private looking=false;
  /** Time of the last movement. A pause between two drags is not yet the end of it. */
  private lastMove=0;
  private lastChange=0;
  /** Milliseconds this page itself spent on the last frame. */
  private worked=0;
  /** Speeds of the walk, eased: sideways, forward and turning. */
  private pulse:[number,number,number]=[0,0,0];
  private shadowsDue=false;
  private shadowAge=0;
  /** The view that the mirrors were last drawn for, and how finely. */
  private mirrored=new T.Matrix4();
  private sight=new T.Matrix4();
  private mirrorEdge=0;
  private mirrorDue=true;
  private chore=0;
  /** Done when no shader is being compiled ahead of time. */
  private underway:Promise<unknown>=Promise.resolve();
  private told?:State;
  private raf=0;
  private time=0;
  private announceTime=0;
  private dirty=true;
  private alive=true;
  private pitch=0;
  private eye=0;
  /** The person who is seen from behind, and whether he already stands where the visitor is. */
  private person:Person;
  private embodied=false;
  private chase=new Follow();
  private chasing=false;
  /** Where the camera swings to when he sits down with his back to a wall. */
  private swing?:number;
  private stirs=false;
  private shade={at:0,here:false,lit:false};
  private tvs=new Televisions();
  private watched=new Glimpse();
  private aimed?:string;
  private seats:Seat[]=[];
  private seatsFor:unknown[]=[];
  private offer?:Offer;
  private get seatHeight(){
    const cm=this.state.personHeight,perch=this.seatedAt?.perch;
    if(!perch)return eyeHeight(cm);
    return (this.state.lying?perch.bunk!.top+.24:sittingEye(perch.top,cm))-perch.floor;
  }
  private seatedAt:Offer|null=null;
  private pose:Pose={x:11.08,y:11.56,h:.01,id:'G'};
  private marks:Annotator|null;
  private picker:Picker;
  private opened=new Set<CabinetPart>();
  private movingCabinet?:{part:CabinetPart;from:number;to:number;time:number};
  private privacyMaterials:T.Material[];
  private tapes:{a:T.Vector3;b:T.Vector3}[]=[];
  private anchor:T.Vector3|null=null;
  private aim:{point:T.Vector3;corner:boolean;aligned:boolean}|null=null;
  private cursor:Pt|null=null;
  private presses=new Map<number,{x:number;y:number;moved:boolean}>();
  private overlayDirty=false;
  private readout='';
  private publishedAt=0;
  private publishTimer=0;
  private wallCache={key:'',walls:[] as ReturnType<typeof visibleWalls>};
  private paints:ReturnType<typeof palette>;
  state:State={...initial};
  private stylePaints=new StylePaints(this.state.styles,this.state.stones);

  constructor(private canvas:HTMLCanvasElement,assets:Assets,private notify:(s:State)=>void,private message:(s:string)=>void,overlay?:HTMLElement,private follow?:(s:State)=>void){
    this.marks=overlay?new Annotator(overlay):null;
    this.picker=new Picker(this.scene);
    // The house is drawn into the viewfinder's own buffers. The canvas only receives the finished picture.
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,depth:false,powerPreference:'high-performance',alpha:false});
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.renderer.setOpaqueSort(byShader(this.renderer));
    this.sky=assets.sky;
    this.siteSky=assets.siteSky;
    const p=palette(assets,this.state.rail);
    this.paints=p;
    this.person=new Person(assets.person.data,p,assets.person.maps);this.scene.add(this.person.group,this.tvs.group);
    this.privacyMaterials=[p.frosted,p.reeded];
    this.terrace=roofFlooring(assets,p);this.terrace.select(this.state.roofFloor);
    this.yardPaint=yardMaterials(p,assets.plants);
    this.nursery=new Nursery(assets.plants.library,assets.plants.leaves,assets.plants.bark);
    this.ivy=ivyMaterial(assets.plants.ivy);
    this.night=nightLighting(p,levels,this.sky.image.width,this.state,this.lanterns(),Object.values(this.yardPaint));
    const envGenerator=new T.PMREMGenerator(this.renderer);
    this.environment=envGenerator.fromEquirectangular(this.sky);
    this.nightEnvironment=envGenerator.fromEquirectangular(this.night.sky);envGenerator.dispose();
    this.stairRail=p.stairRail;
    for(const l of levels){const model=buildLevel(l,this.groundPaints(l.id),this.state.chairs,this.state,this.stylePaints);this.scene.add(model.group);this.models.set(l.id,model);}
    if(!loaded)this.message('The edits do not fit this plan. Opened the original furniture and windows.');
    else if(modelUnreadable)this.message('The plan editor changes in this address are damaged. Opened the plan without them.');
    else if(parkingUnreadable)this.message('Invalid parking layout in this address. Opened with the four default cars.');
    else if(stylesUnreadable)this.message('Unknown style selections in this address. Opened without the style overrides.');
    else if(stonesUnreadable)this.message('Unknown stone in this address. Opened with the original cladding.');
    else if(gardenUnreadable)this.message('Unknown garden or tree in this address. Opened with the landscape plan.');
    else if(!initialLight)this.message('Invalid lighting or Israeli local time in this address. Opened with Daylight.');
    this.arrangeModels();
    if(byId.G.cinema){
      this.cinema=buildCinema(byId.G.clear,p,sunsetFrame(),initialProjection);
      this.attachCinema();
    }
    this.steps=buildStairs(p,this.stylePaints);for(const q of this.steps)this.scene.add(q.full.group,q.cut.group);
    this.street=southStreet(p,assets);
    this.landscape=garden(this.groundPaints('G'),this.street.foliage);
    if(this.street.parking){
      this.street.parking.update(this.state.parking);
      this.landscape.court.group.add(this.street.parking.group);
    }
    this.scene.add(this.landscape.site,this.landscape.water,this.landscape.boundary,this.landscape.context,this.landscape.neighbours,this.landscape.studio,this.landscape.court.group);
    if(Ripples.supported(this.renderer))this.ripples=new Ripples(breeze.strength);
    clearWater(p.water,this.pool);
    this.pool.sunMatrix.value=this.sun.shadow.matrix;
    if(this.ripples){this.pool.ripples.value=this.ripples.slopes;this.pool.caustics.value=this.ripples.caustics;}
    this.fitFront();this.fitWalls();this.fitYard();
    this.ripples?.update(this.renderer,breeze.time.value);
    this.scene.add(this.night.group);
    this.realSite=photographedSite(assets.sitePhotos);this.scene.add(this.realSite);
    this.scene.add(this.street.group);
    this.sun.castShadow=true;this.sun.shadow.mapSize.setScalar(Math.min(3072,this.renderer.capabilities.maxTextureSize));
    Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:21,bottom:-19,near:.6,far:74});this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias=.010;this.sun.shadow.bias=-.00008;this.sun.target.position.set(6,1.2,-11);
    this.scene.add(this.sun,this.sun.target,this.hemi);
    for(let i=0;i<8;i++){const light=new T.SpotLight(0xffebce,0,5.7,.74,.81,2);this.lamps.push(light);this.scene.add(light,light.target);}
    for(let i=0;i<3;i++){const light=new T.RectAreaLight(0xffd9ae,0);this.washes.push(light);this.scene.add(light);}
    this.orbit=new OrbitControls(this.camera,canvas);this.orbit.enabled=false;this.orbit.enableDamping=false;
    this.orbit.minDistance=3;this.orbit.maxDistance=132;this.orbit.minPolarAngle=.055;this.orbit.maxPolarAngle=Math.PI*.482;
    this.orbit.addEventListener('change',()=>{
      if(this.state.mode!=='walk'){
        const zoom=100*this.orbitDistance/this.orbit.getDistance();
        if(Math.abs(zoom-this.state.zoom)>.001){this.state.zoom=zoom;this.emit();}
      }
      this.drawMotion();
    });
    this.roomLight=new RoomLight(this.renderer,this.scene,p);
    separateGlass(this.scene);
    this.camera.layers.enable(1);this.camera.layers.enable(depthLayer);
    this.markIndoors();
    this.stage=new Stage(this.scene);
    this.finder=new Viewfinder(this.renderer);
    this.watch=new Stopwatch(this.renderer.getContext() as WebGL2RenderingContext);
    if(params.get('quality')==='insane')this.configureQuality('insane');
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);
    this.bind();this.applyLight();
    if(startCentralView)this.visit('G',byId.G.stops.indexOf(startCentralView));
    else if(startComparison)this.visit('G',byId.G.stops.indexOf(startComparison));
    else if(startCinemaSeat)this.visit('G',byId.G.stops.indexOf(cinemaView));
    else if(startTerrace)this.visit('A',byId.A.stops.indexOf(roofFloorView));
    else this.visit('G',startSouth?byId.G.stops.indexOf(southLiving):0);
    if(tableConflict)this.message('The saved dining position conflicts with this layout. The table is back at its starting position.');
    this.ready=this.prepareGraphics();
  }
  /** The lawn and the outdoor paving around the house are the photographed ones of the rear garden. */
  private groundPaints(id:Id):Palette{
    const {yardPaint:m,paints:p}=this;
    return id==='G'?{...p,grass:m.lawn,pavers:m.tile}:p;
  }
  private lanterns(){return gardenLights(yardPlan(this.state.yard),gardenTrees(this.state));}
  private get gardens(){return [this.yard,this.front].flatMap(g=>g?[g]:[]);}
  private fitYard(){
    this.yard?.dispose();
    this.yard=buildYard(this.state,this.paints,this.yardPaint,this.nursery);
    this.scene.add(this.yard.group);this.landscape.water.add(this.yard.water);
    const [front]=pools;
    setBasins(this.pool,front,yardPlan(this.state.yard).pool);
    setPoolLamps(this.pool,this.night.lenses());
    this.glimpse.watch(this.landscape.water,m=>m.material===this.paints.water);
    this.settleLeaves();
  }
  private fitFront(){
    this.front?.dispose();
    this.front=frontGarden(this.state,this.yardPaint,this.nursery);
    this.landscape.site.add(this.front.group);
  }
  /** Climbers on the walls that are to have them. The lightwells can change with the plan. */
  private fitWalls(){
    for(const part of ['garden','wells'] as const){
      const on=greenOn(this.state,part);
      if(!on||part==='wells'){this.green[part]?.dispose();delete this.green[part];}
      if(!on||this.green[part])continue;
      const green=this.green[part]=part==='garden'?greenWall('Green garden walls',gardenFaces,this.nursery,this.ivy,95):
        greenWall('Green lightwells',wellFaces(byId.B,stairs.filter(s=>s.exterior).flatMap(s=>s.steps)),this.nursery,this.ivy,70);
      this.scene.add(green.group);
    }
  }
  /** New leaves go on the layer of cut-out pictures, and move while they are in sight. */
  private settleLeaves(){
    for(const {group,plants,lawn} of this.gardens){
      separateGlass(group);
      for(const m of [...plants.trees.map(t=>t.leaves),lawn.group,...plants.beds])this.glimpse.watch(m);
    }
    for(const green of Object.values(this.green))separateGlass(green.group);
    for(const t of this.green.garden?.trees??[])this.glimpse.watch(t.leaves);
  }
  private get pools(){
    if(!this.landscape.water.visible)return [];
    const rear=yardPlan(this.state.yard).pool;
    return rear?[...pools,rear.water]:pools;
  }
  private async prepareGraphics(){
    this.stage.invalidate();this.stage.sync();
    // Lay out the hidden rooms too. Doing it later would interrupt a walk.
    this.stage.warm(Infinity);
    // The room probe draws most of the scene. Let the driver finish compiling
    // its materials before that draw can block the UI or a refinement frame.
    try{await this.compile(this.stage.shown);}
    finally{this.preparing=false;}
    if(!this.alive)return;
    this.captureRoom();
    while(this.roomLight.pending)this.probe();
    this.resize();
    // A background editor tab may not receive its first animation frame until it is focused.
    cancelAnimationFrame(this.raf);this.tick(performance.now());
    this.readyRest();
  }
  /** Submit all these materials together, before a draw waits on any one of them. */
  private compile(objects:T.Object3D[]){
    const job=this.compiled(objects);
    // Batches overlap when the visitor stands still.
    this.underway=Promise.allSettled([this.underway,job]);
    return job;
  }
  private async compiled(objects:T.Object3D[]){
    const batch=new T.Group(),r=this.renderer,target=r.getRenderTarget();
    // Listed, not added: they keep their places in the model.
    batch.children=objects;
    // The renderer counts lamps in both the batch and the stage, but they are the same ones.
    batch.traverseVisible=()=>{};
    // The shaders depend on where they draw to. The target can go back as soon as they are submitted.
    r.setRenderTarget(this.finder.target);
    let materials:T.Material[];
    try{materials=[...r.compile(batch,this.camera,this.stage.scene)];}
    finally{r.setRenderTarget(target);}
    // Not `compileAsync`: it fails when one of these finishes is replaced before its shader is ready.
    while(this.alive&&materials.some(m=>compiling(r,m)))await new Promise(done=>window.setTimeout(done,10));
  }
  /** Get the other floors ready while the visitor stands still, or he would wait at their doors. */
  private readyRest(){
    window.clearTimeout(this.chore);
    let queue:T.Object3D[]|undefined;
    const next=()=>{
      this.chore=0;
      if(!this.alive)return;
      const busy=this.preparing||this.engaged||document.hidden;
      if(!busy&&!this.stage.warm(6)){
        queue??=this.stage.hidden;
        if(!queue.length)return;
        // A failure shows up again, with its message, when the finish is first drawn.
        void this.compile(queue.splice(0,3)).catch(()=>{});
      }
      this.chore=window.setTimeout(next,busy?600:90);
    };
    this.chore=window.setTimeout(next,1200);
  }
  private resize(){if(this.fit())this.drawMotion();}
  /** Fit the picture to its place on the page. */
  private fit(){
    if(this.preparing)return false;
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return false;
    // Every pixel of the screen, up to about three million of them.
    const most=Math.sqrt((this.fast?1.1e6:[3.1e6,1.9e6,1.2e6][this.pace.ease])/(w*h));
    this.renderer.setPixelRatio(Math.min(Math.max(1,window.devicePixelRatio||1),this.fast?1:2,most));
    this.renderer.setSize(w,h,false);
    const {x,y}=this.renderer.getDrawingBufferSize(new T.Vector2());this.finder.size(x,y);
    this.camera.aspect=w/h;this.project();
    return true;
  }
  private markIndoors(){
    for(const m of this.models.values())m.furniture.userData.indoors=true;
    for(const s of this.steps)s.full.group.userData.indoors=s.cut.group.userData.indoors=true;
  }
  private project(){
    // Frame wide furniture on portrait screens and full-height doors on a shallow landing.
    const half=T.MathUtils.degToRad(this.minHorizontalFov)/2;
    const vertical=2*T.MathUtils.radToDeg(Math.atan(Math.tan(half)/this.camera.aspect));
    const limit=this.minVerticalFov>57?112:96;
    if(this.state.mode==='walk'){
      const following=this.following;
      this.camera.fov=T.MathUtils.clamp(vertical,following?57:this.minVerticalFov,limit);
      // Limit the effective vertical angle on already-wide portrait presets.
      const min=100*Math.tan(T.MathUtils.degToRad(this.camera.fov/2))/Math.tan(T.MathUtils.degToRad(62));
      this.state.minZoom=Math.max(initial.minZoom,Math.ceil(min));this.state.maxZoom=initial.maxZoom;
      this.state.zoom=Math.max(this.state.minZoom,this.walkZoom);
      // From behind, zooming brings the camera closer instead of narrowing its view.
      this.camera.zoom=following?1:this.state.zoom/100;
    }else{
      this.camera.fov=42;
      this.camera.zoom=this.state.mode==='cutaway'&&this.state.spot===parkingAbove.name?Math.min(1,this.camera.aspect/.95):1;
    }
    this.camera.updateProjectionMatrix();
  }
  private setZoom(value:number){
    const zoom=T.MathUtils.clamp(value,this.state.minZoom,this.state.maxZoom);
    if(this.state.mode==='walk'){
      this.walkZoom=zoom;this.project();this.drawMotion();
    }else{
      const target=this.orbit.target;
      this.camera.position.sub(target).setLength(this.orbitDistance*100/zoom).add(target);
      this.orbit.update();
    }
  }
  zoom(step:-1|0|1){
    if(this.disabled)return;
    const z=this.state.zoom;
    this.setZoom(!step?100:this.state.mode==='walk'?Math.round(z)+10*step:z*1.15**step);
  }
  private bind(){
    const o={signal:this.events.signal},c=this.canvas;
    this.bindTable(o);
    this.bindMeasure(o);
    c.addEventListener('wheel',e=>{
      if(this.disabled||this.state.mode!=='walk'||e.ctrlKey||e.metaKey||e.altKey||!e.deltaY)return;
      e.preventDefault();
      const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?c.clientHeight:1);
      this.setZoom(this.state.zoom-T.MathUtils.clamp(pixels/10,-20,20));
    },{...o,passive:false});
    c.addEventListener('pointerdown',e=>{
      if(this.disabled||this.state.mode!=='walk'||document.pointerLockElement===c||e.button!==0||this.pointers.size>=2)return;
      c.focus({preventScroll:true});this.pointers.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);
    },o);
    const release=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};
    c.addEventListener('pointerup',release,o);c.addEventListener('pointercancel',release,o);c.addEventListener('lostpointercapture',release,o);
    document.addEventListener('pointermove',e=>{
      if(this.disabled||this.state.mode!=='walk')return;
      let dx=e.movementX,dy=e.movementY;
      if(document.pointerLockElement!==c){
        const prev=this.pointers.get(e.pointerId);if(!prev)return;
        this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
        for(const [id,[x,y]] of this.pointers)if(id!==e.pointerId){
          const span=Math.max(8,Math.hypot(e.clientX-x,e.clientY-y));
          this.setZoom(this.state.zoom*span/Math.max(8,Math.hypot(prev[0]-x,prev[1]-y)));
          return;
        }
        dx=e.clientX-prev[0];dy=e.clientY-prev[1];
      }
      const [low,high]=this.following?[-1.25,.62]:[-1.55,1.55];
      this.swing=undefined;
      this.state.yaw-=dx*.0034;this.pitch=T.MathUtils.clamp(this.pitch-dy*.0034,low,high);this.drawMotion();
    },o);
    document.addEventListener('pointerlockchange',()=>{this.state.locked=document.pointerLockElement===c;this.clearInput();this.emit();},o);
    document.addEventListener('pointerlockerror',()=>this.message('Free look is unavailable here. Drag the scene to look around.'),o);
    window.addEventListener('keydown',e=>{
      if(this.disabled||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[role="dialog"]'))return;
      if(e.key==='-'||e.key==='+'||e.key==='='||e.key==='0'){
        e.preventDefault();this.zoom(e.key==='0'?0:e.key==='-'?-1:1);return;
      }
      if(this.state.mode!=='walk')return;
      if(!e.repeat&&(e.code==='KeyV'||e.code==='KeyT'||e.code==='KeyL'&&this.state.canLie)){
        e.preventDefault();
        if(e.code==='KeyV')this.changeView();else if(e.code==='KeyT')this.switchTv();else this.lieDown();
        return;
      }
      if(e.code==='KeyE'&&!e.repeat){
        if(this.state.officeOpen!==null){e.preventDefault();this.toggleOffice();return;}
        if(this.state.seated||this.state.canSit){e.preventDefault();this.useBench();return;}
      }
      if(!keys.has(e.code)||e.target instanceof HTMLElement&&e.target.closest('button')&&e.code.startsWith('Arrow'))return;
      e.preventDefault();this.pressed.add(e.code);this.pointAt(undefined);this.drawMotion();
    },o);
    window.addEventListener('keyup',e=>this.pressed.delete(e.code),o);
    window.addEventListener('blur',()=>this.clearInput(),o);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clearInput();else this.drawSoon();},o);
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();this.pause(true);this.message('Graphics context lost. Reopen this file to restore 3D; the plan is still available.');},o);
  }
  private clearInput(){this.pressed.clear();this.joy=[0,0];this.pulse=[0,0,0];this.pointers.clear();}
  private editingFurniture=false;
  private wallView=false;
  private selectedOpening?:OpeningTarget;
  private selection?:{piece:Piece;blocked:boolean};
  private arrangeModels(){
    this.reality?.invalidate();
    for(const model of this.models.values()){
      model.selectOpenings(this.state);
      model.arrange(this.state);
    }
    this.wallCache.key='';
    const edits=moves(this.state);
    this.night.placeLantern(shifted(patioTable,edits[pieceKey(byId.G,patioTable)]),
      shifted(outdoorKitchen,edits[pieceKey(byId.G,outdoorKitchen)]));
    this.spaceKey='';
  }
  previewFurniture(furniture:Variations){
    if(!this.editingFurniture)return;
    this.models.get(this.state.id)!.arrange({...this.state,furniture});
    this.renderer.shadowMap.needsUpdate=true;
    this.drawSoon();
  }
  private attachCinema(){
    if(!this.cinema)return;
    this.cinema.fitCeiling(byId.G,this.state);
    this.models.get('G')!.ceiling.add(this.cinema.group);
  }
  // Rebuild the house after plan editor changes, keeping the view, finishes and lighting.
  rebuildModel(){
    ensureNavigation();
    this.resetCabinets();
    if(this.seatedAt)this.stand();
    const p=this.paints,old:T.Object3D[]=[];
    if(this.cinema)this.cinema.group.parent?.remove(this.cinema.group);
    for(const model of this.models.values()){this.scene.remove(model.group);old.push(model.group);}
    for(const q of this.steps){this.scene.remove(q.full.group,q.cut.group);old.push(q.full.group,q.cut.group);}
    this.models.clear();
    for(const l of levels){const model=buildLevel(l,this.groundPaints(l.id),this.state.chairs,this.state,this.stylePaints);this.scene.add(model.group);this.models.set(l.id,model);}
    this.attachCinema();
    this.steps=buildStairs(p,this.stylePaints);for(const q of this.steps)this.scene.add(q.full.group,q.cut.group);
    this.fitWalls();
    separateGlass(this.scene);this.markIndoors();
    for(const l of this.lighting.keys())this.lighting.set(l,fixtures(l,false,this.state));
    this.arrangeModels();
    // Free GPU buffers that only the previous model used.
    const live=new Set<T.BufferGeometry>();
    this.scene.traverse(o=>{if(o instanceof T.Mesh)live.add(o.geometry);});
    for(const group of old)group.traverse(o=>{if(o instanceof T.Mesh&&!live.has(o.geometry))o.geometry.dispose();});
    this.limits=walkLimits(this.state);
    const {x,y,h}=this.pose;
    if(!clearAt(x,y,h,this.limits)){
      // Step out of a wall or fitting that now occupies the viewpoint.
      const l=this.rooms[this.pose.id],pos:Pt=[x-l.offset[0],y-l.offset[1]];
      const clear=this.clearStop(l,{name:'Free walk',pos,look:[pos[0]-Math.sin(this.state.yaw),pos[1]+Math.cos(this.state.yaw)],pitch:this.pitch});
      this.pose={x:clear.pos[0]+l.offset[0],y:clear.pos[1]+l.offset[1],id:l.id,h:l.ffl};
      this.eye=l.ffl+this.seatHeight;this.state.spot='Free walk';
      if(this.state.mode==='walk')this.walkCamera();
    }
    this.roomLight.invalidate();
    this.reality?.invalidate();
    this.visibility();this.emit();this.drawSoon();this.readyRest();
  }
  highlightPiece(piece:Piece|undefined,blocked:boolean,opening?:OpeningTarget){
    this.selection=piece?{piece,blocked}:undefined;
    this.selectedOpening=opening;
    this.markSoon();
  }
  editFurniture(id:Id,drag:FurnitureDrag){
    this.editingFurniture=true;this.state.tree=null;
    this.pause(false);
    const detach=bindFurniture(this.canvas,this.camera,this.orbit,this.picker,this.rooms[id],drag,
      ()=>({targets:openingsFor(this.rooms[id],this.state),cut:!this.wallView}));
    return ()=>{
      detach();this.editingFurniture=false;this.selection=undefined;this.selectedOpening=undefined;
      if(this.wallView){this.wallView=false;this.visibility();}
      this.models.get(this.state.id)!.arrange(this.state);
      this.renderer.shadowMap.needsUpdate=true;this.drawSoon();
    };
  }
  frameFurniture(id:Id,[x,y]:Pt,[w,d]:Pt,opening?:OpeningTarget){
    const l=this.rooms[id];
    if(this.state.id!==id||this.state.mode!=='cutaway'){
      if(this.state.id!==id)this.setStop(l,l.stops[0]);
      this.mode('cutaway');
    }
    if(this.wallView!==!!opening){this.wallView=!!opening;this.visibility();}
    this.resize();
    const target=new T.Vector3(x+l.offset[0],l.ffl+.35,-y-l.offset[1]);
    const distance=Math.max(d,w/this.camera.aspect)*.78/Math.tan(T.MathUtils.degToRad(this.camera.fov/2));
    const offset=new T.Vector3(.07,1,.55).setLength(Math.max(3.6,distance));
    if(opening){
      const {wall,gap}=opening,across=wall.axis==='x',center=gap.at+gap.w/2;
      const cx=across?center:wall.line,cy=across?wall.line:center;
      const insidePlus=l.floor.some(r=>inside(r,cx+(across?0:.32),cy+(across?.32:0)));
      const outward=insidePlus?-1:1;
      target.set(cx+l.offset[0],l.ffl+l.clear/2,-cy-l.offset[1]);
      const span=Math.max(l.clear+1.2,(gap.w+1.35)/this.camera.aspect);
      offset.set(across?0:outward,.09,across?-outward:0).setLength(span*.5/Math.tan(T.MathUtils.degToRad(this.camera.fov/2)));
    }
    this.orbit.target.copy(target);this.camera.position.copy(target).add(offset);
    this.orbitDistance=offset.length();this.state.zoom=100;
    this.state.minZoom=100*this.orbitDistance/this.orbit.maxDistance;
    this.state.maxZoom=100*this.orbitDistance/this.orbit.minDistance;
    this.camera.lookAt(target);this.orbit.update();this.emit();this.drawSoon();
  }
  private furnitureMarks(m:Annotator){
    if(this.selectedOpening){
      const {wall:w,gap:g,deleted}=this.selectedOpening,l=this.rooms[this.state.id];
      const at=(a:number,b:number)=>{
        const line=this.wallView?w.line:w.line+b;
        return new T.Vector3(l.offset[0]+(w.axis==='x'?a:line),l.ffl+(this.wallView?b:1),-l.offset[1]-(w.axis==='y'?a:line));
      };
      const lo=g.at,hi=lo+g.w,b=this.wallView?sillOf(g):-.16,t=this.wallView?b+g.h:.16;
      const points=[at(lo,b),at(hi,b),at(hi,t),at(lo,t)];
      points.forEach((v,j)=>m.line(v,points[(j+1)%4],deleted?'pieceEdge blocked':'pieceEdge',''));
      return;
    }
    if(!this.selection)return;
    const l=this.rooms[this.state.id],{piece,blocked}=this.selection;
    for(const part of partsOf(piece.item,piece.key,this.state)){
      const at=(u:number,v:number)=>{
        const [x,y]=placedPoint(part,u,v);
        return new T.Vector3(x+l.offset[0],l.ffl+.045,-y-l.offset[1]);
      };
      const w=part.w/2+.045,d=part.d/2+.045;
      const points=[at(-w,-d),at(w,-d),at(w,d),at(-w,d)];
      points.forEach((v,j)=>m.line(v,points[(j+1)%4],blocked?'pieceEdge blocked':'pieceEdge',''));
    }
  }
  // Grab the round top (or a seat) and slide the whole dining set across the floor.
  private bindTable(o:AddEventListenerOptions){
    const c=this.canvas;
    c.addEventListener('pointerdown',e=>{
      if(!this.tableEdit||this.disabled||e.button!==0||this.state.measuring||this.state.cabinet||document.pointerLockElement===c)return;
      const grab=this.grabTable(e.clientX,e.clientY);if(!grab)return;
      e.stopImmediatePropagation();e.preventDefault();
      const [x,y]=northDiningAt(this.state).northTable;
      this.tableDrag={id:e.pointerId,height:grab.height,offset:[x-grab.at[0],y-grab.at[1]],obstacles:this.obstacles()};
      c.setPointerCapture(e.pointerId);this.orbit.enabled=false;c.style.cursor='grabbing';
    },{...o,capture:true});
    document.addEventListener('pointermove',e=>{
      const drag=this.tableDrag;
      if(drag&&e.pointerId===drag.id){
        const at=this.floorAt(e.clientX,e.clientY,drag.height);
        if(at)this.moveTable([at[0]+drag.offset[0],at[1]+drag.offset[1]],drag.obstacles);
        return;
      }
      if(e.target!==c||this.editingFurniture){this.pointAt(undefined);return;}
      const over=this.tableEdit&&!this.disabled&&!this.state.measuring&&!this.state.cabinet&&!!this.grabTable(e.clientX,e.clientY);
      this.pointFrom(e,!over);
      const cursor=over?'move':this.pointed?'pointer':'';if(c.style.cursor!==cursor)c.style.cursor=cursor;
    },o);
    c.addEventListener('pointerleave',()=>{window.clearTimeout(this.pointing);this.pointAt(undefined);},o);
    const drop=(e:PointerEvent)=>{
      if(!this.tableDrag||e.pointerId!==this.tableDrag.id)return;
      this.tableDrag=null;c.style.cursor='';this.orbit.enabled=!this.disabled&&this.state.mode!=='walk';
      window.clearTimeout(this.finishRefresh);this.refreshLighting();this.drawSoon();
    };
    c.addEventListener('pointerup',drop,o);c.addEventListener('pointercancel',drop,o);c.addEventListener('lostpointercapture',drop,o);
  }
  /** Places for trees in this garden: its own trees, before any choice. */
  private places():YardTree[]{return gardenTrees({yard:this.state.yard,trees:{}});}
  private get treesInReach(){
    const s=this.state;
    return !this.disabled&&s.mode!=='cutaway'&&!s.measuring&&!s.cabinet&&!this.tableEdit&&!this.editingFurniture;
  }
  /** Wait until the pointer rests. Finding what is in front of a tree takes a moment the first time. */
  private pointFrom(e:PointerEvent,free:boolean){
    window.clearTimeout(this.pointing);
    if(!free||e.pointerType!=='mouse'||e.buttons||!this.treesInReach){this.pointAt(undefined);return;}
    const r=this.canvas.getBoundingClientRect(),at:Pt=[e.clientX-r.left,e.clientY-r.top];
    this.pointing=window.setTimeout(()=>{if(this.alive&&this.treesInReach)this.pointAt(this.treeUnder(at));},70);
  }
  private pointAt(slot:string|undefined){
    if(slot===this.pointed)return;
    this.pointed=slot;
    if(!this.tableDrag)this.canvas.style.cursor=slot?'pointer':'';
    this.markSoon();
  }
  /** The place whose tree is under a point of the view. A wall in front of it hides it, a window does not. */
  private treeUnder(at:Pt):string|undefined{
    const ray=this.rayAt(at);
    if(!ray)return;
    let slot:string|undefined,far=60;
    for(const {plants} of this.gardens)for(const [key,{seed,tree}] of plants.grown){
      const t=strike(ray.origin,ray.dir,seed.id,tree,this.nursery.plants);
      if(t!==undefined&&t<far){far=t;slot=key;}
    }
    // An empty place is a patch of soil to plant in.
    for(const {slot:key,x,y} of this.places())if(this.state.trees[key]==='none'){
      const t=-(ray.origin.y+.02)/ray.dir.y;
      if(t>0&&t<far&&Math.hypot(ray.origin.x+ray.dir.x*t-x,-ray.origin.z-ray.dir.z*t-y)<.5){far=t;slot=key;}
    }
    if(!slot)return;
    const blocked=this.picker.cast(ray.origin,ray.dir,this.camera,this.camera.near,far-.2,m=>!Array.isArray(m.material)&&(m.material.transparent||!!(m.material as T.MeshPhysicalMaterial).transmission));
    return blocked?undefined:slot;
  }
  /** Choose the place of a tree, from the plan or by a click on it. */
  chooseTree(slot:string|null,at?:Pt){
    if(!slot&&!this.state.tree)return;
    this.state.tree=slot?{slot,at}:null;
    this.emit();this.markSoon();
  }
  private treeMarks(m:Annotator){
    const chosen=this.state.tree?.slot;
    for(const slot of new Set([chosen,this.pointed]))if(slot){
      const place=treeAt(slot);
      if(!place)continue;
      const now=gardenTrees(this.state).find(t=>t.slot===slot),r=now?.r??.5,n=30;
      const at=(i:number)=>new T.Vector3(place.x+r*Math.cos(i/n*2*Math.PI),.05,-place.y-r*Math.sin(i/n*2*Math.PI));
      for(let i=0;i<n;i++)m.line(at(i),at(i+1),slot===chosen?'treeRing chosen':'treeRing');
      const name=now?treeKind(now.kind).name:'Empty place';
      m.tag(new T.Vector3(place.x,now?Math.min(now.h*.55,2.1):.35,-place.y),slot===chosen?name:`${name} · click to ${now?'replace':'plant'}`,'treeTag',true);
    }
  }
  private tableEdit=false;
  private tableDrag:{id:number;height:number;offset:Pt;obstacles:Obstacle[]}|null=null;
  private spaceKey='';
  private spaceObstacles:Obstacle[]=[];
  private obstacles(){
    const s=this.state,key=JSON.stringify([s.glazing,s.centralTv,s.eastCabinets,s.eastOffset,s.worktopWindow,s.openWest,s.stools,s.southDining,s.southSetback,s.furniture,
      entryKeys.map(k=>s[k]),livingKeys.map(k=>s[k]),doorOpeningKeys.map(k=>s[k])]);
    if(key!==this.spaceKey){this.spaceKey=key;this.spaceObstacles=diningObstacles(byId.G,s);}
    return this.spaceObstacles;
  }
  // Plan point under the cursor on a horizontal plane above the ground floor.
  private floorAt(clientX:number,clientY:number,height:number):Pt|null{
    const r=this.canvas.getBoundingClientRect(),g=byId.G;
    if(!r.width||!r.height)return null;
    this.camera.updateMatrixWorld();
    const origin=new T.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const dir=new T.Vector3((clientX-r.left)/r.width*2-1,1-(clientY-r.top)/r.height*2,.5).unproject(this.camera).sub(origin).normalize();
    const level=g.ffl+height;
    if(Math.abs(dir.y)<1e-5||(level-origin.y)/dir.y<=0)return null;
    const p=origin.addScaledVector(dir,(level-origin.y)/dir.y);
    return [p.x-g.offset[0],-p.z-g.offset[1]];
  }
  private grabTable(clientX:number,clientY:number){
    if(this.state.id!=='G'||this.state.mode==='house')return null;
    const edit=moves(this.state)[northSet];
    if(isDeleted(edit))return null;
    const size=scaleOf(edit);
    const [x,y]=northDiningAt(this.state).northTable;
    for(const [height,reach] of [[northTableHeight*size,northTableDiameter/2*size],[.46*size,(northTableDiameter/2+.42)*size]] as const){
      const at=this.floorAt(clientX,clientY,height);
      if(at&&(this.state.northSeats===8?underTable(northDiningAt(this.state),at,.01):Math.hypot(at[0]-x,at[1]-y)<=reach))return {at,height};
    }
    return null;
  }
  private moveTable(target:Pt,obstacles=this.obstacles()){
    if(isDeleted(moves(this.state)[northSet]))return northDiningAt(this.state).northTable;
    const g=byId.G,s=this.state,walker=this.pose.id==='G'?[{
      x:this.pose.x-.20,y:this.pose.y-.20,X:this.pose.x+.20,Y:this.pose.y+.20}]:[];
    const actual=northDiningAt(s),to=slide(g,actual,target,obstacles,walker);
    if(to[0]!==actual.northTable[0]||to[1]!==actual.northTable[1])this.finishes({northTable:to});
    return to;
  }
  editTable(on:boolean){
    if(this.tableEdit===on)return;
    this.tableEdit=on;
    if(!on&&this.tableDrag){this.tableDrag=null;this.canvas.style.cursor='';this.orbit.enabled=!this.disabled&&this.state.mode!=='walk';}
    this.markSoon();
  }
  // Move by a plan offset in metres, sliding along anything in the way.
  nudgeTable(dx:number,dy:number){
    const [x,y]=northDiningAt(this.state).northTable;return this.moveTable([x+dx,y+dy]);
  }
  placeTable(target:Pt){return this.moveTable(target);}
  // Face the table from open floor, keeping as close as possible to the current camera.
  frameTable(keepVisible=false){
    const g=this.rooms.G,s=this.state;
    const table=northDiningAt(s),[x,y]=table.northTable;
    if(keepVisible&&s.id==='G'){
      if(s.mode==='cutaway')return;
      // A nearby visitor may be facing away from the table or looking over its top.
      if(s.mode==='walk'&&!s.seated&&Math.hypot(s.x-x,s.y-y)<4.2){
        this.camera.updateMatrixWorld();
        const p=new T.Vector3(x+g.offset[0],g.ffl+northTableHeight*scaleOf(moves(s)[northSet]),-y-g.offset[1]).project(this.camera);
        if(Math.abs(p.z)<1&&Math.abs(p.x)<.55&&Math.abs(p.y)<.60)return;
      }
    }
    const view=tableView(g,table,this.obstacles(),p=>standing(g,p[0]+g.offset[0],p[1]+g.offset[1],this.limits),
      this.pose.id==='G'?[this.pose.x-g.offset[0],this.pose.y-g.offset[1]]:undefined,eyeHeight(s.personHeight));
    if(!view){this.message('No clear viewpoint around the table. Try Cutaway for an overview.');return;}
    this.setStop(g,{name:'Dining table',pos:view.pos,look:view.look,pitch:view.pitch,minHorizontalFov:80,minVerticalFov:62});
    this.state.mode='walk';this.applyView();
  }
  // A steep cutaway orbit centred on the table, looking toward the garden glass.
  tableFromAbove(){
    if(this.disabled)return;
    if(this.state.id!=='G')this.level('G');
    this.mode('cutaway');
    const g=this.rooms.G,[x,y]=northDiningAt(this.state).northTable;
    const target=new T.Vector3(x+g.offset[0],g.ffl+.45,-(y+g.offset[1]));
    this.orbit.target.copy(target);this.camera.position.copy(target).add(new T.Vector3(2.4,6.4,4.3));
    this.camera.lookAt(target);this.orbit.update();
    this.orbitDistance=this.orbit.getDistance();this.state.zoom=100;
    this.state.minZoom=100*this.orbitDistance/this.orbit.maxDistance;
    this.state.maxZoom=100*this.orbitDistance/this.orbit.minDistance;
    this.emit();this.drawSoon();
  }
  private clearStop(l:Level,stop:Stop):Stop{
    if(stop===cinemaView)return stop;
    const open=(p:Pt)=>standing(l,p[0]+l.offset[0],p[1]+l.offset[1],this.limits);
    if(open(stop.pos))return stop;
    const pos=stepAside(stop.pos,stop.look,open)??l.stops.find(s=>open(s.pos))?.pos;
    return pos?{...stop,pos}:stop;
  }
  frameDrawers(){
    const g=this.rooms.G,i=withFitOut(g,this.state,withFurniture(g,this.state)).find(isGardenIsland);
    if(!i||i.deleted){this.message('Restore the garden island to see its drawers.');return;}
    const {hand,deep,back,drawers,pitch}=islandLayout(i),scale=i.editScale??1;
    const u=hand*(deep+(Math.floor((drawers-1)/2)+.5)*pitch),look=placedPoint(i,u,back+.022);
    const pos=placedPoint(i,u,back+.022+.80/scale);
    this.setStop(g,{name:'Island drawers',pos,look,pitch:-Math.atan2(eyeHeight(this.state.personHeight)-.49*scale,.80)});
    this.state.mode='walk';this.applyView();
  }
  private resetCabinets(on=!!this.state.cabinet){
    if(!on&&!this.state.cabinet)return;
    this.movingCabinet?.part.set(0);this.movingCabinet=undefined;
    for(const part of this.opened)part.set(0);
    this.opened.clear();
    this.state.cabinet=on?{level:this.state.id,label:'Tap a drawer or wardrobe door',blocked:false,opened:0}:null;
    this.renderer.shadowMap.needsUpdate=true;this.reality?.invalidate();
  }
  inspectCabinets(on:boolean){
    if(!on&&!this.state.cabinet)return;
    if(on&&this.state.mode==='house'){this.message('Use Walk or Cutaway to inspect cabinets.');return;}
    if(on){
      this.measure(false);this.state.tree=null;
      if(!this.state.cabinet)this.picker.warm();
    }
    this.resetCabinets(on);this.emit();this.drawSoon();
  }
  private toggleCabinet(at:Pt){
    const hit=this.pick(at),part=cabinetAt(hit?.object??null);
    if(!part){this.message('Select a drawer front or a wardrobe door. Drag to look around.');return;}
    // Finish the previous move before testing this part against its neighbours.
    this.advanceCabinet(1);
    const model=this.models.get(this.state.id)!;
    const extra=model.cut.visible?[...model.full.children,...model.ceiling.children]:[];
    const closing=this.opened.has(part),to=closing?0:part.clearance(this.picker,extra);
    if(to>0)this.opened.add(part);else this.opened.delete(part);
    const door=part.motion.kind==='door',name=door?'Door':'Drawer',unit=door?'°':' cm';
    const full=part.extent,blocked=!closing&&to<1;
    const distance=blocked?`${Math.floor(to*full*10)/10} / ${Math.round(full*10)/10}`:`${Math.round(full*10)/10}`;
    const label=closing?`${name} closed`:`${name} · ${blocked?'Blocked':'Full'} ${distance}${unit}`;
    this.state.cabinet={level:this.state.id,label,blocked,opened:this.opened.size};
    this.movingCabinet={part,from:part.amount,to,time:0};
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)this.advanceCabinet(1);
    this.emit();this.drawSoon();
  }
  private advanceCabinet(dt:number){
    const move=this.movingCabinet;
    if(!move)return false;
    const t=move.time=Math.min(1,move.time+dt/.34);
    move.part.set(move.from+(move.to-move.from)*t*t*(3-2*t));
    this.dirty=this.shadowsDue=true;this.stage.moved(move.part.moving);
    if(t<1)return true;
    this.movingCabinet=undefined;this.reality?.invalidate();
    return false;
  }
  private bindMeasure(o:AddEventListenerOptions){
    const c=this.canvas,local=(e:PointerEvent):Pt=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
    c.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      for(const p of this.presses.values())p.moved=true;
      this.presses.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:this.presses.size>0});
    },o);
    document.addEventListener('pointermove',e=>{
      const p=this.presses.get(e.pointerId);
      if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)p.moved=true;
      if(!this.state.measuring||this.disabled||document.pointerLockElement===c)return;
      if(e.target===c){this.cursor=local(e);this.markSoon();}
    },o);
    c.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&this.cursor){this.cursor=null;this.markSoon();}},o);
    const release=(e:PointerEvent)=>{
      const p=this.presses.get(e.pointerId);this.presses.delete(e.pointerId);
      if(e.type!=='pointerup'||!p||p.moved||this.presses.size||this.disabled||this.editingFurniture||this.tableDrag)return;
      if(this.state.cabinet){
        this.toggleCabinet(document.pointerLockElement===c?[c.clientWidth/2,c.clientHeight/2]:local(e));
        return;
      }
      const locked=document.pointerLockElement===c;
      if(!this.state.measuring){
        const at:Pt=locked?[c.clientWidth/2,c.clientHeight/2]:local(e);
        if(!this.treesInReach)return;
        const slot=this.treeUnder(at);
        this.chooseTree(slot??null,at);
        // The choices need the mouse back.
        if(slot&&locked)document.exitPointerLock();
        return;
      }
      if(!locked)this.cursor=local(e);
      this.placeTape();
    };
    c.addEventListener('pointerup',release,o);c.addEventListener('pointercancel',release,o);c.addEventListener('lostpointercapture',release,o);
    window.addEventListener('keydown',e=>{
      if(this.disabled||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[role="dialog"]'))return;
      if(this.editingFurniture)return;
      if(e.code==='KeyC'||e.code==='Escape'&&this.state.cabinet){e.preventDefault();this.inspectCabinets(!this.state.cabinet);return;}
      if(e.code==='KeyM'){e.preventDefault();this.measure(!this.state.measuring);return;}
      if(!this.state.measuring)return;
      if(e.code==='Escape'){e.preventDefault();if(this.anchor)this.anchor=null;else if(this.tapes.length)this.tapes=[];else{this.measure(false);return;}this.markSoon();}
      else if(e.code==='Backspace'||e.code==='Delete'){e.preventDefault();if(this.anchor)this.anchor=null;else this.tapes.pop();this.markSoon();}
    },o);
  }
  measure(on:boolean){
    if(this.state.measuring===on)return;
    if(on){this.inspectCabinets(false);this.state.tree=null;}
    this.state.measuring=on;this.anchor=null;this.aim=null;
    if(on){this.picker.warm();if(document.pointerLockElement!==this.canvas)this.cursor=null;}
    else this.tapes=[];
    if(this.state.thirdPerson)this.drawSoon();
    this.markSoon();this.emit();
  }
  clearTape(){this.tapes=[];this.anchor=null;this.markSoon();}
  showDimensions(on:boolean){
    if(this.state.dimensions===on)return;
    this.state.dimensions=on;if(on)this.picker.warm();
    this.markSoon();this.emit();
  }
  private placeTape(){
    this.target();const hit=this.aim;
    if(!hit){this.message('Point at a wall, floor or piece of furniture to measure.');return;}
    if(!this.anchor)this.anchor=hit.point.clone();
    else{
      if(hit.point.distanceTo(this.anchor)<.005)return;
      this.tapes.push({a:this.anchor,b:hit.point.clone()});
      if(this.tapes.length>24)this.tapes.shift();
      this.anchor=null;
    }
    this.markSoon();
  }
  private rayAt(at:Pt){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return null;
    this.camera.updateMatrixWorld();
    const ndc=new T.Vector2(at[0]/w*2-1,1-at[1]/h*2),origin=new T.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    return {origin,dir:new T.Vector3(ndc.x,ndc.y,.5).unproject(this.camera).sub(origin).normalize()};
  }
  private pick(at:Pt){
    const ray=this.rayAt(at);
    return ray&&this.picker.cast(ray.origin,ray.dir,this.camera,this.camera.near,400);
  }
  // Find the measured surface under the cursor, or the screen centre during free look.
  private target(){
    this.aim=null;
    const c=this.canvas,at:Pt|null=document.pointerLockElement===c?[c.clientWidth/2,c.clientHeight/2]:this.cursor;
    if(!this.state.measuring||this.disabled||!at)return;
    const hit=this.pick(at);if(!hit)return;
    let point=hit.point,corner=false,aligned=false;
    if(this.marks){
      let best=10;
      for(const v of hit.corners){
        const s=this.marks.point(v);if(!s)continue;
        const d=Math.hypot(s[0]-at[0],s[1]-at[1]);if(d<best){best=d;point=v.clone();corner=true;}
      }
    }
    if(this.anchor&&!corner){const square=align(this.anchor,point);if(square){point=square;aligned=true;}}
    this.aim={point,corner,aligned};
  }
  private levelWalls(id:Id){
    const s=this.state,key=`${id}|${s.glazing}|${s.glazingDrop}|${s.centralTv}|${s.tvHeight}|${s.worktopWindow}|${s.office}|${s.doorLeaf}|${s.doorWidth}|${s.doorHalf}|${s.doorHeight}|${s.openWest}`;
    if(this.wallCache.key!==key)this.wallCache={key,walls:visibleWalls(this.rooms[id],s.glazing,s)};
    return this.wallCache.walls;
  }
  private annotate(){
    const m=this.marks,c=this.canvas;
    this.target();
    const s=this.state,live=this.anchor&&this.aim?this.aim.point:null,last=this.tapes[this.tapes.length-1];
    s.anchored=!!this.anchor;s.aligned=!!(live&&this.aim?.aligned);s.tapes=this.tapes.length;
    s.tape=live?reading(this.anchor!,live):last&&s.measuring?reading(last.a,last.b):null;
    s.room=null;
    if(m){
      m.begin(this.camera,c.clientWidth,c.clientHeight);
      if(s.measuring&&!this.disabled){
        for(const t of this.tapes){m.line(t.a,t.b,'tape',metres(reading(t.a,t.b).total),{force:true});m.dot(t.a,'tapeEnd');m.dot(t.b,'tapeEnd');}
        if(this.anchor){
          m.dot(this.anchor,'tapeEnd');
          if(live){
            const r=reading(this.anchor,live),cls=this.aim!.aligned?'tape aligned':'tape live';
            if(r.run>.02&&r.rise>.02){
              const knee=new T.Vector3(live.x,this.anchor.y,live.z);
              m.line(this.anchor,knee,'leg');m.line(knee,live,'leg');
            }
            m.line(this.anchor,live,cls,metres(r.total),{force:true});
          }
        }
        if(this.aim)m.dot(this.aim.point,this.aim.corner?'aim corner':'aim',this.aim.corner?6.5:5);
      }
      if((s.measuring||s.cabinet)&&document.pointerLockElement===c)m.dot([c.clientWidth/2,c.clientHeight/2],'crosshair',9);
      if(this.editingFurniture)this.furnitureMarks(m);
      else if(s.dimensions)this.dimensionMarks(m);
      if(this.tableEdit)this.tableMarks(m);
      if(this.treesInReach)this.treeMarks(m);
      m.end();
    }
    this.publish();
  }
  // Free distance from the edge of the top to whatever is nearest on each side.
  private tableMarks(m:Annotator){
    const s=this.state,g=byId.G;
    const edit=moves(s)[northSet];
    if(isDeleted(edit)||s.id!=='G'&&s.mode==='walk'||s.mode==='house')return;
    const z=g.ffl+northTableHeight*scaleOf(edit)+.004,at=([x,y]:Pt)=>new T.Vector3(x+g.offset[0],z,-(y+g.offset[1]));
    for(const gap of clearances(northDiningAt(s).northTable,this.obstacles(),6,northDiningAt(s)))
      m.line(at(gap.from),at(gap.to),'dim',`${metres(gap.distance)} · ${gap.name}`,{ticks:true,force:true,tagClass:'dimTag'});
  }
  private dimensionMarks(m:Annotator){
    const s=this.state,l=this.rooms[s.mode==='house'?'G':s.id],[ox,oy]=l.offset;
    const items=withEntry(l,s,withFitOut(l,s,withFurniture(l,s))).map(({item})=>item);
    if(l.id==='G')for(const p of piecesFor(l,s))if(p.key===northSet||p.key===southSet)items.push(p.item);
    const at=(x:number,y:number,h:number)=>new T.Vector3(x+ox,l.ffl+h,-(y+oy));
    if(s.pergola&&l.id==='G'&&(s.mode!=='walk'||s.y>=16.16)){
      const {bounds:r,width,depth,height}=pergolaLayout(s);
      const ticks={ticks:true,tagClass:'dimTag'};
      m.line(at(r.x,r.Y,height),at(r.X,r.Y,height),'dim',`Pergola ${metres(width)}`,ticks);
      m.line(at(r.x,r.y,height),at(r.x,r.Y,height),'dim',metres(depth),ticks);
      m.line(at(r.X,r.Y,0),at(r.X,r.Y,height),'dim',metres(height),ticks);
    }
    if(s.mode!=='walk'){
      for(const d of l.dims)m.line(at(...d.from,.03),at(...d.to,.03),'dim',d.text,{ticks:true,tagClass:'dimTag'});
      if(s.mode==='cutaway')for(const t of furnitureTags(items))m.tag(at(t.item.x,t.item.y,t.height),t.text,'itemTag');
      return;
    }
    const x=this.pose.x-ox,y=this.pose.y-oy;
    const span=l.openBelow&&inside(bridgeDeck,x,y)?bridgeDeck:roomSpan(l,this.levelWalls(l.id),x,y);
    if(!span){
      if(l.id==='G'&&y<3)for(const t of furnitureTags(items.filter(i=>i.y<0)))m.tag(at(t.item.x,t.item.y,t.height),t.text,'itemTag');
      return;
    }
    const up2=this.picker.cast(new T.Vector3(this.pose.x,this.pose.h+.02,-this.pose.y),up,this.camera,1.9,9);
    const ceiling=up2?up2.point.y-this.pose.h:null;
    s.room={w:span.X-span.x,d:span.Y-span.y,h:ceiling};
    const lift=.015;
    m.line(at(span.x,y,lift),at(span.X,y,lift),'dim',metres(s.room.w),{ticks:true,force:true,tagClass:'dimTag'});
    m.line(at(x,span.y,lift),at(x,span.Y,lift),'dim',metres(s.room.d),{ticks:true,force:true,tagClass:'dimTag'});
    if(ceiling){
      // Show the height in the corner most squarely ahead of the viewer.
      const fx=-Math.sin(s.yaw),fy=Math.cos(s.yaw),inset=.14;
      const corners:Pt[]=[[span.x+inset,span.y+inset],[span.X-inset,span.y+inset],[span.x+inset,span.Y-inset],[span.X-inset,span.Y-inset]];
      const [cx,cy]=corners.reduce((a,b)=>(b[0]-x)*fx+(b[1]-y)*fy>(a[0]-x)*fx+(a[1]-y)*fy?b:a);
      m.line(new T.Vector3(cx+ox,this.pose.h,-(cy+oy)),new T.Vector3(cx+ox,this.pose.h+ceiling,-(cy+oy)),'dim',`Ceiling ${metres(ceiling)}`,{ticks:true,force:true,tagClass:'dimTag'});
    }
    for(const t of furnitureTags(items,span))m.tag(at(t.item.x,t.item.y,t.height),t.text,'itemTag');
  }
  // Keep React in step with the live tape without re-rendering it on every pointer move.
  private publish(){
    const s=this.state,r=s.room,t=s.tape;
    const sig=`${s.measuring}${s.dimensions}${s.anchored}${s.aligned}${s.tapes}|${t?`${t.total.toFixed(3)},${t.run.toFixed(3)},${t.rise.toFixed(3)}`:''}|${r?`${r.w.toFixed(2)},${r.d.toFixed(2)},${r.h?.toFixed(2)}`:''}`;
    if(sig===this.readout)return;
    const now=performance.now();
    if(now-this.publishedAt<70){
      if(!this.publishTimer)this.publishTimer=window.setTimeout(()=>{this.publishTimer=0;this.publish();},75);
      return;
    }
    this.readout=sig;this.publishedAt=now;this.emit();
  }
  pause(value:boolean){
    if(value){this.advanceCinema(Infinity);this.advanceCabinet(1);}
    if(value&&this.finishRefresh!==undefined)this.refreshLighting();
    this.disabled=value;this.clearInput();this.orbit.enabled=!value&&this.state.mode!=='walk';this.presses.clear();this.markSoon();
    if(value&&document.pointerLockElement===this.canvas)document.exitPointerLock();
  }
  joystick(side:number,forward:number){if(!this.disabled){this.joy=[side,forward];this.drawMotion();}}
  private configureQuality(quality:Quality){
    if(quality==='insane'&&!this.renderer.extensions.has('EXT_color_buffer_float')){
      this.message('Insane Reality needs floating-point WebGL 2 render targets. The current rendering mode is unchanged.');
      return false;
    }
    this.reality?.dispose();
    this.reality=quality==='insane'?new Reality(this.scene,this.paints,this.sun):undefined;
    // On a slow card even the resting picture stays modest.
    this.pace.limit(quality==='fast'?{least:.4,most:.7}:{least:.45,most:1});
    this.finder.cut();this.mirrorDue=true;
    this.state.quality=quality;this.preparing=true;
    this.roomLight.invalidate();
    return true;
  }
  private async switchQuality(quality:Quality){
    this.preparing=true;
    // The driver objects to losing a shader that it is still working on.
    await this.underway;
    if(!this.alive)return false;
    if(!this.configureQuality(quality)){this.preparing=false;this.drawMotion();return false;}
    this.visibility();
    this.ready=this.prepareGraphics();
    await this.ready;
    if(!this.alive)return false;
    this.emit();
    return true;
  }
  async quality(quality:Quality){
    const previous=this.state.quality;
    if(this.preparing||quality===previous)return false;
    try{return await this.switchQuality(quality);}
    catch(e){
      if(this.alive)await this.switchQuality(previous);
      throw e;
    }
  }
  // Nearby trees show every leaf. Distant ones draw fewer, slightly larger leaves.
  private tendTrees(still=false){
    const eye=this.camera.position,plain=this.pace.ease===2&&!still,budget=this.fast?.34:plain?.5:1;
    for(const {plants,lawn} of this.gardens){
      for(const t of plants.trees)t.detail(Math.hypot(eye.x-t.group.position.x,Math.max(0,eye.y-2.6),eye.z-t.group.position.z),budget);
      lawn.tend(eye,this.fast?.55:plain?.75:1);
    }
    for(const t of Object.values(this.green).flatMap(g=>g.trees))t.detail(eye.distanceTo(t.group.position),budget);
  }
  /** Mirror images in the pool and, in Insane Reality, in the glass. True if there are new ones. */
  private reflect(moving:boolean,airing:boolean,changed:boolean){
    const {renderer:r,camera,pool,reality}=this,edge=moving?512:1024;
    camera.updateMatrixWorld();
    // Zooming shows another part of the mirror as well.
    const sight=this.sight.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),turned=!this.mirrored.equals(sight);
    // A change that comes too soon after the last reflection is only put off, not forgotten. At rest they get finer.
    this.mirrorDue||=turned||airing||changed||edge!==this.mirrorEdge;
    // Reflections follow the camera at a third of its rate, which the water hides. Ripples alone need them less often.
    const pause=moving?this.pace.ease?3:2:airing&&!turned&&!changed?3:0;
    // Behind a swinging door the shadows are drawn anew. One of the two is enough for a frame.
    if(!this.mirrorDue||++this.mirrorAge<=pause||moving&&r.shadowMap.needsUpdate)return false;
    this.mirrorAge=0;this.mirrorDue=false;this.mirrorEdge=edge;this.mirrored.copy(sight);
    // The water is also drawn into its own mirror image, which it cannot read at the same time.
    pool.mirrorScene.value=null;pool.mirrorReady.value=0;
    const wet=this.pools,lawns=this.gardens.map(g=>g.lawn.group);
    this.stage.outdoors=true;
    try{
      if(wet.length&&!this.fast&&(this.pace.ease<2||!moving))this.poolMirror.render(r,this.stage.scene,camera,wet,reality?768:640,moving,lawns);
      else this.poolMirror.clear();
    }finally{this.stage.outdoors=false;}
    pool.mirrorScene.value=this.poolMirror.texture;pool.mirrorView.value.copy(this.poolMirror.view);
    pool.mirrorReady.value=this.poolMirror.texture?1:0;
    reality?.reflect(r,this.stage.scene,camera,edge,moving);
    return true;
  }
  /** Draw the next sample of the picture. */
  private picture(share:number,{moving=false,airing=false,changed=false,acting=false}={}){
    this.stage.sync();
    // A sharper reflection after a walk starts the picture anew.
    if(this.reflect(moving,airing,changed)&&!moving)changed=true;
    this.reality?.sample(this.finder.calm);
    this.finder.draw(this.stage.scene,this.camera,{share,restless:airing||acting||changed,figure:this.person.group.visible?this.person.group:undefined,dark:this.fast||moving&&this.pace.ease===2?0:.91,rich:this.reality&&this.state.light});
  }
  photoSet():PhotoSet{
    this.camera.updateMatrixWorld();
    const night=this.state.light==='night';
    return {scene:this.scene,camera:this.camera.clone(),sky:night?this.night.sky:this.sky,night,exposure:this.renderer.toneMappingExposure,interior:this.state.mode==='walk'&&byId[this.state.id].floor.some(r=>this.state.x>=r.x&&this.state.x<=r.X&&this.state.y>=r.y&&this.state.y<=r.Y)};
  }
  snapshot(){
    this.advanceCinema(Infinity);
    if(this.finishRefresh!==undefined)this.refreshLighting();
    const {width,height}=dimensions(this.camera.aspect,1920),live=this.finder,samples=this.stillSamples(width*height);
    this.finder=new Viewfinder(this.renderer);
    try{
      this.renderer.setPixelRatio(1);this.renderer.setSize(width,height,false);
      this.finder.size(width,height);
      // What a walk may finish a little later has to be in the picture now.
      while(this.roomLight.pending)this.probe();
      if(this.shadowsDue){this.renderer.shadowMap.needsUpdate=true;this.shadowsDue=false;}
      this.tendTrees(true);
      for(let i=0;i<samples;i++)this.picture(1,{changed:!i});
      // Request the pixels in the same frame; WebGL need not preserve its backbuffer.
      return png(this.canvas);
    }finally{this.finder.dispose();this.finder=live;this.fit();this.drawSoon();}
  }
  /** As many samples as fit in about a second and a half, and never too few for smooth edges. */
  private stillSamples(pixels:number){
    const ms=this.pace.full*pixels/(this.finder.target.width*this.finder.target.height);
    return ms?T.MathUtils.clamp(Math.round(1500/ms),6,enough):8;
  }
  async immerse(){
    if(this.state.mode!=='walk'||this.disabled)return;
    if(document.pointerLockElement===this.canvas){document.exitPointerLock();return;}
    this.canvas.focus();try{
      if(!this.canvas.requestPointerLock)throw new Error('not supported');
      await this.canvas.requestPointerLock();
    }catch{this.message('Free look is unavailable here. Drag the scene to look around.');}
  }
  private bench(){
    const {spot}=this.state;
    const reach=spot==='Welcome bench'?3.2+(60-this.state.entryDepth)/100:spot===southEntry.name||spot===poolLounge.name?1.65:1.10;
    return this.state.mode==='walk'&&!this.seatedAt?reachableBench(this.pose,this.state.yaw,reach,this.limits):undefined;
  }
  toggleOffice(){
    if(this.disabled||this.state.officeOpen===null)return;
    if(this.state.officeOpen&&onOfficeThreshold(this.pose)){
      this.message('Step clear of the threshold to close the office door.');return;
    }
    this.officeHeld=!this.state.officeOpen;
    this.updateDoors();this.roomLight.invalidate();this.refreshLighting();this.emit();this.drawSoon();
  }
  /** The visitor sees himself from behind. Measuring and looking into cupboards need his own eyes. */
  private get following(){const s=this.state;return s.mode==='walk'&&s.thirdPerson&&!s.measuring&&!s.cabinet;}
  /** Seats and televisions, wherever the furniture stands now. */
  private refit(){
    const s=this.state,now=[this.limits,s.office,s.styles,s.chairs,s.furniture,s.yard,s.stools,s.southSetback,s.centralTv,s.tvHeight,s.personHeight];
    if(this.seatsFor.length&&now.every((v,j)=>v===this.seatsFor[j]))return;
    this.seatsFor=now;
    this.seats=seatsIn(this.rooms,s,this.limits.benches);
    this.tvs.fit(screensIn(this.rooms,s));this.showScreens();
    for(const m of this.tvs.meshes())this.watched.watch(m);
    if(this.seatedAt)this.reseat();
  }
  private showScreens(){
    const {mode,id}=this.state;
    this.tvs.show(s=>mode==='cutaway'?s.id===id:this.models.get(s.id)!.furniture.visible);
  }
  private benchSeat(b:Seat['bench']):Offer{
    const seat=this.seats.find(s=>s.bench===b)!;
    return {seat,perch:perchFor(seat,this.state.personHeight,this.pose,this.limits)!};
  }
  private take(o:Offer){
    this.seatedAt=o;
    const [x,y]=this.state.lying&&o.perch.bunk?o.perch.bunk.hip:o.perch.hip;
    this.pose={...this.pose,x,y};
  }
  /** The cushion below him has moved or changed, or he has grown. */
  private reseat(){
    const {seat,perch}=this.seatedAt!,[x,y]=perch.path[0],near=(s:Seat)=>s.kind===seat.kind&&s.id===seat.id&&s.bench?.north===seat.bench?.north&&
      s.unit.x===seat.unit.x&&s.unit.y===seat.unit.y&&s.at[0]===seat.at[0]&&s.at[1]===seat.at[1];
    const next=this.seats.find(near),again=next&&perchFor(next,this.state.personHeight,{...this.pose,x,y},this.limits);
    if(!again){this.stand();return;}
    this.take({seat:next,perch:again});this.person.shift(again);
  }
  /** Get up at once, or let him do it in his own time. */
  private stand(slowly=false){
    if(!this.seatedAt)return;
    const [x,y]=this.seatedAt.perch.path[0];
    this.pose={...this.pose,x,y};this.seatedAt=null;
    this.state.seated=this.state.lying=false;this.state.spot='Free walk';this.swing=undefined;
    if(slowly&&this.following&&this.embodied)this.person.rise();
    else{this.eye=this.pose.h+this.seatHeight;this.embodied=false;}
  }
  private sit(o:Offer){
    const {perch,seat:{bench:b}}=o,{state}=this;
    if(this.following&&this.embodied)this.person.sit(perch);
    this.take(o);
    state.seated=true;state.lying=false;
    state.spot=b===cinemaSeat?cinemaView.name:b?b.outside?'Seated by the pool':'Seated at the entry':'Free walk';
    this.pitch=b===cinemaSeat?cinemaView.pitch:b?.outside?-.18:-.04;
    if(this.following)this.look(perch.yaw);
    else{this.eye=this.pose.h+this.seatHeight;state.yaw=perch.yaw;}
  }
  /** Behind him if there is room for the camera, otherwise from the side or the front. */
  private look(yaw:number){
    const {perch}=this.seatedAt!,cm=this.state.personHeight,{lying}=this.state,at=lying?perch.bunk!:perch;
    const head=new T.Vector3(at.hip[0],at.top+(lying?.74:.72*cm/160),-at.hip[1]),tilt=lying?-.62:-.22;
    this.pitch=tilt;
    this.swing=this.chase.roomiest(this.camera,this.picker,head,[0,.45,-.45,2.45,-2.45,1.5,-1.5,Math.PI].map(a=>yaw+a),tilt,cm);
  }
  useBench(){
    if(this.disabled||this.state.mode!=='walk')return;
    if(this.seatedAt)this.stand(true);
    else{
      if(this.following&&this.person.busy)return;
      const o=this.within();if(!o){this.message('Move closer and face the seat to sit down.');return;}
      this.sit(o);
    }
    this.clearInput();this.applyView();
  }
  /** Stretch out on the bed he sits on, or sit up again. */
  lieDown(){
    const at=this.seatedAt,{state}=this;
    if(this.disabled||!at?.perch.bunk||this.following&&this.person.busy)return;
    state.lying=!state.lying;this.take(at);
    if(this.following){
      if(state.lying)this.person.recline();else this.person.raise();
      this.look(state.lying?at.perch.bunk.yaw:at.perch.yaw);
    }else{state.yaw=state.lying?at.perch.bunk.yaw:at.perch.yaw;this.pitch=state.lying?.10:-.04;}
    this.clearInput();this.applyView();
  }
  changeView(){if(!this.disabled&&this.state.mode==='walk')this.finishes({thirdPerson:!this.state.thirdPerson});}
  /** Switch the television in front of him on or off. */
  switchTv(){
    if(this.disabled||this.state.mode!=='walk')return;
    this.aimed=this.screenAhead();
    if(!this.aimed){this.message('Face a television to switch it on.');return;}
    this.tvs.toggle(this.aimed);this.showScreens();this.watched.wake();
    this.roomLight.invalidate();this.refreshLighting();this.emit();this.drawSoon();
  }
  private screenAhead(){
    const s=this.state,eye=new T.Vector3(this.pose.x,this.pose.h+Math.min(1.35,this.seatHeight),-this.pose.y),to=new T.Vector3();
    const seen=this.tvs.screens.flatMap(t=>{
      if(t.id!==s.id)return [];
      const x=t.at.x-eye.x,z=t.at.z-eye.z,far=Math.hypot(x,z),facing=-(x*Math.sin(s.yaw)+z*Math.cos(s.yaw))/far;
      // From behind the glass, or with his back to it, he means another one.
      return far>7.5||x*Math.sin(t.yaw)+z*Math.cos(t.yaw)>-.1||!s.seated&&facing<.35?[]:[{t,score:far*(1.7-facing)}];
    }).sort((a,b)=>a.score-b.score);
    return seen.find(({t})=>{
      to.subVectors(t.at,eye);
      const far=to.length();
      return !this.picker.cast(eye,to.normalize(),this.camera,.05,far-.15);
    })?.t.key;
  }
  private within():Offer|undefined{
    if(this.state.mode!=='walk'||this.seatedAt)return;
    const b=this.bench(),cm=this.state.personHeight,near=(yaw:number)=>seatNear(this.seats,this.pose,yaw,cm,this.limits);
    if(b)return this.benchSeat(b);
    return (this.following&&this.embodied?near(this.person.heading):undefined)??near(this.state.yaw);
  }
  private emit(){
    const l=byId[this.state.id];this.state.x=this.pose.x-l.offset[0];this.state.y=this.pose.y-l.offset[1];
    this.refit();
    this.offer=this.within();this.aimed=this.state.mode==='walk'?this.screenAhead():undefined;
    this.state.canSit=this.offer?.seat.kind??false;this.state.canLie=!!this.seatedAt?.perch.bunk;
    this.state.tv=this.aimed?this.tvs.isOn(this.aimed)?'on':'off':false;
    const {told,state}=this;
    // A step changes only the place on the map. The controls around the view need not hear of it.
    if(told&&this.follow&&(Object.keys(state) as (keyof State)[]).every(k=>k==='x'||k==='y'||k==='yaw'||state[k]===told[k])&&groundWing(state)===groundWing(told))this.follow(state);
    else this.notify(this.told={...state});
  }
  private setStop(l:Level,stop:Stop){
    stop=livingStop(l,stop,this.state);
    stop=this.clearStop(l,stop);
    this.stand();this.officeHeld=undefined;this.embodied=false;
    this.pose={id:l.id,x:stop.pos[0]+l.offset[0],y:stop.pos[1]+l.offset[1],h:l.ffl};
    this.state.id=l.id;this.state.spot=stop.name;
    this.state.yaw=Math.atan2(stop.pos[0]-stop.look[0],stop.look[1]-stop.pos[1]);this.pitch=stop.pitch;
    this.eye=l.ffl+this.seatHeight;this.clearInput();
    if(stop===cinemaView){this.refit();this.sit(this.benchSeat(cinemaSeat));}
    this.finder.cut();
  }
  visit(id:Id,index:number){
    const l=this.rooms[id],stop=l.stops[index];
    if(!stop){this.message('This viewpoint is not defined. Choose another room.');return;}
    this.state.tree=null;
    this.setStop(l,stop);
    this.state.mode=stop.name===livingAbove||stop===parkingAbove?'cutaway':stop===roofView||stop===pergolaAbove||stop===gardenAbove?'house':'walk';
    this.applyView();
  }
  place(id:Id,x:number,y:number):boolean{
    const l=this.rooms[id],X=x+l.offset[0],Y=y+l.offset[1],pos={id,x:X,y:Y,h:l.ffl};
    const support=tryStep(pos,X,Y,undefined,this.limits);
    if(!standing(l,X,Y,this.limits)||!support||Math.abs(support.h-l.ffl)>.02)return false;
    this.stand();this.officeHeld=undefined;this.embodied=false;
    this.pose=pos;this.state.id=id;this.state.mode='walk';this.state.spot='On the plan';this.eye=l.ffl+this.seatHeight;this.pitch=-.045;this.clearInput();this.finder.cut();this.applyView();return true;
  }
  level(id:Id){
    if(this.state.mode==='house')this.state.mode='cutaway';
    this.state.tree=null;
    const l=this.rooms[id];this.setStop(l,l.stops[0]);this.applyView();
  }
  mode(m:Mode){this.state.tree=null;this.stand();this.embodied=false;this.clearInput();if(document.pointerLockElement===this.canvas)document.exitPointerLock();this.state.mode=m;this.finder.cut();this.applyView();}
  light(choice:Lighting){
    if(choice===(this.state.solar??this.state.light))return;
    const previous=this.state.light;
    Object.assign(this.state,lightingState(choice));
    this.roomLight.invalidate();
    if(this.state.solar&&previous===this.state.light){
      // The slider is still moving. Smaller frames keep up with it.
      this.placeSun();this.deferLighting();this.drawMotion();
    }else{
      this.applyLight();this.visibility();this.drawSoon();
    }
    this.emit();
  }
  // force: the plan editor moves pieces freely, without the furniture editor's fit checks.
  finishes(change:Partial<Finishes>,force=false){
    // A room edit takes over only its own finish. Keep the other half of a coordinated pair.
    if(!change.styles){
      let styles=this.state.styles;
      const entrance=selected(styles,'entry','N'),flight=selected(styles,'stairs','G');
      if(entrance&&(change.doorStyle||change.doorColor)){
        change={doorStyle:entrance.style,doorColor:entrance.tone,...change};
        styles=choose(styles,'entry','N');
      }
      if(styles.stairs&&(change.stairs||change.railing)){
        if(flight)change={stairs:flight.construction,railing:flight.rail,...change};
        styles=choose(styles,'stairs','all');
      }
      if(styles.counter&&change.worktop)styles=choose(styles,'counter','all');
      if(styles.seating&&change.chairs)styles=choose(styles,'seating','all');
      if(styles!==this.state.styles)change={...change,styles};
    }
    // Choosing another finish for a wall takes the catalogue stone off that wall.
    if(!change.stones){
      let stones=this.state.stones;
      if(change.tvWall&&stones.T)stones=setStone(stones,['T']);
      if(change.southTv&&stones.S)stones=setStone(stones,['S']);
      if(stones.F&&change.styles&&change.styles.exterior?.G!==this.state.styles.exterior?.G)stones=setStone(stones,['F']);
      if(stones!==this.state.stones)change={...change,stones};
    }
    // Dining emits absolute plan points. If this layout owns the table, edit
    // its offset instead of moving the original under both layouts.
    const turn=moves(this.state)[northSet];
    if(change.northTable&&turn&&!change.northSofa){
      if(isDeleted(turn)){this.message('Restore the dining set in Furniture before moving it.');return false;}
      const {northTable:[x,y],...other}=change,[u,v]=this.state.northTable;
      const next=changePose(moves(this.state),northSet,[Math.round((x-u)*100),Math.round((y-v)*100),turn[2]]);
      change={...other,furniture:replaceMoves(this.state.furniture,next)};
    }
    if(change.northSofa&&change.northSofa!==this.state.northSofa&&!change.northTable){
      const home=defaultNorthDining(selectedPlan.id,this.state.northSofa).northTable;
      const nextHome=defaultNorthDining(selectedPlan.id,change.northSofa).northTable;
      if(home!==nextHome&&home.every((v,j)=>v===this.state.northTable[j]))change={...change,northTable:nextHome};
    }
    if(byId.G.eastKitchen){
      if(change.worktopWindow!==undefined)change={...change,worktopWindow:worktopWidth(change.worktopWindow)};
      const proposed={...this.state,...change};
      const cm=Math.max(0,Math.min(proposed.eastOffset,eastTravel(proposed)));
      if(cm!==proposed.eastOffset)change={...change,eastOffset:cm};
    }
    const next={...this.state,...change};
    const changed=(Object.keys(change) as (keyof Finishes)[]).filter(k=>k==='stools'
      ?next.stools.some((v,j)=>v!==this.state.stools[j]):this.state[k]!==next[k]);
    if(!changed.length)return false;
    const entryChanged=entryKeys.some(key=>changed.includes(key));
    const wallChanged=changed.includes('centralTv'),heightChanged=changed.includes('tvHeight');
    const glazingChanged=changed.includes('glazingDrop'),westChanged=changed.includes('openWest');
    const bankChanged=changed.includes('eastCabinets')||changed.includes('eastOffset');
    const doorChanged=frontDoorKeys.some(key=>changed.includes(key)),doorMoved=doorOpeningKeys.some(key=>changed.includes(key));
    const was=perimeterOptions(this.state),now=perimeterOptions(next);
    const openingsChanged=glazingChanged||wallChanged||doorMoved||changed.includes('glazing')||changed.includes('worktopWindow')||
      openingEdits(next)!==openingEdits(this.state);
    const ceilingChanged=groundDrop(next)!==groundDrop(this.state)||was.gap!==now.gap||was.led!==now.led||
      was.curtains!==now.curtains||now.curtains&&openingsChanged||westChanged&&next.ceiling==='ground';
    const livingChanged=livingKeys.some(key=>changed.includes(key));
    if(!isDeleted(moves(next)[northSet])&&(livingChanged||wallChanged&&next.centralTv||bankChanged||westChanged)&&!fits(byId.G,northDiningAt(next),diningObstacles(byId.G,next))){
      this.message('The dining table is in the way. Move it or use Reset table position in Dining first.');
      return false;
    }
    const pergolaMoved=pergolaPositionKeys.some(key=>changed.includes(key));
    const northChanged=northDiningKeys.some(key=>changed.includes(key));
    const gardenChanged=wallChanged||westChanged||bankChanged||doorMoved||northChanged||entryChanged||livingChanged||pergolaMoved||changed.some(key=>key==='glazing'||key==='worktopWindow'||key==='stools'||key==='southDining'||key==='southSetback');
    const arranging=changed.includes('furniture'),parkingChanged=changed.includes('parking');
    const checkLayout=arranging||gardenChanged||changed.includes('office');
    const statureChanged=changed.includes('personHeight'),yardChanged=changed.includes('yard'),treesChanged=changed.includes('trees'),wallsChanged=changed.includes('greenWalls');
    if(checkLayout||parkingChanged||glazingChanged||statureChanged||yardChanged||treesChanged){
      const problem=checkLayout&&variationProblem(next,next.furniture);
      if(problem&&!force){this.message(problem);return false;}
      if(arranging||this.seatedAt&&!this.seatedAt.seat.bench&&(gardenChanged||yardChanged||changed.includes('office')))this.stand();
      const limits=checkLayout||parkingChanged||glazingChanged||yardChanged||treesChanged?walkLimits(next):{...this.limits,stature:next.personHeight/100};
      const {x,y,h}=this.pose;
      if(!arranging&&!this.seatedAt&&next.personHeight>this.state.personHeight&&!tryStep(this.pose,x,y,undefined,limits)){
        this.message('Step clear of the low opening before increasing person height.');return false;
      }
      if(glazingChanged&&!arranging&&!this.seatedAt&&!clearAt(x,y,h,limits)){
        this.message('Step clear of the sliding door before lowering the glazing.');return false;
      }
      if(gardenChanged&&!this.seatedAt&&!clearAt(x,y,h,limits)){
        this.message(wallChanged?'Step back from the middle window or choose TV & fireplace first.':
          westChanged?'Step away from the west edge or choose West stair wall first.':
          bankChanged?'Step clear of the island and cabinets or choose East kitchen glass first.':
          doorMoved?'Step out of the doorway or choose Outside before resizing the front door.':
          livingChanged?'Step clear of the furniture or choose Overview before moving the seating.':
          northChanged?'Step away from the dining table before moving it there.':
          pergolaMoved?'Step clear of the new posts or choose Garden before moving the pergola.':
          entryChanged?'Step away from the cabinets or choose Overview before switching.':
          changed.includes('southDining')?'Step away from the new dining position before switching.':
          changed.includes('southSetback')?'Step clear of the seating or choose Front living to move it.':
          next.glazing!==this.state.glazing?'Step clear of the garden doors before switching.':'Step away from the stool before moving it.');
        return false;
      }
      this.limits=limits;
      if((arranging||(parkingChanged||treesChanged)&&!this.seatedAt)&&!clearAt(x,y,h,limits)||yardChanged&&this.pose.id==='G'&&!isYardView(this.state.spot)&&!standing(byId.G,x,y,limits)){
        const l=this.rooms[this.pose.id],pos:Pt=[x-l.offset[0],y-l.offset[1]];
        const clear=this.clearStop(l,{name:'Free walk',pos,look:[pos[0]-Math.sin(this.state.yaw),pos[1]+Math.cos(this.state.yaw)],pitch:this.pitch});
        this.pose={x:clear.pos[0]+l.offset[0],y:clear.pos[1]+l.offset[1],id:l.id,h:l.ffl};
        this.eye=l.ffl+this.seatHeight;this.state.spot='Free walk';
        if(this.state.mode==='walk')this.walkCamera();
      }
    }
    if(statureChanged&&!this.seatedAt)this.eye=this.pose.h+eyeHeight(next.personHeight);
    if(changed.every(k=>k==='personHeight'||k==='thirdPerson')){
      Object.assign(this.state,change);
      if(changed.includes('thirdPerson')){
        this.embodied=false;this.swing=undefined;
        if(this.seatedAt){
          const {perch}=this.seatedAt,yaw=this.state.lying?perch.bunk!.yaw:perch.yaw;
          if(!next.thirdPerson){this.state.yaw=yaw;this.pitch=this.state.lying?.10:-.04;}
          else if(this.state.mode==='walk'){this.look(yaw);this.state.yaw=this.swing!;this.swing=undefined;}
        }
        if(this.state.mode==='walk')this.walkCamera();
      }
      this.emit();this.drawSoon();return true;
    }
    this.resetCabinets();
    if(changed.includes('stones')&&!changed.includes('styles')){this.stylePaints.select(this.state.styles,next.stones);this.reality?.invalidate();}
    if(changed.includes('styles')){
      this.stylePaints.select(next.styles,next.stones);
      for(const model of this.models.values())model.selectStyles(this.state.styles,next);
      this.reality?.invalidate();
    }
    if(this.state.rail!==next.rail)this.stairRail.color.set(railColor(next.rail));
    if(this.state.roofFloor!==next.roofFloor)this.terrace.select(next.roofFloor);
    const previous=this.rooms[this.state.id];
    Object.assign(this.state,change);
    if(parkingChanged)this.street.parking?.update(next.parking);
    if(yardChanged||treesChanged){this.night.layout(this.lanterns());this.reality?.invalidate();}
    if(wallsChanged){this.fitFront();this.fitWalls();this.reality?.invalidate();}
    if(yardChanged||wallsChanged)this.fitYard();
    if(treesChanged){
      for(const g of this.gardens)g.replant(this.state.trees);
      this.settleLeaves();
    }
    if(yardChanged&&this.state.tree&&!this.places().some(t=>t.slot===this.state.tree!.slot))this.state.tree=null;
    if(parkingChanged||doorMoved||wallChanged||heightChanged||westChanged||glazingChanged||ceilingChanged||changed.some(k=>k==='glazing'||k==='worktopWindow'||k==='office'))this.reality?.invalidate();
    if(ceilingChanged){
      this.models.get('G')!.selectCeiling(next);
      this.cinema?.fitCeiling(byId.G,next);
    }
    if(glazingChanged&&!arranging)this.models.get('G')!.selectOpenings(next);
    if(arranging)this.arrangeModels();
    else if(livingChanged||northChanged||changed.includes('southSetback')||changed.includes('southDining'))this.models.get('G')!.arrange(next);
    if(arranging||wallChanged||heightChanged||entryChanged||ceilingChanged){
      for(const l of arranging?this.lighting.keys():[byId.G,layouts.bridge.G])this.lighting.set(l,fixtures(l,false,next));
    }
    if(this.cinema&&changed.includes('projection')){
      this.cinemaTime=performance.now();
      this.state.cinemaBusy=true;
      if(this.disabled||window.matchMedia('(prefers-reduced-motion: reduce)').matches)this.advanceCinema(Infinity);
      if(changed.length===1){this.emit();this.drawSoon();return true;}
    }
    if(pergolaKeys.some(key=>changed.includes(key))){
      this.models.get('G')!.selectPergola(next,changed.every(k=>k==='pergolaFrameColor'||k==='pergolaRoofColor'));
    }
    if(doorChanged){
      this.models.get('G')!.selectDoor(next,!doorMoved&&changed.every(k=>k==='doorColor'));
      this.night.frontDoor(next);
      this.updateDoors();
    }
    if(entryChanged){
      this.models.get('G')!.selectEntry(next);
      if(this.seatedAt?.seat.bench?.north){this.refit();this.walkCamera();}
    }
    this.roomLight.invalidate();
    if(yardChanged&&this.state.id==='G'&&isYardView(this.state.spot)){
      // Compare layouts from the same named viewpoint, moved clear of the new pool.
      this.setStop(this.rooms.G,this.rooms.G.stops.find(s=>s.name===this.state.spot)!);
      this.applyView();return true;
    }
    if(livingChanged&&changed.some(k=>k==='northSofa'||k==='chairLayout')&&this.state.mode==='walk'&&this.state.spot===livingChairs){
      const stop=previous.stops.find(s=>s.name===livingChairs)!;
      this.setStop(previous,stop);this.applyView();return true;
    }
    if(changed.includes('office')){
      this.officeHeld=undefined;
      const l=this.rooms[this.state.id],index=previous.stops.findIndex(s=>s.name===this.state.spot);
      // Keep the comparison framing unless the viewer would be over the void or in the guard.
      if(atOffice(this.pose)&&!standing(l,this.pose.x,this.pose.y,this.limits)){
        this.setStop(l,next.office==='bridge'?bridgeView:officeView);
        if(this.state.mode==='walk'){this.applyView();return true;}
      }else if(index>=0){
        this.state.spot=l.stops[index].pos===previous.stops[index].pos?l.stops[index].name:'Free walk';
      }
    }
    const pergolaOnly=changed.every(k=>Object.hasOwn(defaultPergola,k))||changed.every(k=>(northDiningKeys as readonly string[]).includes(k))||
      changed.every(k=>(frontDoorKeys as readonly string[]).includes(k));
    if(pergolaOnly||changed.every(k=>Object.hasOwn(defaultHeights,k))||changed.length===1&&(parkingChanged||heightChanged||changed[0]==='stools'||changed[0]==='eastOffset'||changed[0]==='worktopWindow'||changed[0]==='southSetback'||changed[0]==='coffeeGap'||changed[0]==='rail')){
      if(changed[0]!=='rail'){
        const ground=this.models.get('G')!;
        if(heightChanged)ground.selectWalls(next.tvWall,next.stairWall,next.southTv,next.centralTv,next.openWest,selected(next.styles,'stairs','G')?.rail??next.railing,next.tvHeight);
        else if(changed[0]==='southSetback')ground.seating?.select(next.southSetback,selected(next.styles,'seating','G')?.chair??next.chairs);
        else if(glazingChanged||changed[0]==='worktopWindow'){
          ground.gardenWall?.select(next.glazing,next.worktopWindow,next);
          this.updateDoors();
        }
        else if(changed[0]==='stools'||changed[0]==='eastOffset')ground.kitchen?.select(this.state);
        this.picker.invalidate();
        this.renderer.shadowMap.needsUpdate=true;
      }
      this.deferLighting();
    }else this.visibility();
    this.emit();this.drawSoon();
    return true;
  }
  private deferLighting(){
    // Show shadows immediately, but capture reflections only after the slider or color picker settles.
    window.clearTimeout(this.finishRefresh);
    this.finishRefresh=window.setTimeout(()=>{this.refreshLighting();this.drawSoon();},160);
  }
  private placeSun(){
    const {solar,light}=this.state,late=light==='late',night=light==='night';
    if(solar){
      // Keep the plot near the middle of the shadow camera's depth range.
      const {x,y,z}=solar.direction;
      this.sun.position.set(x,y,z).multiplyScalar(36);
      this.sun.intensity=3.30*T.MathUtils.clamp(solar.elevation/12,0,1);
    }else{
      if(night)this.sun.position.set(14,24,-16);
      else this.sun.position.set(late?-22:-11,late?10:21,late?-21:-23);
      this.sun.intensity=night?.34:late?3.4:3.30;
    }
    this.sun.position.add(this.sun.target.position);this.sun.updateMatrixWorld();
    this.renderer.shadowMap.needsUpdate=true;
  }
  private applyLight(){
    const late=this.state.light==='late',night=this.state.light==='night';
    setSiteNight(this.realSite,night);
    this.street.setNight(night);
    this.sun.color.set(night?0x9ebfff:late?0xffc487:0xffebd0);
    this.placeSun();
    this.hemi.color.set(night?0xb0caff:late?0xf9dac2:0xeef3ff);
    this.hemi.groundColor.set(night?0x988881:late?0xaa7959:0xc2aa8d);this.hemi.intensity=night?.18:late?.31:.41;
    this.scene.environment=night?this.nightEnvironment.texture:this.environment.texture;
    this.scene.environmentIntensity=night?.64:late?.56:.69;
    this.scene.backgroundRotation.y=late?-1.40:-.86;this.scene.environmentRotation.copy(this.scene.backgroundRotation);
    this.scene.fog=new T.FogExp2(night?0x223553:late?0xeed3b7:0xd9e1d9);
    this.renderer.toneMappingExposure=night?1.16:late?1.07:1.06;
  }
  private lightRooms(){
    const night=this.state.light==='night',late=this.state.light==='late';
    const l=this.rooms[this.state.mode==='house'?'G':this.state.id],lit=this.state.mode==='walk'||night;
    const plan=this.lighting.get(l)!,[ox,oy]=l.offset;
    // Keep the shader light count bounded as rooms change.
    const distance=({at:[x,y]}:{at:Pt})=>(this.pose.x-ox-x)**2+(this.pose.y-oy-y)**2;
    const spots=[...plan.spots].sort((a,b)=>distance(a)-distance(b));
    const washDistance=(s:typeof plan.washes[number])=>{
      if(s.source!=='perimeter')return distance(s);
      const dx=Math.abs(this.pose.x-ox-s.at[0]),dy=Math.abs(this.pose.y-oy-s.at[1]);
      return s.angle?dx**2+Math.max(0,dy-s.length/2)**2:dy**2+Math.max(0,dx-s.length/2)**2;
    };
    const ranked=[...plan.washes].sort((a,b)=>washDistance(a)-washDistance(b));
    // Keep at least two of the existing room lights when standing in a corner.
    const cove=ranked.find(s=>s.source==='perimeter');
    const washes=ranked.filter(s=>s.source!=='perimeter'||s===cove);
    const trees=this.night.update(night,this.state.mode,this.pose,this.seatHeight);
    this.pool.lampPower.value=night&&this.state.mode!=='cutaway'?1:0;
    this.lamps.forEach((v,i)=>{
      const tree=trees[i];
      if(tree){
        v.position.set(tree.u,.136,-tree.v);
        v.target.position.set(tree.x,tree.h*.72,-tree.y);v.target.updateMatrixWorld();
        v.color.set(0xffd099);v.angle=.71;v.distance=tree.h+1.2;v.intensity=12;return;
      }
      const s=spots[i-trees.length];
      if(!lit||!s){v.intensity=0;return;}
      v.position.set(s.at[0]+ox,l.ffl+(s.mount??l.clear)-.043,-s.at[1]-oy);
      v.target.position.set(s.aim[0]+ox,l.ffl+s.height,-s.aim[1]-oy);v.target.updateMatrixWorld();
      v.color.set(night?0xffc792:late?0xffcf9e:0xffe8d1);v.angle=s.height?.56:night?.86:.75;v.distance=5.7;
      v.intensity=s.intensity*(night?1.85:late?1.48:1);
    });
    const tv=this.tvs.lamp(l.id,this.pose.x,this.pose.y);
    this.washes.forEach((v,i)=>{
      v.userData.television=!!tv&&i===this.washes.length-1;
      if(v.userData.television){
        v.width=tv!.w;v.height=tv!.h;v.position.copy(tv!.at);v.rotation.set(0,tv!.yaw+Math.PI,0,'YXZ');
        v.color.copy(this.tvs.glow);v.intensity=night?3.4:2.2;return;
      }
      const s=washes[i];
      if(!lit||!s){v.intensity=0;return;}
      const fire=s.source==='hearth',strip=s.source==='perimeter';
      v.width=s.length;v.height=fire?.16:strip?.014:s.source==='globe'?s.length:.045;
      v.position.set(s.at[0]+ox,l.ffl+s.height,-s.at[1]-oy);
      v.rotation.set(fire?0:strip?Math.PI/2:-Math.PI/2,T.MathUtils.degToRad(s.angle)+(fire?Math.PI:0),0,'YXZ');
      v.color.set(fire?0xff802f:strip?0xffc78e:night?0xffbd80:late?0xffcd95:0xffe0b8);
      v.intensity=(fire?1.9:strip?24:s.source==='niche'?6.8:13)*(night?1.75:late?1.35:1);
    });
    for(const o of [...this.lamps,...this.washes,this.sun,this.sun.target])o.updateMatrixWorld();
  }
  private refreshLighting(){
    // Move the existing high-resolution shadow map with the occupied wing.
    // Translate the target and sun together so the light direction never changes.
    const z=this.street.group.visible&&this.pose.y<6.92?9:-11;
    if(this.sun.target.position.z!==z){
      this.sun.position.z+=z-this.sun.target.position.z;this.sun.target.position.z=z;
      this.renderer.shadowMap.needsUpdate=true;
    }
    window.clearTimeout(this.finishRefresh);this.finishRefresh=undefined;
    this.lightRooms();
    this.reality?.update(Object.values(this.rooms),this.state);
    if(!this.preparing)this.captureRoom();
  }
  private captureRoom(){
    const l=this.rooms[this.state.id];this.lastLightAt=[this.pose.x,this.pose.y];
    this.roomLight.update(l,this.pose.x-l.offset[0],this.pose.y-l.offset[1],this.state.light,this.state.mode==='walk',this.fast,this.state.glazing,this.state,this.state.projection!=='up');
  }
  /** Draw one more side of the room's reflection. */
  private probe(){
    const visitor=this.person.group,visible=visitor.visible,{mirrorReady}=this.pool,ready=mirrorReady.value;
    const draw=()=>this.roomLight.step(this.stage.scene);
    // The mirror images were made for the visitor's eyes, not for the middle of the room.
    visitor.visible=false;mirrorReady.value=0;
    try{
      this.stage.sync();
      if(this.reality)this.reality.plainly(draw);else draw();
    }finally{visitor.visible=visible;mirrorReady.value=ready;}
  }
  private advanceCinema(now:number){
    if(!this.cinema||!this.state.cinemaBusy)return;
    this.cinema.advance(this.state.projection,Math.max(0,now-this.cinemaTime)/1000);
    this.cinemaTime=now;
    this.picker.invalidate();this.stage.invalidate();this.shadowsDue=true;
    if(this.cinema.settled(this.state.projection)){
      this.state.cinemaBusy=false;
      this.roomLight.invalidate();this.refreshLighting();this.emit();
    }
  }
  private visibility(){
    this.stage.invalidate();
    const id=this.state.id,m=this.state.mode;
    if(m!=='walk')this.person.group.visible=false;
    if(this.state.cabinet&&(m==='house'||this.state.cabinet.level!==id))this.resetCabinets(m!=='house');
    const ground=this.models.get('G')!;
    ground.gardenWall?.select(this.state.glazing,this.state.worktopWindow,this.state);
    ground.kitchen?.select(this.state);
    ground.arrange(this.state);
    const {styles,chairs,railing}=this.state;
    ground.seating?.select(this.state.southSetback,selected(styles,'seating','G')?.chair??chairs);
    this.updateDoors();
    const night=this.state.light==='night';
    this.scene.background=m==='walk'?(night?this.night.sky:this.state.site==='real'?this.siteSky:this.sky):new T.Color(night?0x111b30:0xe4e0d8);
    this.scene.backgroundIntensity=night||this.state.site==='real'?1:this.state.light==='late'?1.1:1.43;
    for(const l of levels){
      const a=this.models.get(l.id)!;a.group.visible=m!=='cutaway'||id===l.id;
      a.armchairs?.select(selected(styles,'seating',l.id)?.chair??chairs);
      const flight=selected(styles,'stairs',l.id),arrival=selected(styles,'stairs',l.id==='A'?'F':l.id==='F'?'G':'B');
      a.selectWalls(this.state.tvWall,this.state.stairWall,this.state.southTv,this.state.centralTv,this.state.openWest,flight?.rail??railing,this.state.tvHeight);
      a.selectOffice(this.state.office,selected(styles,'stairs','G')?.rail??railing);
      a.landing?.select(arrival?.rail??railing);
      a.ceiling.visible=m!=='cutaway';a.cut.visible=m==='cutaway'&&!this.wallView;a.full.visible=!a.cut.visible;
      const acrossVoid=this.state.office==='bridge'&&((id==='F'&&l.id==='G')||(id==='G'&&l.id==='F'));
      a.furniture.visible=m==='house'?l.id!=='B':id===l.id || (m==='walk'&&(acrossVoid||Math.abs(this.pose.h-l.ffl)<2.06));
    }
    for(const q of this.steps){
      q.full.group.visible=m!=='cutaway'||q.s.upper===id;
      q.cut.group.visible=m==='cutaway'&&q.s.lower===id;
      const flight=selected(styles,'stairs',q.s.lower);
      q.full.select?.(flight?.construction??this.state.stairs,flight?.rail??railing);
      q.cut.select?.(flight?.construction??this.state.stairs,flight?.rail??railing);
    }
    const real=this.state.site==='real';
    this.landscape.hedge.visible=real&&!!this.reality&&m==='walk';
    this.landscape.site.visible=m!=='cutaway';this.landscape.context.visible=m==='walk';
    this.landscape.water.visible=m!=='cutaway'||id==='G';
    this.landscape.court.group.visible=m!=='cutaway'||id==='G';
    this.landscape.court.plants.visible=m!=='cutaway';
    this.landscape.boundary.visible=m!=='cutaway'&&!real;this.realSite.visible=m!=='cutaway'&&real;
    this.landscape.neighbours.visible=m==='walk'&&!real;
    this.street.group.visible=m==='walk'&&real;
    this.landscape.studio.visible=m==='house';
    if(this.yard){
      this.yard.group.visible=m!=='cutaway'||id==='G';
      this.yard.plants.group.visible=m!=='cutaway';
    }
    ground.openPergola(m==='cutaway'||m==='house'&&this.state.spot===gardenAbove.name);
    const {garden:hedges,wells}=this.green;
    if(hedges){hedges.group.visible=m!=='cutaway'||id==='G';hedges.plants.visible=m!=='cutaway';}
    if(wells)wells.group.visible=m!=='cutaway';
    if(this.scene.fog instanceof T.FogExp2)this.scene.fog.density=real?.005:.0085;
    this.showScreens();
    this.picker.invalidate();
    this.renderer.shadowMap.needsUpdate=true;this.refreshLighting();
  }
  private updateDoors(){
    const near=this.state.office==='office'&&this.state.mode==='walk'&&atOffice(this.pose),moved:T.Object3D[]=[];
    const {court}=this.landscape;
    if(court.gate&&court.position(this.state.mode==='walk'&&this.state.id==='G',this.pose.x,this.pose.y))moved.push(court.gate);
    if(!near)this.officeHeld=undefined;
    this.state.officeOpen=null;
    for(const [id,model] of this.models){
      const [x,y]=byId[id].offset,here=this.state.mode==='walk'&&this.state.id===id,u=this.pose.x-x,v=this.pose.y-y;
      for(const panel of model.southPanels)if(panel.position(here,u,v))moved.push(panel.slider);
      if(model.gardenWall?.position(here,u,v))moved.push(model.gardenWall.slider!);
      positionDoors(model.doors,here,u,v,this.officeHeld,moved);
      if(near&&id==='F'){
        const pivot=model.doors.find(d=>d.kind==='belgian')!.pivots[0];
        this.state.officeOpen=pivot.mesh.rotation.y!==pivot.closed;
      }
    }
    if(moved.length){this.stage.moved(...moved);this.shadowsDue=true;}
    return moved.length>0;
  }
  private applyView(){
    this.visibility();const m=this.state.mode,l=this.rooms[this.state.id];this.orbit.enabled=m!=='walk'&&!this.disabled;
    const mark=l.stops.find(s=>s.name===this.state.spot),stop=mark&&livingStop(l,mark,this.state);
    this.minHorizontalFov=stop?.minHorizontalFov??0;
    this.minVerticalFov=stop?.minVerticalFov??57;
    this.project();
    if(m==='walk'){this.walkCamera();}
    else{
      const whole=m==='house',roof=whole&&stop===roofView,canopy=whole&&mark===pergolaAbove;
      const parking=!whole&&stop===parkingAbove,seating=!whole&&stop?.name===livingAbove,yard=whole&&stop!==undefined&&mark===gardenAbove;
      const target=parking||seating||yard?new T.Vector3(stop.look[0],yard?0:.30,-stop.look[1]):canopy?new T.Vector3(6,1.8,-17.8):roof?new T.Vector3(5.47,l.ffl+1.63,-8.32):
        new T.Vector3(whole?7:6.25,whole?3.25:l.ffl+.4,whole?-10:-(l.offset[1]+(l.id==='A'?5.7:8.1)));
      const factor=parking?1:Math.max(1,(canopy?1.22:roof||yard?1.17:1.04)/Math.max(.4,this.camera.aspect));
      const offset=parking?new T.Vector3(0,17.6,5.5):yard?new T.Vector3(0,19.6,1.2):seating?new T.Vector3(0,l.central?10.4:stop.look[0]>6?6.55:9.15,.67):
        canopy?new T.Vector3(4.2,8.8,-11):roof?new T.Vector3(7.95,9.28,16):whole?new T.Vector3(22,20,-35):new T.Vector3(11,17,14);
      this.orbit.target.copy(target);this.camera.position.copy(target).add(offset.multiplyScalar(factor));
      this.orbitDistance=this.orbit.getDistance();this.state.zoom=100;
      this.state.minZoom=100*this.orbitDistance/this.orbit.maxDistance;
      this.state.maxZoom=100*this.orbitDistance/this.orbit.minDistance;
      this.camera.lookAt(target);this.orbit.update();
    }
    this.emit();this.drawSoon();
  }
  private walkCamera(dt=0){
    const s=this.state,{person,pose,following,camera}=this;
    if(following!==this.chasing){this.chasing=following;this.project();}
    if(following)this.embody();else this.embodied=false;
    const shown=following&&this.chase.place(camera,this.picker,person.focus,s.yaw,this.pitch,s.personHeight,s.zoom,dt);
    if(!shown){
      // Lying down, his eyes are on the pillow and not above his hips.
      const bunk=s.lying?this.seatedAt?.perch.bunk:undefined,up=bunk?.47*s.personHeight/100:0,turn=bunk?.yaw??0;
      camera.position.set(pose.x+Math.sin(turn)*up,this.eye,-pose.y+Math.cos(turn)*up);camera.rotation.set(this.pitch,s.yaw,0,'YXZ');
    }
    person.group.visible=shown;
  }
  /** Put him where the visitor is, unless he is already there or on his way. */
  private embody(){
    if(this.embodied)return;
    const {person,pose,state:s}=this,at=this.seatedAt;
    this.embodied=true;this.chase.cut();
    person.appear(pose.x,pose.y,pose.h,s.yaw,s.personHeight);
    if(at){person.sit(at.perch);person.settle();if(s.lying){person.recline();person.settle();}}
    person.advance(0,0,undefined,this.sole,pose.h);
  }
  private sole=(x:number,y:number,h:number)=>footing(x,y,h,this.limits);
  /** His shadow is drawn again while he moves in the sun, and once more when he has left it. */
  private castShade(now:number,moved:boolean){
    const {shade}=this,here=this.person.group.visible,{lit}=shade;
    if(here!==shade.here||here&&moved&&now-shade.at>110){shade.at=now;shade.lit=here&&this.sunlit();}
    if(here!==shade.here&&(lit||shade.lit)||shade.lit!==lit||moved&&shade.lit)this.shadowsDue=true;
    shade.here=here;
  }
  private sunlit(){
    const {crown,group}=this.person,sun=this.sun.position.clone().sub(this.sun.target.position).normalize(),at=new T.Vector3();
    return [.05,.45,.8].some(t=>{
      at.copy(crown).lerp(group.position,t);
      // Window panes let the sun through.
      for(let n=0;n<4;n++){
        const hit=this.picker.cast(at,sun,this.camera,.12,60);
        if(!hit)return true;
        const m=(hit.object as T.Mesh).material as T.Material;
        if(!m.transparent)return false;
        at.copy(hit.point).addScaledVector(sun,.02);
      }
      return false;
    });
  }
  /** Something in view lives: a person who has not come to rest, or a television. */
  private acting(now:number){
    if(this.disabled||document.hidden)return false;
    if(this.stirs&&this.person.group.visible)return true;
    if(!this.tvs.playing)return false;
    const {seen,waiting}=this.watched.poll(now);
    return seen||waiting;
  }
  private wake(){if(this.alive&&!this.raf)this.raf=requestAnimationFrame(this.tick);}
  /** The house looks different now: a wall, a finish, a light, what is visible. */
  private drawSoon(){this.stage.invalidate();this.dirty=true;this.wake();}
  /** Only the camera has moved. */
  private drawMotion(){this.looking=true;this.wake();}
  private markSoon(){if(!this.alive)return;this.overlayDirty=true;if(!this.raf)this.raf=requestAnimationFrame(this.tick);}
  /** Leaves, grass and water keep moving only while the visitor can see them. */
  setBreeze(on:boolean){
    if(this.state.breeze===on)return;
    this.state.breeze=on;rememberBreeze(on);this.glimpse.wake();
    this.emit();this.wake();
  }
  private airing(now:number){
    if(!this.state.breeze||this.disabled||document.hidden)return false;
    const {seen,waiting}=this.glimpse.poll(now);
    return seen||waiting;
  }
  private air(dt:number,moving:boolean){
    // Keep the clock small, so the shaders' sines stay exact during a long visit.
    breeze.time.value=(breeze.time.value+dt)%7200;
    if(this.pools.length)this.ripples?.update(this.renderer,breeze.time.value);
    // Shadows of the leaves move too, at half the rate. Nobody misses that in the middle of a walk.
    if(this.yard&&!moving&&this.pace.ease===0&&++this.airs%2===0)this.shadowsDue=true;
  }
  /** Walk and turn by the keys and the pad. */
  private stroll(dt:number){
    const k=(s:string)=>this.pressed.has(s)?1:0,{pulse}=this;
    const forward=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')+this.joy[1],side=k('KeyD')-k('KeyA')+this.joy[0];
    if(this.disabled)pulse.fill(0);
    const {following,person}=this,run=!!(k('ShiftLeft')||k('ShiftRight'));
    if((forward||side)&&!(following&&person.busy))this.stand(true);
    // Pick up speed and come to rest within a tenth of a second.
    const pace=(following?person.pace(run):run?3.4:1.9)/Math.max(1,Math.hypot(forward,side)),ease=1-Math.exp(-dt*(following?10:22));
    [side*pace,forward*pace,(k('ArrowLeft')-k('ArrowRight'))*1.72].forEach((want,i)=>{
      if(this.disabled)return;
      pulse[i]+=(want-pulse[i])*ease;
      if(!want&&Math.abs(pulse[i])<.02)pulse[i]=0;
    });
    const [across,ahead,turn]=pulse;
    if(turn)this.swing=undefined;
    if(this.swing!==undefined){
      const left=Math.atan2(Math.sin(this.swing-this.state.yaw),Math.cos(this.swing-this.state.yaw));
      this.state.yaw+=left*(1-Math.exp(-dt*2.6));
      if(Math.abs(left)<.01)this.swing=undefined;
    }
    this.state.yaw+=turn*dt;
    let travel=0,toward:number|undefined;
    if((across||ahead)&&!this.seatedAt&&!(following&&person.busy)){
      const {x,y}=this.pose;
      let a=this.state.yaw;
      if(following&&Math.hypot(across,ahead)>.12){
        // He turns towards the way he goes, and only then walks at full pace.
        toward=a-Math.atan2(across,ahead);
        const off=Math.cos(toward-person.heading),share=T.MathUtils.clamp(.2+.8*off,.08,1);
        dt*=share;
      }
      this.pose=move(this.pose,(-Math.sin(a)*ahead+Math.cos(a)*across)*dt,(Math.cos(a)*ahead+Math.sin(a)*across)*dt,
        this.officeHeld===false?closedOffice:undefined,this.limits);
      travel=Math.hypot(this.pose.x-x,this.pose.y-y);
      this.updateDoors();
      if(this.pose.id!==this.state.id){this.state.tree=null;this.state.id=this.pose.id;this.state.spot='Stair landing';this.visibility();this.emit();}
      else{
        const l=this.rooms[this.state.id],stop=l.stops.find(s=>s.name===this.state.spot);
        if(stop){
          const {pos}=livingStop(l,stop,this.state);
          if(Math.hypot(this.pose.x-l.offset[0]-pos[0],this.pose.y-l.offset[1]-pos[1])>.85)this.state.spot='Free walk';
        }
        if(Math.hypot(this.pose.x-this.lastLightAt[0],this.pose.y-this.lastLightAt[1])>2.2)this.refreshLighting();
      }
    }
    return {going:!!(across||ahead||turn||this.swing!==undefined),travel,toward};
  }
  private tick=(now:number)=>{
    this.raf=0;if(this.preparing)return;
    const started=performance.now(),airing=this.airing(now),acting=this.acting(now),busy=this.dirty||this.overlayDirty||this.looking||this.engaged;
    const settling=()=>!airing&&!acting&&this.finder.calm<enough;
    // About thirty frames a second are enough for leaves and water when nothing else moves.
    if((airing||acting)&&!busy&&now-this.time<30){this.wake();return;}
    const interval=now-this.time,dt=interval>250?1/60:Math.min(.085,Math.max(.004,interval/1000));this.time=now;
    this.advanceCinema(now);
    let active=this.looking;this.looking=false;
    const alive=this.advanceCabinet(dt)||this.state.cinemaBusy;
    if(this.state.mode==='walk'){
      const {going,travel,toward}=this.stroll(dt);active||=going;
      const want=this.pose.h+this.seatHeight;this.eye+=(want-this.eye)*(1-Math.exp(-dt*17));
      if(Math.abs(want-this.eye)>.003)active=true;
      else this.eye=want;
      this.stirs=false;
      if(this.following){
        this.embody();
        const {person,pose}=this;
        if(!this.seatedAt&&!person.busy)person.place(pose.x,pose.y,pose.h,this.state.personHeight);
        person.gaze(this.state.yaw,this.pitch);
        if(active)person.wake();
        this.stirs=person.advance(dt,travel,toward,this.sole,pose.h);
        active||=person.moving;
      }
      this.walkCamera(dt);
      this.castShade(now,this.following&&this.person.moving);
    }
    if(active)this.lastMove=now;
    // A slow hand pauses between two movements of the mouse. Keep the same frame size until it rests.
    const moving=now-this.lastMove<160;
    active||=alive;
    if((busy||active)&&(now-this.announceTime>74||!active)){this.emit();this.announceTime=now;}
    const gpu=this.watch.read(this.pace.share);
    if(gpu!==undefined&&!moving)this.pace.guess(gpu);
    if(this.engaged&&moving){
      const {ease}=this.pace;
      this.pace.frame(interval,gpu,this.worked);
      if(this.pace.ease!==ease)this.resize();
    }else if(moving)this.pace.rest();
    if(this.tvs.playing)this.tvs.play(dt);
    const changed=this.dirty||alive||this.person.group.visible&&active;
    if(changed||active||airing||acting||settling()||this.shadowsDue||this.roomLight.pending)this.frame(dt,{moving,airing,acting,changed});
    if(this.dirty||active||this.overlayDirty){this.overlayDirty=false;this.annotate();}
    this.dirty=false;this.engaged=active||moving;
    this.worked=performance.now()-started;
    // Asked again: the frame just drawn may have been the first of a new picture.
    if(this.engaged||settling()||this.shadowsDue||this.roomLight.pending||this.state.breeze&&this.airing(now)||this.acting(now))this.wake();
  };
  private frame(dt:number,{moving,airing,acting,changed}:{moving:boolean;airing:boolean;acting:boolean;changed:boolean}){
    // Another light or finish starts a new picture. A chair on the move, or a slider, goes on from the one before.
    if(this.dirty){
      if(!moving&&this.time-this.lastChange>250)this.finder.cut();
      this.lastChange=this.time;
    }
    // At rest there is time for larger frames, and leaves need only half as many of them. On a slow card they must not delay the next step.
    const share=Math.min(1,this.pace.share*(moving||this.fast?1:airing||acting?1.25:1.7)),{shadowMap}=this.renderer;
    this.watch.start(share);
    try{
      if(airing)this.air(dt,moving);
      for(const v of this.washes)if(v.userData.television)v.color.copy(this.tvs.glow);
      this.tendTrees();
      // A swinging door redraws its shadow in every other frame, and once more when it stops.
      if(this.shadowsDue&&(!moving||++this.shadowAge%2===0)){shadowMap.needsUpdate=true;this.shadowsDue=false;changed=true;}
      if(shadowMap.needsUpdate)changed=true;
      // On the move, one side of the room in each frame. At rest all of it, or its reflections would visibly come later.
      if(this.roomLight.pending){
        do this.probe();while(!moving&&this.roomLight.pending);
        changed=true;
      }
      this.glimpse.look(this.state.breeze?this.camera:undefined);
      this.watched.look(this.tvs.playing?this.camera:undefined);
      this.picture(share,{moving,airing,changed,acting});
      this.glimpse.look(undefined);this.watched.look(undefined);
    }finally{this.watch.stop();}
  }
  async dispose(){
    window.clearTimeout(this.finishRefresh);window.clearTimeout(this.publishTimer);window.clearTimeout(this.chore);window.clearTimeout(this.pointing);this.picker.dispose();
    this.alive=false;cancelAnimationFrame(this.raf);this.events.abort();this.ro.disconnect();this.orbit.dispose();
    // Shaders may still be on their way. Waiting for them ends together with `alive`.
    if(this.preparing)await Promise.allSettled([this.ready]);
    this.reality?.dispose();
    const geometries=new Set<T.BufferGeometry>(),materials=new Set([...this.privacyMaterials,...Object.values(this.yardPaint),this.ivy]),textures=new Set(this.terrace.maps.values());
    this.stylePaints.collect(materials,textures);
    this.scene.traverse(obj=>{if(obj instanceof T.Mesh){geometries.add(obj.geometry);for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m);}});
    for(const g of geometries)g.dispose();for(const m of materials){for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);m.dispose();}
    for(const t of textures)t.dispose();this.sky.dispose();this.siteSky.dispose();this.night.dispose();this.nursery.dispose();this.ripples?.dispose();this.tvs.dispose();this.poolMirror.dispose();this.environment.dispose();this.nightEnvironment.dispose();
    this.sun.shadow.dispose();this.roomLight.dispose();this.stage.dispose();this.finder.dispose();this.watch.dispose();this.renderer.dispose();
  }
}
