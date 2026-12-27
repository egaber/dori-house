import { H,V,dim,door,entrance,fitted,glassRail,groundClearCm,item as i,mainServiceVoid,mainWells,rect as R,site,stop,win } from './plan';
import type { Item,Level,Stop,Wall } from './plan';
import { stairSide,welcomeWall } from './stairAccess';
import { southEntry,southFurniture,southKitchen,southLiving,southStops } from './south';
import { centralSlider } from './centralDesign';
import { yardStops } from './yardPlans';

// 26-20 Main, registered to the south-west corner of the projecting wing.
const partyWall=()=>stairSide(H(9.32,.20,6.94,.20),1);
const gardenReturn=()=>stairSide(V(6.84,9.42,10.61,.20),-1);
const frontReturn=()=>stairSide(V(6.44,6.97,9.22,.20),-1);

export function mainBasement():Level{
  const floor=[R(0,0,6.19,16.16),R(6.19,3,11.89,16.16)];
  return {
    main:true,id:'B',name:'Basement',subtitle:'Two concrete shells & lightwells',ffl:-2.95,clear:2.72,offset:[0,0],
    floor,raw:floor,deck:mainWells,wet:[],items:[],
    walls:[
      V(.10,-.98,17.44,.20),H(.10,.20,5.99,.20),V(6.09,0,3,.20),H(3.10,5.99,11.69,.20),
      V(11.79,1.82,6.92,.20),V(11.74,6.92,10.47,.30),V(11.79,10.47,15.96,.20),
      H(16.06,.20,13.87,.20),partyWall(),gardenReturn(),frontReturn(),
      H(7.07,6.54,9.27,.20),H(7.045,9.27,11.59,.25),
      H(17.54,0,6.97,.20),V(6.87,16.16,17.44,.20),V(13.77,7.12,15.96,.20),H(7.02,11.89,13.87,.20),
      H(-1.08,0,2.07,.20),V(1.97,-.98,0,.20),H(1.72,9.29,11.89,.20),V(9.39,1.82,3,.20),
    ],
    stops:[stop('Garden basement stair',[1.24,11.58],[4.55,9.87],-.09,90),
      stop('South basement stair',[1.15,6.73],[4.30,8.77],-.08,90),
      stop('Garden basement',[10.38,14.63],[3.6,11.12]),stop('Front basement',[1.26,1.24],[4.85,7.48])],
    dims:[dim('11.89 m width',[0,16.16],[11.89,16.16]),dim('1.28 m rear well',[3,16.16],[3,17.44]),
      dim('1.78 m side well',[11.89,12],[13.67,12]),dim('0.90 m stair',[3.14,9.42],[3.14,10.32])],
    notes:'26-20 Main shows two empty shells at −2.95 m. The garden stair turns north after 12 treads; the front stair turns south after 11. The short returns have three and four treads respectively, with a flat landing at each turn.',
  };
}

export function mainGround():Level{
  return {
    main:true,id:'G',name:'Ground floor',subtitle:'Garden & front houses · 26-20 Main',ffl:0,clear:groundClearCm/100,offset:[0,0],
    floor:[R(0,0,6.19,16.16),R(6.19,3,9.29,16.16),R(9.29,6.92,11.89,16.16)],
    deck:[R(0,site.front,site.plotWidth,0),R(6.19,0,site.plotWidth,3),R(9.29,3,site.plotWidth,6.92),
      R(11.89,6.92,site.plotWidth,16.16),R(0,16.16,site.plotWidth,site.yardEnd)],
    wet:[R(6.64,7.27,8.49,9.12),R(7.04,6.07,9.07,6.97)],raw:[],tvPier:{x:4.92,X:6.97},
    walls:[
      H(16.05,0,11.89,.22,[win('G01',.92,4,2.80),{...win('G03',6.97,4,2.80,0,true),slider:centralSlider(7.90)}]),
      V(.11,0,15.94,.22),H(.11,.22,6.19,.22,[win('G04',.97,2.20,2.80),{...win('G05',3.47,2.20,2.80,0,true),slider:{lo:4.57,hi:5.63}}]),
      V(6.08,.22,3.22,.22,[win('G07',.52,2.20,2.80)]),H(3.11,6.19,9.29,.22,[win('G06',6.59,2.20,2.80)]),
      V(9.18,3.22,6.92,.22,[entrance('G08',4.77),win('G09',6.195,.60,1.50,1.20)]),
      H(7.045,9.07,11.59,.25),V(11.74,6.92,10.32,.30,[win('G10',8.34,1,1,1)]),
      V(11.78,10.62,15.94,.22,[entrance('G11',11.37),win('G12',12.74,3,2.80)]),
      partyWall(),gardenReturn(),frontReturn(),
      H(10.47,6.94,7.52,.30),welcomeWall,H(10.47,9.64,11.89,.30),
      H(7.07,6.54,9.07,.20),H(7.22,6.54,8.49,.10),V(6.59,7.27,9.22,.10),
      V(8.54,7.17,10.32,.10,[door(9.42,.80)]),H(9.17,6.64,8.49,.10,[door(7.74,.70,-1)]),
      H(8.27,1.66,5.44,.10),V(5.39,7.62,8.22,.10),
      H(6.02,6.34,9.07,.10,[door(7.84,.70)]),V(6.99,6.07,6.97,.10),
    ],
    items:[
      i('rug',6.14,14.29,3.60,2.60),i('sofa',5.94,12.86,2.24,.88,180,3),i('sofa',8.05,14.45,1.56,.88,-90),
      i('coffee',5.94,14.43,1.20,.60),i('media',5.945,15.79,2.05,.30,0,1),
      fitted({k:'kitchen',fit:'appliance-wall'},.52,13.08,5.66,.60,90),fitted({k:'fridge',fit:'tower'},.52,9.835,.83,.60,90),
      fitted({k:'island',fit:'oak'},2.62,13.64,2.60,1.20,90),
      i('entryCloset',10.06,10.92,3.22,.60,180),i('closet',7.09,10.92,.70,.60,180,1),
      i('bed',10.98,8.19,1.20,2,180,1),i('closet',10.77,10,1.60,.60),
      i('vanity',8.01,7.49,.82,.42,180),i('toilet',7,8.64,.42,.68,90),i('shower',7.09,7.73,.88,.90),
      i('vanity',7.25,6.52,.62,.37,90),i('toilet',8.70,6.52,.42,.65,-90),
      ...southFurniture,
    ],
    stops:[
      stop('Garden living',[9.07,11.82],[5.88,14.25],-.16,96,68),southLiving,
      stop('Garden kitchen',[4.47,11.66],[1.24,13.85],-.15,90),southKitchen,
      stop('In the garden',[9.35,21.74],[6.12,15.65],.055),...yardStops,stop('Enclosed bedroom',[9.13,9.63],[10.95,8.32]),
      stop('Garden entry closets',[7.39,13.09],[9.22,10.92],-.05,95,72),stop('Welcome bench',[9.04,13.52],[10.72,10.92],-.16,86),
      southEntry,stop('Front door view',[11.33,11.87],[6.29,11.13],-.11),
      stop('Basement stair landing',[6.29,12.22],[6.29,9.87],-.72),
      stop('Oak staircase',[1.36,11.47],[4.46,9.87],-.10,94),stop('Stair profile',[4.13,12.98],[4.36,9.87],-.08,88),
      stop('South staircase',[.50,8.67],[3.09,8.77],-.25,84,82),stop('South basement landing',[5.89,6.50],[5.89,8.77],-.75),
      stop('TV & fireplace',[5.54,11.86],[5.94,15.94],-.09),stop('Concealed room door',[8.91,13.11],[8.025,11.22],-.09),
      stop('Oak bar stools',[3.86,11.65],[2.63,12.66],-.42,78),stop('Island & wine',[4.30,15.24],[2.53,14.21],-.38,76),
      stop('Facing the garden',[4.10,12.33],[5.94,15.94],-.08,100),stop('Sink wall & AC',[4.03,14.31],[.52,13.36],.12,85),
      ...southStops,
      stop('Bedroom window',[9.39,8.62],[11.74,8.84],-.025,64),
    ],
    dims:[dim('11.89 m garden facade',[0,16.16],[11.89,16.16]),dim('16.16 m depth',[0,0],[0,16.16]),
      dim('2.05 m TV wall',[4.92,16.05],[6.97,16.05]),dim('0.90 m stair',[3.18,8.32],[3.18,9.22]),
      dim('6.50 m pool',[.22,-4.2],[6.72,-4.2]),dim('2.20 m pool',[5,-5.30],[5,-3.10])],
    notes:'Each house has its own 90 cm stair. The garden flight climbs east for 12 treads, turns on a square landing and continues north for six. The front flight has 14 east and four south. The model uses ±0.00 m as the ground datum. Furniture, window heights, finishes and landscaping are illustrative.',
  };
}

export function mainFirst(office:Wall,desks:Item[],landing:Stop):Level{
  return {
    main:true,id:'F',name:'First floor',subtitle:'Bedroom suites, laundry & office',ffl:3.40,clear:2.96,offset:[0,0],
    floor:[R(0,0,6.94,16.16),R(6.94,2.64,12.39,16.16)],deck:[],
    raw:[R(.22,6.52,2.48,9.22)],wet:[R(.22,9.42,4.22,11.02),R(9.82,10.12,12.17,12.89),
      R(6.54,7.12,8.07,10.02),R(.22,5,3.42,6.30),R(4.72,3.37,6.27,5.87)],
    walls:[
      H(16.05,0,12.39,.22,[win('F01',.92,3,2.4),win('F02',5.045,1.80,2.4),win('F03',9.17,1.80,2.4)]),
      V(.11,.22,6.52,.22),glassRail('y',.11,6.52,9.22,1.05),V(.11,9.42,15.94,.22),
      H(.11,0,6.94,.22,[win('F04',.97,1.40,1.7,.70),win('F05',4.27,1.40,1.7,.70)]),
      V(6.83,.22,2.64,.22),H(2.75,6.37,12.39,.22,[win('F06',7.34,1.4,1.7,.70),win('F07',9.97,1.4,1.7,.70)]),
      V(12.28,2.86,15.94,.22,[win('F08',4.67,1.4,1.7,.70),win('F09',8.42,1.4,1.7,.70),
        win('F10',10.59,.8,1.2,1.2),win('F11',11.69,.8,1.2,1.2),win('F12',13.19,1.4,1.7,.70)]),
      stairSide(H(9.32,0,6.54,.20),1,4.32,6.54),H(9.37,6.54,6.74,.10),
      stairSide(V(4.27,9.42,15.94,.10,[door(13.12,.8,-1,'country')]),1),H(11.07,.22,4.22,.10,[door(1.92,.70,-1,'concealed')]),
      stairSide(V(6.79,9.32,10.02,.10),-1),office,V(8.12,12.89,15.94,.10),
      H(12.94,8.17,12.17,.10,[door(8.87,.80),door(10.45,.70,-1)]),V(9.77,10.12,12.89,.10),H(11.54,9.82,12.17,.10),
      H(10.07,6.74,12.17,.10,[door(7.14,.80,-1),door(8.87,.80,-1),door(10.52,.70)]),
      V(8.12,7.12,10.02,.10),stairSide(V(6.44,6.92,9.22,.20),-1),H(7.02,6.54,12.17,.20),
      V(2.59,6.52,9.22,.22,[door(6.87,.80,-1)]),H(6.41,.22,2.60,.22,[win('F13',.52,.80,1.20,1.20)]),
      V(2.65,6.10,6.52,.10),H(6.05,2.60,3.42,.10),H(4.95,.22,3.42,.10,[door(1.47,.70)]),
      V(3.47,.22,6.77,.10,[door(3.35,.80,-1)]),H(3.32,3.52,6.27,.10,[door(3.62,.80,-1)]),
      V(4.67,3.37,5.87,.10,[door(4.22,.70)]),V(6.32,2.86,5.87,.10),
      H(5.92,4.62,9.37,.10,[door(6.47,.80,-1)]),V(8.52,5.97,6.92,.10,[door(6.02,.80)]),V(9.32,2.86,5.87,.10),
    ],
    items:[
      ...desks,i('bed',1.93,13.96,1.60,1.88),i('shelf',1.74,12.82,3.04,.40,180),
      i('closet',1.07,11.42,1.70,.60,180,1),i('closet',3.42,11.42,1.60,.60,180,1),
      i('shower',3.22,10.22,1,1.60),i('vanity',2.05,9.65,1.08,.44,180),i('toilet',.56,10.42,.44,.68,90),
      i('bed',11.12,15.27,1.10,1.96,-90,1),i('closet',8.48,14.15,2.28,.56,90),i('desk',11.90,13.80,1.30,.48,-90),
      i('shower',11.77,12.24,.78,1.28),i('vanity',10.96,11.82,.70,.42,180),i('toilet',10.23,12.49,.42,.64,90),
      i('shower',11.77,10.81,.78,1.28),i('vanity',10.96,11.24,.70,.42),i('toilet',10.23,10.77,.42,.64,90),
      i('bed',11.12,7.84,1.18,1.96,-90),i('closet',8.48,8.55,2.78,.56,90),i('desk',11.90,9.25,1.30,.48,-90),
      i('shelf',7.30,7.37,1.48,.48,180),i('hamper',7.71,8.02,.39,.39),
      i('bed',1.18,2.57,1.58,1.88,90),i('closet',.83,4.59,1.20,.58),i('closet',2.86,4.59,1.08,.58),
      i('toilet',.57,5.53,.42,.65,90),i('vanity',1.90,6.08,1.08,.42),i('shower',3,5.52,.80,.96),
      i('bed',6.10,1.37,1.14,1.98,180),i('desk',3.79,1.09,1.46,.46,90),i('closet',5.45,2.96,1.57,.58),
      i('shower',5.49,5.44,1.48,.80),i('toilet',5.09,3.73,.42,.65,180),i('vanity',6.05,4.45,.78,.42,-90),
      i('bed',8.64,3.90,1.20,1.96,180),i('desk',6.62,4.32,1.32,.46,90),i('closet',8.38,5.56,1.72,.58),
      i('bed',11.46,3.90,1.20,1.96,180),i('desk',9.63,3.90,1.40,.46,90),i('closet',11.30,6.60,1.66,.58),
    ],
    stops:[landing,stop('Garden suite',[3.78,13.55],[1.93,13.96],-.30,84),stop('Front bedroom hall',[4.10,5.77],[4.14,3.62]),
      stop('Front suite',[2.92,3.92],[1.30,2.57]),stop('East bedroom',[9.40,9.40],[11.13,7.84]),
      stop('South upper staircase',[4.02,6.44],[3.40,8.77],-.16,96),
      stop('Primary suite doors',[6.77,13.07],[4.27,13.52],-.06,64),stop('Ensuite wardrobe',[3.45,14.88],[2.34,11.42],-.10,80),
      stop('Ensuite entrance',[2.27,12.22],[2.27,10.17],-.18,78)],
    dims:[dim('12.39 m width',[0,2.64],[12.39,2.64]),dim('2.42 m stair well',[4.32,10.95],[6.74,10.95]),
      dim('2.52 m stair well',[5.56,9.42],[5.56,11.94]),dim('3.75 m office',[4.32,14.86],[8.07,14.86])],
    notes:'The garden stair arrives at the east side of the 2.42 × 2.52 m well. The adjacent flight starts on the west side and turns twice up to the attic. In the front house the west run starts beside the service balcony.',
  };
}

export function mainAttic(roof:Stop):Level{
  // The attic drawing starts 2.64 m behind the front face. All coordinates here are local.
  const v=mainServiceVoid;
  const atticDoor=(at:number,w:number,side:1|-1=1)=>({...door(at,w,side),h:2.10});
  return {
    main:true,id:'A',name:'Attic',subtitle:'Roof rooms & terraces',ffl:6.60,clear:2.40,offset:[0,2.64],
    floor:[R(.70,0,10.94,v.y),R(.70,v.y,v.x,v.Y),R(v.X,v.y,10.94,v.Y),R(.70,v.Y,10.94,11.37)],
    deck:[R(.20,-2.39,6.94,0),R(.20,11.37,12.14,13.27),R(10.94,0,12.14,11.37)],
    wet:[R(2.70,3.76,5.34,5.58),R(6.54,4.43,10.43,6.08)],raw:[],
    walls:[
      H(11.27,.70,10.94,.20,[win('A01',2.32,1.80,2.10,0,true),win('A02',4.62,1.80,2.10,0,true),win('A03',6.92,1.80,2.10,0,true)]),
      H(.10,.70,10.94,.20,[win('A04',2.44,1.80,2.10,0,true),win('A05',4.74,1.80,2.10,0,true)]),
      V(.80,.20,11.17,.20),V(10.685,.20,11.17,.51),
      stairSide(H(6.68,.90,6.54,.20),1,4.32,6.54),H(6.73,6.54,6.74,.10),
      stairSide(V(4.27,6.78,11.17,.10,[atticDoor(10.07,.80,-1)]),1),stairSide(V(6.79,6.18,11.17,.10,[atticDoor(10.07,.80)]),-1,6.78),
      V(4.49,.20,3.66,.10,[atticDoor(2.76,.80,-1)]),H(3.77,.90,2.48,.22),V(2.59,3.66,6.58,.22,[win('A06',4.33,.80,1.20,1.10)]),
      H(3.71,2.70,5.34,.10,[atticDoor(4.59,.70)]),V(5.39,3.66,5.58,.10),H(5.63,2.70,5.44,.10),
      stairSide(V(6.44,4.23,6.58,.20),-1),H(4.33,6.54,10.43,.20),H(6.13,6.54,10.43,.10,[atticDoor(8.14,.70,-1)]),
      glassRail('x',-2.31,.28,6.86),glassRail('y',.28,-2.31,0),glassRail('y',6.86,-2.31,0),
      glassRail('y',.28,11.37,13.19),glassRail('x',13.19,.28,12.06),glassRail('y',12.06,.08,13.19),glassRail('x',.08,10.94,12.06),
    ],
    items:[
      i('bed',1.95,1.85,1.45,2,90),i('desk',3.70,3.40,1.12,.44),
      i('rug',8.19,1.91,3.22,2.34),i('sofa',8.28,3.61,2.50,.86),i('coffee',8.20,2.04,1.15,.70),i('media',8.20,.38,1.70,.30,180),
      i('shower',3.13,4.66,.80,1.72),i('toilet',3.97,5.16,.42,.67),i('vanity',4.95,5.35,.72,.42),
      i('shower',7.07,5.25,.98,1.56),i('vanity',8.64,4.69,1.12,.45,180),i('toilet',9.85,4.85,.44,.65,180),
      i('bed',1.96,8.78,1.50,2,90),i('desk',3.94,8.36,1.46,.48,-90),
      i('bed',9.31,8.74,1.52,2,-90),i('desk',7.15,8.25,1.85,.46,90),
      i('lounge',3.74,12.69,.79,.80,0,1),i('lounge',5.20,12.69,.79,.80,0,1),
    ],
    stops:[stop('Garden stair arrival',[5.23,10.78],[6.27,8.31],-.62,90),stop('South stair arrival',[5.86,2.36],[5.89,5.50],-.54,83),
      stop('Roof lounge',[5.05,1.00],[8.93,3.37],.13,86,76),stop('Garden-side bedroom',[7.74,10.32],[9.50,8.32],-.10,84),
      stop('Terrace',[8.26,12.75],[5.88,11.04]),stop('Front bedroom',[3.94,2.76],[1.93,1.85],-.16,84),
      stop('White rafters',[9.97,2.85],[5.67,1.05],.77,96,79),roof,
      stop('Attic window',[4.37,4.34],[2.59,4.73],.095,72)],
    dims:[dim('11.37 m depth',[10.94,0],[10.94,11.37]),dim('2.42 m landing',[4.32,10.54],[6.74,10.54]),
      dim('1.09 m south turn',[5.25,6.13],[6.34,6.13]),dim('0.98 m garden turn',[5.76,7.23],[6.74,7.23])],
    notes:'Attic +6.60 m, terraces +6.58 m. The garden stair uses 27 cm treads and a 98 cm east landing; the front stair has 27.5 cm treads and a 109 cm east landing. The roof sheet marks 40% slopes and a +10.50 m ridge. Roof construction, guards and attic furnishings are illustrative.',
  };
}
