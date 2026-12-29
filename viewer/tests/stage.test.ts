import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry,BufferGeometry,DirectionalLight,DoubleSide,Float32BufferAttribute,Frustum,Group,Matrix4,Mesh,MeshPhysicalMaterial,MeshStandardMaterial,PerspectiveCamera,PointLight,RectAreaLight,Scene,ShaderLib,SphereGeometry,SpotLight,Texture,Vector3,type Camera,type Object3D,type WebGLRenderer } from 'three';
import { buildLevel } from '../src/architecture';
import { positionDoors } from '../src/doors';
import { separateGlass } from '../src/glassLayer';
import { byId } from '../src/levels';
import { Lamps } from '../src/leanLights';
import { coat } from '../src/paint';
import { live,Stage,weld } from '../src/stage';
import { near,testPalette } from './geometry';

const corner=(g:BufferGeometry,i:number)=>{const {position:p,normal:n,uv:u}=g.attributes;return [p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),u.getX(i),u.getY(i)];};
const triangles=(g:BufferGeometry)=>(g.index?.count??g.attributes.position.count)/3;
/** A graphics card that accepts everything and does nothing. */
const card=new Proxy({},{get:()=>()=>null});
/** What the renderer does before it collects the objects of a frame. */
function look(stage:Stage,camera:Camera,shadows=false){
  stage.sync();camera.updateMatrixWorld();
  const renderer={shadowMap:{needsUpdate:shadows},info:{render:{frame:1}},getContext:()=>card} as unknown as WebGLRenderer;
  stage.scene.onBeforeRender(renderer,stage.scene,camera,null as never,null as never,null as never);
  return stage.size.drawn;
}
/** A camera that sees the whole plot. */
function above(){
  const c=new PerspectiveCamera(60,1,.1,400);
  c.position.set(6,90,-10);c.lookAt(6,0,-10.01);
  return c;
}
function count(root:Object3D,wanted:(m:Mesh)=>boolean=()=>true){
  let n=0;
  root.traverseVisible(o=>{if(o instanceof Mesh&&wanted(o))n+=triangles(o.geometry);});
  return n;
}

test('welding shares equal corners and keeps every triangle exactly',()=>{
  for(const source of [new BoxGeometry(1,2,3),new SphereGeometry(1,24,16)]){
    const loose=source.toNonIndexed(),w=weld(loose),n=loose.attributes.position.count;
    assert.equal(w.index.length,n);
    assert.ok(w.position.length/3<n*.75,`${w.position.length/3} of ${n} corners`);
    const again=new BufferGeometry();
    again.setAttribute('position',new Float32BufferAttribute(w.position,3));again.setAttribute('normal',new Float32BufferAttribute(w.normal,3));again.setAttribute('uv',new Float32BufferAttribute(w.uv,2));
    for(let i=0;i<n;i++)assert.deepEqual(corner(again,w.index[i]),corner(loose,i));
    assert.equal(weld(loose),w,'the result is kept');
    loose.attributes.position.setX(0,9);loose.attributes.position.needsUpdate=true;
    assert.notEqual(weld(loose),w,'a changed geometry is welded again');
  }
});

test('the stage draws the whole visible house with one mesh per finish',()=>{
  const model=new Scene(),level=buildLevel(byId.G,testPalette());
  model.add(level.group,new DirectionalLight());separateGlass(model);
  const stage=new Stage(model),drawn=look(stage,above()),visible=count(model);
  // Parts smaller than a pixel may be missing from that far away.
  stage.detail=0;
  assert.equal(look(stage,above()),visible);
  assert.ok(drawn<=visible&&drawn>visible*.5);
  const finishes=new Set<unknown>();
  let parts=0;
  model.traverseVisible(o=>{if(o instanceof Mesh){finishes.add(o.material);parts++;}});
  const meshes=stage.scene.children.filter(o=>o instanceof Mesh);
  assert.ok(parts>300&&meshes.length<=finishes.size*2+2,`${parts} parts became ${meshes.length} meshes for ${finishes.size} finishes`);
  assert.ok(stage.scene.children.some(o=>o instanceof DirectionalLight),'lights stay in the picture');
  // Hidden parts wait. Showing them does not disturb the others.
  assert.ok(stage.size.waiting>0);
  while(stage.warm(5));
  assert.equal(stage.size.waiting,0);
  assert.equal(look(stage,above()),visible);
  level.furniture.visible=false;stage.invalidate();
  assert.equal(look(stage,above()),count(model));
  level.furniture.visible=true;stage.invalidate();
  assert.equal(look(stage,above()),visible);
});

test('only parts in view are listed, and none of them is missing',()=>{
  const model=new Scene(),level=buildLevel(byId.G,testPalette());
  model.add(level.group);separateGlass(model);model.updateMatrixWorld(true);
  const stage=new Stage(model);stage.detail=0;
  for(const [x,z,turn] of [[6,-11,0],[3,-4,1.9],[11,-14,-2.4]]){
    const camera=new PerspectiveCamera(70,1.8,.04,176);
    camera.position.set(x,1.5,z);camera.rotation.y=turn;camera.updateMatrixWorld();
    const drawn=look(stage,camera),frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let inside=0;
    const v=new Vector3();
    model.traverseVisible(o=>{
      if(!(o instanceof Mesh))return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++)if(frustum.containsPoint(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld))){inside+=triangles(o.geometry);break;}
    });
    assert.ok(drawn>=inside&&drawn<count(model)*.95,`${drawn} drawn, ${inside} certainly in view, ${count(model)} in the house`);
  }
});

test('a door that swings, a new finish and a removed part reach the picture',()=>{
  const model=new Scene(),level=buildLevel(byId.G,testPalette());
  model.add(level.group);separateGlass(model);
  const stage=new Stage(model);stage.detail=0;
  const eye=above(),before=look(stage,eye);
  const spread=()=>{let x=-Infinity;for(const o of stage.scene.children)if(o instanceof Mesh){const a=o.geometry.attributes.position?.array;if(a)for(let i=0;i<a.length;i+=3)x=Math.max(x,a[i]);}return x;};
  const doors=level.doors.filter(d=>d.kind!=='entrance'),{axis,center,line}=doors[0],moved:Object3D[]=[];
  assert.ok(positionDoors([doors[0]],true,axis==='x'?center:line,axis==='x'?line:center,undefined,moved));
  assert.equal(moved.length,doors[0].pivots.length);
  // Push it far away to recognise it in the shared buffers.
  moved[0].position.x+=500;
  stage.moved(...moved);
  assert.ok(spread()>450,'the leaf moves without a new list');
  moved[0].position.x-=500;stage.moved(...moved);
  assert.ok(spread()<100);

  const wall=level.full.children.find(o=>o instanceof Mesh) as Mesh,lots=stage.size.lots;
  wall.material=new MeshStandardMaterial({side:DoubleSide});stage.invalidate();
  assert.equal(look(stage,eye),before);assert.equal(stage.size.lots,lots+1);
  const {parts}=stage.size;
  wall.removeFromParent();stage.invalidate();
  assert.equal(look(stage,eye),before-triangles(wall.geometry));
  assert.equal(stage.size.parts,parts-1);assert.equal(stage.size.lots,lots,'an unused finish is dropped');
});

test('moving figures and swaying plants keep their own meshes, and a pool reflection leaves out the rooms',()=>{
  const model=new Scene(),box=()=>new Mesh(new BoxGeometry(1,1,1),new MeshStandardMaterial());
  const visitor=new Group(),room=new Group(),plant=box(),house=box(),sofa=box();
  visitor.add(box());plant.material.userData.sways=true;room.userData.indoors=true;room.add(sofa);
  model.add(live(visitor),plant,house,room);
  const stage=new Stage(model),eye=new PerspectiveCamera(60,1,.1,100);
  eye.position.z=8;
  assert.equal(look(stage,eye),24);
  assert.ok(stage.scene.children.includes(visitor)&&stage.scene.children.includes(plant));
  assert.ok(![house,sofa].some(o=>stage.scene.children.includes(o)));
  stage.outdoors=true;assert.equal(look(stage,eye),12);
  stage.outdoors=false;assert.equal(look(stage,eye),24);
  stage.dispose();assert.equal(stage.scene.children.length,0);
});

test('plain finishes share one draw call and keep their own colour and gloss',()=>{
  const model=new Scene(),at=(material:MeshStandardMaterial,x:number)=>{const o=new Mesh(new BoxGeometry(1,1,1),material);o.position.x=x;model.add(o);return o;};
  const red=new MeshStandardMaterial({color:0xc03020,roughness:.31,metalness:.8}),wall=new MeshPhysicalMaterial({color:0xf4f1ea,clearcoat:.2}),blue=new MeshStandardMaterial({color:0x102a60});
  at(red,0);const chair=at(blue,3);at(wall,6);at(new MeshStandardMaterial({emissive:0xffffff}),9);at(new MeshStandardMaterial({transparent:true,opacity:.3}),12);
  const stage=new Stage(model),eye=new PerspectiveCamera(70,2,.1,100);
  eye.position.set(6,0,14);
  assert.equal(look(stage,eye),60);
  // Red with blue. The coated wall, the lamp and the glass are different materials.
  assert.equal(stage.size.lots,4);
  /** The finish of the box around this place, read back from the shared buffers. */
  const finish=(x:number)=>{
    const {position:p,paint}=(stage.scene.children.find(o=>o instanceof Mesh) as Mesh).geometry.attributes,found=new Set<string>();
    for(let i=0;i<stage.size.vertices;i++)if(Math.abs(p.getX(i)-x)<=.5001){
      const gloss=Math.round(paint.getW(i)*65535);
      found.add([paint.getX(i),paint.getY(i),paint.getZ(i),Math.floor(gloss/64)/1023,gloss%64/63].map(v=>v.toFixed(3)).join());
    }
    assert.equal(found.size,1,'one finish for the whole box');
    return [...found][0].split(',').map(Number);
  };
  const same=(x:number,{color:{r,g,b},roughness,metalness}:MeshStandardMaterial)=>[r,g,b,roughness,metalness].forEach((v,i)=>near(finish(x)[i],v,.009));
  same(0,red);same(3,blue);same(6,wall);
  const {vertices}=stage.size;
  blue.color.set(0x88cc44);blue.roughness=.2;stage.invalidate();
  assert.equal(look(stage,eye),60);same(3,blue);same(0,red);
  // A pattern needs a draw call of its own. The chair keeps its place in the buffers all the same.
  chair.material=new MeshStandardMaterial({color:0xffffff,map:new Texture()});stage.invalidate();
  assert.equal(look(stage,eye),60);assert.equal(stage.size.lots,5);same(3,chair.material);
  chair.material=red;stage.invalidate();
  assert.equal(look(stage,eye),60);assert.equal(stage.size.lots,4);same(3,red);
  assert.equal(stage.size.vertices,vertices);
});

test('a shared finish follows the reflections of the room it stands in',()=>{
  const model=new Scene(),lacquer=new MeshStandardMaterial(),plaster=new MeshStandardMaterial(),room=new Texture();
  lacquer.userData.reflectsRoom=true;
  model.add(new Mesh(new BoxGeometry(1,1,1),lacquer),new Mesh(new BoxGeometry(2,1,1),plaster));
  const stage=new Stage(model),eye=new PerspectiveCamera(60,1,.1,100),worn=()=>stage.scene.children.flatMap(o=>o instanceof Mesh&&o.material instanceof MeshStandardMaterial?[o.material.envMap]:[]);
  eye.position.z=8;look(stage,eye);
  assert.deepEqual(worn(),[null,null]);
  // The probe changes its finishes in the middle of a frame, without a word to the stage.
  lacquer.envMap=room;look(stage,eye);
  assert.deepEqual(new Set(worn()),new Set([room,null]));
});

test('the shared coat fits the surface shader of the renderer',()=>{
  for(const [material,shader] of [[new MeshStandardMaterial(),ShaderLib.standard],[new MeshPhysicalMaterial(),ShaderLib.physical]] as const){
    material.userData.loop=material;
    const shared=coat(material),{vertexShader,fragmentShader}=shader,patched={vertexShader,fragmentShader,uniforms:{}};
    shared.onBeforeCompile(patched as never,undefined as never);
    for(const word of ['vPaint','vGloss'])assert.ok(patched.vertexShader.includes(word)&&patched.fragmentShader.includes(word));
    assert.notEqual(shared.customProgramCacheKey(),material.customProgramCacheKey());
    assert.equal(material.userData.loop,material,'the notes on the original stay');
  }
});

test('only the lamps that shine into the view are sent, as the camera sees them',()=>{
  const eye=new PerspectiveCamera(60,1,.1,50),group=new Group(),off=new Group();
  eye.position.set(1,2,3);eye.rotation.y=.4;eye.updateMatrixWorld();
  const ahead=(d:number,x=0,y=0)=>new Vector3(x,y,-d).applyMatrix4(eye.matrixWorld),seen=(v:Vector3)=>v.clone().applyMatrix4(eye.matrixWorldInverse).toArray();
  const lamp=(o:PointLight|SpotLight|RectAreaLight,v:Vector3,into=group)=>{o.position.copy(v);into.add(o);return o;};
  const strip=lamp(new RectAreaLight(0x40ff40,3,2,.5),ahead(6,1)) as RectAreaLight,spot=lamp(new SpotLight(0xff8000,4,6,.7,.4,2),ahead(5,-1,1)) as SpotLight,bulb=lamp(new PointLight(0xffffff,2,4,1.5),ahead(4));
  spot.target.position.copy(ahead(5,-1,-2));group.add(spot.target);strip.rotation.set(.3,.8,0);
  lamp(new PointLight(0xffffff,0,4),ahead(4));lamp(new PointLight(0,2,4),ahead(4));lamp(new PointLight(0xffffff,2,4),ahead(-9));lamp(new PointLight(0xffffff,2,4),ahead(4),off);
  off.visible=false;group.add(off);group.updateMatrixWorld(true);
  const lamps=new Lamps(),view=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  lamps.watch([group]);
  assert.equal(lamps.pack(eye,view),2*4+4*4+4*4);
  assert.deepEqual([...lamps.lit],[1,1,1,0]);
  const is=(from:number,wanted:number[])=>wanted.forEach((v,i)=>near(lamps.values[from+i],v,1e-5));
  is(0,[...seen(bulb.position),4,2,2,2,1.5]);
  is(8,[...seen(spot.position),6,spot.color.r*4,spot.color.g*4,spot.color.b*4,2,0,1,0,Math.cos(.7),Math.cos(.7*.6)]);
  is(24,[strip.color.r*3,strip.color.g*3,strip.color.b*3,0,...seen(strip.position),0]);
  // Half the width and half the height of the strip, turned with it.
  const across=new Vector3(1,0,0).transformDirection(strip.matrixWorld).transformDirection(eye.matrixWorldInverse),up=new Vector3(0,.25,0).applyQuaternion(strip.quaternion).transformDirection(eye.matrixWorldInverse).multiplyScalar(.25);
  is(32,[...across.toArray(),0,...up.toArray()]);
});
