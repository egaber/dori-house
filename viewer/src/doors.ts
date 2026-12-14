import { Group, MathUtils } from 'three';
import { Batch } from './batch';
import { wardrobeFace } from './entry';
import { basementAccess } from './stairAccess';
import { wardrobeHeight } from './plan';
import type { Level, Gap, Wall } from './plan';
import type { Palette } from './materials';

interface Pivot {mesh:Group; closed:number; swing:number}
type DoorFinish=Pick<Palette,'lacquer'|'inset'|'black'|'charredOak'|'brass'|'bronze'|'gunmetal'>;
export interface Doorway {
  axis:Wall['axis']; center:number; line:number; width:number;
  concealed:boolean; swingSide:1|-1; pivots:Pivot[];
}

function roomDoor(g:Gap,h:number,p:DoorFinish):Doorway {
  const center=g.at+g.w/2, line=basementAccess.lip, width=g.w/2, inset=.034;
  const pivots=[-1,1].map(hand=>{
    const b=new Batch(),x=hand*(width/2-inset);
    b.box(x,.001,.066,width-.005,.018,h-.066,p.lacquer,.002);
    // A rebated meeting stile stops light leaking through the centre reveal.
    if(hand===1)b.box(width-inset,.015,.066,.025,.009,h-.066,p.inset,.001);
    b.box(x,.012,.012,width-.006,.009,.054,p.inset);
    wardrobeFace(b,x,-inset,width,h,hand,p);
    const mesh=b.finish('Concealed wardrobe leaf');
    mesh.position.set(center+hand*(width-inset),0,-line+inset);
    mesh.rotation.y=Math.PI;
    return {mesh,closed:Math.PI,swing:hand*Math.PI/2};
  });
  return {axis:'x',center,line,width:g.w,concealed:true,swingSide:-1,pivots};
}

function entranceDoor(w:Wall,g:Gap,lower:boolean,p:DoorFinish):Doorway {
  const b=new Batch(),width=g.w-.09,h=g.h-.052,axis=w.axis;
  const hinge=g.at+.045,center=g.at+g.w/2;
  b.at(width/2,0,0,0,()=>{
    b.box(0,0,.015,width,.069,h-.015,p.charredOak,.005);
    for(const side of [-1,1]){
      const outer=side*(axis==='x'?1:-1)>0;
      const edge=width-.192;
      for(const [z,height] of [[.135,.57],[.805,h-.92]]){
        b.box(0,side*.036,z,edge,.009,height,p.black,.004);
        b.box(0,side*.042,z+.023,edge-.046,.012,height-.046,p.charredOak,.004);
        for(const k of [-1,1]){
          b.box(k*(edge/2-.005),side*.044,z,.016,.025,height,p.black,.003);
          b.box(0,side*.044,z+(k>0?height-.016:0),edge-.01,.025,.016,p.black,.003);
        }
      }
      const x=width/2-.126;
      for(const z of [.64,1.63])b.rod(x,side*.041,z,x,side*.109,z,.012,p.brass,.012,16);
      b.rod(x,side*.11,.53,x,side*.11,1.74,.015,p.brass,.015,20);
      const lock=width/2-.052;
      b.rod(lock,side*.034,1.04,lock,side*.049,1.04,.024,p.gunmetal,.024,24);
      b.box(lock,side*.050,1.031,.004,.003,.018,p.black);
      if(outer)b.box(0,side*.038,.022,width-.016,.008,.047,p.bronze,.003);
    }
    for(const z of [.18,h/2,h-.30])b.cyl(-width/2,0,z,.009,.009,.10,p.gunmetal,12);
  });
  const mesh=b.finish('Paneled entrance door'),closed=axis==='x'?0:Math.PI/2;
  mesh.position.set(axis==='x'?hinge:w.line,0,-(axis==='x'?w.line:hinge));
  mesh.rotation.y=closed;
  return {axis,center,line:w.line,width:g.w,concealed:false,swingSide:lower?-1:1,
    pivots:[{mesh,closed,swing:(axis==='x'||lower?1:-1)*Math.PI/2}]};
}

export function buildDoors(l:Level,p:DoorFinish) {
  const doors:Doorway[]=[];
  for(const w of l.walls)for(const g of w.gaps){
    if(g.leaf==='concealed')doors.push(roomDoor(g,wardrobeHeight(l.clear),p));
    if(g.leaf==='entrance')doors.push(entranceDoor(w,g,l.id==='B',p));
  }
  return doors;
}

// Position-driven swing also works with map placement, touch, photos and low frame rates.
export function positionDoors(doors:Doorway[],walking:boolean,x:number,y:number) {
  let moved=false;
  for(const d of doors){
    const across=(d.axis==='x'?x:y)-d.center,normal=(d.axis==='x'?y:x)-d.line;
    const towardLeaf=d.swingSide*normal>0;
    const range=towardLeaf?(d.concealed?.56:d.width+.09):.18;
    const distance=Math.hypot(normal,Math.max(0,Math.abs(across)-d.width/2)*2);
    const open=walking?1-MathUtils.smoothstep(distance,range,range+(d.concealed?.39:.68)):0;
    for(const leaf of d.pivots){
      const angle=leaf.closed+open*leaf.swing;
      if(leaf.mesh.rotation.y!==angle){leaf.mesh.rotation.y=angle;moved=true;}
    }
  }
  return moved;
}
