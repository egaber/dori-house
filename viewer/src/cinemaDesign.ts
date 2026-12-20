import { item,placedPoint,screenHeight,stop,win } from './plan';
import type { Level,Wall } from './plan';

export type Projection='up'|'down'|'on';
export const gardenSofa=item('sofa',7.78,13.83,2.64,.94,90);
const width=2.40;
export const cinemaScreen={x:11.62,y:gardenSofa.y,width,height:screenHeight(width),bottom:1.02,cassetteDepth:.126,cassetteWidth:width+.18};
export const eastGlass='East glass';

// The east lightwell is directly outside. Combine G12 and G13 without adding a walk-through.
export function eastFront(l:Level,w:Wall):Wall{
  if(!(l.cinema||l.central)||w.axis!=='y')return w;
  const a=w.gaps.find(g=>g.id==='G12'),b=w.gaps.find(g=>g.id==='G13');
  if(!a||!b)return w;
  const glass=win(eastGlass,a.at,b.at+b.w-a.at,l.clear,0);
  return {...w,gaps:w.gaps.filter(g=>g!==b).map(g=>g===a?glass:g)};
}

const west={...gardenSofa,style:3};
const east={...west,x:cinemaScreen.x-.13-west.d/2,a:-90};
const center=(west.x+east.x)/2;
export const cinemaSeating=[
  item('rug',center,14.01,3.55,3.14),west,east,
  item('entryArmchair',center-.56,15.40,.89,.86),item('entryArmchair',center+.56,15.40,.89,.86),
  item('coffee',center,13.74,1.10,.84,90),
];
export const cinemaSeat={
  id:'G',north:false,outside:false,seat:placedPoint(west,0,-.08),stand:placedPoint(west,0,-west.d/2-.32),
  eye:1.25,yaw:-Math.PI/2,
} as const;
export const cinemaView=stop('Cinema sofa',cinemaSeat.stand,[cinemaScreen.x,cinemaScreen.y],.075,62,60);
export const cinemaOverview=stop('Garden living',[7.72,11.49],[9.65,14.22],-.13,100,65);
export const projectorView=stop('Ceiling projector',[10.19,12.69],[west.x,west.y],.28,75,68);
