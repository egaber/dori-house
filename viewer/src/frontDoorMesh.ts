import { DoubleSide,Group,Mesh,MeshPhysicalMaterial,MeshStandardMaterial } from 'three';
import type { Material } from 'three';
import { Batch } from './batch';
import type { Doorway } from './doors';
import type { Palette } from './materials';
import type { Level,Wall } from './plan';
import { frontEntrance } from './gardenDesign';
import { separateGlass } from './glassLayer';
import { frontLeaf,leafThickness } from './entranceLeaves';
import type { LeafPalette } from './entranceLeaves';
import { doorFinishes,doorHex,doorLeaves,doorStyles,isFrontGap,porchSide } from './frontDoor';
import type { DoorColor,DoorFinish,FrontDoorDesign } from './frontDoor';

export type FrontPalette=LeafPalette&Pick<Palette,'charredOak'|'brushedOak'|'walnut'|'glass'>;

// Timber finishes keep their scanned grain. Paint keeps only the grain relief.
export function paintDoor(m:MeshStandardMaterial,p:FrontPalette,color:DoorColor){
  const wood=color==='charred'?p.charredOak:color==='oak'?p.brushedOak:color==='walnut'?p.walnut:undefined;
  m.copy(wood??p.brushedOak);
  if(!wood){m.map=null;m.color.set(doorHex(color));m.roughness=.44;m.metalness=0;}
  m.name=`Front door · ${color.startsWith('#')?color:doorFinishes[color as DoorFinish][0]}`;
  m.needsUpdate=true;
}

function leaves(w:Wall,anchor:'lo'|'hi',d:FrontDoorDesign,p:FrontPalette,m:Material,glass:Material){
  const g=w.gaps.find(isFrontGap)!,alongX=w.axis==='x',side=alongX?1:-1;
  const {main,half,height}=doorLeaves(g,anchor,d),t=leafThickness[d.doorStyle];
  const label=doorStyles.find(([id])=>id===d.doorStyle)![1];
  const group=new Group();group.name='Front door leaves';
  function leaf(spec:{hinge:number;hand:1|-1;width:number},active:boolean){
    const b=new Batch(),o=spec.hand*side*porchSide(w,g).sign;
    b.at(spec.width/2,0,0,0,()=>{
      frontLeaf(d.doorStyle,b,spec.width,height,o,p,m,glass,active);
      // The astragal on the opening leaf laps the fixed half leaf outside.
      if(active&&half)b.box(spec.width/2+.002,o*(t/2+.004),.03,.04,.008,height-.05,m,.002);
    });
    const mesh=b.finish(active?`${label} entrance door`:`${label} entrance half leaf`);
    const closed=(alongX?0:Math.PI/2)+(spec.hand===1?0:Math.PI);
    mesh.position.set(alongX?spec.hinge:w.line,0,-(alongX?w.line:spec.hinge));
    mesh.rotation.y=closed;
    group.add(mesh);
    return {mesh,closed,swing:spec.hand*side*Math.PI/2};
  }
  const pivot=leaf(main,true);
  if(half)leaf(half,false);
  // The half leaf stays bolted, so only the main leaf opens on approach.
  const door:Doorway={axis:w.axis,center:main.center,line:w.line,width:main.span,kind:'entrance',swingSide:1,pivots:[pivot]};
  return {group,door};
}

// The east wall with its windows, the porch trim and the door leaves, for one design.
export function buildFrontEntrance(l:Level,p:FrontPalette,d:FrontDoorDesign,build:(b:Batch,cap:number,walls:Wall[])=>void){
  const entrance=frontEntrance(l,d);
  if(!entrance)return;
  const wall=new Batch(),section=new Batch();
  build(wall,10,[entrance.wall]);build(section,.99,[entrance.wall]);
  const full=wall.finish('Front door wall'),cut=section.finish('Front door wall section');
  const m=new MeshStandardMaterial();paintDoor(m,p,d.doorColor);
  const satin=d.doorStyle==='glazed'?new MeshPhysicalMaterial({name:'Satin etched glass',color:0xf4f7f5,roughness:.48,
    transparent:true,opacity:.6,depthWrite:false,side:DoubleSide}):undefined;
  const {group,door}=leaves(entrance.wall,entrance.anchor,entrance.design,p,m,satin??p.glass);
  full.add(group);
  // Rebuilt after startup, so the occlusion pass hasn't separated this glass yet.
  separateGlass(full);separateGlass(cut);
  function dispose(){
    for(const part of [full,cut]){
      part.removeFromParent();
      part.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    }
    m.dispose();satin?.dispose();
  }
  return {full,cut,door,entrance,paint:(color:DoorColor)=>paintDoor(m,p,color),dispose};
}
