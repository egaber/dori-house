import { Group,Mesh } from 'three';
import { Batch } from './batch';
import { cabinetTrim,islandDrawers,frontIsland,fruitDish,hangingLight,induction,slab,spinPendant,top,wallRun,wineCooler,cup,tower,tallCabinets,type CabinetDetail } from './kitchen';
import { selected } from './designLibrary';
import type { StylePaints } from './styleMaps';
import { eastBank,withEastKitchen } from './eastKitchen';
import { moves,pieceKey,shifted,type Arrangement } from './furniture';
import type { HomeDesign } from './homeDesign';
import { placedPoint } from './plan';
import { frontBody,isGardenRun,isGardenIsland,islandLayout,islandSeats } from './gardenDesign';
import type { GardenDesign,GroundOptions } from './gardenDesign';
import type { Palette } from './materials';
import type { Item,Level,Pt } from './plan';
import { counterStool,placeFurniture } from './seating';

const under=top-slab,toe=.099;

function display(b:Batch,l:number,r:number,y:number,p:Palette&CabinetDetail){
  const w=r-l,x=(l+r)/2,h=under-toe;
  b.box(x,y+.195,toe,w,.016,h,p.litOak);
  for(const side of [-1,1])b.box(x+side*(w/2-.009),y+.09,toe,.018,.217,h,p.brushedOak);
  for(const z of [toe,.36,.609,under-.019]){
    b.box(x,y+.09,z,w-.036,.196,.019,p.litOak,.002);
    b.box(x,y-.01,z,w-.035,.005,.009,p.bronze);
    if(z>toe)b.box(x,y-.012,z-.004,w-.042,.006,.005,p.glow);
  }
  const v=y+.084;
  for(let j=0;j<3;j++){
    const X=l+w*(.13+.096*j);
    b.turned(X,v,.118,[[0,0],[.052,0],[.064,.012],[.069,.105],[.049,.138],[.024,.149],[.024,.184],[.018,.183],[.018,.138]],j===1?p.ceramic:p.chalk,20);
  }
  for(let j=0;j<3;j++)for(let k=0;k<4+j;k++)
    b.turned(l+w*(.53+.16*j),v,.118+.017*k,[[0,0],[.048,0],[.083,.023],[.081,.030],[.046,.011],[0,.011]],p.porcelain,24);
  for(let j=0;j<4;j++){
    const X=l+w*(.105+.115*j);
    for(let k=0;k<3;k++)b.turned(X,v,.379+.039*k,[[0,0],[.042,.002],[.060,.019],[.068,.058],[.064,.061],[.042,.015],[0,.011]],j%2?p.tableware??p.sage:p.chalk,24);
    cup(b,l+w*(.538+.111*j),v,.379,1.18,p,j%2?p.pine:p.porcelain);
  }
  for(let j=0;j<Math.floor((w-.10)/.115);j++){
    const X=l+.104+j*.115;
    b.cyl(X,v,.628,.036,.035,.004,p.glass);
    b.cyl(X,v,.632,.003,.003,.086,p.glass,10);
    b.turned(X,v,.715,[[0,0],[.022,.007],[.038,.025],[.043,.058],[.034,.112],[.032,.112],[.041,.058],[.036,.026],[0,.004]],p.glass,16);
    b.turned(X,v,.825,[[.032,0],[.035,0],[.034,.002],[.032,.002]],p.steel,16);
  }
  // One uninterrupted bronze-framed pane, recessed clear of the tucked stool backs.
  b.box(x,y-.021,toe+.014,w-.028,.006,h-.028,p.smokedGlass);
  for(const z of [toe,under-.017])b.box(x,y-.022,z,w,.021,.017,p.gunmetal,.002);
  for(const u of [l+.009,r-.009])b.box(u,y-.022,toe,.018,.021,h,p.gunmetal,.002);
  b.box(r-.036,y-.040,.402,.012,.018,.183,p.brass,.003);
}

function reeded(b:Batch,l:number,r:number,y:number,p:Palette){
  const count=Math.round((r-l)/.034),pitch=(r-l)/count;
  b.box((l+r)/2,y+.012,toe,r-l,.024,under-toe,p.walnut);
  for(let j=0;j<count;j++)b.box(l+(j+.5)*pitch,y-.006,toe,pitch-.003,.023,under-toe-.004,p.brushedOak,.009);
}

function islandPanels(body:Group,p:Palette&CabinetDetail,fit:{start:number;displayEnd:number;last:number;face:number;back:number;cookEnd:number;d:number},stoneUV?:(x:number,y:number,z:number)=>Pt){
  const {start,displayEnd,last,face,back,cookEnd,d}=fit;
  const variant=(name:string,make:(b:Batch)=>void)=>{
    const b=new Batch();make(b);const model=b.finish(name);body.add(model);return model;
  };
  const ends={
    waterfall:variant('Waterfall',b=>{
      b.box(cookEnd-slab/2,0,0,slab,d,under,p.paleQuartz,.002,stoneUV);
      b.box((last+cookEnd-slab)/2,(face+back)/2,toe,cookEnd-slab-last,back-face,under-toe,p.brushedOak);
    }),
    oak:variant('Plain oak end',b=>b.box(last+.009,(face+back)/2,toe,.018,back-face,under-toe,p.brushedOak,.003)),
    fluted:variant('Fluted oak end',b=>b.at(last,0,0,90,()=>reeded(b,face,back,0,p))),
  };
  const panel=variant('Oak fronts',b=>{
    const n=Math.round((displayEnd-start)/.52),dw=(displayEnd-start)/n;
    for(let j=0;j<n;j++){
      const x=start+(j+.5)*dw;
      b.box(x,face-.011,toe+.003,dw-.004,.022,under-toe-.006,p.brushedOak,.002);
      cabinetTrim(b,x,face-.022,toe+.004,dw-.006,under-toe-.008,p.brushedOak,p);
    }
  });
  const flutes=variant('Fluted fronts',b=>reeded(b,start,displayEnd,face,p));
  const vitrine=variant('Glass display',b=>display(b,start,displayEnd,face,p));
  return (design:GardenDesign)=>{
    for(const [key,end] of Object.entries(ends))end.visible=design.islandEnd===key;
    vitrine.visible=design.islandFront==='glass';
    panel.visible=!vitrine.visible&&design.islandEnd!=='fluted';
    flutes.visible=!vitrine.visible&&design.islandEnd==='fluted';
  };
}

function southKitchen(l:Level,p:Palette,group:Group,nodes:Map<Item,Group>){
  const fixed=new Batch();
  for(const item of l.items)if(item.k==='kitchen'&&item.fit==='sink-niche'&&!item.deleted)
    fixed.at(item.x,item.y,0,item.a,()=>wallRun(fixed,item,l.clear,p,false));
  group.add(fixed.finish('South sink and tall cabinets'));
  const i=l.items.find(item=>item.k==='island'&&item.fit==='pine');
  if(!i||i.k!=='island')return;
  const base=new Group(),island=new Batch();
  base.name='South island';base.position.set(i.x,0,-i.y);base.rotation.y=i.a*Math.PI/180;
  nodes.set(i,base);
  frontIsland(island,i,l.clear,p);
  base.add(island.finish('Six oak stools, induction and brass pendants'));group.add(base);
  const {left,right,front,back,w}=frontBody(i);
  return islandPanels(base,p,{start:left,displayEnd:right,face:front,back,last:w/2,cookEnd:i.w/2,d:i.d});
}

function paletteFor(base:Palette,wing:'N'|'S',paints?:StylePaints):Palette&CabinetDetail{
  if(!paints)return base;
  return {...base,profile:selected(paints.book,'kitchen',wing)?.profile,tableware:base.sage,
    sage:paints.bind(base.sage,'kitchen',wing),brushedOak:paints.bind(base.brushedOak,'kitchen',wing,'island'),
    insert:paints.bind(base.brushedOak,'kitchen',wing,'insert'),
    paleQuartz:paints.bind(base.paleQuartz,'counter',wing),marble:paints.bind(base.marble,'counter',wing)};
}
export function buildGardenKitchen(l:Level,palette:Palette,nodes=new Map<Item,Group>(),paints?:StylePaints){
  const i=l.items.find(isGardenIsland);
  if(!i)return;
  const p=paletteFor(palette,'N',paints),south=paletteFor(palette,'S',paints);
  const group=new Group(),base=new Group(),fixed=new Batch();
  group.name='Ground floor kitchens';base.name='Garden island';
  const selectSouth=southKitchen(l,south,group,nodes);
  const key=pieceKey(l,i);
  group.add(base);
  base.position.set(i.x,0,-i.y);base.rotation.y=i.a*Math.PI/180;
  nodes.set(i,base);
  const bank=l.eastKitchen?new Batch():undefined;
  if(bank)tallCabinets(bank,eastBank({}).d,l.clear,p);
  const storage=bank?.finish('East tall cabinets & fridge');
  if(storage){
    storage.visible=false;
    storage.rotation.y=-Math.PI/2;group.add(storage);
  }
  const runs=[false,true].map(swap=>{
    const run=new Batch();
    for(const item of l.items)if(item.k==='kitchen'&&isGardenRun(l,item)&&!item.deleted){
      run.at(item.x,item.y,0,item.a,()=>{
        run.disc(0,0,.019,item.w*1.29,item.d*1.38,p.shadow);
        wallRun(run,item,l.clear,p,true,swap);
      });
      if(item.fit==='appliance-wall'||item.fit==='return'){
        const fridge=l.items.find(q=>q.k==='fridge'&&q.fit==='tower'&&!q.deleted);
        if(fridge){
          const [dx,dy]=placedPoint({...item,x:0,y:0},swap&&item.fit==='appliance-wall'?1.19:0,0);
          run.at(fridge.x+dx,fridge.y+dy,0,fridge.a,()=>tower(run,fridge.w,fridge.d,l.clear,p,true));
        }
      }
    }
    const model=run.finish(swap?'Swapped coffee and appliance wall':'Original coffee and appliance wall');
    group.add(model);return model;
  });
  const {hand,hob,cookEnd,start,deep,last,face,spine,back,wineW,wineX,displayEnd,drawers,pitch}=islandLayout(i);
  const body=new Group();body.scale.x=hand;base.add(body);
  const mid=(start+last)/2,short=(start+deep)/2,wide=(deep+last)/2;
  fixed.disc(mid,0,.008,last-start+.42,i.d*1.1,p.shadow);
  // The narrow spine leaves knee space on both sides. Only the cooking half
  // has full-depth drawers on the work-aisle side.
  fixed.box(mid,.016,0,last-start-.076,spine-face-.07,toe,p.coal);
  fixed.box(wide,(back+spine)/2,0,last-deep-.076,back-spine,toe,p.coal);
  const shelfBack=face+.205;
  fixed.box(short,(shelfBack+spine)/2,toe,deep-start,spine-shelfBack,under-toe,p.brushedOak);
  fixed.box(start+.008,(face+shelfBack)/2,toe,.016,shelfBack-face,under-toe,p.brushedOak);
  fixed.box(displayEnd+.007,face+.148,toe,.014,.296,under-toe,p.brushedOak);
  fixed.box(last-.007,(face+back)/2,toe,.014,back-face,under-toe,p.brushedOak);
  fixed.box(deep+.007,(spine+back)/2,toe,.014,back-spine,under-toe,p.brushedOak);
  if(deep>start)fixed.box(short,spine+.008,toe,deep-start,.016,under-toe,p.brushedOak,.003);
  for(let j=0;j<drawers;j++){
    const x=deep+(j+.5)*pitch;
    islandDrawers(fixed,x,back+.022,pitch,toe,under,[.357,.623],face,x+pitch/2>displayEnd,p);
  }
  // Cut from the same slab, with a grey vein crossing the fold on every island width.
  const stoneUV=(x:number,y:number,z:number):[number,number]=>[2.66+x-cookEnd+top-z,y];
  fixed.box(0,0,under,i.w,i.d,slab,p.paleQuartz,.003,stoneUV);
  induction(fixed,hand*hob.x,hob.y,top,hob.w,p,false,hob.d);
  fruitDish(fixed,-.19,p);
  for(let j=-1;j<=1;j++)hangingLight(fixed,j*i.w*.31,0,light=>spinPendant(light,0,l.clear,.16,p));
  body.add(fixed.finish('Island worktop and domino hob'));
  const wine=new Batch();wineCooler(wine,wineX,face,wineW,p);body.add(wine.finish('Wine cooler'));
  const selectGarden=islandPanels(body,p,{start,displayEnd,last,face,back,cookEnd,d:i.d},stoneUV);

  const stool=new Batch();counterStool(stool,p);
  const prototype=stool.finish('Oak stool');
  const stools=islandSeats(i).map((seat,j)=>{
    const chair=prototype.clone();chair.name=`Oak stool ${j+1}`;chair.rotation.y=seat.a*Math.PI/180;
    base.add(chair);return chair;
  });
  const tops:{mesh:Mesh;finishes:Palette}[]=[];
  group.traverse(o=>{
    if(o instanceof Mesh&&(o.material===p.paleQuartz||o.material===south.paleQuartz))
      tops.push({mesh:o,finishes:o.material===p.paleQuartz?p:south});
  });
  const place=(d:GroundOptions&Arrangement&Partial<Pick<GardenDesign,'stools'>>)=>{
    if(storage){
      const {x,y}=eastBank(d);
      storage.position.set(x,0,-y);
      storage.visible=!!d.eastCabinets;
    }
    placeFurniture(base,shifted(withEastKitchen(l,d,[i])[0],moves(d)[key]));
    islandSeats(i,d.stools).forEach(({x,y},j)=>stools[j].position.set(x,0,-y));
  };
  const select=(d:GardenDesign&Partial<HomeDesign>&GroundOptions&Arrangement)=>{
    place(d);
    runs[0].visible=!d.kitchenSwap;runs[1].visible=!!d.kitchenSwap;
    for(const {mesh,finishes} of tops)mesh.material=d.worktop==='marble'?finishes.marble:finishes.paleQuartz;
    selectGarden(d);selectSouth?.(d);
  };
  return {group,select,place};
}
