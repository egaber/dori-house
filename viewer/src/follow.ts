import { MathUtils,Vector3,type PerspectiveCamera } from 'three';
import type { Picker } from './measure';

const edge=.13;
const across=new Vector3(),sight=new Vector3(),from=new Vector3(),start=new Vector3(),up=new Vector3();

/**
 * The camera behind his shoulder. It turns freely around him, so that he can also be seen from
 * the front, and comes closer where a wall, a ceiling or a cupboard is in the way.
 */
export class Follow {
  private pivot=new Vector3();
  private length=0;
  private begun=false;
  private shown=false;
  /** Do not glide from the last place to the next. */
  cut(){this.begun=false;}
  /** Free length behind this point, in this direction. */
  private free(camera:PerspectiveCamera,picker:Picker,origin:Vector3,back:Vector3,reach:number){
    up.crossVectors(back,across).normalize();
    let clear=reach;
    for(const [x,y] of [[0,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
      start.copy(origin).addScaledVector(across,x*.07).addScaledVector(up,y*.07);
      const hit=picker.cast(start,back,camera,0,reach+edge);
      if(hit)clear=Math.min(clear,start.distanceTo(hit.point)-edge);
    }
    return clear;
  }
  private aim(yaw:number,tilt:number){
    across.set(Math.cos(yaw),0,-Math.sin(yaw));
    return sight.set(Math.sin(yaw)*Math.cos(tilt),-Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt));
  }
  /** The first of these directions that leaves enough room to see him in the space around him. */
  roomiest(camera:PerspectiveCamera,picker:Picker,head:Vector3,yaws:number[],tilt:number,cm:number){
    const want=cm/100*1.35;
    let best=yaws[0],most=-1;
    for(const yaw of yaws){
      const clear=this.free(camera,picker,from.copy(head),this.aim(yaw,tilt).clone(),want);
      if(clear>=want*.98)return yaw;
      if(clear>most){most=clear;best=yaw;}
    }
    return best;
  }
  /** Returns false if there is no room for a camera outside his head. */
  place(camera:PerspectiveCamera,picker:Picker,head:Vector3,yaw:number,pitch:number,cm:number,zoom:number,dt:number){
    const height=cm/100,tilt=MathUtils.clamp(pitch,-1.25,.62),back=this.aim(yaw,tilt).clone();
    if(!this.begun||this.pivot.distanceTo(head)>1.6){this.pivot.copy(head);this.length=0;}
    // His head bobs with every step. The camera does not.
    const glide=1-Math.exp(-dt*16),rise=1-Math.exp(-dt*7);
    this.pivot.set(MathUtils.lerp(this.pivot.x,head.x,glide),MathUtils.lerp(this.pivot.y,head.y,rise),MathUtils.lerp(this.pivot.z,head.z,glide));
    const reach=height*MathUtils.clamp(1.52*100/zoom,.62,3.1),aside=.25*height*Math.min(1,camera.aspect)*Math.min(1,reach/(1.3*height));
    from.copy(this.pivot);from.y+=.03*height;
    // Straight from his head to the camera, so that no corner of a wall can come between them.
    back.multiplyScalar(reach).addScaledVector(across,aside);
    const boom=back.length();
    const clear=this.free(camera,picker,from,back.divideScalar(boom),boom);
    // In at once, out slowly: a door frame passes without a jolt.
    this.length=!this.begun||clear<this.length?clear:this.length+(clear-this.length)*(1-Math.exp(-dt*4.5));
    this.begun=true;
    this.shown=this.length>(this.shown?.34:.46)*height;
    if(!this.shown)return false;
    camera.position.copy(from).addScaledVector(back,this.length);
    camera.rotation.set(tilt,yaw,0,'YXZ');
    return true;
  }
}
