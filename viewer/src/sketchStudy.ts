import { H,V,dim,door,entrance,fitted,item as i,rect as R,site,stop,win } from './plan';
import type { Level,Pt,Stop } from './plan';
import { stairSide } from './stairAccess';
import { acrossRect,basementWell,crossCore as shaft,crossWest,westStairView } from './switchback';
import { southFurniture,shoeBench } from './south';

// All dimensions in metres. Only the return moves; the 9.32 m party line
// beside the southern stair and the centre line of its 6.54 m leg stay put.
export const bay={east:9.86,front:2.79,cut:6.18,door:8.06};
export const party={turn:6.54,main:9.32,lower:bay.cut+.125};
export const room=R(6.64,6.43,9.64,9.58);
export const approach=R(10.08,-.43,11.86,bay.door);
export const landing=R(bay.east,bay.cut,11.90,bay.door);
export const sketchViews={
  approach:stop('North approach',[11.64,2.06],[10.73,8.15],-.018,74,62),
  threshold:stop('Front door view',[10.89,8.74],[9.54,14.10],-.086,85,70),
  lounge:stop('Garden living',[10.21,10.92],[9.12,14.74],-.18,94,70),
  table:stop('Table for eight',[5.84,14.06],[2.47,14.39],-.23,79,65),
  kitchen:stop('Garden kitchen',[3.92,13.70],[1.79,11.05],-.16,88,74),
  south:stop('South dining',[5.51,3.44],[7.48,4.94],-.20,84,68),
  stair:stop(westStairView.name,[3.64,14.03],[4.97,11.69],-.135,88,69),
};

function ground(g:Level){
  const {east,front,cut,door:recess}=bay;
  g.sketch=true;g.eastKitchen=false;
  g.subtitle='Recessed entry · Paper sketch';
  g.floor=[R(0,0,6.25,16.16),R(6.25,front,east,16.16),R(east,recess,11.97,16.16)];
  g.deck=[R(0,site.front,15,0),R(6.25,0,15,front),R(east,front,15,recess),R(11.97,recess,15,16.16),R(0,16.16,15,site.yardEnd)];
  g.wet=[R(4.27,9.42,6.44,10.73),R(8.52,4.42,9.64,cut)];
  g.walls=[
    H(16.05,0,11.97,.22,[win('G01',.94,3,2.8),win('G02',4.48,3,2.8,0,true),win('G03',8.02,3,2.8)]),
    ...g.walls.filter(w=>w.axis==='y'&&w.line===.11||w.axis==='x'&&w.line===.11),
    V(6.14,.22,front+.22,.22,[win('G07',.48,2.05,2.8)]),
    H(front+.11,6.25,east,.22,[win('G06',6.48,2.9,2.8,0,true)]),
    V(east-.11,front+.22,cut,.22,[entrance('G08',3.20),win('G09',4.90,.8,.86,1.4)]),
    H(party.main,.22,6.64,.20),V(party.turn,cut+.25,9.22,.20),H(party.lower,6.44,east,.25),
    H(4.37,8.42,9.64,.10,[door(8.62,.80)]),V(8.47,4.42,cut,.10),
    V(east-.11,cut+.25,room.Y,.22,[win('G10',6.65,1.13,1.28,1.08)]),
    H(9.705,6.64,east,.25,[door(7.42,.93,-1)]),
    H(recess+.11,east,11.97,.22,[entrance('G11',10.65)]),
    V(11.86,recess+.22,15.94,.22,[win('G12',8.52,.93,2.8)]),
    V(4.22,9.42,10.73,.1),V(6.54,9.42,10.73,.20,[door(9.90,.80)]),
    stairSide(H(10.78,4.17,6.64,.10),1),crossWest,
  ];
  const south=southFurniture.filter(q=>q!==shoeBench.unit&&q.k!=='fridge').map(q=>
    q.k==='kitchen'?{...q,integratedFridge:true}:q);
  g.items=[
    i('rug',9.75,14.02,3.34,3.19),i('sofa',9.87,15.37,2.64,.94,0,3),
    i('entryArmchair',9.01,13.43,.78,.77,90),i('entryArmchair',9.01,14.34,.78,.77,90),
    i('entryArmchair',10.21,12.65,.80,.80,180),i('coffee',10.26,14.03,.94,.76),
    i('media',11.61,13.98,2.26,.28,-90,1),i('lamp',11.47,15.62,.40,.18,-30,1),
    fitted({k:'kitchen',fit:'window-run'},.53,11.38,2.68,.60,90),
    fitted({k:'kitchen',fit:'return'},1.795,9.73,3.13,.60,180),
    fitted({k:'fridge',fit:'tower'},3.765,9.73,.80,.60,180),
    fitted({k:'island',fit:'oak',row:true},2.35,12.04,2.04,1.04,90),
    i('entryCloset',11.45,10.71,2.12,.60,-90,1),i('closet',11.45,12.03,.52,.60,-90,1),
    i('bed',8.92,7.51,1.34,2,180,1),i('closet',6.93,7.39,1.83,.56,90),
    i('desk',9.04,9.37,.99,.40),i('art',8.92,6.46,.70,.03,180),
    i('shower',4.70,10.075,.82,1.27),i('toilet',5.49,9.75,.40,.62,180),i('vanity',6.10,9.59,.50,.32,180),
    i('toilet',9.08,5.83,.42,.65),i('vanity',9.47,5.16,.48,.32,-90),
    ...south,
  ];
  g.dims=[...g.dims.slice(0,2),
    dim('3.00 m room width',[room.x,7.74],[room.X,7.74]),dim('3.15 m room depth',[8.3,room.y],[8.3,room.Y]),
    dim('1.89 m entrance bay',[east,9.3],[11.75,9.3]),dim('1.88 m recess',[10.38,cut],[10.38,recess]),
    dim('1.00 m lobby to stair edge',[7.21,9.83],[7.21,shaft.south]),
    dim('2.17 m shower room',[4.27,9.83],[6.44,9.83]),dim('1.31 m shower depth',[4.93,9.42],[4.93,10.73]),
    dim('3.38 m stair length',[shaft.west,11.88],[shaft.east,11.88]),dim('2.04 m stair width',[5.4,shaft.south],[5.4,shaft.north]),
    dim('1.00 m working aisle',[.83,11.57],[1.83,11.57]),dim('3.39 m south dining bay',[6.25,3.54],[9.64,3.54]),
    dim('0.74 m party wall shift',[7.5,party.lower],[7.5,7.045])];
  g.notes='Study from the unscaled sketch, not a PDF sheet. From parking, enter facing north, beside the 3.00 × 3.15 m room. The long common wall stays clear of the south stair. G06 moves 21 cm toward the street and the east bay widens 42 cm. The shorter entrance replaces enclosed floor with paving. The U-stair turns west on all levels. Check structure, protected-room requirements, drainage, parking and setbacks before design approval.';
}

// On the lower floor the apartment stays separate. The end of the shaft opens
// onto a dog-leg passage to the lightwell, south of the shortened en-suite.
function basement(b:Level){
  const well=acrossRect(basementWell);
  b.sketch=true;
  b.walls=b.walls.filter(w=>w.axis==='y'?![3.70,7.16,8.55,6.15].includes(w.line):![9.32,11.96,12.08,12.85].includes(w.line));
  b.walls.push(H(9.32,.20,8.27,.20),V(8.22,9.42,15.96,.10,[door(14.72,.76,1)]),
    H(12.08,8.27,11.7,.10,[door(8.72,.84)]),H(14.00,6.84,8.17,.10),V(6.89,14.05,15.96,.10),
    V(3.06,9.42,15.96,.10,[door(11.85,.80,-1)]),H(11.05,.20,3.01,.12,[door(1.34,.72,-1)]),V(5.18,9.42,10.73,.10),
    stairSide(H(10.78,3.11,well.X,.10,[door(3.24,.78,-1)]),1,shaft.west,well.X),
    stairSide(V(4.22,10.83,12.87,.10),1),stairSide(H(12.92,4.17,well.X+.1,.10),-1),
    V(well.X+.05,11.965,12.87,.10));
  b.items=[
    ...b.items.filter(q=>q.y<9.3&&q.x>7||q.x>8.55&&q.y>12.08||q.k==='entryCloset'),
    i('shower',7.55,15.55,1.18,.79),i('vanity',7.13,14.55,.74,.36,90),i('toilet',7.82,14.39,.42,.65,180),
    i('sofa',8.75,10.36,1.78,.85,90),i('rug',9.62,10.42,2.43,1.98),i('coffee',9.96,10.22,.68,.54),
    i('bed',1.25,14.10,1.60,2.03,90),i('nightstand',.41,15.12,.44,.40,90),i('nightstand',.41,13.08,.44,.40,90),
    i('rug',1.85,14.10,1.83,2.45),i('wallTv',2.986,14.10,1.11,.048,-90),
    i('closet',1.97,15.64,1.76,.58),
    i('toilet',.56,10.52,.43,.65,90),i('vanity',1.69,9.66,1.0,.44,180),i('shower',2.615,10.20,.73,1.56,0,1),
    i('toilet',4.65,9.77,.43,.65,180),i('vanity',3.58,9.65,.76,.44,180),
    i('sofa',3.61,14.47,2.14,.86,90,1),i('lamp',3.40,15.75,.36,.36),i('art',3.135,14.40,1.28,.045,90,1),
    i('rug',5.14,14.55,2.20,2.65),i('coffee',4.96,14.55,.80,.62,90),i('media',6.73,15,1.79,.22,-90),
  ];
  b.wet=[R(6.94,14.05,8.17,15.96),R(.2,9.42,3.01,10.99),R(3.11,9.42,5.13,10.73)];
  b.stops=[stop('Lower apartment',[10.72,9.68],[8.76,10.56],-.22,90),stop('Lightwell lounge',[6.13,13.46],[3.62,14.72],-.12),
    stop('Lightwell bedroom',[2.60,12.25],[.80,14.60],-.12),stop('Foot of the stair',[7.80,11.35],[4.80,11.26],.14,84),b.stops[3]];
  b.dims=[dim('2.88 m basement flight bay',[well.x,11.39],[well.X,11.39]),dim('1.02 m lower landing',[well.X,11.15],[8.17,11.15]),b.dims[2]];
  b.notes='Proposed transverse stair. The landing turns north, then west below the en-suite into the lightwell lounge. The lower apartment keeps its own outside door. The unassigned shell remains provisional.';
}

function upperFloors(f:Level,a:Level){
  f.sketch=a.sketch=true;
  const suite=f.walls.find(w=>w.axis==='y'&&w.line===4.22)!;
  suite.gaps=[door(12.99,1.00,-1,'country')];
  // Step the corner back so the passage to the office is 1.00 m, not 41 cm.
  const corner=f.walls.find(w=>w.axis==='y'&&w.line===8.11&&w.lo===12.84)!;
  const frontage=f.walls.find(w=>w.axis==='x'&&w.line===12.84)!;
  corner.lo=14.01;frontage.lo=8.65;
  f.walls.push(stairSide(H(10.78,shaft.west,shaft.east,.1),1),V(8.70,12.89,13.91,.10),H(13.96,8.06,8.75,.10));
  f.items=f.items.filter(q=>!(q.x>7&&q.x<9.8&&q.y>10&&q.y<12.78)).map(q=>{
    if(q.k==='closet'&&q.x===8.52)return {...q,y:15.01,w:1.74};
    if(q.k==='bed'&&q.x===11.32)return {...q,x:11.12};
    if(q.k==='vanity'&&q.x===1.64)return {...q,x:1.57,w:2.50};
    if(q.k==='shower'&&q.y>9.42)return {...q,style:q.y>11.39?1:2};
    return q;
  });
  f.items.push(i('armchair',9.21,11.36,.68,.70,-90),i('coffee',9.23,12.09,.43,.43,0,2),
    i('shelf',5.38,9.66,2.05,.44,180));
  f.dims.push(dim('1.00 m landing turn',[shaft.east,12.76],[8.65,12.76]));
  f.notes='Transverse stair: the study and bridge share a landing north of the flights. The suite doors move north. A shorter east wardrobe and one reading chair in place of the TV corner keep the landing clear.';
  const local=(y:number)=>y-a.offset[1];
  a.walls=a.walls.filter(w=>!(w.axis==='y'&&w.line===7.12));
  a.walls.push(V(7.12,6.11,local(10.73),.1,[door(local(9.60),.84,-1)]),stairSide(H(local(10.78),shaft.west,7.75,.1),1),
    V(7.70,local(10.83),local(11.73),.10),H(local(11.78),7.65,9.41,.10,[door(7.80,.82,-1)]),
    V(9.36,local(11.83),11.17,.10));
  a.items=a.items.filter(q=>!(q.x>7&&q.y>6.1&&q.y<11.17)).map(q=>q.k==='bed'&&q.y===8.78?{...q,x:2.02}:q);
  a.items.push(i('bed',9.98,local(9.81),1.38,2.01,180),i('closet',7.98,6.42,1.56,.58,180),
    i('closet',4.58,local(10.08),1.23,.56,90),
    i('desk',10.49,local(12.79),1.72,.46,-90));
  a.stops[1]=stop('Garden-side bedroom',[8.18,local(11.16)],[10.17,local(10.47)],-.16,86);
  a.notes='The attic landing runs around the stair, not through either bedroom. The east room steps around the landing. The original roof and level datum remain illustrative.';
}

export function sketchFloors(g:Level,b:Level,f:Level,a:Level){
  ground(g);basement(b);upperFloors(f,a);
}
export function sketchStops(g:Level,f:Level){
  const views:Stop[]=[...Object.values(sketchViews),
    stop('Enclosed bedroom',[7.76,9.09],[8.81,7.42],-.24,87),stop('Room lobby',[8.36,10.27],[6.52,10.13],-.10,91),
    stop('Entrance door',[10.92,5.40],[11.02,8.17],-.036,71,71),
    stop('Garden entry closets',[8.66,11.18],[11.45,10.94],-.06,86,68),
    stop('Welcome bench',[9.44,10.85],[11.45,10.34],-.21,82,78),
    stop('Oak staircase',[9.90,11.67],[5.57,11.86],.01,82),stop('Stair profile',[6.14,15.52],[5.90,11.78],-.08,84),
    stop('Basement stair',[7.70,12.42],[5.14,12.42],-.61),
    stop('Oak bar stools',[3.80,13.48],[2.69,11.87],-.42,83),
    stop('Island & wine',[3.83,10.54],[2.58,12.09],-.36,76),
    stop('TV & fireplace',[8.07,13.89],[11.58,13.98],-.10,80),
    stop('Living armchairs',[10.99,13.33],[8.97,14.01],-.28,70),
    stop('Opal floor lamp',[11.04,14.04],[11.49,15.60],-.36,66),
    stop('South entrance',[9.23,3.68],[5.53,4.59],-.12,81),stop('South sink & fridge',[4.98,4.71],[3.30,7.82],-.03,86)];
  const replace=(list:Stop[],updates:Stop[])=>list.map(s=>updates.find(v=>v.name===s.name)??s);
  const omit=['Front entry bench','East kitchen glass','Worktop window','Basement stair landing','Concealed room door'];
  g.stops=[...views,...g.stops.filter(s=>!omit.includes(s.name)&&!views.some(v=>v.name===s.name))];
  f.stops=replace(f.stops,[
    stop('Family corner',[8.16,12.54],[9.21,11.41],-.36),stop('Family armchairs',[8.14,11.06],[9.21,11.44],-.35,76),
    stop('Primary suite doors',[6.51,13.50],[4.22,13.50],-.06,54,65),
    stop('Study landing',[8.34,12.53],[5.16,14.49],-.10,90,67),
  ]);
}
