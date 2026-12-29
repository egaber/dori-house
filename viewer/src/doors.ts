import { Group, MathUtils, type Object3D } from 'three';
import { Batch } from './batch';
import { wardrobeFace } from './entry';
import { frontLeaf,paneledLeaf } from './entranceLeaves';
import type { DoorStyle } from './frontDoor';
import type { LeafProfile } from './designLibrary';
import { doorSpan,wardrobeHeight,wardrobeFront,wardrobeDepth } from './plan';
import type { Level, Gap, Wall, DoorKind } from './plan';
import type { Palette } from './materials';

interface Pivot {mesh:Group; closed:number; swing:number}
type DoorFinish=Pick<Palette,'lacquer'|'inset'|'black'|'charredOak'|'brass'|'bronze'|'gunmetal'|'glass'|'reeded'|'frosted'>;
type OtherEntry={style:DoorStyle;steel:Palette['steel'];material:Palette['charredOak'];satin:Palette['frosted']};
export interface Doorway {
  axis:Wall['axis']; center:number; line:number; width:number;
  kind:DoorKind; swingSide:1|-1; pivots:Pivot[];
}

// The fixed lights and the hinged light share the same two fine glazing bars.
function ironLight(b:Batch,w:number,h:number,cap:number,moving:boolean,p:DoorFinish){
  const stile=moving?.029:.023,top=Math.min(h,cap);
  for(const s of [-1,1])b.box(s*(w-stile)/2,0,0,stile,.042,top,p.black,.0015);
  b.box(0,0,0,w-2*stile,.042,.045,p.black,.001);
  for(const z of [.76,1.82])if(z<cap)b.box(0,0,z,w-2*stile,.026,.014,p.black,.001);
  if(!moving)return; // Fixed panes belong to wallParts, including their collision bounds.
  b.box(0,0,h-stile,w-2*stile,.042,stile,p.black,.001);
  b.box(0,0,.045,w-2*stile,.010,h-stile-.045,p.glass);
  const x=w/2-stile/2;
  for(const s of [-1,1]){
    for(const z of [.94,1.21])b.rod(x,s*.020,z,x,s*.071,z,.008,p.black,.008,12);
    b.rod(x,s*.071,.88,x,s*.071,1.27,.010,p.black,.010,16);
  }
}

export function interiorFrame(b:Batch,w:Wall,g:Gap,ceiling:number,cap:number,p:DoorFinish,projection=wardrobeDepth){
  const center=g.at+g.w/2,alongX=w.axis==='x',h=g.h;
  const {lo,hi}=doorSpan(g),inset=lo-g.at,concealed=g.leaf==='concealed'&&projection>0;
  if(concealed&&h<cap){
    const top=wardrobeHeight(ceiling);
    b.at(center,wardrobeFront(w,projection),0,180,()=>{
      const depth=projection-.032;
      b.box(0,.032+depth/2,h,g.w,depth,top-h,p.lacquer);
      for(const s of [-1,1])wardrobeFace(b,s*g.w/4,0,g.w/2,top,-s,p,'header');
    });
  }
  b.at(alongX?center:w.line,alongX?w.line:center,0,alongX?0:90,()=>{
    if(g.leaf==='belgian'){
      for(const s of [-1,1])b.at(s*(g.w-inset)/2,0,0,0,()=>ironLight(b,inset,h,cap,false,p));
      if(h<cap)b.box(0,0,h,g.w,w.t+.006,.023,p.black,.001);
      return;
    }
    const country=g.leaf==='country',ext=country?.054:.036,top=Math.min(h,cap);
    const stopSide=(alongX?-1:1)*(g.swingSide??1);
    for(const s of [-1,1]){
      b.box(s*(g.w-inset)/2,0,0,inset,w.t+.005,top,p.lacquer);
      b.box(s*(g.w/2+(ext-.012)/2),0,0,ext+.012,w.t+.032,top,p.lacquer,.003);
      if(!concealed)b.box(s*((hi-lo)/2-.006),stopSide*.032,0,.012,.019,top,p.inset);
      if(country){
        b.box(s*(g.w/2+ext-.008),0,.135,.014,w.t+.044,top-.135,p.lacquer,.003);
        b.box(s*(g.w/2+.018),0,0,.082,w.t+.050,.135,p.lacquer,.002);
      }
    }
    if(h>=cap)return;
    b.box(0,0,h,g.w+2*ext,w.t+.032,country?.084:.053,p.lacquer,.003);
    if(country){
      b.box(0,0,h+.081,g.w+2*ext+.014,w.t+.048,.016,p.inset,.003);
      b.box(0,0,h+.097,g.w+2*ext+.026,w.t+.066,.019,p.lacquer,.004);
    }
  });
}

function whiteLeaf(b:Batch,w:number,h:number,country:boolean,p:DoorFinish,profile?:LeafProfile){
  const stile=country?.102:.09,field=w-2*stile,center=w/2;
  if(profile==='frosted'||profile==='reeded'){
    const hinge=Math.min(.052,w*.12),clear=w-hinge-stile,mid=hinge+clear/2;
    b.box(hinge/2,0,0,hinge,.042,h,p.lacquer,.002);
    b.box(w-stile/2,0,0,stile,.042,h,p.lacquer,.002);
    b.box(mid,0,0,clear,.042,.096,p.lacquer,.002);
    b.box(mid,0,h-.052,clear,.042,.052,p.lacquer,.002);
    b.box(mid,0,.096,clear,.010,h-.148,p[profile]);
  }else if(profile==='flush'||profile==='fluted'||profile==='inlay'){
    b.box(center,0,0,w,.042,h,p.lacquer,.002);
    if(profile==='inlay')for(const side of [-1,1])for(const z of [.32,h-.32])b.box(center,side*.021,z,w-.012,.003,.009,p.brass);
  }else panelFields(b,w,h,field,stile,profile?profile==='beaded':country,p);
  const x=w-.063,z=.994,m=country?p.brass:p.gunmetal;
  for(const s of [-1,1]){
    if(country){
      b.box(x,s*.024,z-.105,.048,.009,.151,p.bronze,.004);
      b.rod(x,s*.027,z-.067,x,s*.031,z-.067,.014,m,.014,20);
      b.box(x,s*.032,z-.075,.004,.002,.016,p.black);
    }
    b.rod(x,s*.021,z,x,s*.032,z,.027,m,.027,24);
    b.rod(x,s*.031,z,x,s*.072,z,.012,m,.010,12);
    b.rod(x,s*.072,z,x-.122,s*.072,z,.011,m,country?.015:.011,16);
    if(country)b.ball(x-.124,s*.072,z-.016,.036,.032,.032,m);
  }
}
function panelFields(b:Batch,w:number,h:number,field:number,stile:number,country:boolean,p:DoorFinish){
  const center=w/2;
  for(const s of [-1,1])b.box(center+s*(w-stile)/2,0,0,stile,.042,h,p.lacquer,.002);
  for(const [base,top] of [[0,.144],[.914,1.06],[h-.10,h]])
    b.box(center,0,base,field,.042,top-base,p.lacquer,.002);
  for(const [base,top] of [[.144,.914],[1.06,h-.10]]){
    const height=top-base;
    b.box(center,0,base,field,.024,height,p.inset);
    if(!country)continue;
    // Beaded frames and tongue-and-groove fields on both faces of the pair.
    for(const s of [-1,1]){
      b.box(center+s*(field/2-.010),0,base,.020,.052,height,p.lacquer,.005);
      b.box(center,0,s<0?base:top-.020,field-.040,.052,.020,p.lacquer,.005);
    }
    const board=(field-.052)/3;
    for(const k of [-1,0,1])b.box(center+k*board,0,base+.026,board-.003,.034,height-.052,p.lacquer,.004);
  }
}

function hingedDoor(w:Wall,g:Gap,kind:'interior'|'country'|'belgian',p:DoorFinish,profile?:LeafProfile):Doorway {
  const {lo,hi}=doorSpan(g),alongX=w.axis==='x',swingSide=g.swingSide??1;
  const hands=kind==='country'?[1,-1]:[1],width=(hi-lo)/hands.length;
  const pivots=hands.map(hand=>{
    const b=new Batch(),hinge=hand===1?lo:hi,sense=hand*swingSide*(alongX?1:-1);
    // Rotate about the face of the stile so the open leaf clears its own jamb.
    const offset=.023,closed=(alongX?0:Math.PI/2)+(hand===1?0:Math.PI);
    b.at(.003,-sense*offset,0,0,()=>{
      if(kind==='belgian')b.at((width-.006)/2,0,0,0,()=>ironLight(b,width-.006,g.h,g.h,true,p));
      else whiteLeaf(b,width-.006,g.h,kind==='country',p,profile);
      if(kind==='country'&&hand===1)b.box(width-.003,-sense*.027,.006,.033,.012,g.h-.012,p.lacquer,.003);
    });
    for(const z of [.19,g.h/2,g.h-.265])b.cyl(0,0,z,.006,.006,.082,kind==='country'?p.brass:p.black,12);
    const mesh=b.finish(kind==='country'?'Country suite leaf':kind==='belgian'?'Belgian steel office door':'White interior door');
    const line=w.line+swingSide*offset;
    mesh.position.set(alongX?hinge:line,0,-(alongX?line:hinge));
    mesh.rotation.y=closed;
    return {mesh,closed,swing:sense*Math.PI/2};
  });
  return {axis:w.axis,center:g.at+g.w/2,line:w.line,width:hi-lo,kind,swingSide,pivots};
}

export function roomDoor(w:Wall,g:Gap,p:DoorFinish,projection=wardrobeDepth):Doorway {
  if(!projection)return hingedDoor(w,g,'interior',p);
  const center=g.at+g.w/2, line=wardrobeFront(w,projection), width=g.w/2, inset=.034,h=g.h;
  const pivots=[-1,1].map(hand=>{
    const b=new Batch(),x=hand*(width/2-inset);
    b.box(x,.001,.066,width-.005,.018,h-.066,p.lacquer,.002);
    // A rebated meeting stile stops light leaking through the centre reveal.
    if(hand===1)b.box(width-inset,.015,.066,.025,.009,h-.066,p.inset,.001);
    b.box(x,.012,.012,width-.006,.009,.054,p.inset);
    wardrobeFace(b,x,-inset,width,h,hand,p,'leaf');
    const mesh=b.finish('Concealed wardrobe leaf');
    mesh.position.set(center+hand*(width-inset),0,-line+inset);
    mesh.rotation.y=Math.PI;
    return {mesh,closed:Math.PI,swing:hand*Math.PI/2};
  });
  return {axis:'x',center,line,width:g.w,kind:'concealed',swingSide:-1,pivots};
}

function entranceDoor(w:Wall,g:Gap,lower:boolean,p:DoorFinish,entry?:OtherEntry):Doorway {
  const b=new Batch(),width=g.w-.09,h=g.h-.052,axis=w.axis;
  const hinge=g.at+.045,center=g.at+g.w/2;
  b.at(width/2,0,0,0,()=>{
    const side=axis==='x'?1:-1;
    if(entry)frontLeaf(entry.style,b,width,h,side,{...p,steel:entry.steel},entry.material,entry.style==='glazed'?entry.satin:p.glass,true);
    else paneledLeaf(b,width,h,side,p,p.charredOak);
  });
  const mesh=b.finish('Paneled entrance door'),closed=axis==='x'?0:Math.PI/2;
  mesh.position.set(axis==='x'?hinge:w.line,0,-(axis==='x'?w.line:hinge));
  mesh.rotation.y=closed;
  return {axis,center,line:w.line,width:g.w,kind:'entrance',swingSide:lower?-1:1,
    pivots:[{mesh,closed,swing:(axis==='x'||lower?1:-1)*Math.PI/2}]};
}

export function buildDoors(l:Level,p:DoorFinish,finish?:{room:DoorFinish;profile?:LeafProfile;entry?:OtherEntry}) {
  const doors:Doorway[]=[];
  for(const w of l.walls)for(const g of w.gaps){
    if(g.leaf==='concealed')doors.push(roomDoor(w,g,p));
    else if(g.leaf==='entrance')doors.push(entranceDoor(w,g,l.id==='B',p,finish?.entry));
    else if(g.leaf)doors.push(hingedDoor(w,g,g.leaf,finish?.room??p,finish?.profile));
  }
  return doors;
}

// Position-driven swing also works with map placement, touch, photos and low frame rates.
export function positionDoors(doors:Doorway[],walking:boolean,x:number,y:number,officeHeld?:boolean,leaves?:Object3D[]) {
  let moved=false;
  for(const d of doors){
    const across=(d.axis==='x'?x:y)-d.center,normal=(d.axis==='x'?y:x)-d.line;
    const towardLeaf=d.swingSide*normal>0;
    const range=towardLeaf?d.width/d.pivots.length+.09:.18;
    const distance=Math.hypot(normal,Math.max(0,Math.abs(across)-d.width/2)*2);
    const travel=d.kind==='entrance'?.68:d.kind==='belgian'&&towardLeaf?.34:.46;
    const open=!walking?0:d.kind==='belgian'&&officeHeld!==undefined?Number(officeHeld):
      1-MathUtils.smoothstep(distance,range,range+travel);
    for(const leaf of d.pivots){
      const angle=leaf.closed+open*leaf.swing;
      if(leaf.mesh.rotation.y!==angle){leaf.mesh.rotation.y=angle;moved=true;leaves?.push(leaf.mesh);}
    }
  }
  return moved;
}
