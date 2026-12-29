import { H,V,win,door,entrance,rect as R,item as i,fitted,stop,dim,site,externalWell,rearWell,placedPoint,wardrobeDepth,wardrobeFront,glassRail,groundClearCm } from './plan';
import type { Id, Level } from './plan';
import { basementAccess,gardenDivider,gardenReturnWall,welcomeWall,stairSide,mainGardenLip } from './stairAccess';
import { core,crossCore } from './switchback';
import { activePlan,arrange,central,initialModelEdits,mainPlan,northTv,selectedPlan,sketch } from './options';
import { mainAttic,mainBasement,mainFirst,mainGround } from './mainFloors';
import { applyModelEdits,snapshotLevels } from './structure';
import { sketchFloors,sketchStops } from './sketchStudy';
import { cinemaOverview,cinemaSeating,cinemaView,gardenSofa,projectorView } from './cinemaDesign';
import { centralOverview,centralSeating,centralViews,northTvSeating,uncoveredGlass } from './centralDesign';
import type { OfficeLayout } from './options';
import { isGardenIsland,islandLayout } from './gardenDesign';
import { livingViews,sideLiving } from './living';
import { southEntry,southFurniture,southLiving,southKitchen,southStops } from './south';
import { insideDoorView,insideView } from './frontDoor';
import { gardenOverview,yardStop,yardStops } from './yardPlans';

const B: Level = mainPlan?mainBasement():{
  id:'B', name:'Basement', subtitle:'Lightwell rooms & lower apartment', ffl:-2.95, clear:2.72, offset:[0,0],
  floor:[R(0,0,6.18,16.16),R(6.18,3.0,11.90,16.16)],
  deck:[rearWell,externalWell], wet:[R(7.16,12.85,8.45,15.96),R(6.18,9.42,7.08,11.89)],
  raw:[R(0,0,6.45,9.42),R(6.45,3.0,11.90,6.94)],
  walls:[
    H(16.06,0,11.90,.20,[win('B01',1.0,1.5,2.1),win('B02',4.60,1.5,2.1),win('B03',9.10,1.5,2.1)]),
    V(.1,.20,15.96,.2), H(.1,0,6.18,.2), V(6.08,.20,3.0,.2),H(3.10,6.18,11.90,.2),
    V(11.80,3.20,15.96,.2,[win('B04',8.00,1.5,1.2,.9),entrance(undefined,10.75,.90,2.12)]),
    H(6.99,6.32,11.7,.25),V(6.42,7.115,9.34,.20),stairSide(H(9.32,.20,7.18,.2),1,.20,6.10),
    V(3.70,11.91,15.96,.10),H(11.96,3.65,7.16,.10,[door(4.44,.83)]),
    V(7.16,9.42,15.96,.1),V(8.55,12.02,15.96,.10,[door(14.41,.84)]),
    H(12.08,8.50,11.70,.10,[door(8.68,.82)]),H(12.85,7.21,8.50,.1),
    V(6.15,9.42,11.91,.1,[door(10.64,.77,-1)]),
    V(.10,16.16,17.62,.2),H(17.52,.20,11.90,.2), V(11.80,16.16,17.62,.2),
    V(13.31,7.15,17.62,.20),H(7.05,11.90,13.41,.2),H(17.52,11.90,13.41,.2),
  ],
  items:[
    i('sofa',3.08,14.04,2.45,.84,-90,1), i('media',.34,14.12,2.0,.22,90),
    i('rug',1.89,14.04,2.35,2.8),i('coffee',1.83,14.05,.80,.62),
    i('bed',5.96,14.15,1.55,2.03,-90),i('closet',4.03,13.94,3.65,.53,90),
    i('bed',10.65,14.50,1.48,2.04,-90,1),i('closet',10.74,12.47,1.85,.56,180),
    i('shower',7.85,13.32,1.19,.82),i('vanity',7.46,14.5,1.17,.46,90),i('toilet',8.03,15.52,.47,.70),
    i('toilet',6.63,9.83,.43,.65,180),i('vanity',6.65,11.63,.69,.40),
    i('rug',8.72,10.48,2.28,2.47),i('sofa',9.90,10.50,2.27,.85,-90),i('coffee',8.42,10.51,.85,.67),
    fitted({k:'kitchen',fit:'window-run'},11.38,8.43,2.45,.59,-90),i('dining',7.68,8.15,1.12,1.06,0,1),
    i('entryCloset',10.71,11.75,1.52,.46,0,1),
    i('art',.24,11.72,1.28,.045,90,1),i('plant',8.00,11.66,.58,.58),i('lamp',2.93,15.54,.38,.38),
  ],
  stops:[stop('Lower apartment',[10.76,9.23],[7.7,10.7]),stop('Lightwell lounge',[1.30,11.49],[2.43,15.26]),stop('Lightwell bedroom',[5.13,12.49],[6.26,14.59]),stop('Unassigned shell',[3.50,5.63],[5.6,8.7])],
  dims:[dim('3.36 m bedroom bay',[3.75,15.70],[7.11,15.70]),dim('4.49 m living bay',[7.21,10.72],[11.70,10.72]),dim('1.26 m lightwell',[2.39,16.16],[2.39,17.42])],
  notes:'The lightwell, two bedrooms, washrooms, lounge, apartment and two stair zones are distinct. The dark perimeter beyond the labelled accommodation is left as an unassigned shell. Its outline and registration are provisional. B01-B03 use the lightwell string origin; B04 uses a separate local vertical string.',
};
const cinema=selectedPlan.id==='cinema';
const tvPier=northTv?{x:4.97,X:6.97}:undefined;
const G: Level = mainPlan?mainGround():{
  id:'G',name:'Ground floor',subtitle:cinema||central?selectedPlan.label:'Two living wings & garden',ffl:.01,clear:groundClearCm/100,offset:[0,0],cinema,central,tvPier,
  floor:[R(0,0,6.25,16.16),R(6.25,3,9.44,16.16),R(9.44,6.92,11.97,16.16)],
  deck:[R(0,site.front,site.plotWidth,0),R(6.25,0,15,3),R(9.44,3,15,6.92),R(11.97,6.92,15,16.16),R(0,16.16,15,site.yardEnd)],
  wet:[R(6.68,7.17,8.50,9.22),R(6.95,6.03,9.22,6.92)],raw:[],
  walls:[
    H(16.05,0,11.97,.22,[win('G01',.94,3,2.8),
      ...(tvPier?uncoveredGlass(win('G02',4.47,3,2.8),tvPier):[win('G02',4.48,3,2.8,undefined,true)]),
      win('G03',8.02,3,2.8,undefined,northTv)]),
    V(.11,.22,15.94,.22),H(.11,0,6.25,.22,[win('G04',.42,1.70,2.80,undefined,true),win('G05',4.14,1.70,2.80)]),
    V(6.14,.22,3.22,.22,[win('G07',.52,2.18,2.80)]),H(3.11,6.25,9.44,.22,[win('G06',6.56,2.37,2.80,undefined,true)]),
    V(9.33,3.22,7.14,.22,[entrance('G08',4.87),win('G09',6.10,.80,1.60,1.20)]),
    H(7.045,9.44,11.97,.25),V(11.86,7.17,15.94,.22,[win('G10',8.72,1,1,1),
      ...(northTv?[entrance('G11',11.37),win('G12',12.77,3,2.80)]:
        [entrance('G11',11.29),win('G12',12.55,.60,2.80),win('G13',15.25,.60,2.80)])]),
    gardenDivider,gardenReturnWall,welcomeWall,
    H(7.045,6.42,9.44,.25),V(6.54,7.17,9.22,.20), H(9.25,6.64,8.59,.10,[door(7.80,.77,-1)]),
    V(8.70,7.17,9.42,.10),H(5.99,6.82,9.22,.10,[door(7.51,.78)]),V(6.86,6.04,6.92,.1),
    V(7.135,5.65,5.94,.65),V(6.635,6.50,6.92,.35),
  ],
  items:[
    ...(northTv?northTvSeating:central?centralSeating:cinema?cinemaSeating:[
      i('rug',9.55,14.01,3.55,3.14),gardenSofa,i('entryArmchair',8.93,15.40,.89,.86),i('entryArmchair',10.34,15.43,.89,.86),
      i('coffee',9.62,13.66,1.10,.84),i('media',11.61,14.20,1.98,.28,-90,1),
    ]),...central?[]:[i('lamp',7.92,15.73,.40,.18,45,1)],
    fitted({k:'kitchen',fit:'appliance-wall'},.525,13.10,5.62,.60,90),fitted({k:'fridge',fit:'tower'},.525,9.886,.80,.60,90),
    fitted({k:'island',fit:'oak'},2.53,13.26,3.03,1.20,90),basementAccess.welcome,basementAccess.endCabinet,i('rug',10.57,11.80,1.06,1.06,0,2),i('plant',11.31,15.53,.61,.61,0,2),
    // The safe room's print hangs on the south wall above the bed head, clear of window G10.
    i('bed',10.37,8.41,1.34,2,180,1),i('desk',10.48,10.02,1.40,.47),i('art',10.37,7.20,.70,.03,180),
    i('vanity',8.04,7.41,.82,.42,180),i('toilet',7.05,8.57,.42,.68,90),i('shower',7.15,7.65,.85,.86),
    i('vanity',7.16,6.49,.62,.37,90),i('toilet',8.79,6.56,.42,.65,-90),
  ],
  stops:[central?centralOverview:cinema?cinemaOverview:stop('Garden living',[11.19,11.75],[8.00,14.32],-.115),southLiving,
    central?stop('Garden kitchen',[4.94,11.49],[1.28,13.42],-.12,83,65):stop('Garden kitchen',[6.32,13.84],[.74,12.74],-.07),
    southKitchen,stop('In the garden',[9.35,21.74],[6.12,15.65],.055),stop('Enclosed bedroom',[9.18,9.70],[10.23,8.32]),
    stop('Garden entry closets',central?[8.48,14.26]:[8.75,14.26],[9.27,10.88],-.025,84,70),stop('Welcome bench',northTv?[8.56,13.58]:central?[8.89,13.70]:cinema?[10.18,14.43]:[10.68,14.43],[10.22,10.87],-.038,64),
    southEntry,basementAccess.entryView,basementAccess.view,...southStops],
  dims:[dim('11.97 m garden facade',[0,16.16],[11.97,16.16]),dim('16.16 m projected depth',[0,0],[0,16.16]),dim('3.00 m room cut',[8.75,7.66],[11.75,7.66]),dim('3.15 m room cut',[10.6,7.17],[10.6,10.32]),basementAccess.projection],
  notes:'Owner clarification: the basement stair is open. Its lip projects 0.60 m beyond the living-room wall, flush with the 0.60 m-deep welcome closet beside it. The closet screens the downward flight from the entrance; it does not enclose the landing. The five-step return is modeled with two treads in the turn and three straight treads. The longer stair above is separate. The 0.60 m control is owner-supplied, not a printed stair dimension.',
};
const suiteEntry=door(12.58,1.40,-1,'country'), suiteCenter=suiteEntry.at+suiteEntry.w/2;
const bedCenter=suiteCenter+.65;
const bathEntry=door(1.40,.81,-1,'concealed'),bathCenter=bathEntry.at+bathEntry.w/2;
const bathWall=H(11.08,.22,4.17,.1,[bathEntry]);
const suiteCloset=(lo:number,hi:number)=>i('closet',(lo+hi)/2,wardrobeFront(bathWall)-wardrobeDepth/2,hi-lo,wardrobeDepth,180,1);
const familyWall=V(9.75,9.92,12.79,.16),familyCenter=11.35;
const officeEntry=mainPlan?door(5.39,2.08,1,'belgian'):door(4.96,2.47,1,'belgian'), officeCenter=officeEntry.at+officeEntry.w/2;
export const officeFront=mainPlan?H(14.09,4.32,8.07,.1,[officeEntry]):H(14.10,4.27,8.06,.1,[officeEntry]);
export const officeDesks=mainPlan?[i('desk',4.77,15.04,1.74,.90,90),i('desk',7.77,15.04,1.74,.60,-90)]:
  [i('desk',4.61,15.05,1.65,.55,90),i('desk',7.71,15.06,1.65,.55,-90)];
// The crossing runs from the bedroom hall to the suite, between the stairwell and the office bay.
export const bridgeDeck=R(officeFront.lo,mainPlan?mainGardenLip:activePlan.id==='placement'?12.45:sketch?crossCore.north:core.north,officeFront.hi,officeFront.line);
export const bridgeGuard=R(bridgeDeck.x,bridgeDeck.Y-.06,bridgeDeck.X,bridgeDeck.Y-.02);
const officeBay=R(officeFront.lo,officeFront.line,officeFront.hi,15.94);
const studyLanding=stop('Study landing',[7.80,12.52],[5.16,14.49],-.10,90,67);
export const officeView=stop('Office glazing',[mainPlan?5.53:officeCenter,bridgeDeck.y+.24],[officeCenter,officeFront.line],-.08,88,94);
const insideOffice=stop('Inside office',[5.56,15.60],[officeCenter,officeFront.line],-.12,86,78);
const F: Level = mainPlan?mainFirst(officeFront,officeDesks,studyLanding):{
  id:'F',name:'First floor',subtitle:'Bedroom suites & glazed office',ffl:3.41,clear:2.96,offset:[0,0],
  floor:[R(0,0,6.94,16.16),R(6.94,2.64,12.39,16.16)],deck:[],
  wet:[R(.22,5.0,3.42,6.31),R(4.84,3.37,6.27,5.67),R(.22,9.43,4.17,11.03),R(9.83,9.97,12.17,12.79),R(6.54,7.07,8.06,9.87)],
  raw:[R(.22,6.53,2.45,9.22)],
  walls:[
    H(16.05,0,12.39,.22,[win('F01',.87,3,2.40),win('F02',4.41,3,2.40),win('F03',9.14,1,2.40)]),
    V(.11,.22,6.48,.22),glassRail('y',.11,6.48,9.32,1.05),V(.11,9.32,15.94,.22),
    H(.11,0,6.94,.22,[win('F04',.72,2,2.40),win('F05',3.82,1,1.70,.70)]),
    V(6.83,.22,2.86,.22),H(2.75,6.94,12.39,.22,[win('F06',7.77,1,1.70,.70),win('F07',9.97,1,1.70,.70)]),
    V(12.28,2.86,15.94,.22,[win('F08',5.27,1,1.7,.7),win('F09',8.78,1,1.7,.7),win('F10',10.48,.80,1.20,1.20),win('F11',11.96,.80,1.20,1.20),win('F12',13.46,1,1.70,.70)]),
    stairSide(V(4.22,9.42,15.94,.10,[suiteEntry]),1),bathWall,
    V(8.11,12.84,15.94,.1),officeFront,
    H(12.84,8.06,12.17,.10,[door(8.88,.84),door(10.40,.92)]),
    familyWall,H(11.39,9.83,12.17,.1), H(9.92,7.12,12.17,.10,[door(7.25,.75,-1),door(8.82,.85,-1),door(10.48,.78,-1)]),
    V(8.11,7.07,9.87,.1),V(6.43,6.97,9.32,.20),H(6.97,6.33,12.17,.20),
    stairSide(H(9.32,.22,7.12,.20),1,4.27,7.07),stairSide(V(7.12,9.42,9.97,.10),-1),
    H(6.42,.22,2.65,.22),V(2.56,6.53,9.22,.22,[door(7.08,.85,-1)]),
    V(3.47,.22,6.31,.1,[door(3.37,.84,-1)]),H(4.93,.22,3.42,.1,[door(1.28,.83)]),
    H(6.36,2.65,3.52,.10),H(3.32,3.52,6.72,.1,[door(3.65,.82)]),
    V(4.79,3.37,5.72,.1,[door(4.27,.79,-1)]),H(5.77,4.74,6.32,.20),V(6.32,2.86,5.77,.1),
    H(5.82,6.37,9.32,.1,[door(6.52,.82,-1)]),V(9.32,2.86,6.87,.10,[door(5.95,.85)]),
  ],
  items:[
    i('bed',1.49,2.00,1.78,2.04,90),i('closet',2.98,1.69,2.80,.54,-90),i('closet',.71,4.53,.88,.58),i('closet',2.88,4.53,.90,.58),
    i('vanity',1.12,6.07,1.63,.40),i('toilet',.68,5.40,.44,.67,90),i('shower',2.99,5.72,.83,1.24),
    i('bed',5.61,.91,1.18,2.03,180),i('desk',3.99,.53,.90,.53,180),i('closet',5.51,2.98,2.18,.53),
    i('shower',5.55,3.83,1.31,.83),i('vanity',6.04,4.96,1.0,.39,-90),i('toilet',5.21,5.30,.42,.64),
    i('bed',8.14,3.66,1.20,2.0,180),i('desk',8.94,5.08,1.13,.53,-90),i('closet',8.35,5.48,1.60,.48),
    i('bed',11.52,4.04,1.16,2.0,-90),i('closet',9.70,4.45,2.90,.53,90),i('desk',11.76,6.48,.80,.50),
    i('bed',11.52,7.80,1.2,2,-90),i('closet',8.49,8.48,2.65,.58,90),i('desk',11.76,9.47,.84,.53),
    i('vanity',6.79,8.70,1.58,.45,90),i('shower',7.53,7.56,.92,.89),
    i('rug',1.97,bedCenter,2.70,2.27,90),i('bed',1.34,bedCenter,1.86,2.20,90,2),
    i('nightstand',.49,bedCenter-1.21,.44,.40,90),i('nightstand',.49,bedCenter+1.21,.44,.40,90,1),
    suiteCloset(bathWall.lo,bathEntry.at),suiteCloset(bathEntry.at+bathEntry.w,bathWall.hi),
    i('armchair',3.59,15.36,.74,.76,-28,2),i('lounge',3.76,14.46,.63,.66,-92),
    i('art',4.14,14.97,1.18,.03,-90,2),
    i('shower',3.50,10.21,1.23,1.50),i('vanity',1.64,9.66,2.62,.42,180),i('toilet',.65,10.46,.44,.68,90),
    ...officeDesks,
    i('bed',11.32,15.03,1.22,2,-90,1),i('closet',8.52,14.51,2.68,.57,90),i('desk',11.80,13.67,1.26,.53,-90),
    i('vanity',10.50,11.68,1.25,.42,180),i('shower',11.72,12.13,.82,1.23),i('toilet',10.30,12.42,.41,.61),
    i('vanity',10.52,11.12,1.29,.40),i('shower',11.72,10.66,.82,1.23),i('toilet',10.33,10.37,.42,.65,180),
    i('rug',8.19,familyCenter,1.64,1.64,0,1),
    i('armchair',7.59,familyCenter-.345,.63,.66,93),i('armchair',7.59,familyCenter+.345,.63,.66,87,1),
    i('hamper',7.365,12.20,.30,.30,180),i('coffee',8.50,familyCenter,.42,.42,0,2),
    i('wallTv',familyWall.line-familyWall.t/2-.024,familyCenter,1.11,.048,-90),
  ],
  stops:[studyLanding,stop('Garden suite',[3.91,suiteCenter],[1.34,bedCenter],-.365,75,61),stop('Front bedroom hall',[4.11,5.94],[4.12,3.62]),stop('Front suite',[2.25,3.94],[1.54,1.46]),stop('East bedroom',[10.01,8.81],[11.56,7.72])],
  dims:[dim('12.39 m bottom chain',[0,2.64],[12.39,2.64]),dim('2.64 m setback',[6.94,0],[6.94,2.64]),dim('2.90 m bedroom bay',[6.37,4.83],[9.27,4.83])],
  notes:'The projecting wing is 6.94 m wide. The recessed front is 2.64 m behind it. The model closes to the 12.39 m bottom chain; the top chain reads 12.40 m. The west service balcony has a clear glass guard.',
};
export const roofView=stop('Tiled roof',[10.66,mainPlan?12.80:13.06],[5.47,11.18],.29,84);
const A: Level = mainPlan?mainAttic(roofView):{
  id:'A',name:'Attic',subtitle:'Vaulted lounge, bedrooms & terraces',ffl:6.61,clear:2.80,offset:[0,2.64],
  floor:[R(0,0,10.94,11.37)],deck:[R(0,-2.39,6.94,0),R(0,11.37,12.39,13.52),R(10.94,0,12.39,11.37)],
  wet:[R(2.69,3.85,5.25,5.47),R(6.55,4.41,10.74,6.01)],raw:[R(.2,3.86,2.46,6.57)],
  walls:[
    H(11.27,0,10.94,.20,[win('A01',1.70,1.5,2.10,undefined,true),win('A02',4.84,1.5,2.10,undefined,true),win('A03',7.74,1.5,2.10,undefined,true)]),
    H(.1,0,10.94,.20,[win('A04',1.70,1.50,2.10,undefined,true),win('A05',4.72,1.50,2.10,undefined,true),win('A06',7.74,1.50,2.10)]),
    V(.10,.20,11.17,.20),V(10.84,.20,11.17,.20),
    V(4.35,.20,3.80,.10,[door(2.87,.85)]),H(3.80,.20,5.25,.10,[door(4.44,.71)]),
    V(2.56,3.85,6.59,.22),V(5.28,3.85,5.47,.10),H(5.55,2.67,5.35,.16),
    stairSide(H(6.69,.2,7.12,.20),1,4.27,7.07),stairSide(V(4.22,6.79,11.17,.10,[door(10.29,.83,-1)]),1),
    stairSide(V(7.12,6.11,11.17,.10,[door(10.29,.83)]),-1,6.79),
    H(6.06,6.47,10.74,.10,[door(8.92,.83,-1)]),H(4.31,6.40,10.74,.20),V(6.45,4.41,6.11,.20),
    glassRail('x',-2.31,.08,6.86),glassRail('y',.08,-2.31,0),glassRail('y',6.86,-2.31,0),
    glassRail('y',.08,11.37,13.44),glassRail('x',13.44,.08,12.31),glassRail('y',12.31,.08,13.44),glassRail('x',.08,10.94,12.31),
  ],
  items:[
    i('bed',3.11,1.64,1.46,2.03,-90),i('closet',.55,1.99,3.45,.70,90),i('art',2.5,3.73,1.31,.03),
    i('rug',8.14,1.97,3.42,2.48),i('sofa',8.24,3.62,2.65,.87),i('coffee',8.21,2.04,1.13,.78,0,1),
    i('media',6.98,.35,1.42,.30,180),i('shelf',10.49,2.20,3.73,.46,-90),i('plant',9.96,.80,.59,.59),
    i('shower',3.14,4.67,.85,1.48),i('vanity',4.62,5.18,1.12,.43),i('toilet',3.90,5.02,.45,.67),
    i('shower',6.99,5.20,.80,1.52),i('vanity',9.35,4.65,1.33,.45,180),i('toilet',8.01,4.76,.44,.65,180),
    i('bed',1.90,8.78,1.56,2.03,90),i('closet',.55,8.97,4.23,.70,90),i('desk',3.96,8.23,1.98,.40,-90),
    i('bed',9.10,8.78,1.55,2.0,-90),i('closet',10.39,8.67,4.77,.68,-90),i('shelf',7.78,6.38,2.28,.46,180),
    i('plant',11.56,12.62,.70,.70),i('lounge',3.74,12.85,.79,.80,0,1),i('lounge',5.20,12.85,.79,.80,0,1),
    i('plant',.67,-1.78,.65,.65),i('lounge',2.86,-1.64,.82,.78,180,1),
  ],
  stops:[stop('Roof lounge',[5.05,1.00],[8.93,3.37],.13,86,76),stop('Garden-side bedroom',[7.74,9.91],[9.50,8.32],.12,84,76),stop('Terrace',[8.26,12.75],[5.88,11.04]),stop('Front bedroom',[1.34,3.26],[3.12,1.20],.14,88,78),
    stop('White rafters',[9.57,2.85],[5.67,1.05],.77,96,79),roofView],
  dims:[dim('10.94 m enclosed width',[0,0],[10.94,0]),dim('11.37 m enclosed depth',[10.94,0],[10.94,11.37]),dim('1.60 m washroom band',[9.80,4.41],[9.80,6.01])],
  notes:'The enclosed rectangle is 10.94 x 11.37 m with 0.20 m outer walls, excluding the terraces. The two printed +0.00 tags have no confirmed link to the house datum. +6.61 m is an assumed display elevation. The tiled gable, exposed white timbers, 40% pitch and glass guards are illustrative; no roof section was supplied.',
};
// Capture the actual East ground model before making the independent sketch.
export const eastReference=sketch?{...G,items:[...G.items],walls:[...G.walls],stops:[...G.stops]}:undefined;
if(eastReference){
  // Retain the two identified stair/entry walls for arrange(); isolate the facades it edits.
  eastReference.walls=eastReference.walls.map(w=>w.line===16.05||w.line===11.86?{...w}:w);
  arrange(eastReference,'east');
  sketchFloors(G,B,F,A);
}else if(activePlan.id!=='main')arrange(G,activePlan.id,{B,F,A});
export const roofFloorView=stop('Roof flooring',[5.64,-.56],[1.21,-1.72],-.46,76,64);
A.stops.push(
  stop('Yaakov Dori · terrace',[5.14,-1.51],[5.65,-26],-.201,55,68),
  stop('South roof terrace',[6.36,-.68],[1.23,-3.11],-.27,82),
  stop('East roof terrace',[11.35,1.02],[12.8,7.65],-.24,72),
  roofFloorView,
  stop('Attic bedroom door',[5.76,1.68],[4.46,3.16],-.16,72),
);
if(central)G.stops.splice(1,0,centralViews.dining,centralViews.living,centralViews.layout);
if(tvPier)G.dims.push(dim('2.00 m north TV wall',[tvPier.x,16.05],[tvPier.X,16.05]));
const media=G.items.find(i=>i.k==='media');
if(!sketch&&!mainPlan)G.items.push(...southFurniture);
const island=G.items.find(isGardenIsland)!;
const {hand}=islandLayout(island);
const mainDoor=G.walls.flatMap(w=>w.gaps).find(g=>g.leaf==='entrance'&&g.id!=='G08')!;
const atDoor=mainDoor.at+mainDoor.w/2,doorInside=insideView(G.walls.find(w=>w.gaps.includes(mainDoor))!,mainDoor);
export const belowOffice=stop('Below the office',[5.90,central||mainPlan?15.26:15.54],[5.76,13.15],.71,104,90);
G.stops.push(
  stop('Real site · rear gate',[8.9,21.5],[7.5,28.1],.07),
  stop('Real site · timber neighbour',[12.8,17.9],[16,13.2],.14),
  stop('Real site · garden panorama',[10.1,26.4],[7.2,17.2],.09),
  stop('Yaakov Dori · south view',[5.39,1.35],[4.28,-24],-.10,72,60),
  stop('Real site · street',mainPlan?[12.24,-5.36]:[8.52,-5.36],[5.7,-23.9],.14,65,68),
  stop('South frontage · front house',mainPlan?[7.59,-4.3]:[10.5,-4.3],[5.5,1.8],.07),
);
if(mainPlan)G.stops.push(
  stop('Entrance door',[14.46,atDoor],[11.78,atDoor]),
  stop(insideDoorView,doorInside.pos,doorInside.look,-.06,doorInside.hFov,doorInside.vFov),
  belowOffice,centralViews.facade,
);
else G.stops.push(
  central?centralViews.wall:media?stop('TV & fireplace',media.a===90?[3.39,12.32]:[8.56,media.y+.24],[media.x,media.y],-.085):cinemaView,
  stop('Concealed room door',northTv?[8.56,13.76]:activePlan.id==='placement'||activePlan.id==='living'?[8.78,13.76]:activePlan.id==='east'?[7.98,12.36]:
    activePlan.id==='kitchen'?[7.76,13.52]:[7.86,13.52],[8.105,11.17],-.025),
  mainDoor.id==='G02'?stop('Entrance door',[atDoor,17.93],[atDoor,14.91]):stop('Entrance door',[14.64,atDoor],[11.86,atDoor]),
  stop(insideDoorView,doorInside.pos,doorInside.look,-.06,doorInside.hFov,doorInside.vFov),
  ...(activePlan.id==='placement'?[
    stop('Oak staircase',[1.12,11.56],[4.77,9.95],-.20),
    stop('Stair profile',central?[4.14,13.24]:[4.40,13.62],[5.32,10.28],-.065),
    stop('Stairwell to roof',[5.66,11.68],[5.66,10.84],1.46),
  ]:[
    stop('Oak staircase',G.eastKitchen?[6.47,14.45]:[6.90,14.30],[5.40,10.90],-.05),
    stop('Stair profile',[8.30,12.20],[5.70,11.15],-.10,74),
    stop('Basement stair',[5.25,13.30],[5.25,10.70],-.60),
  ]),
  belowOffice,
  central?stop('Living armchairs',[8.53,15.62],[5.88,13.72],-.36,82,67):
    cinema?stop('Living armchairs',[9.42,12.65],[9.40,15.40],-.29,64):
    activePlan.id==='placement'||activePlan.id==='living'?stop('Living armchairs',[11.09,13.41],[9.81,15.38],-.323,57):
    stop('Living armchairs',[3.28,12.47],[2.39,10.68],-.43,55),
  stop('Oak bar stools',placedPoint(island,-hand*(island.w/2+.56),
    activePlan.id==='kitchen'?-1.78:activePlan.id==='living'?-1.90:island.a?-2.05:-1.94),
    placedPoint(island,-hand*.60,0),-.42,71),
  stop('Island & wine',placedPoint(island,hand*(island.w/2+(island.a?.64:.42)),activePlan.id==='north'?-2.02:island.a?-2.32:-1.96),
    placedPoint(island,hand*.23,0),-.345,72),
  centralViews.facade,
  central?stop('Facing the garden',[8.50,12.4],[8.55,16.05],-.07,106):
    stop('Facing the garden',activePlan.id==='placement'?[5.66,11.68]:[5.92,13.40],[5.98,16.05],-.025,104),
);
if(cinema)G.stops.push(projectorView);
const sinkWall=G.items.find(i=>i.k==='kitchen'&&i.fit==='appliance-wall');
if(sinkWall&&!mainPlan){
  // Stand to the left of the dining pendant where the table is beside the sink.
  const pos=activePlan.id==='living'?placedPoint(sinkWall,.10,-3.52):placedPoint(sinkWall,sinkWall.w/2-.36,-3.30);
  G.stops.push(stop('Sink wall & AC',pos,placedPoint(sinkWall,sinkWall.w/2-1.79,0),.136,64));
}
const lamp=G.items.find(i=>i.k==='lamp'&&i.style===1);
if(lamp)G.stops.push(stop('Opal floor lamp',central?[5.95,15.05]:placedPoint(lamp,0,-1.70),[lamp.x,lamp.y],-.367,49));
export const northPergola=stop('North pergola',[5.985,27.62],[5.985,16.16],.055,84,58);
export const pergolaAbove=stop('Pergola from above',[7.46,27.62],[5.985,16.16],.055,84,58);
export const gardenAbove=gardenOverview;
G.stops.push(northPergola,pergolaAbove,gardenAbove,...(mainPlan?[]:yardStops));
// Keep the same stop objects, but stand clear of the pool and planting of the garden drawing.
for(const s of G.stops)Object.assign(s,yardStop(s));
G.stops.push(stop('Living room wall',[3.67,4.64],[.22,4.82],-.11,84,65));
if(!sketch)G.stops.push(stop('Front interior door',[6.09,4.55],[mainPlan?8.19:7.90,6.02],-.14,75));
if(!mainPlan)G.stops.push(
  stop('South front door',sketch?[12.38,3.92]:[11.94,5.12],sketch?[9.75,3.70]:[9.33,5.37],-.055,79,70),
  stop('Bedroom window',sketch?[7.72,7.92]:[9.20,9.50],sketch?[9.75,7.215]:[11.86,9.22],sketch?.06:0,64),
);
if(sideLiving(G))G.stops.push(...livingViews(G));
B.stops.push(stop('Lightwell facade',[1.68,rearWell.Y-.29],[3.08,rearWell.y],-.08,88,70));
if(mainPlan)B.stops.push(stop('Side lightwell',[12.78,15.35],[12.78,7.2],-.05,82));
else B.stops.push(
  stop('Lower entrance',[12.91,10.03],[11.80,11.20],-.18,85,76),
  stop('Lightwell window',[12.91,9.90],[11.80,8.75],-.02,82,74),
  stop('Lightwell glazing',[9.28,12.95],[9.85,16.06],-.06,64,65),
  stop('Lower bedroom door',[10.75,9.62],[9,12.08],-.10,72),
);
if(!mainPlan&&activePlan.id==='placement')B.stops.push(stop('Foot of the stair',[1.20,11.35],[4.40,9.87],-.01,85));
F.stops.push(
  stop('East window',[9.37,9.10],[12.28,9.12],-.035,64),
  stop('Suite glazing',mainPlan?[3.52,13.30]:[2.88,12.60],[2.39,16.05],-.015,74,69),
);
if(mainPlan)F.stops.push(
  stop('Yaakov Dori · first floor',[2.16,.74],[5.95,-24],-.012,51,61),
  stop('Upper staircase',[5.59,13.62],[5.55,10.40],-.31,86),officeView,insideOffice,
);
else F.stops.push(
  stop('Yaakov Dori · first floor',[2.16,.74],[5.95,-24],-.012,51,61),
  stop('Upper staircase',[6.89,13.82],[5.18,10.90],-.31),
  stop('Primary suite doors',[7.06,suiteCenter],[4.22,suiteCenter],-.06,46,63),
  officeView,insideOffice,
  stop('Family corner',[7.55,13.00],[8.46,11.40],-.65,79,80),
  stop('Family armchairs',[9.28,10.36],[7.59,familyCenter],-.55,65,64),
  stop('Pink armchair',[2.68,12.65],[3.33,15.31],-.375,68,61),
  stop('Ensuite wardrobe',[2.64,15.44],[2.10,wardrobeFront(bathWall)],-.095,70,59),
  stop('Ensuite entrance',[bathCenter,wardrobeFront(bathWall)+.31],[bathCenter,10.18],-.19,70,66),
);
if(sketch)sketchStops(G,F);
export const levels: Level[] = [B,G,F,A];
export const byId: Record<Id,Level> = {B,G,F,A};
export const bridgeView={...officeView,name:'Bedroom bridge',pitch:-.27};
export const belowBridge={...belowOffice,name:'Double height'};
const bridgeViews=new Map([
  [studyLanding,{...studyLanding,name:'Bridge landing'}],
  [officeView,bridgeView],
  [insideOffice,stop('Bridge overlook',[5.62,13.85],[8.10,15.66],-1.02,90,81)],
]);
export const layouts:Record<OfficeLayout,Record<Id,Level>>={
  office:byId,
  bridge:{...byId,
    G:{...G,openAbove:officeBay,stops:G.stops.map(s=>s===belowOffice?belowBridge:s)},
    F:{...F,openBelow:officeBay,subtitle:'Bedroom suites & open bridge',
      walls:F.walls.filter(w=>w!==officeFront),items:F.items.filter(i=>!officeDesks.includes(i)),
      stops:F.stops.map(s=>sketch&&s.name===studyLanding.name?{...s,name:'Bridge landing'}:bridgeViews.get(s)??s)},
  },
};
// The plan editor edits these objects in place. Remember the drawn model first,
// then apply any edits carried by the address or a saved plan.
snapshotLevels([B,G,F,A,layouts.bridge.G,layouts.bridge.F]);
applyModelEdits(initialModelEdits);
