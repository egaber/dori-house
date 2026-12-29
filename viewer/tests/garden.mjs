// The Garden and Stone panels in the built file: layouts, trees, green walls, wind, water, stone and links.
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
  // Still air is the default. The panel and the toolbar share one switch.
  const wind=page.getByRole('button',{name:'Breeze',exact:true});
  assert.equal(await wind.getAttribute('aria-pressed'),'false');await page.waitForTimeout(1200);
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
  assert.equal(await wind.getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Pause the breeze'}).click();
  for(const light of ['Golden hour','Night','Daylight']){
    await page.getByRole('button',{name:light,exact:true}).click();await page.waitForTimeout(1200);
    const image=await view(page,`garden-${light.replace(' ','-').toLowerCase()}`);
    assert.ok((await compare(page,image,image)).colors>90,`${light} is blank`);
  }
  const setting=key=>new URL(page.url()).searchParams.get(key);
  // Bare walls look different from green ones.
  const green=await view(page,'garden-green');
  await page.locator('[data-green=garden]').click();await page.waitForTimeout(1500);
  assert.equal(setting('greenWalls'),'wells');
  assert.ok((await compare(page,green,await view(page,'garden-bare'))).changed>.02,'the ivy is still on the walls');
  await page.locator('[data-green=wells]').click();assert.equal(setting('greenWalls'),'off');
  await page.locator('[data-green=garden]').click();await page.locator('[data-green=wells]').click();assert.equal(setting('greenWalls'),null);
  // Every place for a tree can be reached from the panel, also with the keyboard.
  const places=page.locator('.treeMap [data-tree-slot]'),willow=page.locator('[data-tree-slot="plan.2"]');
  assert.ok(await places.count()>=8);
  await willow.focus();await page.keyboard.press('Enter');
  await page.locator('.gardenPanel [data-tree-choice=olive]').click();await page.waitForTimeout(800);
  assert.equal(setting('trees'),'plan.2.olive');
  assert.match(await willow.getAttribute('aria-label'),/^Olive/);
  await page.getByRole('button',{name:'Original trees'}).click();assert.equal(setting('trees'),null);
  await willow.click();assert.ok(await page.locator('.treeRing.chosen').count()>10);
  await page.getByRole('button',{name:'Close garden options'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.treeRing.chosen')].every(e=>e.style.display==='none'));

  // A click on a tree opens the same choices beside it.
  await page.locator('#viewpoint').selectOption('Garden terrace');await page.waitForTimeout(2500);
  const scene=await page.locator('.scene').boundingBox(),card=page.locator('.treePicker');
  assert.equal(await card.count(),0);
  const spot=[scene.x+scene.width*.86,scene.y+scene.height*.33];
  await page.mouse.move(...spot);await page.waitForFunction(()=>document.querySelector('.scene').style.cursor==='pointer');
  const grown=await view(page,'tree-before');
  await page.mouse.click(...spot);await card.waitFor();
  const chosen=await card.locator('h2').innerText();assert.match(chosen,/Weeping willow/);
  await card.locator('[data-tree-choice=pomegranate]').click();await page.waitForTimeout(2200);
  assert.equal(setting('trees'),'plan.2.pomegranate');assert.match(await card.locator('h2').innerText(),/Pomegranate/);
  assert.ok((await compare(page,grown,await view(page,'tree-replaced'))).changed>.04,'the same tree still stands there');
  await card.getByRole('button',{name:'Remove'}).click();await page.waitForTimeout(900);assert.equal(setting('trees'),'plan.2.none');
  await card.getByRole('button',{name:/^Original/}).click();assert.equal(setting('trees'),null);
  await page.keyboard.press('Escape');await card.waitFor({state:'detached'});
  // Dragging looks around and leaves the trees alone.
  await page.mouse.move(...spot);await page.mouse.down();await page.mouse.move(spot[0]-120,spot[1],{steps:5});await page.mouse.up();await page.waitForTimeout(300);
  assert.equal(await card.count(),0);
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

  // The gardens belong to every plan of the house, and stay when another plan is chosen.
  const older=await open('?plan=placement&garden=east&trees=front.lemon');
  await older.getByRole('button',{name:'Garden',exact:true}).click();
  assert.equal(await older.locator('[data-yard-choice]').count(),6);
  assert.equal(await older.locator('[data-yard-choice=east]').getAttribute('aria-pressed'),'true');
  await older.waitForTimeout(1500);last=await view(older,'older-east');
  await older.locator('[data-yard-choice=lawn]').click();await older.waitForTimeout(1500);
  assert.ok((await compare(older,last,await view(older,'older-lawn'))).changed>.05);
  await older.getByRole('button',{name:'Close garden options'}).click();
  for(const stop of ['Pool garden','Lightwell facade']){
    await older.locator('#viewpoint').selectOption(stop);await older.waitForTimeout(1500);
    const image=await view(older,`older-${stop.replace(' ','-').toLowerCase()}`);assert.ok((await compare(older,image,image)).colors>90,stop);
  }
  await older.getByLabel('Plan option').selectOption('sketch');
  await older.waitForURL(u=>u.searchParams.get('plan')==='sketch');
  await older.locator('main[data-ready=yes]').waitFor({timeout:180000});
  assert.deepEqual(['garden','trees'].map(k=>new URL(older.url()).searchParams.get(k)),['lawn','front.lemon']);
  await older.context().close();
  assert.deepEqual(problems,[]);
  console.log('Passed: six gardens on every plan, trees, green walls, wind, water by day and night, stone facade, links and phone.');
}finally{await browser.close();}
