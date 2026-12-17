import { Group,SplineCurve,Vector2 } from 'three';
import { cushion } from './atelier';
import { Batch } from './batch';
import type { M,Point3 } from './batch';
import type { Palette } from './materials';
import type { Item,Pt } from './plan';

const profile=(points:Pt[])=>new SplineCurve(points.map(([y,h])=>new Vector2(y,h)));
type Skin=(u:number,v:number,t:number)=>Point3;

// u runs across the chair, v from front lip to back, t through the material.
// Give both faces and the four cut edges their own outward-facing normals.
function bentSeat(b:Batch,skin:Skin,m:M,width:number,length:number,thickness:number,nu:number,nv:number){
  for(const side of [0,1]){
    b.surface(nv,nu,(v,u)=>skin(u,v,side),m,length,width,side===0);
    b.surface(nv,1,(v,t)=>skin(side,v,t),m,length,thickness,side===1);
    b.surface(nu,1,(u,t)=>skin(u,side,t),m,width,thickness,side===0);
  }
}

const saddle=profile([[-.212,.664],[-.172,.671],[-.045,.656],[.061,.655],[.125,.664],[.166,.699],[.187,.758],[.201,.829]]);
const roundCorner=(dist:number,r:number)=>dist>=r?0:r-Math.sqrt(dist*(2*r-dist));
export function counterStool(b:Batch,p:Pick<Palette,'stoolOak'|'shadow'>){
  const oak=p.stoolOak;
  b.disc(0,0,.003,.63,.61,p.shadow);
  const leg=(sx:number,sy:number,h:number):Point3=>[sx*(.191-.057*h/.636),sy*(.188-(sy<0?.061:.087)*h/.636),h];
  for(const sx of [-1,1]){
    for(const sy of [-1,1]){
      const foot=leg(sx,sy,.0017);
      b.rod(...foot,...leg(sx,sy,.636),.013,oak,.023,14);
      b.disc(...foot,.104,.104,p.shadow);
    }
    b.rod(...leg(sx,-1,.201),...leg(sx,1,.201),.009,oak,.009,12);
  }
  b.rod(...leg(-1,-1,.282),...leg(1,-1,.282),.011,oak,.011,14);
  const length=saddle.getLength(),thickness=.015;
  const shell:Skin=(u,v,t)=>{
    const q=2*u-1,s=(1-Math.cos(v*Math.PI))*.5;
    const pt=saddle.getPointAt(s),dir=saddle.getTangentAt(s);
    const back=Math.max(0,(s-.58)/.42);
    const half=.202-.021*back-roundCorner(s*length,.051)-roundCorner((1-s)*length,.043);
    const cup=(.019+.025*back)*q*q-thickness*t;
    return [half*q,pt.x-dir.y*cup,pt.y+dir.x*cup];
  };
  bentSeat(b,shell,oak,.404,length,thickness,18,32);
  for(const v of [0,1])b.tube(Array.from({length:19},(_,j)=>shell(j/18,v,.5)),.0076,oak,false,18);
  // The tapered mounting block follows the hollow of the saddle underneath.
  bentSeat(b,(u,v,t)=>{
    const s=.076+.610*v,half=.177-.017*t-roundCorner(Math.min(v,1-v)*.31,.026);
    const [x,y,h]=shell(.5+(u-.5)*half/.202,Math.acos(1-2*s)/Math.PI,.72);
    return [x,y*(1-.086*t),h+(.608-h)*t];
  },oak,.354,.31,.04,10,12);
}

type ChairPalette=Pick<Palette,'sand'|'black'|'whiteLinen'|'blondeOak'|'sling'|'shadow'>;
export type ArmchairStyle='upholstered'|'sling';
const signed=(x:number,power:number)=>Math.sign(x)*Math.abs(x)**power;

// Rounded upholstered panel with a raised cord set into the outside shoulder.
function paddedPanel(b:Batch,m:M,shape:(along:number,up:number,out:number)=>Point3,reverse:boolean){
  const skin=(u:number,v:number):Point3=>{
    const a=u*2*Math.PI,t=(v-.5)*Math.PI,r=Math.max(1e-6,Math.cos(t))**.64;
    return shape(signed(Math.cos(a),.30)*r,signed(Math.sin(a),.30)*r,signed(Math.sin(t),.48));
  };
  b.surface(64,24,skin,m,2.45,.38,reverse);
  b.tube(Array.from({length:64},(_,j)=>skin(j/64,.633)),.0042,m,true,96);
}
export function throwPillow(b:Batch,m:M,hand:number,scale=1,tilt=0){
  const c=Math.cos(tilt),s=Math.sin(tilt);
  const panel=(u:number,v:number,face:number):Point3=>{
    const x=2*u-1,h=2*v-1;
    const crown=Math.max(0,(1-x*x)*(1-h*h))**.45;
    const tuck=.008*Math.sin(14*x+3*h)*h**6+.004*Math.sin(9*h+2*x)*x**6;
    const y=.056*h+face*crown*(.080+tuck),z=h*(.132+.013*x*x)+hand*x*.027;
    return [scale*(x*(.146+.016*h*h)-hand*h*.024),scale*(c*y+s*z),scale*(.142+c*z-s*y)];
  };
  for(const face of [-1,1])b.surface(20,20,(u,v)=>panel(u,v,face),m,.33*scale,.30*scale,face===1);
  const edge:Point3[]=[];
  for(let j=0;j<4;j++)for(let k=0;k<10;k++){
    const s=k/10;
    edge.push(panel([s,1,1-s,0][j],[0,s,1,1-s][j],0));
  }
  b.tube(edge,.0028*scale,m,true,64);
}
export function upholstered(b:Batch,w:number,d:number,p:ChairPalette,hand:number,cloth:M=p.sand,oakLegs=false){
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const x=side*w*.425,y=end*d*.427;
      b.rod(x,y,.006,side*w*.374,end*d*.335,.218,oakLegs?.017:.0095,oakLegs?p.blondeOak:p.black,oakLegs?.026:.019,14);
      b.cyl(x,y,0,.010,.0105,.010,p.black,14);
      b.disc(x,y,.0235,.14,.14,p.shadow);
    }
    paddedPanel(b,cloth,(along,up,out)=>{
      const k=(1+up)/2;
      return [side*(w*(.413+.075*out)+.005*along+.003*k),
        d*(-.024+along*(.462-.127*k**1.85)),.182+k*(.472+.023*along)];
    },side<0);
  }
  cushion(b,0,-d*.057,.181,w*.82,d*.814,.134,cloth);
  paddedPanel(b,cloth,(across,up,out)=>[
    w*across*(.448-.022*up),d*.257+.088*up-.098*out-.026*across**2,
    .521+.305*up-.014*across**2,
  ],false);
  cushion(b,0,-d*.116,.292,w*.713,d*.731,.156,cloth,0,true);
  b.at(hand*w*.134,d*.125,.433,-hand*11,()=>throwPillow(b,p.whiteLinen,hand));
}

// Heights and depth fractions at the timber rails and along the slack centreline.
const slingEdge=profile([[-.405,.538],[-.342,.540],[-.120,.545],[.102,.552],[.275,.557],[.338,.567],[.360,.622],[.384,.706],[.417,.844]]);
const slingCentre=profile([[-.419,.405],[-.343,.394],[-.125,.368],[.092,.347],[.209,.362],[.304,.427],[.359,.528],[.398,.646],[.431,.762]]);
function oakSling(b:Batch,w:number,d:number,p:ChairPalette){
  const oak=p.blondeOak,x=w*.404;
  for(const side of [-1,1]){
    const a=side*x;
    b.slope(a,-d*.407,.0027,a,-d*.318,.56,.042,.047,oak,.004);
    b.slope(a,d*.462,.0225,a,-d*.369,.256,.042,.05,oak,.004);
    b.slope(a,d*.236,.072,a,d*.438,.888,.041,.047,oak,.004);
    b.slope(a,-d*.457,.571,a,d*.353,.593,.068,.029,oak,.005);
    b.slope(side*w*.379,-d*.412,.547,side*w*.379,d*.346,.569,.024,.028,oak,.003);
    for(const y of [-d*.407,d*.462])b.disc(a,y,.0235,.16,.17,p.shadow);
    for(const [y,h] of [[-.368,.25],[.276,.235],[.364,.59]])
      b.rod(a+side*.019,y*d,h,a+side*.0215,y*d,h,.007,oak,.007,12);
  }
  for(const [y,h] of [[-.368,.25],[.276,.235]])
    b.slope(-x,y*d,h,x,y*d,h,.04,.048,oak,.003);

  const fabric:Skin=(u,v,t)=>{
    const edge=slingEdge.getPoint(v),centre=slingCentre.getPoint(v),dir=slingCentre.getTangent(v);
    const q=u*2-1,sag=1-q*q,rise=Math.min(1,Math.max(0,(v-.53)*4));
    const fold=.006*Math.sin(v*32+q*q*3)*sag*rise+.003*Math.sin(v*15+q*4)*sag;
    const offset=fold-.007*t;
    return [q*w*(.374+.016*rise),d*(edge.x+(centre.x-edge.x)*sag)-dir.y*offset,
      edge.y+(centre.y-edge.y)*sag+dir.x*offset];
  };
  bentSeat(b,fabric,p.sling,w*.78,1.14,.007,36,40);
  for(const v of [0,1]){
    b.tube(Array.from({length:37},(_,j)=>fabric(j/36,v,.5)),.0042,p.sling,false,48);
    b.tube(Array.from({length:37},(_,j)=>fabric(j/36,v===0?.014:.986,0)),.0016,p.sling,false,48);
  }
}

export function buildArmchairs(seats:Item[],p:ChairPalette,initial:ArmchairStyle){
  const group=new Group();group.name='Entrance living room armchairs';
  const units=seats.map((i,j)=>{
    const root=new Group();
    function build(style:ArmchairStyle){
      const b=new Batch();
      b.disc(0,0,.0235,i.w*1.32,i.d*1.38,p.shadow);
      if(style==='upholstered')upholstered(b,i.w,i.d,p,j%2?1:-1);
      else oakSling(b,i.w,i.d,p);
      return b.finish(style);
    }
    const soft=build('upholstered'),open=build('sling');
    root.add(soft,open);group.add(root);
    return {root,soft,open};
  });
  function place(items:Item[]){
    units.forEach(({root},j)=>placeFurniture(root,items[j]));
  }
  function select(style:ArmchairStyle){
    for(const {soft,open} of units){
      soft.visible=style==='upholstered';open.visible=style==='sling';
    }
  }
  place(seats);select(initial);
  return {group,select,place,roots:units.map(unit=>unit.root)};
}

export function placeFurniture(group:Group,i:Item){
  group.position.set(i.x,0,-i.y);
  group.rotation.y=i.a*Math.PI/180;
  group.scale.setScalar(i.editScale??1);
  group.visible=!i.deleted;
}
