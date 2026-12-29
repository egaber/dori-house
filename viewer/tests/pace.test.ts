import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace } from '../src/pace';

interface Computer {
  /** Graphics time of a full-size frame, and the part of it that each step of relief saves. */
  gpu:(frame:number)=>number;relief?:number;
  /** Time the page itself needs, the refresh interval of the screen, and whether the card can tell its own time. */
  cpu?:number;screen?:number;timer?:boolean;
}
/** A walk on an imaginary computer. A frame that is not ready in time waits for the next refresh of the screen. */
function walk(pace:Pace,frames:number,{gpu,relief=.12,cpu=4,screen=1000/60,timer=true}:Computer){
  let late=0,sum=0;
  const shares:number[]=[];
  pace.rest();
  for(let i=0;i<frames;i++){
    const load=gpu(i)*(.35+.65*pace.share**2)*(1-relief*pace.ease),interval=Math.ceil(Math.max(load,cpu)/screen)*screen;
    if(interval>1000/60+4)late++;
    sum+=interval;shares.push(pace.share);
    pace.frame(interval,timer?load:undefined,cpu);
  }
  return {late,fps:frames/sum*1000,share:shares.at(-1)!,least:Math.min(...shares),ease:pace.ease};
}

test('a strong graphics card soon draws every pixel, and nothing is given up',()=>{
  const {late,share,ease}=walk(new Pace(),1500,{gpu:()=>5});
  assert.equal(late,0);assert.equal(share,1);assert.equal(ease,0);
});

test('a card that is too slow for full size gets smaller frames within two seconds and keeps time from then on',()=>{
  for(const timer of [true,false])for(const full of [22,30,38]){
    const pace=new Pace(),first=walk(pace,70,{gpu:()=>full,timer}),after=walk(pace,1200,{gpu:()=>full,timer});
    assert.ok(first.late<(timer?45:60),`${full} ms, timer ${timer}: ${first.late} late frames at the start`);
    assert.ok(after.late<1200*.03,`${full} ms, timer ${timer}: ${after.late} of 1200 frames are late at ${after.share}`);
    assert.ok(after.share<.95&&after.share>=.45,`${full} ms: share ${after.share}`);
  }
});

test('a very slow card gives up reflections and detail too',()=>{
  const pace=new Pace(),{share,ease}=walk(pace,900,{gpu:()=>60});
  assert.equal(share,.45);assert.equal(ease,2);
});

test('one hiccup does not change the picture',()=>{
  const pace=new Pace();
  walk(pace,400,{gpu:()=>12});
  const before=pace.share;
  pace.frame(120,12,4);
  assert.equal(pace.share,before);
  assert.ok(walk(pace,120,{gpu:()=>12}).least>=before*.99);
});

test('a browser that saves the battery at 30 frames a second is not mistaken for a slow card',()=>{
  const {share,ease,fps}=walk(new Pace(),900,{gpu:()=>9,screen:1000/30});
  assert.ok(fps<31);assert.equal(ease,0);
  assert.ok(share>.6,`share ${share}`);
  // Without the card's own time it takes longer to find out, but the picture comes back.
  const blind=new Pace();
  walk(blind,2400,{gpu:()=>9,screen:1000/30,timer:false});
  const later=walk(blind,6000,{gpu:()=>9,screen:1000/30,timer:false});
  assert.ok(later.share>.6&&later.ease===0,`share ${later.share}, ease ${later.ease}`);
});

test('the picture recovers after another program has kept the card busy',()=>{
  const pace=new Pace();
  const busy=walk(pace,300,{gpu:()=>70});
  assert.ok(busy.share<.5);
  const free=walk(pace,6000,{gpu:()=>8});
  assert.ok(free.share>.75,`share ${free.share}`);assert.equal(free.ease,0);
  assert.ok(free.late<20,`${free.late} late frames`);
});

test('fast rendering keeps to its own limits',()=>{
  const pace=new Pace();
  pace.limit({least:.4,most:.7});
  assert.equal(walk(pace,1200,{gpu:()=>4}).share,.7);
  assert.equal(walk(pace,1200,{gpu:()=>90}).share,.4);
  assert.ok(pace.full>0,'the full-size time is known after a walk');
});

test('a picture at rest gives a first estimate, and only a walk changes it',()=>{
  const pace=new Pace();
  assert.equal(pace.full,0);
  pace.guess(8);
  const first=pace.full;
  assert.ok(first>8,'a full frame takes longer than a smaller one');
  // Two snapshots of one view get the same number of samples.
  pace.guess(30);assert.equal(pace.full,first);
  for(let i=0;i<30;i++)pace.frame(16.7,4);
  assert.ok(pace.full<first);
});
