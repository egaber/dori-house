import assert from 'node:assert/strict';
import { join } from 'node:path';

export async function checkFurniture(page,{output,loadTimeout,touch=false,fallback=false}){
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=name=>touch?button(name).tap():button(name).click();
  const state=async()=>(await page.locator('.pieceSize').getAttribute('data-pose')).split(',').map(Number);
  const status=()=>page.locator('.editStatus').textContent();
  const param=()=>new URL(page.url()).searchParams.get('furniture');
  const shot=async name=>{if(output)await page.screenshot({path:join(output,`furniture-${fallback?'fallback-':touch?'phone-':''}${name}.png`),timeout:120000});};
  const at=async(x,y)=>page.locator('[data-furniture-plane]').evaluate((g,[x,y])=>{
    const p=new DOMPoint(x,y).matrixTransform(g.getScreenCTM());return [p.x,p.y];
  },[x,y]);
  async function drag(a,b){
    if(touch){
      const session=await page.context().newCDPSession(page);
      const send=(type,p)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1],id:1}]:[]});
      await send('touchStart',a);await send('touchMove',b);await send('touchEnd');await session.detach();
    }else{
      await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...b,{steps:5});await page.mouse.up();
    }
  }
  await shot('start');
  await click('Furniture');await click('South');
  assert.deepEqual(await state(),[4.55,2.63,-90]);
  await shot('south');
  const view=page.locator('.editPlan');
  assert.ok(await view.isVisible());
  assert.equal(await page.locator('.editPanel').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'Panel must fit');
  await drag(await at(3.19,2.63),await at(2.39,2.63));
  const [x,y,a]=await state();
  assert.ok(Math.abs(x-2.33)<.04&&Math.abs(y-2.63)<.04&&a===90,`Unexpected coffee pose: ${x},${y},${a} (${await status()})`);
  await click('Rotate right 15 degrees');
  assert.equal((await state())[2],75);
  await shot('moved');
  if(touch){
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    assert.equal(await button('3D edit').isDisabled(),fallback);
    if(!fallback){
      await click('Zoom to piece');await click('3D edit');
      await page.locator('main[data-editor=model] .pieceEdge').first().waitFor({state:'attached'});
      assert.ok(!await page.locator('.viewport button.mini').isVisible(),'The PDF map must not cover the editor');
      const r=await page.locator('.scene').boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
      await drag([cx,cy],[cx+20,cy]);
      const moved=await state();
      assert.ok(moved[0]>x+.08&&moved[2]===75,`Unexpected 3D touch pose: ${moved} (${await status()})`);
      await click('Rotate left 15 degrees');assert.equal((await state())[2],90);
      await shot('3d');await click('2D plan');
      await click('Undo');assert.deepEqual(await state(),moved);
      await click('Undo');assert.deepEqual(await state(),[x,y,75]);
    }
    await click('Undo');await click('Undo');assert.deepEqual(await state(),[3.13,2.63,90]);
    await click('Done');return;
  }
  assert.match(param(),/coffee/);
  await page.keyboard.press('ArrowRight');
  assert.equal((await state())[0],Math.round(x*100+1)/100);
  await page.keyboard.press('Control+z');assert.deepEqual(await state(),[x,y,75]);
  await click('Redo');await click('Undo');
  await drag(await at(x,y),await at(4.55,2.63));
  assert.match(await status(),/Blocked/i);
  assert.deepEqual(await state(),[x,y,75]);
  await page.mouse.move(...await at(x,y));await page.mouse.down();await page.mouse.move(...await at(x+.3,y));
  await page.keyboard.press('Escape');await page.mouse.up();
  assert.deepEqual(await state(),[x,y,75]);
  await page.mouse.move(...await at(x,y));await page.mouse.down();
  await page.keyboard.press('Shift+r');await page.mouse.move(...await at(x+.16,y));await page.mouse.up();
  const turned=await state();
  assert.ok(turned[0]>x+.1&&turned[2]===90,'Turning during a drag must survive the next pointer move');
  await click('Undo');assert.deepEqual(await state(),[x,y,75],'A combined move and turn must undo in one step');
  await click('Original');assert.deepEqual(await state(),[3.13,2.63,90]);
  assert.ok(await button('Rotate right 15 degrees').isDisabled());
  await click('Layout A');await click('Copy to B');await click('Move right 5 cm');
  const b=await state();assert.ok(Math.abs(b[0]-x-.05)<.001);
  await click('Layout A');assert.deepEqual(await state(),[x,y,75]);
  await click('Layout B');assert.deepEqual(await state(),b);
  await click('Save A & B');assert.match(await status(),/saved in this browser/);
  await click('Reset layout');assert.deepEqual(await state(),[3.13,2.63,90]);
  await click('Restore saved');assert.deepEqual(await state(),b);
  await click('Zoom to piece');await click('3D edit');
  await page.locator('main[data-editor=model] .pieceEdge').first().waitFor({state:'attached'});
  await shot('3d');
  const canvas=page.locator('.scene'),box=await canvas.boundingBox();
  const center=[box.x+box.width/2,box.y+box.height/2];
  const image=await canvas.screenshot({timeout:120000});
  await drag(center,[center[0]+55,center[1]]);
  const c=await state();
  assert.ok(c[0]>b[0]+.08&&Math.abs(c[1]-b[1])<.1,`3D drag did not move the coffee table: ${c} (${await status()})`);
  assert.ok(!(await canvas.screenshot({timeout:120000})).equals(image),'3D pixels must change');
  await shot('3d-dragged');
  await click('2D plan');assert.deepEqual(await state(),c);
  await click('Fit area');await shot('matched-plan');
  const saved=param();assert.ok(saved);
  await click('Walk through');
  assert.equal(await page.inputValue('#viewpoint'),'Front living');
  await click('Floor plan');
  const marker=page.locator('dialog .pieceMark.coffee');
  assert.deepEqual((await marker.getAttribute('data-pose')).split(',').map(Number),c);
  await click('Arrange furniture');
  await page.getByLabel('Furniture floor').selectOption('A');
  await page.getByLabel('Furniture piece').selectOption({label:'Coffee table'});
  assert.deepEqual(await state(),[8.21,2.04,0]);
  await click('Move left 5 cm');assert.deepEqual(await state(),[8.16,2.04,0]);
  await click('Reset piece');assert.deepEqual(await state(),[8.21,2.04,0]);
  assert.equal(param(),saved);
  await click('Done');
  await page.reload({timeout:loadTimeout});
  await page.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  await click('Furniture');await click('South');
  await page.getByLabel('Furniture piece').selectOption({label:'South Coffee table'});
  assert.deepEqual(await state(),c);
  await click('Layout A');assert.deepEqual(await state(),[x,y,75]);
  await click('Reset layout');await click('Layout B');await click('Reset layout');
  await click('Layout A');assert.equal(param(),null);
  await click('North');
  await page.getByLabel('Furniture piece').selectOption({label:'North dining set'});
  await click('Move right 5 cm');await click('Rotate right 15 degrees');
  assert.deepEqual(await state(),[5.2,14.05,-15]);
  const before=param();
  await click('Done');await click('Dining');await click('View table');
  const dining=await canvas.boundingBox(),cx=dining.x+dining.width/2,cy=dining.y+dining.height/2;
  await drag([cx,cy],[cx+60,cy]);
  await page.waitForFunction(v=>new URL(location.href).searchParams.get('furniture')!==v,before);
  assert.equal(new URL(page.url()).searchParams.get('northTable'),null,'A custom drag must not move the preset');
  const row=param().split('~')[3].split(':');
  assert.equal(row[0],'G-northDining');assert.equal(row[3],'-15');
  await click('Close dining options');await click('Furniture');
  await page.getByLabel('Furniture piece').selectOption({label:'North dining set'});
  assert.deepEqual(await state(),[(515+Number(row[1]))/100,(1405+Number(row[2]))/100,-15]);
  await click('Original');assert.deepEqual(await state(),[5.15,14.05,0]);
  await click('Layout A');await click('Reset layout');await click('Done');
}
