// The Garden and Stone panels in the built file: layouts, wind, water, stone and links.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL,fileURLToPath } from 'node:url';

const exe=process.env.CHROME_PATH||chromium.executablePath(),output=process.env.DORI_SCREENSHOTS;
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const file=pathToFileURL(fileURLToPath(new URL('../../Dori House.html',import.meta.url))),problems=[],suppliers=new Set();
async function open(query,options={}){
  const context=await browser.newContext({viewport:{width:1280,height:820},...options}),page=await context.newPage();page.setDefaultTimeout(60000);
  // Supplier photographs are the only thing the page may ask the internet for. Answer with an empty picture.
  await context.route(/^https?:/,r=>{suppliers.add(new URL(r.request().url()).host);return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>'});});
  page.on('pageerror',e=>problems.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/GL_INVALID_|GL_OUT_OF_MEMORY|Framebuffer is incomplete/.test(m.text()))problems.push(m.text().slice(0,400));});
  const url=new URL(file);url.search=query;await page.goto(url.href);
  const viewer=page.locator('main[data-ready]:not([data-ready="loading"])');await viewer.waitFor({timeout:180000});
  assert.equal(await viewer.getAttribute('data-ready'),'yes',problems.join('\n'));
  return page;
}
async function view(page,name){
  const clip=await page.locator('.scene').boundingBox(),image=await page.screenshot({clip,timeout:120000});
  if(output&&name)await page.screenshot({path:join(output,`${name}.png`)});
  return image.toString('base64');
}
/** Share of pixels that differ between two pictures, and the number of colours in the second. */
const compare=(page,a,b)=>page.evaluate(async images=>{
  const [p,q]=await Promise.all(images.map(async image=>{
    const im=await createImageBitmap(new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'})),c=document.createElement('canvas');
    c.width=480;c.height=300;const g=c.getContext('2d');g.drawImage(im,0,0,480,300);im.close();return g.getImageData(0,0,480,300).data;
  }));
  let changed=0;const colors=new Set();
  for(let i=0;i<p.length;i+=4){if(Math.max(...[0,1,2].map(k=>Math.abs(p[i+k]-q[i+k])))>10)changed++;colors.add(`${q[i]>>3},${q[i+1]>>3},${q[i+2]>>3}`);}
  return {changed:changed/(p.length/4),colors:colors.size};
},[a,b]);
const garden=page=>new URL(page.url()).searchParams.get('garden');

try{
  const page=await open('?view=garden');
  const cards=page.locator('[data-yard-choice]');
  assert.equal(await cards.count(),6);
  await page.getByRole('button',{name:'Pause the breeze'}).click();await page.waitForTimeout(1200);
  let last=await view(page,'garden-plan');
  for(const id of ['lane','terrace','east','compact','lawn','plan']){
    await page.locator(`[data-yard-choice=${id}]`).click();await page.waitForTimeout(1500);
    assert.equal(garden(page),id==='plan'?null:id);
    const next=await view(page,`garden-${id}`),{changed,colors}=await compare(page,last,next);
    assert.ok(changed>.05&&colors>120,`${id} looks like the layout before it: ${changed}, ${colors} colours`);
    last=next;
  }
  await page.getByRole('button',{name:'Pool',exact:true}).click();await page.waitForTimeout(1800);
  const still=await view(page);await page.waitForTimeout(900);
  assert.ok((await compare(page,still,await view(page))).changed<.002,'the garden moves while the breeze is off');
  await page.getByRole('button',{name:'Play the breeze'}).click();await page.waitForTimeout(1500);
  const windy=await view(page,'garden-wind');await page.waitForTimeout(900);
  const moved=await compare(page,windy,await view(page));
  assert.ok(moved.changed>.01,`leaves and water stand still: ${moved.changed}`);
  await page.getByRole('button',{name:'Pause the breeze'}).click();
  for(const light of ['Golden hour','Night','Daylight']){
    await page.getByRole('button',{name:light,exact:true}).click();await page.waitForTimeout(1200);
    const image=await view(page,`garden-${light.replace(' ','-').toLowerCase()}`);
    assert.ok((await compare(page,image,image)).colors>90,`${light} is blank`);
  }
  await page.getByRole('button',{name:'Close garden options'}).click();
  assert.equal(suppliers.size,0,'nothing is fetched before the Stone panel opens');

  await page.locator('#viewpoint').selectOption('Stone facade');await page.waitForTimeout(1500);
  const plaster=await view(page,'facade-plaster');
  await page.getByRole('button',{name:'Stone',exact:true}).click();
  await page.locator('[data-stone=jerusalem-gold]').click();await page.waitForTimeout(2600);
  assert.match(new URL(page.url()).searchParams.get('stone'),/jerusalem-gold/);
  await page.getByRole('button',{name:'Close stone options'}).click();
  await page.locator('#viewpoint').selectOption('Stone facade');await page.waitForTimeout(1500);
  const clad=await compare(page,plaster,await view(page,'facade-stone'));
  assert.ok(clad.changed>.05,`the facade did not change: ${clad.changed}`);
  assert.ok(suppliers.size>=1,'the panel shows supplier photographs');

  // The address alone rebuilds the same design.
  const link=new URL(page.url());link.searchParams.set('garden','east');
  const again=await open(link.search+'&view=garden');
  assert.equal(await again.locator('[data-yard-choice=east]').getAttribute('aria-pressed'),'true');
  await again.context().close();

  const phone=await open('?view=garden&garden=terrace',{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'the page scrolls sideways on a phone');
  assert.equal(await phone.locator('[data-yard-choice]').count(),6);await view(phone,'garden-phone');
  await phone.context().close();

  const older=await open('?plan=placement');
  await older.getByRole('button',{name:'Garden',exact:true}).click();
  await older.getByRole('button',{name:'Open Main garden'}).waitFor();
  await older.locator('#viewpoint').selectOption('Pool garden');await older.waitForTimeout(1500);
  const front=await view(older,'older-pool');assert.ok((await compare(older,front,front)).colors>90);
  await older.context().close();
  assert.deepEqual(problems,[]);
  console.log('Passed: six gardens, wind, water by day and night, stone facade, links, phone and an older plan.');
}finally{await browser.close();}
