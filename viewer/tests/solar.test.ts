import assert from 'node:assert/strict';
import test from 'node:test';
import { mapBearing,sunAt } from '../src/solar';

function sun(date:string,minute:number,bearing=mapBearing){
  const position=sunAt({date,minute,bearing});
  assert.ok(position,`${date} at minute ${minute}`);
  return position;
}

test('Ra’anana daylight times and solar noon track both solstices and equinoxes',()=>{
  // Local times and noon altitudes from timeanddate.com/sun/israel/raanana (2026).
  for(const [date,rise,noon,set,altitude] of [
    ['2026-03-20',344,707,1071,57.7],['2026-06-21',334,762,1190,81.3],
    ['2026-09-22',388,753,1117,58.1],['2026-12-21',397,698,999,34.4],
  ] as const){
    const s=sun(date,noon);
    assert.ok(Math.abs(s.sunrise-rise)<=2&&Math.abs(s.noon-noon)<=2&&Math.abs(s.sunset-set)<=2,date);
    assert.ok(Math.abs(s.elevation-altitude)<.2,date);
    assert.ok(Math.abs(s.azimuth-180)<2,date);
  }
});

test('the sun moves east to west and a southerly sun casts a shadow toward garden −Z',()=>{
  const morning=sun('2026-06-21',540),evening=sun('2026-06-21',960);
  assert.ok(morning.direction.x>.7&&evening.direction.x<-.65);
  const south=sun('2026-12-21',699,0),turned=sun(south.date,south.minute,14);
  assert.ok(Math.abs(south.direction.x)<.01&&south.direction.z>.8);
  assert.ok(turned.direction.x>.19&&turned.direction.x<.21&&turned.direction.z>.79);
  assert.equal(south.azimuth,turned.azimuth);
  assert.equal(south.direction.y,turned.direction.y);
  const midnight=sun('2026-06-21',0);
  assert.ok(midnight.elevation<0&&midnight.sky==='night');
});

test('Israel civil time skips the spring gap and uses standard time for the repeated hour',()=>{
  const date='2026-03-27';
  assert.equal(sun(date,119).offset,2);
  assert.equal(sunAt({date,minute:150,bearing:0}),null);
  assert.equal(sun(date,180).offset,3);
  assert.ok(Math.abs(sun(date,119).elevation-sun(date,180).elevation)<.3);
  assert.equal(sun('2026-10-25',75).offset,2);
});
