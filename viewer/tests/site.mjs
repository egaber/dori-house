import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { copyFile,mkdtemp,mkdir,rm,rmdir,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir=await mkdtemp(join(tmpdir(),'dori-site-')),file=join(dir,'Tour.html');
await copyFile(new URL('../../Dori House.html',import.meta.url),file);
const exe=process.env.CHROME_PATH||chromium.executablePath(),output=process.env.DORI_SCREENSHOTS;
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
async function ready(page){
  // Shader compilation in software WebGL can stall animation frames on cold
  // starts. Check the application state, including explicit setup errors.
  await page.waitForFunction(()=>['yes','error'].includes(document.querySelector('main')?.dataset.ready),null,{polling:500,timeout:240000});
  assert.equal(await page.locator('main').getAttribute('data-ready'),'yes',await page.locator('.splash details').allTextContents().then(lines=>lines.join(' ')));
}
try{
  const errors=[],external=[],context=await browser.newContext({offline:true,viewport:{width:1440,height:960}});
  const page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^(https?:|file:)/.test(r.url())&&r.url().split('?')[0]!==pathToFileURL(file).href)external.push(r.url());});
  await page.goto(pathToFileURL(file).href+'?plan=placement&worktop=marble&islandFront=glass&glazing=panorama',{waitUntil:'domcontentloaded'});await ready(page);
  assert.equal(await page.locator('main').getAttribute('data-site'),'real');
  await page.getByRole('button',{name:'Site',exact:true}).click();
  const street=page.getByRole('link',{name:'Google Maps · South'});
  const maps=new URL(await street.getAttribute('href'));
  assert.equal(maps.origin,'https://www.google.com');
  assert.equal(maps.pathname,'/maps/search/');
  assert.equal(maps.searchParams.get('api'),'1');
  assert.equal(maps.searchParams.get('query'),'יעקב דורי 50, רעננה, ישראל');
  assert.equal(await street.getAttribute('target'),'_blank');
  assert.ok((await street.getAttribute('rel')).includes('noopener'));
  await page.locator('#viewpoint').selectOption('South frontage · front house');
  assert.equal(await page.locator('main').getAttribute('data-floor'),'G');
  const pose=()=>page.getByTestId('pose').textContent();
  const capture=async name=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const image=await page.locator('.scene').screenshot();
    if(output)await page.screenshot({path:join(output,name+'.png')});
    return image;
  };
  await page.locator('#viewpoint').selectOption('Real site · rear gate');
  const before=await pose(),real=await capture('real-rear');
  await page.getByRole('button',{name:'Study',exact:true}).click();
  assert.equal(await pose(),before);assert.equal(new URL(page.url()).searchParams.get('site'),'study');
  const study=await capture('study-rear');assert.ok(!real.equals(study));
  const changedArea=(first,second)=>page.evaluate(async images=>{
    const samples=[];
    for(const image of images){
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'}));
      const canvas=document.createElement('canvas');canvas.width=96;canvas.height=64;
      const g=canvas.getContext('2d');g.drawImage(bitmap,0,0,96,64);bitmap.close();
      samples.push(g.getImageData(0,0,96,64).data);
    }
    let changed=0;
    // Measure the glass and view, excluding the finish buttons, map and floor selector.
    for(let y=12;y<55;y++)for(let x=20;x<76;x++){
      const i=4*(y*96+x);
      if(Math.abs(samples[0][i]-samples[1][i])+Math.abs(samples[0][i+1]-samples[1][i+1])+Math.abs(samples[0][i+2]-samples[1][i+2])>45)changed++;
    }
    return changed/(56*43);
  },[first.toString('base64'),second.toString('base64')]);
  const difference=await changedArea(real,study);
  assert.ok(difference>.20,`Photographed surroundings must substantially change the view, not just controls: ${difference}`);
  await page.getByRole('button',{name:'Real site',exact:true}).click();assert.equal(await pose(),before);
  await page.locator('#viewpoint').selectOption('Yaakov Dori · south view');
  const indoor=await pose(),day=await capture('real-south');
  assert.match(indoor,/Walk · G · 5\.390, 1\.350/);
  await page.getByRole('button',{name:'Study',exact:true}).click();
  const empty=await capture('study-south');assert.equal(await pose(),indoor);
  const indoorChange=await changedArea(day,empty);
  assert.ok(indoorChange<.15,`The street should be screened from the living room: ${indoorChange}`);
  await page.getByRole('button',{name:'Real site',exact:true}).click();
  await page.getByRole('button',{name:'Night',exact:true}).click();
  assert.ok(await changedArea(day,await capture('night-south'))>.6);
  assert.equal(await pose(),indoor);
  await page.getByRole('button',{name:'Golden hour',exact:true}).click();await capture('late-south');
  await page.getByRole('button',{name:'Daylight',exact:true}).click();
  await page.locator('#viewpoint').selectOption('Pool garden');
  const pool=await capture('pool-garden'),poolPose=await pose();
  await page.getByRole('button',{name:'Study',exact:true}).click();
  const poolChange=await changedArea(pool,await capture('pool-garden-study'));
  assert.equal(await pose(),poolPose);
  assert.ok(poolChange<.10,`The screen behind the pool should hide the street in both modes: ${poolChange}`);
  await page.getByRole('button',{name:'Real site',exact:true}).click();
  await page.getByRole('button',{name:'Night',exact:true}).click();
  assert.ok(await changedArea(pool,await capture('pool-garden-night'))>.55);
  await page.getByRole('button',{name:'Daylight',exact:true}).click();
  for(const [floor,name] of [['F','first floor'],['A','terrace']]){
    await page.locator('#viewpoint').selectOption(`Yaakov Dori · ${name}`);
    assert.equal(await page.locator('main').getAttribute('data-floor'),floor);
    const outdoor=await capture('real-south-'+floor);
    if(floor==='A'){
      await page.getByRole('button',{name:'Study',exact:true}).click();
      const roofChange=await changedArea(outdoor,await capture('study-south-A'));
      assert.ok(roofChange>.32,`The real street must still be visible over the glass guard: ${roofChange}`);
      await page.getByRole('button',{name:'Real site',exact:true}).click();
    }
  }
  await page.locator('#viewpoint').selectOption('South roof terrace');await capture('roof-glass');
  await page.locator('#viewpoint').selectOption('South gates');await capture('entrance-gates');
  await page.locator('#viewpoint').selectOption('South glazing');await capture('real-south-living');
  for(const [name,label] of [['Real site · timber neighbour','real-neighbour'],['Real site · garden panorama','real-house'],['Real site · street','real-street'],['Garden living','real-interior'],['Terrace','real-terrace']]){
    await page.locator('#viewpoint').selectOption(name);await capture(label);
  }
  await page.getByRole('button',{name:'Site photos · 14'}).click();
  const dialog=page.getByRole('dialog',{name:'Real plot photographs'});
  await dialog.getByRole('complementary',{name:'Southern street frontage'}).waitFor();
  assert.equal(await dialog.getByRole('link',{name:'Google Maps · South'}).getAttribute('href'),maps.href);
  assert.equal(await dialog.locator('.siteThumbnails button').count(),14);
  for(let i=0;i<14;i++){
    await dialog.locator('.siteThumbnails button').nth(i).click();
    const size=await dialog.locator('figure>img').evaluate(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight];});
    assert.deepEqual(size,[1280,960]);
  }
  await dialog.getByRole('button',{name:'Next site photograph'}).click();
  assert.equal(await dialog.locator('.siteThumbnails button').first().getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Go to Ground floor'}).click();
  const tracingRear=process.env.DORI_SITE_TRACE==='1';
  await page.locator('#viewpoint').selectOption(tracingRear?'Real site · rear gate':'Yaakov Dori · south view');
  await page.getByRole('button',{name:'Take a photo'}).click();
  await page.getByRole('link',{name:'Save PNG'}).waitFor();
  const photo=await page.locator('.photoFrame img').evaluate(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight];});
  assert.equal(Math.max(...photo),1920);
  const refine=tracingRear||process.env.DORI_SITE_TRACE==='south';
  const snapshot=output||refine?await page.locator('.photoFrame img').evaluate(im=>{
    const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
    c.getContext('2d').drawImage(im,0,0);return c.toDataURL('image/png');
  }):'';
  if(output)await writeFile(join(output,tracingRear?'rear.png':'Yaakov Dori.png'),Buffer.from(snapshot.split(',')[1],'base64'));
  if(refine){
    await page.getByLabel('Photo quality').selectOption('proof');
    await page.getByRole('button',{name:'Refine lighting'}).click();
    await page.waitForFunction(()=>document.querySelector('.photoCaption')?.textContent?.includes('16 ray-traced samples')||document.querySelector('.photoStatus')?.textContent?.includes('unchanged'),null,{timeout:300000});
    assert.ok((await page.locator('.photoCaption').innerText()).includes('16 ray-traced samples'),await page.locator('.photoStatus').innerText());
    const detail=await page.locator('.photoFrame img').evaluate(async(im,source)=>{
      const urls=[source,im.src],values=[];
      for(const src of urls){
        const image=new Image();image.src=src;await image.decode();
        const c=document.createElement('canvas');c.width=256;c.height=160;const g=c.getContext('2d');g.drawImage(image,0,0,256,160);
        const p=g.getImageData(0,0,256,160).data;let variation=0;
        for(let y=24;y<90;y++)for(let x=45;x<185;x++)variation+=Math.abs(p[(y*256+x)*4+1]-p[(y*256+x+1)*4+1]);
        values.push(variation);
      }
      return values[1]/values[0];
    },snapshot);
    if(tracingRear)assert.ok(detail>.55,`Refinement must preserve photographic detail, not denoise the source photos: ${detail}`);
    else assert.ok(detail>.25,`Refinement must retain detail in the south garden screen: ${detail}`);
    if(output)await page.screenshot({path:join(output,'real-site-refined.png')});
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Study',exact:true}).click();
  await page.getByLabel('Plan option').selectOption('kitchen');
  await ready(page);
  assert.equal(await page.locator('main').getAttribute('data-site'),'study');
  await page.getByRole('button',{name:'Site',exact:true}).click();
  await page.getByRole('button',{name:'Real site',exact:true}).click();
  await page.getByRole('button',{name:'Exterior',exact:true}).click();await capture('real-exterior');
  await page.getByRole('button',{name:'Cutaway',exact:true}).click();await capture('real-cutaway');
  await context.close();
  const mobile=await browser.newContext({offline:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const phone=await mobile.newPage();await phone.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'});await ready(phone);
  await phone.getByRole('button',{name:'Site',exact:true}).tap();
  await phone.getByRole('button',{name:'Study',exact:true}).tap();
  assert.equal(await phone.locator('main').getAttribute('data-site'),'study');
  await phone.getByRole('button',{name:'Real site',exact:true}).tap();
  await phone.locator('#viewpoint').selectOption('Yaakov Dori · south view');
  assert.equal(await phone.locator('main').getAttribute('data-floor'),'G');
  if(output)await phone.screenshot({path:join(output,'mobile-south.png')});
  await phone.getByRole('button',{name:'Site photos · 14'}).tap();await phone.getByRole('dialog',{name:'Real plot photographs'}).waitFor();
  if(output)await phone.screenshot({path:join(output,'mobile-site-photos.png')});
  await mobile.close();
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('Passed: offline file, 3 photo boundaries, screened living room and pool, street above the glass terrace, lighting, 14 photos, same-pose switch, 1920px photo, plan persistence, exterior/cutaway and mobile controls.');
}finally{
  await browser.close();
  await rm(file);await rmdir(dir);
}
