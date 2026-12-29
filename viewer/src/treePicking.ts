import { Vector3 } from 'three';
import { species,type SpeciesId,type Tree } from './foliage';
import type { PlantLibrary } from './plants';

const up=new Vector3(0,1,0);
/** Distance along a ray to the first leaf or the trunk of a tree. The shader places the leaves, so the picker cannot see them. */
export function strike(origin:Vector3,direction:Vector3,id:SpeciesId,{group,leaves}:Tree,plants:PlantLibrary):number|undefined{
  const {at,count,height}=plants.crown(species[id].crown),{x:sx,y:sy,z:sz}=group.scale,turn=-group.rotation.y;
  const {center,radius}=leaves.geometry.boundingSphere!,o=origin.clone().sub(group.position).applyAxisAngle(up,turn),d=direction.clone().applyAxisAngle(up,turn).normalize();
  const middle=center.clone().multiply(group.scale).sub(o),reach=radius*Math.max(sx,sy),toward=middle.dot(d);
  if(toward<-reach||middle.lengthSq()-toward*toward>reach*reach)return;
  // Leaves are small and leave gaps. A pointer near one of them means the tree.
  const near=Math.max(.12,leaves.geometry.userData.longest*.45)**2;
  let best=Infinity;
  for(let i=0;i<count*3;i+=3){
    const x=at[i]*sx-o.x,y=at[i+1]*sy-o.y,z=at[i+2]*sz-o.z,t=x*d.x+y*d.y+z*d.z;
    if(t>0&&t<best&&x*x+y*y+z*z-t*t<near)best=t;
  }
  const flat=d.x*d.x+d.z*d.z,t=-(o.x*d.x+o.z*d.z)/flat,y=o.y+d.y*t;
  if(flat>1e-6&&t>0&&t<best&&y>-.1&&y<height*sy*.6&&Math.hypot(o.x+d.x*t,o.z+d.z*t)<.17)best=t;
  return Number.isFinite(best)?best:undefined;
}
