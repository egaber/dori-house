import { Mesh,type Camera,type Object3D } from 'three';

/** Shared by every shader that moves: leaves, grass, flowers and water. Seconds. */
export const breeze={time:{value:0},strength:{value:1}};

const key='dori:breeze';
/** Still air unless the visitor has asked for wind before. Moving leaves never let the graphics card rest. */
export function initialBreeze(){
  if(typeof window==='undefined')return false;
  try{return localStorage.getItem(key)==='on';}
  catch(e){
    if(!(e instanceof DOMException))throw e;
    return false;
  }
}
export function rememberBreeze(on:boolean){
  try{localStorage.setItem(key,on?'on':'off');}
  catch(e){if(!(e instanceof DOMException))throw e;}
}

interface Look {gl:WebGL2RenderingContext;query:WebGLQuery;mesh:Mesh}
/** Asks the graphics card whether anything that moves is actually in sight. */
export class Glimpse {
  private pending:Look[]=[];
  private open?:Look;
  private camera?:Camera;
  private last=-Infinity;
  private known=new WeakSet<Object3D>();
  /** A few plants are asked about in each frame, until all in this view have had their turn. */
  private asked=new Set<Mesh>();
  private started=0;
  private complete=false;
  watch(o:Object3D,moves:(m:Mesh)=>boolean=()=>true){
    o.traverse(m=>{
      if(!(m instanceof Mesh)||this.known.has(m)||!moves(m))return;
      this.known.add(m);
      const before=m.onBeforeRender,after=m.onAfterRender;
      m.onBeforeRender=(r,scene,camera,...rest)=>{
        before.call(m,r,scene,camera,...rest);
        if(camera!==this.camera||this.open||this.pending.length>15||this.asked.has(m))return;
        const gl=r.getContext() as WebGL2RenderingContext,query=gl.createQuery();
        if(!query)return;
        gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,query);
        this.open={gl,query,mesh:m};this.asked.add(m);this.started++;
      };
      m.onAfterRender=(...args)=>{
        after.apply(m,args);
        if(!this.open)return;
        this.open.gl.endQuery(this.open.gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
        this.pending.push(this.open);this.open=undefined;
      };
    });
  }
  /** Count only what the visitor's own camera draws, from here until `look(undefined)`. */
  look(camera:Camera|undefined){
    if(this.camera&&!camera){
      this.complete=!this.started&&this.pending.length<=15;
      if(this.complete)this.asked.clear();
    }
    this.camera=camera;this.started=0;
  }
  poll(now:number){
    this.pending=this.pending.filter(({gl,query,mesh})=>{
      if(!gl.isContextLost()&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return true;
      // What was in sight a moment ago most likely still is. Ask about it again first.
      if(!gl.isContextLost()&&gl.getQueryParameter(query,gl.QUERY_RESULT)){this.last=now;this.asked.delete(mesh);}
      gl.deleteQuery(query);
      return false;
    });
    return {seen:now-this.last<450,waiting:this.pending.length>0||!this.complete};
  }
  /** Look again: the wind has just risen. */
  wake(){this.complete=false;}
}