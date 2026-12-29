import * as T from 'three';
import { WebGLPathTracer,ShapedAreaLight } from 'three-gpu-pathtracer';
import { PhotoFilm } from './film';

export const formats={
  proof:{label:'Proof · 768 px',edge:768,samples:16},
  gallery:{label:'Gallery · 1600 px',edge:1600,samples:72},
  print:{label:'Fine · 2160 px',edge:2160,samples:192},
};
export type Format=keyof typeof formats;
export const dimensions=(aspect:number,edge:number)=>({width:Math.max(1,Math.round(edge*Math.min(1,aspect))),height:Math.max(1,Math.round(edge*Math.min(1,1/aspect)))});
export function png(canvas:HTMLCanvasElement):Promise<Blob>{
  return new Promise((ok,fail)=>canvas.toBlob(b=>b&&b.size?ok(b):fail(new Error('The browser could not encode this photo.')),'image/png'));
}
interface PhotoSet {scene:T.Scene;camera:T.PerspectiveCamera;sky:T.Texture;night:boolean;exposure:number;interior:boolean}
interface PhotoMaps {map:T.Texture;normalMap:T.Texture;dispose():void}
function photographSet(s:PhotoSet,renderer:T.WebGLRenderer){
  const scene=new T.Scene(),glass=Object.assign(new T.MeshPhysicalMaterial({color:0xfdfffe,transmission:1,roughness:.012,ior:1.52,thickness:0,side:T.DoubleSide}),{castShadow:false});
  const finishes=new Map<T.Material,T.Material>(),baked:{dispose():void}[]=[];
  scene.background=s.scene.background;scene.environment=s.sky;scene.backgroundRotation.copy(s.scene.backgroundRotation);
  scene.environmentRotation.copy(s.scene.environmentRotation);scene.backgroundIntensity=s.scene.backgroundIntensity;
  scene.environmentIntensity=s.night?s.scene.environmentIntensity:s.interior?1.52:1.04;s.scene.updateMatrixWorld(true);
  s.scene.traverseVisible(o=>{
    if(o instanceof T.Mesh&&!Array.isArray(o.material)){
      if(o.material.isMeshBasicMaterial)return; // Exclude the preview's painted contact shadows.
      let finish=finishes.get(o.material);
      if(!finish){
        const film=o.material.userData.still as ((r:T.WebGLRenderer)=>T.Texture)|undefined;
        if(film){
          // A television is a lamp that shows a picture.
          const emissiveMap=film(renderer);
          finish=new T.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveIntensity:1.5,emissiveMap,roughness:.4});
          baked.push(emissiveMap);
        }else finish=o.material.name==='Clear architectural glazing'?glass:o.material.clone();
        if(finish instanceof T.MeshPhysicalMaterial&&finish.userData.glazing){
          // The traced pane has two physical faces; don't use the live view's
          // simulated travel distance for screen-space refraction.
          finish.thickness=.014;finish.side=T.DoubleSide;finish.transparent=false;
        }
        if(finish instanceof T.MeshStandardMaterial){
          finish.envMap=null;
          // Paving is drawn stone by stone in its shader. The tracer needs it as textures.
          const maps=(o.material.userData.photoMaps as ((r:T.WebGLRenderer)=>PhotoMaps)|undefined)?.(renderer);
          if(maps){finish.map=maps.map;finish.normalMap=maps.normalMap;baked.push(maps);}
          // The tracer knows no light passing through a leaf. Brighter leaves stand in for it.
          if(o.userData.bake&&finish.map&&!(o instanceof T.SkinnedMesh))finish.color.multiplyScalar(1.7);
          // The path tracer has no light-map channel. Retain the small garden lights'
          // diffuse footprint in the traced materials without changing the live scene.
          if(s.night&&finish.lightMap&&finish.lightMapIntensity>0){
            finish.emissiveMap=finish.lightMap;
            finish.emissive.copy(finish.color).multiplyScalar(finish.lightMapIntensity/Math.PI);
          }
        }
        finishes.set(o.material,finish!);
      }
      const bake=o.userData.bake as (()=>T.BufferGeometry)|undefined,m=new T.Mesh(bake?.()??o.geometry,finish);
      if(bake)baked.push(m.geometry);
      else m.matrix.copy(o.matrixWorld);
      m.matrixAutoUpdate=false;scene.add(m);
    }else if(o instanceof T.DirectionalLight&&o.intensity>0){
      // A finite solar disk produces distance-dependent penumbrae, unlike a point sun.
      const dir=o.position.clone().sub(o.target.position).normalize(),dist=70,radius=.63;
      const disk=new ShapedAreaLight();disk.isCircular=true;disk.width=disk.height=2*radius;disk.color.copy(o.color);
      disk.intensity=o.intensity*dist*dist/(Math.PI*radius*radius);disk.position.copy(o.target.position).addScaledVector(dir,dist);disk.lookAt(o.target.position);scene.add(disk);
    }else if(o instanceof T.RectAreaLight&&!o.userData.daylightProxy&&o.intensity>0){
      const light=new ShapedAreaLight();light.width=o.width;light.height=o.height;
      light.color.copy(o.color);light.intensity=o.intensity;light.position.copy(o.position);light.quaternion.copy(o.quaternion);scene.add(light);
    }else if(o instanceof T.PointLight&&o.intensity>0){
      scene.add(o.clone());
    }else if(o instanceof T.SpotLight&&o.intensity>0){
      // The walkthrough uses point proxies; resolve each into a finite diffusing ceiling fixture.
      const lamp=new ShapedAreaLight();lamp.isCircular=true;lamp.width=lamp.height=.28;lamp.color.copy(o.color);
      lamp.intensity=o.intensity/(Math.PI*.14**2);lamp.position.copy(o.position);lamp.lookAt(o.target.position);scene.add(lamp);
    }
  });
  return {scene,dispose:()=>{for(const m of new Set([glass,...finishes.values()]))m.dispose();for(const g of baked)g.dispose();}};
}
export interface PhotoProgress {samples:number;target:number;stage:string}
export async function refinePhoto(set:PhotoSet,canvas:HTMLCanvasElement,format:Format,signal:AbortSignal,progress:(p:PhotoProgress)=>void):Promise<number>{
  const spec=formats[format],{width,height}=dimensions(set.camera.aspect,spec.edge);
  const raster=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas:raster,antialias:false,powerPreference:'high-performance'});
  const pending=new Set<Promise<unknown>>(),compile=renderer.compileAsync.bind(renderer);
  renderer.compileAsync=(...args)=>{
    const job=compile(...args);pending.add(job);
    void job.then(()=>pending.delete(job),()=>pending.delete(job));return job;
  };
  let tracer:WebGLPathTracer|undefined,film:PhotoFilm|undefined,prepared:ReturnType<typeof photographSet>|undefined;
  const next=()=>new Promise<void>(ok=>setTimeout(ok,12));let done=0;
  try{
    if(!renderer.extensions.has('EXT_color_buffer_float'))throw new Error('Ray tracing needs floating-point WebGL 2 render targets. The clean snapshot is still available.');
    let shaderFailed=false;renderer.debug.onShaderError=()=>{shaderFailed=true;};
    renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=set.exposure*(set.interior?1.18:1);renderer.outputColorSpace=T.SRGBColorSpace;
    progress({stage:'Preparing geometry and light sources',samples:0,target:spec.samples});await next();if(signal.aborted)return 0;
    prepared=photographSet(set,renderer);tracer=new WebGLPathTracer(renderer);tracer.renderDelay=0;tracer.rasterizeScene=false;tracer.renderToCanvas=false;
    tracer.textureSize.setScalar(format==='proof'?512:768);tracer.bounces=6;tracer.transmissiveBounces=8;tracer.filterGlossyFactor=.55;
    // Even clear glazing can stall the driver when a whole panorama is in view.
    // Submit small tiles on the detached canvas for daylight as well as night.
    tracer.tiles.setScalar(format==='proof'?4:8);tracer.setScene(prepared.scene,set.camera);
    film=new PhotoFilm(renderer,prepared.scene,set.camera,width,height,set.night);
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image preview canvas is unavailable.');
    canvas.width=width;canvas.height=height;
    const gl=renderer.getContext(),frame=ctx.createImageData(width,height),rgba=new Uint8Array(frame.data.buffer);
    progress({stage:'Compiling the light transport shader',samples:0,target:spec.samples});
    let lastAdvance=performance.now(),previous=-1;
    while(!signal.aborted&&done<spec.samples){
      if(renderer.getContext().isContextLost())throw new Error('The GPU stopped the render. Try Proof quality or save the snapshot.');
      tracer.renderSample();
      if(shaderFailed)throw new Error('The light transport shader could not compile on this GPU.');
      if(tracer.samples!==previous){
        gl.flush();
        lastAdvance=performance.now();previous=tracer.samples;
      }
      if(performance.now()-lastAdvance>90000)throw new Error('The GPU did not complete a tile. Try the clean snapshot instead.');
      const n=Math.floor(tracer.samples+1e-7);
      if(n>done&&(n===1||n%4===0||n===spec.samples)){
        done=n;film.draw(tracer.target.texture,n);
        // Read the opaque film in the draw call's frame. A deferred cross-canvas
        // drawImage can otherwise copy a discarded WebGL buffer on subsequent shots.
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        if(!rgba[3]||gl.isContextLost())throw new Error('The browser could not copy the refined photo.');
        ctx.putImageData(frame,0,0);
        progress({stage:done===spec.samples?'Refined photo ready':'Tracing indirect light, shadows and reflections',samples:done,target:spec.samples});
      }
      if(done<spec.samples)await next();
    }
    return done;
  }finally{
    // Cancelling can precede completion of several parallel driver compilations.
    // Keep their programs alive until Three has finished polling every program.
    await Promise.allSettled([...pending]);
    tracer?.dispose();film?.dispose();prepared?.dispose();renderer.dispose();renderer.forceContextLoss();
  }
}
export type {PhotoSet};
