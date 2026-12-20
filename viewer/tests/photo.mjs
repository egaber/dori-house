import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { readFile,mkdir } from 'node:fs/promises';
import { pathToFileURL,fileURLToPath } from 'node:url';
import { join } from 'node:path';

const exe=process.env.CHROME_PATH||chromium.executablePath(),format=process.env.DORI_PHOTO_FORMAT??'proof';
const reality=process.argv.includes('--reality');
const spec={proof:[768,16],gallery:[1600,72],print:[2160,192]}[format];assert.ok(spec);
const output=process.env.DORI_SCREENSHOTS;if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
try{
  const errors=[],requests=[],page=await browser.newPage({offline:true,viewport:{width:1280,height:840}});page.setDefaultTimeout(75000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{
    if(m.type()==='error'||m.type()==='warning'&&/GL_INVALID_|GL_OUT_OF_MEMORY|Framebuffer is incomplete/.test(m.text()))errors.push(m.text().slice(0,400));
  });
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  const url=pathToFileURL(fileURLToPath(new URL('../../Dori House.html',import.meta.url)));
  url.searchParams.set('plan','placement');
  if(reality)url.searchParams.set('quality','insane');
  await page.goto(url.href);
  // Cold WebGL shader compilation on software renderers can outlast a normal interaction.
  const viewer=page.locator('main[data-ready]:not([data-ready="loading"])');
  await viewer.waitFor({timeout:180000});
  assert.equal(await viewer.getAttribute('data-ready'),'yes',errors.join('\n')||'The 3D viewer could not start');
  assert.equal(await viewer.getAttribute('data-quality'),reality?'insane':'standard');
  for(const [name,file] of [['Welcome bench','garden-entry'],['Front entry bench','front-entry'],['Front suite','bedroom'],['Garden living','living'],['Garden kitchen','garden-kitchen']]){
    await page.getByLabel('VIEWPOINT',{exact:true}).selectOption(name);
    if(output)await page.screenshot({path:join(output,file+'.jpg'),quality:90});
  }
  const kitchen=name=>page.locator('#kitchen-panel').getByRole('button',{name,exact:true});
  const night=process.env.DORI_PHOTO_NIGHT==='1';
  if(night){
    await page.getByRole('button',{name:'Night',exact:true}).click();
    await page.getByRole('button',{name:'Zoom out'}).click();
  }
  await page.getByRole('button',{name:'Kitchen',exact:true}).click();
  for(const name of ['Veined marble','Glass display','Panorama','Close kitchen options'])await kitchen(name).click();
  if(process.env.DORI_PHOTO_PRIVACY==='1'){
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    await click('Furniture');await click('Windows');
    await page.getByLabel('Window or glazed door').selectOption('G:Panorama');
    await click('Reeded');await click('Done');
    assert.match(new URL(page.url()).searchParams.get('furniture'),/reeded/);
  }
  async function save(edge,file,control=page.getByRole('link',{name:'Save PNG'})){
    const pending=page.waitForEvent('download');await control.click();const dl=await pending;
    assert.match(dl.suggestedFilename(),/^Dori-House-[BGFA]-.+-(day|late|night)\.png$/);
    const png=await readFile(await dl.path());assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),edge);assert.ok(png.readUInt32BE(20)>edge*.43);
    assert.ok(png.length>25000);if(output)await dl.saveAs(join(output,file+'.png'));return png;
  }
  const pose=await page.getByTestId('pose').textContent(),design=page.url();
  const expectedHeight=await page.locator('.scene').evaluate(c=>Math.round(1920*c.clientHeight/c.clientWidth));
  const direct=await save(1920,'quick-save',page.getByRole('button',{name:'Save image',exact:true}));
  assert.equal(direct.readUInt32BE(20),expectedHeight,'One-click save should keep the viewport aspect ratio');
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.getByTestId('pose').textContent(),pose);
  assert.equal(page.url(),design);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.getByRole('button',{name:'Copy image',exact:true}).click();
  await page.locator('.copyImage .lucide-copy-check').waitFor();
  const copied=Buffer.from(await page.evaluate(async()=>{
    const [item]=await navigator.clipboard.read(),bytes=new Uint8Array(await (await item.getType('image/png')).arrayBuffer());
    let text='';for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    return btoa(text);
  }),'base64');
  assert.deepEqual([copied.readUInt32BE(16),copied.readUInt32BE(20)],[1920,expectedHeight],'Copy image should put the 1920 px view on the clipboard');
  assert.equal(await page.getByTestId('pose').textContent(),pose);
  await page.getByRole('button',{name:'Take a photo'}).click();await page.getByRole('link',{name:'Save PNG'}).waitFor();
  const snapshot=await save(1920,'snapshot');
  assert.equal(snapshot.readUInt32BE(20),expectedHeight);
  // The clipboard re-encodes the PNG, so compare decoded pixels rather than bytes.
  const captures=[direct,...[snapshot,copied].filter(png=>!png.equals(direct))];
  const drift=await page.evaluate(async images=>{
    const decoded=[];
    for(const image of images){
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'}));
      const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
      const g=c.getContext('2d');g.drawImage(bitmap,0,0);bitmap.close();
      const pixels=g.getImageData(0,0,c.width,c.height).data;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw new Error('Live PNG contains a transparent pixel');
      decoded.push(pixels);
    }
    const [a,...others]=decoded,tones=new Set();
    for(let i=0;i<a.length;i+=4)tones.add(Math.floor((a[i]+a[i+1]+a[i+2])/24));
    let peak=0,changed=0;
    for(const b of others){
      if(a.length!==b.length)throw new Error('Inconsistent capture dimensions');
      let count=0;
      for(let i=0;i<a.length;i++)if(a[i]!==b[i]){count++;peak=Math.max(peak,Math.abs(a[i]-b[i]));}
      changed=Math.max(changed,count);
    }
    return {peak,changed,tones:tones.size};
  },captures.map(png=>png.toString('base64')));
  assert.ok(drift.tones>18,'Live PNG is blank or lacks tonal range');
  // Re-rendered WebGL edges can round a few channels differently on software GPUs.
  assert.ok(drift.peak<=2&&drift.changed<=200,`Save image, Copy image and the clean studio snapshot differ: ${JSON.stringify(drift)}`);
  assert.equal(await page.locator('.scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  await page.getByLabel('Photo quality').selectOption(format);
  if(night){
    assert.match(await page.locator('.photoCaption').innerText(),/Night/);
    assert.match(await page.getByRole('link',{name:'Save PNG'}).getAttribute('download'),/-night\.png$/);
  }
  await page.getByRole('button',{name:'Refine lighting'}).click();
  await page.waitForFunction(()=>document.querySelector('.photoCaption')?.textContent?.includes('ray-traced samples')||document.querySelector('.photoStatus')?.textContent?.includes('unchanged'),null,{polling:500,timeout:format==='proof'?480000:1200000});
  assert.ok((await page.locator('.photoCaption').innerText()).includes(`${spec[1]} ray-traced samples`),await page.locator('.photoStatus').innerText());
  const traced=await save(spec[0],'traced-'+format);assert.ok(!snapshot.equals(traced));
  const stats=await page.locator('.photoFrame img').evaluate(async im=>{
    await im.decode();const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);
    const p=g.getImageData(0,0,c.width,c.height).data,l=(x,y)=>(p[4*(y*c.width+x)]+p[4*(y*c.width+x)+1]+p[4*(y*c.width+x)+2])/3;
    for(let k=3;k<p.length;k+=4)if(p[k]!==255)throw new Error('Refined PNG contains a cleared or transparent pixel');
    let tv=0,n=0;for(let y=Math.round(c.height*.025);y<c.height*.075;y++)for(let x=Math.round(c.width*.38);x<c.width*.55;x++){tv+=Math.abs(l(x+1,y)-l(x,y));n++;}
    let top=0,bottom=255;for(let y=0;y<c.height;y+=4)for(let x=0;x<c.width;x+=4){top=Math.max(top,l(x,y));bottom=Math.min(bottom,l(x,y));}
    return {noise:tv/n,range:top-bottom};
  });
  assert.ok(stats.range>140,'Blank or low dynamic range photo');assert.ok(stats.noise<10,`Excessive high-frequency noise on ceiling: ${stats.noise}`);
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'Take a photo'}).click();await page.getByRole('link',{name:'Save PNG'}).waitFor();
  await page.getByRole('button',{name:'Refine lighting'}).click();await page.getByRole('button',{name:'Cancel refinement'}).click();await page.getByRole('link',{name:'Save PNG'}).waitFor();
  await page.keyboard.press('Escape');await page.locator('#viewpoint').selectOption('Living armchairs');
  async function finish(button,file){
    await button.click();
    await page.getByRole('button',{name:'Take a photo'}).click();
    await page.getByRole('link',{name:'Save PNG'}).waitFor();
    const png=await save(1920,file);
    await page.keyboard.press('Escape');
    return png;
  }
  const chair=name=>page.getByRole('group',{name:'Armchairs'}).getByRole('button',{name,exact:true});
  const studio=await viewer.getAttribute('data-appearance')==='studio';
  if(studio)await page.getByRole('button',{name:'Finishes',exact:true}).click();
  const upholstered=await finish(chair('Upholstered'),'photo-upholstered'),sling=await finish(chair('Oak sling'),'photo-sling');
  assert.ok(!upholstered.equals(sling),'Saved photos should show different chair designs');
  await page.getByRole('button',{name:'Kitchen',exact:true}).click();
  for(const [view,first,second] of [['View Island front','Glass display','Oak'],['View Garden facade','Panorama','Plan openings']]){
    await kitchen(view).click();
    const a=await finish(kitchen(first),first),b=await finish(kitchen(second),second);
    assert.ok(!a.equals(b),`Saved photos should change between ${first} and ${second}`);
  }
  const narrow=await finish(kitchen('10 cm'),'garden-10');
  assert.ok(!narrow.equals(await finish(kitchen('30 cm'),'garden-30')));
  await kitchen('Plan openings').click();
  await kitchen('Close kitchen options').click();
  const step=name=>page.locator('#stair-options').getByRole('button',{name,exact:true});
  await page.getByRole('button',{name:'Stairs',exact:true}).click();await step('Side').click();
  const stairs=[];
  for(const name of ['Original','Steel & oak','Vertical bars','Glass']){
    const picture=await finish(step(name),`stair-${name}`);
    assert.ok(stairs.every(previous=>!previous.equals(picture)),`Missing change in ${name} render`);
    stairs.push(picture);
  }
  await step('Original').click();await step('Mesh').click();await step('Close stair options').click();
  if(studio)await page.getByRole('button',{name:'Finishes',exact:true}).click();
  for(const [wall,choices] of [['TV wall',['Original','Natural stone','Exposed concrete']],['Stair wall',['Plaster','Exposed concrete']]]){
    await page.getByRole('button',{name:`View ${wall}`}).click();
    const pictures=[];
    for(const name of choices){
      const button=page.getByRole('group',{name:wall,exact:true}).getByRole('button',{name,exact:true});
      const photo=await finish(button,`${wall}-${name}`);
      assert.ok(pictures.every(other=>!other.equals(photo)),`No change in ${wall} photo for ${name}`);
      pictures.push(photo);
    }
  }
  await page.getByRole('button',{name:'Go to Attic'}).click();assert.equal(await page.locator('main').getAttribute('data-floor'),'A');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log(`Passed: both entries and armchair designs, white-bedroom view, clean 1920px PNG, ${spec[0]}px/${spec[1]}-sample trace, denoising (ceiling residual ${stats.noise.toFixed(2)}/255), cancellation, return to tour, offline.`);
}finally{await browser.close();}
