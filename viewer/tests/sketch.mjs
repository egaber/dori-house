import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function checkSketch(page,{url,loadTimeout,renders,different,mobile=false}){
  const press=loc=>mobile?loc.tap():loc.click();
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
  const choose=(name,scope)=>press(button(name,scope));
  const saved=(key,value)=>page.waitForURL(u=>u.searchParams.get(key)===value,{timeout:loadTimeout});
  const ready=()=>page.locator('main[data-ready=yes]').waitFor({timeout:loadTimeout});
  const setting=key=>new URL(page.url()).searchParams.get(key);
  const current=page.locator('#viewpoint'),option=page.getByLabel('Plan option');
  const fits=async loc=>assert.ok(await loc.evaluate(e=>e.scrollWidth<=e.clientWidth+1),`Horizontal overflow in ${loc}`);
  const shot=name=>renders(page,`sketch-${name}${mobile?'-phone':''}`);
  const output=!mobile&&process.env.DORI_STUDY_PNG;
  const exportView=async name=>{
    if(!output)return;
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const [png]=await Promise.all([page.waitForEvent('download',{timeout:120000}),choose('Save image')]);
    await png.saveAs(join(output,`Dori-Entry-${name}.png`));
  };
  if(output){
    await mkdir(output,{recursive:true});
    await page.setViewportSize({width:1280,height:900});
  }
  const shared='&tvWall=concrete&worktop=marble&entryDepth=40&entryBench=after&light=late&doorLeaf=half&doorHeight=300&doorStyle=rustic&doorHalf=56&doorWidth=102&glazing=gap10';
  await page.goto(url+'?plan=east&eastCabinets=on&worktopWindow=498'+shared+`&clawpilotTheme=${mobile?'dark':'light'}`,{timeout:loadTimeout});
  await ready();
  assert.match(await option.locator('option[value=sketch]').textContent(),/North · Recessed entry/);
  await option.selectOption('sketch');await saved('plan','sketch');await ready();
  assert.equal(setting('worktopWindow'),null);assert.equal(setting('eastCabinets'),null);
  assert.equal(setting('doorWidth'),'102');assert.equal(setting('worktop'),'marble');
  assert.equal(await page.locator('html').getAttribute('data-theme'),mobile?'dark':'light');
  const stops={approach:'North approach',threshold:'Front door view',lounge:'Garden living',table:'Table for eight',
    kitchen:'Garden kitchen',south:'South dining',stair:'West stair wall'};
  let previous;
  for(const [key,name] of Object.entries(stops)){
    await current.selectOption(name);await saved('view',key);assert.equal(await current.inputValue(),name);
    if(mobile&&key!=='approach'&&key!=='threshold')continue;
    const frame=await shot(key);
    if(previous)assert.ok(different(previous,frame)>100,`No new view at ${name}`);
    previous=frame;await exportView(key);
  }
  await page.reload({timeout:loadTimeout});await ready();
  assert.equal(await current.inputValue(),stops.stair);
  if(output)for(const [key,name] of Object.entries({door:'Entrance door',inside:'Oak staircase',bedroom:'Enclosed bedroom',storage:'Welcome bench'})){
    await current.selectOption(name);await exportView(key);
  }
  await current.selectOption(stops.threshold);
  await choose('Floor plan');
  const dialog=page.getByRole('dialog'),plan=dialog.locator('.planDrawing');
  const rows=label=>dialog.getByRole('table',{name:label}).locator('tbody tr')
    .evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
  assert.deepEqual(await rows('Gross areas'),[['South','71.81','71.81','0.00'],['North','94.54','94.54','0.00'],['Both','166.36','166.36','0.00']]);
  assert.deepEqual(await rows('Clear floor areas'),[['South','57.97','58.28','+0.31'],['North','77.25','77.72','+0.47'],['Both','135.22','136.00','+0.78']]);
  assert.equal(await plan.locator('[data-entry-paving]').count(),1);
  assert.equal(await plan.locator('[data-island=oak] [data-stool]').count(),3);
  assert.equal(await plan.locator('[data-island=pine] [data-stool]').count(),6);
  assert.equal(await plan.locator('[data-south-dining=entry]').count(),1);
  assert.equal(await plan.locator('[data-north-dining="8"]').count(),1);
  assert.equal(await plan.locator('[data-kitchen-glass],[data-shoe-bench],[data-door=concealed]').count(),0);
  assert.match(await plan.locator('[data-front-door] title').textContent(),/Rustic · 102 \+ 56 × 300 cm/);
  await choose('Compare footprints',dialog);
  assert.equal(await plan.locator('[data-area-exchange] rect').count(),5);
  await fits(dialog.locator('.areaComparison'));await fits(dialog);
  await choose('Plan evidence',dialog);await choose('0.74 m party wall shift',dialog);
  const ruler=plan.locator('.measureLine line');
  assert.ok(Math.abs(await ruler.evaluate(l=>l.getTotalLength())-.74)<1e-5);
  await choose('19 Nov reference',dialog);await dialog.locator('.sheetImage').waitFor();
  await choose('Interactive model',dialog);await choose('Explore',dialog);
  await choose('West window',dialog);await saved('southDining','west');
  await choose('Entry bay',dialog);await saved('southDining',null);
  await choose('Close dialog');
  await choose('Entry');
  const entry=page.locator('#entry-options');
  await choose('Oak cubbies',entry);await saved('entryEnd','oak');await fits(entry);
  await choose('White cabinet',entry);await choose('Front door',entry);
  assert.equal(await entry.getByLabel('Door width',{exact:true}).inputValue(),'102');
  assert.equal(await entry.getByLabel('Half leaf width',{exact:true}).inputValue(),'56');
  assert.match(await entry.locator('.doorLimit').textContent(),/169 cm/);
  await choose('Close entry options');
  await current.selectOption(stops.kitchen);
  await choose('Kitchen');
  const kitchen=page.locator('#kitchen-panel');
  const worktop=kitchen.getByRole('slider',{name:'Worktop window width',exact:true});
  assert.equal(await worktop.count(),0);
  if(mobile)await choose('Move stools',kitchen);
  assert.equal(await kitchen.locator('.stoolMap button').count(),3);
  await choose('All 3',kitchen);await kitchen.getByLabel('Stool pull-out').fill('22');
  await saved('stools','22,22,22,0,0,0');await fits(kitchen);await choose('Close kitchen options');
  await choose('Dining');
  const dining=page.locator('#dining-options');
  assert.match(await dining.locator('.kitchenTitle').textContent(),/8 chairs/);
  assert.equal(await button('4 chairs',dining).count(),0);
  await choose('5 cm',dining);await choose('Move toward the living room 5 cm',dining);
  await saved('northTable','2.47,14.48');await fits(dining);
  await choose('Reset table position',dining);await saved('northTable',null);await choose('Close dining options');
  await current.selectOption(stops.stair);await choose('Stairs');
  const stairs=page.locator('#stair-options'),west=stairs.getByRole('switch',{name:'West stair wall'});
  const closed=await shot('closed');await press(west);await saved('westWall','off');
  assert.ok(different(closed,await shot('open'))>20);
  await choose('Steel & oak',stairs);await choose('Glass',stairs);await choose('Close stair options');
  await choose('Floor plan');assert.equal(await plan.locator('[data-west-rail]').count(),1);
  assert.deepEqual((await rows('Clear floor areas'))[1],['North','77.58','77.92','+0.34']);
  await choose('Close dialog');
  for(const [id,name] of [['B','Basement'],['F','First floor'],['A','Attic'],['G','Ground floor']]){
    await choose(`Go to ${name}`);
    await page.locator(`main[data-floor=${id}]`).waitFor();
    if(!mobile)await shot(id);
  }
  await option.selectOption('east');await saved('plan','east');await ready();
  for(const key of ['northSeats','southDining','stools','northTable'])assert.equal(setting(key),null);
  assert.equal(setting('worktop'),'marble');assert.equal(setting('doorHalf'),'56');
  await choose('Kitchen');
  assert.equal(await worktop.inputValue(),'244');
}
