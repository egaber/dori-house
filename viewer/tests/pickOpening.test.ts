import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ray,Vector3 } from 'three';
import { pickOpening } from '../src/furnitureDrag';
import { H,V,win,type Level } from '../src/plan';

test('architectural picking honors offsets, high sills, deleted panes and closer walls',()=>{
  const floor={offset:[2,4],ffl:3} as Level;
  const key='F:F01',gap=win('F01',2,1,1,1.2),wall=H(5,0,6,.2,[gap]);
  const targets=[{key,wall,gap,deleted:false}];
  const from=(z:number)=>new Ray(new Vector3(4.5,z,-13),new Vector3(0,0,1));
  assert.equal(pickOpening(from(4.5),floor,targets,false)?.key,key);
  assert.equal(pickOpening(from(4.5),floor,targets,false,2),undefined);
  assert.equal(pickOpening(from(3.4),floor,targets,false),undefined);
  assert.equal(pickOpening(from(3.4),floor,targets,true)?.key,key);
  assert.equal(pickOpening(from(4.5),floor,[{...targets[0],deleted:true}],false),undefined);
  const side=new Ray(new Vector3(9,4.5,-6.5),new Vector3(-1,0,0));
  assert.equal(pickOpening(side,floor,[{...targets[0],wall:V(5,0,6,.2,[gap])}],false)?.axis,'x');
});
