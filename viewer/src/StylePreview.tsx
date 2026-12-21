import { memo,useEffect,useRef } from 'react';
import { catalogue,oak,type Category,type DesignChoice,type Frame,type Sample } from './designLibrary';
import { divisions } from './styleGeometry';
import type { Look } from './styleLooks';
import { sampleSheet } from './styleMaps';

type Preview={category:Category;choice:DesignChoice}|{look:Look};
const samples=new WeakMap<Sample,Omit<ReturnType<typeof sampleSheet>,'depth'>>();
function swatch(sample:Sample){
  let saved=samples.get(sample);
  if(!saved){
    const {width,height,color}=sampleSheet(sample,180);
    saved={width,height,color};samples.set(sample,saved);
  }
  return saved;
}

// The board is drawn in a 160 × 88 frame. Crop repeats at their real aspect ratio.
function paint(canvas:HTMLCanvasElement,preview:Preview){
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Cannot create a canvas for the design preview.');
  const g=context;
  const css=getComputedStyle(canvas);
  const light=css.getPropertyValue('--cp-surface'),ink=css.getPropertyValue('--cp-text'),soft=css.getPropertyValue('--cp-border');
  const rect=(x:number,y:number,w:number,h:number,fill:string)=>{
    g.fillStyle=fill;g.fillRect(x,y,w,h);
  };
  function tile(s:Sample,x:number,y:number,w:number,h:number,metres:number){
    const {color,width,height}=swatch(s),u=w*width/metres,v=w*height/metres;
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    for(let X=x;X<x+w-.001;X+=u)for(let Y=y+h;Y>y+.001;Y-=v)
      g.drawImage(color,X,Y-v,u+.1,v+.1);
    g.restore();
  }
  function line(x:number,y:number,X:number,Y:number,weight=1,color=ink){
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=weight;g.strokeStyle=color;g.stroke();
  }
  function panel(x:number,y:number,w:number,h:number,t:number){
    g.save();g.globalAlpha=.48;g.strokeStyle=ink;g.lineWidth=1;
    g.strokeRect(x,y,w,h);
    if(t){g.strokeRect(x+t,y+t,w-2*t,h-2*t);line(x+t,y+h-t+1,x+w-t,y+h-t+1,1,light);}
    g.restore();
  }
  function glass(frame:Frame,x:number,y:number,w:number,h:number,metres:number){
    const stroke=`#${frame.sample.color.toString(16).padStart(6,'0')}`,scale=w/metres;
    const wash=g.createLinearGradient(x,y,x+w,y+h);
    wash.addColorStop(0,soft);wash.addColorStop(.55,light);wash.addColorStop(.56,soft);wash.addColorStop(1,light);
    g.fillStyle=wash;g.fillRect(x,y,w,h);
    g.save();g.shadowColor=ink;g.shadowBlur=1.5;g.strokeStyle=stroke;
    g.lineWidth=Math.max(1.2,frame.bar*scale*1.55);g.strokeRect(x,y,w,h);
    for(const [a,b,c,d] of divisions(frame.division,metres,h/scale))
      line(x+a*scale,y+h-b*scale,x+c*scale,y+h-d*scale,Math.max(.8,frame.bar*scale),stroke);
    g.restore();
  }
  g.setTransform(2,0,0,2,0,0);
  rect(0,0,160,88,soft);
  if('look' in preview){
    const {picks,upper}=preview.look;
    const part=<K extends Category,>(key:K,id=picks[key])=>catalogue[key].find(c=>c.id===id)!;
    tile(part('exterior',upper).sample,16,6,118,30,9);
    tile(part('exterior').sample,5,36,150,34,12);
    rect(5,35,150,1,ink);
    for(const x of [25,83])glass(part('window'),x,13,38,17,2.7);
    glass(part('glazing'),16,40,79,29,6);
    tile(part('entry').sample,112,40,15,30,1.1);
    line(125,52,125,61,1,soft);
    for(const [j,key] of (['floor','kitchen','counter','seating'] as const).entries())
      tile(part(key).sample,40*j,73,40,15,key==='seating'?.4:1.2);
    return;
  }
  const {category:key,choice:option}=preview;
  const {sample:s}=option;
  if('division' in option){
    glass(option,10,6,140,76,key==='glazing'?4.6:2.35);
  }else if('island' in option){
    const {insert}=option,display=option.profile==='glazed',t=option.profile==='shaker'||insert?6:option.profile==='slim'||display?2:0;
    function front(x:number,y:number,w:number,h:number){
      if(insert)tile(insert,x+t,y+t,w-2*t,h-2*t,.42);
      panel(x,y,w,h,t);
    }
    tile(s,0,0,160,88,2.1);
    for(let j=0;j<4;j++)front(j*40,0,40,88);
    if(display){
      tile(option.island,0,0,120,48,1.6);
      for(let j=0;j<4;j++){
        const x=j*30;
        tile(s,x+2,2,26,44,.4);
        for(const y of [12,23,34,45]){
          line(x+2,y,x+28,y,1.4,soft);
          for(let i=0;i<3;i++)rect(x+5+i*7,y-5,4,4,light);
        }
        g.globalAlpha=.26;line(x+7,43,x+23,5,6,light);g.globalAlpha=1;
      }
    }
    rect(0,48,115,40,light);tile(display?s:option.island,0,52,112,36,1.45);
    front(0,52,56,36);front(56,52,56,36);
    if(option.profile==='reeded'){
      g.globalAlpha=.36;
      for(let x=1;x<160;x+=3)line(x,0,x,x<115?48:88);
      g.globalAlpha=1;
    }
  }else if('chair' in option){
    rect(0,0,160,88,light);
    const pad=(x:number,y:number,w:number,h:number,r:number)=>{
      g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
      tile(s,x,y,w,h,w*.014);
      g.globalAlpha=.45;g.strokeStyle=ink;g.lineWidth=1.6;g.stroke();g.restore();
    };
    if(option.sofa==='modular'){
      for(const x of [12,58,104]){pad(x,21,44,22,8);pad(x,40,44,25,8);}
      pad(12,35,14,14,6);pad(134,35,14,14,6);
    }else{
      for(const x of [20,137])rect(x,55,4,12,ink);
      pad(20,17,60,28,7);pad(80,17,60,28,7);
      if(option.sofa==='bench'){
        pad(20,43,120,13,5);rect(15,55,130,3,ink);
        for(const x of [15,139])rect(x,34,6,23,ink);
      }else{
        pad(20,52,120,11,3);pad(21,42,59,12,4);pad(80,42,59,12,4);
        pad(12,33,12,30,5);pad(136,33,12,30,5);
      }
    }
    tile(s,0,72,160,16,.42);
  }else if('construction' in option){
    rect(0,0,160,88,light);
    const open=option.construction==='steel';
    if(open)line(15,86,139,39,4);
    if(option.rail==='glass'){g.globalAlpha=.56;line(16,63,143,15,23,soft);g.globalAlpha=1;}
    for(let i=0;i<6;i++){
      const x=16+i*21,y=76-i*8;
      tile(s,x,y,23,open?4:12,.31);
      if(option.rail!=='glass'){
        line(x+3,y,x+3,y-25);
        if(option.rail==='bars')line(x+13,y,x+13,y-29);
        if(option.rail==='slats')for(const dx of [7,14])tile(oak,x+dx,y-25-dx*.38,3,25,.036);
        if(option.rail==='iron'){g.beginPath();g.ellipse(x+13,y-14,4,10,0,0,2*Math.PI);g.stroke();}
        if(option.rail==='mesh')for(let k=0;k<3;k++)line(x+3,y-k*6,x+24,y-8-k*6,.6);
      }
    }
    line(15,52,145,2,2);
  }else if('style' in option||'profile' in option){
    const profile='style' in option?option.style:option.profile;
    tile(s,0,0,160,88,1.6);
    rect(55,0,50,88,soft);
    tile(s,60,4,40,84,1);
    if(['panel','beaded','paneled'].includes(profile)){
      panel(64,8,32,44,3);panel(64,56,32,27,3);
    }else if(profile==='reeded'||profile==='frosted'){
      rect(62,6,34,78,light);
      g.globalAlpha=.38;
      if(profile==='reeded')for(let x=63;x<96;x+=2)line(x,6,x,84,1,ink);
      line(66,72,92,16,7,soft);g.globalAlpha=1;
    }else if(profile==='rustic'||profile==='glazed'){
      const h=profile==='rustic'?31:73;
      rect(65,9,30,h,light);line(80,9,80,9+h,1.6);
      for(let j=1;j<3;j++)line(65,9+j*h/3,95,9+j*h/3,1.6);
    }else if(profile==='modern'||profile==='inlay'){
      for(const y of [18,71])line(60,y,100,y,.8,soft);
    }
    line(96,40,96,52,2);line(91,47,96,47,1.5);
  }else{
    const tall=s.pattern==='bead'||s.pattern==='dado'||s.pattern==='framed';
    const span=key==='counter'?1.6:tall?5.2:s.pattern==='leaves'||s.pattern==='green'?1.25:Math.max(1.35,Math.min(3.8,3*s.u));
    tile(s,0,0,160,88,span);
  }
}

export const StylePreview=memo(function StylePreview(props:Preview){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){paint(canvas,props);observer.disconnect();}
    },{rootMargin:'240px'});
    observer.observe(canvas);
    return ()=>observer.disconnect();
  },[props]);
  return <canvas aria-hidden="true" width="320" height="176" ref={ref}/>;
});
