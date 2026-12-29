import * as T from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { inside,sillOf,wallParts,footprint,placedRect } from './plan';
import { withEntry } from './entry';
import type { EntryDesign } from './homeDesign';
import { visibleWalls } from './gardenDesign';
import { coarse,depthLayer } from './stage';
import { defaultFrontDoor } from './frontDoor';
import { clearKitchenGlass,eastBank } from './eastKitchen';
import { cinemaScreen,eastGlass } from './cinemaDesign';
import { centralHearth,tvTop,tvTransom } from './centralDesign';
import type { GardenDesign,GroundOptions } from './gardenDesign';
import type { Level,Rect } from './plan';
import type { Palette } from './materials';
import type { Light } from './options';

function crosses(x:number,y:number,X:number,Y:number,r:Rect){
  let a=.015,b=.985;
  for(const [p,d,lo,hi] of [[x,X-x,r.x,r.X],[y,Y-y,r.y,r.Y]]){
    if(Math.abs(d)<1e-8){if(p<lo||p>hi)return false;continue;}
    const u=(lo-p)/d,v=(hi-p)/d;a=Math.max(a,Math.min(u,v));b=Math.min(b,Math.max(u,v));
  }return a<=b;
}
export class RoomLight {
  private portals:T.RectAreaLight[]=[];
  private probe:T.WebGLRenderTarget|null=null;
  // Use a normalized local probe: a single non-finite grazing highlight in a
  // float cube can poison the roughness convolution for the entire room.
  // As large as the outdoor one, or every glossy finish would need a second shader indoors.
  private cube=new T.WebGLCubeRenderTarget(256,{type:T.UnsignedByteType,colorSpace:T.SRGBColorSpace,generateMipmaps:false});
  private eye=new T.CubeCamera(.08,90,this.cube);
  private pmrem:T.PMREMGenerator;
  private reflective:T.MeshStandardMaterial[];
  private key='';
  /** The next of the six sides to draw, or none. */
  private side=-1;
  constructor(private r:T.WebGLRenderer,scene:T.Scene,p:Palette){
    RectAreaLightUniformsLib.init();
    this.reflective=[p.lacquer,p.inset,p.sage,p.pine,p.brass,p.gold,p.television,p.travertine,p.smokedQuartz,p.paleQuartz,p.marble,p.gunmetal,p.smokedGlass,p.chrome,p.bronze,p.steel,p.screen,p.glass,p.windowGlass,p.frosted,p.reeded,p.mirror,p.oakFloor,p.water,p.porcelain];
    for(const m of this.reflective)m.userData.reflectsRoom=true;
    this.eye.layers.enable(1);this.eye.layers.enable(depthLayer);this.pmrem=new T.PMREMGenerator(r);
    for(const side of this.eye.children)coarse(side as T.PerspectiveCamera);
    for(let k=0;k<3;k++){
      const a=new T.RectAreaLight(0xe9f1ff,0,1,1);a.userData.daylightProxy=true;this.portals.push(a);scene.add(a);
    }
  }
  invalidate(){this.key='';}
  update(l:Level,x:number,y:number,light:Light,interior:boolean,fast:boolean,glazing:GardenDesign['glazing'],entry:EntryDesign&GroundOptions,screenDown=false){
    const late=light==='late';
    const indoor=interior&&l.floor.some(r=>inside(r,x,y));
    const walls=visibleWalls(l,glazing,{...defaultFrontDoor,...entry});
    const blockers=indoor?walls.flatMap(w=>wallParts(w,l.clear)).filter(s=>s.type==='wall'&&s.bottom<1.6&&s.top>1.6).map(s=>s.bounds):[];
    const covered=l.central&&entry.centralTv&&tvTop(l,entry.tvHeight)>1.6;
    const bank=l.eastKitchen&&entry.eastCabinets?footprint(eastBank(entry)):undefined;
    if(indoor){
      if(covered)blockers.push(footprint(centralHearth));
      if(bank)blockers.push(bank);
      for(const {unit:i,bench,cubbies} of withEntry(l,entry))if(bench){
        for(const part of bench.parts)if(part.low<1.6&&part.high>1.6)blockers.push(placedRect(i,part.r));
      }else if(cubbies||(i.k==='closet'&&i.style===1))blockers.push(footprint(i));
    }
    const apertures=indoor&&light!=='night'?walls.flatMap(w=>(bank?w.gaps.flatMap(g=>clearKitchenGlass(g,bank)):w.gaps).filter(g=>g.id&&!g.leaf).map(g=>{
      const cx=w.axis==='x'?g.at+g.w/2:w.line,cy=w.axis==='y'?g.at+g.w/2:w.line;
      const into=l.floor.some(r=>inside(r,cx+(w.axis==='y'?.30:0),cy+(w.axis==='x'?.30:0)))?1:-1;
      const dx=w.axis==='y'?into:0,dy=w.axis==='x'?into:0,px=cx+dx*.16,py=cy+dy*.16;
      const area=g.w*g.h;
      const coveredHeight=Math.max(0,sillOf(g)+g.h-Math.max(sillOf(g),cinemaScreen.bottom));
      const occlusion=g.id===eastGlass&&screenDown?Math.min(g.w,cinemaScreen.width)*coveredHeight/area:0;
      const open=(1-occlusion)*(g.glass==='frosted'?.90:g.glass==='reeded'?.96:1);
      return {id:g.id!,px,py,dx,dy,z:sillOf(g)+g.h/2,w:g.w,h:g.h,open,score:open*area/(1+(px-x)**2+(py-y)**2)};
    })).filter(v=>!blockers.some(r=>!(v.id===tvTransom&&inside(r,v.px,v.py))&&crosses(x,y,v.px,v.py,r))).sort((a,b)=>b.score-a.score).slice(0,3):[];
    const next=[l.id,light,indoor,fast,screenDown,covered,bank?.y,entry.worktopWindow,entry.openWest,Math.floor(x/4),Math.floor(y/5),...apertures.map(g=>g.id).sort()].join('/');
    if(next===this.key)return;this.key=next;
    this.portals.forEach((a,i)=>{
      const g=apertures[i];a.intensity=g?g.open*(late?1.55:2.55):0;
      if(g){a.width=g.w*.94;a.height=g.h*.90;a.color.set(late?0xffead1:0xe9f1ff);
        a.position.set(g.px+l.offset[0],l.ffl+g.z,-g.py-l.offset[1]);a.lookAt(a.position.x+g.dx,a.position.y,a.position.z-g.dy);}
      a.updateMatrixWorld();
    });
    this.side=-1;
    if(!indoor||fast){this.reflect();return;}
    // Sample the actual furnished room, not just the outdoor panorama, for glossy finishes.
    // The room before it stays in the reflections until this one is complete.
    this.eye.position.set(x+l.offset[0],l.ffl+1.54,-y-l.offset[1]);
    if(this.eye.coordinateSystem!==this.r.coordinateSystem){this.eye.coordinateSystem=this.r.coordinateSystem;this.eye.updateCoordinateSystem();}
    this.eye.updateMatrixWorld();
    this.side=0;
  }
  private wear(probe:T.WebGLRenderTarget|null){
    for(const m of this.reflective){m.envMap=probe?.texture??null;m.envMapIntensity=probe?.94:1;}
  }
  private reflect(probe:T.WebGLRenderTarget|null=null){
    this.wear(probe);
    this.probe?.dispose();this.probe=probe;
  }
  get pending(){return this.side>=0;}
  /** Draw one side of the room, and after the last one blur them for rough surfaces: seven short steps instead of one long pause in a walk. */
  step(scene:T.Scene){
    if(this.side<0)return;
    const {r,cube}=this,target=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
    try{
      if(this.side<6){
        // The room is reflected as it stands in daylight, not with an older reflection of itself.
        this.wear(null);
        r.setRenderTarget(cube,this.side);
        r.render(scene,this.eye.children[this.side] as T.PerspectiveCamera);
        this.wear(this.probe);
        this.side++;
      }else{this.side=-1;this.reflect(this.pmrem.fromCubemap(cube.texture));}
    }finally{r.setRenderTarget(target,face,level);}
  }
  dispose(){this.probe?.dispose();this.cube.dispose();this.pmrem.dispose();}
}
