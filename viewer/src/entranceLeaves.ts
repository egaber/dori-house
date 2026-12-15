import { Batch } from './batch';
import type { M } from './batch';
import type { Palette } from './materials';
import type { DoorStyle } from './frontDoor';

// Each leaf is built about its own centre: the hinge edge is at x = -w/2, the
// latch edge at +w/2, and o is the sign of the outside face along local y.
type Hardware=Pick<Palette,'black'|'brass'|'bronze'|'gunmetal'>;
export type LeafPalette=Hardware&Pick<Palette,'steel'>;
export const leafThickness:Record<DoorStyle,number>={paneled:.069,rustic:.069,modern:.069,glazed:.060};

export function paneledLeaf(b:Batch,lw:number,h:number,o:number,p:Hardware,m:M,handle=true){
  b.box(0,0,.015,lw,.069,h-.015,m,.005);
  for(const side of [-1,1]){
    const edge=lw-.192;
    for(const [z,height] of [[.135,.57],[.805,h-.92]]){
      b.box(0,side*.036,z,edge,.009,height,p.black,.004);
      b.box(0,side*.042,z+.023,edge-.046,.012,height-.046,m,.004);
      for(const k of [-1,1]){
        b.box(k*(edge/2-.005),side*.044,z,.016,.025,height,p.black,.003);
        b.box(0,side*.044,z+(k>0?height-.016:0),edge-.01,.025,.016,p.black,.003);
      }
    }
    if(handle){
      const x=lw/2-.126;
      for(const z of [.64,1.63])b.rod(x,side*.041,z,x,side*.109,z,.012,p.brass,.012,16);
      b.rod(x,side*.11,.53,x,side*.11,1.74,.015,p.brass,.015,20);
      const lock=lw/2-.052;
      b.rod(lock,side*.034,1.04,lock,side*.049,1.04,.024,p.gunmetal,.024,24);
      b.box(lock,side*.050,1.031,.004,.003,.018,p.black);
    }
    if(side===o)b.box(0,side*.038,.022,lw-.016,.008,.047,p.bronze,.003);
  }
  for(const z of [.18,h/2,h-.30])b.cyl(-lw/2,0,z,.009,.009,.10,p.gunmetal,12);
}

function lever(b:Batch,x:number,z:number,face:number,m:M,half:number,reach=.12){
  b.rod(x,face*half,z,x,face*(half+.011),z,.025,m,.025,20);
  b.rod(x,face*(half+.011),z,x,face*(half+.053),z,.0085,m,.0085,10);
  b.rod(x,face*(half+.053),z,x-reach,face*(half+.053),z,.0095,m,.008,12);
}

// Frame-and-plank country door: tongue-and-groove boards below the lock rail,
// a divided light above, and black iron straps, nail heads and a thumb latch.
function rusticLeaf(b:Batch,lw:number,h:number,o:number,p:LeafPalette,m:M,glass:M,handle:boolean){
  const t=leafThickness.rustic,sw=Math.min(.115,lw*.22),field=lw-2*sw,top=.115,bottom=.235,rail=[.86,1.0];
  for(const s of [-1,1])b.box(s*(lw-sw)/2,0,.015,sw,t,h-.015,m,.006);
  for(const [z0,z1] of [[.015,bottom],rail,[h-top,h]])b.box(0,0,z0,field,t,z1-z0,m,.006);
  const boards=Math.max(1,Math.round(field/.115)),bw=field/boards;
  for(let k=0;k<boards;k++)b.box(-field/2+(k+.5)*bw,0,bottom,bw-.005,.042,rail[0]-bottom,m,.005);
  const z0=rail[1],wh=h-top-z0,cols=field>.46?2:1,rows=Math.max(2,Math.min(4,Math.round(wh/.54)));
  b.box(0,0,z0,field,.008,wh,glass);
  for(let c=1;c<cols;c++)b.box(-field/2+c*field/cols,0,z0,.032,.048,wh,m,.004);
  for(let r=1;r<rows;r++)b.box(0,0,z0+r*wh/rows-.016,field,.048,.032,m,.004);
  for(const s of [-1,1])for(const k of [-1,1]){
    b.box(k*(field/2-.010),s*.026,z0,.020,.018,wh,m,.004);
    b.box(0,s*.026,k<0?z0:z0+wh-.020,field,.018,.020,m,.004);
  }
  // One strap hinge across each rail, never across the glass.
  const face=o*(t/2+.003),reach=Math.min(.62,lw*.66);
  for(const z of [(.015+bottom)/2,(rail[0]+rail[1])/2,h-top/2]){
    b.box(-lw/2+reach/2,face,z-.022,reach,.006,.044,p.black,.002);
    b.ball(-lw/2+reach,face,z-.03,.062,.008,.060,p.black,16);
    for(const u of [.09,.24,.40])if(u<reach-.06)b.ball(-lw/2+u,o*(t/2+.007),z-.008,.017,.010,.017,p.black,8);
    b.cyl(-lw/2,0,z-.05,.011,.011,.10,p.black,12);
  }
  if(!handle)return;
  const x=lw/2-.08,grip=o*(t/2+.052),lo=.92,hi=1.19;
  for(const z of [lo,hi]){
    b.box(x,face,z-.045,.046,.006,.09,p.black,.003);
    b.rod(x,o*t/2,z,x,grip,z,.008,p.black,.008,10);
  }
  b.rod(x,grip,lo,x,grip,hi,.010,p.black,.012,12);
  b.box(x,face,.755,.032,.006,.08,p.black,.003);
  b.box(x,o*(t/2+.0065),.782,.005,.002,.022,p.gunmetal);
  lever(b,x,1.04,-o,p.black,t/2,.11);
}

// Flush slab with four inlaid steel lines and a full-height bar pull.
function modernLeaf(b:Batch,lw:number,h:number,o:number,p:LeafPalette,m:M,handle:boolean){
  const t=leafThickness.modern,gap=.010,cuts=[1,2,3,4].map(k=>.015+(h-.015)*k/5);
  const edges=[.015,...cuts.flatMap(z=>[z-gap/2,z+gap/2]),h];
  for(let k=0;k<edges.length;k+=2)b.box(0,0,edges[k],lw,t,edges[k+1]-edges[k],m,.003);
  for(const z of cuts)b.box(0,0,z-gap/2,lw-.002,t-.012,gap,p.steel);
  for(const z of [.18,h/2,h-.30])b.cyl(-lw/2,0,z,.009,.009,.10,p.gunmetal,12);
  if(!handle)return;
  const x=lw/2-.13,z0=.40,z1=Math.min(h-.30,2.0),bar=o*(t/2+.062);
  for(const z of [z0+.08,z1-.08])b.rod(x,o*t/2,z,x,bar,z,.009,p.steel,.009,12);
  b.box(x,bar,z0,.026,.026,z1-z0,p.steel,.006);
  const lock=lw/2-.052;
  b.rod(lock,o*.034,1.04,lock,o*.049,1.04,.022,p.gunmetal,.022,24);
  b.box(lock,o*.050,1.031,.004,.003,.018,p.black);
  lever(b,lw/2-.065,1.04,-o,p.steel,t/2);
}

// Slim frame with satin glass above and below a mid rail, and a brass lever.
function glazedLeaf(b:Batch,lw:number,h:number,_o:number,p:LeafPalette,m:M,glass:M,handle:boolean){
  const t=leafThickness.glazed,sw=Math.min(.075,lw*.18),field=lw-2*sw,top=.075,bottom=.26,rail=[.97,1.05];
  for(const s of [-1,1])b.box(s*(lw-sw)/2,0,.015,sw,t,h-.015,m,.003);
  for(const [z0,z1] of [[.015,bottom],rail,[h-top,h]])b.box(0,0,z0,field,t,z1-z0,m,.003);
  for(const [z0,z1] of [[bottom,rail[0]],[rail[1],h-top]]){
    const zh=z1-z0,cols=field>.46?2:1,rows=Math.max(1,Math.round(zh/.48));
    b.box(0,0,z0,field,.010,zh,glass);
    for(let c=1;c<cols;c++)b.box(-field/2+c*field/cols,0,z0,.022,.040,zh,m,.002);
    for(let r=1;r<rows;r++)b.box(0,0,z0+r*zh/rows-.011,field,.040,.022,m,.002);
  }
  for(const z of [.18,h/2,h-.30])b.cyl(-lw/2,0,z,.008,.008,.10,p.black,12);
  if(!handle)return;
  const x=lw/2-sw/2;
  for(const s of [-1,1]){
    lever(b,x,1.01,s,p.brass,t/2);
    b.rod(x,s*t/2,.90,x,s*(t/2+.008),.90,.014,p.brass,.014,16);
    b.box(x,s*(t/2+.0085),.893,.004,.002,.014,p.black);
  }
}

export function frontLeaf(style:DoorStyle,b:Batch,lw:number,h:number,o:number,p:LeafPalette,m:M,glass:M,handle:boolean){
  if(style==='paneled')paneledLeaf(b,lw,h,o,p,m,handle);
  else if(style==='rustic')rusticLeaf(b,lw,h,o,p,m,glass,handle);
  else if(style==='modern')modernLeaf(b,lw,h,o,p,m,handle);
  else glazedLeaf(b,lw,h,o,p,m,glass,handle);
}
