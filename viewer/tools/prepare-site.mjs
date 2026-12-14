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
      if(i===0){
        const sky=document.createElement('canvas');sky.width=2048;sky.height=1024;
        const s=sky.getContext('2d');
        s.drawImage(image,0,0,800,230,0,0,1024,1024);
        s.save();s.translate(2048,0);s.scale(-1,1);s.drawImage(image,0,0,800,230,0,0,1024,1024);s.restore();
        const fade=s.createLinearGradient(0,200,0,750);
        fade.addColorStop(0,'rgba(188,210,229,0)');fade.addColorStop(1,'rgb(188,210,229)');
        s.fillStyle=fade;s.fillRect(0,0,2048,1024);
        skyTexture=sky.toDataURL('image/webp',.90).split(',')[1];
      }
      // These four views face the boundaries, rather than looking down the plot.
      const crops={1:700,5:560,8:680,10:600};
      if(!(i in crops))return {reference,skyTexture};
      const pixels=g.getImageData(0,0,c.width,c.height),p=pixels.data,w=c.width,h=c.height;
      const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
      const roofs={
        1:[[0,0],[195,0],[440,258],[485,270],[530,278],[545,290],[640,205],[680,265],[750,280],[820,270],[865,0],[1280,0]],
        5:[[0,0],[388,0],[630,128],[555,350],[585,332],[630,252],[685,225],[745,246],[790,260],[840,285],[920,240],[1035,185],[1110,170],[1170,70],[1280,0]],
        8:[[0,68],[75,96],[170,145],[290,278],[380,310],[460,245],[990,31],[1280,220]],
        10:[[0,0],[340,0],[485,146],[570,180],[636,140],[755,60],[920,166],[950,260],[1050,250],[1160,220],[1280,180]],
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
        if(seen[k]||Math.floor(k/w)<skyline(k%w)-5)p[k*4+3]=0;
        // Remove isolated blue gaps between leaves without eating shaded plaster.
        else if(k/w<skyline(k%w)+35&&p[k*4+2]>115&&p[k*4+2]>p[k*4]*1.3&&p[k*4+2]>p[k*4+1]*1.08)p[k*4+3]=0;
      }
      g.putImageData(pixels,0,0);
      const cut=document.createElement('canvas');cut.width=w;cut.height=crops[i];
      cut.getContext('2d').drawImage(c,0,0);
      return {reference,cutout:cut.toDataURL('image/webp',.92).split(',')[1]};
    },{data,i});
    await writeFile(new URL(`reference-${String(i).padStart(2,'0')}.webp`,out),Buffer.from(result.reference,'base64'));
    if(result.cutout)await writeFile(new URL(`boundary-${i}.webp`,out),Buffer.from(result.cutout,'base64'));
    if(result.skyTexture)await writeFile(new URL('sky.webp',out),Buffer.from(result.skyTexture,'base64'));
    console.log(`${i}: ${names[i]}${result.cutout?' + sky-masked boundary':''}`);
  }
}finally{await browser.close();}
