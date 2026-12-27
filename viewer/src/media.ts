import { Group,Mesh,type MeshStandardMaterial } from 'three';
import { Batch } from './batch';
import type { Palette } from './materials';
import { random } from './materials';
import type { Item } from './plan';
import { screenHeight } from './plan';
import type { TvWall } from './options';

const fireBottom=.245,fireTop=.638;
type SurroundPalette=Pick<Palette,'charredOak'|'walnut'|'brushedOak'|'travertine'|'glow'|'fieldstone'|'stoneDepth'|'exposedConcrete'>;

export function mediaSize(width:number){
  const tv=width*.738;
  return {stone:width*.82,tv,height:screenHeight(tv),fire:width*.735};
}
export function screenFit(width:number,h:number){
  const bottom=Math.min(.956,h-.06-mediaSize(width).height);
  return {bottom,fire:bottom>=fireTop+.06};
}

function firebox(b:Batch,w:number,front:number,p:Palette){
  const low=fireBottom,high=fireTop,depth=.148;
  b.box(0,front+depth,low,w,.012,high-low,p.black);
  b.picture(0,front+depth-.009,low+.019,w-.018,high-low-.031,p.flame);
  for(const s of [-1,1]){
    b.box(s*(w/2-.009),front+depth/2,low,.018,depth,high-low,p.gunmetal);
    b.box(0,front+depth/2,s<0?low:high-.017,w,depth,.017,p.black);
    b.box(s*(w/2-.009),front,low,.023,.015,high-low,p.black,.003);
    b.box(0,front,s<0?low:high-.022,w,.015,.022,p.black,.003);
  }
  const r=random(712);
  for(let j=0;j<86;j++){
    const x=(r()-.5)*(w-.13);
    b.ball(x,front+.038+r()*.071,low+.018,.022+r()*.045,.023,.018+r()*.026,j%4?p.coal:p.ember,7);
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*w*.124;
    b.rod(x-.106,front+.077,low+.057,x+.108,front+.060,low+.06+.065*r(),.026,p.charredOak,.014,10);
  }
  b.picture(0,front+.006,low+.02,w-.04,high-low-.04,p.smokedGlass);
}

function originalSurround(b:Batch,w:number,d:number,h:number,hearth:boolean,p:SurroundPalette){
  const size=mediaSize(w),face=-d/2+.056,top=h-.025,base=.14;
  const rim=(w-size.stone)/2;
  b.box(0,d/2-.012,.01,w,.024,top-.01,p.charredOak);
  for(const s of [-1,1]){
    const x=s*(w-rim)/2;
    b.box(x,.015,.024,rim,d-.046,top-.024,p.walnut);
    const n=Math.max(3,Math.round(rim/.041));
    for(let j=0;j<n;j++)b.box(x+((j+.5)/n-.5)*rim,-d/2+.025,.024,rim/n-.009,.028,top-.024,p.brushedOak,.003);
  }
  const stone=(x:number,width:number,z:number,Z:number)=>{
    b.box(x,(face+d/2)/2,z,width,d/2-face,Z-z,p.travertine,.004);
  };
  if(hearth&&!screenFit(w,h).fire){
    stone(0,size.stone,.01,top);
  }else if(hearth){
    stone(0,size.stone,base,fireBottom);
    for(const s of [-1,1])stone(s*(size.stone+size.fire)/4,(size.stone-size.fire)/2,fireBottom,fireTop);
    stone(0,size.stone,fireTop,top);
    b.box(0,.02,.036,size.stone-.046,d-.07,base-.036,p.charredOak);
    b.box(0,0,.114,size.stone,d,.055,p.travertine,.006);
    b.box(0,face+.002,.104,size.stone-.062,.016,.01,p.glow);
  }else{
    stone(0,size.stone,.49,top);
    b.box(0,0,.175,size.stone,d,.312,p.brushedOak,.009);
    for(let j=-1;j<=1;j++)b.box(j*size.stone/3,face-.05,.184,size.stone/3-.005,.012,.292,p.walnut,.002);
  }
}

/** A stone from the supplier catalogue, with its real relief in metres. */
export interface CatalogueStone {key:string;material:MeshStandardMaterial;relief:number;fine:boolean;recess:(x:number,z:number)=>number}
function cladding(b:Batch,w:number,d:number,h:number,stone:boolean,p:SurroundPalette,pick?:CatalogueStone){
  const half=w/2,opening=mediaSize(w).fire/2,face=-d/2+.056,depth=d/2-face;
  const mat=pick?.material??(stone?p.fieldstone:p.exposedConcrete),fire=screenFit(w,h).fire;
  const depthAt=pick?.recess??p.stoneDepth,pitch=pick?.fine?.0135:.026;
  if(pick)stone=pick.relief>3.5;
  // Unroll both returns and the front as one surface. Use the same UVs and
  // grid edges above and below the real opening, not three restarted tiles.
  const xs=[-half-depth,-half,-opening,opening,half,half+depth],zs=[0,fireBottom,fireTop,h];
  const divisions=(length:number)=>stone?Math.ceil(length/pitch):1;
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
    if(fire&&i===2&&j===1)continue;
    const width=xs[i+1]-xs[i],height=zs[j+1]-zs[j];
    b.surface(divisions(width),divisions(height),(u,v)=>{
      const s=xs[i]+width*u,z=zs[j]+height*v,x=Math.max(-half,Math.min(half,s));
      const turn=Math.abs(s-x);
      const lip=fire?Math.max(Math.abs(x)-opening,fireBottom-z,z-fireTop,0):h;
      const recess=stone?Math.min(lip,z,h-z,depthAt(x,z))*(1-turn/depth):0;
      return [x,face+turn+recess,z];
    },mat,width,height,false,[xs[i],zs[j]]);
  }
  b.surface(1,1,(u,v)=>[w*(u-.5),face+depth*v,h],mat,w,depth);
}

export function buildTvWall(i:Item,h:number,p:SurroundPalette,oakWing=0){
  const group=new Group(),b=new Batch();
  group.name='Fireplace surrounds';
  group.position.set(i.x,0,-i.y);group.rotation.y=i.a*Math.PI/180;
  if(oakWing){
    const grooves=Math.round(oakWing/.045),step=oakWing/grooves;
    for(const side of [-1,1]){
      const edge=i.w/2;
      b.box(side*(edge+oakWing/2),i.d/2-.009,0,oakWing,.018,h,p.walnut);
      for(let j=0;j<grooves;j++){
        b.box(side*(edge+(j+.5)*step),i.d/2-.026,.016,step-.006,.018,h-.024,p.brushedOak,.002);
      }
      b.box(side*(edge+.012),i.d/2-.036,.04,.009,.004,h-.08,p.glow);
    }
    group.add(b.finish('Fluted oak and recessed light'));
  }
  originalSurround(b,i.w,i.d,h,true,p);
  const original=b.finish('Honed stone and oak');
  cladding(b,i.w,i.d,h,true,p);
  const stone=b.finish('Natural stone');
  cladding(b,i.w,i.d,h,false,p);
  const concrete=b.finish('Exposed concrete');
  group.add(original,stone,concrete);
  let quarried:Group|undefined,laid='';
  function select(finish:TvWall,pick?:CatalogueStone){
    original.visible=!pick&&finish==='original';stone.visible=!pick&&finish==='stone';concrete.visible=!pick&&finish==='concrete';
    if(pick&&pick.key!==laid){
      quarried?.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
      quarried?.removeFromParent();
      cladding(b,i.w,i.d,h,true,p,pick);
      quarried=b.finish('Catalogue stone');group.add(quarried);laid=pick.key;
    }
    if(quarried)quarried.visible=!!pick;
  }
  select('original');
  return {group,select};
}

export function wallScreen(b:Batch,width:number,face:number,bottom:number,p:Palette){
  const height=screenHeight(width);
  b.box(0,face-.006,bottom+.04,width-.10,.012,height-.08,p.coal);
  b.box(0,face-.026,bottom,width,.032,height,p.black,.006);
  b.box(0,face-.044,bottom+.012,width-.018,.005,height-.021,p.television,.002);
  b.box(0,face-.044,bottom-.001,.06,.006,.007,p.gunmetal);
}

const screenBase=.83;
export function mediaFixtures(b:Batch,w:number,d:number,h:number,hearth:boolean,p:Palette,cabinet=b){
  const size=mediaSize(w),face=-d/2+.056,fit=screenFit(w,h);
  if(!hearth)originalSurround(cabinet,w,d,h,false,p);
  else if(fit.fire)firebox(b,size.fire,face,p);
  wallScreen(b,size.tv,face,hearth?fit.bottom:screenBase,p);
}

// Fit the surround under the rafters without stretching the picture as the unit moves.
export function atticMedia(i:Item,clear:number,p:Palette){
  const b=new Batch(),housing=new Batch();
  mediaFixtures(b,i.w,i.d,clear,false,p,housing);
  const screen=b.finish('Screen'),cabinet=housing.finish('TV cabinet');
  b.disc(0,0,.019,i.w*1.29,i.d*1.38,p.shadow);
  const group=b.finish('A: media');
  group.add(cabinet,screen);
  const top=screenBase+mediaSize(i.w).height;
  return {group,fit(h:number){
    cabinet.scale.y=Math.min(1,h/clear);
    const scale=Math.min(1,(h-.025)/top);
    screen.scale.set(scale,scale,1);
  }};
}
