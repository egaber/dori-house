import * as T from 'three';
import { Lamps } from './leanLights';
import { coat,follow,lookOf,type Look,type Paint } from './paint';

/**
 * What the camera draws. The model keeps its two thousand parts separate, so that they can be
 * edited, opened, measured and photographed. Drawing each of them on its own takes longer than
 * a frame lasts. Here every part sits in one shared set of buffers: one draw call for all parts
 * with the same look, with a list of those that are in view. The model itself is not changed.
 */

/** Keep an object out of the shared buffers because it moves in every frame. */
export const live=(o:T.Object3D)=>{o.userData.live=true;return o;};

/** Cameras that draw the stage also need this layer. It holds the first, depth-only pass. */
export const depthLayer=2;

/** Small or blurred pictures of the garden and the rooms need neither the smallest parts nor every leaf. */
export function coarse<C extends T.Camera>(camera:C,yes=true){camera.userData.coarse=yes;return camera;}

/** What the shared buffers hold for every corner, and the triangles between them. */
type Stream='position'|'normal'|'uv'|'paint'|'index';
interface Shape {version:number;position:Float32Array;normal:Float32Array;uv:Float32Array;index:Uint32Array}
const versionOf=(g:T.BufferGeometry)=>(g.attributes.position as T.BufferAttribute).version;
const shapes=new WeakMap<T.BufferGeometry,Shape>();
function numbers(a:T.BufferAttribute|T.InterleavedBufferAttribute|undefined,size:number,count:number){
  if(a instanceof T.BufferAttribute&&a.array instanceof Float32Array&&a.itemSize===size)return a.array;
  const out=new Float32Array(count*size);
  if(a)for(let i=0;i<count;i++)for(let k=0;k<size;k++)out[i*size+k]=a.getComponent(i,k);
  return out;
}
/** The model is built from loose triangles. Share their equal corners again, to a third of the size. */
export function weld(g:T.BufferGeometry):Shape{
  const known=shapes.get(g),version=versionOf(g);
  if(known?.version===version)return known;
  const {position:p,normal:n,uv:u}=g.attributes,count=p.count,position=numbers(p,3,count),normal=numbers(n,3,count),uv=numbers(u,2,count);
  let shape:Shape;
  if(g.index)shape={version,position,normal,uv,index:Uint32Array.from(g.index.array)};
  else{
    const bits=(a:Float32Array)=>new Int32Array(a.buffer,a.byteOffset,a.length),P=bits(position),N=bits(normal),U=bits(uv);
    const size=1<<33-Math.clz32(Math.max(8,count)),table=new Uint32Array(size),index=new Uint32Array(count),first=new Uint32Array(count);
    let m=0;
    for(let i=0;i<count;i++){
      const a=i*3,b=i*2;
      let h=Math.imul(P[a],0x9e3779b1)^Math.imul(P[a+1],0x85ebca6b)^Math.imul(P[a+2],0xc2b2ae35)^Math.imul(N[a]^N[a+1]<<7^N[a+2]>>>9,0x27d4eb2f)^Math.imul(U[b]^U[b+1]>>>5,0x165667b1);
      h=Math.imul(h^h>>>15,0x2c1b3c6d);h=(h^h>>>13)&size-1;
      for(;;h=h+1&size-1){
        const q=table[h];
        if(!q){table[h]=m+1;first[m]=i;index[i]=m++;break;}
        const j=first[q-1],c=j*3,d=j*2;
        if(P[a]===P[c]&&P[a+1]===P[c+1]&&P[a+2]===P[c+2]&&N[a]===N[c]&&N[a+1]===N[c+1]&&N[a+2]===N[c+2]&&U[b]===U[d]&&U[b+1]===U[d+1]){index[i]=q-1;break;}
      }
    }
    const take=(a:Float32Array,k:number)=>{const out=new Float32Array(m*k);for(let i=0;i<m;i++)for(let j=0;j<k;j++)out[i*k+j]=a[first[i]*k+j];return out;};
    shape={version,position:take(position,3),normal:take(normal,3),uv:take(uv,2),index};
  }
  shapes.set(g,shape);
  return shape;
}

/** Ranges of the shared index buffer that one draw call covers. Neighbours are joined. */
class Ranges {
  n=0;
  offsets=new Int32Array(32);
  counts=new Int32Array(32);
  private end=-1;
  clear(){this.n=0;this.end=-1;}
  add(first:number,count:number){
    if(first===this.end)this.counts[this.n-1]+=count;
    else{
      if(this.n===this.counts.length)for(const key of ['offsets','counts'] as const){const a=new Int32Array(this.n*2);a.set(this[key]);this[key]=a;}
      this.offsets[this.n]=first*4;this.counts[this.n++]=count;
    }
    this.end=first+count;
  }
}
interface Part {
  mesh:T.Mesh;geometry:T.BufferGeometry;lot:Lot;shape:Shape;paint?:Paint;
  matrix:Float64Array;vertex:number;first:number;
  // World bounds: centre and half size.
  x:number;y:number;z:number;w:number;h:number;d:number;
  shown:boolean;casts:boolean;indoors:boolean;stamp:number;depth:number;
}
/** Everything that looks alike, or differs only in its paint. `from` is its first row in the packed bounds. */
interface Lot {key:string;mesh:T.Mesh<T.BufferGeometry,T.Material>;parts:Part[];view:Ranges;shade:Ranges;proxy?:Proxy;sorted:boolean;painted:boolean;mixed:boolean;from:number}
/** Surfaces of every finish, drawn by position alone: first into the depth buffer, then into the sun's shadow. */
interface Proxy {mesh:T.Mesh<T.BufferGeometry,T.Material>;view:Ranges;shade:Ranges}

interface MultiDraw {multiDrawElementsWEBGL(mode:number,counts:Int32Array,countsAt:number,type:number,offsets:Int32Array,offsetsAt:number,n:number):void}
/** The renderer has just drawn the first range, and its state still stands. Draw the others with it. */
function rest(renderer:T.WebGLRenderer,r:Ranges){
  if(r.n<2)return;
  const gl=renderer.getContext(),name='WEBGL_multi_draw',many=renderer.extensions.has(name)?renderer.extensions.get(name) as MultiDraw:undefined;
  if(many)many.multiDrawElementsWEBGL(gl.TRIANGLES,r.counts,1,gl.UNSIGNED_INT,r.offsets,1,r.n-1);
  else for(let i=1;i<r.n;i++)gl.drawElements(gl.TRIANGLES,r.counts[i],gl.UNSIGNED_INT,r.offsets[i]);
  let sum=0;
  for(let i=1;i<r.n;i++)sum+=r.counts[i];
  renderer.info.render.triangles+=sum/3;
}
const begin=(g:T.BufferGeometry,r:Ranges)=>g.setDrawRange(r.n?r.offsets[0]/4:0,r.n?r.counts[0]:0);

/** The renderer's record of the shader that this material was last drawn or compiled with. */
const shaderOf=(r:T.WebGLRenderer,m:T.Material)=>r.properties.has(m)?(r.properties.get(m) as {currentProgram?:{id:number;program?:WebGLProgram;isReady():boolean}}).currentProgram:undefined;
/** The driver is still compiling it. A shader that has been let go of is not waited for. */
export function compiling(r:T.WebGLRenderer,m:T.Material){
  const shader=shaderOf(r,m);
  return !!shader?.program&&!shader.isReady();
}
interface Drawn {renderOrder:number;material:T.Material&{id:number};z:number;id:number}
/** Finishes with the same shader follow each other. The depth pass has already settled what hides what, and changing the shader is the most expensive step between two draws. */
export function byShader(r:T.WebGLRenderer){
  const shader=(m:T.Material)=>shaderOf(r,m)?.id??0;
  return (a:Drawn,b:Drawn)=>a.renderOrder-b.renderOrder||(a.material===b.material?0:shader(a.material)-shader(b.material)||a.material.id-b.material.id)||a.z-b.z||a.id-b.id;
}

/** Order among transparent finishes: contact shadows lie on the ground, window panes are nearest. */
const layerOf=(m:T.Material)=>m.blending===T.AdditiveBlending?1.2:!(m instanceof T.MeshStandardMaterial)?1:m.name==='Clear architectural glazing'?1.8:m.name==='Polished laminated glass edge'?1.6:1.4;
const plain=T.Object3D.prototype.onBeforeRender;

export class Stage {
  /** Give this to the renderer in place of the model. */
  readonly scene=new T.Scene();
  private lots=new Map<string,Lot>();
  private parts=new Map<T.Mesh,Part>();
  private proxies:Proxy[]=[];
  private stale=true;
  private stamp=0;
  private later:T.Mesh[]=[];
  private position=new Float32Array(0);
  private normal=new Int16Array(0);
  private uv=new Float32Array(0);
  private paint=new Uint16Array(0);
  private index=new Uint32Array(0);
  private vertices=0;
  private indices=0;
  private buffers?:Record<Stream,T.BufferAttribute>;
  /** One for all lots. Each sets its own range just before it is drawn. */
  private geometry=new T.BufferGeometry();
  private looks=new Map<T.Material,Look>();
  /** Coats that are no longer worn, and since which picture. */
  private worn:{material:T.Material;since:number}[]=[];
  /** Bounds of all parts, lot by lot: centre and half size. */
  private boxes=new Float64Array(0);
  /** Its place in the index buffer: first and count. */
  private spans=new Int32Array(0);
  /** What it is: shown, indoors, casts a shadow. */
  private kinds=new Uint8Array(0);
  private packed=false;
  /** The six sides of the view: normal, offset, and the size of the normal along each axis. */
  private sides=new Float64Array(42);
  private frustum=new T.Frustum();
  private matrix=new T.Matrix4();
  private turn=new T.Matrix3();
  private lamps=new Lamps();
  /** Parts that look smaller than this are skipped: half their size over their distance. */
  detail=.00055;
  /** Leave out what stands inside the house, marked with `userData.indoors`. A reflection in the pool does not need it. */
  outdoors=false;
  constructor(private model:T.Scene){
    this.scene.matrixAutoUpdate=this.scene.matrixWorldAutoUpdate=false;
    this.scene.onBeforeRender=(r,_s,camera)=>{
      if(this.worn.length)this.discard(r);
      this.cull(camera,r.shadowMap.needsUpdate);
      this.lamps.send(r.getContext() as WebGL2RenderingContext,camera,this.frustum);
    };
    for(const side of [T.FrontSide,T.DoubleSide] as const){
      // Pushed back by a hair, so that rounding never hides the surface itself.
      const material=new T.MeshBasicMaterial({name:'Depth',colorWrite:false,side,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
      material.allowOverride=false;
      const view=new Ranges(),shade=new Ranges(),mesh=this.sheet(material,view,shade);
      mesh.name='Depth of the model';mesh.renderOrder=-100;mesh.castShadow=true;mesh.layers.set(depthLayer);
      this.proxies.push({mesh,view,shade});
    }
  }
  private sheet(material:T.Material,view:Ranges,shade:Ranges){
    const mesh=new T.Mesh(this.geometry,material);
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
    mesh.onBeforeRender=()=>begin(mesh.geometry,view);
    mesh.onAfterRender=r=>rest(r,view);
    // The sun sees other parts than the visitor does.
    mesh.onBeforeShadow=(r,_o,_c,sun)=>{
      const {frame}=r.info.render;
      if(this.shaded!==frame){this.shaded=frame;this.shadow(sun);}
      begin(mesh.geometry,shade);
    };
    mesh.onAfterShadow=r=>rest(r,shade);
    return mesh;
  }
  /** Something in the model may have changed: a finish, a wall, what is visible. */
  invalidate(){this.stale=true;}
  /** Only these objects moved. Much cheaper than looking at the whole model. */
  moved(...roots:T.Object3D[]){
    if(this.stale)return;
    for(const root of roots){
      root.updateWorldMatrix(true,true);
      root.traverse(o=>{const part=this.parts.get(o as T.Mesh);if(part)this.bake(part);});
    }
    this.packed=false;
  }
  /** Bring the display list up to date with the model. */
  sync(){
    const {model,scene}=this;
    const {background,environment,fog,backgroundIntensity,backgroundBlurriness,environmentIntensity}=model;
    Object.assign(scene,{background,environment,fog,backgroundIntensity,backgroundBlurriness,environmentIntensity});
    scene.backgroundRotation.copy(model.backgroundRotation);scene.environmentRotation.copy(model.environmentRotation);
    if(!this.stale)return false;
    this.stale=this.packed=false;
    model.updateMatrixWorld();
    this.looks.clear();
    const stamp=++this.stamp,fresh:Part[]=[],alone:T.Object3D[]=[];
    this.later=[];
    const walk=(o:T.Object3D,shown:boolean,indoors:boolean)=>{
      if(o.userData.live){if(shown)alone.push(o);return;}
      shown&&=o.visible;indoors||=!!o.userData.indoors;
      if(o instanceof T.Mesh){
        const look=this.lookOf(o);
        if(!look){if(shown)alone.push(o);return;}
        const old=this.parts.get(o);
        if(old&&old.geometry===o.geometry&&old.shape.version===versionOf(o.geometry)){
          old.stamp=stamp;old.shown=shown;old.casts=o.castShadow;old.indoors=indoors;
          // Another finish keeps its place in the buffers.
          if(old.lot.key!==look.key){this.leave(old);this.join(old,look);}
          else if(old.casts&&!old.lot.proxy)old.lot.mesh.castShadow=true;
          this.dye(old,look.paint);
          const e=o.matrixWorld.elements,m=old.matrix;
          for(let i=0;i<16;i++)if(e[i]!==m[i]){this.bake(old);break;}
        }else{
          if(old)this.drop(old);
          if(shown)fresh.push(this.part(o,look,stamp,indoors));
          else this.later.push(o);
        }
      }else if(o instanceof T.Light){if(shown)alone.push(o);return;}
      for(const child of o.children)walk(child,shown,indoors);
    };
    for(const child of model.children)walk(child,true,false);
    for(const part of this.parts.values())if(part.stamp!==stamp)this.drop(part);
    for(const [key,{parts,mesh,painted}] of this.lots)if(!parts.length){
      this.lots.delete(key);
      if(painted)this.worn.push({material:mesh.material,since:-1});
    }
    this.lay(fresh);
    this.list(alone);
    return true;
  }
  /** Successors of an old coat find its shader ready to use, so it goes only after they have been drawn. A shader that is still being compiled must not be deleted. */
  private discard(r:T.WebGLRenderer){
    const {frame}=r.info.render;
    this.worn=this.worn.filter(w=>{
      if(w.since<0)w.since=frame;
      if(frame-w.since<30||compiling(r,w.material))return true;
      w.material.dispose();
      return false;
    });
  }
  /** Prepare hidden rooms ahead of time. True while there is more to do. */
  warm(milliseconds:number){
    if(this.stale)return true;
    const until=performance.now()+milliseconds,fresh:Part[]=[];
    while(this.later.length&&performance.now()<until){
      const mesh=this.later.shift()!,look=this.lookOf(mesh);
      if(!look||this.parts.has(mesh))continue;
      const part=this.part(mesh,look,this.stamp,false);
      part.shown=false;fresh.push(part);
    }
    if(fresh.length){this.lay(fresh);this.list(this.alone);this.packed=false;}
    return this.later.length>0;
  }
  /** What the visitor may see from here, and the finishes that only other rooms have. */
  get shown(){return [...this.alone,...this.proxies.map(p=>p.mesh),...this.lotsWhere(true)];}
  get hidden(){return this.lotsWhere(false);}
  private lotsWhere(shown:boolean){return [...this.lots.values()].filter(l=>l.parts.some(p=>p.shown)===shown).map(l=>l.mesh);}
  private alone:T.Object3D[]=[];
  private list(alone:T.Object3D[]){
    this.alone=alone;this.lamps.watch(alone);
    // Neighbours in the buffers can be drawn in one piece.
    for(const lot of this.lots.values())if(lot.mixed){lot.mixed=false;lot.parts.sort((a,b)=>a.first-b.first);}
    // The renderer only follows `children`. The parts keep their places in the model.
    this.scene.children=[...alone,...this.proxies.map(p=>p.mesh),...[...this.lots.values()].map(l=>l.mesh)];
  }
  /** How this part is drawn, or nothing if it needs a draw call of its own. */
  private lookOf(o:T.Mesh):Look|undefined{
    const m=o.material,g=o.geometry;
    if(Array.isArray(m)||o instanceof T.InstancedMesh||o instanceof T.SkinnedMesh||g instanceof T.InstancedBufferGeometry||o.userData.bake||
      o.onBeforeRender!==plain||o.customDepthMaterial||m.vertexColors||m.userData.sways||!g.attributes.position||!g.attributes.normal)return;
    let look=this.looks.get(m);
    if(!look)this.looks.set(m,look=lookOf(m));
    return {key:`${look.key}/${o.receiveShadow}/${o.layers.mask}`,paint:look.paint};
  }
  private lotFor(mesh:T.Mesh,{key,paint}:Look):Lot{
    let lot=this.lots.get(key);
    if(!lot){
      const original=mesh.material as T.Material,material=paint?coat(original as T.MeshStandardMaterial):original,view=new Ranges(),shade=new Ranges();
      const {transparent,side}=material,solid=!transparent&&!material.alphaTest&&material.depthWrite&&!material.polygonOffset;
      // Two passes over the same thin pane, each with its own shader lookup, look no different from one.
      if(transparent)material.forceSinglePass=true;
      const sheet=this.sheet(material,view,shade);
      sheet.name=material.name;sheet.receiveShadow=mesh.receiveShadow;sheet.layers.mask=mesh.layers.mask;
      sheet.renderOrder=transparent?layerOf(material):0;
      lot={key,mesh:sheet,parts:[],view,shade,sorted:transparent,painted:!!paint,mixed:false,from:0,proxy:solid&&side!==T.BackSide?this.proxies[side===T.DoubleSide?1:0]:undefined};
      this.lots.set(key,lot);
    }
    return lot;
  }
  private join(part:Part,look:Look){
    const lot=part.lot=this.lotFor(part.mesh,look);
    lot.parts.push(part);lot.mixed=true;
    // Woven cane and photographed leaves are cut out by their picture, so they cast their own shadow.
    if(!lot.proxy&&part.casts)lot.mesh.castShadow=true;
  }
  private leave(part:Part){part.lot.parts.splice(part.lot.parts.indexOf(part),1);}
  private part(mesh:T.Mesh,look:Look,stamp:number,indoors:boolean):Part{
    const part={mesh,geometry:mesh.geometry,shape:weld(mesh.geometry),paint:look.paint,
      matrix:new Float64Array(16),vertex:-1,first:-1,x:0,y:0,z:0,w:0,h:0,d:0,shown:true,casts:mesh.castShadow,indoors,stamp,depth:0} as Omit<Part,'lot'> as Part;
    this.join(part,look);this.parts.set(mesh,part);
    return part;
  }
  private drop(part:Part){this.parts.delete(part.mesh);this.leave(part);}
  /** Give new parts their place in the shared buffers. */
  private lay(fresh:Part[]){
    if(!fresh.length)return;
    const size=(list:Iterable<Part>)=>{let v=0,i=0;for(const {shape} of list){v+=shape.position.length/3;i+=shape.index.length;}return [v,i];};
    let [v,i]=size(fresh),list=fresh;
    if(!this.buffers||this.vertices+v>this.position.length/3||this.indices+i>this.index.length){
      // Start again with room to spare. Parts with one finish become neighbours.
      list=[...this.lots.values()].flatMap(l=>l.parts);[v,i]=size(list);
      const room=(n:number)=>Math.ceil(n*1.35)+4096;
      this.position=new Float32Array(room(v)*3);this.normal=new Int16Array(room(v)*4);this.uv=new Float32Array(room(v)*2);this.paint=new Uint16Array(room(v)*4);this.index=new Uint32Array(room(i));
      this.vertices=this.indices=0;
      const {index,...corners}=this.buffers={position:new T.BufferAttribute(this.position,3),normal:new T.BufferAttribute(this.normal,4,true),uv:new T.BufferAttribute(this.uv,2),paint:new T.BufferAttribute(this.paint,4,true),index:new T.BufferAttribute(this.index,1)};
      this.geometry.dispose();
      const g=this.geometry=new T.BufferGeometry();
      for(const [name,a] of Object.entries(corners))g.setAttribute(name,a);
      g.setIndex(index);g.boundingSphere=new T.Sphere(new T.Vector3(),1e4);
      for(const {mesh} of [...this.proxies,...this.lots.values()])mesh.geometry=g;
    }
    for(const part of list){
      const {position,uv,index}=part.shape;
      part.vertex=this.vertices;part.first=this.indices;
      this.vertices+=position.length/3;this.indices+=index.length;
      this.bake(part);
      this.uv.set(uv,part.vertex*2);this.touch('uv',part.vertex*2,uv.length);
      const {paint}=part;
      part.paint=undefined;this.dye(part,paint);
      const flip=part.mesh.matrixWorld.determinant()<0;
      for(let j=0;j<index.length;j++)this.index[part.first+j]=part.vertex+index[flip?j-j%3+2-j%3:j];
      this.touch('index',part.first,index.length);
    }
    // New buffers are sent whole.
    if(list!==fresh)for(const b of Object.values(this.buffers))b.clearUpdateRanges();
  }

  private touch(name:Stream,first:number,count:number){
    const a=this.buffers![name];
    a.addUpdateRange(first,count);a.needsUpdate=true;
  }
  /** Give all corners of a part its colour and gloss. */
  private dye(part:Part,paint?:Paint){
    const {shape,vertex,paint:old}=part,count=shape.position.length/3;
    if(!paint||old&&paint.every((v,i)=>v===old[i]))return;
    part.paint=paint;
    for(let i=0,k=vertex*4;i<count;i++)for(let j=0;j<4;j++)this.paint[k++]=paint[j];
    this.touch('paint',vertex*4,count*4);
  }
  /** Write a part's corners in world coordinates. */
  private bake(part:Part){
    const {shape:{position:p,normal:n},vertex:at}=part,e=part.mesh.matrixWorld.elements,m=this.turn.getNormalMatrix(part.mesh.matrixWorld).elements,count=p.length/3;
    if(at<0)return;
    const P=this.position,N=this.normal;
    let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
    for(let i=0,a=0,b=at*3,c=at*4;i<count;i++,a+=3,b+=3,c+=4){
      const u=p[a],v=p[a+1],w=p[a+2],f=n[a],g=n[a+1],h=n[a+2];
      const q=P[b]=e[0]*u+e[4]*v+e[8]*w+e[12],r=P[b+1]=e[1]*u+e[5]*v+e[9]*w+e[13],s=P[b+2]=e[2]*u+e[6]*v+e[10]*w+e[14];
      if(q<x)x=q;if(q>X)X=q;if(r<y)y=r;if(r>Y)Y=r;if(s<z)z=s;if(s>Z)Z=s;
      const j=m[0]*f+m[3]*g+m[6]*h,k=m[1]*f+m[4]*g+m[7]*h,l=m[2]*f+m[5]*g+m[8]*h,scale=32767/(Math.sqrt(j*j+k*k+l*l)||1);
      N[c]=Math.round(j*scale);N[c+1]=Math.round(k*scale);N[c+2]=Math.round(l*scale);
    }
    part.x=(x+X)/2;part.y=(y+Y)/2;part.z=(z+Z)/2;part.w=(X-x)/2;part.h=(Y-y)/2;part.d=(Z-z)/2;
    part.matrix.set(e);
    this.touch('position',at*3,count*3);this.touch('normal',at*4,count*4);
  }
  /** Pack what the culling loops need, or following two thousand objects takes longer than drawing them. */
  private pack(){
    if(this.packed)return;
    this.packed=true;
    const n=this.parts.size;
    if(this.kinds.length<n){this.boxes=new Float64Array(n*6);this.spans=new Int32Array(n*2);this.kinds=new Uint8Array(n);}
    const {boxes,spans,kinds}=this;
    let i=0;
    for(const lot of this.lots.values()){
      lot.from=i;
      for(const p of lot.parts){
        const b=i*6;
        boxes[b]=p.x;boxes[b+1]=p.y;boxes[b+2]=p.z;boxes[b+3]=p.w;boxes[b+4]=p.h;boxes[b+5]=p.d;
        spans[i*2]=p.first;spans[i*2+1]=p.shape.index.length;
        kinds[i++]=(p.shown?1:0)|(p.indoors?2:0)|(p.casts?4:0);
      }
    }
  }
  private aim(camera:T.Camera){
    this.pack();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const {sides}=this;
    this.frustum.planes.forEach(({normal:{x,y,z},constant},i)=>sides.set([x,y,z,constant,Math.abs(x),Math.abs(y),Math.abs(z)],i*7));
  }
  private sees(b:number){
    const {boxes:a,sides:s}=this,x=a[b],y=a[b+1],z=a[b+2],w=a[b+3],h=a[b+4],d=a[b+5];
    for(let i=0;i<42;i+=7)if(s[i]*x+s[i+1]*y+s[i+2]*z+s[i+3]+s[i+4]*w+s[i+5]*h+s[i+6]*d<0)return false;
    return true;
  }
  /** List the parts in view, just before the renderer collects what it has to draw. */
  private cull(camera:T.Camera,shadows:boolean){
    this.aim(camera);
    const e=camera.matrixWorld.elements,x=e[12],y=e[13],z=e[14],{boxes,spans,kinds}=this,leave=this.outdoors?2:0;
    const small=(camera as T.PerspectiveCamera).isPerspectiveCamera?(this.detail*(camera.userData.coarse?5:1))**2:0;
    for(const {view} of this.proxies)view.clear();
    const seen:Part[]=[];
    for(const {mesh,parts,view,sorted,proxy,painted,from} of this.lots.values()){
      const depth=proxy?.view,to=from+parts.length;
      view.clear();
      for(let i=from;i<to;i++){
        const kind=kinds[i],b=i*6;
        if(!(kind&1)||kind&leave)continue;
        const u=boxes[b]-x,v=boxes[b+1]-y,t=boxes[b+2]-z,w=boxes[b+3],h=boxes[b+4],d=boxes[b+5],far=u*u+v*v+t*t;
        if(w*w+h*h+d*d<far*small||!this.sees(b))continue;
        if(sorted){const p=parts[i-from];p.depth=far;seen.push(p);continue;}
        const first=spans[i*2],count=spans[i*2+1];
        view.add(first,count);
        if(depth)depth.add(first,count);
      }
      if(sorted){
        seen.sort((a,b)=>b.depth-a.depth);
        for(const p of seen)view.add(p.first,p.shape.index.length);
        seen.length=0;
      }
      // The shadow pass follows, and has a list of its own.
      mesh.visible=view.n>0||shadows&&mesh.castShadow;
      if(painted&&view.n)follow(mesh.material as T.MeshStandardMaterial,parts[0].mesh.material as T.MeshStandardMaterial);
    }
    for(const {mesh,view} of this.proxies)mesh.visible=view.n>0||shadows;
  }
  private shaded=-1;
  private shadow(sun:T.Camera){
    this.aim(sun);
    const {spans,kinds}=this;
    for(const {shade} of this.proxies)shade.clear();
    for(const {parts,shade,proxy,from} of this.lots.values()){
      const list=proxy?.shade??shade,to=from+parts.length;
      shade.clear();
      for(let i=from;i<to;i++)if((kinds[i]&5)===5&&this.sees(i*6))list.add(spans[i*2],spans[i*2+1]);
    }
  }  /** Numbers for the tests: `drawn` counts the triangles of the last view. */
  get size(){
    let drawn=0;
    for(const {view} of this.lots.values())for(let i=0;i<view.n;i++)drawn+=view.counts[i]/3;
    return {parts:this.parts.size,lots:this.lots.size,vertices:this.vertices,waiting:this.later.length,drawn};
  }
  dispose(){
    this.geometry.dispose();
    for(const m of [...this.proxies.map(p=>p.mesh.material),...[...this.lots.values()].filter(l=>l.painted).map(l=>l.mesh.material),...this.worn.map(w=>w.material)])m.dispose();
    this.lots.clear();this.parts.clear();this.scene.children=[];this.lamps.dispose();
  }
}
