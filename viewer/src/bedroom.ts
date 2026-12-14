import type { Batch,Point3 } from './batch';
import type { Palette } from './materials';
import { cushion } from './atelier';
import { throwPillow } from './seating';

function upholsteredBack(b:Batch,w:number,back:number,p:Palette){
  b.box(0,back-.055,.09,w,.11,1.12,p.pearlGrey,.044);
  b.surface(90,32,(u,v)=>{
    const rim=Math.min(1,Math.min(u,1-u)*25,Math.min(v,1-v)*15);
    const crown=Math.sqrt(rim*(2-rim));
    const x=u*5,seam=x-Math.max(1,Math.min(4,Math.round(x))),z=v-.67;
    const tuck=.038*Math.exp(-55*seam*seam-85*z*z)+.009*Math.exp(-180*seam*seam);
    return [(u-.5)*(w-.01),back-.055-crown*(.105-tuck),.095+1.11*v];
  },p.pearlGrey,w,1.11);
}

function cover(b:Batch,w:number,d:number,p:Palette,throwLayer:boolean){
  const side=w/2-.13,foot=-d/2+.114,roll=throwLayer?.097:.087;
  const span=2*(side+(throwLayer?.434:.358)),length=throwLayer?.81:.49-foot+.332;
  // Bend a flat sheet over the mattress. The extra cloth at a corner falls
  // diagonally, so the hem hangs lower there without two intersecting skirts.
  const cloth=(u:number,v:number):Point3=>{
    const x=(u-.5)*span,y=(throwLayer?-.013:.49)-(1-v)*length;
    const dx=Math.max(0,Math.abs(x)-side),dy=Math.max(0,foot-y),over=Math.hypot(dx,dy);
    const a=Math.min(Math.PI/2,over/roll),fall=roll*(1-Math.cos(a))+over-roll*a;
    const fold=.007*Math.sin(31*y+3*x)+.004*Math.sin(42*x-5*y);
    const bend=over?(roll*Math.sin(a)+fall*(.048+fold*3))/over:1;
    const height=throwLayer?.625+.009*Math.sin(22*y+1.2*Math.sin(x*4))+.008*Math.cos(18*x+3*y)**2:.606;
    return [x-Math.sign(x)*dx*(1-bend),y+dy*(1-bend),height-fall+fold*.65];
  };
  const fabric=throwLayer?p.plaid:p.quilt;
  b.surface(52,throwLayer?22:36,cloth,fabric,span,length);
  for(const v of [0,1])b.tube(Array.from({length:53},(_,j)=>cloth(j/52,v)),.004,fabric,false,70);
  for(const u of [0,1])b.tube(Array.from({length:37},(_,j)=>cloth(u,j/36)),.004,fabric,false,52);
}

export function primaryBed(b:Batch,w:number,d:number,p:Palette){
  for(const s of [-1,1])for(const end of [-1,1]){
    const x=s*(w/2-.12),y=end*(d/2-.14);
    b.rod(x,y,.003,x-s*.023,y-end*.032,.124,.013,p.black,.023,12);
  }
  b.box(0,-.062,.103,w-.10,d-.19,.251,p.pearlGrey,.044);
  upholsteredBack(b,w,d/2,p);
  b.box(0,-.063,.324,w-.12,d-.20,.244,p.whiteLinen,.078);
  cover(b,w,d,p,false);
  cover(b,w,d,p,true);
  for(const s of [-1,1]){
    b.at(s*w*.224,.686,.556,s*3,()=>cushion(b,0,0,0,w*.428,.43,.182,p.whiteLinen,.025,true));
    b.at(s*w*.222,.392,.564,-s*6,()=>throwPillow(b,p.rose,s,1.42,.39));
  }
}

export function oakNightstand(b:Batch,w:number,d:number,p:Palette){
  const oak=p.brushedOak;
  for(const s of [-1,1]){
    for(const end of [-1,1])
      b.rod(s*(w/2-.028),end*(d/2-.03),.001,s*(w/2-.037),end*(d/2-.04),.135,.012,oak,.021,12);
    b.box(s*(w/2-.016),0,.113,.022,d-.012,.407,oak,.005);
  }
  b.box(0,d/2-.016,.127,w-.05,.018,.39,oak);
  b.box(0,0,.113,w-.048,d-.014,.023,oak,.005);
  b.box(0,0,.333,w-.048,d-.016,.019,oak,.004);
  b.box(0,.006,.352,w-.051,d-.046,.168,p.walnut);
  b.box(0,-d/2+.012,.355,w-.059,.024,.161,p.blondeOak,.006);
  b.box(0,0,.520,w,d,.030,oak,.008);
  b.rod(0,-d/2,.436,0,-d/2-.019,.436,.007,p.bronze,.009,16);
  b.ball(0,-d/2-.025,.422,.032,.018,.028,p.brass,20);
}
