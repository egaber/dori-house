import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3,Mesh,MeshBasicMaterial,MeshStandardMaterial,Texture,Vector3 } from 'three';
import { byId } from '../src/levels';
import { move,standing,walkLimits } from '../src/navigation';
import { initialDesign } from '../src/options';
import { bays,carRect,changeCar,defaultParking,onePerUnit,readParking,vehicles,writeParking } from '../src/parking';
import { capturePlan,exportJSON,importJSON } from '../src/planStore';
import { parkedVehicle } from '../src/street';
import { streetMaterials } from '../src/streetMaterials';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} should be ${b}`);

test('the four north-facing bodies and wheelbases are to scale, with tyres on the paving',()=>{
  const m=new MeshStandardMaterial();
  const materials=streetMaterials({plaster:m,grass:m,bark:m,shadow:new MeshBasicMaterial(),leaf:m,leafLight:m,leafDark:m,terracotta:m},
    {hedgeLeaves:new Texture(),treeLeaves:new Texture()},[]);
  for(const model of vehicles){
    const body=parkedVehicle(materials,model).getObjectByName(model.name)!;
    const size=new Box3().setFromObject(body,true).getSize(new Vector3());
    near(size.x,model.width);near(size.y,model.height);near(size.z,model.length);
    const tyres=body.children.find(o=>o instanceof Mesh&&o.material===materials.tyre);
    assert.ok(tyres instanceof Mesh);
    const points=tyres.geometry.getAttribute('position'),axles=[new Box3(),new Box3()];
    for(let i=0;i<points.count;i++){
      const p=new Vector3().fromBufferAttribute(points,i).applyMatrix4(tyres.matrixWorld);
      axles[p.z<0?0:1].expandByPoint(p);
    }
    for(const a of axles)near(a.min.y,0);
    near(axles[1].getCenter(new Vector3()).z-axles[0].getCenter(new Vector3()).z,model.wheelbase);
  }
});

test('movement stops at the divider, path, lane ends and the other car, including on restore and upsizing',()=>{
  let p=changeCar(defaultParking,0,{dx:100,dy:100});
  assert.deepEqual([p[0].dx,p[0].dy],[24,10]);
  near(carRect(0,p[0]).X,11.69);
  p=changeCar(p,0,{dx:-100,dy:-600});
  near(carRect(0,p[0]).x,9.29);
  assert.ok(carRect(0,p[0]).y>=carRect(2,p[2]).Y);
  p=changeCar(changeCar(p,2,{removed:true}),0,{dy:-600});
  assert.equal(p[0].dy,-510);
  p=changeCar(p,2,{removed:false});
  assert.ok(carRect(0,p[0]).y>=carRect(2,p[2]).Y);
  p=changeCar(p,2,{model:vehicles[0]});
  assert.ok(carRect(2,p[2]).y>=-5.76);
  near(carRect(0,p[0]).y,carRect(2,p[2]).Y);
  p=changeCar(changeCar(p,1,{removed:true}),3,{dx:-100,dy:600});
  assert.ok(p[3].dy>500&&carRect(3,p[3]).Y<=4.24&&carRect(3,p[3]).x>=12.79);
  p=changeCar(p,1,{removed:false});
  near(carRect(1,p[1]).y,carRect(3,p[3]).Y);
});

test('one per house prefers the selected car, keeps a single car and refills an empty lane',()=>{
  const single=onePerUnit(defaultParking,2);
  assert.deepEqual(single.map(c=>c.removed),[true,false,false,true]);
  const emptyNorth=changeCar(single,1,{removed:true});
  assert.deepEqual(onePerUnit(emptyNorth,0),single);
});

test('the walk from the street reaches both front doors and follows the current car footprints',()=>{
  const g=byId.G,start={id:g.id,h:g.ffl,x:12.24,y:-5.46};
  for(const route of [[[12.24,5.27],[8.67,5.27]],[[12.24,5.27],[14.05,5.27],[14.05,11.86],[11.33,11.86]]]){
    let p=start;
    for(const [x,y] of route){
      p=move(p,x-p.x,y-p.y);
      near(p.x,x);near(p.y,y);
    }
  }
  for(const {x,y} of bays)assert.ok(!standing(g,x,y));
  const single=onePerUnit(defaultParking,0);
  assert.ok(standing(g,10.49,-3.26,walkLimits({...initialDesign,parking:single})));
  const shifted=walkLimits({...initialDesign,parking:changeCar(single,0,{dy:-500})});
  assert.ok(!standing(g,10.49,-3.26,shifted));
  assert.ok(standing(g,10.49,2.40,shifted),'exposed lightwell grate');
  assert.ok(!standing(g,8.62,-5.43,shifted),'refuse enclosure');
});

test('saved Main designs round-trip moved, replaced and removed cars; invalid layouts are rejected',async()=>{
  const params=new URLSearchParams('plan=main&view=parking');
  const cars=changeCar(onePerUnit(defaultParking,3),3,{model:vehicles[2],dx:32,dy:301});
  writeParking(params,cars);
  const saved=await importJSON(exportJSON('Driveway',params));
  assert.deepEqual(readParking(saved.params.get('parking')),cars);
  assert.equal(saved.params.has('view'),false);
  assert.throws(()=>capturePlan(params,'placement'),{code:'invalid'});
  for(const bad of ['bad','unknown.0.0','tesla.25.0','tesla.0.-90']){
    params.set('parking',`${bad}_sportage.0.0_picanto.0.0_i20.0.0`);
    assert.throws(()=>capturePlan(params),{code:'invalid'});
  }
  writeParking(params,defaultParking);
  assert.equal(params.has('parking'),false);
  assert.deepEqual(readParking(capturePlan(params).get('parking')),defaultParking);
});
