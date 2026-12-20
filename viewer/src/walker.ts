import { MathUtils,Mesh,MeshStandardMaterial,Vector3,type Material,type PerspectiveCamera } from 'three';
import { Batch } from './batch';
import type { Palette } from './materials';
import type { Picker } from './measure';
import type { Pose } from './navigation';

// Elliptical sections, from hem to collar, in a 1.60 m figure's local frame.
function shape(b:Batch,m:Material,sections:[height:number,width:number,depth:number,forward?:number][]){
  b.surface(20,sections.length-1,(u,v)=>{
    const [h,w,d,y=0]=sections[Math.round(v*(sections.length-1))],a=(2*u+.5)*Math.PI;
    return [w*.5*Math.cos(a),y+d*.5*Math.sin(a),h];
  },m,.65,sections.at(-1)![0]-sections[0][0]);
}

export function buildWalker(p:Palette){
  const skin=new MeshStandardMaterial({color:0xb97a56,roughness:.8});
  const hair=new MeshStandardMaterial({color:0x35261f,roughness:.72});
  const denim=new MeshStandardMaterial({color:0x33445a,roughness:.93});
  const torso=new Batch();
  shape(torso,denim,[[.734,.16,.13],[.765,.29,.20],[.826,.332,.222,-.009],[.93,.264,.18],[.93,0,0]]);
  shape(torso,p.olive,[[.87,.27,.17],[.87,.32,.214],[.898,.321,.215],[1.02,.273,.184],
    [1.17,.316,.215,.012],[1.235,.351,.227,.013],[1.30,.377,.186],[1.335,.335,.158],[1.365,.132,.123],[1.36,0,0]]);
  torso.cyl(0,0,1.342,.071,.077,.024,p.ivory,24,.9);
  torso.cyl(0,0,1.348,.056,.061,.108,skin);
  torso.ball(0,.009,1.377,.16,.184,.209,skin,24);
  torso.ball(0,.097,1.457,.032,.032,.043,skin);
  for(const s of [-1,1]){
    torso.ball(s*.078,0,1.447,.027,.033,.052,skin);
    torso.ball(s*.031,.094,1.495,.012,.011,.011,hair);
  }
  torso.ball(0,-.013,1.433,.176,.20,.167,hair,28);
  torso.ball(0,-.048,1.39,.159,.128,.166,hair,24);
  torso.ball(0,-.11,1.434,.099,.075,.096,p.coal,20);
  torso.ball(0,-.144,1.425,.118,.096,.116,hair,24);
  const body=torso.finish('Walker · torso');
  const limbs=[-1,1].map(side=>{
    const sleeve=new Batch(),thigh=new Batch(),shin=new Batch(),shoe=new Batch();
    sleeve.ball(0,0,-.067,.105,.137,.118,p.olive);
    sleeve.cyl(0,0,-.164,.053,.056,.155,p.olive,20,1.14);
    sleeve.cyl(0,0,-.166,.056,.056,.012,p.ivory,20,1.14);
    sleeve.rod(0,0,-.156,0,-.024,-.294,.042,skin,.034,16);
    sleeve.ball(0,-.024,-.329,.071,.071,.071,skin);
    sleeve.rod(0,-.024,-.294,0,.04,-.519,.036,skin,.023,16);
    sleeve.ball(0,.054,-.639,.054,.080,.14,skin,16);
    sleeve.ball(-side*.021,.083,-.587,.029,.044,.074,skin);
    if(side<0)sleeve.cyl(0,.034,-.507,.028,.027,.025,p.coal);
    const arm=sleeve.finish('Walker · arm');
    arm.position.set(side*.182,1.29,0);arm.rotation.z=side*.076;
    shape(thigh,denim,[[-.37,.104,.107],[-.29,.117,.132],[-.105,.154,.18],[.015,.162,.18],[.054,.108,.13]]);
    thigh.ball(0,0,-.414,.106,.111,.11,denim,16);
    shape(shin,denim,[[-.357,.084,.092],[-.336,.088,.096],[-.216,.094,.109,-.009],[-.114,.112,.127,-.012],[0,.105,.11]]);
    shin.cyl(0,0,-.369,.039,.039,.036,p.ivory);
    shoe.box(0,.045,-.08,.105,.231,.031,p.white,.014);
    shoe.ball(0,.043,-.068,.105,.224,.091,p.ivory,20);
    shoe.box(0,-.01,-.058,.101,.122,.077,p.ivory,.026);
    shoe.box(0,-.068,-.04,.065,.012,.038,p.olive,.005);
    const hip=thigh.finish('Walker · upper leg'),knee=shin.finish('Walker · lower leg'),ankle=shoe.finish('Walker · sneaker');
    hip.position.set(side*.081,.80,0);knee.position.y=ankle.position.y=-.36;
    knee.add(ankle);hip.add(knee);body.add(arm,hip);
    return {side,arm,hip,knee,ankle};
  });
  const shadow=new Batch();
  shadow.disc(0,.024,.008,.63,.60,p.shadow);
  const group=shadow.finish('Walking visitor');
  group.add(body);group.visible=false;
  group.traverse(o=>{if(o instanceof Mesh){o.userData.walker=true;o.castShadow=false;}});

  let phase=0,weight=0;
  function place(pose:Pose,yaw:number,cm:number){
    group.position.set(pose.x,pose.h,-pose.y);
    group.rotation.y=yaw;group.scale.setScalar(cm/160);
  }
  function advance(distance:number,dt:number){
    if(!distance&&!weight)return false;
    phase+=distance*Math.PI*2/(1.16*group.scale.x);
    weight=MathUtils.clamp(weight+(distance?1:-1)*dt*7,0,1);
    const swing=.38*Math.sin(phase)*weight;
    // Shorten the standing leg's vertical reach without lifting its sole off the tread.
    body.position.y=.72*(Math.cos(swing)-1);
    for(const {side,arm,hip,knee,ankle} of limbs){
      const bend=.86*Math.max(0,side*Math.cos(phase))*weight;
      hip.rotation.x=side*swing+bend/2;knee.rotation.x=-bend;
      ankle.rotation.x=-hip.rotation.x+bend;
      arm.rotation.x=-side*swing*.84;
    }
    return weight>0;
  }
  return {group,place,advance};
}

// The walker, not the chase camera, owns the plan position. Retract the boom
// against the furnished scene and return to eye level if there is no room.
export function walkCamera(camera:PerspectiveCamera,pose:Pose,eye:number,yaw:number,pitch:number,cm:number,picker?:Picker){
  camera.position.set(pose.x,eye,-pose.y);
  camera.rotation.set(pitch,yaw,0,'YXZ');
  if(!picker)return false;
  const height=cm/100,tilt=MathUtils.clamp(pitch*.7-.18,-1.08,.32);
  const length=height*MathUtils.clamp(.84/Math.tan(MathUtils.degToRad(camera.fov/2)),1.03,1.56);
  const back=length*Math.cos(tilt),right=.18*height*Math.min(1,camera.aspect);
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const boom=new Vector3(s*back+c*right,-length*Math.sin(tilt)-.10*height,c*back-s*right);
  const reach=boom.length();
  boom.normalize();
  const hit=picker.cast(camera.position,boom,camera,0,reach+.14);
  const distance=hit?camera.position.distanceTo(hit.point)-.14:reach;
  if(distance<.28*height)return false;
  camera.position.addScaledVector(boom,distance);
  camera.rotation.x=tilt;
  return true;
}
