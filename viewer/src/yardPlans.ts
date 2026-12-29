import { externalWell,inside,placedPoint,placedRect,rect,rearWell,stop } from './plan';
import type { Item,Pt,Rect,Stop } from './plan';
import { mainPlan } from './plans';
import { mapBearing,sunAt } from './solar';
import { treeKind,type TreeId,type YardTree } from './trees';

// The rear garden, in plan metres. "Landscape plan" is traced from the supplied garden
// drawing; the other layouts are proposals inside the same walls. All of them are drawn on
// the plot of 26-20 Main. The earlier drawings have the same 15 m between the garden walls,
// starting 20 cm farther west, and a side lightwell that reaches past the back of the house.
export type YardId='plan'|'lane'|'terrace'|'east'|'compact'|'lawn';
export type Ground='flag'|'slab'|'deck'|'lawn'|'bed';
export interface Patch {kind:Ground;shape:Pt[]}
export interface PoolStep {r:Rect;depth:number}
export interface YardPool {outer:Rect;water:Rect;steps:PoolStep[]}
export type YardPiece='bar'|'stool'|'dining'|'chair'|'sofa'|'armchair'|'coffee'|'sunbed'|'lounge'|'side'|'shower'|'planter'|'bench'|'firepit';
export interface Fitting {k:YardPiece;x:number;y:number;w:number;d:number;a:number;h:number}
export interface YardView {pos:Pt;look:Pt;pitch?:number;fov?:number}
export interface YardPlan {
  id:YardId;name:string;he:string;note:string;pros:string[];cons:string[];
  pool?:YardPool;patches:Patch[];trees:YardTree[];fittings:Fitting[];lights:Pt[];
  views:Record<YardViewName,YardView>;
}
/** A tree without a kind is one of three light, feathery ones, in turn. */
interface Spot extends Pick<YardTree,'x'|'y'|'h'|'r'> {kind?:TreeId}
type Drawn=Omit<YardPlan,'trees'>&{trees:Spot[]};

const aside=(x:number)=>mainPlan?x:+(x-.20).toFixed(4);
const moved=(r:Rect)=>rect(aside(r.x),r.y,aside(r.X),r.Y);
export const yardWallHeight=1.60;
export const yard=moved(rect(.20,16.16,15.20,27.86));
export const yardWalls=[rect(0,16.16,.20,28.06),rect(.20,27.86,15.20,28.06),rect(15.20,6.92,15.40,28.06)].map(moved);
// What the house leaves to the garden, with a strip east of the side lightwell. The paving in front of the
// north entrance stays. The earlier drawings keep a paved edge along the grate, and the head of the outside stair.
const strip=rect(mainPlan?13.87:13.41,12.90,yard.X,mainPlan?yard.y:externalWell.Y);
export const yardGrounds=mainPlan?[
  rect(yard.x,rearWell.Y,yard.X,yard.Y),rect(rearWell.X,yard.y,yard.X,rearWell.Y),strip,
]:[rect(yard.x,externalWell.Y,yard.X,yard.Y),strip];
export const yardTerraceViews=['Garden terrace','Outdoor bar','Terrace dining'] as const;
export const yardLayoutViews=['Garden view','Far end of the garden','Stone facade','In the garden','Garden glazing','Real site · rear gate',
  'Real site · timber neighbour','Real site · garden panorama','North pergola','Pergola from above','Garden from above'] as const;
export type YardViewName=typeof yardTerraceViews[number]|typeof yardLayoutViews[number];

const corners=(r:Rect):Pt[]=>[[r.x,r.y],[r.X,r.y],[r.X,r.Y],[r.x,r.Y]];
const patch=(kind:Ground,x:number,y:number,X:number,Y:number):Patch=>({kind,shape:corners(rect(x,y,X,Y))});
const bounds=(points:Pt[])=>rect(Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),
  Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1])));
const octagon=(x:number,y:number,r:number):Patch=>({kind:'slab',shape:Array.from({length:8},(_,i):Pt=>{
  const a=(i+.5)*Math.PI/4;
  return [x+r*Math.cos(a),y+r*Math.sin(a)];
})});
// Round the drawn points of a planted edge without moving them.
function curve(points:Pt[],steps=5):Pt[]{
  return points.flatMap((p,i)=>{
    if(i===points.length-1)return [p];
    const a=points[Math.max(0,i-1)],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
    return Array.from({length:steps},(_,k):Pt=>{
      const t=k/steps,mix=(j:0|1)=>.5*(2*p[j]+(c[j]-a[j])*t+(2*a[j]-5*p[j]+4*c[j]-d[j])*t*t+(3*p[j]-a[j]-3*c[j]+d[j])*t**3);
      return [mix(0),mix(1)];
    });
  });
}
// Paving around the pool in up to four pieces, so nothing covers the water.
function around(kind:Ground,r:Rect,hole:Rect):Patch[]{
  return [[r.x,r.y,r.X,hole.y],[r.x,hole.Y,r.X,r.Y],[r.x,hole.y,hole.x,hole.Y],[hole.X,hole.y,r.X,hole.Y]]
    .filter(([x,y,X,Y])=>X-x>.001&&Y-y>.001).map(([x,y,X,Y])=>patch(kind,x,y,X,Y));
}
const coping=.20;
const basin=(x:number,y:number,X:number,Y:number,steps:(water:Rect)=>PoolStep[],edge=coping):YardPool=>{
  const outer=rect(x,y,X,Y),water=rect(x+edge,y+edge,X-edge,Y-edge);
  return {outer,water,steps:steps(water)};
};
// Nested treads in one corner, deepest first, with a seat along the longer wall.
const cornerSteps=(east:boolean,north:boolean,bench=1.7)=>({x,y,X,Y}:Rect):PoolStep[]=>{
  const at=(u:number,v:number,U:number,V:number)=>rect(east?X-U:x+u,north?Y-V:y+v,east?X-u:x+U,north?Y-v:y+V);
  const seat=X-x>Y-y?at(1.38,0,1.38+bench,.46):at(0,1.40,.46,1.40+bench);
  return [{r:at(0,0,1.70,1.69),depth:.98},{r:at(0,0,1.38,1.40),depth:.72},{r:seat,depth:.50},
    {r:at(0,0,1.10,1.09),depth:.46},{r:at(0,0,.80,.78),depth:.20}];
};

const fit=(k:YardPiece,x:number,y:number,w:number,d:number,h:number,a=0):Fitting=>({k,x,y,w,d,a,h});
export const barCounter={
  // The return closes the cook's aisle against the west wall.
  main:moved(rect(1.20,18.37,2.16,21.18)),back:moved(rect(.20,20.47,1.20,21.18)),base:.62,grill:moved(rect(.29,20.52,1.17,21.10)),sink:[aside(1.52),18.72] as Pt,
};
const diningChairs=[-.87,-.29,.29,.87];
const terraceSet:Fitting[]=[
  fit('bar',1.68,19.775,.96,2.81,.93),
  ...[18.80,19.42,20.04,20.66].map(y=>fit('stool',2.14,y,.38,.38,.79,-90)),
  fit('dining',3.89,19.48,2.34,1.00,.76,90),
  ...[-1,1].flatMap(side=>diningChairs.map(v=>fit('chair',3.89+side*.66,19.48+v,.50,.54,.84,side<0?90:-90))),
  fit('sofa',7.795,19.215,2.39,.84,.76,90),
  fit('coffee',9.055,19.26,.75,1.24,.36),
  fit('armchair',10.17,18.60,.80,.78,.74,-80),fit('armchair',10.17,19.83,.80,.78,.74,-100),
];
const sunbed=(x:number,y:number,a:number)=>fit('sunbed',x,y,.68,1.94,.42,a);
const lounge=(x:number,y:number,a:number)=>fit('lounge',x,y,.72,.86,.78,a);
const side=(x:number,y:number,w=.46)=>fit('side',x,y,w,w,.40);
const tree=(x:number,y:number,r:number,h:number,kind?:TreeId):Spot=>({x,y,r,h,kind});

const paving=[patch('flag',rearWell.X,16.16,11.70,rearWell.Y),patch('flag',.20,rearWell.Y,11.70,21.17)];
const sidePath=[[14.42,16.42,.36],[14.70,15.60,.32],[14.34,14.86,.34],[14.68,14.10,.32],[14.36,13.36,.35]].map(([x,y,r])=>octagon(x,y,r));
// The five octagons at the terrace corner and the turn into the side path. The earlier drawings
// have the outside stair there, so its visitors step from the head of it to the terrace.
const steppingStones=(mainPlan?[[12.08,18.30,.40],[12.72,18.75,.33],[13.33,18.20,.38],[12.70,17.75,.33],[12.05,17.50,.36],[13.90,17.25,.36]]:
  [[12.12,18.32,.40],[12.76,18.02,.33],[13.40,18.30,.36],[13.98,17.86,.32],[14.24,17.12,.34]]).map(([x,y,r])=>octagon(x,y,r));
const eastEdge:Pt[]=[[13.95,16.16],[14.05,16.9],[14.42,17.6],[14.60,18.6],[14.68,19.8],[14.72,21.5],[14.75,22.5]];
const sideTree=tree(14.72,12.98,.95,3.5);
const eastTrees=[tree(14.75,18.05,1.25,4.1),tree(14.78,21.60,1.20,3.9),tree(14.75,25.00,1.20,4.2),sideTree];

const terraceViews:Record<typeof yardTerraceViews[number],YardView>={
  'Garden terrace':{pos:[5.62,17.66],look:[6.4,27.2],pitch:-.10,fov:92},
  'Outdoor bar':{pos:[5.60,18.02],look:[1.3,19.9],pitch:-.15,fov:84},
  'Terrace dining':{pos:[6.30,20.75],look:[3.3,18.4],pitch:-.17,fov:88},
};
const corner:YardView={pos:[13.35,20.35],look:[10.75,15.2],pitch:.07,fov:88};
const fromAbove=(pos:Pt):Pick<Record<YardViewName,YardView>,'Pergola from above'|'Garden from above'>=>
  ({'Pergola from above':{pos,look:[5.985,16.16]},'Garden from above':{pos,look:[7.70,21.75]}});

const plan:Drawn={
  id:'plan',name:'Landscape plan',he:'תוכנית הגינה שצורפה',
  note:'The supplied drawing: covered terrace in natural stone, a 7.00 × 3.50 m pool, timber deck, three sunbeds and an east lawn, with a weeping willow in the middle.',
  pros:['The pool keeps its distance from the living room','Sunbeds, deck and shower are beside the water'],
  cons:['The lawn is a narrow strip along the east side'],
  pool:{outer:rect(1.00,23.48,8.00,26.98),water:rect(1.20,23.68,7.80,26.78),steps:[
    {r:rect(6.10,23.68,7.80,25.37),depth:.98},{r:rect(6.42,23.68,7.80,25.08),depth:.72},
    {r:rect(4.70,23.68,6.42,24.15),depth:.50},{r:rect(6.70,23.68,7.80,24.77),depth:.46},{r:rect(7.00,23.68,7.80,24.46),depth:.20},
  ]},
  patches:[
    {kind:'lawn',shape:[[11.70,16.16],...curve([...eastEdge,[14.70,23.5],[14.45,24.4],[14.20,25.2],[14.30,25.7],[14.32,26.3],[14.05,26.9],[13.45,27.3]]),
      [13.20,27.30],[12.20,26.86],[12.10,26.86],[12.10,23.37],[9.60,23.37],...curve([[9.10,22.9],[8.72,22.3],[8.58,21.7],[8.62,21.17]]),[11.70,21.17]]},
    ...paving,...around('flag',rect(.50,22.47,9.00,27.26),rect(1.00,23.48,8.00,26.98)),
    patch('flag',3.02,21.87,6.50,22.37),patch('flag',3.92,21.27,7.40,21.77),
    patch('flag',9.10,24.05,9.60,27.26),patch('flag',9.70,23.37,12.10,27.27),
    patch('slab',12.20,26.86,13.20,27.86),patch('deck',.50,26.76,3.50,27.86),
    ...steppingStones,...sidePath,
  ],
  trees:[tree(2.00,21.90,1.30,3.7),tree(9.25,26.95,1.35,4.4),tree(9.95,22.70,1.85,5.4,'willow'),
    tree(4.60,27.56,.75,3.3,'laurel'),tree(6.20,27.56,.75,3.5,'laurel'),tree(8.00,27.56,.75,3.3,'laurel'),
    tree(13.45,27.42,1.0,3.3,'olive'),...eastTrees],
  fittings:[...terraceSet,lounge(1.05,27.33,14),lounge(2.92,27.33,-14),
    sunbed(10.80,26.32,-90),sunbed(10.80,24.78,-90),sunbed(10.80,23.90,-90),side(11.50,25.55),fit('shower',12.72,27.62,.32,.32,2.25)],
  lights:[[.36,23.1],[.36,25.4],[3.3,22.12],[7.7,22.12],[8.2,27.52],[5.4,27.56],[9.28,23.62],[12.24,24.2],[14.55,19.7],[14.52,23.3],[14.5,26.2],[14.05,16.62],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([9.05,22.75]),
    'Garden view':{pos:[7.05,20.92],look:[4.3,26.2],pitch:-.15,fov:92},
    'Far end of the garden':{pos:[12.55,26.1],look:[4.6,19.6],pitch:-.09,fov:92},
    'Stone facade':corner,
    'In the garden':{pos:[12.75,23.0],look:[7.6,15.9],pitch:.05,fov:84},
    'Garden glazing':{pos:[6.30,23.02],look:[6.10,16.05],pitch:.045,fov:80},
    'Real site · rear gate':{pos:[8.42,20.7],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[12.8,19.9],look:[16,14.4],pitch:.12},
    'Real site · garden panorama':{pos:[8.35,25.2],look:[7.6,17.2],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,23.08],look:[5.985,16.16],pitch:.03,fov:96},
  },
};

const lane:Drawn={
  id:'lane',name:'Lap pool',he:'בריכת שחייה לאורך הקיר האחורי',
  note:'An 11.00 × 2.90 m pool along the rear wall, with a wide lawn between the water and the terrace.',
  pros:['Long enough for swimming lengths','A full-width lawn beside the terrace'],
  cons:['Largest water surface to heat and fence','The rear planting is only 90 cm deep'],
  pool:basin(1.10,24.06,12.10,26.96,cornerSteps(false,false,1.9)),
  patches:[
    {kind:'lawn',shape:[[11.70,16.16],...curve([...eastEdge,[14.72,23.06]]),[.90,23.06],...curve([[.90,22.6],[1.35,22.2],[2.5,22.05],[3.7,21.95],[4.3,21.6],[4.45,21.17]]),
      [8.55,21.17],...curve([[8.75,21.6],[9.5,21.85],[10.6,21.8],[11.45,21.5],[11.70,21.17]])]},
    ...paving,...around('slab',rect(.50,23.06,12.30,26.96),rect(1.10,24.06,12.10,26.96)),
    patch('deck',12.30,23.06,15.00,27.26),
    ...[21.33,21.93,22.53].map(y=>patch('slab',5.05,y,7.75,y+.46)),
    patch('slab',10.90,26.96,11.90,27.86),...steppingStones,...sidePath,
  ],
  trees:[tree(1.45,21.75,1.10,3.2,'olive'),tree(10.30,22.35,1.80,5.3,'willow'),
    ...[1.5,3.4,5.3,7.2,9.1].map(x=>tree(x,27.48,.75,3.4,'laurel')),tree(13.6,27.58,.9,3.7),...eastTrees.filter(t=>t.y<24)],
  fittings:[...terraceSet,...[12.90,14.40].map(x=>sunbed(x,25.55,0)),side(13.65,26.05),fit('shower',11.40,27.66,.32,.32,2.25)],
  lights:[[.70,21.5],[3.4,21.5],[9.2,21.5],[11.4,21.4],[.35,24.2],[.35,26.2],[2.45,27.55],[6.25,27.55],[10.2,27.55],[12.6,27.55],[14.55,19.7],[14.95,22.7],[14.05,16.62],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([6.4,23.52]),
    'Garden view':{pos:[6.35,20.98],look:[6.9,26.8],pitch:-.17,fov:96},
    'Far end of the garden':{pos:[1.30,23.50],look:[10.6,22.2],pitch:-.08,fov:94},
    'Stone facade':corner,
    'In the garden':{pos:[12.75,22.6],look:[7.6,15.9],pitch:.05,fov:84},
    'Garden glazing':{pos:[6.35,23.52],look:[6.10,16.05],pitch:.045,fov:80},
    'Real site · rear gate':{pos:[8.42,20.7],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[12.8,19.9],look:[16,14.4],pitch:.12},
    'Real site · garden panorama':{pos:[2.60,23.52],look:[7.9,17.0],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,23.50],look:[5.985,16.16],pitch:.03,fov:96},
  },
};

const terraceSide:Drawn={
  id:'terrace',name:'Terrace pool',he:'בריכה צמודה למרפסת',
  note:'The water starts at the edge of the covered terrace. The lawn and a fire corner move to the back.',
  pros:['One step from the dining table to the water','Easy to watch from the kitchen and living room'],
  cons:['Close to the dining table, so splashes and safety need attention','The least winter sun of the five pools'],
  pool:basin(1.60,21.17,9.60,24.47,cornerSteps(true,true,1.9),.25),
  patches:[
    {kind:'lawn',shape:[[11.70,16.16],...curve([...eastEdge,[14.70,23.5],[14.50,24.6],[14.35,25.8],[14.05,26.7],[13.3,27.1],[12.2,27.12]]),
      ...curve([[10.6,27.05],[9.0,27.12],[7.4,27.0],[5.9,27.1],[5.0,26.7]]),[4.72,25.07],[13.40,25.07],[13.40,21.17],[11.70,21.17]]},
    ...paving,...around('slab',rect(1.60,21.17,10.20,25.07),rect(1.60,21.17,9.60,24.47)),
    patch('deck',10.20,21.17,13.40,25.07),
    {kind:'slab',shape:Array.from({length:28},(_,i):Pt=>{const a=i*Math.PI/14;return [2.85+1.72*Math.cos(a),26.10+1.62*Math.sin(a)];})},
    ...steppingStones,...sidePath,
  ],
  trees:[tree(.88,22.6,1.0,3.4,'olive'),tree(.72,24.95,.95,3.5),tree(7.3,27.45,1.1,3.9),tree(12.15,26.30,1.75,5.2,'willow'),tree(13.6,27.35,.95,3.5),...eastTrees],
  fittings:[...terraceSet,...[22.02,23.12,24.22].map(y=>sunbed(12.12,y,-90)),side(12.70,22.57,.34),
    fit('firepit',2.85,26.10,.84,.84,.38),fit('bench',2.02,27.20,1.25,.42,.44,38),fit('bench',3.68,27.20,1.25,.42,.44,-38)],
  lights:[[.55,21.6],[.62,23.9],[.55,26.7],[4.8,27.5],[8.8,27.45],[12.0,27.5],[9.95,24.77],[1.9,24.77],[14.55,19.7],[14.55,23.4],[14.5,26.3],[14.05,16.62],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([8.6,25.75]),
    'Garden view':{pos:[10.35,20.92],look:[4.4,24.2],pitch:-.20,fov:94},
    'Far end of the garden':{pos:[9.60,26.35],look:[5.1,20.2],pitch:-.12,fov:94},
    'Stone facade':corner,
    'In the garden':{pos:[13.95,23.2],look:[7.6,15.9],pitch:.05,fov:84},
    'Garden glazing':{pos:[6.30,24.77],look:[6.10,16.05],pitch:.035,fov:78},
    'Real site · rear gate':{pos:[9.92,20.86],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[12.8,19.9],look:[16,14.4],pitch:.12},
    'Real site · garden panorama':{pos:[9.4,26.3],look:[7.0,17.2],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,24.77],look:[5.985,16.16],pitch:.035,fov:92},
  },
};

const east:Drawn={
  id:'east',name:'Side pool',he:'בריכה לאורך הקיר המזרחי',
  note:'A long pool runs from the terrace corner to the rear wall. The whole centre stays open as one lawn.',
  pros:['A clear view from the living room over the grass','Winter sun on the water until noon'],
  cons:['The house shades the water on spring and winter afternoons','Only 2.2 m from the living room glass'],
  pool:basin(11.80,17.90,14.50,26.90,cornerSteps(false,true,1.5)),
  patches:[
    {kind:'lawn',shape:[...curve([[.92,21.95],[1.6,21.62],[3.0,21.55],[4.2,21.45],[4.7,21.17]]),[10.95,21.17],[10.95,24.00],[7.90,24.00],[7.90,27.05],
      ...curve([[7.4,27.12],[5.6,26.98],[4.0,27.12],[2.3,27.0],[1.2,26.6],[.80,25.4],[.95,23.6],[.92,21.95]])]},
    ...paving,patch('slab',11.70,16.16,15.20,17.90),patch('slab',10.95,21.17,11.80,27.26),patch('slab',11.70,17.90,11.80,21.17),
    patch('slab',11.80,26.90,14.50,27.26),patch('deck',7.90,24.00,10.95,27.26),
    ...[21.33,21.93].map(y=>patch('slab',5.05,y,7.75,y+.46)),...sidePath.slice(1),
  ],
  trees:[tree(1.95,21.62,.95,3.2,'olive'),tree(.75,24.5,.9,3.5),tree(3.1,27.45,1.05,3.8),tree(5.20,25.95,1.85,5.4,'willow'),
    ...[18.9,20.6,22.3,24.0,25.7].map(y=>tree(14.86,y,.62,3.3,'laurel')),sideTree],
  fittings:[...terraceSet,...[24.58,25.66,26.74].map(y=>sunbed(9.40,y,90)),side(8.75,25.12,.34),fit('shower',11.35,27.60,.32,.32,2.25)],
  lights:[[.70,21.5],[3.5,21.36],[.45,23.4],[.45,26.4],[4.7,27.5],[8.9,27.55],[12.9,27.55],[14.84,18.1],[14.84,21.45],[14.84,24.85],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([6.4,23.3]),
    'Garden view':{pos:[11.38,21.42],look:[12.75,26.2],pitch:-.17,fov:96},
    'Far end of the garden':{pos:[7.45,26.45],look:[12.4,20.6],pitch:-.12,fov:98},
    'Stone facade':{pos:[14.55,17.0],look:[11.3,13.4],pitch:.08,fov:92},
    'In the garden':{pos:[10.2,23.6],look:[6.9,15.9],pitch:.045,fov:84},
    'Garden glazing':{pos:[6.35,23.45],look:[6.10,16.05],pitch:.045,fov:80},
    'Real site · rear gate':{pos:[8.42,20.7],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[11.35,21.9],look:[16,17.4],pitch:.12},
    'Real site · garden panorama':{pos:[7.75,25.4],look:[7.9,17.2],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,23.35],look:[5.985,16.16],pitch:.03,fov:96},
  },
};

const compact:Drawn={
  id:'compact',name:'Plunge pool',he:'בריכה קטנה ומדשאה גדולה',
  note:'A 4.50 × 3.00 m pool in a timber deck at the rear corner, with raised beds and the most play space.',
  pros:['Lower excavation, heating and running costs','Room for ball games and a vegetable garden'],
  cons:['For cooling off, not for swimming lengths'],
  pool:basin(1.00,24.00,5.50,27.00,cornerSteps(true,false,1.0)),
  patches:[
    {kind:'lawn',shape:[[11.70,16.16],...curve([...eastEdge,[14.72,23.5],[14.55,24.6],[14.35,25.2]]),[13.55,25.32],[13.55,27.05],[9.75,27.05],...curve([[9.2,27.12],[8.4,27.0],[7.70,27.1]]),
      [7.60,22.90],[.90,22.90],...curve([[.95,22.4],[1.5,21.95],[3.0,21.75],[4.2,21.55],[4.7,21.17]]),[11.70,21.17]]},
    ...paving,...around('deck',rect(.50,22.90,7.60,27.50),rect(1.00,24.00,5.50,27.00)),
    ...[21.33,21.93,22.53].map((y,i)=>patch('slab',5.05,y,7.75,y+(i===2?.37:.46))),
    ...steppingStones,...sidePath,
  ],
  trees:[tree(1.75,21.62,.95,3.2,'olive'),tree(8.90,26.10,1.75,5.2,'willow'),...[1.4,3.1,4.8].map(x=>tree(x,27.70,.6,3.2,'laurel')),
    tree(14.75,18.05,1.25,4.1),tree(14.78,21.6,1.2,3.9),sideTree],
  fittings:[...terraceSet,sunbed(6.55,24.62,-90),sunbed(6.55,25.66,-90),side(6.0,26.4),
    ...[10.55,12.75].map(x=>fit('planter',x,26.55,1.80,.80,.62)),fit('planter',14.62,26.42,.80,1.80,.62)],
  lights:[[.70,21.5],[3.3,21.45],[.35,23.6],[.35,25.8],[6.9,27.68],[9.3,27.5],[11.65,27.5],[14.55,19.7],[14.62,23.6],[14.05,16.62],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([9.2,23.4]),
    'Garden view':{pos:[7.05,20.92],look:[4.9,26.2],pitch:-.12,fov:92},
    'Far end of the garden':{pos:[12.55,25.2],look:[4.9,20.6],pitch:-.09,fov:94},
    'Stone facade':corner,
    'In the garden':{pos:[12.75,23.0],look:[7.6,15.9],pitch:.05,fov:84},
    'Garden glazing':{pos:[6.35,23.45],look:[6.10,16.05],pitch:.045,fov:80},
    'Real site · rear gate':{pos:[8.42,20.7],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[12.8,19.9],look:[16,14.4],pitch:.12},
    'Real site · garden panorama':{pos:[6.90,23.35],look:[8.2,17.0],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,23.35],look:[5.985,16.16],pitch:.03,fov:96},
  },
};

const lawn:Drawn={
  id:'lawn',name:'Open lawn',he:'מדשאה ללא בריכה',
  note:'No rear pool. One lawn for the whole garden, a weeping willow in the middle, an olive and a sitting corner. The front house keeps its own pool.',
  pros:['The most lawn and the lowest building cost','A pool can still be added later'],
  cons:['No water in the garden house','More irrigation than paving or planting'],
  patches:[
    {kind:'lawn',shape:[[11.70,16.16],...curve([...eastEdge,[14.70,23.5],[14.55,24.6],[14.35,25.8],[14.0,26.7],[13.2,27.05]]),
      ...curve([[11.0,27.0],[8.8,27.12],[6.4,26.98],[4.72,27.08]]),[4.30,27.0],[3.90,24.90],...curve([[.95,24.80],[.88,23.6],[1.0,22.3],[1.8,21.72],[3.2,21.6],[4.3,21.45],[4.7,21.17]]),[11.70,21.17]]},
    ...paving,...[21.33,21.93,22.53].map(y=>patch('slab',5.05,y,7.75,y+.46)),
    patch('deck',.50,24.90,3.90,27.40),...steppingStones,...sidePath,
  ],
  trees:[tree(1.85,21.75,1.25,3.7,'olive'),tree(7.35,25.10,1.90,5.5,'willow'),tree(5.0,27.5,.95,3.6),tree(10.2,27.45,1.15,4.2,'carob'),tree(12.9,27.5,.95,3.6),...eastTrees],
  fittings:[...terraceSet,lounge(1.25,26.62,28),lounge(3.05,26.62,-28),side(2.15,26.72),fit('bench',2.15,25.32,1.50,.42,.44,180)],
  lights:[[.70,21.5],[3.3,21.40],[.35,25.6],[4.15,27.5],[7.7,27.5],[11.6,27.5],[14.55,19.7],[14.55,23.4],[14.5,26.3],[14.05,16.62],[14.98,14.5]],
  views:{...terraceViews,...fromAbove([9.2,23.6]),
    'Garden view':{pos:[6.95,20.92],look:[5.2,26.8],pitch:-.07,fov:92},
    'Far end of the garden':{pos:[11.6,25.9],look:[4.9,19.8],pitch:-.07,fov:94},
    'Stone facade':corner,
    'In the garden':{pos:[12.75,23.0],look:[7.6,15.9],pitch:.05,fov:84},
    'Garden glazing':{pos:[6.35,23.3],look:[6.10,16.05],pitch:.045,fov:80},
    'Real site · rear gate':{pos:[8.42,20.7],look:[7.5,28.1],pitch:.05,fov:84},
    'Real site · timber neighbour':{pos:[12.8,19.9],look:[16,14.4],pitch:.12},
    'Real site · garden panorama':{pos:[10.1,26.4],look:[7.2,17.2],pitch:.03,fov:96},
    'North pergola':{pos:[5.985,24.6],look:[5.985,16.16],pitch:.035,fov:92},
  },
};

/** The part of a shape inside a rectangle. */
function clip(shape:Pt[],r:Rect):Pt[]{
  return ([[0,r.x,1],[0,r.X,-1],[1,r.y,1],[1,r.Y,-1]] as const).reduce((points,[k,edge,sign])=>points.flatMap((p,i)=>{
    const q=points[(i||points.length)-1],keep=(p[k]-edge)*sign>=0;
    if(keep===(q[k]-edge)*sign>=0)return keep?[p]:[];
    const t=(edge-q[k])/(p[k]-q[k]),cross:Pt=[q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t];
    return keep?[cross,p]:[cross];
  }),shape);
}
const extent=(shape:Pt[])=>Math.abs(shape.reduce((sum,[x,y],i)=>{const [u,v]=shape[(i||shape.length)-1];return sum+u*y-x*v;},0))/2;
/** Put a layout on this plot, clear of its lightwells. */
function settle(y:Drawn):YardPlan{
  const point=([u,v]:Pt):Pt=>[aside(u),v],light=['pistache','lemon','lagerstroemia'] as const;
  const patches=y.patches.map(p=>({...p,shape:p.shape.map(point)}));
  return {...y,
    pool:y.pool&&{outer:moved(y.pool.outer),water:moved(y.pool.water),steps:y.pool.steps.map(s=>({...s,r:moved(s.r)}))},
    patches:mainPlan?patches:patches.flatMap(p=>yardGrounds.map(g=>({...p,shape:clip(p.shape,g)})).filter(q=>extent(q.shape)>.01)),
    trees:y.trees.map((t,i)=>({...t,slot:`${y.id}.${i}`,x:aside(t.x),kind:t.kind??light[i%3]})),
    fittings:y.fittings.map(f=>({...f,x:aside(f.x)})),lights:y.lights.map(point),
    views:Object.fromEntries(Object.entries(y.views).map(([name,v])=>[name,{...v,pos:point(v.pos),look:point(v.look)}])) as YardPlan['views'],
  };
}
export const yardPlans=[plan,lane,terraceSide,east,compact,lawn].map(settle);
export const defaultYard:YardId='plan';
export const yardPlan=(id:YardId):YardPlan=>yardPlans.find(y=>y.id===id)!;
/** The same named viewpoint, moved clear of the pool and furniture of the chosen layout. */
export function yardStop(s:Stop,id:YardId=defaultYard):Stop{
  const view=(yardPlan(id).views as Partial<Record<string,YardView>>)[s.name];
  return view?{...s,pos:view.pos,look:view.look,pitch:view.pitch??s.pitch,minHorizontalFov:view.fov??s.minHorizontalFov}:s;
}
export const isYardView=(name:string)=>Object.hasOwn(plan.views,name);
/** Above the whole garden. Links use view=garden. */
export const gardenOverview=yardStop(stop('Garden from above',[0,0],[0,1]));
export const yardStops=[...yardTerraceViews,'Garden view','Far end of the garden','Stone facade'].map(name=>yardStop(stop(name,[0,0],[0,1])));

function within(shape:Pt[],x:number,y:number){
  let odd=false;
  for(let i=0,j=shape.length-1;i<shape.length;j=i++){
    const [a,b]=shape[i],[c,d]=shape[j];
    if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;
  }
  return odd;
}
export type Surface=Ground|'water'|'coping'|'grate';
/** Topmost finish at a point. Beds fill whatever is left inside the garden walls. */
export function groundAt(y:YardPlan,u:number,v:number):Surface|undefined{
  if(inside(rearWell,u,v)||inside(externalWell,u,v))return 'grate';
  if(!yardGrounds.some(r=>inside(r,u,v)))return;
  let top:Ground|undefined;
  for(const p of y.patches)if(within(p.shape,u,v))top=p.kind;
  if(top==='deck')return top;
  if(y.pool&&inside(y.pool.water,u,v))return 'water';
  if(y.pool&&inside(y.pool.outer,u,v))return 'coping';
  return top??'bed';
}
export const fittingItem=(f:Fitting):Item=>({k:'patioTable',x:f.x,y:f.y,w:f.w,d:f.d,a:f.a,style:0});
export const fittingRect=(f:Fitting)=>placedRect(fittingItem(f),rect(-f.w/2,-f.d/2,f.w/2,f.d/2));
export const fittingPoint=(f:Fitting,u:number,v:number)=>placedPoint(fittingItem(f),u,v);

/** Boxes that a visitor walks around. Loungers and turned chairs use their bounds. */
export function yardSolids(y:YardPlan,trees:readonly YardTree[]=y.trees):{r:Rect;h:number}[]{
  const tidy=(r:Rect,m:number)=>rect(r.x+m,r.y+m,r.X-m,r.Y-m);
  return [
    ...trees.map(t=>{const m=treeKind(t.kind).stem;return {r:rect(t.x-m,t.y-m,t.x+m,t.y+m),h:2.1};}),
    ...y.fittings.filter(f=>f.k!=='shower').map(f=>({r:f.a%90?tidy(fittingRect(f),.07):fittingRect(f),h:f.h})),
    {r:barCounter.back,h:.93},
    ...y.fittings.filter(f=>f.k==='shower').map(f=>({r:rect(f.x-.06,f.y-.06,f.x+.06,f.y+.06),h:f.h})),
    ...yardWalls.map(r=>({r,h:yardWallHeight})),
  ];
}

const cell=.10;
function areas(y:YardPlan){
  const totals:Record<Surface,number>={flag:0,slab:0,deck:0,lawn:0,bed:0,water:0,coping:0,grate:0};
  for(const r of yardGrounds)for(let v=r.y+cell/2;v<r.Y;v+=cell)for(let u=r.x+cell/2;u<r.X;u+=cell){
    const top=groundAt(y,u,v);
    if(top)totals[top]+=cell*cell;
  }
  // The raster only approximates the basin edge. Its drawn size is exact.
  if(y.pool){const {water:w,outer:o}=y.pool;totals.water=(w.X-w.x)*(w.Y-w.y);totals.coping=(o.X-o.x)*(o.Y-o.y)-totals.water;}
  return totals;
}

// Simplified house envelope south of the garden: two storeys and the tiled attic.
// Rays that pass below it are shaded. Neighbours, trees and the pergola are left out.
function houseHeight(x:number,y:number){
  let h=x>=0&&x<=11.89&&y>=0&&y<=16.16?3.40:0;
  if(x>=0&&x<=12.39&&y>=2.64&&y<=16.16)h=6.60;
  if(x>=.50&&x<=11.24&&y>=2.64&&y<=14.31)h=Math.max(h,10.50-.40*Math.abs(x-5.47));
  return h;
}
function lit(x:number,y:number,dx:number,dy:number,rise:number){
  // Plan y falls toward the house. Step by 20 cm until the ray clears the ridge.
  for(let t=.2;t*rise<10.5&&t<60;t+=.2)if(houseHeight(x+dx*t,y+dy*t)>t*rise)return false;
  return true;
}
export const sunDays=[['2026-06-21','21 Jun'],['2026-03-21','21 Mar'],['2026-12-21','21 Dec']] as const;
/** Hours of direct sun, averaged over the water (or the lawn centre) on a clear day. */
export function sunHours(area:Rect,date:string){
  const points=[.12,.31,.5,.69,.88].flatMap(u=>[.15,.5,.85].map((v):Pt=>[area.x+(area.X-area.x)*u,area.y+(area.Y-area.y)*v]));
  let hours=0;
  for(let minute=240;minute<1260;minute+=15){
    const sun=sunAt({date,minute,bearing:mapBearing});
    if(!sun||sun.elevation<5)continue;
    const flat=Math.hypot(sun.direction.x,sun.direction.z);
    const dx=sun.direction.x/flat,dy=-sun.direction.z/flat,rise=sun.direction.y/flat;
    hours+=.25*points.filter(([x,y])=>lit(x,y,dx,dy,rise)).length/points.length;
  }
  return hours;
}

const measured=new Map<YardId,ReturnType<typeof measure>>();
function measure(y:YardPlan){
  const a=areas(y),water=y.pool?.water,glass=rect(.92,16.16,mainPlan?10.97:11.02,16.16);
  const distance=water&&Math.hypot(Math.max(0,water.x-glass.X,glass.x-water.X),water.y-glass.Y);
  const sunny=water??bounds(y.patches.find(p=>p.kind==='lawn')!.shape);
  return {water:a.water,lawn:a.lawn,paving:a.flag+a.slab+a.coping,deck:a.deck,planting:a.bed,
    distance,sun:sunDays.map(([date])=>sunHours(sunny,date))};
}
export function yardFacts(id:YardId){
  let facts=measured.get(id);
  if(!facts){facts=measure(yardPlan(id));measured.set(id,facts);}
  return facts;
}
