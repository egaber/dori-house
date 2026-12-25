import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { copyFile,mkdtemp,mkdir,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Construction costs, offline: open from the house and from a link, edit, save, export and return.
const dir=await mkdtemp(join(tmpdir(),'dori-costs-')),file=join(dir,'Tour.html'),url=pathToFileURL(file).href;
await copyFile(new URL('../../Dori House.html',import.meta.url),file);
const exe=process.env.CHROME_PATH||chromium.executablePath(),output=process.env.DORI_SCREENSHOTS;
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const errors=[],tabs=['סקירה','שלד','גמרים וחצר','תכנון ואגרות','מפרט','תוכנית עבודה','גאנט','מחירון והנחות'];
async function open(options,address){
  const context=await browser.newContext({offline:true,acceptDownloads:true,...options}),page=await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(address);
  return page;
}
const shot=async(page,name)=>{if(output)await page.screenshot({path:join(output,`costs-${name}.png`)});};
const tab=(page,name)=>page.locator('.costs nav').getByRole('button',{name,exact:true}).click();
const figure=async page=>Number((await page.locator('.costs output b').textContent()).replace(/[^\d]/g,''));
const fits=page=>page.evaluate(()=>{const b=document.querySelector('.costsBody'),r=b.getBoundingClientRect();
  return r.left>=-1&&r.right<=visualViewport.width+1&&b.scrollWidth<=b.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth;});
try{
  const page=await open({viewport:{width:1440,height:900}},url);
  await page.waitForFunction(()=>['yes','error'].includes(document.querySelector('main')?.dataset.ready),null,{polling:500,timeout:240000});
  await page.getByRole('button',{name:'Costs',exact:true}).click();
  await page.locator('.costs').waitFor();
  assert.ok(page.url().endsWith('#costs'));
  const start=await figure(page);
  assert.ok(start>4e6&&start<12e6,`total ${start}`);
  for(const [j,name] of tabs.entries()){await tab(page,name);assert.ok(await fits(page),`${name} fits`);await shot(page,`desktop-${j}`);}

  await tab(page,'שלד');
  await page.getByRole('button',{name:/חפירת מרתף/}).click();
  const price=page.getByLabel('מחיר: מחפר: חפירה והעמסה').first();
  await price.fill('70');await price.press('Enter');
  const dearer=await figure(page);
  assert.ok(dearer>start,'a higher price raises the total');
  await shot(page,'row');
  await page.getByRole('checkbox',{name:'לכלול: חפירת מרתף',exact:true}).uncheck();
  assert.ok(await figure(page)<dearer);
  await page.getByRole('button',{name:'ביטול השינוי האחרון'}).click();
  assert.equal(await figure(page),dearer);
  await page.getByRole('button',{name:'בטון וברזל',exact:true}).click();await shot(page,'concrete');
  await tab(page,'מפרט');
  await page.getByRole('button',{name:/^מפרט גבוה/}).click();
  const high=await figure(page);assert.ok(high>dearer);
  await tab(page,'תוכנית עבודה');
  await page.getByRole('button',{name:'לפי שלבים',exact:true}).click();
  const crew=page.getByLabel('פועלים: טיח פנים',{exact:true});
  await crew.fill('16');await crew.press('Enter');
  assert.equal(await crew.inputValue(),'16');await shot(page,'stages');
  const last=await figure(page);
  assert.ok(last<high,'a shorter schedule needs fewer months of supervision');

  await page.getByLabel('קבצים והדפסה').click();
  const waiting=page.waitForEvent('download');
  await page.getByRole('button',{name:/לקבלנים, ללא מחירים/}).click();
  const sheet=await readFile(await (await waiting).path(),'utf8');
  assert.ok(sheet.startsWith('\ufeff')&&sheet.includes('רפסודה'));

  await page.reload();
  await page.locator('.costs').waitFor();
  assert.equal(await figure(page),last,'changes survive a reload');
  await page.waitForFunction(()=>['yes','error'].includes(document.querySelector('main')?.dataset.ready),null,{polling:500,timeout:240000});
  await page.locator('.costs').press('Escape');
  await page.locator('.costs').waitFor({state:'detached'});
  assert.ok(!page.url().includes('#costs'));
  await page.getByRole('button',{name:'Switch to Classic'}).click();
  for(const width of [1100,1366,1920]){
    await page.setViewportSize({width,height:800});
    const box=await page.getByRole('button',{name:'Costs',exact:true}).boundingBox();
    assert.ok(box&&box.x>=0&&box.x+box.width<=width,`Costs is reachable in Classic at ${width}`);
    await shot(page,`classic-${width}`);
  }
  await page.context().close();

  const phone=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,colorScheme:'dark'},`${url}#costs`);
  await phone.locator('.costs').waitFor();
  for(const [j,name] of tabs.entries()){await tab(phone,name);assert.ok(await fits(phone),`${name} fits a phone`);await shot(phone,`phone-${j}`);}
  await phone.waitForFunction(()=>['yes','error'].includes(document.querySelector('main')?.dataset.ready),null,{polling:500,timeout:240000});
  await phone.getByRole('button',{name:/חזרה לבית/}).tap();
  const button=phone.getByRole('button',{name:'Costs',exact:true}),box=await button.boundingBox();
  assert.ok(box&&box.x>=0&&box.x+box.width<=390,'Costs is reachable on a phone');
  await shot(phone,'phone-house');
  await button.tap();await phone.locator('.costs').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Construction costs: totals, edits, export, reload, link and touch layout passed.');
}finally{
  await browser.close();await rm(dir,{recursive:true,force:true});
}
