import { Mesh,type Camera,type Object3D } from 'three';

/** Shared by every shader that moves: leaves, grass, flowers and water. Seconds. */
export const breeze={time:{value:0},strength:{value:1}};

const key='dori:breeze';
export function initialBreeze(){
  if(typeof window==='undefined')return false;
  try{
    const saved=localStorage.getItem(key);
    if(saved)return saved==='on';
  }catch(e){
    if(!(e instanceof DOMException))throw e;
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function rememberBreeze(on:boolean){
  try{localStorage.setItem(key,on?'on':'off');}
  catch(e){if(!(e instanceof DOMException))throw e;}
}

/** Asks the graphics card whether anything that moves is actually in sight. */
export class Glimpse {
  private pending:{gl:WebGL2RenderingContext;query:WebGLQuery}[]=[];
  private open?:{gl:WebGL2RenderingContext;query:WebGLQuery};
  private camera?:Camera;
  private last=-Infinity;
  private known=new WeakSet<Object3D>();
  watch(o:Object3D,moves:(m:Mesh)=>boolean=()=>true){
    o.traverse(m=>{
      if(!(m instanceof Mesh)||this.known.has(m)||!moves(m))return;
      this.known.add(m);
      const before=m.onBeforeRender,after=m.onAfterRender;
      m.onBeforeRender=(r,scene,camera,...rest)=>{
        before.call(m,r,scene,camera,...rest);
        if(camera!==this.camera||this.open||this.pending.length>7)return;
        const gl=r.getContext() as WebGL2RenderingContext,query=gl.createQuery();
        if(!query)return;
        gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,query);
        this.open={gl,query};
      };
      m.onAfterRender=(...args)=>{
        after.apply(m,args);
        if(!this.open)return;
        this.open.gl.endQuery(this.open.gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
        this.pending.push(this.open);this.open=undefined;
      };
    });
  }
  /** Count only what the visitor's own camera draws. */
  look(camera:Camera|undefined){this.camera=camera;}
  poll(now:number){
    this.pending=this.pending.filter(({gl,query})=>{
      if(!gl.isContextLost()&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return true;
      if(!gl.isContextLost()&&gl.getQueryParameter(query,gl.QUERY_RESULT))this.last=now;
      gl.deleteQuery(query);
      return false;
    });
    return {seen:now-this.last<450,waiting:this.pending.length>0};
  }
}
