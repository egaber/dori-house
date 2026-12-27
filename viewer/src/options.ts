import { H, V, dim, door, entrance, fitted, item, rect, stop, win } from './plan';
import type { Item,Level,Wall } from './plan';
import { readDesign } from './gardenDesign';
import type { Projection } from './cinemaDesign';
import { readEntry,readHeights } from './homeDesign';
import { defaultLiving,readLiving } from './living';
import { centralViews,isCentralPlan,readTvHeight,tvHeightRange } from './centralDesign';
import { readPergola } from './pergolaDesign';
import { readLighting } from './solar';
import { readFrontDoor } from './frontDoor';
import { eastDoorAt,eastKitchenView,eastRun,readEastKitchen,worktopSpan,worktopView } from './eastKitchen';
import { readNorthDining } from './northDining';
import { defaultParking,readParking } from './parking';
import { readStyles } from './designLibrary';
import { defaultYard,gardenOverview,readYard } from './yardPlans';
import { readStones } from './stones';
import { parkingAbove,parkingApproach,southPorch } from './south';
import { roofStyle } from './roofFloor';
import type { RailFinish } from './materials';
import { basementAccess,gardenDivider,gardenReturnWall,stairSide,welcomeWall } from './stairAccess';
import { basementTop,core,coreDivider,shaftWall,understairPanel,westPartition,westStairView } from './switchback';
import { sketchViews } from './sketchStudy';
import { noEdits,readModelEdits } from './structure';
import { mainPlan,options,selectedPlan,selection } from './plans';
export { mainPlan,options,planChoices,selectedPlan } from './plans';

export const lightLabels={day:'Daylight',late:'Golden hour',night:'Night'};
export type Light=keyof typeof lightLabels;
export const initialLight=readLighting(selection);
// Structural edits from the plan editor (walls, openings, fittings, stairs, floors).
const modelParam=readModelEdits(selection.get('model'));
export const initialModelEdits=modelParam??noEdits;
export const modelUnreadable=modelParam===null;
export const sketch=selectedPlan.id==='sketch';
export const northTv=selectedPlan.id==='north-tv';
export const central=isCentralPlan(selectedPlan.id);
export const referencePlan='sheet' in selectedPlan?selectedPlan:sketch?options[4]:options[0];
// The 16 Dec drawing keeps the placement core and L-stair, not the comparison sheets' switchback.
export const activePlan=referencePlan.id==='north-tv'?options[0]:referencePlan;
const east=selectedPlan.id==='east';
export const switchbackPlan=activePlan.id!=='placement'&&!mainPlan;
export const parkingUnreadable=mainPlan&&readParking(selection.get('parking'))===null;
export const stylesUnreadable=readStyles(selection)===null;
export const stonesUnreadable=readStones(selection)===null;
export const yardUnreadable=mainPlan&&readYard(selection.get('garden'))===null;
export function designSettings(params:URLSearchParams){
  const doorDesign=readFrontDoor(params);
  return {...readDesign(params,selectedPlan.id),...readEntry(params),...readHeights(params),...readPergola(params,selectedPlan.id),...doorDesign,
    ...readEastKitchen(params,east,doorDesign),openWest:switchbackPlan&&params.get('westWall')==='off',
    ...(central||sketch||mainPlan?defaultLiving:readLiving(params)),...readNorthDining(params,selectedPlan.id),
    styles:readStyles(params)??{},stones:readStones(params)??{},parking:mainPlan?readParking(params.get('parking'))??defaultParking:defaultParking,
    yard:mainPlan?readYard(params.get('garden'))??defaultYard:defaultYard,
    centralTv:northTv||central&&params.get('centralTv')==='on',tvHeight:central?readTvHeight(params):tvHeightRange.max};
}
export const initialDesign=designSettings(selection);
export const startCentralView=central?Object.entries(centralViews).find(([id])=>id===selection.get('view'))?.[1]:undefined;
export const comparisonViews={...(mainPlan?{garden:gardenOverview,parking:parkingAbove,'parking-entrance':parkingApproach,'south-porch':southPorch}:{}),
  ...(east?{'east-kitchen':eastKitchenView,'worktop-window':worktopView}:{}),
  ...(sketch?sketchViews:switchbackPlan?{'west-stair':westStairView}:{})};
export const startComparison=Object.entries(comparisonViews).find(([id])=>id===selection.get('view'))?.[1];
export const initialProjection:Projection=selectedPlan.id!=='cinema'?'up':
  selection.get('projector')==='on'?'on':selection.get('screen')==='down'?'down':'up';
export const startCinemaSeat=selectedPlan.id==='cinema'&&selection.get('view')==='sofa';
export const startSouth=selection.get('wing')==='south';
export const startTerrace=selection.get('view')==='terrace';
export const initialRoofFloor=roofStyle(selection.get('roofFloor')).id;
export type OfficeLayout='office'|'bridge';
export const initialOffice:OfficeLayout=selection.get('office')==='bridge'?'bridge':'office';
export function readRailFinish(value:string|null):RailFinish{
  const rgb=value?.match(/^#?([0-9a-f]{6})$/i);
  return rgb?`#${rgb[1].toLowerCase()}`:value==='white'?'white':'black';
}
export const initialRail=readRailFinish(selection.get('railColor')??selection.get('mesh'));
export type StairStyle='original'|'steel';
export type Railing='mesh'|'bars'|'glass'|'iron'|'slats';
export const initialStairs:StairStyle=selection.get('stairs')==='steel'?'steel':'original';
const railing=selection.get('railing');
export const initialRailing:Railing=railing==='glass'||railing==='bars'||railing==='iron'||railing==='slats'?railing:'mesh';
export const initialChairs=selection.get('chairs')==='sling'?'sling':'upholstered';
export type TvWall='original'|'stone'|'concrete';
export type StairWall='plaster'|'concrete';
const tvWall=selection.get('tvWall');
export const initialTvWall:TvWall=tvWall==='stone'||tvWall==='concrete'?tvWall:'original';
const southTv=selection.get('southTv');
export const initialSouthTv:TvWall=southTv==='stone'||southTv==='original'?southTv:'concrete';
export const initialStairWall:StairWall=selection.get('stairWall')==='concrete'?'concrete':'plaster';

// Ground-floor fit-outs in the common placement model's coordinate system. The
// four comparison sheets also replace the garden L-stair with the switchback core.
export function arrange(g:Level,id:typeof options[number]['id'],upper?:{B:Level;F:Level;A:Level}){
  if(id==='placement')return;
  const east=id==='east',north=id==='north',living=id==='living';
  // The core needs no open basement return: drop its end cabinet and refit one to the flight.
  // Keep the braided rug at the welcome bench; the living sheet also keeps the placement
  // living room in the garden corner.
  const cabinet=basementAccess.endCabinet,roomDoor=welcomeWall.gaps[0];
  const lounge=(i:Item)=>living&&i.x>7&&['rug','sofa','entryArmchair','coffee','media','lamp'].includes(i.k);
  g.items=g.items.filter(i=>(i.y<11.2||lounge(i)||i.k==='rug'&&i.style===2) && i.k!=='fridge' && i!==cabinet)
    // Keep the TV wall clear of this sheet's corner side door.
    .map(i=>living&&i.k==='media'?{...i,y:13.70}:i);
  g.items.push(item('closet',(core.east+roomDoor.at)/2,cabinet.y,roomDoor.at-core.east,cabinet.d,180,1));
  g.walls=g.walls.map(w=>w===gardenDivider?coreDivider:w);
  const facade=g.walls.find(w=>w.line===16.05)!;
  const side=g.walls.find(w=>w.line===11.86)!;
  // The placement vitrines stay. A worktop window rises from just above the
  // counter to the ceiling as a black steel, French-paned light.
  const sill=1.00,kitchenWindow=(wid:string,at:number,w:number)=>({...win(wid,at,w,g.clear-sill,sill),muntins:true});
  side.gaps=[side.gaps[0],entrance('G11',east?eastDoorAt:north?11.18:14.82)];
  if(living){
    facade.gaps=[win('G01',.94,3,2.8),win('G02',4.48,3,2.8,undefined,true),win('G03',8.02,3,2.8)];
    g.items.push(
      fitted({k:'kitchen',fit:'appliance-wall'},.53,13.35,5.13,.60,90),
      fitted({k:'fridge',fit:'tower'},.53,10.37,.80,.60,90),
      fitted({k:'island',fit:'oak'},2.61,12.44,2.55,1.20,90));
  }else{
    facade.gaps=[win('G01',.94,3,2.8),win('G02',4.48,east?1.95:3,2.8,undefined,true)];
    if(east){
      g.eastKitchen=true;
      facade.gaps.push(kitchenWindow(worktopSpan.id,worktopSpan.at,worktopSpan.min/100));
      g.items.push(eastRun,fitted({k:'island',fit:'oak'},9.35,13.62,2.91,1,0));
    }else{
      facade.gaps.push(win('G03',8.02,3,2.8));
      // The north sheet runs the worktop to the facade, clear of its side door.
      const run=north?fitted({k:'kitchen',fit:'window-run'},11.44,14.15,3.58,.60,-90):
        fitted({k:'kitchen',fit:'window-run'},11.44,13.09,3.25,.60,-90);
      const sink=run.y-run.w*.16;
      side.gaps.push(kitchenWindow('G12',sink-.725,1.45));
      g.items.push(run,fitted({k:'island',fit:'oak'},north?9.4:9.12,13.6,2.52,north?1.1:1.2,-90));
    }
    // The sofa backs onto the shaft wall, facing the TV wall.
    g.items.push(item('rug',2.2,11.72,3.78,3.57),item('sofa',4.17,12.10,2.64,.94,-90),
      item('coffee',2.2,11.68,1.1,.84),item('entryArmchair',1.32,10.05,.84,.82,180),
      item('entryArmchair',2.80,10.56,.84,.82,180),item('media',.36,11.78,2,.28,90,1),
      item('lamp',4.17,10.40,.40,.18,-135,1));
    // The north house's round oak table replaces the sheets' rectangular one; see northDining.ts.
    g.stops[0]=stop('Garden living',[4.94,14.34],[2.07,11.3],-.14);
    g.stops[2]=stop('Garden kitchen',east?[6.10,13.37]:[7.13,13.37],[10.6,14.02],-.11);
    g.stops[6]=east?stop('Garden entry closets',[7.68,12.36],[8.40,10.88],-.02,104,94):
      stop('Garden entry closets',[7.58,13.65],[8.66,10.88],-.02,88,82);
    g.stops[7]=stop('Welcome bench',[10.54,12.34],[11.07,10.88],-.26,72,87);
  }
  side.gaps.sort((a,b)=>a.at-b.at);
  if(!east&&!north)g.stops[9]=stop('Front door view',[11.53,15.38],[6.72,13.67]);
  g.stops=g.stops.filter(s=>s!==basementAccess.view);
  g.dims=g.dims.filter(d=>d!==basementAccess.projection);
  if(east)g.stops.push(eastKitchenView,worktopView);
  g.stops.push(westStairView);
  const face=(w:Wall,side:1|-1)=>w.line+side*w.t/2;
  g.walls.push(westPartition,shaftWall(core.east,face(gardenReturnWall,-1),core.south,face(welcomeWall,1),-1));
  g.notes='A switchback ("ח") stair rises from the basement to the attic in a 2.04 × 3.38 m shaft. The model replaces the middle wall with railings along the open 23 cm gap. The west wall on G can be replaced by a railing too. The west flight goes down and the east flight goes up. Tread counts and the landing depth are inferred, not printed dimensions.';
  if(!upper)return;
  const {B,F,A}=upper,y=A.offset[1],wall=(l:Level,x:number)=>l.walls.find(w=>w.axis==='y'&&w.line===x)!;
  const suite=wall(F,4.22),firstEast=wall(F,7.12),atticWest=wall(A,4.22),atticEast=wall(A,7.12);
  F.walls=F.walls.map(w=>w===firstEast?shaftWall(core.east,face(w,1),core.south,core.north,-1):w);
  F.walls.push(shaftWall(face(suite,1),core.west,core.south,suite.gaps[0].at,1));
  A.walls.push(shaftWall(face(atticWest,1),core.west,core.south-y,core.north-y,1),
    shaftWall(core.east,face(atticEast,-1),core.south-y,core.north-y,-1));
  switchbackBasement(B);
}

// The comparison sheets share one basement: the switchback descends in the shaft
// west of the washroom, with a bedroom suite, a second washroom off a corridor and
// the lightwell lounge around it. The apartment and the east bedroom stay put; the
// washroom between them moves onto the shaft line.
function switchbackBasement(B:Level){
  const at=(axis:Wall['axis'],line:number)=>B.walls.find(w=>w.axis===axis&&w.line===line)!;
  const lounge=at('y',3.70),bedroom=at('x',11.96),wc=at('y',6.15),divider=at('x',9.32);
  const bath=at('y',7.16),bathEast=at('y',8.55),bedSouth=at('x',12.08),laundry=at('x',12.85);
  const north=at('x',16.06),[b01,b02,b03]=north.gaps;
  const replaced=new Map<Wall,Wall|undefined>([[lounge,undefined],[bedroom,undefined],[wc,undefined],
    [divider,stairSide(H(9.32,divider.lo,core.east+.10,divider.t),1,core.west,core.east)],
    [bath,stairSide(V(core.east+.05,bath.lo,bath.hi,bath.t),-1,core.south,basementTop)],
    [bathEast,{...bathEast,line:8.22}],
    [bedSouth,{...bedSouth,lo:8.17,gaps:[door(8.35,.82)]}],
    [laundry,{...laundry,lo:core.east+.10,hi:8.17}],
    [north,{...north,gaps:[b01,{...b02,at:4.21},b03]}]]);
  B.walls=B.walls.flatMap(w=>replaced.has(w)?(replaced.get(w)??[]):[w]);
  B.walls.push(
    V(3.06,core.south,15.96,.10,[door(11.85,.76,-1)]),
    H(11.05,.20,core.west-.10,.12,[door(1.34,.68,-1),door(3.24,.70,-1)]),
    shaftWall(core.west-.10,core.west,core.south,basementTop,1),
    understairPanel(core.west-.10));
  const old=new Set(['sofa','media','coffee','bed','closet','toilet','vanity','art','lamp']);
  const kept=B.items.filter(i=>i.x>7.16||!old.has(i.k)&&i.k!=='rug');
  B.items=[...kept.map(i=>{
    // The washroom fittings follow their wall; the apartment lounge recentres in the wider bay.
    if(i.y>12.85&&i.x<8.55&&['shower','vanity','toilet'].includes(i.k))return {...i,x:i.x-.29,w:i.k==='shower'?1.15:i.w};
    if(i.y>9.4&&i.y<12&&['rug','sofa','coffee'].includes(i.k))return {...i,x:i.x-.38};
    return i;
  }),
    item('bed',1.25,14.10,1.60,2.03,90),item('nightstand',.41,15.12,.44,.40,90),item('nightstand',.41,13.08,.44,.40,90),
    item('rug',1.95,14.10,1.85,2.45),item('wallTv',3.01-.024,14.10,1.11,.048,-90),
    item('closet',.75,11.40,1.10,.58,180),item('closet',2.535,11.40,.95,.58,180),
    item('toilet',.56,10.52,.43,.65,90),item('vanity',1.69,9.65,1.0,.44,180),item('shower',2.615,10.20,.73,1.56),
    item('toilet',3.52,9.75,.43,.65,180),item('vanity',4.48,10.43,1.10,.44,-90),
    item('closet',4.435,11.70,1.18,.53,-90),
    item('sofa',3.55,14.40,2.20,.86,90,1),item('lamp',3.40,15.72,.38,.38),item('art',3.135,14.40,1.28,.045,90,1),
    item('rug',5.10,14.40,2.30,2.60),item('coffee',4.62,14.40,.80,.62,90),item('media',core.east-.11,14.40,2.0,.22,-90),
  ];
  B.wet=[rect(core.east+.10,12.85,8.17,15.96),rect(.20,9.42,3.01,10.99),rect(3.11,9.42,core.west-.10,10.99)];
  B.stops=[B.stops[0],
    stop('Lightwell lounge',[6.25,12.75],[3.55,15.30],-.10),stop('Lightwell bedroom',[2.50,12.25],[.80,14.60],-.12),
    stop('Foot of the stair',[5.85,14.55],[6.30,11.20],.10,80),...B.stops.slice(3)];
  B.dims=[dim('3.72 m lounge',[3.11,15.70],[core.east,15.70]),dim('4.76 m living bay',[core.east+.10,10.72],[11.70,10.72]),B.dims[2]];
  B.notes='The switchback continues down the shaft: two seven-tread flights turn on a full-width landing and reach the lounge 0.50 m inside the shaft; the store beneath the upper flight is closed. Around it are the bedroom with wardrobes and its en-suite, a second washroom off the corridor, a cupboard and the lightwell lounge. The apartment, the east bedroom and the lightwell follow the placement model, with the washroom wall on the shaft line. The dark perimeter is an unassigned shell.';
}
