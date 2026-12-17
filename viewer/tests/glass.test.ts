import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshPhysicalMaterial,RepeatWrapping } from 'three';
import { paneGlass,privacyGlass } from '../src/materials';

test('privacy glass scatters transmitted light and has metre-scaled horizontal refraction without changing clear panes',()=>{
  const p={windowGlass:new MeshPhysicalMaterial(),frosted:privacyGlass('frosted'),reeded:privacyGlass('reeded')};
  const ribs=paneGlass(p,'reeded'),milk=paneGlass(p,'frosted');
  assert.ok(ribs.transmission>.9&&ribs.thickness>0&&ribs.roughness>0);
  assert.ok(milk.roughness>ribs.roughness&&milk.transmission>0&&!milk.normalMap);
  const map=ribs.normalMap!;
  assert.equal(map.wrapS,RepeatWrapping);
  assert.equal(map.repeat.x,32);
  assert.equal(map.image.height,1);
  const bytes=map.image.data;
  assert.ok(bytes[0]<60&&bytes[bytes.length-4]>195);
  assert.equal(bytes[1],bytes[bytes.length-3]);
  assert.equal(paneGlass(p,'clear'),p.windowGlass);
  assert.equal(paneGlass(p).normalMap,null);
  map.dispose();for(const m of Object.values(p))m.dispose();
});
