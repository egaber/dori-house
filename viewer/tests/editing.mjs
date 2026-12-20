import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkEditing(page,{url,loadTimeout,renders,different,open}){
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const field=name=>page.getByLabel(name,{exact:true});
  const cm=name=>field(`${name} (cm)`);
  const enter=async(input,value)=>{await input.fill(String(value));await input.press('Enter');};
  const query=key=>new URL(page.url()).searchParams.get(key);
  const ready=()=>page.locator('main[data-ready="yes"]').waitFor({timeout:loadTimeout});
  const settings=new URLSearchParams('plan=east&tvWall=concrete&worktop=marble&entryDepth=40&entryBench=after&light=late&doorLeaf=half&doorHeight=300&doorStyle=rustic&doorHalf=56&doorWidth=102&glazing=gap10&worktopWindow=498&railing=iron&mesh=white&glazingDrop=25&ceiling=ground&gypsumDrop=20&personHeight=176&thirdPerson=on&gypsumGap=24&perimeterLed=off&curtains=on');
  await page.goto(`${url}?${settings}`,{timeout:loadTimeout});
  await ready();await click('Windows');
  assert.equal(await field('Window or glazed door').inputValue(),'G:G03');
  assert.equal(await cm('Width').inputValue(),'498');
  assert.equal(await cm('From floor').inputValue(),'100');
  assert.equal(await cm('Height').inputValue(),'170');
  await enter(cm('From ceiling'),20);
  assert.equal(await cm('Height').inputValue(),'175');
  await enter(cm('Height'),180);
  assert.equal(await cm('From ceiling').inputValue(),'15');
  await cm('Height').fill('99');await cm('Height').press('Escape');
  assert.equal(await cm('Height').inputValue(),'180');
  await enter(cm('Width'),371);
  const scene=await page.locator('.scene').boundingBox(),cx=scene.x+scene.width/2,cy=scene.y+scene.height/2;
  await page.mouse.move(cx,cy);await page.mouse.down();
  await page.mouse.move(cx+14,cy,{steps:4});await page.mouse.up();
  assert.ok(Math.abs(+await cm('Along wall').inputValue())>0,'The 3D pane should slide along its wall');
  await click('Undo');assert.equal(await cm('Along wall').inputValue(),'0');
  await click('Undo');assert.equal(await cm('Width').inputValue(),'498');
  await enter(cm('Width'),800);
  assert.equal(await cm('Width').inputValue(),'498');
  await page.locator('.editStatus.conflict').waitFor();
  const clear=await renders(page,'window-clear');
  await click('Frosted');
  const frosted=await renders(page,'window-frosted');
  await click('Reeded');
  const reeded=await renders(page,'window-reeded');
  assert.ok(different(clear,frosted)>15&&different(clear,reeded)>15&&different(frosted,reeded)>10,
    'Three distinct glass renderings in the same frame');
  await click('Layout B');assert.equal(await cm('Height').inputValue(),'170');
  await click('Layout A');await click('2D plan');await click('Fit area');
  assert.equal(await page.locator('.editPlan [data-worktop-window]').getAttribute('data-glass-type'),'reeded');
  assert.equal(await page.locator('.editPlan [data-glass-type="reeded"]').count(),1);
  await page.locator('[data-opening="G:G01"]').click();
  assert.equal(await field('Window or glazed door').inputValue(),'G:G01');
  await click('Delete opening');await click('Undo');
  assert.ok(await cm('Width').isVisible());
  await field('Window or glazed door').selectOption('G:G03');
  assert.equal(await cm('Height').inputValue(),'180');
  await click('Objects');await click('South');
  await field('Furniture piece').selectOption({label:'South Coffee table'});
  const size=async()=>page.locator('.pieceSize span').innerText();
  const originalSize=await size();
  await enter(field('Scale (%)'),80);
  assert.equal(await field('Scale (%)').inputValue(),'80');
  assert.notEqual(await size(),originalSize,'Actual displayed dimensions must follow the scale');
  await click('Rotate right 15 degrees');await click('Move left 5 cm');
  const pose=await page.locator('.pieceSize').getAttribute('data-pose');
  assert.equal(pose,'3.080,2.630,75.00');
  const key=await page.locator('.pieceSize').getAttribute('data-key');
  await click('Delete piece');assert.equal(await page.locator(`[data-piece="${key}"]`).count(),0);
  await click('Restore piece');assert.equal(await field('Scale (%)').inputValue(),'80');
  await page.keyboard.press('Delete');await click('Restore piece');await click('Undo');
  const payload=query('furniture');
  const name='בית עם זכוכית סבתא';
  await page.keyboard.press('Control+s');await field('Plan name').fill(name);await click('Save plan');
  await page.locator('.planSaved').waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),click('Export JSON')]);
  const json=await readFile(await download.path());
  assert.ok(json.toString().includes(name));
  await field('Plan name').fill('Second design');await click('Save as new');
  assert.equal(await page.locator('.localPlans button').filter({hasText:'Second design'}).count(),1);
  await click('Close dialog');await click('Done');
  await field('Plan option').selectOption('north');
  await page.waitForURL(u=>u.searchParams.get('plan')==='north',{timeout:loadTimeout});await ready();
  await click('My plans');
  await field('Plan file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"bad":true}')});
  await page.locator('.planError').waitFor();assert.equal(query('plan'),'north');
  const unknown=json.toString().replace('G03','G99');
  assert.notEqual(unknown,json.toString());
  await field('Plan file').setInputFiles({name:'unknown-window.json',mimeType:'application/json',buffer:Buffer.from(unknown)});
  await page.locator('.library[aria-busy=false] .planError').waitFor();assert.equal(query('plan'),'north');
  const dormant=JSON.parse(json.toString());
  dormant.design.furniture.openings.A['G:Panorama']={width:1800};
  await field('Plan file').setInputFiles({name:'oversized-panorama.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(dormant))});
  await page.locator('.library[aria-busy=false] .planError').waitFor();assert.equal(query('plan'),'north');
  await click(`Open ${name}`);
  await page.waitForURL(u=>u.searchParams.get('plan')==='east',{timeout:loadTimeout});await ready();
  for(const [key,value] of settings)assert.equal(query(key),value,`Restored ${key}`);
  assert.equal(query('furniture'),payload);
  await click('Furniture');await field('Furniture piece').selectOption(key);await click('Restore piece');
  assert.equal(await field('Scale (%)').inputValue(),'80');
  assert.equal(await page.locator('.pieceSize').getAttribute('data-pose'),pose);
  await click('My plans');await page.getByText('Recover draft',{exact:true}).first().waitFor();
  await click(`Open ${name}`);await click('Keep editing');await click('Close dialog');
  await click('Windows');await field('Window or glazed door').selectOption('G:G03');
  assert.equal(await cm('Height').inputValue(),'180');
  assert.equal(await page.getByRole('button',{name:'Reeded'}).getAttribute('aria-pressed'),'true');

  // A second page may save the same plan. Never overwrite that revision
  // from the first page, or turn its independent draft into the saved plan.
  const tab=await page.context().newPage();
  try{
    await tab.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind.startsWith('webgl')?null:get.call(this,kind,...args);
      };
    });
    const press=name=>tab.getByRole('button',{name,exact:true}).click();
    await tab.goto(`${url}?plan=east`,{timeout:loadTimeout});
    await press('My plans');await press(`Open ${name}`);
    await tab.waitForURL(u=>u.searchParams.get('furniture')===payload,{timeout:loadTimeout});
    await tab.locator('main[data-ready="error"]').waitFor({timeout:loadTimeout});
    await press('Windows');await press('Frosted');await press('My plans');
    assert.equal(await tab.getByLabel('Plan name').inputValue(),name);
    await press('Save plan');await tab.locator('.planSaved').waitFor();
  }finally{await tab.close();}
  await click('My plans');await click('Save plan');
  await page.locator('.planError').waitFor();
  assert.ok(await page.getByText('Recover draft',{exact:true}).first().isVisible());
  assert.match(query('furniture'),/reeded/);
  await click('Close dialog');
  await enter(cm('Width'),371);await click('Done');
  await click('Kitchen');
  const kitchen=page.locator('#kitchen-panel'),width=kitchen.getByRole('slider',{name:'Worktop window width',exact:true});
  assert.equal(await width.inputValue(),'371');
  await kitchen.getByRole('button',{name:'Full width'}).click();
  assert.equal(await width.inputValue(),'498');
  await kitchen.getByRole('button',{name:'Panorama',exact:true}).click();
  assert.equal(await width.count(),0);
  await kitchen.getByRole('button',{name:'Use worktop window'}).click();
  await click('Close kitchen options');
  await click('Windows');
  assert.equal(await cm('Width').inputValue(),'498');
  assert.equal(await cm('Height').inputValue(),'180');
  assert.equal(await page.getByRole('button',{name:'Reeded'}).getAttribute('aria-pressed'),'true');
  await click('Undo');assert.equal(await cm('Width').inputValue(),'371');

  const {page:phone,ctx}=await open({viewport:{width:390,height:790},isMobile:true,hasTouch:true,deviceScaleFactor:1},true);
  try{
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{
      get(){throw new DOMException('Storage disabled','SecurityError');},
    }));
    await phone.getByRole('button',{name:'My plans'}).tap();
    await phone.getByLabel('Plan file').setInputFiles({name:'house.json',mimeType:'application/json',buffer:json});
    await phone.waitForURL(u=>u.searchParams.get('plan')==='east',{timeout:loadTimeout});
    await phone.locator('main[data-ready="error"]').waitFor({timeout:loadTimeout});
    const imported=new URL(phone.url()).searchParams;
    for(const [key,value] of settings)assert.equal(imported.get(key),value,`Imported ${key}`);
    await phone.getByRole('button',{name:'Windows',exact:true}).tap();
    assert.equal(await phone.getByLabel('Height (cm)',{exact:true}).inputValue(),'180');
    assert.equal(await phone.locator('.editPanel').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
    await phone.getByRole('button',{name:'Frosted'}).tap();
    assert.match(new URL(phone.url()).searchParams.get('furniture'),/frosted/);
    await phone.getByRole('button',{name:'My plans'}).tap();
    await phone.getByLabel('Plan name').fill('Unavailable');
    await phone.getByRole('button',{name:'Save plan',exact:true}).tap();
    await phone.locator('.planError').waitFor();
    const [backup]=await Promise.all([phone.waitForEvent('download'),phone.getByRole('button',{name:'Export JSON'}).tap()]);
    assert.match(await readFile(await backup.path(),'utf8'),/frosted/);
  }finally{await ctx.close();}
}
