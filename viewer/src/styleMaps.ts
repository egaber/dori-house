import { MeshPhysicalMaterial,MeshStandardMaterial,NoColorSpace,type Material,type Texture } from 'three';
import { random,surface,texture } from './materials';
import { stoneMaps,type StoneMaps } from './stoneMaps';
import { describePick,recipeOf,stoneWalls,type StonePick,type StonePicks,type StoneWall } from './stones';
import { selected,type Category,type Sample,type Scope,type Styles } from './designLibrary';

const unit=(v:number)=>v-Math.floor(v);
const edge=(v:number)=>Math.min(v,1-v);
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const wrap=(v:number,n:number)=>((v%n)+n)%n;
function hash(x:number,y:number){
  let a=Math.imul(x,374761393)+Math.imul(y,668265263);
  a=Math.imul(a^(a>>>13),1274126177);
  return ((a^(a>>>16))>>>0)/4294967296;
}

// Periodic value noise keeps the mottling continuous across UV repeats.
function grain(size:number,frequency:number,r:()=>number){
  const n=frequency,grid=Float32Array.from({length:n*n},()=>r()-.5),field=new Float32Array(size*size);
  const blend=(t:number)=>t*t*(3-2*t);
  for(let j=0;j<size;j++){
    const y=j*n/size,Y=Math.floor(y),a=Y*n,b=(Y+1)%n*n,v=blend(y-Y);
    for(let i=0;i<size;i++){
      const x=i*n/size,X=Math.floor(x),z=(X+1)%n,u=blend(x-X);
      field[j*size+i]=(grid[a+X]*(1-u)+grid[a+z]*u)*(1-v)+(grid[b+X]*(1-u)+grid[b+z]*u)*v;
    }
  }
  return field;
}

function repeat(s:Sample){
  const {pattern:k,u,v}=s;
  if(k==='herring'||k==='diagonal'||k==='checker'||k==='lock')return [u*2*Math.SQRT2,u*2*Math.SQRT2];
  if(k==='basket')return [4*u,4*u];
  if(k==='chevron')return [4*u,12*v];
  if(k==='dado'||k==='bead')return [u*Math.ceil(1.4/u),3.4];
  if(k==='hex')return [u*4,u*Math.sqrt(3)*3];
  if(k==='leaves')return [u,v];
  if(k==='cane')return [16*u,16*v];
  if(k==='strata')return [u,6*v];
  if(k==='marble')return u?[u*Math.ceil(2.5/u),v*Math.ceil(2.2/v)]:[3.4,2.3];
  if(k==='terrazzo'&&!u)return [1.2,1.2];
  if(!u)return [2.6,1.8];
  if(k==='weave'||k==='boucle'||k==='hide')return [.29,.29];
  if(k==='veneer'||k==='brushed'||k==='paint')return [1.1,1.7];
  const cols=k==='mixed'?12:k==='flemish'?9:Math.max(1,Math.round(1.85/u));
  const rows=k==='framed'?2:v>1.21?1:2*Math.max(1,Math.round(.92/v));
  return [cols*u,rows*v];
}

const polished=new Set(['marble','tiles','zellige','terrazzo','paint','brushed','hide','padded','lock','seam','glassblock','spandrel']);
const metal=new Set(['seam','lock','perforated','brushed','oxide','wave','expanded']);
const timber=new Set(['veneer','boards','battens','mixed','batten','louvre','lap','rib','plank','chevron','herring','basket','diagonal','versailles','shakes','scallops']);
const textured=new Set(['rubble','ledge','split','brick','flemish','screen','blocks','form','stucco','cast','tooled','strata','gabion','cork','routed']);
const relief=new Set(['split','rubble','ledge','screen','battens','mixed','baguette','seam','rib','framed','dado','bead','batten','louvre','wave','glassblock','gabion','shakes','scallops','padded','expanded','green','routed']);

// A square oak frame surrounds diagonal rails. Alternate which rail goes through
// each crossing so its grain and side joints are continuous over the other one.
function versailles(u:number,v:number,scale:number,seed:number){
  const border=.082,dx=edge(u),dy=edge(v);
  if(dx<border||dy<border){
    const side=dx<border;
    return {across:scale*(side?u:v),distance:scale*Math.min(dx,dy,Math.abs(dx-border),side?1:border-dy),
      tint:hash(side?1:0,Math.round(side?u:v)+seed*10)-.18};
  }
  const n=4/(1-2*border),pitch=scale/(n*Math.SQRT2);
  const a=(u+v-1)*n,b=(v-u)*n,I=Math.round(a),J=Math.round(b);
  const A=Math.abs(a-I),B=Math.abs(b-J),half=.17;
  const first=A<half&&(B>=half||(I+J)%2===0);
  let across:number,distance:number,tint:number;
  if(first||B<half){
    const lane=first?I:J,along=first?b:a,offset=wrap(lane+(first?0:1),2);
    const centre=2*Math.round((along-offset)/2)+offset;
    distance=Math.min(half-(first?A:B),1-half-Math.abs(along-centre));
    across=first?a:b;
    tint=hash(lane+seed*12,centre+(first?17:0));
  }else{
    const i=Math.floor(a),j=Math.floor(b);
    distance=Math.min(A,B)-half;
    across=(i+j)%2?a:b;
    tint=hash(i+seed*12,j+32)+.28;
  }
  return {across:across*pitch,distance:Math.min(distance*pitch,(Math.min(dx,dy)-border)*scale),tint};
}

function foliage(g:CanvasRenderingContext2D,size:number,ink:number){
  g.scale(size,size);
  g.strokeStyle=g.fillStyle=`#${ink.toString(16).padStart(6,'0')}`;
  g.lineWidth=.002;
  // Staggered sprays, including the matching half-sprays on the opposite edges.
  for(let row=-1;row<=3;row++)for(let col=-1;col<=2;col++){
    const seed=hash(wrap(col,2),wrap(row,3));
    g.save();
    g.translate(col*.5+.12+wrap(row,3)*.16,row/3+.17);
    g.rotate((seed-.5)*1.75);
    g.globalAlpha=.68;
    g.beginPath();g.moveTo(0,.16);g.quadraticCurveTo(-.065,0,.04,-.17);g.stroke();
    for(let i=0;i<9;i++){
      const t=i/9,side=i%2?1:-1;
      g.save();
      g.translate(-.13*t*(1-t)+.04*t*t,.16-.32*t);
      g.rotate(side*(.55+unit(i*.61+seed)*.76)+t*.4);
      const length=.077+.067*unit(i*.39+seed);
      g.globalAlpha=.40+.48*unit(i*.73+seed);
      g.beginPath();g.moveTo(0,0);g.bezierCurveTo(.033,-.033,.022,-length*.67,.004,-length);
      g.quadraticCurveTo(-.044,-length*.29,0,0);g.fill();
      g.globalAlpha=.85;g.beginPath();g.moveTo(0,0);g.lineTo(.003,-length*.8);g.stroke();
      g.restore();
    }
    g.restore();
  }
}

// Wrap the same rosettes across opposite edges of the planted wall. The two
// halves of each leaf share a ridge in the bump map and the colour overlay.
function plantRelief(g:CanvasRenderingContext2D,size:number){
  const half=new Path2D(),count=22;
  half.moveTo(0,0);half.bezierCurveTo(.27,.28,.30,.73,0,1);half.closePath();
  for(let row=-2;row<count+2;row++)for(let col=-2;col<count+2;col++){
    const rand=random(7193+wrap(row,count)*count+wrap(col,count));
    const x=(col+rand())/count,y=(row+rand())/count,width=.45+.75*rand();
    for(let i=0;i<10;i++){
      const angle=2.4*i+rand(),length=(1.42-.086*i)*(.72+.52*rand())*size/count;
      const a=Math.sin(angle)*length,b=Math.cos(angle)*length;
      const shade=112+6*i-35*Math.cos(angle)+rand()*34;
      for(const side of [-1,1]){
        const value=Math.round(shade+side*22);
        g.setTransform(side*b*width,side*a*width,-a,b,x*size,y*size);
        g.fillStyle=`rgb(${value} ${value} ${value})`;g.fill(half);
      }
    }
  }
  g.resetTransform();
}

/** Shared by the swatch cards and the metre-space colour and height maps. */
export function sampleSheet(s:Sample,size:number){
  const {pattern:k,u,v,color,accent}=s,[width,height]=repeat(s);
  const paint=surface(size),depth=surface(size),pixels=paint.g.createImageData(size,size),heights=depth.g.createImageData(size,size);
  const cork=k==='cork'||k==='routed';
  const rand=random(k==='marble'?71403^color:71403),cloud=grain(size,5,rand),fine=grain(size,23,rand);
  const dust=grain(size,cork?Math.min(size,Math.round(width/(u>.6?.014:.008))):83,rand);
  const wood=timber.has(k),rough=textured.has(k),turn=k==='herring'||k==='diagonal'||k==='checker'||k==='lock';
  const cols=k==='flemish'?12:turn?k==='herring'?4:2:u?Math.round(width/u):1;
  const rows=turn?Math.round(2*u/v):v?Math.round(height/v):1;
  const brick=k==='brick'||k==='flemish'||k==='screen'||k==='stack';
  const grout=brick?accent??0x916b57:k==='zellige'||k==='star'||k==='hex'?0xc1b7a6:undefined;
  const cell=(a:number,b:number)=>hash(wrap(a,cols),wrap(b,rows));
  const joint=(distance:number,half:number)=>clamp((half-distance)*size/width+0.5);
  const lip=(x:number,row:number)=>{
    const a=x+wrap(row,2)/2;
    return k==='shakes'?cell(Math.floor(a),row)*.012:u*(.5-Math.sqrt(.25-(unit(a)-.5)**2));
  };
  const variation=k==='paint'?2:k==='brushed'?4:k==='lime'||rough?23:12;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const index=j*size+i,base=index*4,x=(i+.5)*width/size,y=(size-j-.5)*height/size;
    const X=turn?(x+y)/Math.SQRT2:x,Y=turn?(y-x)/Math.SQRT2:y;
    const noise=cloud[index],f=fine[index],g=dust[index],grain=rand()-.5;
    let tone=variation*(noise*.43+f*.42+g*.37+grain*(rough?.94:.36)),bump=.63+tone*(rough?.006:.002);
    let a=u?X/u:0,b=v?Y/v:0,ink=color,mix=0,dx=0,dy=0,seam=0;
    if(k==='brick'||k==='split'||k==='blocks'||k==='tooled'||k==='ledge'||k==='plank'||k==='lap'||k==='diagonal'){
      a+=k==='plank'||k==='ledge'?cell(0,Math.floor(b)):wrap(Math.floor(b),2)/2;
    }
    if(k==='flemish'){
      const course=(a+wrap(Math.floor(b),2)*.75)/1.5,p=unit(course);
      a=2*Math.floor(course)+(p<2/3?p*1.5:1+(p-2/3)*3);
    }
    if(k==='padded')b+=wrap(Math.floor(a),2)/2;
    if(k==='chevron')b+=(Math.floor(a)%2?unit(a):1-unit(a))*u/v;
    if(k==='basket'&&(Math.floor(a)+Math.floor(Y/u))%2)[a,b]=[Y/u,X/v];
    if(k==='herring'){
      // Alternate perpendicular planks along diagonal bands, with a butt joint at each end.
      const n=Math.round(u/v),m=X/v,t=Y/v;
      [a,b]=wrap(Math.floor(m)+Math.floor(t),2*n)<n?[(m+Math.floor(t))/n,t]:[(t+Math.floor(m)-n)/n,m];
    }
    if(k==='shakes'||k==='scallops'){
      const row=Math.floor(b)-(unit(b)*v<lip(a,Math.floor(b))?1:0);
      const low=(b-row)*v-lip(a,row),high=(row+1-b)*v+lip(a,row+1);
      a+=wrap(row,2)/2;
      b=row+low/(low+high);
      tone-=48*clamp(1-high/.018)+9*unit(b);
      bump+=.14-.32*unit(b);
    }
    const col=Math.floor(a),row=Math.floor(b),U=unit(a),V=unit(b);
    dx=edge(U)*u;dy=edge(V)*v;
    let seed=u?cell(col,row):0;
    if(wood||k==='form'){
      const horizontal=k==='form'||k==='lap'||k==='louvre'||k==='plank'||k==='basket'||k==='chevron'||k==='herring'||k==='diagonal';
      let across=k==='veneer'?x:horizontal?V*v:U*u;
      if(k==='versailles'){
        const panel=versailles(U,V,u,seed);
        across=panel.across;dx=dy=panel.distance;seed=panel.tint;
      }
      const phase=across*375+f*2.2+noise*4+seed*26;
      const ray=Math.sin(phase+1.2*Math.sin(phase*.13))+.54*Math.sin(2.4*phase)+.4*Math.sin(phase*.37);
      tone+=ray*(k==='form'?2.3:5.6)+(seed-.5)*(k==='form'?12:k==='veneer'?0:25);
      bump+=ray*.026;
      if(k!=='veneer')seam=joint(Math.min(dx,dy),k==='boards'||k==='lap'||k==='shakes'||k==='scallops'?.002:k==='form'||k==='versailles'?.0015:.0008);
      if(k==='battens'||k==='mixed'){
        const channel=joint(dx,u*(k==='mixed'&&col%3===0?.23:.108));
        tone+=col%3===0&&k==='mixed'?8:0;
        tone-=channel*colorScale(color)*.74+14*clamp(1-dx/(u*.26));
        bump-=channel*.52;
      }
      if(k==='rib'){
        const curve=Math.sin(Math.PI*U);
        tone+=12*Math.sin(2*Math.PI*U)-24*(1-curve);bump=curve*.54+.24;
      }
      if(k==='lap'){tone-=18*V**14;bump-=V*.16;}
      if(k==='louvre'){tone-=colorScale(color)*(.63*V**4+.10*V);bump-=.5*V;}
      if(k==='batten'){
        const fillet=joint(dx,.025);
        tone+=fillet*8-clamp(1-Math.abs(dx-.029)/.007)*(U<.5?38:16);
        bump+=fillet*.34;seam=joint(dy,.002);
      }
    }else if(k==='rubble'||k==='hex'||k==='gabion'){
      const ax=x/u,ay=y/(k==='hex'?u*Math.sqrt(3)/2:v),cy=Math.floor(ay);
      let first=10,second=10,tint=0;
      for(let z=cy-1;z<=cy+1;z++)for(let c=Math.floor(ax)-1;c<=Math.floor(ax)+1;c++){
        const q=hash(wrap(c,cols),wrap(z,k==='hex'?6:rows));
        const px=c+(k==='hex'?wrap(z,2)/2:.15+.70*q),py=z+(k==='hex'?0:.16+.68*unit(q*17));
        const d=(ax-px)**2+((ay-py)*(k==='hex'?.866:1))**2;
        if(d<first){second=first;first=d;tint=q;}else if(d<second)second=d;
      }
      const dist=(Math.sqrt(second)-Math.sqrt(first))*u*.5;
      seam=joint(dist,k==='hex'?.0018:.007+g*.009);
      tone+=(tint-.5)*(k==='hex'?13:36);
      if(k==='rubble'){tone-=clamp(1-dist/.032)*16;bump+=tint*.19+g*.17;}
      if(k==='gabion'){
        const wire=Math.min(edge(unit(2*a))*u/2,dy),upright=edge(unit(x/width))*width;
        tone+=66*(tint-.5)+g*38;
        bump+=tint*.26+g*.29;
        if(wire<.002||upright<.02){
          ink=upright<.02?0x34393c:0x535859;
          tone=wire<.001?19:0;bump=.98;seam=0;
        }
      }
    }else if(k==='dado'||k==='bead'||k==='framed'){
      const cap=k!=='framed'&&y>v;
      if(cap)ink=accent??color;
      const line=cap?y-v:k==='bead'?dx:Math.min(dx-.065,dy-.082);
      const mould=cap?.024:k==='bead'?.006:.022;
      const rise=clamp(1-Math.abs(line)/mould);
      tone+=rise*19-22*clamp(1-Math.abs(line+mould)/.009);
      bump+=rise*.3;
      if(k!=='framed'&&Math.abs(y-v)<.027){tone+=y>v?10:-14;bump+=.16;}
    }else if(k==='marble'||k==='vein'){
      if(k==='marble'){
        const a=x/width,b=y/height,drift=noise*.62+f*.105+g*.022;
        const streak=a+(color%2?2:-2)*b+drift,d=edge(unit(streak));
        const hair=edge(unit(streak*3+f*.31)),branch=edge(unit(2*a+b+drift*.74));
        mix=clamp((.75+noise)*(.64*Math.exp(-d*24)+.55*Math.exp(-d*142))+
          .26*Math.exp(-hair*84)+clamp(.26-.64*f)*Math.exp(-branch*63));
        tone+=9*noise+8*f;
      }else{
        tone+=5*Math.sin(2*Math.PI*(y/height*23+noise*.84+g*.06))+8*Math.sin(2*Math.PI*(y/height*8+f*.19));
        if(grain+g*.4>.57){tone-=27;bump-=.26;}
      }
      if(u)seam=joint(Math.min(dx,dy),.0014);
    }else if(k==='terrazzo'){
      for(const pitch of [.025,.067]){
        const n=Math.round(width/pitch),m=Math.round(height/pitch),tx=x*n/width,ty=y*m/height;
        const q=hash(Math.floor(tx),Math.floor(ty));
        const xx=unit(tx)-.28-q*.44,yy=unit(ty)-.28-unit(q*11)*.44;
        if(Math.abs(xx)+Math.abs(yy+xx*(q-.5))*(1+q)<.05+unit(q*23)*.22){
          ink=q<.33?accent??color:q<.61?0xf3e8d7:0x645548;break;
        }
      }
      if(u)seam=joint(Math.min(dx,dy),.0017);
    }else if(cork){
      const coarse=u>.6;
      const pits=clamp((-g-grain*.36-.28)*7);
      tone+=(coarse?1:.55)*(52*g+grain*23+f*16-pits*44)+(seed-.5)*(coarse?21:9);
      bump+=g*.14-pits*(coarse?.23:.10);
      seam=joint(Math.min(dx,dy),k==='routed'?.0026:coarse?.003:.0008);
      if(k==='routed'){
        const groove=unit(8*((col%2?U:1-U)+V)+g*.09);
        const ridge=Math.sin(Math.PI*groove);
        tone+=17*Math.sin(2*Math.PI*groove)-55*(1-ridge);bump+=ridge*.38-.24;
      }
    }else if(k==='green'){
      mix=clamp(.46+noise*1.6+f*.53+g*.36);
      tone+=g*22+grain*8;bump=.25+g*.12;
    }else if(k==='expanded'){
      // Two sets of folded ribbons over a dark backing, roughly 41% open.
      const up=unit(a+b),down=unit(b-a),rib=edge(up)<edge(down)?up:down;
      mix=clamp((edge(rib)-.18)*v*size/height+.5);
      tone+=(rib<.5?-38:25)*(1-mix);
      bump=.88-.78*mix-.15*edge(rib)/.18;
    }else if(k==='padded'){
      const d=Math.min(dx,dy),roll=clamp(1-d/.044),along=dx<dy?V*v:U*u;
      const stitch=Math.abs(d-.013)<.0014&&unit(along/.009)<.62;
      if(stitch)ink=accent??color;
      tone+=g*9+grain*7+(seed-.5)*13-roll*roll*49+(V-.5)*roll*23;
      seam=joint(d,.003);bump+=g*.09-.48*roll*roll+(stitch?.12:0);
    }else if(k==='perforated'||k==='baguette'||k==='seam'){
      if(k==='perforated'){
        const d=Math.hypot(unit(a+row*.5)-.5,V-.5);
        if(d<.27){tone-=colorScale(color)*.82;bump=.12;}
        else if(d<.32)tone+=12;
      }else if(k==='seam'){
        const fold=clamp(1-dx/.014);
        tone+=fold*(U<.5?-32:24)+16*(U-.5);bump+=.33*fold;
      }else{
        const bevel=clamp(1-dx/(u*.22));
        tone-=bevel*(U<.5?40:-16);bump-=bevel*.21;
        seam=joint(Math.min(dx,dy),.004);
      }
    }else if(k==='strata'){
      const band=b+noise*.22+f*.07+g*.027;
      tone+=(cell(0,Math.floor(band))-.5)*36+6*Math.sin(2*Math.PI*(band*6+noise*.83+f*.17));
      tone-=clamp(1-edge(unit(band))/.048)*14;bump+=g*.08;
    }else if(k==='wave'){
      const angle=2*Math.PI*U;
      tone+=24*Math.sin(angle)-7*Math.cos(angle);bump+=.29*Math.cos(angle);
    }else if(k==='glassblock'){
      const d=Math.min(dx,dy),ripple=Math.sin(2*Math.PI*(3*U+noise+f*.72))*Math.sin(2*Math.PI*(3*V+noise));
      tone+=ripple*12+25*f-45*clamp(1-d/.021)+36*clamp(1-Math.abs(d-.015)/.007);
      if(d<.004)ink=0xe6e2d9;
      bump+=ripple*.045-.28*clamp(1-d/.019);
    }else if(k==='cane'){
      const warp=joint(dx,.182*u),weft=joint(dy,.182*v);
      const strand=wrap(col+row,2)?warp:weft;
      mix=(1-warp)*(1-weft);tone+=strand*18-13*Math.abs(warp-weft)+g*13;
      bump+=strand*.18-mix*.39;
    }else if(k==='weave'||k==='boucle'||k==='hide'||k==='leaves'){
      const yarn=Math.sin(2*Math.PI*x/width*93)*Math.sin(2*Math.PI*y/height*77);
      tone+=k==='weave'?yarn*14:k==='leaves'?yarn*4:k==='boucle'?g*30+grain*12:g*9;
      bump+=k==='hide'?g*.13:k==='boucle'?g*.52:yarn*.18;
    }else if(k==='paint'||k==='brushed'||k==='lime'||k==='stucco'){
      if(k==='brushed')tone+=(hash(j,7)-.5)*11;
      if(k==='stucco'){tone+=grain*11*u;bump+=(g*.2+grain*.31)*u;}
      if(k==='lime')tone+=noise*8+f*7;
    }else if(u&&v){
      const d=Math.min(dx,dy);
      const gap=brick?k==='stack'?.003:.0048:k==='panels'||k==='oxide'||k==='spandrel'?.005:k==='blocks'||k==='tooled'?.003:.0018;
      seam=joint(d,gap);
      tone+=(seed-.5)*(brick||k==='zellige'||k==='ledge'||k==='split'?40:10);
      if(k==='tooled'&&d>.012){
        const chisel=Math.sin(2*Math.PI*(U*34+V*7+g*.42+seed));
        tone+=chisel*13;bump+=chisel*.18;
      }
      if(k==='spandrel'){tone=tone*.24+12*(V-.5);bump=.65;}
      if(k==='split'||k==='ledge'){
        tone+=g*18+f*16-clamp(1-d/.022)*19;
        seam=joint(d,.004+g*.008);bump+=g*.26+f*.22+(seed-.5)*.26;
      }
      if(k==='cast'){
        const hole=Math.hypot(dx-.095,dy-.095);
        if(hole<.018){tone-=hole<.013?60:18;bump-=.39;}
        tone+=4*Math.sin(2*Math.PI*U*13);
      }
      if(k==='screen'){
        const opening=Math.min((.25-Math.abs(U-.5))*u,(.245-Math.abs(V-.5))*v);
        if(opening>0){ink=accent??0x443b30;tone-=clamp(opening/.012)*22;bump=.06;}
        else if(opening>-.009){tone+=V<.5?15:-14;bump-=.18;}
      }
      if(k==='oxide')tone+=noise*49+f*32+g*21;
      if(k==='zellige'){bump+=noise*.12+f*.12+seed*.1;tone+=12*clamp(1-d/.012);}
      if(k==='checker'&&wrap(col+row,2))ink=accent??color;
      if(k==='inlay'){
        if(Math.max(dx,dy)<.026||Math.abs(d-.035)<.007||Math.abs(d-.014)<.004)ink=accent??color;
        seam=Math.max(seam,joint(Math.abs(d-.042),.001));
      }
      if(k==='octagon'&&dx+dy<u*.21){ink=accent??color;seam=joint(Math.abs(dx+dy-u*.21),.003);}
      if(k==='star'){
        const h=Math.abs(U-.5),t=Math.abs(V-.5),r=Math.hypot(h,t);
        if(Math.min(Math.max(h,t),.707*(h+t))<.29&&r>.13||dx+dy<.12*u||r<.06)ink=accent??color;
      }
    }
    if(seam>0){bump*=1-.79*seam;tone-=grout===undefined?seam*colorScale(ink)*.46:0;}
    const contrast=accent!==undefined&&mix>0?accent:grout;
    const ratio=mix||(!grout?0:seam*.9);
    for(let t=0;t<3;t++){
      const shift=16-t*8,c=ink>>shift&255;
      pixels.data[base+t]=c+tone+(contrast===undefined?0:((contrast>>shift&255)-c)*ratio);
      heights.data[base+t]=bump*255;
    }
    heights.data[base+3]=pixels.data[base+3]=255;
  }
  paint.g.putImageData(pixels,0,0);depth.g.putImageData(heights,0,0);
  if(k==='leaves'&&accent!==undefined)foliage(paint.g,size,accent);
  if(k==='green'){
    plantRelief(depth.g,size);
    paint.g.globalCompositeOperation='overlay';paint.g.drawImage(depth.c,0,0);
  }
  return {color:paint.c,depth:depth.c,width,height};
}
function colorScale(rgb:number){return ((rgb>>16)+(rgb>>8&255)+(rgb&255))/3;}

function maps(s:Sample){
  const sheet=sampleSheet(s,512),color=texture(sheet.color,sheet.width),bump=texture(sheet.depth,sheet.width);
  color.repeat.y=bump.repeat.y=1/sheet.height;
  bump.colorSpace=NoColorSpace;
  return {color,bump};
}
interface Slot {
  base:MeshStandardMaterial;material:MeshStandardMaterial;key:Category;target:Scope;
  part?:'island'|'insert';sample?:Sample;stone?:string;
}
const stoneKey=(p:StonePick)=>`${p.stone}.${p.finish}.${p.laying}`;
/** Catalogue stone on a wall whose UVs are metres. Dressing sets the relief and the sheen. */
function dress(m:MeshStandardMaterial,maps:StoneMaps,strength:number){
  m.color.set(0xffffff);m.map=maps.map;m.normalMap=maps.normalMap;m.normalScale.setScalar(strength);
  m.bumpMap=m.roughnessMap=m.metalnessMap=null;m.roughness=maps.roughness;m.metalness=0;
  if(m instanceof MeshPhysicalMaterial)m.clearcoat=m.sheen=0;
}
// Batch groups by material identity. Keep a stable slot per surface and share only its maps.
export class StylePaints {
  private slots=new Map<string,Slot>();
  private textures=new Map<Sample,ReturnType<typeof maps>>();
  private quarry=new Map<string,StoneMaps>();
  private tvStone=new Map<StoneWall,MeshStandardMaterial>();
  constructor(public book:Styles,public stones:StonePicks={}){}
  private stoneFor(pick:StonePick){
    const key=stoneKey(pick);
    let maps=this.quarry.get(key);
    if(!maps){maps=stoneMaps(recipeOf(pick));this.quarry.set(key,maps);}
    return maps;
  }
  /** The same stone behind the screen, or undefined when that wall keeps its own finish. */
  tvWall(wall:'T'|'S'){
    const pick=this.stones[wall];
    if(!pick)return;
    let material=this.tvStone.get(wall);
    if(!material){material=new MeshStandardMaterial();this.tvStone.set(wall,material);}
    const maps=this.stoneFor(pick);
    // Deep dressings are modelled in the wall, so the normal map only adds the fine tooling.
    dress(material,maps,maps.relief>3.5?.62:1);material.needsUpdate=true;
    material.name=`TV wall · ${describePick(pick)}`;
    return {key:stoneKey(pick),material,relief:maps.relief,recess:maps.recess,fine:pick.laying==='ledge'||pick.laying==='bricks'};
  }
  bind<M extends MeshStandardMaterial>(base:M,key:Category,target:Scope,part?:Slot['part']):M{
    const id=`${base.uuid}:${key}:${target}:${part}`;
    let slot=this.slots.get(id);
    if(!slot){
      slot={base,key,target,part,material:base.clone()};
      this.slots.set(id,slot);this.apply(slot);
    }
    // uuid is part of the key: this is always a clone of the very same concrete material.
    return slot.material as M;
  }
  private apply(slot:Slot){
    const {base,material:m,key,target}=slot;
    const pick=key==='exterior'&&target==='G'?this.stones.F:undefined,stone=pick&&stoneKey(pick);
    if(stone!==slot.stone){
      slot.stone=stone;slot.sample=undefined;
      m.copy(base);m.needsUpdate=true;
      if(pick){dress(m,this.stoneFor(pick),1);m.name=`exterior ${target} · ${describePick(pick)}`;}
    }
    if(pick)return;
    const option=selected(this.book,key,target);
    const s=slot.part?selected(this.book,'kitchen',target)?.[slot.part]:option?.sample;
    if(s===slot.sample){
      if(s&&option)m.name=`${key} ${target} · ${option.name}`;
      return;
    }
    slot.sample=s;
    m.copy(base);
    if(s){
      const k=s.pattern;
      m.name=`${key} ${target} · ${option!.name}`;
      m.normalMap=m.roughnessMap=m.metalnessMap=null;
      if(k==='paint'||k==='brushed'&&(key==='window'||key==='glazing')){
        m.color.set(s.color);m.map=m.bumpMap=null;
      }else{
        let textures=this.textures.get(s);
        if(!textures){textures=maps(s);this.textures.set(s,textures);}
        m.color.set(0xffffff);m.map=textures.color;m.bumpMap=textures.bump;
        m.bumpScale=relief.has(k)?.024:textured.has(k)?.012:timber.has(k)?.004:.002;
      }
      m.roughness=k==='spandrel'?.14:polished.has(k)?.37:timber.has(k)?.55:metal.has(k)?.52:.83;
      m.metalness=metal.has(k)?.52:0;
      if(m instanceof MeshPhysicalMaterial){
        m.clearcoat=polished.has(k)?.24:0;
        m.sheen=k==='boucle'||k==='weave'?.28:0;
      }
    }
    m.needsUpdate=true;
  }
  select(book:Styles,stones=this.stones){
    this.book=book;this.stones=stones;
    const live=new Set<Sample>();
    for(const slot of this.slots.values()){
      this.apply(slot);
      if(slot.sample)live.add(slot.sample);
    }
    for(const [s,maps] of this.textures)if(!live.has(s)){
      maps.color.dispose();maps.bump.dispose();this.textures.delete(s);
    }
    const used=new Set(stoneWalls.flatMap(w=>stones[w]?[stoneKey(stones[w])]:[]));
    for(const [key,maps] of this.quarry)if(!used.has(key)){
      maps.map.dispose();maps.normalMap.dispose();this.quarry.delete(key);
    }
  }
  collect(materials:Set<Material>,textures:Set<Texture>){
    for(const slot of this.slots.values()){materials.add(slot.base);materials.add(slot.material);}
    for(const maps of this.textures.values()){textures.add(maps.color);textures.add(maps.bump);}
    for(const m of this.tvStone.values())materials.add(m);
    for(const maps of this.quarry.values()){textures.add(maps.map);textures.add(maps.normalMap);}
  }
}
