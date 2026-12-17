import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { copyFile,mkdtemp,mkdir,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Plan editor: drag, type and undo changes on the 2D plan, see them in 3D,
// keep them after reloading and step back through the automatic versions.
const dir=await mkdtemp(join(tmpdir(),'dori-plan-editor-')),file=join(dir,'Tour.html'),url=pathToFileURL(file).href;
await copyFile(new URL('../../Dori House.html',import.meta.url),file);
const exe=process.env.CHROME_PATH||chromium.executablePath(),output=process.env.DORI_SCREENSHOTS;
if(output)await mkdir(output,{recursive:true});
const browser=await chromium.launch({...(existsSync(exe)?{executablePath:exe}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']});
const errors=[];
async function ready(page){
  await page.waitForFunction(()=>['yes','error'].includes(document.querySelector('main')?.dataset.ready),null,{polling:500,timeout:240000});
  assert.equal(await page.locator('main').getAttribute('data-ready'),'yes');
}
try{
  const context=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
  const page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const field=name=>page.getByLabel(name,{exact:true});
  const enter=async(name,value)=>{await field(name).fill(String(value));await field(name).press('Enter');};
  const value=async name=>+await field(name).inputValue();
  const model=()=>new URL(page.url()).searchParams.get('model')??'';
  const versions=()=>page.locator('.cadVersions li');
  // A point where the element itself receives the pointer, not something drawn over it.
  async function point(selector){
    const p=await page.locator(selector).first().evaluate(el=>{
      const b=el.getBoundingClientRect();
      for(const n of [1,3,5,9])for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const x=b.left+b.width*(i+.5)/n,y=b.top+b.height*(j+.5)/n,hit=document.elementFromPoint(x,y);
        if(hit&&el.contains(hit))return [x,y];
      }
      return null;
    });
    assert.ok(p,`${selector} can be reached by the pointer`);
    return p;
  }
  const click=async selector=>{const [x,y]=await point(selector);await page.mouse.click(x,y);};
  async function drag(selector,dx,dy){
    const [x,y]=await point(selector);
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up();
  }
  async function snap(name){if(output)await page.screenshot({path:join(output,`plan-editor-${name}.png`)});}
  const editor=()=>page.locator('main[data-plan-editor="open"]');
  const back=async()=>{
    await page.getByRole('button',{name:'Back to 3D'}).click();
    await editor().waitFor({state:'detached'});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };

  await page.goto(url,{waitUntil:'domcontentloaded'});await ready(page);
  await page.getByRole('button',{name:'Plan editor'}).click();await editor().waitFor();

  // A wall moves by dragging and by the keyboard. One drag is one undo step.
  const partition='[data-cad="wall|w:G:y:8700:7170:9420"]',party='[data-cad="wall|w:G:x:7045:6420:9440"]';
  await click(partition);
  assert.equal(await value('Position X (cm)'),870);
  await drag(partition,25,0);
  const dragged=await value('Position X (cm)');
  assert.ok(dragged>870,'The wall follows the pointer');
  await page.keyboard.press('Control+z');assert.equal(await value('Position X (cm)'),870);
  await page.keyboard.press('Control+y');assert.equal(await value('Position X (cm)'),dragged);
  await page.keyboard.press('Shift+ArrowLeft');assert.equal(await value('Position X (cm)'),dragged-50);
  await enter('Thickness (cm)',16);assert.equal(await value('Thickness (cm)'),16);

  // Window sizes in centimetres, including the height from the floor and from the ceiling.
  // Floor-level garden glass reaches the 3.16 m ceiling in 3D, and the panel says so.
  await click('[data-cad="gap|w:G:x:16050:0:11970/940"]');
  assert.deepEqual([await value('Width (cm)'),await value('Height (cm)'),await value('From floor (cm)'),await value('From ceiling (cm)')],[300,316,0,0]);
  await enter('From floor (cm)',90);
  assert.equal(await value('Height (cm)'),226,'Raising the sill keeps the head');
  await enter('From ceiling (cm)',30);
  assert.deepEqual([await value('Height (cm)'),await value('From floor (cm)')],[196,90]);
  await enter('Width (cm)',150);
  await page.getByRole('button',{name:'Reeded'}).click();

  // Furniture: find, drag, turn, copy and delete; walls can be deleted and drawn.
  await field('Find object').selectOption({label:'Sofa · North'});
  const [x0,a0]=[await value('X (cm)'),await value('Angle (°)')];
  await drag('.cadItem.selected',-40,10);
  assert.ok(await value('X (cm)')<x0,'The sofa follows the pointer');
  await page.keyboard.press('r');
  assert.equal(((await value('Angle (°)')-a0)%360+360)%360,345,'R turns it 15° clockwise');
  await page.keyboard.press('Control+d');
  assert.match(await page.locator('.cadProps h3').first().innerText(),/copy/i);
  await field('Find object').selectOption({label:'Coffee table · North'});
  await page.getByRole('button',{name:'Delete object'}).click();
  assert.deepEqual(await page.getByLabel('Restore a deleted object').locator('option').allInnerTexts(),['Restore…','Coffee table · North']);
  await page.getByRole('button',{name:'Fit floor'}).click();
  await click(party);
  await page.keyboard.press('Delete');
  assert.equal(await page.locator(party).count(),0);
  await page.getByRole('button',{name:'Wall',exact:true}).click();
  const plan=await page.locator('svg.cadPlan').boundingBox();
  await page.mouse.move(plan.x+plan.width*.35,plan.y+plan.height*.82);await page.mouse.down();
  await page.mouse.move(plan.x+plan.width*.35+150,plan.y+plan.height*.82,{steps:6});await page.mouse.up();
  assert.ok(await value('Length (cm)')>=100);
  await page.getByRole('button',{name:'Door',exact:true}).click();
  assert.equal(await value('Height (cm)'),240);
  await page.keyboard.press('Escape');

  // A narrower stair, on the first floor.
  await page.getByRole('group',{name:'Floor',exact:true}).getByRole('button',{name:/^01/}).click();
  await click('[data-cad^="stair|s:GF"]');
  await enter('Flight width (cm)',75);
  assert.equal(await value('Flight width (cm)'),75);
  await snap('editing');

  // Each change is saved as a new plan with versions.
  await page.waitForFunction(()=>/Saved automatically/.test(document.querySelector('.cadSaved')?.textContent??''));
  const name=(await page.locator('.cadSaved').innerText()).match(/“(.+)”/)[1];
  assert.match(name,/^Alternate placement · edited /);
  await page.getByRole('button',{name:'Versions'}).click();
  assert.ok(await versions().count()>=2);
  assert.equal(await versions().last().locator('b').innerText(),'Before editing');

  // 3D is rebuilt with the changes, and the address keeps them.
  await back();
  for(const part of ['"deleted":true','"width":0.75','"newWalls"','"newGaps"','"newItems"'])assert.ok(model().includes(part),part);
  await page.getByRole('button',{name:'Cutaway'}).click();await snap('3d');
  await page.keyboard.press('Control+z');
  await page.locator('.toast').filter({hasText:'Undone'}).waitFor();
  assert.ok(!model().includes('"width":0.75'),'Ctrl+Z in 3D undoes the last plan change');
  await page.keyboard.press('Control+y');
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('model')?.includes('"width":0.75'));

  // Reloading reopens the edited plan; the first version restores the drawing.
  await page.reload({waitUntil:'domcontentloaded'});await ready(page);
  await page.getByRole('button',{name:'Plan editor'}).click();await editor().waitFor();
  assert.equal(await page.locator(party).count(),0);
  await click(partition);
  assert.equal(await value('Position X (cm)'),dragged-50);
  await page.getByRole('button',{name:'My plans'}).click();
  assert.ok((await page.locator('.localPlans button strong').allInnerTexts()).includes(name));
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Versions'}).click();
  const count=await versions().count();
  await versions().last().getByRole('button',{name:'Restore'}).click();
  await page.locator(party).waitFor();
  await page.waitForFunction(n=>document.querySelectorAll('.cadVersions li').length===n,count+1);
  await back();
  assert.equal(model(),'','The drawing is back to its original form');
  assert.deepEqual(errors,[]);
  console.log('Plan editor checks passed.');
}finally{
  await browser.close();
  await rm(dir,{recursive:true,force:true});
}
