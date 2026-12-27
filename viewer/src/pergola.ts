import { Color,DoubleSide,Mesh } from 'three';
import { Batch } from './batch';
import { railColor,type Palette } from './materials';
import { pergolaLayout,type PergolaColor,type PergolaDesign,type PergolaMaterial } from './pergolaDesign';

type Surface=PergolaMaterial|'fabric';
const natural={aluminum:'#979d9e',oak:'#b78f5f',fabric:'#f9f8f5'} as const;
export const pergolaColor=(material:Surface,finish:PergolaColor)=>finish==='natural'?natural[material]:railColor(finish);

function surface(p:Palette,material:Surface){
  const m=(material==='oak'?p.brushedOak:material==='fabric'?p.whiteLinen:p.stairRail).clone();
  if(material==='fabric')m.side=DoubleSide;
  if(material==='aluminum'){m.metalness=.46;m.roughness=.37;}
  // Compensate for the base of the calibrated oak map, retaining its grain under a stain.
  const base=new Color(material==='oak'&&m.map?natural.oak:0xffffff);
  function tint(finish:PergolaColor){
    const c=new Color(pergolaColor(material,finish));
    m.color.setRGB(c.r/base.r,c.g/base.g,c.b/base.b);
  }
  return {m,tint};
}

export function buildPergola(p:Palette,d:PergolaDesign,ceiling:number){
  const {bounds:r,width,depth,height,clear,posts,supports}=pergolaLayout(d);
  const b=new Batch(),mid=(r.x+r.X)/2,run=depth-.36;
  const slats=d.pergolaType==='slats',fabric=d.pergolaType==='fabric';
  const frame=surface(p,d.pergolaFrame),roof=surface(p,fabric?'fabric':d.pergolaRoof);
  frame.m.name=`Pergola frame · ${d.pergolaFrame}`;
  roof.m.name=`Pergola roof · ${d.pergolaType}`;
  function colors(design:PergolaDesign){
    frame.tint(design.pergolaFrameColor);
    roof.tint(design.pergolaRoofColor);
  }
  colors(d);
  const beam=slats?.16:.26;
  for(const y of [r.y+.09,r.Y-.09])b.box(mid,y,clear,width,.18,beam,frame.m,.005);
  for(const [j,x] of supports.entries()){
    const post=posts[j];
    b.block(post,0,.045,p.gunmetal);
    b.box(x,r.Y-.09,.045,.13,.13,clear-.045,frame.m,.004);
    b.box(x,r.Y-.09,clear-.036,.132,.132,.009,p.gunmetal);
    b.box(x,(r.y+r.Y)/2,clear+.02,.14,run,beam-.02,frame.m,.004);
    // Suspend the ledger from the slab edge above the full-height glazing.
    b.box(x,r.y+.016,ceiling+.025,.16,.032,.115,frame.m,.004);
    const hanger=ceiling+.065-clear-beam;
    if(hanger>0)b.box(x,r.y+.022,clear+beam,.065,.044,hanger,frame.m,.003);
  }
  // A deep terrace needs a purlin halfway between the wall rail and the posts.
  if(depth>3.5)b.box(mid,(r.y+r.Y)/2,clear+.03,width-.02,.09,slats?beam-.03:beam-.12,frame.m,.004);
  if(slats){
    const size=.07,pitch=size+d.pergolaGap/100,count=1+Math.floor((width-size)/pitch);
    for(let j=0;j<count;j++)
      b.box(mid+(j-(count-1)/2)*pitch,(r.y+r.Y)/2+.025,height-.10,size,depth-.05,.10,roof.m,.003);
  }else for(let bay=1;bay<supports.length;bay++){
    const left=supports[bay-1]+.07,right=supports[bay]-.07,span=right-left;
    if(fabric){
      const folds=Math.ceil(run/.50),extension=d.pergolaExtension/100;
      const pitch=(.18+(run-.18)*extension)/folds,sag=.18-.12*extension;
      for(let j=0;j<folds;j++){
        const y=r.y+.18+j*pitch;
        b.surface(2,10,(u,v)=>[left+span*u,y+pitch*v,height-.047-sag*Math.sin(Math.PI*v)],roof.m,span,.50);
        b.box((left+right)/2,y+pitch-.014,height-.073,span,.028,.026,frame.m,.003);
      }
    }else{
      const angle=d.pergolaAngle*Math.PI/180,count=Math.ceil(run/.16),pitch=run/count;
      const dy=(pitch/2-.001)*Math.cos(angle),dz=(pitch/2-.001)*Math.sin(angle);
      for(let j=0;j<count;j++){
        const x=(left+right)/2,y=r.y+.18+(j+.5)*pitch,z=height-.114;
        b.rod(left,y,z,right,y,z,.009,p.steel);
        b.slope(x,y-dy,z-dz,x,y+dy,z+dz,span-.01,.022,roof.m,.003);
      }
    }
  }
  const group=b.finish('North garden pergola');
  function open(on:boolean){
    for(const mesh of group.children)if(mesh instanceof Mesh&&mesh.material===roof.m)mesh.visible=!on;
  }
  function dispose(){
    group.removeFromParent();
    for(const mesh of group.children)if(mesh instanceof Mesh)mesh.geometry.dispose();
    frame.m.dispose();roof.m.dispose();
  }
  return {group,colors,open,dispose};
}
