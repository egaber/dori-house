import { Box3,Group,Matrix4,Mesh,Vector3,type Object3D } from 'three';
import { Batch,type M } from './batch';
import type { Picker } from './measure';

type Motion={kind:'drawer';depth:number}|{kind:'door';hand:number};
const parts=new WeakMap<Object3D,CabinetPart>();
export function cabinetAt(o:Object3D|null):CabinetPart|undefined{
  while(o){
    const part=parts.get(o);
    if(part)return part;
    o=o.parent;
  }
}

// In the mount's frame the closed face is at z=0 and positive z points into the room.
export class CabinetPart {
  amount=0;
  constructor(readonly mount:Group,readonly moving:Group,readonly motion:Motion){}
  set(amount:number){
    this.amount=amount;
    if(this.motion.kind==='drawer')this.moving.position.z=amount*this.motion.depth;
    else this.moving.rotation.y=-this.motion.hand*amount*Math.PI/2;
  }
  get extent(){
    if(this.motion.kind==='door')return 90;
    return this.motion.depth*100*new Vector3().setFromMatrixColumn(this.mount.matrixWorld,2).length();
  }
  clearance(picker:Picker,extra:Object3D[]=[]){
    // Keep the pull separate: its projection should not block the entire front.
    const boxes:Box3[]=[],sweep=new Box3();
    for(const mesh of this.moving.children)if(mesh instanceof Mesh){
      const g=mesh.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      const box=g.boundingBox!.clone();
      boxes.push(box);sweep.union(box);
    }
    const region=new Box3();
    if(this.motion.kind==='drawer'){
      const {depth}=this.motion;
      sweep.min.z=.0005;sweep.max.z+=depth;
      const blocked=picker.boxTest(this.mount,this.moving,sweep,extra);
      const hits=(t:number)=>boxes.some(box=>{
        if(box.max.z<-.001)return false;
        region.copy(box);region.min.z=Math.max(sweep.min.z,box.min.z);region.max.z+=depth*t;
        return region.max.z>region.min.z&&blocked(region);
      });
      if(!hits(1))return 1;
      let low=0,high=1;
      for(let j=0;j<12;j++){
        const mid=(low+high)/2;
        if(hits(mid))high=mid;else low=mid;
      }
      return low;
    }
    const {hand}=this.motion,turn=new Matrix4(),padding=new Vector3();
    const radius=Math.hypot(Math.max(-sweep.min.x,sweep.max.x),Math.max(-sweep.min.z,sweep.max.z));
    sweep.min.x=sweep.min.z=-radius;sweep.max.x=sweep.max.z=radius;
    const blocked=picker.boxTest(this.mount,this.moving,sweep,extra);
    // Bound the whole arc in its midpoint frame, then bisect only occupied arcs.
    // Unlike sampling poses, this also catches thin obstructions between angles.
    const firstHit=(low:number,high:number):number=>{
      const mid=(low+high)/2,half=(high-low)*Math.PI/4,s=Math.sin(half),c=1-Math.cos(half);
      turn.makeRotationY(-hand*mid*Math.PI/2);
      const hit=boxes.some(box=>{
        const x=Math.max(-box.min.x,box.max.x),z=Math.max(-box.min.z,box.max.z);
        padding.set(c*x+s*z,0,c*z+s*x);
        return blocked(region.copy(box).expandByVector(padding),turn);
      });
      if(!hit)return 1;
      if(high-low<=1/1024)return low;
      const before=firstHit(low,mid);
      return before<1?before:firstHit(mid,high);
    };
    return firstHit(0,1);
  }
}

function attach(b:Batch,motion:Motion,draw:(face:Batch)=>void){
  const batch=new Batch();draw(batch);
  const mount=new Group(),moving=batch.finish(motion.kind==='drawer'?'Drawer':'Wardrobe door');
  parts.set(moving,new CabinetPart(mount,moving,motion));
  mount.add(moving);b.attach(mount);
}
export function hinged(b:Batch,x:number,front:number,w:number,hand:number,draw:(leaf:Batch,center:number)=>void){
  const center=hand*w/2;
  b.at(x-center,front,0,0,()=>attach(b,{kind:'door',hand},leaf=>draw(leaf,center)));
}
export function drawer(b:Batch,x:number,front:number,out:number,w:number,low:number,high:number,depth:number,wood:M,draw:(face:Batch)=>void){
  b.at(x,front,0,out===1?180:0,()=>attach(b,{kind:'drawer',depth},face=>{
    draw(face);
    const width=w-.055,base=low+.024,height=high-base-.052;
    face.box(0,.020+depth/2,base,width,depth,.011,wood);
    for(const s of [-1,1])face.box(s*(width-.013)/2,.020+depth/2,base+.011,.013,depth,height,wood,.002);
    face.box(0,.020+depth-.006,base+.011,width-.026,.012,height,wood);
  }));
}
export function wardrobeCase(b:Batch,w:number,d:number,h:number,finish:M,back:M){
  const t=.018,front=-d/2+.036;
  b.box(0,d/2-t/2,.066,w,t,h-.066,back);
  for(const s of [-1,1])b.box(s*(w-t)/2,.009,.066,t,d-.054,h-.066,finish);
  for(const z of [.066,.44,1.88,2.26,h-t]){
    if(z+t<=h)b.box(0,front+(d-.054)/2,z,w-2*t,d-.054,t,finish);
  }
  b.rod(-w/2+t,0,1.8,w/2-t,0,1.8,.013,back);
}
