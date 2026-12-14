import { chromium } from 'playwright-core';
import { readFile,readdir,mkdir,writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const source=new URL('../../גינה/',import.meta.url),out=new URL('../src/assets/site/',import.meta.url);
await mkdir(out,{recursive:true});
const names=(await readdir(source)).filter(n=>n.endsWith('.jpeg')).sort();
const executablePath=process.env.CHROME_PATH||chromium.executablePath();
const browser=await chromium.launch({...(existsSync(executablePath)?{executablePath}:{channel:'chrome'}),headless:true});
try{
  const page=await browser.newPage();
  for(let i=0;i<names.length;i++){
    const data=(await readFile(new URL(names[i],source))).toString('base64');
    const result=await page.evaluate(async({data,i})=>{
      const image=new Image();image.src=`data:image/jpeg;base64,${data}`;await image.decode();
      const c=document.createElement('canvas'),g=c.getContext('2d');
      c.width=1280;c.height=960;g.drawImage(image,0,0,c.width,c.height);
      const reference=c.toDataURL('image/webp',.84).split(',')[1];
      let skyTexture;
      if(i===7){
        const sky=document.createElement('canvas');sky.width=2048;sky.height=1024;
        const s=sky.getContext('2d');
        s.drawImage(image,1000,0,905,307,0,0,1024,544);
        s.save();s.translate(2048,0);s.scale(-1,1);s.drawImage(image,1000,0,905,307,0,0,1024,544);s.restore();
        const blue=s.createLinearGradient(0,0,0,520);
        blue.addColorStop(0,'rgb(62,119,185)');blue.addColorStop(.65,'rgba(80,145,221,.28)');blue.addColorStop(1,'rgba(97,155,211,.16)');
        s.fillStyle=blue;s.fillRect(0,0,2048,544);
        const fade=s.createLinearGradient(0,354,0,542);
        fade.addColorStop(0,'rgba(188,210,229,0)');fade.addColorStop(1,'rgb(188,210,229)');
        s.fillStyle=fade;s.fillRect(0,0,2048,1024);
        skyTexture=sky.toDataURL('image/webp',.90).split(',')[1];
      }
      // Isolate small sprays of foliage against the sky, not the road, cars
      // or buildings behind them. These are scattered over 3D branches.
      let leaves;
      const sprays={5:[578,220,192,143],7:[881,201,247,152]};
      if(i in sprays){
        const [x,y,w,h]=sprays[i],leaf=document.createElement('canvas'),s=leaf.getContext('2d');
        const scale=image.width/c.width;
        leaf.width=Math.round(w*scale);leaf.height=Math.round(h*scale);
        s.drawImage(image,x*scale,y*scale,w*scale,h*scale,0,0,leaf.width,leaf.height);
        const pixels=s.getImageData(0,0,leaf.width,leaf.height),p=pixels.data;
        for(let k=0;k<p.length;k+=4){
          const u=(k/4%leaf.width+.5)*2/leaf.width-1,v=(Math.floor(k/4/leaf.width)+.5)*2/leaf.height-1;
          const edge=1-u*u-v*v+.055*Math.sin(u*29+v*18)+.03*Math.cos(u*45-v*31);
          const green=p[k+1]-p[k+2],dark=(95-Math.max(p[k],p[k+1],p[k+2]))/40;
          const coverage=Math.min(1,edge*6,Math.max(dark,(green-3)/13),(p[k+1]-p[k]+16)/12,(204-p[k+1])/42);
          p[k+3]=255*Math.max(0,coverage);
          if(i===7&&coverage<1){
            const shade=.67+.33*Math.max(0,coverage);
            p[k]*=shade;p[k+1]*=shade;p[k+2]*=shade*.82;
          }
        }
        s.putImageData(pixels,0,0);
        leaves=leaf.toDataURL('image/webp',.94).split(',')[1];
      }
      const crops={1:700,5:560,8:680};
      if(!(i in crops))return {reference,skyTexture,leaves};
      const pixels=g.getImageData(0,0,c.width,c.height),p=pixels.data,w=c.width,h=c.height;
      const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
      const roofs={
        1:[[0,0],[195,0],[461,263],[810,291],[865,0],[1280,0]],
        5:[[0,0],[398,0],[630,124],[632,242],[745,269],[790,287],[844,292],[1040,194],[1110,170],[1170,70],[1280,0]],
        8:[[0,386],[335,368],[452,287],[460,245],[990,31],[1280,220]],
      };
      const skyline=x=>{
        const points=roofs[i];
        for(let j=1;j<points.length;j++)if(x<=points[j][0]){
          const [a,b]=points[j-1],[X,Y]=points[j];return b+(Y-b)*(x-a)/(X-a);
        }
        return 0;
      };
      const sky=k=>{
        const n=k*4,r=p[n],g=p[n+1],b=p[n+2],x=k%w,y=Math.floor(k/w);
        if(y>skyline(x)+8)return false;
        return (b>r*1.10&&b>g*1.015&&b>100)||(Math.min(r,g,b)>162&&Math.max(r,g,b)-Math.min(r,g,b)<48);
      };
      const add=k=>{if(!seen[k]&&sky(k)){seen[k]=1;queue[tail++]=k;}};
      for(let x=0;x<w;x++)add(x);
      while(head<tail){
        const k=queue[head++],x=k%w,y=Math.floor(k/w);
        if(x>0)add(k-1);if(x<w-1)add(k+1);
        if(y>0)add(k-w);if(y<crops[i]-1)add(k+w);
      }
      for(let k=0;k<w*h;k++){
        const x=k%w,y=Math.floor(k/w);
        const foliage=(i===8&&x<452&&y<387)||(i===1&&x>460&&y<295)||(i===5&&x>630&&x<885&&y<310);
        if(i===5&&x>577&&x<634&&y>143&&y<310&&x>620-(y-143)*.42&&p[k*4+2]>p[k*4+1]+2)p[k*4+3]=0;
        else if(seen[k]||(!foliage&&y<skyline(x)-5))p[k*4+3]=0;
        // Remove isolated blue gaps between leaves without eating shaded plaster.
        else if((foliage||y<skyline(x)+35)&&p[k*4+2]>115&&p[k*4+2]>p[k*4]*1.16&&p[k*4+2]>p[k*4+1]*1.035)p[k*4+3]=0;
      }
      g.putImageData(pixels,0,0);
      const cut=document.createElement('canvas');cut.width=w;cut.height=crops[i];
      cut.getContext('2d').drawImage(c,0,0);
      return {reference,leaves,cutout:cut.toDataURL('image/webp',.92).split(',')[1]};
    },{data,i});
    await writeFile(new URL(`reference-${String(i).padStart(2,'0')}.webp`,out),Buffer.from(result.reference,'base64'));
    if(result.cutout)await writeFile(new URL(`boundary-${i}.webp`,out),Buffer.from(result.cutout,'base64'));
    if(result.leaves)await writeFile(new URL(`leaves-${i}.webp`,out),Buffer.from(result.leaves,'base64'));
    if(result.skyTexture)await writeFile(new URL('sky.webp',out),Buffer.from(result.skyTexture,'base64'));
    console.log(`${i}: ${names[i]}${result.cutout?' + sky-masked boundary':''}`);
  }
}finally{await browser.close();}
