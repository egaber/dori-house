// Walking and looking around in the built file: the breeze switch, the work done per frame, and a picture without traces.
// It prints the frame rate of this computer. Set DORI_MIN_FPS to fail below a certain one.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL,fileURLToPath } from 'node:url';

const exe=process.env.CHROME_PATH||chromium.executablePath(),output=process.env.DORI_SCREENSHOTS,wanted=Number(process.env.DORI_MIN_FPS||0);
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const file=pathToFileURL(fileURLToPath(new URL('../../Dori House.html',import.meta.url))),problems=[];
const button=(p,name)=>p.getByRole('button',{name,exact:true});

const context=await browser.newContext({offline:true,viewport:{width:1440,height:860}});
await context.addInitScript(()=>{
  const drawn=window.__drawn={calls:0};
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const draw=WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name]=function(...args){drawn.calls++;return draw.apply(this,args);};
  }
});
const page=await context.newPage();page.setDefaultTimeout(60000);
page.on('pageerror',e=>problems.push(e.message));
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/GL_INVALID_|GL_OUT_OF_MEMORY|Framebuffer is incomplete|feedback loop/i.test(m.text()))problems.push(m.text().slice(0,400));});
async function load(query=''){
  const url=new URL(file);url.search=query;await page.goto(url.href);
  const viewer=page.locator('main[data-ready]:not([data-ready="loading"])');await viewer.waitFor({timeout:180000});
  assert.equal(await viewer.getAttribute('data-ready'),'yes',problems.join('\n'));
}
async function shot(name){
  const box=await page.locator('.scene').boundingBox();
  // The controls lie over the lower half.
  const image=await page.screenshot({clip:{x:box.x,y:box.y+90,width:box.width-90,height:box.height*.5},timeout:120000});
  if(output&&name)await page.screenshot({path:join(output,`${name}.png`)});
  return image.toString('base64');
}
const changed=(a,b)=>page.evaluate(async images=>{
  const [p,q]=await Promise.all(images.map(async image=>{
    const im=await createImageBitmap(new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'})),c=document.createElement('canvas');
    c.width=480;c.height=160;const g=c.getContext('2d');g.drawImage(im,0,0,480,160);im.close();return g.getImageData(0,0,480,160).data;
  }));
  let n=0;
  for(let i=0;i<p.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(p[i+k]-q[i+k])))>10)n++;
  return n/(p.length/4);
},[a,b]);
const calls=()=>page.evaluate(()=>window.__drawn.calls);
/** Draw calls while nobody touches anything. */
async function idle(ms=1200){const before=await calls();await page.waitForTimeout(ms);return await calls()-before;}
/** Wait until the picture has finished sharpening. On a busy computer a single frame can take most of a second. */
async function settled(){for(let i=0,quiet=0;i<90;i++){quiet=await idle(300)?0:quiet+1;if(quiet===4)return;}assert.fail('the picture never comes to rest');}
async function visit(name){
  const before=await calls();
  await page.locator('#viewpoint').selectOption({label:name});
  for(let i=0;i<100&&await calls()===before;i++)await page.waitForTimeout(50);
  await settled();
}
/** Hold keys and measure the frames in between. */
async function hold(keys,ms){
  await page.locator('.scene').focus();
  await page.evaluate(()=>{const times=window.__times=[];(function next(t){if(window.__times!==times)return;if(t)times.push(t);requestAnimationFrame(next);})();});
  const before=await calls();
  for(const k of keys)await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  const times=await page.evaluate(()=>{const t=window.__times;window.__times=undefined;return t;}),work=await calls()-before;
  for(const k of keys)await page.keyboard.up(k);
  const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
  return {fps:1000*gaps.length/gaps.reduce((a,b)=>a+b,0),slow:gaps[Math.floor(gaps.length*.95)],calls:work/gaps.length};
}
const pose=()=>page.getByTestId('pose').textContent();

try{
  await load();
  const wind=button(page,'Breeze'),pressed=()=>wind.getAttribute('aria-pressed');
  assert.equal(await pressed(),'false','the first visit starts in still air');
  assert.equal(await wind.isVisible(),true);

  // At rest nothing is drawn at all, so the graphics card can rest too.
  await visit('In the garden');
  assert.equal(await idle(),0,'drawing goes on although nothing moves');
  const still=await shot('motion-still');
  await wind.click();assert.equal(await pressed(),'true');
  await page.waitForTimeout(900);
  assert.ok(await idle()>50,'the breeze does not move anything');
  assert.ok(await changed(still,await shot('motion-breeze'))>.01,'the leaves stand still in the wind');
  await page.reload();await page.locator('main[data-ready=yes]').waitFor({timeout:180000});
  assert.equal(await pressed(),'true','the choice is forgotten');
  await wind.click();assert.equal(await pressed(),'false');
  await visit('In the garden');assert.equal(await idle(),0,'the breeze goes on after it is turned off');
  await button(page,'Switch to Classic').click();
  assert.equal(await pressed(),'false');assert.equal(await wind.isVisible(),true,'the Classic toolbar has no breeze switch');
  await button(page,'Switch to Studio').click();

  // A frame of the walk must stay small enough for any computer: few draw calls, whatever is in view.
  const rows=[];
  for(const [spot,keys] of [['Garden living',['ArrowLeft']],['Garden living',['KeyW']],['In the garden',['KeyW','ArrowLeft']],['Garden terrace',['KeyW']],['Pool garden',['ArrowRight']],['Primary suite doors',['ArrowLeft']],['Roof lounge',['KeyW','ArrowRight']]]){
    await visit(spot);
    const before=await pose(),r=await hold(keys,1800);
    assert.notEqual(await pose(),before,`${spot}: the visitor does not move`);
    assert.ok(r.calls<520,`${spot}: ${r.calls.toFixed(0)} draw calls per frame`);
    rows.push({spot,keys:keys.join(' + '),'frames/s':+r.fps.toFixed(1),'95% within (ms)':+r.slow.toFixed(1),'draw calls':Math.round(r.calls)});
  }
  console.table(rows);
  if(wanted)for(const r of rows)assert.ok(r['frames/s']>=wanted,`${r.spot}: ${r['frames/s']} frames per second`);

  // The picture at the end of a walk is the same as one drawn from nothing: no trails and no leftovers.
  for(const [spot,keys] of [['Garden terrace',['ArrowLeft']],['Garden living',['KeyD','ArrowRight']]]){
    await visit(spot);await hold(keys,700);await settled();
    const walked=await shot(`motion-walked-${spot.toLowerCase().replaceAll(' ','-')}`),size=page.viewportSize();
    await page.setViewportSize({...size,height:size.height-60});await settled();
    await page.setViewportSize(size);await settled();
    const difference=await changed(walked,await shot());
    assert.ok(difference<.012,`${spot}: ${(100*difference).toFixed(1)}% of the picture still shows the walk`);
  }

  // A change at rest is drawn in full detail too. Going there and back must end in the very same picture.
  await visit('Garden terrace');
  const noon=await shot();
  for(const light of ['Golden hour','Daylight']){
    const before=await calls();
    await button(page,light).click();await settled();
    assert.ok(await calls()-before>1500,`${light}: the picture is not finished`);
  }
  const back=await changed(noon,await shot('motion-daylight'));
  assert.ok(back<.002,`${(100*back).toFixed(2)}% of the picture differ after another light and back`);

  // Looking around with the mouse.
  await visit('Garden living');
  const box=await page.locator('.scene').boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.45,from=await pose();
  await page.mouse.move(x,y);await page.mouse.down();
  for(let i=1;i<=12;i++){await page.mouse.move(x+i*14,y);await page.waitForTimeout(16);}
  await page.mouse.up();
  assert.notEqual(await pose(),from,'dragging does not turn the view');
  await settled();
  assert.deepEqual(problems,[]);
  console.log('Passed: breeze switch, nothing drawn at rest, small frames on the move, no traces of a walk, mouse look.');
}finally{await browser.close();}