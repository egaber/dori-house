import * as T from 'three';
import type { Assets } from './assets';
import type { GlassStyle } from './edits';

export function privacyGlass(style:Exclude<GlassStyle,'clear'>){
  const reeded=style==='reeded';
  const glass=new T.MeshPhysicalMaterial({
    name:reeded?'Reeded architectural glazing':'Frosted architectural glazing',
    transmission:reeded?.96:.90,roughness:reeded?.31:.68,ior:1.52,
    transparent:true,thickness:reeded?.38:.1,clearcoat:.18,clearcoatRoughness:.24,
  });
  glass.userData.glazing=style;
  if(reeded){
    // Box UVs are in metres along the wall. A cylindrical flute deflects
    // rays horizontally; mipmaps average its normal at a distance.
    const n=128,profile=new Uint8Array(n*4);
    for(let j=0;j<n;j++){
      const x=((j+.5)/n*2-1)*.84;
      profile.set([Math.round(127.5*(x+1)),128,Math.round(127.5*(Math.sqrt(1-x*x)+1)),255],j*4);
    }
    const ribs=new T.DataTexture(profile,n,1);
    ribs.wrapS=ribs.wrapT=T.RepeatWrapping;ribs.repeat.set(32,1);
    ribs.generateMipmaps=true;ribs.minFilter=T.LinearMipmapLinearFilter;ribs.magFilter=T.LinearFilter;
    ribs.needsUpdate=true;glass.normalMap=ribs;
  }
  return glass;
}

export function paneGlass(p:Pick<Palette,'windowGlass'|'reeded'|'frosted'>,style?:GlassStyle){
  return style==='reeded'||style==='frosted'?p[style]:p.windowGlass;
}

export function random(seed: number) {
  let v=seed>>>0;
  return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296;};
}
export function surface(size:number) {
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d');if(!g)throw new Error('Canvas 2D textures are not available in this browser.');
  return {c,g};
}
export function texture(c:HTMLCanvasElement,metres:number) {
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/metres);t.anisotropy=4;return t;
}
function herringbone(source:T.Texture){
  const {c,g}=surface(1024),r=random(417),unit=64,length=4,image=source.image as HTMLImageElement;
  const board=(x:number,y:number,vertical:boolean)=>{
    g.save();g.translate(x*unit,y*unit);if(vertical){g.translate(unit,0);g.rotate(Math.PI/2);}
    g.drawImage(image,r()*image.width*.55,r()*image.height*.55,image.width*.40,image.height*.12,0,0,length*unit,unit);
    g.fillStyle=`rgba(60,40,20,${.03+r()*.13})`;g.fillRect(0,0,length*unit,unit);
    g.strokeStyle='rgba(72,49,28,.46)';g.lineWidth=1.5;g.strokeRect(0,0,length*unit,unit);g.restore();
  };
  for(let row=-16;row<32;row++)for(let k=-5;k<9;k++){
    board(8*k-row,row,false);
    board(row,8*k-row+length,true);
  }
  const t=texture(c,1.92);t.rotation=Math.PI/4;return t;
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
// Warp a periodic mineral field at several scales so grey veins split, fade
// and cross the mitre without a painted line or a texture seam.
function veinedMarble(){
  const size=1024,{c,g}=surface(size),im=g.createImageData(size,size),r=random(928);
  const grid=Float32Array.from({length:256*256},()=>r()-.5);
  const smooth=(x:number)=>x*x*(3-2*x);
  function field(u:number,v:number,n:number){
    const x=u*n,y=v*n,X=Math.floor(x),Y=Math.floor(y),s=smooth(x-X),t=smooth(y-Y);
    const row=(k:number)=>grid[(k&(n-1))*256+(X&(n-1))]*(1-s)+grid[(k&(n-1))*256+((X+1)&(n-1))]*s;
    return row(Y)*(1-t)+row(Y+1)*t;
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,q=(j*size+i)*4;
    const bed=field(u,v,4),mist=field(v,u,8),cloud=field(u,v,16);
    const ripple=.26*bed+.09*mist+.044*cloud+.024*field(u,v,32)+.012*field(v,u,64)+.006*field(u,v,128)+.003*field(v,u,256);
    const x=3*u+2*v+3*ripple,branch=u-v+1.8*ripple+.28*mist;
    const ridge=(a:number)=>Math.abs(a-Math.round(a));
    const a=ridge(x),b=ridge(x+.44*bed+.08*cloud),f=ridge(branch);
    const ink=(.66+mist)*(77*Math.exp(-a*88)+38*Math.exp(-a*12)+44*Math.exp(-b*120))
      +(.49-bed)*44*Math.exp(-f*102);
    const white=248+bed*9+cloud*8+5*(r()-.5)-ink;
    im.data[q]=white;im.data[q+1]=white+.023*ink;im.data[q+2]=white-1+.065*ink;im.data[q+3]=255;
  }
  g.putImageData(im,0,0);return texture(c,3.8);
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
function beddingMap(plaid:boolean){
  const n=256,{c,g}=surface(n),im=g.createImageData(n,n),r=random(41);
  const stripe=(i:number)=>Math.abs(i-128)<29?34:i<4||Math.abs(i-47)<2||Math.abs(i-209)<2?60:0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const seam=Math.max(Math.cos(tau((i+j)/64)),Math.cos(tau((i-j)/64)));
    const twill=7*Math.sin(tau((i+(i<128?j:-j))/8));
    const tone=(plaid?202-stripe(i)-stripe(j)+twill:251-22*Math.max(0,seam)**9)+(r()-.5)*15;
    const q=(j*n+i)*4;
    im.data[q]=tone;im.data[q+1]=tone-1;im.data[q+2]=tone-(plaid?4:2);im.data[q+3]=255;
  }
  g.putImageData(im,0,0);return texture(c,plaid?.23:.21);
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
function halo(linear=false){
  const {c,g}=surface(128),grad=linear?g.createLinearGradient(0,64,0,128):g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(255,191,127,.38)');grad.addColorStop(.34,'rgba(255,186,119,.10)');grad.addColorStop(1,'rgba(255,172,101,0)');
  g.fillStyle=grad;
  if(linear){
    g.fillRect(0,64,128,64);g.translate(0,128);g.scale(1,-1);g.fillRect(0,64,128,64);
  }else g.fillRect(0,0,128,128);
  return new T.MeshBasicMaterial({map:texture(c,1),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
}
export const railFinishes={black:'#202225',white:'#faf9f6'} as const;
export type RailFinish=keyof typeof railFinishes|`#${string}`;
export const railColor=(rail:RailFinish)=>rail==='black'||rail==='white'?railFinishes[rail]:rail;

// Sample the same metre-space UVs as the normal map. Deep joints recede
// into the wall, never out through the screen or the firebox trim.
function stoneRecess(image:HTMLImageElement,map:T.Texture){
  const n=image.width,{g}=surface(n);
  g.drawImage(image,0,0);
  const pixels=g.getImageData(0,0,n,n).data;
  const wrap=(v:number)=>Math.floor((v-Math.floor(v))*n);
  return (x:number,z:number)=>.026*pixels[4*(wrap(-z*map.repeat.y)*n+wrap(x*map.repeat.x))]/255;
}

export function palette(assets:Assets,rail:RailFinish='black'){
  const oak=assets.joinery, boards=assets.wood, stone=aggregate('stone'),plaster=aggregate('plaster'),linen=assets.cloth,pave=assets.tile,water=aggregate('water');
  const mat=(color:T.ColorRepresentation,roughness=.75,metalness=0, map?:T.Texture,bump=0)=>new T.MeshStandardMaterial({color,roughness,metalness,...(map?{map,...(bump?{bumpMap:map,bumpScale:bump}:{})}:{})});
  const pavers=mat(0xe1dfd3,.82,0,pave,.018);
  // Pool meshes carry a colour attribute: the shallow treads are the same water, brighter.
  const poolWater=mat(0xc9f0e9,.12,.43,water,.042);poolWater.vertexColors=true;
  const glow=new T.MeshStandardMaterial({name:'Warm diffuser',color:0xfff2dd,roughness:.58,emissive:0xffc188,emissiveIntensity:2.4});
  const opal=glow.clone();opal.name='Frosted opal glass';opal.emissiveIntensity=.95;opal.roughness=.28;
  const whiteLinen=new T.MeshPhysicalMaterial({name:'Chalk white washed linen',color:0xf9f8f5,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.52,.52),roughness:.86,sheen:.56,sheenColor:0xfff8ec,sheenRoughness:.88});
  const curtain=whiteLinen.clone();curtain.side=T.DoubleSide;curtain.name='White pleated curtains';
  const quilt=whiteLinen.clone(),plaid=whiteLinen.clone();
  quilt.name='White diamond quilt';quilt.map=beddingMap(false);
  plaid.name='Grey checked throw';plaid.map=beddingMap(true);
  quilt.side=plaid.side=T.DoubleSide;
  const pearlGrey=whiteLinen.clone(),rose=whiteLinen.clone();
  pearlGrey.name='Pearl grey upholstery';pearlGrey.map=calibratedScan(assets.flax,[171,167,163],.63,.34);pearlGrey.sheen=.22;
  rose.name='Dusty rose linen';rose.map=calibratedScan(assets.flax,[215,148,142],.82,.34);rose.sheen=.28;
  const lacquer=new T.MeshPhysicalMaterial({name:'Porcelain white satin lacquer',color:0xf4f3ef,roughness:.39,clearcoat:.32,clearcoatRoughness:.30,ior:1.48});
  const travertine=new T.MeshPhysicalMaterial({name:'Honed warm limestone',color:0xfffcf4,map:assets.honedStone,roughnessMap:assets.stoneR,roughness:.74,clearcoat:.18,clearcoatRoughness:.34});
  const fieldstone=new T.MeshStandardMaterial({name:'Split natural fieldstone',map:assets.rock,normalMap:assets.rockN,normalScale:new T.Vector2(.64,.64),roughness:.92});
  const exposedConcrete=new T.MeshStandardMaterial({name:'Board-formed exposed concrete',map:assets.cast,normalMap:assets.castN,roughness:.87});
  const rugMap=weaveRug();
  const smokedQuartz=new T.MeshPhysicalMaterial({name:'Graphite honed ceramic',map:calibratedScan(assets.honedStone,[66,69,67],.22,1.34),roughness:.49,bumpMap:assets.honedStone,bumpScale:.0012,clearcoat:.13,clearcoatRoughness:.35});
  const paleQuartz=new T.MeshPhysicalMaterial({name:'Milk quartz',color:0xfaf9f6,roughness:.34,roughnessMap:assets.stoneR,clearcoat:.21,clearcoatRoughness:.31});
  const marble=new T.MeshPhysicalMaterial({name:'White marble with grey veins',map:veinedMarble(),roughness:.29,roughnessMap:assets.stoneR,clearcoat:.28,clearcoatRoughness:.23});
  const gold=mat(0xf9b843,.245,.78);gold.name='Satin gold mixer';
  const brushedOak=mat(0xfff8ea,.51,0,calibratedScan(oak,[183,143,95],.58,1.48),.0025);brushedOak.name='Clear-oiled rift oak';
  const litOak=brushedOak.clone();litOak.emissive.set(0xffcf92);litOak.emissiveMap=brushedOak.map;litOak.emissiveIntensity=.54;
  const stoolOak=mat(0xffffff,.46,0,calibratedScan(oak,[181,132,85],.74,.94),.0012);stoolOak.name='Honey oak stool';
  const blondeOak=mat(0xffffff,.52,0,calibratedScan(oak,[210,176,133],.55,.93),.0012);blondeOak.name='Blonde oak armchair frame';
  const sand=new T.MeshPhysicalMaterial({name:'Sand upholstery',color:0xdbbea5,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.50,.50),roughness:.84,sheen:.31,sheenColor:0xffeee0,sheenRoughness:.85});
  const sling=new T.MeshPhysicalMaterial({name:'Taupe sling',color:0x9e8c79,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.24,.24),roughness:.68,sheen:.17,sheenColor:0xf1e4da,sheenRoughness:.78});
  const grain=calibratedScan(oak,[188,137,82],.73,1.56);
  grain.rotation=Math.PI/2;grain.anisotropy=8;
  const stairOak=mat(0xfffaf3,.47,0,grain,.0018);stairOak.name='Oiled oak treads and risers';
  const stairRail=mat(railColor(rail),.42,.16);stairRail.name='Powder-coated stair metalwork';
  const whiteTimber=mat(0xffffff,.63,0,calibratedScan(oak,[239,237,231],.26,1.55),.0014);
  whiteTimber.name='Whitewashed timber';
  const glassEdge=new T.MeshPhysicalMaterial({name:'Polished laminated glass edge',color:0x658b83,roughness:.17,clearcoat:.9,transparent:true,opacity:.65,depthWrite:false});
  const sage=new T.MeshPhysicalMaterial({name:'Oyster satin',color:0xe4dfd6,roughness:.42,clearcoat:.18,clearcoatRoughness:.38});
  const pine=new T.MeshPhysicalMaterial({name:'Putty lacquer',color:0xd8d1c7,roughness:.43,clearcoat:.18,clearcoatRoughness:.40});
  const gunmetal=mat(0x424746,.30,.55);gunmetal.name='Brushed graphite appliance steel';
  const inset=lacquer.clone();inset.color.set(0xefeee8);inset.roughness=.45;inset.name='Soft white recessed panel';
  const smokedGlass=new T.MeshPhysicalMaterial({name:'Tinted appliance glass',color:0x4e5752,roughness:.12,metalness:.15,clearcoat:.90,clearcoatRoughness:.10,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide});
  return {
    whiteTimber,firedClay:mat(0xbb6141,.86,0,plaster,.002),sunClay:mat(0xc97550,.87,0,plaster,.002),deepClay:mat(0x994933,.9,0,plaster,.002),
    stairOak,stairRail,glassEdge,stoolOak,blondeOak,sand,sling,opal,marble,gold,litOak,quilt,plaid,pearlGrey,rose,
    fieldstone,stoneDepth:stoneRecess(assets.depth,assets.rock),exposedConcrete,
    charredOak:mat(0xffffff,.42,.05,calibratedScan(oak,[49,46,42],.21,1.55),.0014),
    flame:fireRibbon(),ember:new T.MeshStandardMaterial({color:0x782a13,emissive:0xff5016,emissiveIntensity:1.7}),
    television:new T.MeshPhysicalMaterial({name:'Graphite display glass',color:0x101518,roughness:.19,metalness:.27,clearcoat:.42,clearcoatRoughness:.12}),
    curtain,halo:halo(),coveGlow:halo(true),led:new T.MeshStandardMaterial({name:'Opal LED',color:0xfff5e9,emissive:0xffd8ab,emissiveIntensity:5.5}),
    brass:mat(0xe2bc78,.32,.74),
    smokedQuartz,paleQuartz,brushedOak,sage,pine,gunmetal,inset,smokedGlass,braid:mat(0xfff7e9,.95,0,braidedRush(),.008),
    whiteLinen,lacquer,travertine,throwFlax:new T.MeshStandardMaterial({color:0xc2b39e,map:assets.flax,normalMap:assets.flaxN,normalScale:new T.Vector2(.48,.48),roughness:.90,side:T.DoubleSide}),cane:caneWeb(),rush:mat(0xc3a77f,.76),edge:mat(0xc3c0b9,.65),ash:mat(0xdac29b,.55),jute:mat(0xffffff,.93,0,rugMap,.005),
    herringbone:new T.MeshPhysicalMaterial({name:'Oak herringbone parquet',map:herringbone(boards),roughness:.80,clearcoat:.15,clearcoatRoughness:.48}),
    oakFloor:new T.MeshPhysicalMaterial({map:boards,normalMap:assets.woodN,normalScale:new T.Vector2(.48,.48),roughnessMap:assets.woodR,roughness:.85,clearcoat:.15,clearcoatRoughness:.48}),oak:mat(0xf8e8d1,.54,0,oak,.004),walnut:mat(0xa28671,.51,0,oak,.004),
    plaster:mat(0xfffcf4,.86,0,plaster,.012),trim:mat(0xe4ddca,.63),roof:mat(0xede9df,.93),
    concrete:mat(0xb7b7ad,.89,0,plaster,.012),stone:mat(0xfffaf0,.46,0,stone,.01),
    limestone:mat(0xeee9e2,.58,0,pave,.012),pavers,roofPaving:pavers.clone(),
    counter:travertine,coal:mat(0x332f2b,.54,.24),black:mat(0x25282a,.37,.45),
    bronze:mat(0xaa8154,.33,.68),chrome:mat(0xd0cec6,.21,.83),steel:mat(0x716f65,.38,.77),
    white:mat(0xf3efe7,.42),porcelain:mat(0xf1f0e7,.23,.04),screen:mat(0x141d20,.19,.40),
    ivory:mat(0xfff9ea,.94,0,linen,.016),oat:mat(0xd1bb93,.94,0,linen,.014),olive:mat(0x839076,.90,0,linen,.016),
    clay:mat(0xb36f51,.91,0,linen,.014),teal:mat(0x667975,.9,0,linen,.012),
    rug:mat(0xc5ac87,.98,0,linen,.022),binding:mat(0x9b8669,.95,0,linen),
    ceramic:mat(0xc4a186,.66),chalk:mat(0xe8ddc8,.68),terracotta:mat(0xad6d50,.79),
    leaf:mat(0x596843,.95),leafLight:mat(0x85916c,.97),leafDark:mat(0x3c5338,.93), bark:mat(0x827665,.95,0,oak),
    grass:mat(0xffffff,.99,0,assets.lawn,.026),water:poolWater,
    // Window panes are closed solids. Blend only the first interface so two
    // sunlit diffuse faces do not put a white veil across the view.
    windowGlass:new T.MeshPhysicalMaterial({name:'Clear architectural glazing',color:0xa2b8bf,metalness:.66,roughness:.06,ior:1.52,clearcoat:1,clearcoatRoughness:.035,transparent:true,opacity:.063,depthWrite:false}),
    frosted:privacyGlass('frosted'),reeded:privacyGlass('reeded'),
    glass:new T.MeshPhysicalMaterial({name:'Clear architectural glazing',color:0xe9f3f0,roughness:.065,ior:1.52,clearcoat:1,clearcoatRoughness:.035,transparent:true,opacity:.095,depthWrite:false,side:T.DoubleSide}),
    mirror:mat(0xf4f2ee,.045,.995),glow,
    art1:mat(0xffffff,.95,0,printTexture(0)),art2:mat(0xffffff,.95,0,printTexture(1)),
    shadow:new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.44,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}),
  };
}
export type Palette=ReturnType<typeof palette>;
