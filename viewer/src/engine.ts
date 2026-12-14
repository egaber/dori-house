import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ArchitecturalLight } from './ambient';
import { RoomLight } from './roomLight';
import { fixtures } from './fixtures';
import { positionDoors } from './doors';
import { dimensions,png } from './photograph';
import type { PhotoSet } from './photograph';
import type { Assets } from './assets';
import { palette,railFinishes } from './materials';
import type { RailFinish } from './materials';
import { initialRail } from './options';
import { buildLevel,buildStairs } from './architecture';
import { garden } from './garden';
import { levels,byId } from './levels';
import { EYE,move,standing,tryStep,reachableBench } from './navigation';
import type { Pose } from './navigation';
import type { Id, Pt } from './plan';

export type Mode='walk'|'cutaway'|'house';
export type Light='day'|'late';
export interface State { id:Id; mode:Mode; light:Light; rail:RailFinish; x:number; y:number; yaw:number; spot:string; locked:boolean; seated:boolean; canSit:boolean }
export const initial:State={id:'G',mode:'walk',light:'day',rail:initialRail,x:11.19,y:11.75,yaw:0,spot:'Garden living',locked:false,seated:false,canSit:false};
const keys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
const lighting=new Map(levels.map(l=>[l.id,fixtures(l)]));

export class Tour {
  private scene=new T.Scene();
  private renderer:T.WebGLRenderer;
  private camera=new T.PerspectiveCamera(65,1,.038,176);
  private orbit:OrbitControls;
  private models=new Map<Id,ReturnType<typeof buildLevel>>();
  private steps:ReturnType<typeof buildStairs>;
  private stairRail:T.MeshStandardMaterial;
  private landscape:ReturnType<typeof garden>;
  private sky:T.Texture;
  private lightingPass:ArchitecturalLight;
  private roomLight:RoomLight;
  private lastLightAt:Pt=[Infinity,Infinity];
  private sun=new T.DirectionalLight();
  private hemi=new T.HemisphereLight();
  private lamps:T.SpotLight[]=[];
  private washes:T.RectAreaLight[]=[];
  private environment:T.WebGLRenderTarget;
  private ro:ResizeObserver;
  private events=new AbortController();
  private pressed=new Set<string>();
  private joy:Pt=[0,0];
  private dragging:number|null=null;
  private prev:Pt=[0,0];
  private disabled=false;
  private fast=false;
  private motion:'idle'|'full'|'preview'='idle';
  private raf=0;
  private time=0;
  private announceTime=0;
  private dirty=true;
  private alive=true;
  private pitch=0;
  private eye=0;
  private seatHeight=EYE;
  private standPose:Pose|null=null;
  private pose:Pose={x:11.08,y:11.56,h:.01,id:'G'};
  state:State={...initial};

  constructor(private canvas:HTMLCanvasElement,assets:Assets,private notify:(s:State)=>void,private message:(s:string)=>void){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65));
    this.sky=assets.sky;
    const envGenerator=new T.PMREMGenerator(this.renderer);
    this.environment=envGenerator.fromEquirectangular(this.sky);this.scene.environment=this.environment.texture;envGenerator.dispose();
    const p=palette(assets,this.state.rail);
    this.stairRail=p.stairRail;
    for(const l of levels){const model=buildLevel(l,p);this.scene.add(model.group);this.models.set(l.id,model);}
    this.steps=buildStairs(p);for(const q of this.steps)this.scene.add(q.mesh,q.section);
    this.landscape=garden(p);this.scene.add(this.landscape.site,this.landscape.context,this.landscape.studio);
    this.sun.castShadow=true;this.sun.shadow.mapSize.setScalar(Math.min(3072,this.renderer.capabilities.maxTextureSize));
    Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:21,bottom:-19,near:.6,far:74});this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias=.010;this.sun.shadow.bias=-.00008;this.sun.target.position.set(6,1.2,-11);
    this.scene.add(this.sun,this.sun.target,this.hemi);
    for(let i=0;i<8;i++){const light=new T.SpotLight(0xffebce,0,5.7,.74,.81,2);this.lamps.push(light);this.scene.add(light,light.target);}
    for(let i=0;i<3;i++){const light=new T.RectAreaLight(0xffd9ae,0);this.washes.push(light);this.scene.add(light);}
    this.orbit=new OrbitControls(this.camera,canvas);this.orbit.enabled=false;this.orbit.enableDamping=false;
    this.orbit.minDistance=3;this.orbit.maxDistance=64;this.orbit.minPolarAngle=.055;this.orbit.maxPolarAngle=Math.PI*.482;
    this.orbit.addEventListener('change',()=>this.drawSoon());
    this.roomLight=new RoomLight(this.renderer,this.scene,p);
    this.lightingPass=new ArchitecturalLight(this.renderer,this.scene,this.camera);
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);
    this.bind();this.applyLight();this.visit('G',0);this.resize();
    // A background editor tab may not receive its first animation frame until it is focused.
    cancelAnimationFrame(this.raf);this.tick(performance.now());
  }
  private resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
    const draft=this.fast||this.motion==='preview';
    this.renderer.setPixelRatio(Math.min(Math.max(1.3,window.devicePixelRatio||1),draft?.90:1.65,(draft?1024:2048)/w,(draft?720:1320)/h));
    this.renderer.setSize(w,h,false);this.lightingPass.size(w,h,this.renderer.getPixelRatio());this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.drawSoon();
  }
  private bind(){
    const o={signal:this.events.signal},c=this.canvas;
    c.addEventListener('pointerdown',e=>{
      if(this.disabled||this.state.mode!=='walk'||document.pointerLockElement===c||e.button!==0||this.dragging!==null)return;
      c.focus({preventScroll:true});this.dragging=e.pointerId;this.prev=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);
    },o);
    const release=(e:PointerEvent)=>{if(this.dragging===e.pointerId)this.dragging=null;};
    c.addEventListener('pointerup',release,o);c.addEventListener('pointercancel',release,o);c.addEventListener('lostpointercapture',release,o);
    document.addEventListener('pointermove',e=>{
      const lock=document.pointerLockElement===c;if(this.disabled||this.state.mode!=='walk'||(!lock&&e.pointerId!==this.dragging))return;
      const dx=lock?e.movementX:e.clientX-this.prev[0],dy=lock?e.movementY:e.clientY-this.prev[1];
      this.prev=[e.clientX,e.clientY];this.state.yaw-=dx*.0034;this.pitch=T.MathUtils.clamp(this.pitch-dy*.0034,-1.55,1.55);this.drawSoon();
    },o);
    document.addEventListener('pointerlockchange',()=>{this.state.locked=document.pointerLockElement===c;this.clearInput();this.emit();},o);
    document.addEventListener('pointerlockerror',()=>this.message('Free look is unavailable here. Drag the scene to look around.'),o);
    window.addEventListener('keydown',e=>{
      if(e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!this.disabled&&this.state.mode==='walk'&&(this.state.seated||this.state.canSit)&&!(e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[role="dialog"]'))){
        e.preventDefault();this.useBench();return;
      }
      if(this.disabled||this.state.mode!=='walk'||e.altKey||e.ctrlKey||e.metaKey||!keys.has(e.code))return;
      if(e.target instanceof HTMLElement && (e.target.closest('input,select,textarea,[role="dialog"]') || (e.target.closest('button')&&e.code.startsWith('Arrow'))))return;
      e.preventDefault();this.pressed.add(e.code);this.drawSoon();
    },o);
    window.addEventListener('keyup',e=>this.pressed.delete(e.code),o);
    window.addEventListener('blur',()=>this.clearInput(),o);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clearInput();else this.drawSoon();},o);
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();this.pause(true);this.message('Graphics context lost. Reopen this file to restore 3D; the plan is still available.');},o);
  }
  private clearInput(){this.pressed.clear();this.joy=[0,0];this.dragging=null;}
  pause(value:boolean){
    this.disabled=value;this.clearInput();this.orbit.enabled=!value&&this.state.mode!=='walk';
    if(value&&document.pointerLockElement===this.canvas)document.exitPointerLock();
  }
  joystick(side:number,forward:number){if(!this.disabled){this.joy=[side,forward];this.drawSoon();}}
  performanceMode(fast:boolean){this.fast=fast;this.refreshLighting();this.resize();}
  photoSet():PhotoSet{
    this.camera.updateMatrixWorld();
    return {scene:this.scene,camera:this.camera.clone(),sky:this.sky,exposure:this.renderer.toneMappingExposure,interior:this.state.mode==='walk'&&byId[this.state.id].floor.some(r=>this.state.x>=r.x&&this.state.x<=r.X&&this.state.y>=r.y&&this.state.y<=r.Y)};
  }
  snapshot(){
    const {width,height}=dimensions(this.camera.aspect,1920);
    try{
      this.renderer.setPixelRatio(1);this.renderer.setSize(width,height,false);
      this.lightingPass.size(width,height,1);this.lightingPass.render();
      // Request the pixels in the same frame; WebGL need not preserve its backbuffer.
      return png(this.canvas);
    }finally{this.resize();}
  }
  async immerse(){
    if(this.state.mode!=='walk'||this.disabled)return;
    if(document.pointerLockElement===this.canvas){document.exitPointerLock();return;}
    this.canvas.focus();try{
      if(!this.canvas.requestPointerLock)throw new Error('not supported');
      await this.canvas.requestPointerLock();
    }catch{this.message('Free look is unavailable here. Drag the scene to look around.');}
  }
  private bench(){
    return this.state.mode==='walk'&&!this.standPose?reachableBench(this.pose,this.state.yaw,this.state.spot==='Welcome bench'?3.2:1.10):undefined;
  }
  private stand(){
    if(!this.standPose)return;
    this.pose=this.standPose;this.standPose=null;this.seatHeight=EYE;this.eye=this.pose.h+EYE;
    this.state.seated=false;this.state.spot='Free walk';
  }
  useBench(){
    if(this.disabled||this.state.mode!=='walk')return;
    if(this.standPose)this.stand();
    else{
      const b=this.bench();if(!b){this.message('Face the seat from the entry aisle to sit down.');return;}
      this.standPose={...this.pose,x:b.stand[0],y:b.stand[1]};this.pose={...this.pose,x:b.seat[0],y:b.seat[1]};
      this.state.seated=true;this.state.spot='Seated at the entry';this.seatHeight=b.eye;this.eye=this.pose.h+b.eye;this.state.yaw=b.yaw;this.pitch=-.04;
    }
    this.clearInput();this.applyView();
  }
  private emit(){
    const l=byId[this.state.id];this.state.x=this.pose.x-l.offset[0];this.state.y=this.pose.y-l.offset[1];
    this.state.canSit=!!this.bench();this.notify({...this.state});
  }
  visit(id:Id,index:number){
    const l=byId[id],stop=l.stops[index];
    if(!stop){this.message('This viewpoint is not defined. Choose another room.');return;}
    this.stand();
    this.pose={id,x:stop.pos[0]+l.offset[0],y:stop.pos[1]+l.offset[1],h:l.ffl};
    this.state.id=id;this.state.mode='walk';this.state.spot=stop.name;
    this.state.yaw=Math.atan2(stop.pos[0]-stop.look[0],stop.look[1]-stop.pos[1]);this.pitch=stop.pitch;
    this.eye=l.ffl+EYE;this.clearInput();this.applyView();
  }
  place(id:Id,x:number,y:number):boolean{
    const l=byId[id],X=x+l.offset[0],Y=y+l.offset[1],pos={id,x:X,y:Y,h:l.ffl};
    const support=tryStep(pos,X,Y);
    if(!standing(l,X,Y)||!support||Math.abs(support.h-l.ffl)>.02)return false;
    this.stand();
    this.pose=pos;this.state.id=id;this.state.mode='walk';this.state.spot='On the plan';this.eye=l.ffl+EYE;this.pitch=-.045;this.clearInput();this.applyView();return true;
  }
  level(id:Id){
    const last=this.state.mode;if(last==='walk'){this.visit(id,0);return;}
    if(last==='house')this.state.mode='cutaway';
    const l=byId[id],s=l.stops[0];this.state.id=id;this.state.spot=s.name;this.pose={id,x:s.pos[0]+l.offset[0],y:s.pos[1]+l.offset[1],h:l.ffl};
    this.state.yaw=Math.atan2(s.pos[0]-s.look[0],s.look[1]-s.pos[1]);this.pitch=s.pitch;this.eye=l.ffl+EYE;this.applyView();
  }
  mode(m:Mode){this.stand();this.clearInput();if(document.pointerLockElement===this.canvas)document.exitPointerLock();this.state.mode=m;this.applyView();}
  light(l:Light){this.state.light=l;this.applyLight();this.refreshLighting();this.emit();this.drawSoon();}
  rail(finish:RailFinish){
    if(this.state.rail===finish)return;
    this.state.rail=finish;
    this.stairRail.color.set(railFinishes[finish]);
    this.roomLight.invalidate();this.refreshLighting();this.emit();this.drawSoon();
  }
  private applyLight(){
    const late=this.state.light==='late';
    this.sun.color.set(late?0xffc487:0xffebd0);this.sun.intensity=late?3.4:3.30;
    this.sun.position.copy(this.sun.target.position).add(new T.Vector3(late?-22:-11,late?10:21,late?-21:-23));
    this.hemi.color.set(late?0xf9dac2:0xeef3ff);this.hemi.groundColor.set(late?0xaa7959:0xc2aa8d);this.hemi.intensity=late?.31:.41;
    this.scene.environmentIntensity=late?.56:.69;this.scene.backgroundIntensity=late?1.1:1.43;
    this.scene.backgroundRotation.y=late?-1.40:-.86;this.scene.environmentRotation.copy(this.scene.backgroundRotation);
    this.scene.fog=new T.FogExp2(late?0xeed3b7:0xd9e1d9,.0085);
    this.renderer.toneMappingExposure=late?1.07:1.06;this.renderer.shadowMap.needsUpdate=true;
  }
  private lightRooms(){
    const l=byId[this.state.id],late=this.state.light==='late',walk=this.state.mode==='walk';
    const plan=lighting.get(l.id)!,[ox,oy]=l.offset;
    // Keep the shader light count bounded as rooms change.
    const distance=({at:[x,y]}:{at:Pt})=>(this.pose.x-ox-x)**2+(this.pose.y-oy-y)**2;
    const spots=[...plan.spots].sort((a,b)=>distance(a)-distance(b));
    const washes=[...plan.washes].sort((a,b)=>distance(a)-distance(b));
    this.lamps.forEach((v,i)=>{
      const s=spots[i];
      if(!walk||!s){v.intensity=0;return;}
      v.position.set(s.at[0]+ox,l.ffl+l.clear-.043,-s.at[1]-oy);
      v.target.position.set(s.aim[0]+ox,l.ffl+s.height,-s.aim[1]-oy);v.target.updateMatrixWorld();
      v.color.set(late?0xffcf9e:0xffe8d1);v.angle=s.height?.56:.75;v.intensity=s.intensity*(late?1.48:1);
    });
    this.washes.forEach((v,i)=>{
      const s=washes[i];
      if(!walk||!s){v.intensity=0;return;}
      const fire=s.source==='hearth';
      v.width=s.length;v.height=fire?.16:.045;
      v.position.set(s.at[0]+ox,l.ffl+s.height,-s.at[1]-oy);
      v.rotation.set(fire?0:-Math.PI/2,T.MathUtils.degToRad(s.angle)+(fire?Math.PI:0),0,'YXZ');
      v.color.set(fire?0xff802f:late?0xffcd95:0xffe0b8);
      v.intensity=(fire?1.9:s.source==='niche'?6.8:13)*(late?1.35:1);
    });
  }
  private refreshLighting(){
    this.lightRooms();
    const l=byId[this.state.id];this.lastLightAt=[this.pose.x,this.pose.y];
    this.roomLight.update(l,this.pose.x-l.offset[0],this.pose.y-l.offset[1],this.state.light==='late',this.state.mode==='walk',this.fast);
  }
  private visibility(){
    const id=this.state.id,m=this.state.mode;
    this.updateDoors();
    this.scene.background=m==='walk'?this.sky:new T.Color(0xe4e0d8);
    for(const l of levels){
      const a=this.models.get(l.id)!;a.group.visible=m!=='cutaway'||id===l.id;
      a.ceiling.visible=m!=='cutaway';a.cut.visible=m==='cutaway';a.full.visible=m!=='cutaway';
      a.furniture.visible=m==='house'?l.id!=='B':id===l.id || (m==='walk'&&Math.abs(this.pose.h-l.ffl)<2.06);
    }
    for(const q of this.steps){q.mesh.visible=m!=='cutaway'||q.s.upper===id;q.section.visible=m==='cutaway'&&q.s.lower===id;}
    this.landscape.site.visible=m!=='cutaway';this.landscape.context.visible=m==='walk';this.landscape.studio.visible=m==='house';
    this.renderer.shadowMap.needsUpdate=true;this.refreshLighting();
  }
  private updateDoors(){
    for(const [id,model] of this.models){
      const [x,y]=byId[id].offset;
      if(positionDoors(model.doors,this.state.mode==='walk'&&this.state.id===id,this.pose.x-x,this.pose.y-y))
        this.renderer.shadowMap.needsUpdate=true;
    }
  }
  private applyView(){
    this.visibility();const m=this.state.mode,l=byId[this.state.id];this.orbit.enabled=m!=='walk'&&!this.disabled;
    this.camera.fov=m==='walk'?57:42;this.camera.updateProjectionMatrix();
    if(m==='walk'){this.walkCamera();}
    else{
      const whole=m==='house';const target=new T.Vector3(whole?7:6.25,whole?3.25:l.ffl+.4,whole?-10:-(l.offset[1]+(l.id==='A'?5.7:8.1)));
      const factor=Math.max(1,1.04/Math.max(.4,this.camera.aspect));
      this.orbit.target.copy(target);this.camera.position.copy(target).add((whole?new T.Vector3(22,20,-35):new T.Vector3(11,17,14)).multiplyScalar(factor));
      this.camera.lookAt(target);this.orbit.update();
    }
    this.emit();this.drawSoon();
  }
  private walkCamera(){
    this.camera.position.set(this.pose.x,this.eye,-this.pose.y);
    this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.state.yaw,0,'YXZ');
  }
  private drawSoon(){if(!this.alive)return;this.dirty=true;if(!this.raf)this.raf=requestAnimationFrame(this.tick);}
  private tick=(now:number)=>{
    this.raf=0;const dt=Math.min(.085,Math.max(.008,(now-this.time)/1000));this.time=now;
    let active=false;
    if(this.state.mode==='walk'){
      const k=(s:string)=>this.pressed.has(s)?1:0;
      if(!this.disabled){
        const forward=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')+this.joy[1],side=k('KeyD')-k('KeyA')+this.joy[0];
        const turn=k('ArrowLeft')-k('ArrowRight');active=active||!!(forward||side||turn);
        this.state.yaw+=turn*dt*1.72;
        if(forward||side){
          this.stand();
          const a=this.state.yaw,speed=(k('ShiftLeft')||k('ShiftRight')?2.75:1.62)*dt/Math.max(1,Math.hypot(forward,side));
          this.pose=move(this.pose,(-Math.sin(a)*forward+Math.cos(a)*side)*speed,(Math.cos(a)*forward+Math.sin(a)*side)*speed);
          this.updateDoors();
          if(this.pose.id!==this.state.id){this.state.id=this.pose.id;this.state.spot='Stair landing';this.visibility();this.emit();}
          else {
            const l=byId[this.state.id],stop=l.stops.find(s=>s.name===this.state.spot);
            if(stop&&Math.hypot(this.pose.x-l.offset[0]-stop.pos[0],this.pose.y-l.offset[1]-stop.pos[1])>.85)this.state.spot='Free walk';
            if(Math.hypot(this.pose.x-this.lastLightAt[0],this.pose.y-this.lastLightAt[1])>2.2)this.refreshLighting();
          }
        }
      }
      const want=this.pose.h+this.seatHeight;this.eye+= (want-this.eye)*(1-Math.exp(-dt*17));
      if(Math.abs(want-this.eye)>.003)active=true;
      this.walkCamera();if(now-this.announceTime>74||!active){this.emit();this.announceTime=now;}
    }
    if(this.dirty||active){
      // Ignore time spent idle. If walking is slow, keep a consistent preview
      // until the viewer stops instead of switching quality every other frame.
      const wasPreview=this.motion==='preview';
      if(!active)this.motion='idle';
      else if(this.motion==='idle')this.motion='full';
      else if(dt>.055)this.motion='preview';
      const preview=this.motion==='preview';
      if(!this.fast&&preview!==wasPreview)this.resize();
      if(this.fast||preview)this.renderer.render(this.scene,this.camera);
      else this.lightingPass.render();
    }
    this.dirty=false;
    if(active)this.drawSoon();
  };
  dispose(){
    this.alive=false;cancelAnimationFrame(this.raf);this.events.abort();this.ro.disconnect();this.orbit.dispose();
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
    this.scene.traverse(obj=>{if(obj instanceof T.Mesh){geometries.add(obj.geometry);for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m);}});
    for(const g of geometries)g.dispose();for(const m of materials){for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);m.dispose();}
    for(const t of textures)t.dispose();this.sky.dispose();this.environment.dispose();this.sun.shadow.dispose();this.roomLight.dispose();this.lightingPass.dispose();this.renderer.dispose();
  }
}
