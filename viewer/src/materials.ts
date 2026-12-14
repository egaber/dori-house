import * as T from 'three';
import type { Assets } from './assets';

export function random(seed: number) {
  let v=seed>>>0;
  return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296;};
}
function surface(size:number) {
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');if(!g)throw new Error('Canvas 2D textures are not available in this browser.');
  return {c,g};
}
function texture(c:HTMLCanvasElement,metres:number) {
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/metres);t.anisotropy=4;return t;
}
function aggregate(style:'stone'|'plaster'|'linen'|'grass'|'water'|'pavers') {
  const n=512,{c,g}=surface(n),image=g.createImageData(n,n),p=image.data,r=random(318+style.length);
  const base={stone:[197,183,160],plaster:[237,230,215],linen:[231,224,210],grass:[106,124,75],water:[62,130,133],pavers:[196,183,160]}[style];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*2*Math.PI,v=y/n*2*Math.PI,j=(y*n+x)*4;
    let m=(r()-.5)*(style==='grass'?25:7);
    if(style==='stone'||style==='pavers'){
      const layer=v+.11*Math.sin(u)+.045*Math.sin(u*4+v)+.03*Math.sin(u*9-v*2);
      m+=3.8*Math.sin(5*layer)+2*Math.sin(19*layer)+2.2*Math.sin(41*layer)+1.2*Math.sin(98*layer);
      if(r()>.986)m-=8+r()*12;
      if(style==='pavers'&&(x%256<2||y%128<2))m-=24;
    }else if(style==='linen')m+=(x%4===0?-12:0)+(y%3===0?-9:0)+Math.sin(u*8+v*5)*3;
    else if(style==='water')m+=6*Math.sin(12*u+2*Math.cos(v*5))+9*Math.pow(Math.max(0,Math.sin(v*18+2*Math.cos(u*6))),8);
    else m+=3*Math.sin(u*2+Math.sin(v)*2)+2*Math.cos(u+v*3);
    p[j]=base[0]+m;p[j+1]=base[1]+m;p[j+2]=base[2]+m;p[j+3]=255;
  }
  g.putImageData(image,0,0);return texture(c,({linen:.34,plaster:1.8,pavers:2.4,water:3,grass:2,stone:1.7})[style]);
}
function printTexture(index:number) {
  const {c,g}=surface(512);
  const colors=index%2?['#e9dfc9','#ad7859','#313d37','#898b68','#c1ab88']:['#ece0c8','#ae684b','#434c45','#708276','#b6a48b'];
  g.fillStyle=colors[0];g.fillRect(0,0,512,512);
  g.fillStyle=colors[1];g.beginPath();g.arc(index%2?163:344,162,70,0,2*Math.PI);g.fill();
  for(let k=0;k<3;k++){
    g.fillStyle=colors[4-k];g.beginPath();g.moveTo(0,260+67*k);
    g.bezierCurveTo(160,170+k*63,275,330+k*35,512,218+k*78);g.lineTo(512,512);g.lineTo(0,512);g.fill();
  }
  g.strokeStyle=colors[0];g.lineWidth=1.6;
  for(let k=0;k<13;k++){g.beginPath();g.moveTo(0,330+k*8);g.bezierCurveTo(138,294+k*7,203,470+k*6,435,383+k*9);g.stroke();}
  const r=random(773);g.fillStyle='rgba(53,42,29,.10)';for(let k=0;k<10000;k++)g.fillRect(r()*512,r()*512,1,1);
  const t=texture(c,1);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t;
}
function shadowTexture() {
  const {c,g}=surface(96), grad=g.createRadialGradient(48,48,1,48,48,47);
  grad.addColorStop(0,'rgba(40,26,10,.58)');grad.addColorStop(.52,'rgba(39,29,18,.38)');grad.addColorStop(1,'rgba(39,29,18,0)');
  g.fillStyle=grad;g.fillRect(0,0,96,96);return texture(c,1);
}
function caneWeb(){
  const {c,g}=surface(256);
  for(let i=-1;i<4;i++){
    const s=i*128;
    for(const [x,y,X,Y,w] of [[s+15,0,s+15,256,13],[s+39,0,s+39,256,12],[0,s+73,256,s+73,13],[0,s+97,256,s+97,11],[s-128,0,s+128,256,12],[s+256,0,s,256,12]]){
      g.lineWidth=w;g.strokeStyle='#a98255';g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
      g.lineWidth=w*.52;g.strokeStyle='#d5bc8e';g.stroke();
    }
  }
  const t=texture(c,.051);return new T.MeshStandardMaterial({name:'Open cane webbing',map:t,alphaTest:.47,side:T.DoubleSide,roughness:.72});
}
function weaveRug(){
  const {c,g}=surface(512),r=random(315);g.fillStyle='#ccba98';g.fillRect(0,0,512,512);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const x=i*512,y=j*512;g.strokeStyle='#a58c6e';g.lineWidth=7;
    for(const d of [92,111]){g.beginPath();g.moveTo(x+256,y+256-d);g.lineTo(x+256+d*.72,y+256);g.lineTo(x+256,y+256+d);g.lineTo(x+256-d*.72,y+256);g.closePath();g.stroke();}
    g.fillStyle='#ede1c6';g.beginPath();g.moveTo(x+256,y+240);g.lineTo(x+267,y+256);g.lineTo(x+256,y+272);g.lineTo(x+245,y+256);g.fill();
  }
  for(let y=0;y<512;y+=3){g.fillStyle='rgba(82,60,37,.15)';g.fillRect(0,y,512,1);}
  for(let x=0;x<512;x+=3){g.fillStyle='rgba(246,236,211,.26)';g.fillRect(x,0,1,512);}
  for(let n=0;n<15000;n++){g.fillStyle=r()>.5?'rgba(75,63,46,.14)':'rgba(255,244,218,.31)';g.fillRect(r()*512,r()*512,1,1+r()*3);}
  return texture(c,.55);
}
function calibratedScan(source:T.Texture,base:[number,number,number],spread:number,metres:number){
  const {c,g}=surface(512);g.drawImage(source.image,0,0,512,512);
  const im=g.getImageData(0,0,512,512),d=im.data;
  const luma=(j:number)=>.30*d[j]+.59*d[j+1]+.11*d[j+2];
  let sum=0;for(let j=0;j<d.length;j+=4)sum+=luma(j);
  const mean=sum/(d.length/4);
  for(let j=0;j<d.length;j+=4){
    const grain=(luma(j)-mean)*spread;
    for(let k=0;k<3;k++)d[j+k]=base[k]+grain;
  }
  g.putImageData(im,0,0);return texture(c,metres);
}
function braidedRush(){
  const n=512,{c,g}=surface(n),im=g.createImageData(n,n),d=im.data,r=random(125);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=x/n-.50,dy=y/n-.50,v=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    const course=v*143,phase=course+Math.sin(a*Math.max(1,Math.round(v*240)))*.19;
    const f=5*Math.cos(tau(phase))+3*Math.sin(a*Math.max(1,Math.round(v*360))+course*2)+(r()-.5)*16;
    const j=(y*n+x)*4;d[j]=172+f;d[j+1]=149+f;d[j+2]=117+f;d[j+3]=255;
  }
  g.putImageData(im,0,0);const t=texture(c,1);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t;
}
const tau=(v:number)=>Math.PI*2*v;
// A high-resolution strip for the back of the firebox. Domain-warped noise
// gives each flame a different height, hot core and soft trailing edge.
function fireRibbon(){
  const w=1024,h=256,{c,g}=surface(w),r=random(408);
  c.height=h;
  const im=g.createImageData(w,h),data=im.data,grid=Float32Array.from({length:16384},r);
  function noise(x:number,y:number){
    const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y;
    const row=(k:number)=>grid[(k&127)*128+(X&127)]*(1-u)+grid[(k&127)*128+((X+1)&127)]*u;
    return row(Y)*(1-v)+row(Y+1)*v;
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const v=1-j/h,u=i/w,q=(j*w+i)*4;
    const x=u*22+(noise(16*u,4*v)-.5)*v*3+.20*noise(65*u,v*8)+.06*noise(156*u,v*20);
    const f=noise(x,1.7*v)*.60+noise(x*3,v*5)*.26+noise(x*8,v*9)*.10+r()*.04;
    const heat=Math.max(0,(f-.13-v*.71)*2.1)*Math.min(1,u*28,(1-u)*28);
    data[q]=Math.min(255,heat*454);data[q+1]=Math.min(230,heat**1.6*171);data[q+2]=Math.min(154,heat**3*48);data[q+3]=255;
  }
  g.putImageData(im,0,0);
  const map=texture(c,1);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  return new T.MeshStandardMaterial({name:'Ribbon flame',map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:2.35,roughness:1});
}
function halo(){
  const {c,g}=surface(128),grad=g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(255,191,127,.38)');grad.addColorStop(.34,'rgba(255,186,119,.10)');grad.addColorStop(1,'rgba(255,172,101,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
  return new T.MeshBasicMaterial({map:texture(c,1),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
}
export const railFinishes={black:0x202225,white:0xfaf9f6};
export type RailFinish=keyof typeof railFinishes;

export function palette(assets:Assets,rail:RailFinish='black'){
  const oak=assets.joinery, boards=assets.wood, stone=aggregate('stone'),plaster=aggregate('plaster'),linen=assets.cloth,pave=assets.tile,water=aggregate('water');
  const mat=(color:T.ColorRepresentation,roughness=.75,metalness=0, map?:T.Texture,bump=0)=>new T.MeshStandardMaterial({color,roughness,metalness,...(map?{map,...(bump?{bumpMap:map,bumpScale:bump}:{})}:{})});
  const glow=new T.MeshStandardMaterial({name:'Warm diffuser',color:0xfff2dd,roughness:.58,emissive:0xffc188,emissiveIntensity:2.4});
  const whiteLinen=new T.MeshPhysicalMaterial({name:'Chalk white washed linen',color:0xf9f8f5,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.52,.52),roughness:.86,sheen:.56,sheenColor:0xfff8ec,sheenRoughness:.88});
  const lacquer=new T.MeshPhysicalMaterial({name:'Porcelain white satin lacquer',color:0xf4f3ef,roughness:.39,clearcoat:.32,clearcoatRoughness:.30,ior:1.48});
  const travertine=new T.MeshPhysicalMaterial({name:'Honed warm limestone',color:0xfffcf4,map:assets.honedStone,roughnessMap:assets.stoneR,roughness:.74,clearcoat:.18,clearcoatRoughness:.34});
  const rugMap=weaveRug();
  const smokedQuartz=new T.MeshPhysicalMaterial({name:'Graphite honed ceramic',map:calibratedScan(assets.honedStone,[66,69,67],.22,1.34),roughness:.49,bumpMap:assets.honedStone,bumpScale:.0012,clearcoat:.13,clearcoatRoughness:.35});
  const paleQuartz=new T.MeshPhysicalMaterial({name:'Milk quartz',color:0xfaf9f6,roughness:.34,roughnessMap:assets.stoneR,clearcoat:.21,clearcoatRoughness:.31});
  const brushedOak=mat(0xfff8ea,.51,0,calibratedScan(oak,[183,143,95],.58,1.48),.0025);brushedOak.name='Clear-oiled rift oak';
  const grain=calibratedScan(oak,[188,137,82],.73,1.56);
  grain.rotation=Math.PI/2;grain.anisotropy=8;
  const stairOak=mat(0xfffaf3,.47,0,grain,.0018);stairOak.name='Oiled oak treads and risers';
  const stairRail=mat(railFinishes[rail],.42,.16);stairRail.name='Powder-coated stair mesh and frame';
  const sage=new T.MeshPhysicalMaterial({name:'Oyster satin',color:0xe4dfd6,roughness:.42,clearcoat:.18,clearcoatRoughness:.38});
  const pine=new T.MeshPhysicalMaterial({name:'Putty lacquer',color:0xd8d1c7,roughness:.43,clearcoat:.18,clearcoatRoughness:.40});
  const gunmetal=mat(0x424746,.30,.55);gunmetal.name='Brushed graphite appliance steel';
  const inset=lacquer.clone();inset.color.set(0xefeee8);inset.roughness=.45;inset.name='Soft white recessed panel';
  const smokedGlass=new T.MeshPhysicalMaterial({name:'Tinted appliance glass',color:0x4e5752,roughness:.12,metalness:.15,clearcoat:.90,clearcoatRoughness:.10,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide});
  return {
    stairOak,stairRail,
    charredOak:mat(0xffffff,.42,.05,calibratedScan(oak,[49,46,42],.21,1.55),.0014),
    flame:fireRibbon(),ember:new T.MeshStandardMaterial({color:0x782a13,emissive:0xff5016,emissiveIntensity:1.7}),
    television:new T.MeshPhysicalMaterial({name:'Graphite display glass',color:0x101518,roughness:.19,metalness:.27,clearcoat:.42,clearcoatRoughness:.12}),
    halo:halo(),led:new T.MeshStandardMaterial({name:'Opal LED',color:0xfff5e9,emissive:0xffd8ab,emissiveIntensity:5.5}),
    brass:mat(0xe2bc78,.32,.74),
    smokedQuartz,paleQuartz,brushedOak,sage,pine,gunmetal,inset,smokedGlass,braid:mat(0xfff7e9,.95,0,braidedRush(),.008),
    whiteLinen,lacquer,travertine,throwFlax:new T.MeshStandardMaterial({color:0xc2b39e,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.48,.48),roughness:.90,side:T.DoubleSide}),cane:caneWeb(),rush:mat(0xc3a77f,.76),edge:mat(0xc3c0b9,.65),ash:mat(0xdac29b,.55),jute:mat(0xffffff,.93,0,rugMap,.005),
    oakFloor:new T.MeshPhysicalMaterial({map:boards,normalMap:assets.woodN,normalScale:new T.Vector2(.48,.48),roughnessMap:assets.woodR,roughness:.85,clearcoat:.15,clearcoatRoughness:.48}),oak:mat(0xf8e8d1,.54,0,oak,.004),walnut:mat(0xa28671,.51,0,oak,.004),
    plaster:mat(0xfffcf4,.86,0,plaster,.012),trim:mat(0xe4ddca,.63),roof:mat(0xede9df,.93),
    concrete:mat(0xb7b7ad,.89,0,plaster,.012),stone:mat(0xfffaf0,.46,0,stone,.01),
    limestone:mat(0xeee9e2,.58,0,pave,.012),pavers:mat(0xe1dfd3,.82,0,pave,.018),
    counter:travertine,coal:mat(0x332f2b,.54,.24),black:mat(0x25282a,.37,.45),
    bronze:mat(0xaa8154,.33,.68),chrome:mat(0xd0cec6,.21,.83),steel:mat(0x716f65,.38,.77),
    white:mat(0xf3efe7,.42),porcelain:mat(0xf1f0e7,.23,.04),screen:mat(0x141d20,.19,.40),
    ivory:mat(0xfff9ea,.94,0,linen,.016),oat:mat(0xd1bb93,.94,0,linen,.014),olive:mat(0x839076,.90,0,linen,.016),
    clay:mat(0xb36f51,.91,0,linen,.014),teal:mat(0x667975,.9,0,linen,.012),
    rug:mat(0xc5ac87,.98,0,linen,.022),binding:mat(0x9b8669,.95,0,linen),
    ceramic:mat(0xc4a186,.66),chalk:mat(0xe8ddc8,.68),terracotta:mat(0xad6d50,.79),
    leaf:mat(0x596843,.95),leafLight:mat(0x85916c,.97),leafDark:mat(0x3c5338,.93), bark:mat(0x827665,.95,0,oak),
    grass:mat(0xffffff,.99,0,assets.lawn,.026),water:mat(0xc9f0e9,.12,.43,water,.042),
    glass:new T.MeshPhysicalMaterial({name:'Clear architectural glazing',color:0xe9f3f0,roughness:.065,ior:1.52,clearcoat:1,clearcoatRoughness:.035,transparent:true,opacity:.095,depthWrite:false,side:T.DoubleSide}),
    mirror:mat(0xf4f2ee,.045,.995),glow,
    art1:mat(0xffffff,.95,0,printTexture(0)),art2:mat(0xffffff,.95,0,printTexture(1)),
    shadow:new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.44,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}),
  };
}
export type Palette=ReturnType<typeof palette>;
