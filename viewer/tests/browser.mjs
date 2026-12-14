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
  await page.goto(url+(options.isMobile?'?clawpilotTheme=dark':''),{timeout:100000});
  await page.locator(`main[data-ready="${fallback?'error':'yes'}"]`).waitFor({timeout:100000});
  return {page,ctx};
}
async function renders(page,name){
  const clip=await page.locator('.scene').boundingBox();assert.ok(clip);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const image=await page.screenshot({clip,timeout:120000});
  const {colors,blackFraction,ink}=await page.evaluate(async data=>{
    const im=await createImageBitmap(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],{type:'image/png'}));
    const c=document.createElement('canvas');c.width=64;c.height=40;const g=c.getContext('2d');g.drawImage(im,0,0,64,40);
    const p=g.getImageData(0,0,64,40).data,s=new Set();let black=0;
    for(let y=5;y<35;y++)for(let x=10;x<54;x++){const i=(y*64+x)*4;s.add(`${p[i]>>3},${p[i+1]>>3},${p[i+2]>>3}`);if(Math.max(p[i],p[i+1],p[i+2])<3)black++;}
    // Count dark steel in the centre of the view, excluding all overlay controls.
    c.width=400;c.height=240;g.drawImage(im,0,0,400,240);im.close();
    const detail=g.getImageData(80,40,240,160).data;let ink=0;
    for(let i=0;i<detail.length;i+=4)if(detail[i]+detail[i+1]+detail[i+2]<270)ink++;
    return {colors:s.size,blackFraction:black/(30*44),ink};
  },image.toString('base64'));
  assert.ok(colors>35,`${name} is blank or lacks rendered detail: ${colors} colors`);
  if(name==='basement-landing')assert.ok(blackFraction<.08,`Invalid reflection on stair landing: ${blackFraction} black pixels`);
  if(output)await page.screenshot({path:join(output,name+'.png')});
  return ink;
}
async function mapClick(page,x,y){
  const point=await page.locator('dialog .planDrawing > g').first().evaluate((g,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
  await page.mouse.click(point.x,point.y);
}
const pose=p=>p.getByTestId('pose').textContent();
async function changed(p,before){await p.waitForFunction(v=>document.querySelector('[data-testid="pose"]').textContent!==v,before);}
try{
  const {page,ctx}=await open();
  await renders(page,'ground-day');
  const finish=(p,name)=>p.getByRole('group',{name:'Stair mesh'}).getByRole('button',{name,exact:true});
  assert.equal(await finish(page,'Black').getAttribute('aria-pressed'),'true');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Oak staircase');
  const stairsPose=await pose(page),black=await renders(page,'stairs-black');
  await finish(page,'White').click();
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  assert.equal(new URL(page.url()).searchParams.get('mesh'),'white');
  const white=await renders(page,'stairs-white');
  assert.equal(await pose(page),stairsPose);
  assert.ok(black>white+80,`The rendered stair rails did not lighten: ${black} vs ${white} dark pixels`);
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Upper staircase');
  const landingPose=await pose(page),upperWhite=await renders(page,'landing-white');
  await finish(page,'Black').click();
  assert.equal(await pose(page),landingPose);
  assert.equal(new URL(page.url()).searchParams.has('mesh'),false);
  assert.ok(await renders(page,'landing-black')>upperWhite+80,'Landing guards did not change back to black');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Stair profile');await renders(page,'stair-profile');
  await page.getByLabel('VIEWPOINT',{exact:true}).selectOption('Garden living');
  await page.locator('.scene').focus();let before=await pose(page);
  await page.keyboard.down('w');await changed(page,before);await page.keyboard.up('w');
  before=await pose(page);await page.mouse.move(432,344);await page.mouse.down();await page.mouse.move(525,321,{steps:4});await page.mouse.up();await changed(page,before);
  await page.getByRole('button',{name:'Lighting: Daylight. Switch lighting'}).click();await renders(page,'ground-late');
  for(const [name,id] of [['Basement','B'],['First floor','F'],['Attic','A']]){
    await page.getByRole('button',{name:`Go to ${name}`}).click();
    assert.equal(await page.locator('main').getAttribute('data-floor'),id);await renders(page,id+'-interior');
  }
  await page.getByRole('button',{name:'Cutaway',exact:true}).click();
  await page.getByRole('button',{name:'Go to First floor'}).click();await renders(page,'first-cutaway');
  await page.getByRole('button',{name:'Exterior',exact:true}).click();await renders(page,'site');
  await page.getByRole('button',{name:'Floor plan',exact:true}).click();
  const dlg=page.getByRole('dialog');await dlg.getByRole('button',{name:'Ground floor',exact:true}).click();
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
  await page.getByRole('button',{name:'Walkthrough help'}).click();await dlg.getByRole('checkbox',{name:'Fast rendering'}).check();await page.keyboard.press('Escape');
  await renders(page,'fast-rendering');
  await finish(page,'White').click();
  await page.getByLabel('Plan option').selectOption('living');
  await page.waitForURL(u=>u.searchParams.get('plan')==='living'&&u.searchParams.get('mesh')==='white',{timeout:100000});
  await page.locator('main[data-ready=yes]').waitFor({timeout:100000});
  assert.equal(await finish(page,'White').getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByLabel('Plan option').inputValue(),'living');
  await ctx.close();

  const {page:phone,ctx:mobile}=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  assert.equal(await phone.locator('html').getAttribute('data-theme'),'dark');
  assert.ok(await phone.locator('.joystick').isVisible());assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const cdp=await mobile.newCDPSession(phone),pad=await phone.locator('.joystick').boundingBox();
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
  await renders(phone,'mobile-stairs');await mobile.close();

  const {page:fallback,ctx:noGL}=await open({},true);
  await fallback.getByText('3D could not start').waitFor();
  await fallback.getByRole('button',{name:'Explore the floor plans'}).click();
  await fallback.getByRole('button',{name:'Measure',exact:true}).click();await mapClick(fallback,5,10);await mapClick(fallback,8,14);
  assert.match(await fallback.getByRole('dialog').getByRole('status').textContent(),/Model distance:/);await noGL.close();
  assert.deepEqual(problems,[]);assert.deepEqual([...requests],[]);
  console.log('Passed: offline HTML, black/white stair and landing renders, fixed camera, finish across plans, four interiors, walk/look, lighting, cutaway, exterior, dimensions, ruler, placement, viewpoints, performance mode, touch movement and finish switch, no-WebGL plans. No external runtime requests.');
} finally {
  await browser.close();await unlink(file);await rmdir(dir);
}
