import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { copyFile,mkdtemp,unlink,rmdir,mkdir,readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkFurniture } from './furniture.mjs';
import { checkSketch } from './sketch.mjs';
import { checkEditing } from './editing.mjs';

const dir=await mkdtemp(join(tmpdir(),'dori-offline-'));
const file=join(dir,'Independent copy.html'),url=pathToFileURL(file).href;
await copyFile(new URL('../../Dori House.html',import.meta.url),file);
const executablePath=process.env.CHROME_PATH || chromium.executablePath();
const browser=await chromium.launch({...(existsSync(executablePath)?{executablePath}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const output=process.env.DORI_SCREENSHOTS;
const loadTimeout=Number(process.env.DORI_LOAD_TIMEOUT_MS||100000);
if(output)await mkdir(output,{recursive:true});
const problems=[],requests=new Set();
async function open(options={},fallback=false,query=options.isMobile?'?plan=placement&clawpilotTheme=dark':'?plan=placement'){
  const ctx=await browser.newContext({offline:true,viewport:{width:1152,height:780},...options});
  ctx.on('request',r=>{if(/^(https?:|file:)/i.test(r.url())&&r.url().split('?')[0]!==url)requests.add(r.url().slice(0,200));});
  const page=await ctx.newPage();page.setDefaultTimeout(40000);
  // Pictures are compared with each other, so leaves and water stand still.
  await page.addInitScript(()=>localStorage.setItem('dori:breeze','off'));
  page.on('pageerror',e=>problems.push(e.message));
  if(!fallback)page.on('console',m=>{
    if(m.type()==='error'||m.type()==='warning'&&/GL_INVALID_|GL_OUT_OF_MEMORY|Framebuffer is incomplete/.test(m.text()))problems.push(m.text().slice(0,500));
  });
  if(fallback)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){if(name==='webgl2'||name==='webgl')return null;return get.call(this,name,...args);};
  });
  await page.goto(url+query,{timeout:loadTimeout});
  const viewer=page.locator('main[data-ready]:not([data-ready="loading"])');
  await viewer.waitFor({timeout:loadTimeout});
  assert.equal(await viewer.getAttribute('data-ready'),fallback?'error':'yes',problems.join('\n')||'Unexpected 3D startup state');
  return {page,ctx};
}
async function renders(page,name){
  await page.evaluate(()=>new Promise(done=>{
    // Insane Reality is compared when the picture has come to rest: a sixth of a second, then 24 samples.
    let frames=document.querySelector('main').dataset.quality==='insane'?40:2;
    function next(){if(--frames)requestAnimationFrame(next);else done();}
    requestAnimationFrame(next);
  }));
  const clip=await page.locator('.scene').boundingBox();assert.ok(clip);
  const image=await page.screenshot({clip,timeout:120000});
  const stats=await imageStats(page,image,name);
  if(output)await page.screenshot({path:join(output,name+'.png')});
  return stats;
}
async function imageStats(page,image,name){
  const {colors,blackFraction,ink,sample,flame}=await page.evaluate(async data=>{
    const im=await createImageBitmap(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],{type:'image/png'}));
    const c=document.createElement('canvas');c.width=64;c.height=40;const g=c.getContext('2d');g.drawImage(im,0,0,64,40);
    const p=g.getImageData(0,0,64,40).data,s=new Set(),sample=[];let black=0;
    for(let y=5;y<35;y++)for(let x=10;x<54;x++){
      const i=(y*64+x)*4;s.add(`${p[i]>>3},${p[i+1]>>3},${p[i+2]>>3}`);
      if(Math.max(p[i],p[i+1],p[i+2])<3)black++;
      if(y>=9&&y<29)sample.push(p[i+1]);
    }
    // Count dark steel in the centre of the view, excluding all overlay controls.
    c.width=400;c.height=240;g.drawImage(im,0,0,400,240);im.close();
    const detail=g.getImageData(80,40,240,160).data;let ink=0;
    for(let i=0;i<detail.length;i+=4)if(detail[i]+detail[i+1]+detail[i+2]<270)ink++;
    const hearth=g.getImageData(125,145,150,76).data;let flame=0;
    for(let i=0;i<hearth.length;i+=4)if(hearth[i]>155&&hearth[i]>hearth[i+1]*1.55&&hearth[i]>hearth[i+2]*2)flame++;
    return {colors:s.size,blackFraction:black/(30*44),ink,sample,flame};
  },image.toString('base64'));
  assert.ok(colors>35,`${name} is blank or lacks rendered detail: ${colors} colors`);
  if(name==='basement-landing')assert.ok(blackFraction<.08,`Invalid reflection on stair landing: ${blackFraction} black pixels`);
  return {ink,sample,flame};
}
async function mapClick(page,x,y){
  const point=await page.locator('dialog .planDrawing > g').first().evaluate((g,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
  await page.mouse.click(point.x,point.y);
}
const pose=p=>p.getByTestId('pose').textContent();
const kitchen=(p,name)=>p.locator('#kitchen-panel').getByRole('button',{name,exact:true});
const stairOption=(p,name)=>p.locator('#stair-options').getByRole('button',{name,exact:true});
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const setting=(p,key)=>new URL(p.url()).searchParams.get(key);
const different=(a,b)=>a.sample.filter((v,i)=>Math.abs(v-b.sample[i])>10).length;
const zoomAt=(p,value)=>p.waitForFunction(z=>document.querySelector('.zoomValue')?.textContent===`${z}%`,value);
async function qualityReady(p,quality){
  const toggle=p.locator(`main[data-ready=yes][data-quality=${quality}] .realityButton[aria-busy=false]`);
  await toggle.waitFor({timeout:Math.max(loadTimeout,180000)});
  assert.equal(await toggle.getAttribute('aria-pressed'),String(quality==='insane'));
  assert.equal(setting(p,'quality'),quality==='insane'?'insane':null);
}
async function reachableButton(p,name){
  const toggle=button(p,name);
  // Focusing a clipped control can scroll it into view, hiding a broken initial layout.
  assert.ok(await toggle.evaluate(el=>{
    const r=el.getBoundingClientRect(),bounds=(el.closest('.viewport')??document.documentElement).getBoundingClientRect();
    return r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1&&
      el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }),`${name} is covered or outside the ${p.viewportSize().width}×${p.viewportSize().height} viewport`);
  return toggle;
}
async function checkStudio(p){
  const main=p.locator('main'),view=p.locator('#viewpoint'),canvas=await p.locator('.scene').elementHandle();
  const appearance=()=>main.getAttribute('data-appearance');
  const click=async name=>(await reachableButton(p,name)).click();
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const state=()=>p.evaluate(()=>({
    url:location.href,draft:sessionStorage.getItem('dori:draft'),dirty:document.querySelector('.planLibraryButton').dataset.dirty,
    pose:document.querySelector('[data-testid=pose]').textContent,view:document.querySelector('#viewpoint').value,
    zoom:document.querySelector('.zoomValue').textContent,light:document.querySelector('main').dataset.light,
    quality:document.querySelector('main').dataset.quality,
  }));
  assert.equal(await appearance(),'studio');
  const clean=await state();
  await click('Switch to Classic');assert.equal(await appearance(),'classic');assert.deepEqual(await state(),clean);
  const initialSize=p.viewportSize();
  for(const width of [1100,1366,1920]){
    await p.setViewportSize({...initialSize,width});
    for(const name of ['Plan editor','Styles','Switch to Studio'])await reachableButton(p,name);
  }
  await p.setViewportSize(initialSize);
  await click('Switch to Studio');
  await click('Go to First floor');
  const stops=await view.locator('optgroup[label="First floor"] option').allTextContents();
  await view.selectOption(stops[0]);
  await click('Previous viewpoint');assert.equal(await view.inputValue(),stops.at(-1));
  await click('Next viewpoint');assert.equal(await view.inputValue(),stops[0]);
  await view.selectOption('Upper staircase');
  await click('Zoom out');await zoomAt(p,90);await click('Golden hour');
  await click('Finishes');await button(p,'Natural stone').click();
  const edited=await state();
  assert.equal(edited.dirty,'true');assert.ok(edited.draft);assert.equal(setting(p,'tvWall'),'stone');
  for(const target of ['Classic','Studio']){
    await click(`Switch to ${target}`);assert.equal(await appearance(),target.toLowerCase());
    assert.equal(await main.getAttribute('data-design'),'closed');
    assert.deepEqual(await state(),edited);
    assert.ok(await canvas.evaluate(el=>el===document.querySelector('.scene')));
  }
  await click('Finishes');assert.equal(await button(p,'Natural stone').getAttribute('aria-pressed'),'true');
  await click('Site');assert.equal(await p.locator('#studio-finishes').count(),0);
  await p.keyboard.press('Escape');assert.ok(await button(p,'Site').evaluate(b=>b===document.activeElement));
  for(const exit of ['button','escape']){
    await click('Finishes');await click('Enter focus mode');
    assert.equal(await main.getAttribute('data-design'),'closed');
    assert.equal(await p.locator('.mast:visible,.dock:visible,.floorStack:visible,.mini:visible,#viewpoint:visible').count(),0);
    assert.deepEqual(await p.locator('.scene').boundingBox(),{x:0,y:0,...p.viewportSize()});
    if(exit==='button')await click('Exit focus mode');else await p.keyboard.press('Escape');
    await button(p,'Enter focus mode').waitFor();
    assert.deepEqual(await state(),edited);
  }
  await click('Switch to Classic');await p.reload({timeout:loadTimeout});await ready();
  assert.equal(await appearance(),'classic');
  await p.getByLabel('Plan option').selectOption('living');
  await p.waitForURL(u=>u.searchParams.get('plan')==='living',{timeout:loadTimeout});await ready();
  assert.equal(await appearance(),'classic');
  await click('Switch to Studio');await p.reload({timeout:loadTimeout});await ready();
  assert.equal(await appearance(),'studio');
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{
    get(){throw new DOMException('Storage disabled','SecurityError');},
  }));
  await p.reload({timeout:loadTimeout});await ready();
  await click('Switch to Classic');assert.equal(await appearance(),'classic');
  await p.getByRole('status').filter({hasText:'could not save your interface preference'}).waitFor();
}
async function checkStudioTouch(p){
  await (await reachableButton(p,'Cabinets')).tap();
  await (await reachableButton(p,'View drawers')).tap();
  await p.locator('.scene').tap();
  assert.equal(await p.locator('.cabinetBar output').textContent(),'Drawer · Full 50 cm');
  for(const target of ['Classic','Studio']){
    await (await reachableButton(p,`Switch to ${target}`)).tap();
    for(const [width,height] of [[320,568],[568,320],[390,790]]){
      await p.setViewportSize({width,height});
      for(const name of ['View drawers','Close all','Exit cabinets','Go to Attic','Reset zoom'])await reachableButton(p,name);
      await p.locator('.scene').tap({trial:true});
    }
  }
  await button(p,'Close all').tap();
  await button(p,'Exit cabinets').tap();
  await p.locator('#viewpoint').selectOption('Welcome bench');
  await button(p,'Sit on bench').tap();
  const tools=p.locator('.viewTools');
  for(const [width,height] of [[390,790],[320,568],[412,915],[568,320],[667,375]]){
    await p.setViewportSize({width,height});
    for(const name of ['Save image','Site','Next viewpoint','Dimensions','Insane Reality','Sun & shadow'])await reachableButton(p,name);
    assert.ok(await tools.evaluate(e=>e.querySelector('.lightTools').getBoundingClientRect().right<=
      e.querySelector('.measureTools').getBoundingClientRect().left),'Lighting and measuring controls overlap');
    await (await reachableButton(p,'Finishes')).tap();
    for(const name of ['Stand up','Daylight','Cabinets','Enter focus mode'])await reachableButton(p,name);
    assert.ok(await tools.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1),'Editing strip overflows');
    assert.ok(await tools.locator('button:visible').evaluateAll(buttons=>buttons.every(b=>b.offsetWidth>=32&&b.offsetHeight>=32)),
      `Editing targets are too small at ${width}×${height}`);
    await (await reachableButton(p,'Switch to Classic')).tap();
    for(const name of ['Go to Basement','Stand up','Reset zoom','Save image'])await reachableButton(p,name);
    await (await reachableButton(p,'Switch to Studio')).tap();
  }
  await button(p,'Stand up').tap();
}
async function checkReality(p){
  const click=name=>button(p,name).click(),view=name=>p.locator('#viewpoint').selectOption(name);
  const shot=name=>renders(p,`reality-${name}`);
  await qualityReady(p,'standard');
  const toggle=await reachableButton(p,'Insane Reality');
  await click('Zoom out');await zoomAt(p,90);
  const start=await pose(p),original=await shot('standard');
  await toggle.press('Enter');
  await p.getByRole('dialog',{name:'Preparing Insane Reality'}).waitFor();
  await qualityReady(p,'insane');
  assert.ok(await toggle.evaluate(el=>el===document.activeElement));
  assert.equal(await pose(p),start);await zoomAt(p,90);
  const enhanced=await shot('enhanced');
  assert.ok(different(original,enhanced)>150,'Quality should change the room itself at the same framing');

  await click('Walkthrough help');
  const checkbox=name=>p.getByRole('checkbox',{name,exact:true});
  for(const [name,quality] of [['Fast rendering','fast'],['Insane Reality','insane']]){
    await checkbox(name).press('Space');await qualityReady(p,quality);
    assert.equal(await p.locator('dialog[open]').count(),1);
    assert.equal(await checkbox('Insane Reality').isChecked(),quality==='insane');
    assert.equal(await checkbox('Fast rendering').isChecked(),quality==='fast');
    assert.ok(await checkbox(name).evaluate(el=>el===document.activeElement));
  }
  await p.keyboard.press('Escape');
  await toggle.click();await qualityReady(p,'standard');
  assert.equal(await pose(p),start);await zoomAt(p,90);
  assert.ok(different(original,await shot('restored'))<10,'Turning off Insane Reality should restore the original rendering');
  await toggle.click();await qualityReady(p,'insane');
  if(await p.locator('main').getAttribute('data-appearance')==='studio'){
    await click('Switch to Classic');
    await reachableButton(p,'Insane Reality');await qualityReady(p,'insane');
    assert.equal(await pose(p),start);await zoomAt(p,90);
  }
  await click('Reset zoom');await zoomAt(p,100);
  const day=await shot('day');
  await click('Golden hour');
  assert.ok(different(day,await shot('late'))>100);
  await click('Daylight');await checkViewControls(p,day);

  await view('Facing the garden');
  const garden=await shot('garden');
  await click('Plan editor');
  await p.locator('[data-cad="gap|w:G:x:16050:0:11970/940"]').first().click();
  const width=p.getByLabel('Width (cm)',{exact:true});
  await width.fill('125');await width.press('Enter');await click('Back to 3D');
  const changed=await shot('narrow');
  assert.ok(setting(p,'model')&&different(garden,changed)>15,'The edited opening should change the rendered facade');
  await p.keyboard.press('Control+z');assert.equal(setting(p,'model'),null);
  await p.keyboard.press('Control+y');assert.ok(setting(p,'model'));
  await p.keyboard.press('Control+z');assert.equal(setting(p,'model'),null);
  await click('Kitchen');
  for(const name of ['Veined marble','Glass display','Panorama','Close kitchen options'])await kitchen(p,name).click();
  // The wall editor resizes the viewport while the camera is in motion.
  await click('Windows');
  await p.getByLabel('Window or glazed door').selectOption('G:Panorama');
  const clear=await shot('clear');
  await click('Frosted');const frosted=await shot('frosted');
  await click('Reeded');const reeded=await shot('reeded');
  assert.ok(different(clear,frosted)>15&&different(clear,reeded)>15&&different(frosted,reeded)>10,'Privacy glass must remain distinct');
  await click('Clear');await click('Done');
  await p.setViewportSize({width:950,height:680});await view('Living armchairs');
  const upholstered=await shot('upholstered');
  await click('Oak sling');assert.ok(different(upholstered,await shot('sling'))>15);
  await qualityReady(p,'insane');
  assert.equal(await p.locator('.scene').evaluate(c=>c.getContext('webgl2').getError()),0);
}
async function checkViewControls(p,original){
  const start=await pose(p);
  await button(p,'Zoom out').click();await zoomAt(p,90);
  await p.mouse.move(440,400);await p.mouse.wheel(0,100);await zoomAt(p,80);
  for(let i=0;i<3;i++)await p.keyboard.press('-');
  await zoomAt(p,50);assert.ok(await button(p,'Zoom out').isDisabled());
  const wide=await renders(p,'wide-lens');
  // The original central 44 x 20 sample should now occupy half the width and height.
  const error=scale=>original.sample.reduce((sum,v,i)=>{
    const x=Math.round(21.5+(i%44-21.5)*scale),y=Math.round(10.5+(Math.floor(i/44)-10.5)*scale);
    return sum+Math.abs(v-wide.sample[y*44+x]);
  },0);
  assert.ok(error(.5)<error(1)*.8,'Zoom out should widen the lens, not move or crop the camera');
  await button(p,'Zoom in').click();await zoomAt(p,60);
  await button(p,'Reset zoom').click();await zoomAt(p,100);
  assert.equal(await pose(p),start);
  await button(p,'Night').click();
  const night=await renders(p,'night-living');
  assert.equal(setting(p,'light'),'night');assert.equal(await pose(p),start);
  const mean=image=>image.sample.reduce((a,b)=>a+b)/image.sample.length;
  assert.ok(mean(night)>25&&mean(night)<mean(original)*.9,'Night should be darker but keep the room lit');
  await button(p,'Daylight').click();assert.equal(setting(p,'light'),null);
  assert.ok(different(original,await renders(p,'day-restored'))<10,'Daylight did not restore the original room');
  await p.locator('#viewpoint').selectOption('Real site · rear gate');
  const day=await renders(p,'garden-day'),outdoors=await pose(p);
  await button(p,'Night').click();const garden=await renders(p,'garden-night');
  assert.ok(mean(garden)<mean(day)*.75);assert.equal(await pose(p),outdoors);
  const studio=await p.locator('main').getAttribute('data-appearance')==='studio';
  if(studio)await button(p,'Site').click();
  await button(p,'Study').click();await renders(p,'garden-study-night');
  await button(p,'Real site').click();
  if(studio)await button(p,'Close site').click();
  await p.locator('#viewpoint').selectOption('Real site · garden panorama');
  await renders(p,'night-facade');
  await button(p,'Exterior').click();await button(p,'Zoom out').click();await zoomAt(p,87);
  await renders(p,'night-exterior');await p.keyboard.press('0');await zoomAt(p,100);
  await button(p,'Cutaway').click();await renders(p,'night-cutaway');
  await button(p,'Daylight').click();await p.locator('#viewpoint').selectOption('Garden living');
}
async function checkKitchen(p){
  const choose=name=>kitchen(p,name).click(),slider=p.locator('#stool-pull'),plan=p.getByRole('dialog');
  const start=await pose(p);
  await button(p,'Kitchen').click();
  const tucked=await renders(p,'stools-tucked');
  await choose('Stool 4');await slider.press('End');
  assert.equal(setting(p,'stools'),'0,0,0,34,0,0');
  assert.ok(different(tucked,await renders(p,'stool-four'))>5,'The selected stool did not move');
  assert.equal(await pose(p),start);
  await button(p,'Floor plan').click();
  assert.equal(await plan.locator('[data-hob=wall] circle').count(),4);
  assert.equal(await plan.locator('[data-hob=island] circle').count(),2);
  assert.equal(await plan.locator('[data-garden-slider]').count(),0);
  const stoolY=()=>plan.locator('[data-island=oak] [data-stool="4"]').evaluate(el=>el.y.baseVal.value);
  const outY=await stoolY();
  await p.keyboard.press('Escape');await choose('All 6');await choose('Pull out');
  assert.equal(setting(p,'stools'),'34,34,34,34,34,34');
  assert.ok(different(tucked,await renders(p,'stools-pulled'))>35);
  await choose('Tuck all stools under the island');assert.equal(setting(p,'stools'),null);
  await choose('View Island end');
  const island=await pose(p),quartz=await renders(p,'island-quartz');
  await choose('Veined marble');
  const waterfall=await renders(p,'island-waterfall');
  assert.ok(different(quartz,waterfall)>5,'The marble worktop did not change');
  await choose('Plain oak');const oak=await renders(p,'island-oak');
  await choose('Fluted oak');const fluted=await renders(p,'island-fluted');
  assert.ok(Math.min(different(oak,waterfall),different(oak,fluted))>10,'Island ends look identical');
  await choose('Glass display');
  assert.ok(different(fluted,await renders(p,'island-display'))>15);
  assert.equal(setting(p,'glazing'),null);assert.equal(await pose(p),island);
  await choose('View Garden facade');
  const facade=await pose(p),original=await renders(p,'garden-openings');
  let previous=original;
  for(const [label,key] of [['30 cm','gap30'],['10 cm','gap10']]){
    await choose(label);
    assert.equal(setting(p,'glazing'),key);
    const pic=await renders(p,`garden-${key}`);
    assert.ok(different(previous,pic)>8,`Window spacing did not change for ${key}`);
    assert.equal(await pose(p),facade);previous=pic;
  }
  await choose('Panorama');
  assert.ok(different(original,await renders(p,'garden-panorama'))>20,'Facade piers did not change');
  assert.equal(await pose(p),facade);assert.equal(setting(p,'islandFront'),'glass');
  await choose('Oak');assert.equal(setting(p,'glazing'),'panorama');
  await button(p,'Floor plan').click();
  assert.equal(await plan.locator('[data-garden-slider]').count(),1);
  assert.ok(Math.abs((await stoolY())-outY-.34)<.0001);
  await mapClick(p,3.59,12.8);await plan.waitFor({state:'hidden'});
  await choose('Stool 4');await choose('Pull out');
  await p.getByText('Step away from the stool before moving it.').waitFor();
  assert.equal(setting(p,'stools'),null);
  for(const name of ['Plan openings','Waterfall','Milk quartz','Close kitchen options'])await choose(name);
  for(const key of ['worktop','islandEnd','islandFront','stools','glazing'])assert.equal(setting(p,key),null);
}
async function checkSouth(p){
  const view=name=>p.selectOption('#viewpoint',{label:name});
  const choose=name=>button(p,name).click(),plan=p.getByRole('dialog');
  await view('Front living');await choose('Finishes');
  assert.equal(await button(p,'Exposed concrete').getAttribute('aria-pressed'),'true');
  await renders(p,'south-living');
  await choose('View South dining');
  const camera=await pose(p),back=await renders(p,'south-west-back');
  const slider=p.getByRole('slider',{name:'Move living room back'});
  assert.equal(await slider.inputValue(),'45');
  assert.ok(await button(p,'Reset living room position').isDisabled());
  await slider.press('Home');
  assert.equal(setting(p,'southSetback'),'0');assert.equal(await pose(p),camera);
  const west=await renders(p,'south-west');
  assert.ok(different(west,back)>10,'Seating did not move');
  await choose('By island');
  assert.equal(await pose(p),camera);assert.equal(setting(p,'wing'),'south');assert.equal(setting(p,'southDining'),'island');
  assert.equal(setting(p,'southSetback'),'0');
  assert.ok(different(west,await renders(p,'south-island'))>10,'Dining group did not move');
  await choose('Floor plan');
  const sofa=plan.locator('[data-south-sofa]'),sofaX=async()=>Number(await sofa.getAttribute('x'));
  const x=await sofaX();
  await plan.getByRole('button',{name:'Reset living room position'}).click();
  assert.ok(Math.abs(await sofaX()-x-.45)<.001);
  assert.equal(setting(p,'southSetback'),null);
  assert.equal(await plan.locator('[data-south-dining=island] rect').count(),4);
  assert.equal(await plan.locator('[data-south-slider]').count(),2);
  assert.equal(await plan.locator('[data-south-fridge]').count(),1);
  assert.equal(await plan.locator('[data-south-gate]').count(),2);
  assert.equal(await plan.locator('.screenBed').count(),5);
  assert.equal(await plan.locator('[data-shoe-bench] circle').count(),1);
  assert.equal(await plan.locator('[data-shoe-bench] rect').first().getAttribute('height'),'0.3');
  assert.equal(await plan.locator('[data-patio-seat]').count(),2);
  assert.equal(await plan.locator('[data-patio-table]').count(),1);
  assert.equal(await plan.locator('[data-prep-apron]').count(),1);
  assert.equal(await plan.locator('[data-outdoor-kitchen] .sinkBowl').count(),1);
  assert.equal(await plan.locator('[data-hob=outdoor] circle').count(),2);
  assert.deepEqual(await plan.locator('[data-south-tall]').evaluateAll(bays=>bays.map(b=>Number(b.getAttribute('width')))),[.6,.6,.6,.6]);
  assert.equal(await plan.locator('[data-hob=south-island] circle').count(),4);
  assert.equal(await plan.locator('.yardFeature').count(),1);
  assert.equal(await plan.locator('[data-yard=plan] .yardWater').count(),1);
  await plan.getByRole('button',{name:'West window'}).click();
  await plan.locator('[data-south-dining=west]').waitFor();
  await choose('Close dialog');assert.equal(setting(p,'southDining'),null);
  assert.equal(await pose(p),camera);
  await choose('Floor plan');await mapClick(p,2.36,2.63);await plan.waitFor({state:'hidden'});
  await slider.press('Home');
  await p.getByText(/Step clear of the seating/).waitFor();
  assert.equal(setting(p,'southSetback'),null);assert.equal(await slider.inputValue(),'45');
  await choose('View TV wall');assert.equal(await p.inputValue('#viewpoint'),'South TV & fire');
  const concrete=await renders(p,'south-concrete');
  await choose('Natural stone');assert.equal(setting(p,'southTv'),'stone');assert.equal(setting(p,'tvWall'),null);
  assert.ok(different(concrete,await renders(p,'south-stone'))>20);
  await view('Garden living');assert.equal(await button(p,'Original').getAttribute('aria-pressed'),'true');
  await view('Front living');assert.equal(await button(p,'Natural stone').getAttribute('aria-pressed'),'true');
  await choose('Exposed concrete');assert.equal(setting(p,'southTv'),null);
  await choose('Kitchen');
  await p.getByLabel('South kitchen options').waitFor();
  assert.equal(await p.locator('#stool-pull').count(),0);
  await kitchen(p,'View Worktop').click();assert.equal(await p.inputValue('#viewpoint'),'South sink & fridge');
  await kitchen(p,'Close kitchen options').click();await renders(p,'south-sink');
  await view('South entrance');await renders(p,'south-entrance');
  for(const [name,action,file,seated,stand] of [
    ['Front entry bench','Sit on bench','south-entry-bench','6.640, 5.47','6.640, 5.030'],
    ['Outdoor lounge','Sit by pool','south-lounge','2.105, -0.81','2.105, -1.460'],
  ]){
    await view(name);await renders(p,file);
    assert.equal(await p.locator('#viewpoint option').filter({hasText:name}).count(),1);
    await choose(action);assert.equal(await p.locator('main').getAttribute('data-seated'),'yes');
    assert.ok((await pose(p)).includes(seated));await renders(p,file+'-seated');
    await choose('Stand up');assert.equal(await p.locator('main').getAttribute('data-seated'),'no');
    assert.ok((await pose(p)).includes(stand));
  }
  await view('Outdoor kitchen');await renders(p,'south-outdoor-kitchen');
  await choose('Dimensions');
  await p.locator('.itemTag').filter({hasText:'Outdoor kitchen · 204 × 62 cm'}).waitFor();
  await view('Front entry bench');
  await p.locator('.itemTag').filter({hasText:'Storage bench · 130 × 30 cm'}).waitFor();
  await choose('Dimensions');
  await view('North approach');await renders(p,'north-approach');
  await view('South glazing');await renders(p,'south-glazing');
  await view('South pool');await renders(p,'south-pool');
  await choose('Night');await renders(p,'south-pool-night');
  await view('Front living');await renders(p,'south-living-night');
  await view('Garden living');await choose('Daylight');
  assert.equal(setting(p,'wing'),null);
}
async function checkStairOptions(p){
  const choose=name=>stairOption(p,name).click();
  await button(p,'Stairs').click();await choose('Side');
  const start=await pose(p),closed=await renders(p,'original-stair');
  await choose('Steel & oak');
  const steel=await renders(p,'steel-stair');
  assert.ok(different(closed,steel)>20);assert.equal(setting(p,'stairs'),'steel');
  await choose('Vertical bars');const bars=await renders(p,'steel-bars');
  assert.equal(setting(p,'railing'),'bars');assert.ok(different(steel,bars)>5);
  await choose('Oak slats');assert.equal(setting(p,'railing'),'slats');
  assert.ok(different(bars,await renders(p,'steel-slats'))>5);
  await choose('Iron');const iron=await renders(p,'steel-iron');
  assert.equal(setting(p,'railing'),'iron');assert.ok(different(iron,bars)>5);
  assert.equal(await stairOption(p,'Black').getAttribute('aria-pressed'),'true');
  await choose('Glass');const glass=await renders(p,'steel-glass');
  assert.ok(different(glass,bars)>8&&different(glass,iron)>8);assert.equal(await pose(p),start);
  await choose('Original');
  assert.equal(setting(p,'railing'),'glass');assert.equal(setting(p,'stairs'),null);
  await choose('Landing');assert.equal(await p.locator('#viewpoint').inputValue(),'Upper staircase');
  const landing=await renders(p,'landing-glass'),upper=await pose(p);
  await choose('Iron');const black=await renders(p,'landing-iron');
  const color=p.locator('#stair-options').getByLabel('Custom railing color');
  await color.fill('#32e678');assert.equal(setting(p,'railColor'),'32e678');
  assert.ok(different(black,await renders(p,'landing-iron-custom'))>8);
  await choose('Glass');await choose('Iron');assert.equal(await color.inputValue(),'#32e678');
  await choose('Black');assert.equal(setting(p,'railColor'),null);
  await choose('Mesh');assert.equal(setting(p,'railing'),null);assert.equal(await pose(p),upper);
  assert.ok(different(landing,await renders(p,'landing-mesh'))>5);
  await choose('Close stair options');
}
async function changed(p,before){await p.waitForFunction(v=>document.querySelector('[data-testid="pose"]').textContent!==v,before);}
async function checkEntry(p,mobile=false){
  const press=loc=>mobile?loc.tap():loc.click(),options=p.locator('#entry-options');
  const choose=name=>press(button(options,name)),pressed=name=>button(options,name).getAttribute('aria-pressed');
  await press(button(p,'Entry'));
  assert.equal(await p.locator('#viewpoint').inputValue(),'Garden entry closets');
  assert.equal(await pressed('Full run'),'true');assert.equal(await pressed('60 cm'),'true');
  assert.equal(await pressed('White cabinet'),'true');assert.equal(await pressed('By door'),'true');
  const original=await pose(p),full=await renders(p,mobile?'entry-phone-full':'entry-full');
  for(const cm of mobile?[40]:[30,35,45,50,55,60,40]){
    await choose(`${cm} cm`);
    assert.equal(await pressed(`${cm} cm`),'true');
    assert.equal(setting(p,'entryDepth'),cm===60?null:String(cm));
    assert.equal(await pose(p),original);
  }
  await choose('Bench + 1');assert.equal(setting(p,'entryStorage'),'bench-plus');
  assert.equal(await pressed('40 cm'),'true');assert.equal(await pose(p),original);
  assert.match(await options.innerText(),/188 × 40 cm/);
  assert.match(await options.innerText(),/1\.44 m²/);
  const compact=await renders(p,mobile?'entry-phone-compact':'entry-compact');
  assert.ok(different(full,compact)>20);
  await choose('Oak cubbies');assert.equal(setting(p,'entryEnd'),'oak');
  assert.match(await options.innerText(),/48 × 40 cm/);assert.match(await options.innerText(),/1\.25 m²/);
  const oak=await renders(p,mobile?'entry-phone-oak':'entry-oak');
  assert.ok(different(compact,oak)>6,'The oak end should appear beside the shorter run');
  const sketch=options.getByRole('slider',{name:'Move bench from entrance'});
  await sketch.scrollIntoViewIfNeeded();
  const r=await sketch.boundingBox(),target=(x)=>[r.x+r.width*x,r.y+r.height*.25];
  if(mobile){
    await p.touchscreen.tap(...target(.32));
    const tools=await p.locator('.viewTools').boundingBox(),scene=await p.locator('.scene').boundingBox();
    assert.ok(tools.y>=scene.y+scene.height-1,'Toolbars cover the end of the cupboard');
  }else{
    await p.mouse.move(...target(.14));await p.mouse.down();await p.mouse.move(...target(.27),{steps:6});await p.mouse.up();
    assert.equal(await pressed('60 cm in'),'true');
    await sketch.press('ArrowLeft');assert.equal(await pressed('By door'),'true');
    await sketch.press('ArrowRight');
  }
  assert.equal(await sketch.getAttribute('aria-valuenow'),'60');assert.equal(await pressed('60 cm in'),'true');
  assert.equal(setting(p,'entryBench'),'after');assert.equal(await pose(p),original);
  assert.ok(different(oak,await renders(p,mobile?'entry-phone-inset':'entry-inset'))>20);
  assert.ok(await options.evaluate(e=>e.scrollWidth<=e.clientWidth));
  if(mobile){
    assert.equal(setting(p,'clawpilotTheme'),'dark');
    assert.ok(await p.locator('.mast').evaluate(e=>e.scrollWidth<=e.clientWidth));
  }else{
    await button(p,'Floor plan').click();
    const dlg=p.getByRole('dialog'),dims=await dlg.locator('[data-entry-storage="bench-plus"] rect').first().evaluate(r=>[r.x,r.y,r.width,r.height].map(v=>+v.baseVal.value.toFixed(3)));
    assert.deepEqual(dims,[9.866,10.57,1.884,.4]);
    assert.equal(await dlg.locator('[data-door="concealed"]').count(),0);
    const seatX=()=>dlg.locator('[data-entry-bench] .seatOpening').evaluate(r=>+r.x.baseVal.value.toFixed(3));
    assert.equal(await seatX(),9.888);
    assert.equal(await dlg.locator('[data-entry-end="oak"] rect').evaluate(r=>+r.x.baseVal.value.toFixed(3)),9.386);
    await button(dlg,'By door').click();assert.equal(await seatX(),10.488);
    await button(dlg,'60 cm in').click();await button(dlg,'No cubbies').click();
    assert.equal(await dlg.locator('[data-entry-end="oak"]').count(),0);
    await mapClick(p,9.55,10.91);await dlg.waitFor({state:'hidden'});
    await choose('Oak cubbies');await p.getByText(/Step away from the cabinets/).waitFor();
    assert.equal(await pressed('No cubbies'),'true');assert.equal(setting(p,'entryEnd'),null);
    await choose('Full run');await p.getByText(/Step away from the cabinets/).waitFor();
    assert.equal(await pressed('Bench + 1'),'true');
    await choose('Bench');await button(p,'Sit on bench').click();
    assert.match(await pose(p),/10\.310, 10\.804/);
    await choose('By door');assert.match(await pose(p),/10\.910, 10\.804/);
    await choose('Oak cubbies');await choose('60 cm in');
    const seated=await pose(p);await choose('30 cm');
    assert.notEqual(await pose(p),seated);assert.equal(await p.locator('main').getAttribute('data-seated'),'yes');
    await button(p,'Stand up').click();assert.match(await pose(p),/10\.310, 11\.190 ·/);
    await choose('Overview');
  }
  await choose('Bench only');assert.equal(setting(p,'entryStorage'),'bench');
  assert.equal(await pressed('60 cm in'),'true');assert.equal(await pressed('Oak cubbies'),'true');
  await choose('Reset entry wardrobe');assert.equal(await pressed('Full run'),'true');
  assert.equal(setting(p,'entryDepth'),null);assert.equal(setting(p,'entryStorage'),null);
  assert.equal(setting(p,'entryBench'),null);assert.equal(setting(p,'entryEnd'),null);
  assert.equal(await pressed('By door'),'true');assert.equal(await pressed('White cabinet'),'true');
  await choose('Close entry options');
  await p.locator('#viewpoint').selectOption('Garden living');
}
const livingOnly=process.argv.includes('--living');
async function checkLiving(p,mobile=false){
  const panel=p.locator('#living-options'),press=loc=>mobile?loc.tap():loc.click();
  const choose=name=>press(button(panel,name)),pressed=name=>button(panel,name).getAttribute('aria-pressed');
  const shot=name=>renders(p,`living-${name}${mobile?'-phone':''}`);
  await press(button(p,'Living'));
  assert.equal(await p.inputValue('#viewpoint'),'North seating');assert.equal(await pressed('Original'),'true');
  const start=await pose(p),original=await shot('original');
  await choose(mobile?'Face TV':'North glass');
  assert.equal(await pressed('Face TV'),'true');assert.equal(setting(p,'northSofa'),'glass');
  const tv=await shot('tv');assert.ok(different(original,tv)>35,'The sofa must move to the north pane');
  await choose('Face sofa');assert.equal(setting(p,'chairLayout'),'sofa');
  const face=await shot('sofa');assert.ok(different(tv,face)>16,'The two armchairs must move opposite the sofa');
  await choose('Split');assert.equal(setting(p,'chairLayout'),'split');
  assert.ok(different(face,await shot('split'))>8);assert.equal(await pose(p),start);
  const gap=panel.getByRole('slider',{name:'Sofa to coffee table'});
  if(mobile){
    const r=await gap.boundingBox();await gap.tap({position:{x:r.width*.85,y:r.height/2}});
    await p.waitForURL(u=>Number(u.searchParams.get('coffeeGap'))>45);
    assert.equal(setting(p,'coffeeGap'),await gap.inputValue());assert.equal(setting(p,'clawpilotTheme'),'dark');
    const scene=await p.locator('.scene').boundingBox(),tools=await p.locator('.viewTools').boundingBox();
    assert.ok(tools.y>=scene.y+scene.height-1);
  }else{
    await gap.press('Home');assert.equal(setting(p,'coffeeGap'),'35');
    await gap.press('End');assert.equal(setting(p,'coffeeGap'),'60');
    await button(p,'Floor plan').click();
    const dlg=p.getByRole('dialog'),sofa=dlg.locator('[data-north-seat=sofa]');
    assert.equal(await dlg.locator('[data-north-seat=armchair]').count(),2);
    assert.match(await sofa.getAttribute('transform'),/rotate\(0\)/);
    await button(dlg,'Garden view').click();assert.match(await sofa.getAttribute('transform'),/rotate\(180\)/);
    await button(dlg,'North glass').click();
    const faceTV=button(dlg,'Face TV');
    await faceTV.evaluate(el=>el.scrollIntoView({block:'start'}));await faceTV.click();
    await mapClick(p,9.52,12.61);await dlg.waitFor({state:'hidden'});
    await choose('Garden view');await p.getByText(/Step clear of the furniture/).waitFor();
    assert.equal(setting(p,'northSofa'),'glass');await choose('Overview');
  }
  await choose('Garden view');assert.equal(setting(p,'northSofa'),'garden');await choose('Face sofa');
  const garden=await shot('garden');await choose('Oak sling');
  assert.equal(setting(p,'chairs'),'sling');assert.ok(different(garden,await shot('oak'))>5);
  await choose('Chairs');assert.equal(await p.inputValue('#viewpoint'),'Living armchairs');
  await choose('Split');await shot('chairs');
  await choose('Above');assert.equal(await p.locator('main').getAttribute('data-mode'),'cutaway');
  assert.equal(await p.inputValue('#viewpoint'),'Seating from above');await shot('above');
  for(const loc of [panel,p.locator('.mast')])assert.ok(await loc.evaluate(e=>e.scrollWidth<=e.clientWidth));
  assert.ok(await panel.locator('button').evaluateAll(buttons=>buttons.every(b=>b.scrollWidth<=b.clientWidth+1)));
  await choose('Overview');assert.equal(await pose(p),start);
  if(!mobile){
    await choose('Close living options');
    await p.getByLabel('Plan option').selectOption('kitchen');
    await p.waitForURL(u=>u.searchParams.get('plan')==='kitchen',{timeout:loadTimeout});
    await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});await button(p,'Living').click();
    assert.equal(await pressed('Garden view'),'true');assert.equal(await pressed('Split'),'true');
    assert.equal(await gap.inputValue(),'60');assert.equal(setting(p,'northTable'),null);
    await choose('North glass');await choose('Face TV');await shot('west-tv');
  }
  await choose('Reset seating layout');assert.equal(await pressed('Original'),'true');
  for(const key of ['northSofa','chairLayout','coffeeGap','northTable'])assert.equal(setting(p,key),null);
  const sofaX=()=>panel.locator('[data-north-seat=sofa]').evaluate(g=>g.transform.baseVal.getItem(0).matrix.e);
  const x=await sofaX();
  assert.equal(await pressed('Oak sling'),'true');await choose('Move');
  await p.locator('main[data-editor=plan]').waitFor();
  const key=await p.locator('[data-piece][aria-label="North Sofa"]').getAttribute('data-piece');
  await p.getByLabel('Furniture piece').selectOption(key);
  await press(button(p,'Move left 5 cm'));await press(button(p,'Done'));
  await press(button(p,'Living'));
  assert.ok(Math.abs(await sofaX()-x+.05)<.001,'The sketch must follow manual furniture moves');
  await choose('Close living options');
}
const roofOnly=process.argv.includes('--roof-floor');
async function checkRoofFloor(p){
  await button(p,'Finishes').click();
  await button(p,'View Roof flooring').click();
  assert.equal(await p.locator('#viewpoint').inputValue(),'Roof flooring');
  const menu=p.locator('#studio-finishes').getByRole('group',{name:'Roof flooring'}),start=await pose(p);
  assert.equal(await button(menu,'Silver stone').getAttribute('aria-pressed'),'true');
  const lighting=setting(p,'light'),frames=[];
  for(const [name,id] of [['Silver stone','silver'],['Travertine','travertine'],['Basalt','basalt'],['Teak deck','teak'],['Original','original']]){
    const choice=button(menu,name);await choice.click();
    assert.equal(await choice.getAttribute('aria-pressed'),'true');
    assert.equal(setting(p,'roofFloor'),id==='silver'?null:id);
    assert.equal(setting(p,'light'),lighting);assert.equal(await pose(p),start);
    const frame=await renders(p,`roof-floor-${id}`);
    for(const other of frames)assert.ok(different(other,frame)>30,`${id} did not change the rendered terrace`);
    frames.push(frame);
    if(roofOnly&&output){
      const [file]=await Promise.all([p.waitForEvent('download'),button(p,'Save image').click()]);
      await file.saveAs(join(output,`terrace-${id}.png`));
    }
  }
  await button(p,'Floor plan').click();
  const plan=p.getByRole('dialog');
  await button(plan,'Teak deck').click();
  assert.equal(await plan.locator('[data-roof-floor=teak] rect').count(),3);
  assert.equal(await plan.locator('[data-roof-floor=teak] pattern').getAttribute('height'),'0.15');
  await p.keyboard.press('Escape');assert.equal(await pose(p),start);
  assert.equal(await button(menu,'Teak deck').getAttribute('aria-pressed'),'true');
  await button(menu,'Silver stone').click();assert.equal(setting(p,'roofFloor'),null);
  assert.ok(different(frames[0],await renders(p,'roof-floor-restored'))<5);
}
async function checkRoofTouch(p){
  await p.locator('#viewpoint').selectOption('East roof terrace');
  const start=await pose(p);
  await button(p,'Finishes').tap();
  await button(p,'Basalt').tap();assert.equal(setting(p,'roofFloor'),'basalt');
  assert.equal(await pose(p),start);assert.ok(await p.locator('#studio-finishes').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await renders(p,'mobile-roof-floor');
}
const solarOnly=process.argv.includes('--solar');
async function checkSolar(p){
  const main=p.locator('main'),panel=p.locator('#solar-options'),toggle=button(p,'Sun & shadow');
  const date=panel.getByLabel('Solar date'),time=panel.getByLabel('Israel time'),bearing=panel.getByLabel('Garden bearing (°)');
  const slider=panel.getByRole('slider',{name:'Time of day'}),click=name=>button(p,name).click();
  const saved=value=>p.waitForURL(u=>u.searchParams.get('sunTime')===value);
  const daylight=async name=>{
    assert.equal(await main.getAttribute('data-light'),'day');
    return renders(p,`solar-${name}`);
  };
  await click('Zoom out');await zoomAt(p,90);
  const start=await pose(p);
  await (await reachableButton(p,'Sun & shadow')).click();
  assert.equal(await pose(p),start);await zoomAt(p,90);
  assert.equal(setting(p,'light'),'solar');assert.equal(setting(p,'sunBearing'),null);
  await click('Above');assert.equal(await p.inputValue('#viewpoint'),'Garden from above');
  assert.equal(await main.getAttribute('data-mode'),'house');
  const above=await pose(p),summer=await daylight('summer');
  await click('Winter');assert.equal(setting(p,'sunDate'),'2026-12-21');
  assert.equal(await time.inputValue(),'12:00');assert.match(await panel.innerText(),/UTC\+2/);
  assert.deepEqual(await panel.locator('.sunTimes b').allTextContents(),['06:37','11:39','16:40']);
  const winter=await daylight('winter');
  assert.ok(summer.sample.filter((v,i)=>v-winter.sample[i]>10).length>200,'Winter shade should extend over the garden at noon');
  await bearing.fill('91');assert.ok(await panel.getByRole('alert').isVisible());assert.equal(setting(p,'sunBearing'),null);
  await bearing.fill('-30');
  assert.ok(different(winter,await daylight('rotated'))>50,'Calibrating north should rotate the shadows');
  await bearing.fill('12.5');await time.fill('10:15');
  assert.equal(await pose(p),above);await zoomAt(p,100);
  await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
  assert.ok(await toggle.evaluate(el=>document.activeElement===el));
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');assert.equal(setting(p,'sunBearing'),'12.5');
  await p.reload({timeout:loadTimeout});await qualityReady(p,'standard');
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');await toggle.click();
  assert.equal(await date.inputValue(),'2026-12-21');assert.equal(await time.inputValue(),'10:15');assert.equal(await bearing.inputValue(),'12.5');
  await click('Reset garden bearing');assert.equal(setting(p,'sunBearing'),null);
  await date.fill('2026-03-27');await time.fill('02:30');
  assert.ok(await panel.getByRole('alert').isVisible());assert.equal(setting(p,'sunTime'),'10:15');
  await time.fill('01:59');await slider.press('ArrowRight');await saved('03:00');
  assert.match(await panel.innerText(),/UTC\+3/);
  await slider.press('ArrowLeft');await saved('01:59');
  await click('Spring');assert.equal(await date.inputValue(),'2026-03-20');
  await click('Autumn');assert.equal(await date.inputValue(),'2026-09-22');
  await click('Summer');await panel.getByRole('button',{name:/Solar noon/}).click();
  assert.equal(await time.inputValue(),'12:42');assert.equal(setting(p,'sunDate'),'2026-06-21');
  await click('Above');await click('Insane Reality');await qualityReady(p,'insane');
  await time.fill('09:00');const morning=await daylight('morning');
  await slider.fill('960');await saved('16:00');
  assert.ok(different(morning,await daylight('afternoon'))>50,'Shadows should move between morning and afternoon in Insane Reality');
  assert.equal(await pose(p),above);await zoomAt(p,100);
  await click('Take a photo');
  const photo=p.getByRole('link',{name:'Save PNG'});
  await photo.waitFor({timeout:120000});
  assert.match(await p.locator('.photoCaption').innerText(),/2026-06-21 · 16:00 Israel time/);
  const [file]=await Promise.all([p.waitForEvent('download'),photo.click()]);
  assert.equal(file.suggestedFilename(),'Dori-House-G-garden-from-above-solar-2026-06-21-1600.png');
  await click('Close dialog');
  await time.fill('19:15');assert.equal(await main.getAttribute('data-light'),'late');
  await renders(p,'solar-evening');
  await slider.press('End');await saved('23:59');
  assert.equal(await main.getAttribute('data-light'),'night');assert.ok(await panel.getByText('No direct sun').isVisible());
  await renders(p,'solar-night');
  await click('Night');assert.equal(setting(p,'light'),'night');
  assert.equal(await panel.count(),0);assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  for(const key of ['sunDate','sunTime','sunBearing'])assert.equal(setting(p,key),null);
  await toggle.click();assert.equal(await time.inputValue(),'23:59');
  await click('Inside');await time.fill('09:00');assert.equal(await p.inputValue('#viewpoint'),'Facing the garden');
  await daylight('inside');await click('Daylight');assert.equal(setting(p,'light'),null);
}
async function checkSolarTouch(p){
  const tap=async name=>(await reachableButton(p,name)).tap(),panel=p.locator('#solar-options');
  for(const [width,height] of [[390,790],[320,568],[568,320],[667,375]]){
    await p.setViewportSize({width,height});
    for(const next of ['Classic','Studio']){
      await tap('Sun & shadow');
      // Avoid Playwright scrolling a moving season button to the top of the sheet.
      await panel.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished));});
      for(const el of [panel,p.locator('.viewTools')])assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Horizontal overflow');
      assert.ok(await p.locator('.scene').evaluate(e=>e.clientHeight>140));
      assert.ok(await panel.evaluate(el=>el.querySelector('[type=range]').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom));
      await reachableButton(p,'Sun & shadow');await tap(next==='Classic'?'Winter':'Summer');await tap('Above');
      assert.equal(await p.inputValue('#viewpoint'),'Garden from above');
      if(output)await p.screenshot({path:join(output,`solar-${await p.locator('main').getAttribute('data-appearance')}-${width}.png`)});
      await panel.getByRole('button',{name:'Garden',exact:true}).tap();assert.equal(await p.inputValue('#viewpoint'),'North pergola');
      await tap('Close sun and shadow options');await tap(`Switch to ${next}`);
      assert.equal(await button(p,'Sun & shadow').getAttribute('aria-pressed'),'true');
      assert.equal(setting(p,'sunDate'),next==='Classic'?'2026-12-21':'2026-06-21');
    }
  }
}
const pergolaOnly=process.argv.includes('--pergola');
async function checkPergola(p,mobile=false){
  const panel=p.locator('#pergola-options'),press=loc=>mobile?loc.tap():loc.click();
  const choose=name=>press(button(panel,name)),field=name=>panel.getByRole('spinbutton',{name,exact:true});
  const tab=async name=>{if(await panel.locator('.compactTabs').isVisible())await choose(name);};
  const control=(group,name)=>button(panel.getByRole('group',{name:group,exact:true}),name);
  const saved=(key,value)=>p.waitForURL(url=>url.searchParams.get(key)===value);
  const render=name=>renders(p,`pergola-${name}${mobile?'-phone':''}`);
  const photo=async name=>{
    const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}),press(button(p,'Save image'))]);
    const png=await readFile(await dl.path());assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(Math.max(png.readUInt32BE(16),png.readUInt32BE(20)),1920);
    if(output&&!mobile)await dl.saveAs(join(output,`pergola-${name}.png`));
    return imageStats(p,png,name);
  };
  const layout=async()=>{
    for(const el of [p.locator('.mast'),panel])assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth),'Horizontal overflow');
    assert.ok(await p.locator('.scene').evaluate(e=>e.clientHeight>140));
  };
  await press(button(p,'Pergola'));await layout();
  assert.equal(await p.locator('#viewpoint').inputValue(),'North pergola');
  assert.equal(setting(p,'pergola'),null);
  await choose('Hide pergola');assert.equal(setting(p,'pergola'),'off');
  await choose('Above');
  const before=await render('off'),start=await pose(p);
  const bare=mobile?null:await photo('export-bare');
  await choose('Add pergola');assert.equal(setting(p,'pergola'),null);
  const open=await render('slats');assert.ok(different(open,before)>15);
  if(bare)assert.ok(different(bare,await photo('export-above'))>15,'The pergola is missing from the saved photo');
  await field('Slat gap').fill('14');await saved('pergolaGap','14');
  assert.ok(different(open,await render('spaced'))>15);
  await choose('Louvers');await field('Blade angle').fill('0');
  const shut=await render('closed');
  await panel.getByRole('slider',{name:'Adjust blade angle'}).press('End');
  await saved('pergolaAngle','85');
  assert.ok(different(shut,await render('open'))>15);
  await choose('Fabric');await field('Extension').fill('45');
  await saved('pergolaExtension','45');
  assert.ok(different(shut,await render('fabric'))>15);
  await choose('Louvers');assert.equal(await field('Blade angle').inputValue(),'85');
  await field('Blade angle').fill('0');
  await tab('Materials');await layout();
  await press(control('Frame','Oak'));await press(control('Frame color','Natural'));
  await press(control('Roof','Aluminum'));await press(control('Roof color','White'));
  assert.equal(setting(p,'pergolaFrame'),'oak');assert.equal(setting(p,'pergolaRoof'),'aluminum');
  assert.equal(setting(p,'pergolaFrameColor'),'natural');assert.equal(setting(p,'pergolaRoofColor'),'white');
  const white=await render('white');
  await panel.getByLabel('Custom roof color').fill('#485a44');await saved('pergolaRoofColor','485a44');
  assert.ok(different(white,await render('custom'))>15);
  await tab('Size');await layout();
  await field('Width').fill('650');await field('Depth').fill('275');await field('Roof height').fill('285');
  await choose('East');await field('Width').fill('1200');
  assert.ok(await panel.getByRole('alert').isVisible());await field('Width').blur();
  assert.equal(await field('Width').inputValue(),'650');assert.equal(await pose(p),start);
  assert.match(await panel.locator('.pergolaStats').innerText(),/17\.88 m²/);
  await render('size');
  await press(button(p,'Floor plan'));
  const outline=p.locator('dialog [data-pergola=louvers] rect');
  assert.equal(await outline.count(),5);
  assert.deepEqual(await outline.first().evaluate(el=>['x','y','width','height'].map(k=>+Number(el.getAttribute(k)).toFixed(2))),[5.43,16.16,6.50,2.75]);
  if(!mobile){
    await mapClick(p,5.52,18.82);
    await p.locator('dialog').getByText(/not open floor/).waitFor();
  }
  await p.keyboard.press('Escape');
  await choose('Hide pergola');assert.equal(setting(p,'pergola'),'off');
  assert.ok(different(before,await render('hidden'))<10);
  await choose('Add pergola');assert.equal(setting(p,'pergolaWidth'),'650');
  if(!mobile){
    await choose('Close pergola options');
    await p.getByLabel('Plan option').selectOption('living');
    await p.waitForURL(u=>u.searchParams.get('plan')==='living',{timeout:loadTimeout});
    await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
    await press(button(p,'Pergola'));await tab('Size');
    assert.equal(await field('Roof height').inputValue(),'285');
    assert.equal(await button(panel,'East').getAttribute('aria-pressed'),'true');
    await tab('Materials');assert.equal(await panel.getByLabel('Custom roof color').inputValue(),'#485a44');
  }
  await choose('Reset pergola');
  assert.deepEqual([...new URL(p.url()).searchParams.keys()].filter(k=>k.startsWith('pergola')),[]);
  await choose('Inside');assert.equal(await p.locator('#viewpoint').inputValue(),'Facing the garden');
  await render('inside');
  await choose('Garden');await render('garden');await photo('export');
  await choose('Close pergola options');assert.equal(setting(p,'pergola'),null);
  if(mobile)assert.equal(setting(p,'clawpilotTheme'),'dark');
}
const eastOnly=process.argv.includes('--east');
async function checkEast(p,mobile=false){
  const press=el=>mobile?el.tap():el.click(),choose=name=>press(button(p,name));
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const saved=(key,value)=>p.waitForURL(u=>u.searchParams.get(key)===value,{timeout:loadTimeout});
  const shot=name=>renders(p,`east-${name}${mobile?'-phone':''}`);
  const fits=async panel=>assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth),'Panel overflows horizontally');
  const storage=where=>where.getByRole('switch',{name:'Tall cabinets & fridge',exact:true});
  const width=where=>where.getByRole('slider',{name:'Worktop window width',exact:true});
  const west=where=>where.getByRole('switch',{name:'West stair wall',exact:true});
  const kitchen=p.locator('#kitchen-panel'),stairs=p.locator('#stair-options');
  const slider=kitchen.getByRole('slider',{name:'Move tall cabinets and fridge'});
  const current=()=>p.locator('#viewpoint').inputValue();
  async function plan(id){
    await p.getByLabel('Plan option').selectOption(id);await saved('plan',id);await ready();
  }
  await p.goto(url+'?plan=east&worktop=marble&glazing=gap10&entryDepth=40&light=late'+(mobile?'&clawpilotTheme=dark':''),{timeout:loadTimeout});
  await ready();await choose('Kitchen');await saved('view','east-kitchen');
  assert.equal(await current(),'East kitchen glass');assert.equal(await storage(kitchen).getAttribute('aria-checked'),'false');
  assert.equal(await slider.count(),0);
  const start=await pose(p),glass=await shot('glass');
  await press(storage(kitchen));await fits(kitchen);
  assert.equal(setting(p,'eastCabinets'),'on');assert.equal(await slider.inputValue(),'0');
  assert.equal(await slider.getAttribute('max'),'120');
  const counter=await shot('counter');
  assert.ok(different(glass,counter)>45,'Cabinets and island did not appear in front of the glass');
  if(mobile){await slider.tap();assert.ok(+await slider.inputValue()>0);}
  await slider.fill('120');await saved('eastOffset','120');
  assert.ok(different(counter,await shot('entry'))>20,'Moving the cabinets did not change the view');
  assert.equal(await pose(p),start);
  await press(storage(kitchen));assert.equal(setting(p,'eastCabinets'),null);assert.equal(setting(p,'eastOffset'),'120');
  await press(storage(kitchen));assert.equal(await slider.inputValue(),'120');
  await press(button(kitchen,'Reset cabinet position'));assert.equal(await slider.inputValue(),'0');assert.equal(setting(p,'eastOffset'),null);
  await slider.fill('120');await saved('eastOffset','120');
  if(!mobile){
    await p.reload({timeout:loadTimeout});await ready();assert.equal(await pose(p),start);
    await choose('Kitchen');assert.equal(await slider.inputValue(),'120');
    await choose('Entry');const entry=p.locator('#entry-options');
    await press(button(entry,'Front door'));await press(button(entry,'Leaf and a half'));await saved('eastOffset','75');
    await entry.getByLabel('Door width',{exact:true}).fill('130');await saved('eastOffset','45');
    await entry.getByLabel('Half leaf width',{exact:true}).fill('70');await saved('eastOffset','20');
    await choose('Kitchen');assert.equal(await slider.getAttribute('max'),'20');assert.equal(await slider.inputValue(),'20');
    await choose('Entry');await press(button(entry,'Front door'));await press(button(entry,'Reset front door'));
    await choose('Kitchen');assert.equal(await slider.getAttribute('max'),'120');await slider.fill('60');
  }
  await press(button(kitchen,'View worktop window'));await saved('view','worktop-window');
  const span=width(kitchen),worktopPose=await pose(p);
  assert.equal(await current(),'Worktop window');assert.equal(await span.inputValue(),'244');
  assert.equal(await span.getAttribute('min'),'244');assert.equal(await span.getAttribute('max'),'498');
  assert.equal(await span.getAttribute('step'),'1');
  const narrow=await shot('worktop-original');
  if(mobile){await span.tap();assert.ok(+await span.inputValue()>244);}
  await span.fill('371');await saved('worktopWindow','371');assert.equal(await span.getAttribute('aria-valuetext'),'3.71 m');
  if(!mobile){await span.press('ArrowRight');await saved('worktopWindow','372');}
  await press(button(kitchen,'Full width'));await saved('worktopWindow','498');
  assert.equal(await span.inputValue(),'498');assert.ok(await button(kitchen,'Full width').isDisabled());
  assert.ok(different(narrow,await shot('worktop-full'))>30,'The worktop opening did not widen in 3D');
  assert.equal(await pose(p),worktopPose);assert.equal(setting(p,'glazing'),'gap10');
  await press(button(kitchen,'Panorama'));await saved('glazing','panorama');
  assert.equal(await span.count(),0);assert.equal(setting(p,'worktopWindow'),'498');
  if(!mobile){
    await p.reload({timeout:loadTimeout});await ready();assert.equal(await current(),'Worktop window');
    await choose('Kitchen');assert.equal(await span.count(),0);
  }
  await press(button(kitchen,'Use worktop window'));await saved('glazing',null);
  assert.equal(await span.inputValue(),'498');await fits(kitchen);
  await press(button(kitchen,'Reset worktop window width'));await saved('worktopWindow',null);
  assert.equal(await span.inputValue(),'244');
  await press(button(kitchen,'30 cm'));await span.fill('498');await saved('worktopWindow','498');
  await press(button(kitchen,'10 cm'));await saved('glazing','gap10');
  assert.equal(await pose(p),worktopPose);assert.equal(await span.inputValue(),'498');
  await choose('Stairs');await saved('view','west-stair');await fits(stairs);
  assert.equal(await current(),'West stair wall');assert.equal(await west(stairs).getAttribute('aria-checked'),'true');
  const point=await pose(p),closed=await shot('west-wall');
  await press(west(stairs));await saved('westWall','off');
  const open=await shot('west-open');
  assert.ok(different(closed,open)>40,'West wall stays visible');
  await press(button(stairs,'Steel & oak'));await press(button(stairs,'Glass'));
  assert.ok(different(open,await shot('west-glass'))>20,'Missing return flight or rail change');
  assert.equal(await pose(p),point);await press(button(stairs,'Front'));await saved('view',null);
  assert.equal(await current(),'Oak staircase');await shot('centre');
  await press(button(stairs,'View west stair wall'));await saved('view','west-stair');
  if(mobile){
    assert.equal(setting(p,'clawpilotTheme'),'dark');
    await press(button(stairs,'Close stair options'));await p.locator('#viewpoint').selectOption('Front kitchen');
    await choose('Kitchen');assert.equal(await width(kitchen).count(),0);
    await press(button(kitchen,'Close kitchen options'));
    await p.locator('#viewpoint').selectOption('Worktop window');await saved('view','worktop-window');
    await plan('north');assert.equal(setting(p,'worktopWindow'),null);assert.equal(setting(p,'view'),null);
    return;
  }
  await p.reload({timeout:loadTimeout});await ready();
  assert.equal(await pose(p),point);
  for(const [key,value] of Object.entries({westWall:'off',eastCabinets:'on',eastOffset:'60',entryDepth:'40',glazing:'gap10',worktop:'marble',railing:'glass',stairs:'steel'}))
    assert.equal(setting(p,key),value,key);
  await choose('Floor plan');
  const dialog=p.getByRole('dialog'),bank=dialog.locator('[data-east-bank]');
  const island=()=>dialog.locator('[data-island=oak]').getAttribute('transform');
  assert.match(await dialog.locator('[data-kitchen-glass] title').textContent(),/2\.90 × 2\.95/);
  const opening=dialog.locator('[data-worktop-window]');
  assert.equal(await width(dialog).inputValue(),'498');assert.equal(+await opening.getAttribute('x'),6.66);
  assert.match(await opening.locator('title').textContent(),/4\.98 × 1\.95/);
  await width(dialog).fill('371');await saved('worktopWindow','371');
  assert.equal((+await opening.getAttribute('width')).toFixed(2),'3.71');
  assert.match(await opening.locator('title').textContent(),/3\.71 × 1\.95/);
  assert.match(await dialog.locator('[data-kitchen-glass] title').textContent(),/2\.90 × 2\.95/);
  assert.match(await island(),/translate\(8\.65 /);assert.equal(await bank.count(),1);
  await press(storage(dialog));assert.equal(await bank.count(),0);assert.match(await island(),/translate\(9\.35 /);
  await press(storage(dialog));assert.equal(await bank.count(),1);
  assert.equal(await dialog.locator('[data-open-stair]').count(),1);
  assert.equal(await dialog.locator('[data-west-rail]').count(),1);assert.equal(await dialog.locator('[data-west-wall]').count(),0);
  await press(west(dialog));assert.equal(await dialog.locator('[data-west-wall]').count(),1);
  assert.equal(await dialog.locator('[data-west-rail]').count(),0);await press(west(dialog));
  await press(button(dialog,'Close dialog'));await choose('Night');await shot('night');
  await choose('Cutaway');await shot('cutaway');await p.locator('#viewpoint').selectOption('West stair wall');await saved('view','west-stair');
  for(const id of ['kitchen','living','north']){
    await plan(id);assert.equal(await current(),'West stair wall');
    assert.equal(setting(p,'eastCabinets'),null);assert.equal(setting(p,'eastOffset'),null);assert.equal(setting(p,'worktopWindow'),null);
    await choose('Stairs');assert.equal(await west(stairs).getAttribute('aria-checked'),'false');
    await press(west(stairs));assert.equal(setting(p,'westWall'),null);await press(west(stairs));
    await choose('Kitchen');assert.equal(await storage(kitchen).count(),0);assert.equal(await width(kitchen).count(),0);
    await choose('Stairs');await saved('view','west-stair');await press(button(stairs,'Close stair options'));
  }
  await plan('placement');assert.equal(setting(p,'westWall'),null);assert.equal(setting(p,'view'),null);
  await choose('Stairs');assert.equal(await west(stairs).count(),0);assert.equal(await current(),'Oak staircase');
}
const centralOnly=process.argv.includes('--central');
async function checkCentral(p,mobile=false){
  const press=loc=>mobile?loc.tap():loc.click();
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const view=name=>p.locator('#viewpoint').selectOption(name);
  const shot=name=>renders(p,`central-${name}${mobile?'-phone':''}`);
  const finishes=p.locator('#studio-finishes');
  const tv=name=>button(finishes.getByRole('group',{name:'TV wall',exact:true}),name);
  const height=finishes.getByLabel('TV wall height (cm)',{exact:true});
  const sliderHeight=finishes.getByRole('slider',{name:'TV wall height'});
  const glazing=finishes.locator('.tvHeight > small');
  const toggle=where=>where.getByRole('switch',{name:'TV & fireplace'});
  const switcher=toggle(finishes);
  async function plan(id){
    await p.getByLabel('Plan option').selectOption(id);
    await p.waitForURL(u=>u.searchParams.get('plan')===id,{timeout:loadTimeout});await ready();
    await press(button(p,'Finishes'));
  }
  async function northTv(){
    await plan('north-tv');
    for(const key of ['view','centralTv','glazing','northTable','northSeats','northChairs'])assert.equal(setting(p,key),null,key);
    assert.equal(await switcher.count(),0);
    assert.equal(await p.locator('.mini [data-central-tv]').count(),1);
    assert.equal(await p.locator('.mini [data-north-dining]').getAttribute('data-north-dining'),'6');
    await shot('north-tv');
    await height.fill('278');await height.press('Enter');
    assert.equal(await glazing.innerText(),'17 cm glass above');
    await sliderHeight.fill('180');
    assert.equal(await height.inputValue(),'180');
    assert.equal(await glazing.innerText(),'115 cm glass above');
    assert.equal(await sliderHeight.getAttribute('aria-valuetext'),'180 cm, 115 cm glass above');
    assert.equal(setting(p,'tvHeight'),'180');
  }
  if(!mobile){
    await p.goto(url+'?plan=placement&tvWall=concrete&glazing=gap10&northSofa=glass&northTable=5.24,14.05',{timeout:loadTimeout});await ready();
  }else{
    await press(button(p,'Finishes'));await press(tv('Exposed concrete'));
  }
  await plan('central');
  assert.equal(await p.inputValue('#viewpoint'),'Garden living');
  assert.equal(setting(p,'northTable'),null);assert.equal(setting(p,'northSofa'),null);
  assert.equal(await button(p,'View from sofa').count(),0);
  assert.equal(await switcher.getAttribute('aria-checked'),'false');
  assert.ok(await finishes.evaluate(e=>e.scrollWidth<=e.clientWidth),'TV switch exceeds the inspector');
  await shot('room');
  await view('Entry dining');await shot('dining');
  await press(button(finishes,'View TV wall'));
  await p.waitForURL(u=>u.searchParams.get('view')==='wall');
  const point=await pose(p),glass=await shot('glass');
  await press(switcher);const concrete=await shot('concrete');
  assert.equal(setting(p,'centralTv'),'on');
  assert.equal(await tv('Exposed concrete').getAttribute('aria-pressed'),'true');
  assert.equal(await pose(p),point);
  assert.ok(different(glass,concrete)>45,'The optional wall must replace the middle garden glass');
  if(!mobile)assert.ok(concrete.flame>glass.flame+40,'Missing fire in the new wall');
  await press(tv('Natural stone'));const stone=await shot('stone');
  await press(tv('Original'));const oak=await shot('original');
  assert.ok(different(stone,concrete)>10&&different(oak,stone)>10,'The surround must change');
  assert.equal(await pose(p),point);
  await sliderHeight.fill('100');
  assert.equal(await glazing.innerText(),'195 cm glass above · TV only');
  assert.equal(setting(p,'tvHeight'),'100');
  assert.ok(different(oak,await shot('low-wall'))>25,'The upper window must change the rendered facade');
  await press(switcher);assert.equal(setting(p,'centralTv'),null);
  assert.equal(await height.count(),0);
  assert.equal(await pose(p),point);
  await press(tv('Exposed concrete'));
  assert.equal(await switcher.getAttribute('aria-checked'),'true');
  assert.equal(await height.inputValue(),'100');
  await sliderHeight.fill('295');
  assert.equal(await glazing.innerText(),'Full height');assert.equal(setting(p,'tvHeight'),null);
  await press(switcher);await press(switcher);
  assert.equal(await tv('Exposed concrete').getAttribute('aria-pressed'),'true');
  if(mobile){await northTv();assert.equal(setting(p,'clawpilotTheme'),'dark');return;}
  await view('Garden glazing');
  await p.waitForURL(u=>u.searchParams.get('view')==='facade');
  const garden=await pose(p),white=await shot('facade-wall');
  await press(switcher);const glazed=await shot('facade-glass');
  assert.equal(await pose(p),garden);
  assert.ok(different(white,glazed)>15,'The TV switch must change the garden elevation');
  await press(switcher);await view('TV & fireplace');
  await press(button(p,'Night'));await shot('night');
  await p.reload({timeout:loadTimeout});await ready();
  await press(button(p,'Finishes'));
  assert.equal(await pose(p),point);assert.equal(setting(p,'glazing'),'gap10');
  assert.equal(await switcher.getAttribute('aria-checked'),'true');
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}),press(button(p,'Save image'))]);
  const png=await readFile(await dl.path());assert.equal(png.readUInt32BE(16),1920);
  await press(button(p,'Floor plan'));
  const dialog=p.getByRole('dialog'),media=dialog.locator('[data-central-tv]');
  const slider=dialog.locator('[data-garden-slider]');
  const gardenWindows=()=>slider.evaluate(door=>[...door.parentElement.querySelectorAll('rect.window')]
    .map(r=>[Math.round(100*r.x.baseVal.value),Math.round(100*r.width.baseVal.value)]));
  assert.equal(await dialog.locator('[data-central-sofa]').count(),1);
  assert.equal(await slider.count(),1);
  assert.equal(await dialog.locator('[data-north-dining]').getAttribute('transform'),'translate(10.08 14.03)');
  assert.deepEqual(await gardenWindows(),[[94,322],[426,73],[697,73],[780,322]]);
  assert.equal(await media.count(),1);await press(toggle(dialog));assert.equal(await media.count(),0);
  assert.deepEqual(await gardenWindows(),[[94,322],[426,344],[780,322]]);
  await press(button(dialog,'Close dialog'));assert.equal(await pose(p),point);
  await view('Seating from above');await shot('layout');
  assert.equal(await p.locator('main').getAttribute('data-mode'),'cutaway');
  await press(button(p,'Dining'));
  const panel=p.locator('#dining-options');
  for(const name of ['6 chairs','Turned','10 cm','Move toward the living room 10 cm'])await press(button(panel,name));
  assert.equal(setting(p,'northTable'),'9.98,14.03');
  await press(button(panel,'Reset table position'));assert.equal(setting(p,'northTable'),null);
  await press(button(panel,'Close dining options'));await view('Central living');
  await press(button(p,'Finishes'));
  await press(switcher);await view('Front living');assert.equal(await switcher.count(),0);
  await press(tv('Natural stone'));assert.equal(setting(p,'southTv'),'stone');
  await view('Garden living');assert.equal(await tv('Exposed concrete').getAttribute('aria-pressed'),'true');
  await press(button(p,'Daylight'));await northTv();
  await view('Seating from above');await shot('north-tv-layout');
  await press(button(p,'Floor plan'));
  assert.equal(await media.count(),1);assert.equal(await toggle(dialog).count(),0);
  assert.match(await media.locator('title').textContent(),/180 cm high/);
  assert.deepEqual(await gardenWindows(),[[94,300],[447,50],[497,200],[697,50],[802,300]]);
  assert.equal(await dialog.locator('[data-north-dining]').getAttribute('transform'),'translate(9.82 14.26)');
  await press(button(dialog,'Original PDF'));
  const drawing=await readFile(new URL('../src/assets/plan-5-G.webp',import.meta.url));
  assert.ok(await dialog.locator('.sheetImage').evaluate(async (img,base64)=>{
    await img.decode();return img.src.endsWith(base64);
  },drawing.toString('base64')),'The original drawing must come from the 16 Dec sheet');
  await press(button(dialog,'Close dialog'));
  await view('Entry dining');await shot('north-tv-dining');
  await view('TV & fireplace');await p.waitForURL(u=>u.searchParams.get('view')==='wall');
  await p.reload({timeout:loadTimeout});await ready();
  await press(button(p,'Finishes'));
  assert.equal(await pose(p),point);
  assert.equal(await height.inputValue(),'180');
  assert.ok((await shot('north-tv-wall')).flame>glass.flame+40,'Missing fixed fireplace after reload');
  await press(button(p,'Dining'));await press(button(panel,'4 chairs'));
  assert.equal(setting(p,'northSeats'),'4');
  await press(button(panel,'Close dining options'));
  await press(button(p,'My plans'));await dialog.getByLabel('Plan name').fill('Four by the entrance');
  await press(button(dialog,'Save plan'));await dialog.locator('.planSaved').waitFor();
  await press(button(dialog,'Close dialog'));await plan('central');
  assert.equal(setting(p,'tvHeight'),null);
  assert.equal(setting(p,'northSeats'),null);assert.equal(await switcher.getAttribute('aria-checked'),'false');
  await press(button(p,'My plans'));await press(button(dialog,'Open Four by the entrance'));
  await p.waitForURL(u=>u.searchParams.get('plan')==='north-tv',{timeout:loadTimeout});await ready();
  assert.equal(setting(p,'tvHeight'),'180');
  assert.equal(await p.locator('.mini [data-north-dining]').getAttribute('data-north-dining'),'4');
  assert.equal(await p.locator('.mini [data-central-tv]').count(),1);
  await plan('cinema');assert.equal(setting(p,'centralTv'),null);
  await button(p,'Lower screen').waitFor();await plan('placement');await press(button(finishes,'View TV wall'));
  assert.equal(await switcher.count(),0);assert.equal(await tv('Exposed concrete').getAttribute('aria-pressed'),'true');
}
const cinemaOnly=process.argv.includes('--cinema');
async function checkCinema(p,mobile=false){
  const press=name=>mobile?button(p,name).tap():button(p,name).click();
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  async function plan(id){
    await p.getByLabel('Plan option').selectOption(id);
    await p.waitForURL(u=>u.searchParams.get('plan')===id,{timeout:loadTimeout});await ready();
    await press('Finishes');
  }
  const settled=()=>p.locator('#studio-finishes [aria-label="North cinema"][aria-busy=false]').waitFor({timeout:loadTimeout});
  const shot=async name=>{await settled();return renders(p,`cinema-${name}${mobile?'-phone':''}`);};
  await press('Finishes');await press('Natural stone');await plan('cinema');
  assert.equal(await p.inputValue('#viewpoint'),'Garden living');
  assert.equal(await button(p,'View TV wall').count(),0);
  assert.ok(await p.locator('#studio-finishes').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await shot('room');await press('View from sofa');
  await p.waitForURL(u=>u.searchParams.get('view')==='sofa');
  assert.equal(await p.inputValue('#viewpoint'),'Cinema sofa');
  const seated=await pose(p),glass=await shot('glass');
  await press('Lower screen');const blank=await shot('blank');
  assert.equal(setting(p,'screen'),'down');assert.equal(setting(p,'projector'),null);
  await press('Turn on projector');const lit=await shot('lit');
  assert.equal(setting(p,'projector'),'on');assert.equal(await pose(p),seated);
  assert.ok(different(glass,blank)>70&&different(blank,lit)>45,'Screen and projected image must both change the seated view');
  await press('Night');await shot('night');
  if(!mobile){
    await p.reload({timeout:loadTimeout});await ready();await press('Finishes');await settled();
    assert.equal(await pose(p),seated);assert.equal(await button(p,'Turn off projector').getAttribute('aria-pressed'),'true');
    assert.equal(await button(p,'Night').getAttribute('aria-pressed'),'true');
    const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}),press('Save image')]);
    const png=await readFile(await dl.path());assert.equal(Math.max(png.readUInt32BE(16),png.readUInt32BE(20)),1920);
    await press('Floor plan');
    const dialog=p.getByRole('dialog');
    assert.equal(await dialog.locator('[data-cinema-sofa]').count(),2);
    const screen=dialog.locator('[data-cinema-screen]');
    assert.equal(await screen.getAttribute('data-cinema-screen'),'on');
    await button(dialog,'Turn off projector').click();
    assert.equal(await screen.getAttribute('data-cinema-screen'),'down');
    await button(dialog,'Close dialog').click();
  }else await press('Turn off projector');
  await settled();assert.equal(setting(p,'screen'),'down');assert.equal(setting(p,'projector'),null);
  await press('Raise screen');await settled();assert.equal(setting(p,'screen'),null);
  await press('Turn on projector');await settled();assert.equal(setting(p,'screen'),'down');
  await press('Raise screen');await settled();assert.equal(setting(p,'projector'),null);
  await press('Stand up');await p.waitForURL(u=>!u.searchParams.has('view'));
  assert.notEqual(await pose(p),seated);
  if(mobile){assert.equal(setting(p,'clawpilotTheme'),'dark');return;}
  await p.locator('#viewpoint').selectOption('Front living');
  await press('View TV wall');assert.equal(await p.inputValue('#viewpoint'),'South TV & fire');
  await p.locator('#viewpoint').selectOption('Garden living');
  await press('Turn on projector');await settled();await shot('night-room');
  await plan('placement');await press('View TV wall');
  assert.equal(await p.inputValue('#viewpoint'),'TV & fireplace');
  assert.equal(await button(p,'Natural stone').getAttribute('aria-pressed'),'true');
  for(const key of ['screen','projector'])assert.equal(setting(p,key),null);
}
const diningOnly=process.argv.includes('--dining');
async function checkDining(p,mobile=false){
  const panel=p.locator('#dining-options'),press=loc=>mobile?loc.tap():loc.click();
  const choose=name=>press(button(panel,name));
  const gaps=()=>panel.locator('.diningGaps li').evaluateAll(ls=>Object.fromEntries(ls.map(l=>[l.dataset.gap,parseFloat(l.querySelector('b').textContent)])));
  await press(button(p,'Dining'));await panel.waitFor();
  assert.equal(await p.locator('main').getAttribute('data-floor'),'G');assert.equal(await p.inputValue('#viewpoint'),'');
  assert.equal(setting(p,'northTable'),null);
  const before=await gaps();
  for(const dir of ['north','west','east'])assert.ok(before[dir]>1.2,`Default ${dir} clearance ${before[dir]}`);
  const start=await pose(p),first=await renders(p,`dining${mobile?'-phone':''}`);
  await choose('10 cm');await choose('Move toward the living room 10 cm');
  assert.equal(setting(p,'northTable'),'5.25,14.05');
  const after=await gaps();assert.ok(Math.abs(after.west-before.west-.10)<.011&&Math.abs(before.east-after.east-.10)<.011);
  assert.equal(await pose(p),start,'Moving the table should not move the camera');
  assert.ok(different(first,await renders(p,`dining-moved${mobile?'-phone':''}`))>3,'The table did not move in 3D');
  await choose('6 chairs');assert.equal(setting(p,'northSeats'),'6');
  await choose('Turned');assert.equal(setting(p,'northChairs'),'diagonal');
  if(!mobile){
    // Grab the table in the 3D view and drag it toward the living room.
    await choose('View table');
    const box=await p.locator('.scene').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    const was=setting(p,'northTable');
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+90,y,{steps:8});await p.mouse.up();
    await p.waitForFunction(v=>new URL(location.href).searchParams.get('northTable')!==v,was);
  }
  await choose('Reset table position');assert.equal(setting(p,'northTable'),null);
  await choose('4 chairs');await choose('Square to room');
  assert.equal(setting(p,'northSeats'),null);assert.equal(setting(p,'northChairs'),null);
  await choose('Close dining options');await panel.waitFor({state:'detached'});
}
const doorOnly=process.argv.includes('--door');
async function checkFrontDoor(p,mobile=false){
  const press=loc=>mobile?loc.tap():loc.click(),panel=p.locator('#entry-options');
  const choose=name=>press(button(panel,name)),pressed=name=>button(panel,name).getAttribute('aria-pressed');
  const field=name=>panel.getByRole('spinbutton',{name,exact:true});
  const saved=(key,value)=>p.waitForURL(url=>url.searchParams.get(key)===value);
  const render=name=>renders(p,`door-${name}${mobile?'-phone':''}`);
  const layout=async()=>{for(const el of [p.locator('.mast'),panel])assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth),'Horizontal overflow');};
  const stats=()=>panel.locator('.doorStats').innerText();
  await press(button(p,'Entry'));await choose('Front door');await layout();
  assert.equal(await p.locator('#viewpoint').inputValue(),'Entrance door');
  for(const name of ['Front door','Paneled','Single leaf','Charred oak'])assert.equal(await pressed(name),'true',name);
  assert.equal(await field('Door width').inputValue(),'100');assert.equal(await field('Door height').inputValue(),'280');
  assert.equal(await field('Half leaf width').count(),0);assert.match(await stats(),/100 × 280 cm/);
  const start=await pose(p),paneled=await render('paneled');
  await choose('Rustic');assert.equal(setting(p,'doorStyle'),'rustic');
  const rustic=await render('rustic');assert.ok(different(paneled,rustic)>30,'The rustic door did not change the view');
  await choose('Leaf and a half');assert.equal(setting(p,'doorLeaf'),'half');
  assert.equal(await field('Half leaf width').inputValue(),'45');assert.match(await stats(),/145 × 280 cm/);
  const pair=await render('rustic-half');assert.ok(different(rustic,pair)>30,'The half leaf did not appear');
  await field('Door width').fill('110');await saved('doorWidth','110');
  await field('Half leaf width').fill('50');await saved('doorHalf','50');
  await field('Door height').fill('240');await saved('doorHeight','240');
  assert.match(await stats(),/160 × 240 cm/);
  if(!mobile)assert.match(await panel.locator('.doorNote').innerText(),/G12 \(60 cm\) is omitted/);
  await field('Door width').fill('200');assert.ok(await panel.getByRole('alert').isVisible());await field('Door width').blur();
  assert.equal(await field('Door width').inputValue(),'110');assert.equal(setting(p,'doorWidth'),'110');
  await choose('Sage green');assert.equal(setting(p,'doorColor'),'sage');assert.equal(await pressed('Sage green'),'true');
  const sage=await render('sage');assert.ok(different(pair,sage)>30,'Color did not change');
  await panel.getByLabel('Custom door color').fill('#8a3b2e');await saved('doorColor','8a3b2e');
  assert.ok(different(sage,await render('custom'))>20,'Custom color did not change');
  for(const style of ['Modern','Glazed']){
    await choose(style);assert.equal(await pressed(style),'true');await render(style.toLowerCase());
  }
  assert.equal(await pose(p),start);await layout();
  await choose('Inside');assert.equal(await p.locator('#viewpoint').inputValue(),'Front door · inside');await render('inside');
  await choose('Outside');assert.equal(await pose(p),start);
  // Reopening Entry at the door goes straight back to the door, without moving.
  await choose('Close entry options');await press(button(p,'Entry'));
  assert.equal(await pressed('Front door'),'true');assert.equal(await pose(p),start);
  if(!mobile){
    await press(button(p,'Floor plan'));
    const mark=p.locator('dialog [data-front-door]');
    assert.equal(await mark.getAttribute('data-front-door'),'glazed');assert.equal(await mark.getAttribute('data-door-leaf'),'half');
    assert.equal(await p.locator('dialog [data-half-leaf]').count(),1);
    assert.match(await mark.locator('title').textContent(),/Glazed · 110 \+ 50 × 240 cm/);
    await p.keyboard.press('Escape');
    await p.reload({timeout:loadTimeout});await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
    await press(button(p,'Entry'));await choose('Front door');
    for(const name of ['Glazed','Leaf and a half'])assert.equal(await pressed(name),'true',name);
    assert.equal(await field('Door width').inputValue(),'110');
    assert.equal(await panel.getByLabel('Custom door color').inputValue(),'#8a3b2e');
  }
  await choose('Reset front door');
  assert.deepEqual([...new URL(p.url()).searchParams.keys()].filter(k=>k.startsWith('door')),[]);
  assert.ok(different(paneled,await render('reset'))<15,'Reset did not restore the original door');
  await choose('Wardrobe');assert.equal(await p.locator('#viewpoint').inputValue(),'Garden entry closets');
  assert.equal(await pressed('Full run'),'true');
  await choose('Close entry options');
  await p.locator('#viewpoint').selectOption('Garden living');
  if(doorOnly&&!mobile){
    // On the east corner kitchen sheet the counter leaves 105 cm: no half leaf. A larger door chosen elsewhere carries over.
    await press(button(p,'Entry'));await choose('Front door');
    await choose('Leaf and a half');await field('Door width').fill('120');await saved('doorWidth','120');
    await choose('Close entry options');
    await p.getByLabel('Plan option').selectOption('kitchen');
    await p.waitForURL(u=>u.searchParams.get('plan')==='kitchen',{timeout:loadTimeout});
    await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
    await press(button(p,'Entry'));await choose('Front door');await layout();
    assert.ok(await button(panel,'Leaf and a half').isDisabled());assert.equal(await pressed('Single leaf'),'true');
    assert.equal(await field('Door width').inputValue(),'105');assert.equal(await field('Door width').getAttribute('max'),'105');
    assert.equal(await panel.locator('.doorLimit').innerText(),
      'Up to 105 cm wide here, clear of the kitchen counter. No room for a half leaf. Your 120 + 45 cm door is narrowed to fit.');
    assert.equal(setting(p,'doorLeaf'),'half');assert.equal(setting(p,'doorWidth'),'120');
    await render('kitchen');
    await press(button(p,'Floor plan'));
    assert.match(await p.locator('dialog [data-front-door] title').textContent(),/Paneled · 105 × 280 cm/);
    await p.keyboard.press('Escape');
    await field('Door width').fill('90');await saved('doorWidth','90');assert.equal(setting(p,'doorLeaf'),null);
    assert.equal(await panel.locator('.doorLimit').innerText(),'Up to 105 cm wide here, clear of the kitchen counter. No room for a half leaf.');
    await choose('Reset front door');await choose('Close entry options');
  }
}
const heightsOnly=process.argv.includes('--heights');
async function checkHeights(p){
  const panel=p.locator('#heights-options'),view=p.locator('#viewpoint');
  const click=name=>button(p,name).click(),sw=name=>panel.getByRole('switch',{name,exact:true});
  const toggle=sw('Gypsum ceiling'),follow=sw('Third-person walk'),led=sw('Perimeter LEDs'),linen=sw('Concealed curtains');
  const cm=name=>panel.getByLabel(`${name} (cm)`,{exact:true});
  const enter=async(field,value)=>{await field.fill(String(value));await field.press('Enter');};
  const person=cm('Person height'),gap=cm('Wall gap'),glass=cm('Glazing drop'),gypsum=cm('Gypsum drop');
  const match=button(panel,'Match glazing to ceiling');
  async function check(top,ceiling){
    assert.deepEqual(await panel.locator('output').allTextContents(),[top,ceiling]);
    await p.getByTestId('room-size').filter({hasText:`ceiling ${ceiling}`}).waitFor();
  }
  await view.selectOption('Garden living');await click('Dimensions');
  const start=await pose(p);
  await click('Heights');await check('2.95 m','2.95 m');
  assert.equal(await person.inputValue(),'160');assert.ok(!await follow.isChecked());
  await panel.getByText('Eye level 1.50 m').waitFor();
  await enter(person,211);
  await p.getByRole('status').filter({hasText:'whole number from 100 to 210 cm'}).waitFor();
  assert.equal(await person.inputValue(),'160');
  assert.ok(await gypsum.isDisabled()&&await match.isDisabled());
  assert.ok(await gap.isDisabled()&&await led.isDisabled()&&await linen.isDisabled());
  assert.equal(await gypsum.inputValue(),'15');
  await toggle.click();await check('2.95 m','2.80 m');
  assert.equal(await gap.inputValue(),'15');assert.ok(await led.isChecked()&&!await linen.isChecked());
  await linen.click();
  await enter(gap,1);assert.ok(await led.isDisabled()&&await linen.isDisabled());
  await enter(gap,2);assert.ok(await led.isChecked()&&await linen.isDisabled());
  await enter(gap,12);assert.ok(await linen.isChecked());
  await enter(glass,25);await check('2.70 m','2.80 m');
  assert.equal(await pose(p),start);
  await click('Floor plan');
  const panes=await p.locator('dialog .planDrawing rect.window title').allTextContents();
  for(const id of ['G01','G03'])assert.ok(panes.includes(`${id} · 4.00 × 2.70 m`),`${id} should follow Heights`);
  await click('Close dialog');
  await glass.fill('45');await glass.press('Escape');
  assert.equal(await glass.inputValue(),'25');
  await enter(glass,96);
  await p.getByRole('status').filter({hasText:'whole number from 0 to 95 cm'}).waitFor();
  assert.equal(await glass.inputValue(),'25');
  await match.click();await check('2.80 m','2.80 m');
  await gypsum.fill('20');await gypsum.blur();await check('2.80 m','2.75 m');
  await toggle.click();await check('2.80 m','2.95 m');
  assert.equal(await gypsum.inputValue(),'20');assert.equal(setting(p,'ceiling'),null);
  assert.ok(await linen.isDisabled()&&!await linen.isChecked());assert.equal(setting(p,'curtains'),'on');
  await toggle.click();assert.ok(await linen.isChecked());
  await panel.getByRole('slider',{name:'Glazing drop'}).fill('25');
  await panel.getByRole('slider',{name:'Gypsum drop'}).fill('18');
  await panel.getByRole('slider',{name:'Wall gap'}).fill('24');
  await p.waitForURL(u=>u.searchParams.get('glazingDrop')==='25'&&u.searchParams.get('gypsumDrop')==='18'&&u.searchParams.get('gypsumGap')==='24');
  await check('2.70 m','2.77 m');
  await click('Dimensions');await click('Garden view');
  const garden=await pose(p),eyes=await renders(p,'heights-eyes');
  await panel.getByRole('slider',{name:'Person height'}).fill('192');
  await panel.getByText('Eye level 1.80 m').waitFor();
  const tall=await renders(p,'heights-tall');
  assert.ok(different(eyes,tall)>30,'Person height should move the eye line');
  await follow.click();
  const walking=await renders(p,'heights-walker');
  assert.ok(different(tall,walking)>60,'Following the visitor should move the camera behind them');
  await click('Measure');
  const measuring=await renders(p,'heights-measure');
  assert.ok(different(tall,measuring)<different(tall,walking)/2,'Measuring should temporarily return to eye level');
  await click('Close tape measure');assert.ok(await follow.isChecked());assert.equal(await pose(p),garden);
  await p.locator('.scene').focus();
  for(const key of ['w','ArrowLeft']){
    const before=await pose(p);
    await p.keyboard.down(key);
    try{await changed(p,before);}finally{await p.keyboard.up(key);}
  }
  await led.click();
  await p.reload({timeout:loadTimeout});await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  await click('Dimensions');await click('Heights');await check('2.70 m','2.77 m');
  assert.equal(await person.inputValue(),'192');assert.equal(await gap.inputValue(),'24');
  assert.ok(await follow.isChecked()&&await linen.isChecked()&&!await led.isChecked());
  await click('Dimensions');await click('Garden view');
  assert.equal(await view.inputValue(),'Facing the garden');
  await follow.click();await click('Night');
  const unlit=await renders(p,'heights-garden');
  await led.click();const lit=await renders(p,'heights-perimeter');
  assert.ok(different(lit,unlit)>3,'The perimeter LEDs should light the gypsum edge');
  await linen.click();
  assert.ok(different(lit,await renders(p,'heights-bare-windows'))>10,'Curtains should change the rendered facade');
  assert.equal(await pose(p),garden);
  await reachableButton(p,'Close heights');await (await reachableButton(p,'Reset heights')).click();
  assert.equal(await gypsum.inputValue(),'15');assert.equal(await person.inputValue(),'160');
  for(const key of ['glazingDrop','ceiling','gypsumDrop','gypsumGap','perimeterLed','curtains','personHeight','thirdPerson'])assert.equal(setting(p,key),null);

  await click('Floor plan');await mapClick(p,8.6,16.05);await p.getByRole('dialog').waitFor({state:'hidden'});
  await enter(glass,95);await enter(person,210);
  await p.getByText(/Step clear of the low opening/).waitFor();assert.equal(await person.inputValue(),'160');
  await enter(glass,0);await enter(person,210);await enter(glass,95);
  await p.getByText(/Step clear of the sliding door/).waitFor();assert.equal(await glass.inputValue(),'0');
  await click('Reset heights');await click('Close heights');
  await click('Go to First floor');
  const upstairs=await pose(p),stop=await view.inputValue();
  await click('Heights');await enter(person,180);
  assert.match(upstairs,/^Walk · F/);assert.equal(await pose(p),upstairs);assert.equal(await view.inputValue(),stop);
  await click('Close heights');
  await click('Cutaway');await click('Heights');
  assert.match(await pose(p),/^Walk · G/);assert.equal(await view.inputValue(),'Facing the garden');
  await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
}
async function checkHeightsTouch(p){
  const panel=p.locator('#heights-options'),tap=async name=>(await reachableButton(p,name)).tap();
  for(const [width,height] of [[390,790],[320,568],[449,810],[521,721],[568,320],[981,800]]){
    await p.setViewportSize({width,height});
    for(const target of ['Classic','Studio']){
      await tap('Heights');await panel.waitFor();
      assert.ok(await p.locator('.scene').evaluate(e=>{
        const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return [-1,0,1].every(i=>document.elementFromPoint(x,y+i*innerHeight/10)===e);
      }),`Heights obscures the model at ${width}×${height}`);
      assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth),'Heights overflows horizontally');
      await reachableButton(p,'Dimensions');
      if(width===320){
        await panel.getByRole('switch',{name:'Third-person walk'}).tap();
        await panel.getByRole('switch',{name:'Gypsum ceiling'}).tap();
        if(target==='Classic'){
          await panel.getByRole('switch',{name:'Concealed curtains'}).tap();
          assert.equal(setting(p,'curtains'),'on');
        }
        await button(panel,'Match glazing to ceiling').scrollIntoViewIfNeeded();
        await tap('Match glazing to ceiling');
        assert.equal(setting(p,'glazingDrop'),target==='Classic'?'15':null);
      }
      await panel.evaluate(e=>e.scrollTop=e.scrollHeight);
      await reachableButton(p,'Reset heights');
      await tap('Close heights');await tap(`Switch to ${target}`);
    }
  }
}
const parkingOnly=process.argv.includes('--parking');
async function checkParking(p,mobile=false){
  const panel=p.locator('#parking-options'),cars=panel.locator('[data-parked-car]'),model=panel.getByLabel('Vehicle model');
  const press=loc=>mobile?loc.tap():loc.click(),choose=name=>press(button(panel,name));
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const view=async(name,id)=>{
    await choose(name);await p.waitForURL(u=>u.searchParams.get('view')===id);
    assert.equal(await p.locator('main').getAttribute('data-mode'),name==='Above'?'cutaway':'walk');
  };
  if(mobile)await press(await reachableButton(p,'Parking'));
  await panel.waitFor();
  assert.equal(await p.locator('#viewpoint').inputValue(),'Parking from above');
  assert.equal(await p.locator('main').getAttribute('data-floor'),'G');
  assert.equal(await p.locator('main').getAttribute('data-site'),mobile?'study':'real');
  assert.deepEqual(await cars.evaluateAll(els=>els.map(e=>e.dataset.parkedCar)),['tesla','sportage','picanto','i20']);
  assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth),'Parking panel overflows');
  const initial=await renders(p,mobile?'parking-phone':'parking-overview');
  if(mobile){
    await press(cars.last());assert.equal(await model.inputValue(),'i20');
    await choose('Remove');assert.equal(await cars.count(),3);
    await choose('Restore');await choose('One car per unit');
    assert.deepEqual(await cars.evaluateAll(els=>els.map(e=>e.dataset.bay)),['0','3']);
    await choose('Move car forward');assert.match(setting(p,'parking'),/i20\.0\.5$/);
    assert.ok(different(initial,await renders(p,'parking-phone-controls'))>10,'The parked cars did not change in Study');
    await choose('Reset parking');assert.equal(await cars.count(),4);
    await press(await reachableButton(p,'Close parking options'));
    for(const [width,height] of [[320,568],[667,375]]){
      await p.setViewportSize({width,height});
      await press(await reachableButton(p,'Parking'));await panel.waitFor();
      for(const next of ['Classic','Studio']){
        assert.ok(await p.locator('.scene').evaluate(e=>e.clientHeight>=innerHeight/5),'Parking leaves too little of the model visible');
        assert.ok(await panel.evaluate(e=>e.querySelector('.parkingLayout').getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom+1),
          `The last parking space is clipped at ${width}×${height}`);
        await press(await reachableButton(p,`Switch to ${next}`));
      }
      await press(await reachableButton(p,'Close parking options'));
    }
    return;
  }
  await choose('10 cm');await choose('Move car forward');
  assert.ok(await button(panel,'Move car forward').isDisabled());
  await choose('Move car back');await choose('1 cm');await choose('Move car left');
  assert.match(setting(p,'parking'),/^tesla\.-1\.0_/);
  await choose('Move car right');assert.equal(setting(p,'parking'),null);
  const start=await pose(p),map=panel.locator('svg.parkingMap');
  await map.press('Shift+ArrowDown');assert.match(setting(p,'parking'),/^tesla\.0\.-10_/);
  await map.press('Delete');assert.equal(await cars.count(),3);
  await choose('Restore');assert.equal(await pose(p),start);
  await model.selectOption('picanto');
  assert.match(await panel.locator('.parkingSize').innerText(),/3\.595 × 1\.595 × 1\.485 m/);
  assert.ok(different(initial,await renders(p,'parking-picanto'))>10,'Changing model did not update the 3D view');
  await choose('One car per unit');assert.equal(await cars.count(),2);
  await cars.first().dragTo(map.locator('rect[data-bay="2"]'));
  await p.waitForURL(u=>Number(u.searchParams.get('parking')?.split('_')[0].split('.')[2])<-450);
  const wire=setting(p,'parking'),position=await cars.first().getAttribute('transform');
  await renders(p,'parking-single');
  await p.reload({timeout:loadTimeout});await ready();await panel.waitFor();
  assert.equal(setting(p,'parking'),wire);assert.equal(await cars.first().getAttribute('transform'),position);
  await press(button(p,'Floor plan'));
  const drawing=p.locator('dialog [data-parked-car]');
  await drawing.first().waitFor();assert.equal(await drawing.count(),2);
  assert.equal(await drawing.first().getAttribute('transform'),position);
  await p.keyboard.press('Escape');
  const dialog=p.locator('dialog[open]');
  await press(button(p,'My plans'));await dialog.getByLabel('Plan name').fill('Parked pair');
  await press(button(dialog,'Save plan'));await dialog.locator('.planSaved').waitFor();
  await press(button(dialog,'Close dialog'));
  await choose('Reset parking');assert.equal(setting(p,'parking'),null);
  await view('Entrance','parking-entrance');await renders(p,'parking-entrance');
  await view('South door','south-porch');await renders(p,'parking-door');
  await view('Above','parking');
  await press(button(p,'Switch to Classic'));await renders(p,'parking-classic');
  await press(await reachableButton(p,'Parking'));await press(button(p,'Parking'));
  await choose('One car per unit');await choose('Close parking options');
  await p.getByLabel('Plan option').selectOption('placement');
  await p.waitForURL(u=>u.searchParams.get('plan')==='placement');await ready();
  assert.equal(setting(p,'parking'),null);
  assert.equal(await p.locator('#viewpoint option[value="South gates"]').count(),1);
  await press(button(p,'Parking'));await choose('Open Main parking');
  await p.waitForURL(u=>u.searchParams.get('plan')==='main'&&u.searchParams.get('view')==='parking');await ready();
  await panel.waitFor();assert.equal(await cars.count(),4);
  await choose('Close parking options');
  await press(button(p,'My plans'));await press(button(dialog,'Open Parked pair'));
  await p.waitForURL(u=>u.searchParams.get('parking')===wire,{timeout:loadTimeout});await ready();
  await press(button(p,'Parking'));assert.equal(await cars.count(),2);
  assert.equal(await cars.first().getAttribute('transform'),position);
}
const stylesOnly=process.argv.includes('--styles');
async function checkStyles(p){
  const panel=p.locator('#styles-options'),view=p.locator('#viewpoint'),dialog=p.getByRole('dialog');
  const click=name=>button(p,name).click(),pick=name=>button(panel,name).click();
  const field=name=>panel.getByLabel(name,{exact:true});
  const category=k=>field('Design category').selectOption(k),scope=s=>field('Apply to').selectOption(s);
  const styles=()=>setting(p,'styles'),ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const focus=()=>p.locator('[aria-controls=styles-options]:focus').waitFor();
  const pressed=async name=>assert.equal(await button(panel,name).getAttribute('aria-pressed'),'true',name);
  const cards=panel.locator('.styleGrid button'),status=panel.locator('.styleSelection [role=status]');
  await click('Styles');
  const options=await field('Design category').locator('option').evaluateAll(opts=>opts.map(o=>[o.value,Number(o.textContent.split('·').at(-1))]));
  const choices=new Set();
  for(const [key,count] of options){
    await category(key);
    await p.waitForFunction(()=>{
      const c=document.querySelector('#styles-options .styleGrid canvas');
      if(!c)return false;
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      return pixels[3]===255&&pixels.some((v,i)=>v!==pixels[i%4]);
    });
    const names=await cards.evaluateAll(items=>items.map(b=>b.getAttribute('aria-label')));
    assert.equal(new Set(names).size,count,key);
    for(const name of names)choices.add(name);
    const links=await panel.locator('.styleLinks > a').evaluateAll(a=>a.map(el=>el.href));
    assert.equal(links.length,2);
    for(const [i,href] of links.entries()){
      const u=new URL(href);assert.equal(u.hostname,'www.google.com');assert.equal(u.searchParams.get('udm'),'2');
      assert.match(u.searchParams.get('q'),i?/[א-ת]/:/[a-z]/i);
    }
    assert.ok(await panel.locator('details a[href^="https://"]').count(),key);
  }
  assert.ok(choices.size>100);
  await category('exterior');
  const search=field('Search designs');
  await search.fill('קיר ירוק');
  assert.equal(await cards.count(),1);assert.equal(await cards.first().getAttribute('aria-label'),'Planted façade · mixed foliage');
  await search.fill('עץ אלון');assert.equal(await cards.first().getAttribute('aria-label'),'Oak fins · narrow');
  await search.fill('no-such-cladding');assert.equal(await cards.count(),0);
  await pick('Clear filters');await pick('View');
  assert.equal(await view.inputValue(),'In the garden');
  const start=await pose(p),plain=await renders(p,'styles-plan');
  await pick('English red brick');assert.equal(styles(),'exterior.GFAB.london');
  const brick=await renders(p,'styles-all-brick');
  assert.ok(different(plain,brick)>40,'Cladding should change the garden elevation');
  await scope('G');await pick('Cedar rainscreen');await scope('F');await pick('White board & batten');
  const split=styles();
  assert.equal(split,'exterior.G.cedar~exterior.F.barn~exterior.AB.london');
  assert.equal(await pose(p),start);
  assert.ok(different(brick,await renders(p,'styles-two-storeys'))>30);
  await pick('Reset selected element');assert.equal(styles(),'exterior.G.cedar~exterior.AB.london');
  await pick('Undo style change');assert.equal(styles(),split);
  await scope('all');assert.equal(await status.textContent(),'Mixed finishes');
  await scope('B');await category('window');
  assert.equal(await field('Apply to').inputValue(),'all');
  assert.ok(await field('Apply to').locator('[value=B]').isDisabled());
  await scope('G');await pick('View');await pick('Slim black · uninterrupted');
  const clear=await renders(p,'styles-clear');
  await search.fill('נירית פרנקל');await pick('Black iron · medallion');
  assert.ok(different(clear,await renders(p,'styles-medallion'))>10,'The grille must appear in the window');
  assert.match(await status.locator('a').getAttribute('href'),/frenkel\.nirit\/reel\//);
  await panel.locator('details summary').click();
  const similar=await panel.getByRole('link',{name:/Find similar/}).getAttribute('href');
  assert.match(new URL(similar).searchParams.get('q'),/medallion/);
  await pick('By designer');
  const studios=panel.locator('.styleStudio');
  assert.equal(await studios.count(),9);
  const reels=await studios.evaluateAll(groups=>groups.flatMap(group=>{
    const account=group.querySelector('.styleLinks a[href*="instagram.com"]').href;
    return [...group.querySelectorAll('.styleGrid a')].map(a=>a.href.startsWith(account+'reel/')&&a.href);
  }));
  assert.ok(reels.every(Boolean));assert.equal(new Set(reels).size,await cards.count());
  await field('Filter by designer').selectOption('frenkel.nirit');
  await field('Style family').selectOption('classic');
  assert.equal(await studios.count(),1);
  await pick('Iron medallion');await pressed('Iron medallion');
  assert.equal(styles().split('~').some(t=>t.endsWith('.cedar')),false);
  await pick('Browse elements');
  assert.equal(await field('Filter by designer').inputValue(),'frenkel.nirit');
  await pressed('Black iron · medallion');
  await field('Filter by designer').selectOption('');
  await category('entry');await scope('S');await pick('View');
  const glass=await renders(p,'styles-glazed-entry');
  await pick('Sage · six lights');
  assert.ok(different(glass,await renders(p,'styles-sage-entry'))>20);
  await category('doors');await scope('F');await pick('View');
  await pick('Oak frame · satin glass');const satin=await renders(p,'styles-satin-glass');
  await search.fill('זכוכית סבתא');await pick('Graphite · reeded glass');
  assert.ok(different(satin,await renders(p,'styles-reeded-glass'))>20);
  await category('kitchen');await scope('N');await pick('View');
  const display=await renders(p,'styles-glass-uppers');
  await search.fill('נירוסטה');
  assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Satin stainless steel','Walnut & steel island']);
  await pick('Satin stainless steel');
  assert.ok(different(display,await renders(p,'styles-stainless'))>20);
  await search.fill('ראטן');await pick('Forest frames & cane');
  assert.ok(different(display,await renders(p,'styles-cane'))>20);
  await search.fill('');await scope('S');await pressed('Spruce & oak · glass uppers');
  await category('counter');await scope('S');await pick('Honed graphite');
  await category('stairs');await scope('G');await pick('Open walnut · glass');
  await pick('View');const clearRail=await renders(p,'styles-glass-rail');
  await pick('Open oak · timber slats');assert.ok(different(clearRail,await renders(p,'styles-oak-slats'))>10);
  await category('seating');await scope('G');await pick('View');
  const bench=await renders(p,'styles-bench');
  await pick('Low modular · oyster bouclé');
  assert.ok(different(bench,await renders(p,'styles-modular'))>15);
  const custom=styles();
  assert.match(custom,/kitchen\.N\.reed~kitchen\.S\.display/);
  assert.match(custom,/counter\.N\.arabescato~counter\.S\.grey/);
  assert.match(custom,/stairs\.G\.fins/);
  await p.keyboard.press('Escape');await focus();
  await click('Switch to Classic');await click('Styles');
  await pick('Reset all styles');assert.equal(styles(),null);
  await pick('Undo style change');assert.equal(styles(),custom);
  await pick('Exterior');await renders(p,'styles-exterior');
  await pick('Close styles');await focus();await click('Switch to Studio');
  await click('My plans');await dialog.getByLabel('Plan name').fill('Two palettes');
  await button(dialog,'Save plan').click();await dialog.locator('.planSaved').waitFor();
  const [download]=await Promise.all([p.waitForEvent('download'),button(dialog,'Export JSON').click()]);
  const json=await readFile(await download.path());
  await button(dialog,'Close dialog').click();
  await p.reload({timeout:loadTimeout});await ready();assert.equal(styles(),custom);
  await p.getByLabel('Plan option').selectOption('placement');
  await p.waitForURL(u=>u.searchParams.get('plan')==='placement',{timeout:loadTimeout});await ready();
  await click('My plans');await button(dialog,'Open Two palettes').click();
  await p.waitForURL(u=>u.searchParams.get('plan')==='main',{timeout:loadTimeout});await ready();
  assert.equal(styles(),custom);
  await view.selectOption('Upper staircase');await click('Plan editor');
  await p.locator('[data-cad="stair|s:FA:4770:11940"]').click();
  const width=p.getByLabel('Flight width (cm)');
  await width.fill('80');await width.press('Enter');await click('Back to 3D');
  assert.equal(JSON.parse(setting(p,'model')).stairs['s:FA:4770:11940'].width,.80);
  assert.equal(styles(),custom);await renders(p,'styles-rebuilt');
  await click('Stairs');await stairOption(p,'White').click();assert.equal(styles(),custom);
  await stairOption(p,'Iron').click();assert.doesNotMatch(styles(),/stairs\./);assert.equal(setting(p,'stairs'),'steel');
  await stairOption(p,'Close stair options').click();
  await view.selectOption('Garden kitchen');await click('Kitchen');await kitchen(p,'Veined marble').click();
  assert.doesNotMatch(styles(),/counter\./);assert.match(styles(),/kitchen\.N\.reed/);
  await kitchen(p,'Close kitchen options').click();
  await click('Entry');const entry=p.locator('#entry-options');
  await button(entry,'Front door').click();await button(entry,'Modern').click();
  assert.equal(setting(p,'doorColor'),'walnut');assert.doesNotMatch(styles(),/entry\.[NSB]*N/);
  assert.match(styles(),/entry\.S\.sage/);
  assert.equal(await p.locator('.scene').evaluate(c=>c.getContext('webgl2').isContextLost()),false);
  return {json,custom};
}
async function checkStylesTouch(p,{json,custom}){
  const panel=p.locator('#styles-options'),toggle=panel.locator('.styleFilterToggle');
  const tap=name=>button(p,name).tap(),pick=name=>button(panel,name).tap();
  await tap('Styles');await panel.getByLabel('Design category').selectOption('window');
  assert.ok(await panel.getByLabel('Apply to').locator('[value=A]').isDisabled());
  await panel.getByLabel('Design category').selectOption('seating');await pick('Walnut frame · bench seat');
  await pick('Close styles');await tap('Finishes');await tap('Upholstered');
  assert.equal(setting(p,'styles'),null);
  await p.keyboard.press('Escape');await tap('My plans');
  await p.getByLabel('Plan file').setInputFiles({name:'palettes.json',mimeType:'application/json',buffer:json});
  await p.waitForURL(u=>u.searchParams.get('plan')==='main',{timeout:loadTimeout});
  await p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  assert.equal(setting(p,'styles'),custom);
  for(const [width,height] of [[390,790],[568,320]]){
    await p.setViewportSize({width,height});await (await reachableButton(p,'Styles')).tap();
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await toggle.tap();await panel.getByLabel('Search designs').fill('scallop');
    await toggle.tap();assert.equal(await panel.locator('.styleGrid button').count(),1);
    await panel.getByLabel('Apply to').selectOption('G');await pick('Pearl scalloped siding');
    assert.match(setting(p,'styles'),/exterior\.G\.scallops/);
    await pick('View');await renders(p,`styles-touch-${width}`);
    await (await reachableButton(p,'Close styles')).tap();
    await p.locator('[aria-controls=styles-options]:focus').waitFor();
    if(width===390)await tap('Switch to Classic');
  }
}
const mainOnly=process.argv.includes('--main');
async function checkMain(p){
  const plan=p.getByLabel('Plan option'),view=p.locator('#viewpoint'),dialog=p.getByRole('dialog');
  const click=name=>button(p,name).click(),choose=name=>stairOption(p,name).click();
  const ready=()=>p.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  assert.equal(setting(p,'plan'),null);
  assert.equal(await plan.inputValue(),'main');
  assert.equal(await plan.locator('option').first().getAttribute('value'),'main');
  await renders(p,'main-default');
  await click('Switch to Classic');assert.equal(await plan.inputValue(),'main');
  await click('Stairs');await p.getByRole('group',{name:'Garden stairs'}).waitFor();
  await click('Switch to Studio');
  await click('Kitchen');
  for(const label of ['10 cm','30 cm'])assert.equal(await kitchen(p,label).count(),0);
  assert.match(await p.locator('.facadeChoice').innerText(),/2\.05 m TV wall/);
  await kitchen(p,'Close kitchen options').click();
  await view.selectOption('Front living');await click('Stairs');
  assert.equal(await view.inputValue(),'South staircase');
  const homes={
    South:['South basement stair','South staircase','South upper staircase','South stair arrival'],
    Garden:['Garden basement stair','Oak staircase','Upper staircase','Garden stair arrival'],
  };
  for(const [home,stops] of Object.entries(homes)){
    const row=p.getByRole('group',{name:`${home} stairs`});
    for(const [j,tag] of ['B1','G','01','02'].entries()){
      await button(row,tag).click();
      assert.equal(await view.inputValue(),stops[j]);
      assert.equal(await p.locator('main').getAttribute('data-floor'),'BGFA'[j]);
      await renders(p,`main-${home}-${tag}`);
    }
  }
  await view.selectOption('Stair profile');
  const start=await pose(p),oak=await renders(p,'main-oak');
  await choose('Steel & oak');
  assert.ok(different(oak,await renders(p,'main-steel'))>20);
  for(const [label,value] of [['Vertical bars','bars'],['Iron','iron'],['Oak slats','slats'],['Glass','glass'],['Mesh',null]]){
    await choose(label);assert.equal(setting(p,'railing'),value);
    assert.equal(await stairOption(p,label).getAttribute('aria-pressed'),'true');
    assert.equal(await pose(p),start);
  }
  await choose('Original');assert.equal(setting(p,'stairs'),null);assert.equal(await pose(p),start);
  await choose('Bridge');assert.equal(await view.inputValue(),'Bedroom bridge');
  await renders(p,'main-bridge');await choose('Office');await choose('Close stair options');
  for(const name of ['Tiled roof','Roof lounge']){
    await view.selectOption(name);await renders(p,`main-${name.replace(' ','-')}`);
  }

  await click('Floor plan');
  const svg=dialog.locator('.planDrawing');
  for(const [id,floor,up,down,solid,guards] of [
    ['B','Basement','B-G',null,[10,10],0],['G','Ground floor','G-F','G-B',[6,6],3],
    ['F','First floor','F-A','F-G',[8,7],4],['A','Attic',null,'A-F',[],2],
  ]){
    await button(dialog,floor).click();
    const ascents=svg.locator('[data-stair-up]'),descents=svg.locator('[data-stair-down]');
    assert.deepEqual(await ascents.evaluateAll(gs=>gs.map(g=>g.dataset.stairUp)),up?[up,up]:[]);
    assert.deepEqual(await ascents.evaluateAll(gs=>gs.map(g=>g.querySelectorAll('rect.tread').length)),solid);
    assert.deepEqual(await descents.evaluateAll(gs=>gs.map(g=>g.dataset.stairDown)),down?[down,down]:[]);
    assert.equal(await svg.locator('[data-landing-guard]').count(),guards);
    const rails=svg.locator('[data-open-stair]');
    assert.equal(await rails.count(),2);
    assert.ok(await rails.evaluateAll((gs,ascending)=>gs.every(g=>{
      const lines=[...g.querySelectorAll('polyline')];
      const solid=lines.find(l=>getComputedStyle(l).strokeDasharray==='none');
      const dashed=lines.find(l=>getComputedStyle(l).strokeDasharray!=='none');
      return solid&&(ascending?dashed&&dashed.getTotalLength()>solid.getTotalLength():!dashed);
    }),!!up),`Only the overhead portions of the ${floor} railings should be dashed`);
    assert.equal(await svg.locator('[data-window-tread], [data-stair-up] polygon, [data-stair-down] polygon').count(),0);
    for(const descent of await descents.all()){
      assert.equal(await descent.locator('.descentLabel').textContent(),'DN');
      assert.ok(await descent.evaluate(g=>{
        const clip=g.querySelector('clipPath'),steps=g.querySelector('g[clip-path]');
        const box=r=>['x','y','width','height'].map(k=>r.getAttribute(k)).join(',');
        const holes=[...g.querySelectorAll('.treadDown')].map(box);
        return steps?.querySelector('rect.tread')&&steps.getAttribute('clip-path')===`url(#${clip.id})`&&
          holes.length&&holes.join(';')===[...clip.children].map(box).join(';');
      }),`The descending treads on ${floor} must be clipped to the floor openings`);
    }
    if(id==='G'){
      const table=svg.locator('[data-south-dining="entry"] .dining');
      assert.equal(await table.locator(':scope > g').count(),6);
      assert.equal(await table.locator(':scope > rect').getAttribute('width'),'1.8');
      for(const label of ['West window','By island'])assert.equal(await button(dialog,label).count(),0);
    }
    if(output)await svg.screenshot({path:join(output,`main-plan-${id}.png`)});
    await button(dialog,'Original PDF').click();
    const ref=await readFile(new URL(`../src/assets/plan-6-${id}.webp`,import.meta.url));
    assert.ok(await dialog.locator('.sheetImage').evaluate(async (img,original)=>{
      await img.decode();return img.naturalWidth>0&&img.src.endsWith(original);
    },ref.toString('base64')),`Wrong Main drawing for ${floor}`);
    await button(dialog,'Interactive model').click();
  }
  await button(dialog,'Close dialog').click();
  await click('Stairs');await choose('Steel & oak');await choose('Glass');await choose('Close stair options');
  await click('My plans');await dialog.getByLabel('Plan name').fill('Main stairs');
  await button(dialog,'Save plan').click();await dialog.locator('.planSaved').waitFor();
  await button(dialog,'Close dialog').click();await plan.selectOption('placement');
  await p.waitForURL(u=>u.searchParams.get('plan')==='placement',{timeout:loadTimeout});await ready();
  await click('Stairs');await stairOption(p,'Landing').waitFor();await choose('Close stair options');
  await click('My plans');await button(dialog,'Open Main stairs').click();
  await p.waitForURL(u=>u.searchParams.get('plan')==='main',{timeout:loadTimeout});await ready();
  assert.equal(setting(p,'stairs'),'steel');assert.equal(setting(p,'railing'),'glass');

  await view.selectOption('Upper staircase');await click('Plan editor');
  const cad=p.locator('svg.cadPlan'),width=p.getByLabel('Flight width (cm)');
  await cad.locator('[data-cad="stair|s:FA:4770:11940"]').click();
  assert.equal(await width.inputValue(),'90');
  await width.fill('70');await width.press('Enter');
  await p.locator('.cadAnchor select').selectOption('start');
  const first=cad.locator('[data-stair-up="F-A"] rect.tread').first();
  assert.equal(Math.round(100*Number(await first.getAttribute('width'))),70);
  assert.equal(Math.round(100*Number(await first.getAttribute('x'))),452);
  await p.getByRole('button',{name:'Back to 3D'}).click();
  assert.deepEqual(JSON.parse(setting(p,'model')).stairs['s:FA:4770:11940'],{width:.7,anchor:'start'});
  await renders(p,'main-resized');
}
const entryOnly=process.argv.includes('--entry');
const sketchOnly=process.argv.includes('--sketch');
const furnitureOnly=process.argv.includes('--furniture');
const editorOnly=process.argv.includes('--editor');
const realityOnly=process.argv.includes('--reality');
const studioOnly=process.argv.includes('--studio');
async function run(){
  if(stylesOnly){
    const desktop=await open({},false,'?plan=main&ceiling=ground&stools=20,15,30,10,25,5');
    const saved=await checkStyles(desktop.page);await desktop.ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true});
    await checkStylesTouch(phone.page,saved);await phone.ctx.close();return;
  }
  if(heightsOnly){
    const desktop=await open({},false,'?plan=main');
    await checkHeights(desktop.page);await desktop.ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true});
    await checkHeightsTouch(phone.page);await phone.ctx.close();return;
  }
  if(mainOnly){
    const desktop=await open({},false,'');
    await checkMain(desktop.page);await desktop.ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true},false,'?plan=main');
    const p=phone.page;
    await button(p,'Stairs').tap();
    for(const home of ['Garden','South']){
      const row=p.getByRole('group',{name:`${home} stairs`});
      assert.ok(await row.evaluate(el=>el.scrollWidth<=el.clientWidth));
      await button(row,'02').tap();assert.equal(await p.locator('#viewpoint').inputValue(),`${home} stair arrival`);
    }
    await renders(p,'main-phone');
    await p.setViewportSize({width:568,height:320});
    const rail=p.getByRole('group',{name:'Railing',exact:true});
    assert.ok(await p.locator('#stair-options').evaluate(el=>el.scrollWidth<=el.clientWidth));
    assert.ok(await rail.evaluate(el=>el.scrollWidth<=el.clientWidth&&
      new Set([...el.querySelectorAll('button')].map(b=>b.offsetTop)).size===1));
    await stairOption(p,'Oak slats').tap();assert.equal(setting(p,'railing'),'slats');
    await phone.ctx.close();return;
  }
  if(parkingOnly){
    const desktop=await open({},false,'?plan=main&view=parking');
    await checkParking(desktop.page);await desktop.ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true},false,'?site=study');
    await checkParking(phone.page,true);await phone.ctx.close();return;
  }
  if(solarOnly){
    const desktop=await open({timezoneId:'America/Chicago'},false,'?plan=central&railing=glass&mesh=white&tvWall=concrete&centralTv=on');
    await checkSolar(desktop.page);await desktop.ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true});
    await checkSolarTouch(phone.page);await phone.ctx.close();return;
  }
  const {page,ctx}=await open();
  if(studioOnly){
    await page.setViewportSize({width:904,height:696});await checkStudio(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true});
    await checkStudioTouch(phone.page);await phone.ctx.close();return;
  }
  if(realityOnly){
    await checkReality(page);await ctx.close();
    const {page:phone,ctx:mobile}=await open({viewport:{width:667,height:375},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    for(const name of ['Dimensions','Measure'])await button(phone,name).tap();
    await (await reachableButton(phone,'Insane Reality')).tap();
    await qualityReady(phone,'insane');
    if(await phone.locator('main').getAttribute('data-appearance')==='studio')await button(phone,'Site').tap();
    await button(phone,'Study').tap();await button(phone,'Real site').tap();
    await renders(phone,'reality-touch');await mobile.close();return;
  }
  if(sketchOnly){
    const helpers={url,loadTimeout,renders,different};
    await checkSketch(page,helpers);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkSketch(phone.page,{...helpers,mobile:true});await phone.ctx.close();return;
  }
  if(editorOnly){
    await checkEditing(page,{url,loadTimeout,renders,different,open});
    await ctx.close();return;
  }
  if(furnitureOnly){
    await checkFurniture(page,{output,loadTimeout});await ctx.close();
    for(const fallback of [false,true]){
      const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1},fallback);
      await checkFurniture(phone.page,{output,loadTimeout,touch:true,fallback});await phone.ctx.close();
    }
    return;
  }
  if(diningOnly){
    await checkDining(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkDining(phone.page,true);await phone.ctx.close();return;
  }
  if(livingOnly){
    await checkLiving(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkLiving(phone.page,true);await phone.ctx.close();return;
  }
  if(eastOnly){
    await checkEast(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkEast(phone.page,true);await phone.ctx.close();return;
  }
  if(centralOnly){
    await checkCentral(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkCentral(phone.page,true);await phone.ctx.close();return;
  }
  if(cinemaOnly){
    await checkCinema(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkCinema(phone.page,true);await phone.ctx.close();return;
  }
  if(pergolaOnly){
    await checkPergola(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkPergola(phone.page,true);await phone.ctx.close();return;
  }
  if(doorOnly){
    await checkFrontDoor(page);await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkFrontDoor(phone.page,true);await phone.ctx.close();return;
  }
  if(roofOnly){
    await button(page,'Go to Attic').click();await checkRoofFloor(page);
    await button(page,'Night').click();await button(page,'Zoom out').click();
    await button(page,'Travertine').click();await zoomAt(page,90);
    const night=await renders(page,'roof-floor-night');
    await button(page,'Basalt').click();await zoomAt(page,90);
    assert.ok(different(night,await renders(page,'roof-floor-night-basalt'))>25);
    await page.getByLabel('Plan option').selectOption('living');
    await page.waitForURL(u=>u.searchParams.get('plan')==='living',{timeout:loadTimeout});
    await page.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
    assert.equal(await page.locator('#viewpoint').inputValue(),'Roof flooring');
    await button(page,'Finishes').click();
    assert.equal(await button(page,'Basalt').getAttribute('aria-pressed'),'true');
    assert.equal(setting(page,'light'),'night');
    await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkRoofTouch(phone.page);await phone.ctx.close();return;
  }
  await checkEntry(page);
  if(entryOnly){
    await ctx.close();
    const phone=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await checkEntry(phone.page,true);await phone.ctx.close();return;
  }
  await checkFrontDoor(page);
  await checkSouth(page);
  await checkViewControls(page,await renders(page,'ground-day'));
  await button(page,'Finishes').click();
  const finish=(p,name)=>p.getByRole('group',{name:'Stair mesh'}).getByRole('button',{name,exact:true});
  const chair=(p,name)=>p.getByRole('group',{name:'Armchairs'}).getByRole('button',{name,exact:true});
  const wall=(p,label,name)=>p.getByRole('group',{name:label,exact:true}).getByRole('button',{name,exact:true});
  const tv=name=>wall(page,'TV wall',name),stair=name=>wall(page,'Stair wall',name);
  assert.equal(await tv('Original').getAttribute('aria-pressed'),'true');
  assert.equal(await stair('Plaster').getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'View TV wall'}).click();
  assert.equal(await page.locator('#viewpoint').inputValue(),'TV & fireplace');
  const tvPose=await pose(page),original=await renders(page,'wall-original');
  await tv('Natural stone').press('Enter');
  const stone=await renders(page,'wall-stone');
  assert.equal(new URL(page.url()).searchParams.get('tvWall'),'stone');
  assert.equal(await pose(page),tvPose);
  await tv('Exposed concrete').click();
  const concrete=await renders(page,'wall-concrete');
  assert.equal(await pose(page),tvPose);
  assert.ok(Math.min(original.flame,stone.flame,concrete.flame)>50,'The recessed fire must remain visible');
  assert.ok(Math.min(different(original,stone),different(original,concrete),different(stone,concrete))>35,'TV surrounds must look different');
  await page.getByRole('button',{name:'View Stair wall'}).click();
  assert.equal(await page.locator('#viewpoint').inputValue(),'Oak staircase');
  const wallPose=await pose(page),plaster=await renders(page,'wall-plaster');
  await stair('Exposed concrete').click();
  assert.equal(await pose(page),wallPose);
  assert.ok(different(plaster,await renders(page,'wall-stair-concrete'))>50,'Stair wall did not change');
  assert.equal(await tv('Exposed concrete').getAttribute('aria-pressed'),'true');
  await tv('Original').click();assert.equal(await stair('Exposed concrete').getAttribute('aria-pressed'),'true');
  await stair('Plaster').click();
  for(const key of ['tvWall','stairWall'])assert.ok(!new URL(page.url()).searchParams.has(key));
  const checkPair=async(p,label)=>{
    await p.locator('#viewpoint').selectOption('Living armchairs');
    const current=await pose(p),first=await renders(p,`${label}-first`);
    const button=chair(p,'Oak sling');
    if(label==='mobile')await button.tap();
    else if(label==='chairs')await button.press('Enter');
    else await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await chair(p,'Upholstered').getAttribute('aria-pressed'),'false');
    assert.equal(new URL(p.url()).searchParams.get('chairs'),'sling');
    assert.equal(await pose(p),current);assert.equal(await p.locator('#viewpoint').inputValue(),'Living armchairs');
    const second=await renders(p,`${label}-sling`);
    const changed=first.sample.filter((v,i)=>Math.abs(v-second.sample[i])>12).length;
    assert.ok(changed>50,`${label}: only ${changed} scene samples changed between the chair designs`);
  };
  assert.equal(await chair(page,'Upholstered').getAttribute('aria-pressed'),'true');
  await checkPair(page,'chairs');
  await page.locator('#viewpoint').selectOption('Oak bar stools');await renders(page,'oak-stools');
  await checkKitchen(page);
  await checkDining(page);
  await checkStairOptions(page);
  await button(page,'Finishes').click();
  assert.equal(await finish(page,'Black').getAttribute('aria-pressed'),'true');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Oak staircase');
  const stairsPose=await pose(page),black=await renders(page,'stairs-black');
  await finish(page,'White').click();
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  assert.equal(new URL(page.url()).searchParams.get('mesh'),'white');
  assert.equal(new URL(page.url()).searchParams.get('chairs'),'sling');
  const white=await renders(page,'stairs-white');
  assert.equal(await pose(page),stairsPose);
  assert.ok(black.ink>white.ink+80,`The rendered stair rails did not lighten: ${black.ink} vs ${white.ink} dark pixels`);
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Upper staircase');
  const landingPose=await pose(page),upperWhite=await renders(page,'landing-white');
  await finish(page,'Black').click();
  assert.equal(await pose(page),landingPose);
  assert.equal(new URL(page.url()).searchParams.has('mesh'),false);
  assert.ok((await renders(page,'landing-black')).ink>upperWhite.ink+80,'Landing guards did not change back to black');
  await button(page,'Close finishes').click();
  await page.locator('#viewpoint').selectOption('Primary suite doors');await renders(page,'suite-doors');
  await page.locator('.scene').focus();await page.keyboard.down('w');
  try{
    // The first continuous movement can trigger a cold WebGL preview pass.
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[0])<3.85,null,{timeout:loadTimeout});
  }finally{await page.keyboard.up('w');}
  assert.equal(await page.locator('main').getAttribute('data-floor'),'F');
  for(const [view,file] of [['Family corner','family-corner'],['Family armchairs','family-armchairs'],['Garden suite','primary-bed'],['Pink armchair','pink-armchair'],['Ensuite wardrobe','ensuite-wardrobe']]){
    await page.locator('#viewpoint').selectOption(view);
    assert.equal(await page.locator('main').getAttribute('data-floor'),'F');
    await renders(page,file);
  }
  await page.locator('#viewpoint').selectOption('Garden suite');
  await page.getByRole('button',{name:'Dimensions',exact:true}).click();
  await page.getByTestId('room-size').filter({hasText:'Room 3.95 × 4.81 m'}).waitFor();
  assert.ok(await page.locator('.markTag:visible',{hasText:'Bed · 186 × 220 cm'}).count(),'Bed size label missing');
  await page.getByRole('button',{name:'Measure',exact:true}).click();
  const scene=await page.locator('.scene').boundingBox(),spot=(x,y)=>[scene.x+scene.width*x,scene.y+scene.height*y];
  await page.mouse.move(...spot(.18,.55));await page.mouse.down();await page.mouse.up();
  await page.locator('.tapeParts',{hasText:'end point'}).waitFor();
  await page.mouse.move(...spot(.62,.6),{steps:5});
  await page.waitForFunction(()=>/[1-9]\.\d\d m/.test(document.querySelector('[data-testid="tape-total"]').textContent));
  const liveTape=await page.getByTestId('tape-total').textContent();
  await page.mouse.move(...spot(.75,.62),{steps:4});
  await page.waitForFunction(t=>document.querySelector('[data-testid="tape-total"]').textContent!==t,liveTape);
  await page.mouse.down();await page.mouse.up();
  await page.locator('.markTag.tape:visible').first().waitFor();
  const cleared=sel=>page.waitForFunction(s=>![...document.querySelectorAll(s)].some(e=>e.style.display!=='none'),sel);
  await page.keyboard.press('Escape');await cleared('.markTag.tape');
  await page.keyboard.press('m');assert.equal(await page.locator('main').getAttribute('data-measure'),'off');
  await page.getByRole('button',{name:'Dimensions',exact:true}).click();
  await cleared('.markTag');
  await page.locator('#viewpoint').selectOption('Ensuite entrance');await renders(page,'ensuite-entrance');
  await page.locator('.scene').focus();await page.keyboard.down('w');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[1])<10.90);
  }finally{await page.keyboard.up('w');}
  await page.locator('#viewpoint').selectOption('Office glazing');
  const officeClosed=await renders(page,'office-closed');
  await page.getByRole('button',{name:'Open office door',exact:true}).click();
  const officeOpen=await renders(page,'office-open');
  assert.ok(officeOpen.sample.some((v,i)=>Math.abs(v-officeClosed.sample[i])>20),'Office leaf did not move');
  await page.keyboard.down('w');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[1])>14.6);
  }finally{await page.keyboard.up('w');}
  await page.keyboard.press('e');
  await page.getByRole('button',{name:'Open office door',exact:true}).waitFor();
  await page.keyboard.down('s');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[1])<14.4);
  }finally{await page.keyboard.up('s');}
  assert.ok(Number((await pose(page)).split(' · ')[2].split(',')[1])>=14.29,'Walked through a closed office door');
  await page.keyboard.press('e');
  await page.getByRole('button',{name:'Close office door',exact:true}).waitFor();
  await page.locator('#viewpoint').selectOption('Inside office');
  await page.getByRole('button',{name:'Open office door',exact:true}).waitFor();
  await renders(page,'inside-office');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Stair profile');await renders(page,'stair-profile');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Garden living');
  await page.locator('.scene').focus();let before=await pose(page);
  await page.keyboard.down('w');await changed(page,before);await page.keyboard.up('w');
  before=await pose(page);await page.mouse.move(432,344);await page.mouse.down();await page.mouse.move(525,321,{steps:4});await page.mouse.up();await changed(page,before);
  await button(page,'Golden hour').click();await renders(page,'ground-late');
  for(const [name,id] of [['Basement','B'],['First floor','F'],['Attic','A']]){
    await page.getByRole('button',{name:`Go to ${name}`}).click();
    assert.equal(await page.locator('main').getAttribute('data-floor'),id);await renders(page,id+'-interior');
  }
  await checkRoofFloor(page);
  await button(page,'Close finishes').click();
  await page.locator('#viewpoint').selectOption('Tiled roof');
  assert.equal(await page.locator('main').getAttribute('data-mode'),'house');
  const roof=await renders(page,'terracotta-roof');
  await page.locator('#viewpoint').selectOption('White rafters');
  assert.equal(await page.locator('main').getAttribute('data-mode'),'walk');
  assert.ok(different(roof,await renders(page,'white-rafters'))>10);
  await button(page,'Dimensions').click();
  await page.getByTestId('room-size').filter({hasText:'ceiling 3.49 m'}).waitFor();
  await button(page,'Dimensions').click();
  await page.getByRole('button',{name:'Cutaway',exact:true}).click();
  await renders(page,'attic-cutaway');
  await page.getByRole('button',{name:'Go to First floor'}).click();await renders(page,'first-cutaway');
  await page.getByRole('button',{name:'Exterior',exact:true}).click();await renders(page,'site');
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  const dlg=page.getByRole('dialog');
  assert.equal(await dlg.locator('[data-door="country"] .treadOver').count(),2);
  assert.equal(await dlg.locator('[data-door="concealed"] .treadOver').count(),1);
  assert.equal(await dlg.locator('.planDrawing title').filter({hasText:'Family armchair'}).count(),2);
  assert.equal(await dlg.locator('.planDrawing title').filter({hasText:'Pink armchair'}).count(),1);
  assert.equal(await dlg.locator('[data-wardrobe-swing]').count(),6);
  assert.equal(await dlg.locator('[data-door="belgian"] .window').count(),2);
  await dlg.getByRole('button',{name:'Ground floor',exact:true}).click();
  await dlg.getByRole('button',{name:'Plan evidence'}).click();await dlg.getByText('Facade opening register').click();
  assert.equal(await dlg.locator('tbody tr').count(),13);
  await dlg.getByRole('button',{name:'11.97 m garden facade'}).click();assert.equal(await dlg.locator('.measureLine').count(),1);
  await dlg.getByRole('button',{name:'Explore',exact:true}).click();await dlg.getByRole('button',{name:'Measure',exact:true}).click();
  await mapClick(page,5,10);await mapClick(page,8,14);
  const result=await dlg.getByRole('status').textContent();assert.ok(Math.abs(Number(result.match(/distance: ([\d.]+)/)?.[1])-5)<.065,result);
  await dlg.getByRole('button',{name:'Place me'}).click();await mapClick(page,2.53,13.26);
  await dlg.getByText(/not open floor/).waitFor();
  await mapClick(page,6.38,18.46);await dlg.waitFor({state:'hidden'});assert.equal(await page.locator('main').getAttribute('data-floor'),'G');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Front suite');assert.equal(await page.locator('main').getAttribute('data-floor'),'F');
  for(const [name,file] of [['Garden kitchen','garden-kitchen'],['Front kitchen','front-kitchen'],['Welcome bench','welcome-bench']]){
    await page.getByLabel('VIEWPOINT',{exact:true}).selectOption(name);await renders(page,file);
  }
  await page.getByRole('button',{name:'Sit on bench',exact:true}).click();
  assert.equal(await page.locator('main').getAttribute('data-seated'),'yes');await renders(page,'seated-at-entry');
  const seated=await pose(page);await button(page,'Finishes').click();await chair(page,'Upholstered').click();
  assert.equal(await pose(page),seated);assert.equal(await page.locator('main').getAttribute('data-seated'),'yes');
  assert.ok(!new URL(page.url()).searchParams.has('chairs'));
  assert.equal(await button(page,'Golden hour').getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Stand up',exact:true}).click();assert.equal(await page.locator('main').getAttribute('data-seated'),'no');
  await button(page,'Close finishes').click();
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Welcome bench');await page.locator('.scene').focus();
  await page.keyboard.press('e');assert.equal(await page.locator('main').getAttribute('data-seated'),'yes');
  await page.keyboard.press('e');assert.equal(await page.locator('main').getAttribute('data-seated'),'no');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Front door view');await renders(page,'front-door-sightline');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Basement stair landing');await renders(page,'basement-landing');
  assert.equal(await page.getByRole('button',{name:/stair panel/i}).count(),0);
  await page.locator('.scene').focus();await page.keyboard.down('w');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[1])<10.65);
  }finally{await page.keyboard.up('w');}
  // Straight ahead is now the bare wall. Turn right with the winders to see the lower run.
  await page.mouse.move(350,360);await page.mouse.down();await page.mouse.move(775,388);await page.mouse.up();
  await renders(page,'open-descent');
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  assert.equal(await dlg.locator('[data-stair-down="G-B"]').count(),3);assert.equal(await dlg.locator('[data-window-tread]').count(),5);
  assert.equal(await dlg.locator('[data-welcome-seat]').count(),2);
  assert.equal(await dlg.locator('[data-island] [data-stool]').count(),12);
  assert.equal(await dlg.locator('[data-door="concealed"]').count(),1);
  await dlg.getByRole('button',{name:'Plan evidence'}).click();await dlg.getByRole('button',{name:'0.60 m stair projection'}).click();
  const projection=await dlg.locator('.measureLine line').evaluate(el=>Math.hypot(el.x2.baseVal.value-el.x1.baseVal.value,el.y2.baseVal.value-el.y1.baseVal.value));
  assert.ok(Math.abs(projection-.6)<.00001);await page.keyboard.press('Escape');
  for(const [name,file] of [['TV & fireplace','hearth'],['Stairwell to roof','stairwell'],['Entrance door','entrance'],['Concealed room door','hidden-room']]){
    await page.getByLabel('VIEWPOINT',{exact:true}).selectOption(name);await renders(page,file);
  }
  await page.locator('.scene').focus();await page.keyboard.down('w');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[1])<10.27,null,{timeout:180000});
  }finally{await page.keyboard.up('w');}
  // The vestibule now faces a closed white door at arm's length. Check fast
  // rendering against both the painted panels and the transparent office front.
  await page.locator('#viewpoint').selectOption('Study landing');
  const beforeFast=await pose(page);
  await page.getByRole('button',{name:'Walkthrough help'}).click();await dlg.getByRole('checkbox',{name:'Fast rendering'}).check();
  await qualityReady(page,'fast');await page.keyboard.press('Escape');
  assert.equal(await pose(page),beforeFast);
  await renders(page,'fast-rendering');
  await button(page,'Finishes').click();
  await finish(page,'White').click();
  await chair(page,'Oak sling').click();
  await tv('Natural stone').click();await stair('Exposed concrete').click();
  await button(page,'Stairs').click();
  for(const name of ['Steel & oak','Glass','Close stair options'])await stairOption(page,name).click();
  assert.equal(await pose(page),beforeFast,'Changing the stair design should not move the upstairs camera');
  await button(page,'Kitchen').click();
  for(const name of ['Veined marble','Fluted oak','Glass display','Panorama','Stool 1','Pull out','Close kitchen options'])await kitchen(page,name).click();
  assert.equal(await pose(page),beforeFast,'Changing kitchen settings should not move the upstairs camera');
  await page.getByLabel('Plan option').selectOption('living');
  await page.waitForURL(u=>u.searchParams.get('plan')==='living'&&u.searchParams.get('mesh')==='white'&&u.searchParams.get('chairs')==='sling',{timeout:100000});
  await page.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  assert.equal(setting(page,'stairs'),'steel');assert.equal(setting(page,'railing'),'glass');
  await button(page,'Stairs').click();
  for(const name of ['Steel & oak','Glass','White'])assert.equal(await stairOption(page,name).getAttribute('aria-pressed'),'true');
  for(const name of ['Original','Mesh','Close stair options'])await stairOption(page,name).click();
  await button(page,'Finishes').click();
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  assert.equal(await chair(page,'Oak sling').getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByLabel('Plan option').inputValue(),'living');
  assert.equal(await tv('Natural stone').getAttribute('aria-pressed'),'true');
  assert.equal(await stair('Exposed concrete').getAttribute('aria-pressed'),'true');
  await button(page,'Kitchen').click();
  for(const name of ['Veined marble','Fluted oak','Glass display','Panorama'])assert.equal(await kitchen(page,name).getAttribute('aria-pressed'),'true');
  await kitchen(page,'Stool 1').click();assert.equal(await page.locator('#stool-pull').inputValue(),'34');
  await kitchen(page,'Close kitchen options').click();
  await button(page,'Finishes').click();
  await chair(page,'Upholstered').click();await checkPair(page,'living');
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  await ctx.close();

  const {page:phone,ctx:mobile}=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await checkEntry(phone,true);
  assert.equal(await phone.locator('html').getAttribute('data-theme'),'dark');
  assert.ok(await phone.locator('.joystick').isVisible());assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const cdp=await mobile.newCDPSession(phone),pad=await phone.locator('.joystick').boundingBox();
  const fingers=(a,b)=>[{x:a,y:380,id:3},{x:b,y:380,id:4}];
  const initialPose=await pose(phone);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(95,295)});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(135,255)});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await zoomAt(phone,60);assert.equal(await pose(phone),initialPose);
  await button(phone,'Night').tap();await renders(phone,'mobile-night');
  assert.equal(await button(phone,'Night').getAttribute('aria-pressed'),'true');
  const [nightImage]=await Promise.all([phone.waitForEvent('download'),button(phone,'Save image').tap()]);
  assert.match(nightImage.suggestedFilename(),/-night\.png$/);
  assert.equal(await nightImage.failure(),null);
  assert.equal(await pose(phone),initialPose);await zoomAt(phone,60);
  await button(phone,'Daylight').tap();await button(phone,'Reset zoom').tap();await zoomAt(phone,100);
  const thumb={x:pad.x+pad.width*.5,y:pad.y+pad.height*.23,id:1};before=await pose(phone);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb]});
  try{
    await changed(phone,before);
    const priorYaw=(await pose(phone)).split(' · ').at(-1);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb,{x:165,y:295,id:2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[thumb,{x:215,y:275,id:2}]});
    // Hold through the rendered turn. An instant fling can suppress the next tap in Chromium.
    await phone.waitForFunction(a=>document.querySelector('[data-testid="pose"]').textContent.split(' · ').at(-1)!==a,priorYaw);
    await renders(phone,'mobile');
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  await phone.getByLabel('VIEWPOINT',{exact:true}).selectOption('Basement stair landing');
  const mobilePose=await pose(phone);
  await button(phone,'Finishes').tap();
  await finish(phone,'White').tap();
  assert.equal(await finish(phone,'White').getAttribute('aria-pressed'),'true');
  assert.equal(await pose(phone),mobilePose);
  assert.equal(new URL(phone.url()).searchParams.get('clawpilotTheme'),'dark');
  await renders(phone,'mobile-stairs');await checkPair(phone,'mobile');
  await phone.getByRole('button',{name:'View TV wall'}).tap();
  const fromPhone=await pose(phone);
  await wall(phone,'TV wall','Natural stone').tap();
  await wall(phone,'Stair wall','Exposed concrete').tap();
  assert.equal(await pose(phone),fromPhone);
  assert.equal(new URL(phone.url()).searchParams.get('tvWall'),'stone');
  assert.equal(new URL(phone.url()).searchParams.get('stairWall'),'concrete');
  await renders(phone,'mobile-wall');
  await button(phone,'Kitchen').tap();await kitchen(phone,'View Island end').tap();
  const islandPose=await pose(phone);
  for(const name of ['Veined marble','Glass display','Panorama'])await kitchen(phone,name).tap();
  assert.equal(await pose(phone),islandPose);
  assert.equal(setting(phone,'glazing'),'panorama');assert.equal(setting(phone,'islandFront'),'glass');
  await renders(phone,'mobile-island');
  await kitchen(phone,'Move stools').tap();await kitchen(phone,'Bar stools').tap();
  await kitchen(phone,'Stool 2').tap();await kitchen(phone,'Pull out').tap();
  assert.equal(setting(phone,'stools'),'0,34,0,0,0,0');
  assert.ok(await phone.locator('#kitchen-panel').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await renders(phone,'mobile-stool');await kitchen(phone,'Close kitchen options').tap();
  await button(phone,'Stairs').tap();
  for(const option of ['Front','Steel & oak','Glass'])await stairOption(phone,option).tap();
  assert.equal(setting(phone,'stairs'),'steel');assert.equal(setting(phone,'railing'),'glass');
  assert.ok(await phone.locator('#stair-options').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await renders(phone,'mobile-open-glass');await stairOption(phone,'Iron').tap();
  assert.equal(setting(phone,'railing'),'iron');
  await phone.locator('#stair-options').getByLabel('Custom railing color').fill('#834529');
  assert.equal(setting(phone,'mesh'),null);
  assert.ok(await phone.locator('#stair-options').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await stairOption(phone,'Close stair options').tap();
  await button(phone,'Finishes').tap();
  assert.equal(await phone.locator('#studio-finishes').getByLabel('Custom railing color').inputValue(),'#834529');
  await phone.locator('#viewpoint').selectOption('Front living');
  await button(phone,'View South dining').tap();
  const diningPose=await pose(phone);
  await button(phone,'By island').tap();
  assert.equal(setting(phone,'southDining'),'island');assert.equal(await pose(phone),diningPose);
  const slider=phone.getByRole('slider',{name:'Move living room back'});
  assert.equal(await slider.inputValue(),'45');
  await slider.tap();
  const cm=Number(setting(phone,'southSetback'));
  assert.ok(cm>15&&cm<30);assert.equal(await pose(phone),diningPose);
  assert.ok(await phone.locator('#studio-finishes').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await renders(phone,'mobile-south-dining');
  await button(phone,'Kitchen').tap();await kitchen(phone,'West window').tap();
  assert.equal(setting(phone,'southDining'),null);
  await kitchen(phone,'Reset living room position').tap();assert.equal(setting(phone,'southSetback'),null);
  assert.equal(await slider.inputValue(),'45');
  await renders(phone,'mobile-south-kitchen');await kitchen(phone,'Close kitchen options').tap();
  await phone.locator('#viewpoint').selectOption('Office glazing');
  await phone.getByRole('button',{name:'Open office door',exact:true}).tap();
  await phone.getByRole('button',{name:'Close office door',exact:true}).tap();
  await phone.getByRole('button',{name:'Open office door',exact:true}).waitFor();
  await renders(phone,'mobile-office');
  await checkRoofTouch(phone);
  assert.equal(new URL(phone.url()).searchParams.get('clawpilotTheme'),'dark');
  await phone.setViewportSize({width:790,height:390});
  await chair(phone,'Upholstered').tap();await renders(phone,'landscape-chairs');
  assert.equal(await chair(phone,'Upholstered').getAttribute('aria-pressed'),'true');
  await mobile.close();

  const {page:fallback,ctx:noGL}=await open({},true);
  await fallback.getByText('3D could not start').waitFor();
  await fallback.getByRole('button',{name:'Explore the floor plans'}).click();
  await fallback.getByRole('button',{name:'Measure',exact:true}).click();await mapClick(fallback,5,10);await mapClick(fallback,8,14);
  assert.match(await fallback.getByRole('dialog').getByRole('status').textContent(),/Model distance:/);await noGL.close();
}
try{
  await run();
  assert.deepEqual(problems,[]);assert.deepEqual([...requests],[]);
  if(stylesOnly)console.log('Passed: offline Styles, source and Reel links, scope, visible 3D changes, traditional controls, structural editing, named plans, JSON transfer and touch layouts.');
  else if(heightsOnly)console.log('Passed: offline Heights, eye level, third-person walking, clearance, glazing, ceiling, LEDs, curtains, persistence and Studio/Classic touch controls.');
  else if(mainOnly)console.log('Passed: offline Main default, both staircases, four drawings, finishes, bridge, editing, saved plan, historical switch and touch.');
  else if(parkingOnly)console.log('Passed: offline Main parking, models, movement, tandem drag, removal, restore, drawing, reload, historic plan switch and touch.');
  else if(solarOnly)console.log('Passed: offline seasonal and hourly shadows, Israel time, north calibration, restoration, Insane Reality, photo export and touch controls.');
  else if(studioOnly)console.log('Passed: default Studio, Classic preference, live canvas, camera and design preservation, focus mode, viewpoints, restricted storage and compact touch controls.');
  else if(realityOnly)console.log('Passed: offline Insane Reality, matched views, lighting, cutaway, exterior, quality switching, focus, rebuilt openings, privacy glazing, armchairs and touch.');
  else if(sketchOnly)console.log('Passed: offline recessed entry, measured footprint exchange, both homes, kitchen, dining, door, stair wall, four levels and touch.');
  else if(editorOnly)console.log('Passed: per-opening dimensions, privacy glass renderings, resize, delete/restore, layouts, named plans, drafts, offline JSON transfer, mobile plan-only editing.');
  else if(furnitureOnly)console.log('Passed: offline furniture editor, 2D and 3D dragging with mouse and touch, collision feedback, A/B, undo, walkthrough, save, reload, dining sync and no-WebGL plans. No external runtime requests.');
  else if(diningOnly)console.log('Passed: offline north dining table, 1 and 10 cm steps, clearances, chairs, arrangement, 3D drag, reset and touch.');
  else if(livingOnly)console.log('Passed: offline north lounge, chair direction and finish, coffee gap, plan, movement, viewpoints, restoration and touch.');
  else if(eastOnly)console.log('Passed: offline adjustable worktop window, panorama, east glazing and cabinets, adjustable entry, four open stair layouts, railings, plan, saved views and touch.');
  else if(centralOnly)console.log('Passed: offline entry dining, 16 Dec drawing, fixed and optional TV walls, finishes, plan, named save, reload, photo, switching and touch.');
  else if(cinemaOnly)console.log('Passed: offline north cinema, sofa, screen, power, plan, night, reload, image, TV restoration and touch.');
  else if(pergolaOnly)console.log('Passed: offline north pergola, three roofs, dimensions, finishes, plan, persistence, PNG and touch controls.');
  else if(doorOnly)console.log('Passed: offline front door styles, leaf and a half, width, height, colors, views, plan, persistence, reset and touch.');
  else {
    if(!entryOnly)console.log('Passed: five distinct terrace finishes, fixed camera, floor plan, restoration and touch selection, offline.');
    if(!roofOnly)console.log('Passed: offline entry depths, storage, floor plan, walking, bench and touch controls. No external runtime requests.');
    if(!entryOnly&&!roofOnly)console.log('Passed: offline HTML, armchair renders on two plans and mobile, oak stools, black/white stair and landing renders, fixed camera, both choices across plans, four interiors, walk/look, lighting, cutaway, exterior, dimensions, ruler, 3D tape and room dimensions, placement, viewpoints, performance mode, touch movement and finish switch, no-WebGL plans. No external runtime requests.');
  }
} finally {
  await browser.close();await unlink(file);await rmdir(dir);
}
