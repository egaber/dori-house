import * as T from 'three';
import { Batch } from './batch';
import { cinemaScreen,gardenSofa,type Projection } from './cinemaDesign';
import type { Ceiling } from './homeDesign';
import { ceilingPlan } from './ceiling';
import { random,surface,texture,type Palette } from './materials';
import type { Level } from './plan';

// Original sunset on a lake. The projection also works in the offline file and traced photos.
export function sunsetFrame(){
  const {c,g}=surface(1280),rand=random(942);
  c.height=720;
  const horizon=425,sun=823;
  const gradient=g.createLinearGradient(0,0,0,c.height);
  for(const [at,rgb] of [[0,0x173758],[.27,0x97869d],[.48,0xffac77],[.59,0xffdf91],[.62,0xffb481],[1,0x132f4d]])
    gradient.addColorStop(at,new T.Color(rgb).getStyle());
  g.fillStyle=gradient;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=new T.Color(0xfffada).getStyle();
  g.shadowColor=new T.Color(0xffcc64).getStyle();g.shadowBlur=76;
  g.beginPath();g.arc(sun,310,54,0,Math.PI*2);g.fill();g.shadowBlur=0;
  for(const [j,rgb] of [0xba7170,0x804e66,0x433958,0x172842].entries()){
    const relief=165-j*29;
    g.fillStyle=new T.Color(rgb).getStyle();g.beginPath();g.moveTo(0,horizon);
    for(let x=0;x<=c.width;x++){
      const slope=Math.abs(x-sun)/sun;
      const ridge=.93+.22*Math.sin(x*.018+j*5)+.09*Math.cos(x*.043-j)+.04*Math.cos(x*.13);
      g.lineTo(x,horizon-relief*(slope*ridge+.47-j*.19)-rand()*(j===3?16:4));
    }
    g.lineTo(c.width,horizon);g.closePath();g.fill();
  }
  for(let y=horizon;y<c.height;y++){
    const d=y-horizon,shift=rand()*(2+.07*d);
    g.globalAlpha=.62-d*.0013;
    g.drawImage(c,0,horizon-1-d,c.width,1,-shift,y,c.width+shift*2,1);
    g.fillStyle=new T.Color(0xffdc80).getStyle();
    for(let j=0;j<4;j++)g.fillRect(sun+(rand()-.5)*(65+d*.65),y,rand()*36,1);
  }
  g.globalAlpha=1;
  g.fillStyle=new T.Color(0x111e32).getStyle();
  g.fill(new Path2D('M344 513h149l-24 14H362z M424 508V312l-72 196z M432 508V348l55 160z'));
  g.globalAlpha=.42;
  for(let j=0;j<94;j++)g.fillRect(352+rand()*124,532+rand()*135,rand()*14,1);
  return texture(c,1);
}

export function buildCinema(clear:number,p:Palette,frame:T.Texture,initial:Projection){
  const {x,y,width,height,bottom,cassetteDepth,cassetteWidth}=cinemaScreen;
  const group=new T.Group(),b=new Batch(),hem=.04;
  let slot=clear-.105;
  group.name='North cinema';
  const lens=new T.MeshStandardMaterial({name:'Projector lens',color:p.screen.color,roughness:.12,emissive:p.white.color});
  b.at(gardenSofa.x,y,clear,90,()=>{
    b.cyl(0,0,-.014,.076,.076,.014,p.trim,24);
    b.cyl(0,0,-.205,.019,.019,.194,p.white,16);
    b.box(0,0,-.347,.405,.302,.151,p.white,.024);
    b.box(0,-.148,-.331,.38,.014,.119,p.coal,.006);
    for(let i=0;i<8;i++)b.box(.084+i*.012,-.157,-.306,.005,.004,.068,p.steel);
    for(const side of [-1,1])for(let j=0;j<12;j++)b.box(side*.202,-.06+j*.014,-.306,.003,.008,.065,p.coal);
    b.rod(0,-.154,-.272,0,-.179,-.272,.057,p.gunmetal,.051,36);
    b.rod(0,-.179,-.272,0,-.181,-.272,.043,lens,.043,36);
  });
  const projector=b.finish('Ceiling projector');
  b.box(x,y,slot,cassetteDepth,cassetteWidth,clear-slot,p.white,.015);
  b.box(x,y,slot-.002,.039,width+.10,.005,p.screen);
  const roller=b.finish('Roller cassette');
  group.add(projector,roller);
  b.box(x,y,-1,.006,width+.08,1,p.coal);
  const backing=b.finish('Blackout backing');
  b.box(x,y,-.021,.036,width+.10,.025,p.gunmetal,.006);
  const bar=b.finish('Weighted screen hem');
  const fabric=new T.MeshStandardMaterial({name:'Matte projection screen',roughness:1,emissiveMap:frame,emissive:0xffffff});
  const picture=new T.Mesh(new T.PlaneGeometry(width,1),fabric);
  picture.rotation.y=-Math.PI/2;
  const spill=new T.RectAreaLight(0xffc7a0,0,width,height);
  spill.rotation.y=Math.PI/2;
  spill.userData.daylightProxy=true; // The traced version already emits light from the fabric.
  group.add(backing,bar,picture,spill);

  let roll=0,power=0;
  const settled=(mode:Projection)=>roll===Number(mode!=='up')&&power===Number(mode==='on');
  function advance(mode:Projection,seconds:number){
    const travel=1.9,remaining=(1-roll)*travel;
    roll=T.MathUtils.clamp(roll+(mode==='up'?-seconds:seconds)/travel,0,1);
    power=mode==='on'?Math.min(1,power+Math.max(0,seconds-remaining)/.48):0;
    position();
  }
  function fitCeiling(l:Level,mode:Ceiling){
    const {dropAt,zones}=ceilingPlan(l,mode);
    projector.position.y=-dropAt([gardenSofa.x,y]);
    // The centre can be in the recess while the cassette still crosses the gypsum lip.
    const panel=zones.find(({r})=>r.x<x+cassetteDepth/2&&r.X>x-cassetteDepth/2&&r.y<y+cassetteWidth/2&&r.Y>y-cassetteWidth/2);
    roller.position.y=-(panel?.drop??0);
    slot=clear-.105+roller.position.y;
    position();
  }
  function position(){
    const length=(slot-bottom+hem)*T.MathUtils.smoothstep(roll,0,1);
    backing.position.y=slot;
    backing.visible=length>0;backing.scale.y=length;
    bar.position.y=slot-length;
    // Feed the white field out bottom-first. The black leader follows at the top.
    const field=Math.min(height,Math.max(0,length-hem));
    picture.visible=field>0;picture.scale.y=field;
    picture.position.set(x-.005,slot-length+hem+field/2,-y);
    if(picture.visible){
      spill.position.set(x-.025,picture.position.y,-y);
      spill.height=field;
    }
    fabric.color.setScalar(.86-.845*power);
    fabric.emissiveIntensity=1.68*power;lens.emissiveIntensity=5*power;spill.intensity=picture.visible?1.05*power:0;
  }
  advance(initial,Infinity);
  return {group,advance,settled,bar,picture,spill,fitCeiling};
}
