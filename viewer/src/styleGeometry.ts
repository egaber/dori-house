import type { Batch,M } from './batch';
import type { Palette } from './materials';
import { inside,sillOf,type Gap,type Level,type Wall } from './plan';
import { selected,type Division,type Frame } from './designLibrary';
import type { StylePaints } from './styleMaps';

export const frameCategory=(g:Gap)=>g.slider||g.pass||sillOf(g)<.05?'glazing':'window';

// A raw basement is still indoors; the service balconies in the upper plans are not.
export function indoors(l:Level,x:number,y:number){
  return l.floor.some(r=>inside(r,x,y))&&
    !((l.id==='F'||l.id==='A')&&l.raw.some(r=>inside(r,x,y)));
}
export function envelope(l:Level,p:Palette,paints:StylePaints){
  const outer=paints.bind(p.plaster,'exterior',l.id),inner=paints.bind(p.plaster,'wall',l.id);
  const slab=paints.bind(p.concrete,'exterior',l.id),cap=paints.bind(p.roof,'exterior',l.id);
  const room={...p,lacquer:paints.bind(p.lacquer,'doors',l.id),inset:paints.bind(p.inset,'doors',l.id)};
  const onEdge=(x:number,y:number)=>indoors(l,x-.003,y)!==indoors(l,x+.003,y)||indoors(l,x,y-.003)!==indoors(l,x,y+.003);
  const cuts=(w:Wall)=>[...l.floor,...l.raw].flatMap(r=>w.axis==='x'?[r.x,r.X]:[r.y,r.Y]);
  function side(w:Wall,x:number,y:number){
    const a=w.axis==='x'?y:x,delta=w.t/2+.004;
    const inSide=(d:number)=>w.axis==='x'?indoors(l,x,w.line+d):indoors(l,w.line+d,y);
    const plus=inSide(delta),minus=inSide(-delta);
    if(!plus&&!minus)return p.plaster; // detached well, garden wall or retaining wall
    if(plus!==minus&&Math.abs(a-w.line)>w.t/4)return (a>w.line?plus:minus)?inner:outer;
    return onEdge(x,y)?outer:inner;
  }
  const signature=()=>`${paints.book.window?.[l.id]??''}/${paints.book.glazing?.[l.id]??''}`;
  function frame(g:Gap){
    const key=frameCategory(g);
    const style=selected(paints.book,key,l.id);
    if(style)return {style,material:paints.bind(p.coal,key,l.id)};
  }
  return {outer,inner,room,slab,cap,onEdge,cuts,side,signature,frame};
}
export type Envelope=ReturnType<typeof envelope>;

// Light-local dimensions; the same pattern drives the drawing and fixed or moving bars.
export function divisions(kind:Division,w:number,h:number){
  const lines:[number,number,number,number][]=[];
  const post=(x:number,low=0,high=h)=>lines.push([x,low,x,high]);
  const rail=(z:number,left=0,right=w)=>lines.push([left,z,right,z]);
  const grid=(cols:number,rows:number,low=0)=>{
    for(let i=1;i<cols;i++)post(i*w/cols,low);
    for(let j=1;j<rows;j++)rail(low+j*(h-low)/rows);
  };
  const arc=(cx:number,cy:number,rx:number,ry:number,start:number,sweep:number)=>{
    const n=Math.ceil(16*sweep/Math.PI);
    let x=cx+rx*Math.cos(start),y=cy+ry*Math.sin(start);
    for(let i=1;i<=n;i++){
      const a=start+sweep*i/n,X=cx+rx*Math.cos(a),Y=cy+ry*Math.sin(a);
      // The section cut clips the upper end of each inclined member.
      lines.push(Y>y?[x,y,X,Y]:[X,Y,x,y]);
      x=X;y=Y;
    }
  };
  const top=h-Math.min(h*.3,.47),x=Math.min(.145,w*.17),z=Math.min(.17,h*.18);
  if(w<.15||h<.15)return lines;
  switch(kind){
    case 'clear':break;
    case 'pair':grid(2,1);break;
    case 'thirds':grid(3,1);break;
    case 'tall':grid(Math.max(2,Math.round(w/.63)),1);break;
    case 'ladder':grid(1,Math.max(3,Math.round(h/.6)));break;
    case 'cross':grid(2,2);break;
    case 'top':rail(top);break;
    case 'fan':rail(top);grid(Math.max(2,Math.round(w/.42)),1,top);break;
    case 'arch':{
      const count=Math.max(1,Math.round(w/1.65)),r=w/(2*count),rise=Math.min(h*.36,r),base=h-rise;
      rail(base);
      for(let j=0;j<count;j++){
        const center=(2*j+1)*r;
        if(j)post(2*j*r);
        post(center,0,h);arc(center,base,r,rise,0,Math.PI);
        for(const sign of [-1,1])lines.push([center,base,center+sign*r*Math.SQRT1_2,base+rise*Math.SQRT1_2]);
      }
      break;
    }
    case 'roundels':{
      const mid=(top+h)/2,r=Math.min((h-top)*.29,w*.105);
      rail(top);
      if(w<.6){
        arc(w/2,mid,r,r,0,2*Math.PI);
        rail(mid,0,w/2-r);rail(mid,w/2+r);
      }else{
        const left=w*.15,right=w-left;
        for(const cx of [left,right])arc(cx,mid,r,r,0,2*Math.PI);
        rail(mid,0,left-r);rail(mid,right+r);
        const a=w*.38,b=w-a;
        rail(mid,left+r,a-r);rail(mid,b+r,right-r);
        arc(a,mid,r,r,Math.PI/2,Math.PI);arc(b,mid,r,r,-Math.PI/2,Math.PI);
        rail(mid-r,a,b);rail(mid+r,a,b);
      }
      const panes=Math.max(1,Math.round(w/.68));
      for(let i=1;i<panes;i++)post(w*i/panes,0,top);
      break;
    }
    case 'medallion':{
      const centre=w/2,mid=h-Math.min(.21,h*.105),r=Math.min(.118,w*.068,(h-mid)*.64);
      const left=w*.20,right=w-left;
      rail(top);rail(h*.43);
      if(r<.026)break;
      arc(centre,mid,r,r,0,2*Math.PI);
      post(centre,mid+r);
      if(w<.57){
        rail(mid,0,centre-r);rail(mid,centre+r);
        break;
      }
      post(left);post(right);
      const radius=centre-r-left;
      arc(centre-r,top,radius,mid-top,Math.PI/2,Math.PI/2);
      arc(centre+r,top,radius,mid-top,0,Math.PI/2);
      rail(h*.30);rail(h*.108,left,right);
      break;
    }
    case 'french':case 'fine':{
      const pitch=kind==='fine'?.34:.54;
      grid(Math.max(2,Math.round(w/pitch)),Math.max(2,Math.round(h/(pitch*1.08))));
      break;
    }
    case 'prairie':case 'border':{
      post(x);post(w-x);rail(z);rail(h-z);
      if(kind==='border'){
        post(w/2,0,z);post(w/2,h-z);
        const rows=Math.max(2,Math.round((h-2*z)/.36));
        for(let j=1;j<rows;j++){
          const y=z+(h-2*z)*j/rows;
          rail(y,0,x);rail(y,w-x);
        }
      }
      break;
    }
    case 'bullseye':case 'kite':{
      const cx=w/2,cy=h*(kind==='kite'?.66:.76),r=Math.min(.26,w*.19,(h-cy)*.7);
      post(cx,0,cy-r);post(cx,cy+r);rail(cy,0,cx-r);rail(cy,cx+r);
      if(kind==='bullseye')arc(cx,cy,r,r,0,2*Math.PI);
      else for(const side of [cx-r,cx+r])lines.push([cx,cy-r,side,cy],[side,cy,cx,cy+r]);
      break;
    }
    case 'gothic':case 'craftsman':{
      const count=Math.max(1,Math.round(w/1.5)),span=w/count;
      grid(count,kind==='gothic'?3:1);
      for(let i=0;i<count;i++){
        const cx=span*(i+.5);
        if(kind==='gothic'){
          post(cx,0,h*2/3);
          arc(cx-span/2,h*2/3,span/2,h/3,0,Math.PI/2);
          arc(cx+span/2,h*2/3,span/2,h/3,Math.PI/2,Math.PI/2);
        }else{
          const rx=span*Math.SQRT1_2,ry=Math.min(h*.46,span*.80),cy=h-Math.min(.52,h*.22)-ry;
          arc(cx,cy,rx,ry,Math.PI/4,Math.PI/2);
          // Meet the shallow arch at two of its actual segment junctions.
          for(const sign of [-1,1])post(cx+sign*rx*Math.sin(Math.PI/16),cy+ry*Math.cos(Math.PI/16));
        }
      }
      break;
    }
    case 'artisan':{
      const end=.85*w;
      lines.push([end,0,0,h/2],[0,h/2,end,h]);
      for(const t of [.34,.56]){
        const left=Math.max(0,2*t-1)*end,low=Math.max(0,.5-t)*h;
        lines.push([left,low,t*end,(1-t)*h/2],[t*end,(1+t)*h/2,left,h-low]);
      }
      break;
    }
    case 'victorian':{
      const count=Math.max(2,Math.round(w/.34)),span=w/count,y=h*.53,r=Math.min(span*.43,h*.1);
      rail(y);
      for(let i=0;i<count;i++){
        const cx=(i+.5)*span;
        post(cx,y+r,h-r);
        for(const side of [i*span,(i+1)*span])lines.push([side,y,cx,y+r],[cx,h-r,side,h]);
      }
      break;
    }
    case 'deco':
      post(x,0,h-z);post(w-x,z);rail(z,x);rail(h-z,0,w-x);
      post(2*x,h-2*z);post(w-2*x,0,2*z);rail(h-2*z,0,2*x);rail(2*z,w-2*x);break;
    case 'diamond':{
      const pitch=w/Math.max(2,Math.round(w/.31)),slope=1.48;
      for(let i=-Math.ceil(h/(pitch*slope));i*pitch<w;i++){
        const start=i*pitch,lo=Math.max(0,start),hi=Math.min(w,start+h/slope);
        if(hi-lo<.01)continue;
        lines.push([lo,(lo-start)*slope,hi,(hi-start)*slope],[w-lo,(lo-start)*slope,w-hi,(hi-start)*slope]);
      }
      break;
    }
  }
  return lines;
}
export function grille(b:Batch,w:Wall,lo:number,hi:number,bottom:number,top:number,cap:number,frame:{style:Frame;material:M},moving=false){
  const {style:{division,bar},material}=frame;
  if(bottom>=cap||hi<=lo)return;
  const depth=moving?.019:.036,alongX=w.axis==='x';
  b.at(alongX?lo:w.line,alongX?w.line:lo,bottom,alongX?0:90,()=>{
    for(const [x,y,X,Y] of divisions(division,hi-lo,top-bottom)){
      if(bottom+y>=cap)continue;
      const z=Math.min(Y,cap-bottom);
      if(x===X)b.box(x,0,y,bar,depth,z-y,material);
      else if(y===Y)b.box((x+X)/2,0,y-bar/2,X-x,depth,Math.min(bar,cap-bottom-y+bar/2),material);
      else{
        // Include the tilted stock's half-thickness in the section cut.
        const rise=bar/2*Math.abs(X-x)/Math.hypot(X-x,Y-y);
        const end=Math.min(Y,cap-bottom-rise);
        if(end>y)b.slope(x,0,y,x+(X-x)*(end-y)/(Y-y),0,end,depth,bar,material);
      }
    }
  });
}
