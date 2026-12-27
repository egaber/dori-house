import { CanvasTexture,NoColorSpace,RepeatWrapping,SRGBColorSpace } from 'three';
import { random,surface } from './materials';

// Procedural natural stone in metres. The catalogue supplies measured tones; the
// dressing sets the relief and the laying sets the joints, as on a real order.
export const grains=['plain','fossil','bedded','veined','travertine','porous','cleft','marble','crystal'] as const;
export type Grain=typeof grains[number];
export const dressings={
  honed:{name:'Honed',he:'מלוטש מט',relief:0,rough:.46},
  brushed:{name:'Patina brushed',he:'פטינה מוברש',relief:1.2,rough:.58},
  sand:{name:'Sandblasted',he:'התזת חול',relief:.9,rough:.90},
  water:{name:'Water-jet',he:'התזת מים',relief:1.3,rough:.84},
  flamed:{name:'Flamed',he:'שרוף',relief:2.2,rough:.88},
  bush:{name:'Bush-hammered',he:'מטבה',relief:2,rough:.92},
  fine:{name:'Fine chiselled',he:'מסמסם',relief:2.2,rough:.90},
  combed:{name:'Combed',he:'מסורק',relief:2,rough:.86},
  lined:{name:'Line chiselled',he:'מחורץ',relief:4,rough:.90},
  point:{name:'Rough chiselled',he:'טלטיש',relief:6,rough:.92},
  split:{name:'Split face',he:'מבוקעת',relief:14,rough:.92},
  rock:{name:'Hand split face',he:'טובזה',relief:28,rough:.93},
  cleft:{name:'Natural cleft',he:'קליפה טבעית',relief:6,rough:.86},
  tumbled:{name:'Tumbled',he:'טאמבל',relief:7,rough:.80},
  antique:{name:'Reclaimed',he:'עתיק',relief:8,rough:.80},
  wave:{name:'CNC wave',he:'CNC גלים',relief:12,rough:.74},
  flute:{name:'CNC flutes',he:'CNC חריצים אנכיים',relief:11,rough:.74},
  groove:{name:'CNC grooves',he:'CNC חריצים אופקיים',relief:11,rough:.74},
  weave:{name:'CNC weave',he:'CNC שזירה',relief:11,rough:.76},
} as const;
export type Dressing=keyof typeof dressings;
export const layings={
  courses:{name:'25 cm courses',he:'נדבכים 25 ס״מ',width:2.4,joint:.005},
  mixed:{name:'Mixed courses',he:'נדבכים בגבהים משתנים',width:2.4,joint:.006},
  tiles:{name:'30 × 60 tiles',he:'אריחים 30 × 60',width:2.4,joint:.003},
  large:{name:'60 × 120 panels',he:'לוחות 60 × 120',width:2.4,joint:.003},
  small:{name:'10 cm tiles',he:'אריחים 10 ס״מ',width:2.0,joint:.006},
  bricks:{name:'Bricks',he:'בריקים',width:1.8,joint:.007},
  ledge:{name:'Dry-stack ledge',he:'סטריפים בלי פוגה',width:1.8,joint:0},
  wild:{name:'Irregular pieces',he:'אבן פראית',width:2.8,joint:.014},
  field:{name:'Rounded fieldstone',he:'אבני לקט',width:2.4,joint:.010},
} as const;
export type Laying=keyof typeof layings;
export interface StoneRecipe {tones:readonly number[];grain:Grain;finish:Dressing;laying:Laying;seed?:number;mortar?:number;module?:number;width?:number;
  /** One piece without joints, for loose slabs and copings. */ single?:boolean}

const clamp=(v:number)=>v<0?0:v>1?1:v;
const step=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const unit=(v:number)=>v-Math.floor(v);
function hash(x:number,y:number){
  let a=Math.imul(x,374761393)+Math.imul(y,668265263);
  a=Math.imul(a^(a>>>13),1274126177);
  return ((a^(a>>>16))>>>0)/4294967296;
}
// Periodic value noise in −1…1. Rows are interpolated once, then blended.
function field(size:number,cells:number,seed:number){
  const n=Math.max(1,cells),r=random(seed),grid=Float32Array.from({length:n*n},()=>r()*2-1),out=new Float32Array(size*size);
  const at=new Int32Array(size),next=new Int32Array(size),mix=new Float32Array(size);
  for(let i=0;i<size;i++){
    const x=i*n/size,X=Math.floor(x),t=x-X;
    at[i]=X;next[i]=(X+1)%n;mix[i]=t*t*(3-2*t);
  }
  for(let j=0;j<size;j++){
    const a=at[j]*n,b=next[j]*n,t=mix[j];
    for(let i=0;i<size;i++){
      const s=mix[i],top=grid[a+at[i]]*(1-s)+grid[a+next[i]]*s,low=grid[b+at[i]]*(1-s)+grid[b+next[i]]*s;
      out[j*size+i]=top*(1-t)+low*t;
    }
  }
  return out;
}

interface Piece {x:number;y:number;w:number;h:number;seed:number}
interface Partition {width:number;height:number;pieces:Piece[];id:Int32Array;edge:Float32Array}
// Split a course into pieces whose ends stay clear of the joints below.
function course(width:number,lo:number,hi:number,r:()=>number,below:number[]){
  const cuts:number[]=[];
  let x=r()*lo;
  const start=x;
  while(x<start+width-lo*.75){
    cuts.push(x%width);
    let next=x+lo+(hi-lo)*r();
    for(let k=0;k<4&&below.some(b=>{const d=Math.abs(next%width-b);return Math.min(d,width-d)<.07;});k++)next+=.045;
    if(start+width-next<lo*.75)break;
    x=next;
  }
  return cuts.sort((a,b)=>a-b);
}
function coursed(size:number,width:number,heights:number[],row:(j:number,h:number,below:number[])=>number[],r:()=>number):Partition{
  const height=heights.reduce((a,b)=>a+b),pieces:Piece[]=[],id=new Int32Array(size*size),edge=new Float32Array(size*size);
  let base=0,below:number[]=[];
  const rows=heights.map((h,k)=>{
    const cuts=row(k,h,below),own=new Int32Array(size),side=new Float32Array(size);
    below=cuts;
    cuts.forEach((x,c)=>{
      const X=c+1<cuts.length?cuts[c+1]:cuts[0]+width,at=pieces.length;
      pieces.push({x:(x+X)/2,y:base+h/2,w:X-x,h,seed:Math.floor(r()*1e6)});
      // The last piece of a course continues across the sheet edge.
      for(let i=Math.ceil(x*size/width-.5);i<X*size/width-.5;i++){
        const u=(i+.5)*width/size,q=(i%size+size)%size;
        own[q]=at;side[q]=Math.min(u-x,X-u);
      }
    });
    const band={base,h,own,side};
    base+=h;return band;
  });
  for(let j=0;j<size;j++){
    const y=(size-j-.5)*height/size,band=rows.find(b=>y<b.base+b.h)??rows[rows.length-1];
    const dy=Math.min(y-band.base,band.base+band.h-y);
    for(let i=0;i<size;i++){id[j*size+i]=band.own[i];edge[j*size+i]=Math.min(dy,band.side[i]);}
  }
  return {width,height,pieces,id,edge};
}
// Irregular or rounded pieces: exact distance to the bisectors of the nearest seed.
function cellular(size:number,width:number,module:number,rounded:boolean,r:()=>number):Partition{
  const n=Math.max(3,Math.round(width/module)),pitch=width/n,pieces:Piece[]=[],size2:number[]=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const odd=j%2/2;
    pieces.push({x:(i+odd+.10+.80*r())*pitch,y:(j+.12+.76*r())*pitch,w:pitch,h:pitch,seed:Math.floor(r()*1e6)});
    size2.push((.60*pitch*r()**1.5)**2);
  }
  const id=new Int32Array(size*size),edge=new Float32Array(size*size),near:[number,number,number][]=[];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)*width/size,y=(size-j-.5)*width/size,cx=Math.floor(x/pitch),cy=Math.floor(y/pitch);
    let best=Infinity,own=0,ox=0,oy=0;
    near.length=0;
    for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){
      const row=cy+b,col=cx+a,R=(row%n+n)%n,C=(col%n+n)%n,k=R*n+C;
      const px=pieces[k].x+(col-C)*pitch,py=pieces[k].y+(row-R)*pitch,d=(x-px)**2+(y-py)**2-size2[k];
      near.push([px,py,d]);
      if(d<best){best=d;own=k;ox=px;oy=py;}
    }
    let gap=Infinity;
    for(const [px,py,d] of near){
      const s=Math.hypot(px-ox,py-oy);
      if(s<1e-6)continue;
      const e=(d-best)/(2*s);
      if(!rounded)gap=Math.min(gap,e);
      else{
        // A smooth minimum rounds the corners of each boulder.
        const soft=.030*module/.3,t=clamp(.5+.5*(gap-e)/soft);
        gap=gap===Infinity?e:gap*(1-t)+e*t-soft*t*(1-t);
      }
    }
    const at=j*size+i;
    id[at]=own;edge[at]=gap;
  }
  return {width,height:width,pieces,id,edge};
}
function partition({laying,module,width=layings[laying].width,seed=11,single}:StoneRecipe,size:number):Partition{
  const r=random(seed*7919+17);
  if(single)return {width,height:width,pieces:[{x:width/2,y:width/2,w:width,h:width,seed}],id:new Int32Array(size*size),edge:new Float32Array(size*size).fill(1)};
  if(laying==='wild')return cellular(size,width,module??.42,false,r);
  if(laying==='field')return cellular(size,width,module??.27,true,r);
  if(laying==='tiles'||laying==='large'){
    const w=laying==='tiles'?.60:1.20,h=laying==='tiles'?.30:.60,n=Math.round(width/w);
    return coursed(size,width,Array(Math.round(2.4/h)).fill(h),j=>Array.from({length:n},(_,i)=>(i+(j%2)/2)*w).sort((a,b)=>a-b),r);
  }
  if(laying==='small')return coursed(size,width,Array(20).fill(.10),(_j,_h,below)=>course(width,.19,.31,r,below),r);
  if(laying==='bricks')return coursed(size,width,Array(28).fill(.0643),(j,_h,below)=>course(width,.17,.25,r,below),r);
  if(laying==='ledge'){
    const heights:number[]=[];
    let total=0;
    while(total<1.76){const h=[.022,.034,.034,.046,.062][Math.floor(r()*5)];heights.push(h);total+=h;}
    return coursed(size,width,heights,(_j,h,below)=>course(width,h<.03?.20:.13,h>.05?.36:.50,r,below),r);
  }
  const heights=laying==='courses'?Array<number>(10).fill(.25):[.20,.10,.25,.15,.20,.10,.25,.15,.30,.10,.20,.15,.25];
  return coursed(size,width,heights,(_j,h,below)=>course(width,Math.max(.24,h*1.15),Math.max(.44,h*2.2),r,below),r);
}

interface Facet {a:number;b:number;c:number}
/** Colour and height of one sheet. The same function draws the swatches and the walls. */
export function stoneSheet(recipe:StoneRecipe,size:number){
  const {tones,grain,finish,laying,seed=11}=recipe,{relief}=dressings[finish],joint=layings[laying].joint;
  const {width,height,pieces,id,edge}=partition(recipe,size),pixel=width/size;
  const cells=(metres:number)=>Math.max(2,Math.min(size>>1,Math.round(width/metres)));
  const large=field(size,cells(.42),seed+101),medium=field(size,cells(.11),seed+211),small=field(size,cells(.032),seed+307),dust=field(size,cells(Math.max(.0105,pixel*2.4)),seed+401);
  const rand=random(seed+977),heights=new Float32Array(size*size);
  const paint=surface(size),image=paint.g.createImageData(size,size),out=image.data;
  const rgb=tones.map(t=>[t>>16&255,t>>8&255,t&255]);
  const mortar=recipe.mortar??0xb9ae9b,grout=[mortar>>16&255,mortar>>8&255,mortar&255];
  const dry=laying==='ledge',hard=grain==='cleft'||grain==='crystal';
  // Slabs from one block share their ground colour; coursed stone is mixed on the pallet.
  const slabs=laying==='large'||laying==='tiles'&&grain!=='fossil'&&grain!=='plain'&&grain!=='porous';
  const light=(c:number[])=>.3*c[0]+.59*c[1]+.11*c[2],apart=(c:number[])=>Math.abs(light(c)-light(rgb[0]))+.6*Math.abs(c[0]-c[2]-rgb[0][0]+rgb[0][2]);
  const far=rgb.reduce((a,b)=>apart(b)>apart(a)?b:a),reach=grain==='marble'?1.30:grain==='veined'?1.15:1;
  const accent=far.map((v,q)=>rgb[0][q]+(v-rgb[0][q])*reach);
  // Iron staining only where the photographed stone has it.
  const iron=clamp((Math.max(...rgb.map(c=>c[0]-c[2]))-24)/46);
  // One character per piece: tone, orientation, mirrored pattern and broken facets.
  const stones=pieces.map(p=>{
    const r=random(p.seed+3),pick=r(),other=r();
    const first=slabs||grain==='marble'?rgb[0]:rgb[pick<.42?0:pick<.67?1:pick<.86?2:Math.min(3,rgb.length-1)];
    const second=grain==='marble'||grain==='veined'||slabs?accent:rgb[Math.floor(other*rgb.length)];
    const planes=finish==='rock'?9:finish==='split'||finish==='cleft'?6:0;
    const facets:Facet[]=Array.from({length:planes},()=>{
      const angle=r()*Math.PI*2,slope=finish==='rock'?.10+.42*r():.02+.17*r(),lift=finish==='rock'?17+10*r():6+6*r();
      return {a:Math.cos(angle)*slope*1000,b:Math.sin(angle)*slope*1000,c:lift};
    });
    return {...p,first,second,shift:Math.floor(r()*size),drop:Math.floor(r()*size),flip:r()>.5,turn:r(),tint:(r()-.5)*(slabs?7:dry?26:hard?20:14),
      lift:dry?r()*(relief>8?16:9):laying==='field'?r()*9:relief>8?r()*5:r()*.7,facets,angle:(r()-.5)*.5,phase:r()*6.28};
  });
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const at=j*size+i,s=stones[id[at]],e=edge[at];
    const x=(i+.5)*pixel,y=(size-j-.5)*height/size;
    let U=x-s.x,V=y-s.y;
    if(U>width/2)U-=width;else if(U<-width/2)U+=width;
    if(V>height/2)V-=height;else if(V<-height/2)V+=height;
    // Move and mirror the noise so adjoining stones do not share one pattern.
    const c=((s.flip?size-1-i:i)+s.shift)%size,k=(j+s.drop)%size*size+c;
    const L=large[k],M=medium[k],S=small[k],D=dust[k],w=rand()*2-1;
    let mix=.5+.34*L+.24*M+.10*S,tone=s.tint+5*M+4*S+3*D+3.2*w,h=s.lift,ochre=0,pit=0;

    if(grain==='fossil'){
      const gx=(U+3)/.031,gy=(V+3)/.024,X=Math.floor(gx),Y=Math.floor(gy),q=hash(X+s.seed,Y);
      if(q>.46){
        const a=gx-X-.5-(q-.73)*.5,b=gy-Y-.5+(hash(Y,X)-.5)*.4,turn=q*31,u=a*Math.cos(turn)+b*Math.sin(turn),v=(b*Math.cos(turn)-a*Math.sin(turn))*1.9;
        const d=Math.hypot(u,v),rim=clamp(1-Math.abs(d-.27)/.075),core=clamp((.24-d)/.08);
        tone+=(q>.72?17:-15)*rim+(q>.72?6:-6)*core;h-=.25*rim;
      }
      mix+=.12*D;
    }else if(grain==='bedded'){
      const band=V*17+.75*L+.26*M+s.phase;
      mix=.42+.12*L+.36*Math.sin(band*2.1)+.16*Math.sin(band*7.3+S);tone+=5*Math.sin(band*5);
    }else if(grain==='veined'){
      const line=V*(5+4*s.turn)+U*(s.turn-.5)*1.6+.36*L+.13*M+.05*S+s.phase,d=Math.abs(unit(line)-.5)/(5+4*s.turn);
      const vein=clamp(1-d/.0017)*(.42+.4*clamp(.5+M))+.16*clamp(1-d/.012);
      ochre=vein*iron;mix=.24+.16*L+.13*M+.06*S+vein*(1-iron)*.95+.05*Math.sin(line*6.28);
    }else if(grain==='travertine'){
      const band=V*21+.55*L+.20*M+s.phase;
      mix=.36+.10*L+.34*Math.sin(band*2)+.18*Math.sin(band*6.1+2*S);
      pit=clamp((.62*D+.42*small[(k+size*3)%large.length]+.24*Math.sin(band*4)-.62)*5);
    }else if(grain==='porous'){
      const bubble=.60*D+.52*S+.15*w;
      pit=clamp((bubble-.47)*4.2);tone+=5*w;
    }else if(grain==='cleft'){
      // Slates and quartzites break in sheets, each with its own mineral stain.
      const sheet=L*1.3+M*.62+.16*S;
      mix=step(-.10,.14,sheet)*.72+.20*step(.38,.50,sheet+.3*M)+.12*S;
      ochre=.34*iron*step(.30,.62,-sheet+.36*M);tone+=8*D;h+=2.4*step(-.04,.02,sheet)+1.8*step(.40,.44,sheet);
    }else if(grain==='marble'){
      // Two families of warped veins. They swell, thin out and stop inside a slab.
      const X=s.flip?-U:U,warp=.34*L+.13*M+.035*S;
      const a=Math.abs(unit((.55*X+1.05*V)*1.25+1.5*warp+s.turn)-.5)/1.45,b2=Math.abs(unit((1.15*X-.62*V)*1.9+2.1*warp+s.phase)-.5)/2.4;
      const swell=clamp(.55+.8*M),fade=clamp(.30+1.1*L);
      mix=.92*Math.exp(-a/(.0022+.0075*swell))*(.45+.55*swell)+.27*Math.exp(-a/.045)+.55*Math.exp(-b2/.0028)*fade+.10*clamp(L+.1);
      tone=s.tint*.6+1.4*M+1.1*S+1.3*w;
    }else if(grain==='crystal'){
      const q=hash(Math.floor((U+3)/.0046),Math.floor((V+3)/.0046)+s.seed);
      mix=q;tone+=(q>.9?16:q<.1?-22:0)+5*w;
    }
    if(pit){tone-=34*pit;h-=(grain==='porous'?2.6:2.1)*pit;}

    // Dressing. Heights are millimetres above the joint face.
    if(finish==='brushed')h+=.7*M+.5*S;
    else if(finish==='sand'){h+=.42*D+.34*w;tone+=4*w;}
    else if(finish==='water'){h+=.7*D+.40*w-.5*clamp((D-.45)*4);tone+=5*w+3*D;}
    else if(finish==='flamed'){const r=1-Math.abs(S)*2;h+=1.1*r*r+.8*D+.3*w;tone+=8*D+4*r;}
    else if(finish==='bush'){
      const p=clamp((D+.36*w-.02)*2.2);
      h-=1.5*p;tone+=6-15*p;
    }else if(finish==='fine'||finish==='combed'||finish==='lined'){
      const comb=finish==='combed',line=finish==='lined',a=comb?0:line?.78+s.angle*.35:1.05+s.angle+.42*Math.round(1.6*L+M);
      const pitch=comb?.0105:line?.021:.0115,along=U*Math.cos(a)+V*Math.sin(a),across=V*Math.cos(a)-U*Math.sin(a);
      const wobble=comb?0:.16*M+.10*S,phase=across/pitch+wobble+(line||comb?0:.12*Math.sin(along*31)),t=Math.abs(unit(phase)-.5)*2;
      const broken=comb?1:clamp(.72+.55*hash(Math.floor(phase)+s.seed,Math.floor(along/.09+hash(Math.floor(phase),s.seed)*3))+.3*S);
      const depth=comb?1.7:line?3.5:1.7;
      h+=depth*(t-1)*broken+.35*D;tone+=(line?20:13)*(t-.62)*broken+3*w;
    }else if(finish==='point'){
      // Rows of short, deep chisel points at a slight angle to the bed.
      const a=.62+s.angle,u=(U*Math.cos(a)+V*Math.sin(a))/.030,v=(V*Math.cos(a)-U*Math.sin(a))/.0165,Y=Math.floor(v),X=Math.floor(u+.5*(Y&1));
      const q=hash(X+s.seed,Y),du=u+.5*(Y&1)-X-.5-(q-.5)*.3,dv=v-Y-.5+(hash(Y,X+s.seed)-.5)*.35;
      const p=clamp(1-Math.hypot(du*1.05,dv*1.25)/.50);
      h+=1.5*M+.8*S-4.6*p**1.3*(.55+.6*q);tone+=11-27*p**1.2*(.6+.5*q)+5*D;
    }else if(s.facets.length){
      let top=Infinity;
      for(const f of s.facets)top=Math.min(top,f.c+f.a*U+f.b*V);
      if(finish==='rock'){
        const rise=1-(1-clamp((e-.004)/.052))**2.1;
        h+=Math.max(2,Math.min(30,top+3.4*M))*rise+3.2*S*rise+1.1*D;
        tone+=(9*M+5*S+5*D);
      }else if(finish==='split'){
        const chip=1-Math.abs(S)*1.9,ridge=1-Math.abs(M)*1.7;
        h+=Math.max(-1,Math.min(17,top+3.0*M+2.4*ridge*Math.abs(ridge)))+1.9*chip*Math.abs(chip)+1.0*D+.5*w;
        tone+=6*S+5*D+4*w+5*chip;
      }
      else{h+=2.4*Math.floor(2.2*(L+.5*M+1.2))/2+.8*S+.3*D;tone+=6*D;ochre=Math.max(ochre,(hard?.40:.17)*iron*step(.05,.80,M+.55*L));}
    }else if(finish==='tumbled'||finish==='antique'){
      const old=finish==='antique',soft=old?.020:.015,chip=clamp((.55*S+.40*M+.2*w-.24)*3)*clamp(1-e/(old?.036:.024));
      h+=(old?1.7:1.1)*M+.8*S+.3*D-(old?5.5:5)*clamp(1-e/soft)**2-3*chip;
      tone+=(old?9:5)*M-7*chip;pit=clamp((D+.35*w-.60)*3);h-=1.6*pit;tone-=(old?26:18)*pit;
      if(old){mix-=.16*clamp(L+.3);tone-=9*clamp(M-.05);}
    }else if(finish==='wave'){
      const t=Math.sin(Math.PI*2*(y/.12+.30*Math.sin(Math.PI*2*x/1.2)));
      h+=5.5*t;tone+=5*t;
    }else if(finish==='flute'){
      const t=Math.abs(Math.sin(Math.PI*x/.05));
      h+=9*Math.sqrt(t);tone+=9*(Math.sqrt(t)-.8);
    }else if(finish==='groove'){
      const t=Math.abs(Math.sin(Math.PI*y/.06)),q=Math.min(1,t*2.6);
      h+=9*q;tone+=8*(q-.8);
    }else if(finish==='weave'){
      const n=.10,X=Math.floor(x/n),Y=Math.floor(y/n),over=(X+Y)%2===0,u=unit(x/n)-.5,v=unit(y/n)-.5,t=Math.cos(Math.PI*(over?u:v)),q=Math.cos(Math.PI*(over?v:u)*.92);
      h+=9*t*Math.sqrt(Math.max(0,q));tone+=9*(t*q-.6);
    }

    const ragged=relief>5?.0026*S+.0016*D:relief>1.5?.0010*S:.0002*S;
    const half=joint/2,d=e+(laying==='field'?.004*S:ragged);
    // Arrises: crisp on sawn stone, softened where the stone is worked by hand.
    if(!dry&&relief<=5)h-=1.1*clamp(1-(d-half)/.0032)**2;
    if(laying==='field')h-=26*(1-clamp((d-half)/.062))**2.2;
    else if(laying==='wild'&&relief>2)h-=6*(1-clamp((d-half)/.014))**2;
    let gap=0;
    if(dry){
      gap=clamp(1-(d-.0006)/.0026);
      h-=13*gap;tone-=46*gap+16*clamp(1-d/.009);
    }else{
      gap=clamp((half-d)/pixel+.5);
      const deep=laying==='field'?18:relief>8?9:laying==='wild'?5:2.6;
      if(gap>0)h=h*(1-gap)+gap*(-deep+.5*S+.4*w);
      tone-=clamp(1-(d-half)/.006)*(relief>8?16:6);
    }
    heights[at]=h;
    const t=clamp(mix),A=s.first,B=s.second;
    for(let q=0;q<3;q++){
      let v=A[q]*(1-t)+B[q]*t+tone;
      if(ochre)v+=((q===0?178:q===1?126:74)-v)*ochre;
      if(gap&&!dry)v+=(grout[q]+7*S+6*w-9*D-v)*gap;
      out[at*4+q]=v;
    }
    out[at*4+3]=255;
  }
  // Shade hollows and lift ridges a little, so relief survives under a flat sky.
  const blur=Math.max(1,Math.round(.012/pixel)),scale=relief>8?.95:relief>3?1.8:2.6;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const at=j*size+i,around=(heights[j*size+(i+blur)%size]+heights[j*size+(i-blur+size)%size]+
      heights[(j+blur)%size*size+i]+heights[(j-blur+size)%size*size+i])/4;
    const shade=1+Math.max(-.34,Math.min(.13,(heights[at]-around)*.034*scale));
    for(let q=0;q<3;q++)out[at*4+q]=Math.max(0,Math.min(255,out[at*4+q]*shade));
  }
  paint.g.putImageData(image,0,0);
  return {color:paint.c,heights,width,height,size};
}
type Sheet=ReturnType<typeof stoneSheet>;

function normalMap({heights,width,height,size}:Sheet){
  const map=surface(size),image=map.g.createImageData(size,size),out=image.data,sx=size/(2000*width),sy=size/(2000*height);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const left=heights[j*size+(i-1+size)%size],right=heights[j*size+(i+1)%size];
    const above=heights[(j-1+size)%size*size+i],below=heights[(j+1)%size*size+i];
    let x=(left-right)*sx,y=(below-above)*sy;
    const steep=Math.hypot(x,y);
    if(steep>2.2){x*=2.2/steep;y*=2.2/steep;}
    const n=1/Math.hypot(x,y,1),k=(j*size+i)*4;
    out[k]=127.5*(x*n+1);out[k+1]=127.5*(y*n+1);out[k+2]=127.5*(n+1);out[k+3]=255;
  }
  map.g.putImageData(image,0,0);
  return map.c;
}
function tiled(canvas:HTMLCanvasElement,{width,height}:Sheet,color:boolean){
  const t=new CanvasTexture(canvas);
  t.colorSpace=color?SRGBColorSpace:NoColorSpace;t.wrapS=t.wrapT=RepeatWrapping;
  t.repeat.set(1/width,1/height);t.anisotropy=8;
  return t;
}
/** Maps for a wall whose UVs are metres, with the first course starting at the floor. */
export function stoneMaps(recipe:StoneRecipe,size=1024){
  const sheet=stoneSheet(recipe,size),{heights,width,height}=sheet,{relief,rough}=dressings[recipe.finish];
  const wrap=(v:number)=>Math.floor((v-Math.floor(v))*size)%size;
  let top=-Infinity;
  for(const h of heights)if(h>top)top=h;
  return {
    map:tiled(sheet.color,sheet,true),normalMap:tiled(normalMap(sheet),sheet,false),roughness:rough,relief,
    /** Metres behind the proudest point, for real relief on the TV wall. */
    recess:(x:number,z:number)=>(top-heights[(size-1-wrap(z/height))*size+wrap(x/width)])/1000,
  };
}
export type StoneMaps=ReturnType<typeof stoneMaps>;
