import { CanvasTexture,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,BufferGeometry } from 'three';
import { cushion } from './atelier';
import { Batch,type M } from './batch';
import type { Foliage } from './courtyard';
import { grassClump,olive } from './garden';
import { random,surface,type Palette } from './materials';
import { tiles } from './navigation';
import { gardenSeat,gardenTable } from './patio';
import { rect } from './plan';
import type { Pt,Rect } from './plan';
import { counterStool } from './seating';
import { stoneMaps } from './stoneMaps';
import { streetPlanting } from './streetPlanting';
import { barCounter,groundAt,yard,yardGrounds,yardWallHeight,type Fitting,type PoolStep,type YardPlan,type YardTree } from './yardPlans';

// Mown turf drawn blade by blade. Strokes wrap, so neighbouring tiles meet.
function turf(){
  const n=1024,{c,g}=surface(n),r=random(2207),tau=Math.PI*2;
  g.fillStyle='#4f6b2f';g.fillRect(0,0,n,n);
  const shades=['#5c7d35','#6b8f3e','#48662a','#7ba048','#8bab57','#3d5824','#a0b468'];
  for(let i=0;i<52000;i++){
    const x=r()*n,y=r()*n,a=-Math.PI/2+(r()-.5)*2.3,len=9+r()*17,bend=(r()-.5)*7;
    const patch=Math.sin(tau*x/n+1.1*Math.sin(tau*2*y/n))+Math.sin(tau*2*y/n+Math.sin(tau*x/n));
    g.strokeStyle=shades[Math.min(6,Math.floor(Math.max(0,r()*5.4+patch*.55+.4)))];
    g.globalAlpha=.42+.5*r();g.lineWidth=.8+r()*1.1;
    for(const dx of x>n-30?[0,-n]:x<30?[0,n]:[0])for(const dy of y<30?[0,n]:y>n-30?[0,-n]:[0]){
      const X=x+dx,Y=y+dy;
      g.beginPath();g.moveTo(X,Y);g.quadraticCurveTo(X+Math.cos(a)*len*.5+bend,Y+Math.sin(a)*len*.5,X+Math.cos(a)*len,Y+Math.sin(a)*len);g.stroke();
    }
  }
  g.globalAlpha=1;
  const map=new CanvasTexture(c);
  map.colorSpace=SRGBColorSpace;map.wrapS=map.wrapT=RepeatWrapping;map.repeat.setScalar(1/1.9);map.anisotropy=8;
  return map;
}
export function yardMaterials(p:Palette){
  const paving=stoneMaps({tones:[0xb3aa9b,0xa49b8d,0xc2baab,0x968d80],grain:'plain',finish:'cleft',laying:'wild',module:.62,width:4,seed:23,mortar:0xa39a8b});
  const flag=new MeshStandardMaterial({name:'Irregular natural stone paving',map:paving.map,normalMap:paving.normalMap,roughness:.90});
  flag.normalScale.setScalar(.8);
  // Loose slabs and copings are single pieces; larger areas are laid as 60 × 120 tiles.
  const limestone={tones:[0xc9bfad,0xc1b6a3,0xd3cabb,0xbab09d],grain:'fossil',finish:'sand',laying:'large',seed:5} as const;
  const one=stoneMaps({...limestone,width:1.8,single:true},512),laid=stoneMaps({...limestone,mortar:0x9a9080},768);
  const slab=new MeshStandardMaterial({name:'Sandblasted limestone slabs',map:one.map,normalMap:one.normalMap,roughness:.86});
  const tile=new MeshStandardMaterial({name:'Sandblasted limestone tiles',map:laid.map,normalMap:laid.normalMap,roughness:.86});
  const grass=turf(),lawn=new MeshStandardMaterial({name:'Mown lawn',map:grass,bumpMap:grass,bumpScale:.03,roughness:1});
  const deck=p.stairOak.clone();deck.name='Garden deck boards';deck.color.set(0xc4ab92);deck.roughness=.78;
  const bed=p.grass.clone();bed.name='Planted ground cover';bed.color.set(0xb9c79b);
  const teak=p.brushedOak.clone();teak.name='Outdoor teak';teak.color.set(0xdcc7ab);teak.roughness=.72;
  const steel=p.steel.clone();steel.name='Brushed grill steel';steel.color.set(0xb9bab7);steel.roughness=.33;
  const weave=p.throwFlax.clone();weave.name='Outdoor rope weave';weave.color.set(0x9a8d7b);weave.side=DoubleSide;
  const trunk=new MeshStandardMaterial({name:'Garden tree bark',color:0x7f7567,roughness:.96});
  return {flag,slab,tile,lawn,deck,bed,teak,steel,weave,trunk};
}
export type YardMaterials=ReturnType<typeof yardMaterials>;

// Painted from the deepest tread up. The factor brightens the same water material,
// so its reflections stay one continuous surface over the steps.
const depthTone=(depth:number)=>1+.95*Math.exp(-depth*1.35);
const deepTone=depthTone(1.5);
export function waterMesh(water:Rect,steps:PoolStep[],m:M,height=-.058){
  const zones:{r:Rect;tone:number}[]=[{r:water,tone:1}],nosing=.035;
  for(const {r,depth} of steps){
    const tone=depthTone(depth)/deepTone;
    zones.push({r,tone});
    const edges:[boolean,Rect][]=[[r.x>water.x+.01,rect(r.x,r.y,r.x+nosing,r.Y)],[r.X<water.X-.01,rect(r.X-nosing,r.y,r.X,r.Y)],
      [r.y>water.y+.01,rect(r.x,r.y,r.X,r.y+nosing)],[r.Y<water.Y-.01,rect(r.x,r.Y-nosing,r.X,r.Y)]];
    for(const [open,line] of edges)if(open)zones.push({r:line,tone:tone*.62});
  }
  const cuts=(lo:'x'|'y',hi:'X'|'Y')=>[...new Set(zones.flatMap(z=>[z.r[lo],z.r[hi]]).map(v=>+v.toFixed(4)))].sort((a,b)=>a-b);
  const xs=cuts('x','X'),ys=cuts('y','Y'),pos:number[]=[],uv:number[]=[],color:number[]=[];
  for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
    const [x,X,y,Y]=[xs[i-1],xs[i],ys[j-1],ys[j]],u=(x+X)/2,v=(y+Y)/2;
    let tone=0;
    for(const z of zones)if(u>z.r.x&&u<z.r.X&&v>z.r.y&&v<z.r.Y)tone=z.tone;
    if(!tone)continue;
    for(const [a,b] of [[x,y],[X,y],[X,Y],[x,y],[X,Y],[x,Y]]){pos.push(a,height,-b);uv.push(a,b);color.push(tone,tone,tone,1);}
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setAttribute('color',new Float32BufferAttribute(color,4));g.computeVertexNormals();
  const mesh=new Mesh(g,m);
  mesh.receiveShadow=true;mesh.name='Garden pool water';
  return mesh;
}

function pool(y:YardPlan,p:Palette,m:YardMaterials){
  const group=new Group();
  group.name='Garden pool';
  if(!y.pool)return group;
  const {outer:o,water:w,steps}=y.pool,b=new Batch(),top=.016,low=-.20;
  for(const r of [rect(o.x,o.y,o.X,w.y),rect(o.x,w.Y,o.X,o.Y),rect(o.x,w.y,w.x,w.Y),rect(w.X,w.y,o.X,w.Y)])b.block(r,low,top-low,m.slab);
  // Shell under the water: the surface is opaque, but the basin closes the view from the lightwell and the cut.
  b.box((w.x+w.X)/2,(w.y+w.Y)/2,low-.02,w.X-w.x,w.Y-w.y,.02,p.concrete);
  group.add(b.finish('Pool coping'),waterMesh(w,steps,p.water));
  return group;
}

const spanOf=(shape:Pt[],axis:0|1)=>Math.max(...shape.map(q=>q[axis]))-Math.min(...shape.map(q=>q[axis]));
function ground(y:YardPlan,p:Palette,m:YardMaterials){
  const b=new Batch();
  const hole=y.pool?[{r:y.pool.outer,finish:null}]:[];
  b.plates(tiles([...yardGrounds.map(r=>({r,finish:'grass' as const})),...hole]).map(t=>({r:t.r,mat:m.bed})),-.24,-.045,p.concrete);
  y.patches.forEach((patch,i)=>{
    const {kind,shape}=patch,lift=.0005*i;
    if(kind==='lawn'){b.treadPrism(shape,-.10,.086,m.lawn);return;}
    if(kind==='deck'){
      const xs=shape.map(q=>q[0]),ys=shape.map(q=>q[1]),x=Math.min(...xs),X=Math.max(...xs),v=Math.min(...ys),V=Math.max(...ys);
      const count=Math.max(1,Math.round((V-v)/.146)),pitch=(V-v)/count;
      b.box((x+X)/2,(v+V)/2,-.06,X-x-.01,V-v-.01,.045,p.coal);
      for(let j=0;j<count;j++)b.box((x+X)/2,v+pitch*(j+.5),-.012,X-x,pitch-.006,.032+lift,m.deck,.003);
      return;
    }
    const broad=shape.length>8||spanOf(shape,0)*spanOf(shape,1)>1.7;
    b.treadPrism(shape,-.24,.24+lift,kind==='flag'?m.flag:broad?m.tile:m.slab);
  });
  return b.finish('Garden paving, lawn and beds');
}

function walls(p:Palette,m:YardMaterials){
  const b=new Batch(),h=yardWallHeight;
  for(const r of [rect(0,16.16,.20,28.06),rect(.20,27.86,15.20,28.06),rect(15.20,6.92,15.40,28.06)]){
    b.block(r,-.10,h+.10,p.plaster);
    const wide=r.X-r.x>r.Y-r.y;
    b.box((r.x+r.X)/2,(r.y+r.Y)/2,h,r.X-r.x+(wide?0:.05),r.Y-r.y+(wide?.05:0),.045,m.slab,.006);
  }
  return b.finish('Garden walls');
}

type Shape={p:Palette;m:YardMaterials;b:Batch};
function bar({p,m,b}:Shape){
  const {main:r,back:s,base,grill:g,sink}=barCounter,top=.045,h=.93-top,stone=p.smokedQuartz;
  // Timber front under the overhang, plain doors to the cook's side.
  b.block(rect(r.x+.02,r.y+.03,r.x+base,r.Y),.08,h-.08,p.plaster);
  b.block(rect(r.x+.05,r.y+.06,r.x+base-.03,r.Y),0,.08,p.coal);
  const n=Math.round((r.Y-r.y-.06)/.052),pitch=(r.Y-r.y-.06)/n;
  for(let i=0;i<n;i++)b.box(r.x+base+.012,r.y+.03+pitch*(i+.5),.08,.026,pitch-.012,h-.08,m.teak,.003);
  for(const [y,w] of [[19.42,.74],[20.12,.62]]){
    b.box(r.x+.012,y,.12,.022,w,h-.15,y<20?m.steel:m.teak,.004);
    b.rod(r.x-.014,y-w*.34,h-.12,r.x-.014,y+w*.34,h-.12,.008,p.gunmetal);
  }
  b.block(rect(r.x-.02,r.y-.02,r.X,r.Y),h,top,stone);
  b.block(rect(s.x,s.y+.06,s.X,s.Y),.08,h-.08,p.plaster);b.block(rect(s.x,s.y+.10,s.X,s.Y),0,.08,p.coal);
  b.block(rect(s.x,s.y,r.x-.02,s.Y),h,top,stone);
  // Built-in grill, controls toward the cook.
  const x=(g.x+g.X)/2,y=(g.y+g.Y)/2,w=g.X-g.x,d=g.Y-g.y;
  b.box(x,y,.62,w,d+.05,.33,m.steel,.008);b.box(x,g.y-.035,.70,w-.03,.02,.17,p.gunmetal,.004);
  for(let i=0;i<5;i++)b.rod(x-w*.36+w*.18*i,g.y-.044,.785,x-w*.36+w*.18*i,g.y-.082,.785,.022,p.chrome,.020,18);
  b.box(x,y,.948,w-.05,d-.08,.012,p.coal);
  for(let i=0;i<15;i++)b.rod(g.x+.05,g.y+.07+i*(d-.14)/14,.966,g.X-.05,g.y+.07+i*(d-.14)/14,.966,.0045,p.gunmetal,.0045,6);
  b.surface(1,12,(u,v)=>{const a=v*Math.PI*.60;return [g.x+.01+(w-.02)*u,g.Y-.02-(d-.05)*.5*(1-Math.cos(a)),.955+.29*Math.sin(a)];},m.steel,w,.6,true);
  for(const e of [g.x+.01,g.X-.01])b.surface(1,10,(u,v)=>{const a=v*Math.PI*.60;return [e,g.Y-.02-(d-.05)*.5*(1-Math.cos(a))*u,.955+.29*Math.sin(a)*u];},m.steel,.4,.4,e<x);
  // Sink, tap and a few things in use.
  const [u,v]=sink;
  b.box(u,v,.931,.42,.36,.006,m.steel,.003);b.box(u,v,.9365,.375,.315,.003,p.gunmetal);
  b.cyl(u-.215,v,.93,.022,.026,.04,p.chrome,20);
  b.tube([[u-.215,v,.96],[u-.215,v,1.20],[u-.15,v,1.27],[u-.07,v,1.25],[u-.05,v,1.17]],.011,p.chrome,false,28);
  b.cyl(1.62,19.32,.93,.15,.075,.055,p.travertine,28);
  for(let i=0;i<6;i++){const a=i*1.05,q=i?.065:0;b.ball(1.62+q*Math.cos(a),19.32+q*Math.sin(a),.955,.072,.072,.068,i%3?p.brass:p.leafLight,10);}
  for(const [cx,cy] of [[1.93,18.82],[1.93,19.44],[1.93,20.06]]){
    b.cyl(cx,cy,.931,.052,.052,.005,p.stoolOak,20);
    b.turned(cx,cy,.936,[[.001,0],[.032,.003],[.038,.13],[.035,.13],[.029,.01],[.001,.01]],p.smokedGlass,20);
  }
}
function diningTable(b:Batch,f:Fitting,{p,m}:Shape){
  const w=f.w,d=f.d,n=9;
  for(let i=0;i<n;i++)b.box(0,-d/2+d*(i+.5)/n,.725,w,d/n-.006,.035,m.teak,.004);
  for(const s of [-1,1]){
    b.box(s*(w/2-.30),0,.668,.07,d-.10,.055,p.coal,.004);
    for(const t of [-1,1])b.rod(s*(w/2-.20),t*(d/2-.10),0,s*(w/2-.31),t*(d/2-.20),.675,.024,p.coal,.024,10);
  }
  b.box(0,0,.675,w-.62,.055,.045,p.coal,.004);
  // Places laid for eight and a low centrepiece.
  for(const s of [-1,1])for(const u of [-.87,-.29,.29,.87]){
    b.cyl(u,s*.31,.760,.135,.115,.009,p.porcelain,28);b.cyl(u,s*.31,.769,.095,.09,.003,p.chalk,24);
    b.turned(u+.17,s*.15,.76,[[.001,0],[.028,.002],[.034,.10],[.031,.10],[.026,.01],[.001,.01]],p.smokedGlass,16);
  }
  b.box(0,0,.76,.62,.15,.02,p.terracotta,.006);
  const r=random(61);
  for(let i=0;i<34;i++)b.leaf(-.28+.56*r(),(r()-.5)*.10,.78,r()*6.28,.10+.10*r(),.045,.05+.13*r(),i%3?p.leaf:p.leafLight);
}
function diningChair(b:Batch,{p,m}:Shape){
  const w=.25,back=.24;
  for(const s of [-1,1]){
    b.rod(s*w*.86,-.21,0,s*w*.86,-.20,.43,.011,p.coal);b.rod(s*w*.86,back-.01,0,s*w*.92,back-.03,.43,.011,p.coal);
    b.tube([[s*w*.86,-.20,.43],[s*w*1.0,-.16,.60],[s*w*1.02,.0,.655],[s*w*1.02,back-.10,.65]],.011,p.coal,false,16);
    b.rod(s*w*.92,back-.03,.43,s*w*1.01,back-.075,.83,.011,p.coal);
  }
  b.box(0,0,.42,.47,.45,.018,p.coal,.006);cushion(b,0,-.005,.435,.45,.43,.055,p.oat,0,true);
  b.surface(12,5,(u,v)=>{const a=(u-.5)*1.5;return [w*1.02*Math.sin(a)/Math.sin(.75),back-.075+.075*Math.cos(a)*1.2-.02*v,.50+.33*v];},m.weave,.5,.33);
  b.tube(Array.from({length:13},(_,i)=>{const a=(i/12-.5)*1.5;return [w*1.02*Math.sin(a)/Math.sin(.75),back-.095+.09*Math.cos(a),.835] as [number,number,number];}),.011,p.coal,false,24);
}
function sunbed(b:Batch,w:number,d:number,{p,m}:Shape){
  const hinge=.32,rise=.52,run=d/2-hinge-.03;
  for(const s of [-1,1]){
    b.box(s*(w/2-.03),0,.20,.055,d,.075,m.teak,.006);
    for(const e of [-1,1])b.box(s*(w/2-.05),e*(d/2-.16),0,.06,.06,.21,m.teak,.005);
  }
  for(let i=0;i<11;i++)b.box(0,-d/2+.06+i*.115,.225,w-.11,.085,.02,m.teak,.003);
  cushion(b,0,(-d/2+hinge)/2,.262,w-.05,d/2+hinge-.02,.095,p.whiteLinen,0,true);
  const tilt=Math.atan2(rise,run)*180/Math.PI;
  b.slope(0,hinge,.275,0,hinge+run,.275+rise,w-.10,.022,m.teak,.003);
  // Backrest cushion: the same quilted shape, raised around the hinge.
  const a=tilt*Math.PI/180,length=Math.hypot(rise,run),tau=Math.PI*2,power=(t:number,e:number)=>Math.sign(t)*Math.abs(t)**e;
  b.surface(36,14,(u,v)=>{
    const t=(v-.5)*Math.PI,ring=Math.max(1e-6,Math.cos(t))**.38,X=power(Math.cos(u*tau),.35)*ring*(w/2-.025),Y=power(Math.sin(u*tau),.35)*ring*length/2+length/2,Z=.045+power(Math.sin(t),.48)*.045+.02;
    return [X,hinge+Y*Math.cos(a)-Z*Math.sin(a),.285+Y*Math.sin(a)+Z*Math.cos(a)];
  },p.whiteLinen,w,length);
  b.at(0,hinge+run*.80,.275+rise*.80+.09,0,()=>cushion(b,0,0,0,w*.62,.17,.11,p.olive,0,true));
}
function planter(b:Batch,f:Fitting,{p,m}:Shape,seed:number){
  const w=f.w,d=f.d,h=f.h,r=random(seed),long=Math.max(w,d);
  for(let i=0;i<4;i++){
    const z=.02+i*(h-.03)/4,t=(h-.03)/4-.008;
    for(const s of [-1,1]){b.box(0,s*(d/2-.02),z,w,.04,t,m.teak,.004);b.box(s*(w/2-.02),0,z,.04,d-.08,t,m.teak,.004);}
  }
  b.box(0,0,h-.10,w-.08,d-.08,.04,p.walnut);
  const rows=3,plants=Math.round(long/.16);
  for(let k=0;k<rows;k++)for(let i=0;i<plants;i++){
    const u=(i+.5)/plants-.5,v=(k-1)*.24,x=w>d?u*(w-.2):v,y=w>d?v:u*(d-.2),kind=(k+Math.floor(i/4))%3;
    for(let j=0;j<(kind===0?9:7);j++)b.leaf(x,y,h-.06,j*2.4+r(),(kind===0?.11:.07)+.05*r(),kind===0?.07:.035,(kind===0?.05:.16)+.10*r(),[p.leafLight,p.leaf,p.leafDark][(j+kind)%3]);
  }
}
function firepit(b:Batch,w:number,{p,m}:Shape){
  const r=w/2;
  b.turned(0,0,0,[[r-.05,0],[r,.02],[r,.34],[r-.02,.38],[r-.12,.38],[r-.13,.36],[r-.13,.16],[.001,.15]],m.slab,40);
  for(let i=0;i<22;i++){const a=i*2.4,q=(r-.16)*Math.sqrt((i+.5)/22);b.ball(q*Math.cos(a),q*Math.sin(a),.17,.075,.07,.05,i%4?p.coal:p.ember,8);}
  for(let i=0;i<4;i++){const a=i*.8+.3;b.rod(-.2*Math.cos(a),-.2*Math.sin(a),.22+.02*i,.2*Math.cos(a),.2*Math.sin(a),.25+.03*i,.032,p.charredOak,.026,10);}
}
function shower(b:Batch,{p,m}:Shape){
  b.box(0,.05,.006,.80,.80,.022,m.teak,.004);
  b.rod(0,.10,0,0,.10,2.18,.021,m.steel,.021,16);
  b.tube([[0,.10,2.15],[0,.09,2.23],[0,.0,2.25],[0,-.17,2.24]],.014,m.steel,false,20);
  b.cyl(0,-.19,2.20,.125,.12,.018,m.steel,32);
  b.rod(-.07,.075,1.10,.07,.075,1.10,.018,p.chrome,.018,16);b.rod(0,.075,1.10,0,.03,1.13,.009,p.chrome);
}
function fittings(y:YardPlan,p:Palette,m:YardMaterials){
  const b=new Batch(),shape={p,m,b};
  bar(shape);
  y.fittings.forEach((f,i)=>b.at(f.x,f.y,0,f.a,()=>{
    const {k,w,d}=f;
    if(k!=='bar'&&k!=='shower'&&k!=='chair'&&k!=='stool')b.disc(0,0,.014,w*1.25,d*1.25,p.shadow);
    if(k==='stool')counterStool(b,p);
    else if(k==='dining')diningTable(b,f,shape);
    else if(k==='chair')diningChair(b,shape);
    else if(k==='sofa'||k==='armchair'||k==='lounge')gardenSeat(b,w,d,p);
    else if(k==='coffee')b.at(0,0,0,90,()=>gardenTable(b,d,w,p));
    else if(k==='sunbed')sunbed(b,w,d,shape);
    else if(k==='side'){b.cyl(0,0,.37,w/2,w/2,.03,m.slab,32);b.cyl(0,0,.02,.03,.03,.35,p.coal,16);b.cyl(0,0,.012,w*.32,w*.34,.014,p.coal,28);}
    else if(k==='planter')planter(b,f,shape,i+7);
    else if(k==='bench'){for(const s of [-1,1])b.box(s*w*.34,0,0,.10,d*.8,.38,m.slab,.008);for(let j=0;j<4;j++)b.box(0,d*((j+.5)/4-.5),.38,w,d/4-.012,.055,m.teak,.006);}
    else if(k==='firepit')firepit(b,w,shape);
    else if(k==='shower')shower(b,shape);
  }));
  return b.finish('Garden furniture');
}

type Planting=ReturnType<typeof streetPlanting>;
// A light, multi-stem garden tree. Sprays fill an open crown inside the drawn radius.
function crownTree(b:Batch,{x,y,h,r:reach,crown}:YardTree,bark:M,{spray}:Planting,r:()=>number){
  const dense=crown==='broad',base=h*(dense?.38:.39),rise=h-base,stems=dense?2:3,tau=Math.PI*2;
  const tips:[number,number,number][]=[];
  for(let i=0;i<stems;i++){
    const a=tau*i/stems+r()*1.2,lean=.10+.10*r(),X=x+Math.cos(a)*lean,Y=y+Math.sin(a)*lean,top=base*(.86+.24*r());
    b.rod(x+Math.cos(a)*.05,y+Math.sin(a)*.05,0,X,Y,top,.052*h/4,bark,.034*h/4,9);
    for(let k=0;k<4;k++){
      const c=a+(k-1.5)*1.05+r()*.4,q=reach*(.38+.34*r()),z=base+rise*(.18+.52*r());
      const u=X+Math.cos(c)*q*.8,v=Y+Math.sin(c)*q*.8;
      b.rod(X,Y,top,u,v,z,.024*h/4,bark,.011*h/4,6);tips.push([u,v,z]);
    }
  }
  const count=dense?36:38,size=reach*(dense?1.02:.86);
  for(let i=0;i<count;i++){
    // Golden-angle shells keep the crown even, without a flat rim.
    const t=(i+.5)/count,a=i*2.4+r()*.5,level=t*2-1,radius=Math.sqrt(Math.max(.05,1-level*level*.82))*reach*(.34+.52*Math.sqrt(r()));
    const u=x+Math.cos(a)*radius,v=y+Math.sin(a)*radius,z=base+rise*(.12+.74*t);
    if(i%4===0){const [X,Y,Z]=tips[i%tips.length];b.rod(X,Y,Z,u,v,z,.008,bark,.003,4);}
    spray(u,v,z+(dense?(r()-.4)*.35:0),size*(.70+.55*r()),size*(.58+.46*r()),a+Math.PI/2+(r()-.5)*1.1,dense?i%3>0:i%5===0,.9);
  }
}
// Long arching blades for the broad-leaved clumps in the beds.
function broadClump(b:Batch,x:number,y:number,s:number,p:Palette,r:()=>number){
  const count=7+Math.floor(r()*3);
  for(let i=0;i<count;i++){
    const a=i*2.4+r()*.6,len=(.42+.26*r())*s,rise=(.44+.34*r())*s,half=(.055+.035*r())*s,c=Math.cos(a),d=Math.sin(a),m=[p.leafDark,p.leaf,p.leafLight][i%3];
    const at=(u:number,v:number):[number,number,number]=>{
      const bow=Math.sin(Math.PI*Math.min(1,u*1.02)),w=(v-.5)*2*half*bow**.7,X=.06*s+len*u,Z=rise*(1.55*u-.72*u*u)+Math.abs(w)*.5;
      return [x+c*X-d*w,y+d*X+c*w,-.03+Z];
    };
    b.surface(5,2,at,m);b.surface(5,2,at,m,1,1,true);
  }
}
/** Everything that is not paved, mown, decked or wet is planted, lower toward the edges. */
export function plantingSpots(y:YardPlan){
  const r=random(9000+y.id.length*31+y.id.charCodeAt(0)),spots:{x:number;y:number;room:number;q:number}[]=[],pitch=.40;
  const bed=(u:number,v:number)=>groundAt(y,u,v)==='bed';
  for(const g of yardGrounds)for(let v=g.y+pitch/2;v<g.Y;v+=pitch)for(let u=g.x+pitch/2;u<g.X;u+=pitch){
    const X=u+(r()-.5)*.26,Y=v+(r()-.5)*.26,q=r();
    if(!bed(X,Y))continue;
    let room=0;
    for(const d of [.16,.28,.42,.58]){
      const free=[0,1,2,3,4,5,6,7].every(k=>{
        const a=k*Math.PI/4,U=X+Math.cos(a)*d,V=Y+Math.sin(a)*d;
        // A wall behind a plant is not a path in front of it.
        return U<yard.x||U>yard.X||V>yard.Y||bed(U,V);
      });
      if(!free)break;
      room=d;
    }
    if(room&&!y.trees.some(t=>Math.hypot(t.x-X,t.y-Y)<(t.crown==='screen'?.40:.24))&&!y.fittings.some(f=>Math.hypot(f.x-X,f.y-Y)<.62&&f.k==='shower'))spots.push({x:X,y:Y,room,q});
  }
  return spots;
}
function planting(y:YardPlan,p:Palette,m:YardMaterials,foliage:Foliage){
  const b=new Batch(),plain=new Batch(),photo=new Batch(),r=random(4117);
  const materials={...foliage,trunk:m.trunk,bark:m.trunk,leaf:p.leaf,leafDark:p.leafDark};
  const plants=streetPlanting(b,materials),olives=streetPlanting(photo,materials);
  const wood={...p,bark:m.trunk};
  y.trees.forEach((t,i)=>{
    if(t.crown==='olive')olive(b,t.x,t.y,t.h,300+i*17,wood,{leaves:plain,spray:olives.spray});
    else if(t.crown==='screen')plants.shrub(t.x,t.y,-.03,t.r*1.62,t.h);
    else crownTree(b,t,m.trunk,plants,r);
  });
  plantingSpots(y).forEach(({x,y:v,room,q},i)=>{
    if(room<.2){if(q<.62)grassClump(b,x,v,.42+.22*q,700+i,p);}
    else if(room<.4){
      if(q<.38)plants.thicket(x,v,-.04,.46+.2*q,.30+.24*q);
      else if(q<.66)grassClump(b,x,v,.72+.4*q,700+i,p);
      else if(q<.86)broadClump(b,x,v,.55+.25*q,p,r);
    }else if(q<.46)plants.thicket(x,v,-.04,.62+.5*q,.50+.75*q);
    else if(q<.72)broadClump(b,x,v,.86+.5*q,p,r);
    else grassClump(b,x,v,.95+.45*q,700+i,p);
  });
  const group=b.finish('Garden planting'),leaves=plain.finish('Olive leaves'),crowns=photo.finish('Olive sprays');
  group.add(leaves,crowns);
  return {group,select(detailed:boolean){leaves.visible=!detailed;crowns.visible=detailed;}};
}

export function buildYard(y:YardPlan,p:Palette,m:YardMaterials,foliage:Foliage){
  const group=new Group(),plants=planting(y,p,m,foliage),water=pool(y,p,m);
  group.name=`Rear garden · ${y.name}`;
  group.add(ground(y,p,m),walls(p,m),fittings(y,p,m),plants.group);
  plants.select(false);
  return {id:y.id,group,water,plants:plants.group,selectFoliage:plants.select,dispose(){
    for(const root of [group,water]){
      root.removeFromParent();
      root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
    }
  }};
}
export type Yard=ReturnType<typeof buildYard>;
