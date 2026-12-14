import { entrance, fitted, H, item, stop, V, win } from './plan';
import type { Level } from './plan';
import { readDesign } from './gardenDesign';
import type { RailFinish } from './materials';

export const options = [
  {id:'placement', sheet:2, label:'Alternate placement', date:'13 Dec'},
  {id:'kitchen', sheet:0, label:'East corner · Kitchen', date:'13 Dec'},
  {id:'living', sheet:1, label:'East corner · Living', date:'13 Dec'},
  {id:'north', sheet:4, label:'North entry', date:'26 Nov'},
  {id:'east', sheet:3, label:'East entry', date:'19 Nov'},
] as const;
const selection=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
export const lightLabels={day:'Daylight',late:'Golden hour',night:'Night'};
export type Light=keyof typeof lightLabels;
const light=selection.get('light');
export const initialLight:Light=light==='late'||light==='night'?light:'day';
export const initialDesign=readDesign(selection);
export const activePlan=options.find(o=>o.id===selection.get('plan'))??options[0];
export const startSouth=selection.get('wing')==='south';
export type OfficeLayout='office'|'bridge';
export const initialOffice:OfficeLayout=selection.get('office')==='bridge'?'bridge':'office';
export function readRailFinish(value:string|null):RailFinish{
  const rgb=value?.match(/^#?([0-9a-f]{6})$/i);
  return rgb?`#${rgb[1].toLowerCase()}`:value==='white'?'white':'black';
}
export const initialRail=readRailFinish(selection.get('railColor')??selection.get('mesh'));
export type StairStyle='original'|'steel';
export type Railing='mesh'|'bars'|'glass'|'iron';
export const initialStairs:StairStyle=selection.get('stairs')==='steel'?'steel':'original';
const railing=selection.get('railing');
export const initialRailing:Railing=railing==='glass'||railing==='bars'||railing==='iron'?railing:'mesh';
export const initialChairs=selection.get('chairs')==='sling'?'sling':'upholstered';
export type TvWall='original'|'stone'|'concrete';
export type StairWall='plaster'|'concrete';
const tvWall=selection.get('tvWall');
export const initialTvWall:TvWall=tvWall==='stone'||tvWall==='concrete'?tvWall:'original';
const southTv=selection.get('southTv');
export const initialSouthTv:TvWall=southTv==='stone'||southTv==='original'?southTv:'concrete';
export const initialStairWall:StairWall=selection.get('stairWall')==='concrete'?'concrete':'plaster';

// Ground-floor fit-outs in the common placement model's coordinate system.
export function arrange(g:Level,id:typeof options[number]['id']){
  if(id==='placement')return;
  const east=id==='east',north=id==='north',living=id==='living';
  g.items=g.items.filter(i=>i.y<11.2 && i.k!=='fridge');
  const facade=g.walls.find(w=>w.line===16.05)!;
  const side=g.walls.find(w=>w.line===11.86)!;
  const garden=win('G01',.94,3,2.8,undefined,true);
  const entry=entrance('G11',east?11.18:14.82);
  side.gaps=[side.gaps[0]];
  if(!north)side.gaps.push(entry);
  if(living){
    facade.gaps=[win('G02',3.5,3,2.8,undefined,true),win('G03',7.1,3.7,2.8)];
    g.items.push(
      fitted({k:'kitchen',fit:'appliance-wall'},.53,13.35,5.13,.60,90),
      fitted({k:'fridge',fit:'tower'},.53,10.37,.80,.60,90),
      fitted({k:'island',fit:'oak'},2.61,12.44,2.55,1.20,90),
      item('dining',2.56,15,1.18,.89),
      item('rug',9.34,13.52,4.16,2.86),item('sofa',9.34,14.7,2.64,.94),
      item('coffee',9.34,12.9,1.12,.84),item('entryArmchair',7.26,12.97,.84,.82,90),
      item('entryArmchair',10.89,13.72,.84,.82,-90),item('media',11.61,13.13,1.98,.28,-90,1));
    g.stops[0]=stop('Garden living',[5.41,13.52],[9.44,13.44],-.12);
    g.stops[7]=stop('Welcome bench',[10.12,13.34],[10.2,10.88],-.09);
  }else{
    facade.gaps=[garden];
    if(north){
      facade.hi=5.04;
      g.walls.push(V(4.93,14.8,15.94,.22),H(14.91,5.04,6.84,.22,[entrance('G02',5.34,1.2)]),
        V(6.95,14.8,15.94,.22),H(16.05,6.84,11.97,.22,[win('G03',7.65,2.8,2.8)]));
      g.stops[9]=stop('Front door view',[5.96,14.64],[6.53,11.18],-.1);
    }else facade.gaps.push(win('G02',4.48,east?1.95:3,2.8,undefined,true));
    if(east){
      facade.gaps.push(win('G03',7.98,2.44,1.46,1.04));
      g.items.push(fitted({k:'kitchen',fit:'window-run'},9.15,15.63,4.98,.60,0),
        fitted({k:'island',fit:'oak'},9.35,13.62,2.91,1,0));
    }else{
      side.gaps.push(win('G12',12.49,1.45,1.38,1.04));
      side.gaps.sort((a,b)=>a.at-b.at);
      g.items.push(fitted({k:'kitchen',fit:'window-run'},11.44,13.09,3.25,.60,-90),
        fitted({k:'island',fit:'oak'},north?9.4:9.12,13.6,2.52,north?1.1:1.2,-90));
      if(!north)facade.gaps.push(win('G03',8.02,3,2.8));
    }
    // Leave a path around the low end of the shared G-to-01 flight.
    g.items.push(item('rug',2.2,11.72,3.78,3.57),item('sofa',4.17,12.10,2.64,.94,-90),
      item('coffee',2.2,11.68,1.1,.84),item('entryArmchair',1.32,10.05,.84,.82,180),
      item('entryArmchair',2.80,10.56,.84,.82,180),item('media',.36,11.78,2,.28,90,1));
    if(east||north)g.items.push(item('dining',2.31,14.94,1.32,1));
    g.stops[0]=stop('Garden living',[4.94,14.34],[2.07,11.3],-.14);
    g.stops[2]=stop('Garden kitchen',[7.13,13.37],[10.6,14.02],-.11);
    g.stops[6]=stop('Garden entry closets',[7.68,12.16],[10.2,10.88]);
    g.stops[7]=stop('Welcome bench',[10.54,12.34],[10.2,10.88],-.12);
  }
  if(!east&&!north)g.stops[9]=stop('Front door view',[11.53,15.38],[6.72,13.67]);
}
