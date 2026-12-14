import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { copyFile,mkdtemp,unlink,rmdir,mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir=await mkdtemp(join(tmpdir(),'dori-offline-'));
const file=join(dir,'Independent copy.html'),url=pathToFileURL(file).href;
await copyFile(new URL('../../Dori House.html',import.meta.url),file);
const executablePath=process.env.CHROME_PATH || chromium.executablePath();
const browser=await chromium.launch({...(existsSync(executablePath)?{executablePath}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const output=process.env.DORI_SCREENSHOTS;
const loadTimeout=Number(process.env.DORI_LOAD_TIMEOUT_MS||100000);
if(output)await mkdir(output,{recursive:true});
const problems=[],requests=new Set();
async function open(options={},fallback=false){
  const ctx=await browser.newContext({offline:true,viewport:{width:1152,height:780},...options});
  ctx.on('request',r=>{if(/^(https?:|file:)/i.test(r.url())&&r.url().split('?')[0]!==url)requests.add(r.url().slice(0,200));});
  const page=await ctx.newPage();page.setDefaultTimeout(40000);
  page.on('pageerror',e=>problems.push(e.message));
  if(!fallback)page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,500));});
  if(fallback)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){if(name==='webgl2'||name==='webgl')return null;return get.call(this,name,...args);};
  });
  await page.goto(url+(options.isMobile?'?clawpilotTheme=dark':''),{timeout:loadTimeout});
  const viewer=page.locator('main[data-ready]:not([data-ready="loading"])');
  await viewer.waitFor({timeout:loadTimeout});
  assert.equal(await viewer.getAttribute('data-ready'),fallback?'error':'yes',problems.join('\n')||'Unexpected 3D startup state');
  return {page,ctx};
}
async function renders(page,name){
  const clip=await page.locator('.scene').boundingBox();assert.ok(clip);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const image=await page.screenshot({clip,timeout:120000});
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
  if(output)await page.screenshot({path:join(output,name+'.png')});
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
  await button(p,'Study').click();await renders(p,'garden-study-night');
  await button(p,'Real site').click();await p.locator('#viewpoint').selectOption('Real site · garden panorama');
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
  await view('Front living');
  assert.equal(await button(p,'Exposed concrete').getAttribute('aria-pressed'),'true');
  await renders(p,'south-living');
  await choose('View South dining');
  const camera=await pose(p),west=await renders(p,'south-west');
  await choose('By island');
  assert.equal(await pose(p),camera);assert.equal(setting(p,'wing'),'south');assert.equal(setting(p,'southDining'),'island');
  assert.ok(different(west,await renders(p,'south-island'))>10,'Dining group did not move');
  await choose('Floor plan');
  assert.equal(await plan.locator('[data-south-dining=island] rect').count(),4);
  assert.equal(await plan.locator('[data-south-slider]').count(),2);
  assert.equal(await plan.locator('[data-south-fridge]').count(),1);
  assert.deepEqual(await plan.locator('[data-south-tall]').evaluateAll(bays=>bays.map(b=>Number(b.getAttribute('width')))),[.6,.6,.6,.6]);
  assert.equal(await plan.locator('[data-hob=south-island] circle').count(),4);
  assert.equal(await plan.locator('.yardFeature').count(),2);
  await plan.getByRole('button',{name:'West window'}).click();
  await plan.locator('[data-south-dining=west]').waitFor();
  await choose('Close dialog');assert.equal(setting(p,'southDining'),null);
  assert.equal(await pose(p),camera);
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
try{
  const {page,ctx}=await open();
  await checkSouth(page);
  await checkViewControls(page,await renders(page,'ground-day'));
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
  await checkStairOptions(page);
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
  await page.locator('#viewpoint').selectOption('Primary suite doors');await renders(page,'suite-doors');
  await page.locator('.scene').focus();await page.keyboard.down('w');
  try{
    await page.waitForFunction(()=>Number(document.querySelector('[data-testid="pose"]').textContent.split(' · ')[2].split(',')[0])<3.85);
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
  await page.getByRole('button',{name:'Cutaway',exact:true}).click();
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
  const seated=await pose(page);await chair(page,'Upholstered').click();
  assert.equal(await pose(page),seated);assert.equal(await page.locator('main').getAttribute('data-seated'),'yes');
  assert.ok(!new URL(page.url()).searchParams.has('chairs'));
  assert.equal(await button(page,'Golden hour').getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Stand up',exact:true}).click();assert.equal(await page.locator('main').getAttribute('data-seated'),'no');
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
  await page.getByRole('button',{name:'Walkthrough help'}).click();await dlg.getByRole('checkbox',{name:'Fast rendering'}).check();await page.keyboard.press('Escape');
  assert.equal(await pose(page),beforeFast);
  await renders(page,'fast-rendering');
  await finish(page,'White').click();
  await chair(page,'Oak sling').click();
  await button(page,'Stairs').click();
  await tv('Natural stone').click();await stair('Exposed concrete').click();
  await stairOption(page,'Close stair options').click();
  await button(page,'Kitchen').click();
  for(const name of ['Veined marble','Fluted oak','Glass display','Panorama','Stool 1','Pull out','Close kitchen options'])await kitchen(page,name).click();
  assert.equal(await pose(page),beforeFast,'Changing kitchen settings should not move the upstairs camera');
  await page.getByLabel('Plan option').selectOption('living');
  await page.waitForURL(u=>u.searchParams.get('plan')==='living'&&u.searchParams.get('mesh')==='white'&&u.searchParams.get('chairs')==='sling',{timeout:100000});
  await page.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  assert.equal(await chair(page,'Oak sling').getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByLabel('Plan option').inputValue(),'living');
  assert.equal(await tv('Natural stone').getAttribute('aria-pressed'),'true');
  assert.equal(await stair('Exposed concrete').getAttribute('aria-pressed'),'true');
  await button(page,'Kitchen').click();
  for(const name of ['Veined marble','Fluted oak','Glass display','Panorama'])assert.equal(await kitchen(page,name).getAttribute('aria-pressed'),'true');
  await kitchen(page,'Stool 1').click();assert.equal(await page.locator('#stool-pull').inputValue(),'34');
  await kitchen(page,'Close kitchen options').click();
  await chair(page,'Upholstered').click();await checkPair(page,'living');
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  await ctx.close();

  const {page:phone,ctx:mobile}=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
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
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb]});await changed(phone,before);
  const priorYaw=(await pose(phone)).split(' · ').at(-1);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb,{x:165,y:295,id:2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[thumb,{x:215,y:275,id:2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await phone.waitForFunction(a=>document.querySelector('[data-testid="pose"]').textContent.split(' · ').at(-1)!==a,priorYaw);
  await renders(phone,'mobile');
  await phone.getByLabel('VIEWPOINT',{exact:true}).selectOption('Basement stair landing');
  const mobilePose=await pose(phone);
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
  assert.equal(await phone.locator('.sceneChoices').getByLabel('Custom railing color').inputValue(),'#834529');
  await phone.locator('#viewpoint').selectOption('Front living');
  await button(phone,'View South dining').tap();
  const diningPose=await pose(phone);
  await button(phone,'By island').tap();
  assert.equal(setting(phone,'southDining'),'island');assert.equal(await pose(phone),diningPose);
  assert.ok(await phone.locator('.dock').evaluate(e=>e.scrollWidth<=e.clientWidth));
  await renders(phone,'mobile-south-dining');
  await button(phone,'Kitchen').tap();await kitchen(phone,'West window').tap();
  assert.equal(setting(phone,'southDining'),null);
  await renders(phone,'mobile-south-kitchen');await kitchen(phone,'Close kitchen options').tap();
  await phone.locator('#viewpoint').selectOption('Office glazing');
  await phone.getByRole('button',{name:'Open office door',exact:true}).tap();
  await phone.getByRole('button',{name:'Close office door',exact:true}).tap();
  await phone.getByRole('button',{name:'Open office door',exact:true}).waitFor();
  await renders(phone,'mobile-office');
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
  assert.deepEqual(problems,[]);assert.deepEqual([...requests],[]);
  console.log('Passed: offline HTML, armchair renders on two plans and mobile, oak stools, black/white stair and landing renders, fixed camera, both choices across plans, four interiors, walk/look, lighting, cutaway, exterior, dimensions, ruler, 3D tape and room dimensions, placement, viewpoints, performance mode, touch movement and finish switch, no-WebGL plans. No external runtime requests.');
} finally {
  await browser.close();await unlink(file);await rmdir(dir);
}
