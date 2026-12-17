// Run with node --import tsx tools/entrance-sheet.mjs <output folder>.
// One set of drawing primitives feeds the scale print and editable scene.
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

if(!process.argv[2])throw new Error('Specify an output folder for the entry drawing.');
const output=resolve(process.argv[2]);
const file=ext=>join(output,`Dori-Entry-Study.${ext}`);
await mkdir(output,{recursive:true});
const search='?plan=sketch&doorLeaf=half&doorWidth=102&doorHalf=56&doorHeight=300&entryDepth=40&entryBench=after';
globalThis.window={location:{search}};
const {byId:{G:g},eastReference}=await import('../src/levels.ts');
const {initialDesign:d}=await import('../src/options.ts');
const {groundAreas,balances,exchange,eastBay}=await import('../src/groundAreas.ts');
const {bay,party,room,landing,approach}=await import('../src/sketchStudy.ts');
const {stairs,landingGuards}=await import('../src/navigation.ts');
const {crossCore}=await import('../src/switchback.ts');
const {doorSpan,footprint,rect:R,wallRect,wallParts,placedPoint}=await import('../src/plan.ts');
const {frontEntrance,visibleWalls,islandSeats,wallFit,frontBody,islandLayout,hobZones}=await import('../src/gardenDesign.ts');
const {doorLeaves}=await import('../src/frontDoor.ts');
const {withEntry}=await import('../src/entry.ts');
const {withFurniture,partsOf,piecesFor}=await import('../src/furniture.ts');
const {chairRects}=await import('../src/northDining.ts');
delete globalThis.window;
const a=groundAreas(eastReference),b=groundAreas(g);
const ink='#273438',sub='#536365',faint='#a7b2ad',paper='#ffffff',north='#fbf8f2',south='#f2f6f3',
  wood='#e9e1d6',glass='#39747d',accent='#a22a48',green='#286c56',old='#797e81',paving='#f2efea',fine='#d7ddda',wet='#e5eeec';
const svg=[],elements=[],labels=[];
const round=n=>Math.round(n*1000)/1000;
const pairs=pts=>pts.map(([x,y])=>`${round(x)},${round(y)}`).join(' ');
function add(type,x,y,width,height,strokeColor,backgroundColor,strokeWidth,extra={}){
  const n=elements.length+1;
  elements.push({type,id:`dori-entry-${n}`,x,y,width,height,angle:0,strokeColor,backgroundColor,
    fillStyle:'solid',strokeWidth,strokeStyle:'solid',roughness:0,opacity:100,groupIds:[],frameId:null,
    roundness:null,seed:7773+n,version:1,versionNonce:3900+n,isDeleted:false,boundElements:null,
    updated:1,link:null,locked:false,...extra});
}
function box(x,y,w,h,fill='none',stroke='none',sw=2,angle=0,ellipse=false,container=false){
  const cx=x+w/2,cy=y+h/2;
  const shape=ellipse?`ellipse cx="${cx}" cy="${cy}" rx="${w/2}" ry="${h/2}"`:
    `rect x="${x}" y="${y}" width="${w}" height="${h}"`;
  svg.push(`<${shape} fill="${fill}" stroke="${stroke}" stroke-width="${sw}" transform="rotate(${angle} ${cx} ${cy})"/>`);
  if(stroke==='none'&&[north,south,paving,paper,wet].includes(fill))return;
  add(ellipse?'ellipse':'rectangle',x,y,w,h,stroke==='none'?'transparent':stroke,
    fill==='none'||container?'transparent':fill,sw,{angle:angle*Math.PI/180});
}
function line(pts,c=ink,w=2,dash=false){
  svg.push(`<polyline points="${pairs(pts)}" fill="none" stroke="${c}" stroke-width="${w}" ${dash?'stroke-dasharray="13 10"':''}/>`);
  const [[x,y]]=pts,span=i=>Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i]));
  add('line',x,y,span(0),span(1),c,'transparent',w,{points:pts.map(([u,v])=>[u-x,v-y]),
    strokeStyle:dash?'dashed':'solid',startBinding:null,endBinding:null,startArrowhead:null,endArrowhead:null,lastCommittedPoint:null});
}
function text(x,y,value,size=30,align='middle',weight=400,color=ink,angle=0,halo=false){
  const t=String(value),rtl=/[\u0590-\u05ff]/.test(t),anchor=rtl&&align!=='middle'?align==='end'?'start':'end':align;
  svg.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}"
    direction="${rtl?'rtl':'ltr'}" transform="rotate(${angle} ${x} ${y})" ${halo?'paint-order="stroke" stroke="white" stroke-width="10"':''}>${t.replaceAll('&','&amp;')}</text>`);
  add('text',x,y,1,size*2.5,'#000000','transparent',1,{text:t,originalText:t,fontFamily:2,fontSize:size,
    angle:angle*Math.PI/180,lineHeight:1.25,textAlign:align==='middle'?'center':align==='end'?'right':'left',
    verticalAlign:'top',containerId:null,autoResize:true});
  labels.push({el:elements.at(-1),x,y,align,size});
}
const rule=(x,X,y,c=fine,w=2)=>line([[x,y],[X,y]],c,w);
const he=(y,t,s=32,w=400,c=ink)=>text(4050,y,t,s,'end',w,c);
function arrow(pts,c=accent,w=4,dash=false){
  line(pts,c,w,dash);
  const [x,y]=pts.at(-1),[u,v]=pts.at(-2),theta=Math.atan2(y-v,x-u);
  const point=t=>[x-19*Math.cos(theta+t),y-19*Math.sin(theta+t)];
  line([point(.54),[x,y],point(-.54)],c,w);
}
const fmt=n=>n.toFixed(2);
const label=(x,y,t,size=27,color=ink)=>text(x,y+size*.34,t,size,'middle',600,color,0,true);
// Paper units are tenths of a millimetre. World X points right and Y points up.
const S=10000/75,px=x=>260+S*x,py=y=>2602-S*y,P=([x,y])=>[px(x),py(y)];
function slab(r,...args){box(px(r.x),py(r.Y),(r.X-r.x)*S,(r.Y-r.y)*S,...args);}
const tag=(x,y,t,s,c)=>label(px(x),py(y),t,s,c);
const path=(pts,...args)=>line(pts.map(P),...args);
function dim(a,b,pos,horiz=true){
  const A=horiz?px(a):py(a),B=horiz?px(b):py(b),pt=(u,v)=>horiz?[u,v]:[v,u];
  const mid=(A+B)/2;
  for(const n of [A,B])line([pt(n,pos),pt(mid+Math.sign(n-mid)*41,pos)],sub,1.9);
  for(const n of [A,B])line([pt(n-8,pos+8),pt(n+8,pos-8)],ink,2.8);
  const [x,y]=pt(mid,pos+9);
  text(x,y,fmt(Math.abs(a-b)),27,'middle',600,ink,horiz?0:-90,true);
}
function swing(w,hinge,r,hand,sign){
  const pt=a=>{
    const u=hinge+hand*r*Math.cos(a),v=w.line+sign*r*Math.sin(a);
    return w.axis==='x'?[u,v]:[v,u];
  };
  path([w.axis==='x'?[hinge,w.line]:[w.line,hinge],pt(Math.PI/2)],sub,4);
  path(Array.from({length:21},(_,j)=>pt(j*Math.PI/40)),sub,1.9);
}
function walls(){
  for(const w of visibleWalls(g,d.glazing,d)){
    for(const p of wallParts(w,g.clear))if(p.type==='wall'&&p.bottom===0)slab(p.bounds,ink);
    for(const gap of w.gaps){
      if(!gap.leaf){
        slab(wallRect(w,gap.at,gap.at+gap.w,.07),paper,glass,2.3);
        const bars=[gap.at,gap.at+gap.w];
        if(gap.slider){
          const {lo,hi}=gap.slider,count=Math.ceil((lo-gap.at)/1.6);
          for(let k=1;k<=count;k++)bars.push(gap.at+(lo-gap.at)*k/count);
          path([[lo,w.line-.076],[hi,w.line-.076]],glass,4);
        }else if(gap.w>=1.40){
          const count=gap.pass?1:Math.max(1,Math.floor(gap.w/1.26));
          for(let k=1;k<=count;k++)bars.push(gap.at+gap.w*(gap.pass?.46:k/(count+1)));
        }
        for(const at of bars)slab(wallRect(w,at-.015,at+.015,.13),glass);
      }else if(gap.id==='G11'){
        const front=frontEntrance(g,d),{main,half}=doorLeaves(gap,front.anchor,front.design);
        swing(w,main.hinge,main.width,main.hand,1);
        if(half)path([[half.hinge,w.line],[half.hinge+half.hand*half.width,w.line]],ink,6);
      }else if(gap.leaf==='entrance')swing(w,gap.at+.045,gap.w-.09,1,1);
      else {
        const {lo,hi}=doorSpan(gap);
        swing(w,lo,hi-lo,1,gap.swingSide);
      }
    }
  }
}
function furnish(i){
  const {k,w,d:depth,a}=i;
  const part=(x,y,u,v,fill=paper,stroke=sub,sw=2,ellipse=false,container=false)=>{
    const [X,Y]=placedPoint(i,x,y);
    box(px(X)-S*u/2,py(Y)-S*v/2,u*S,v*S,fill,stroke,sw,-a,ellipse,container);
  };
  const local=(pts,...args)=>path(pts.map(([x,y])=>placedPoint(i,x,y)),...args);
  const full=(fill,stroke,sw,ellipse)=>part(0,0,w,depth,fill,stroke,sw,ellipse,
    !['media','dining','desk','lamp','coffee','fridge'].includes(k));
  switch(k){
    case 'art': case 'rug':return;
    case 'sofa':case 'armchair':case 'entryArmchair':{
      full(paper,sub,2.8);
      const n=k==='sofa'?3:1,span=(w-.16)/n;
      for(let j=0;j<n;j++)part((j-(n-1)/2)*span,-.085,span-.025,depth-.22,paper,faint,1.8);
      part(0,depth/2-.09,w-.10,.12,wood,faint);return;
    }
    case 'dining':full(wood,sub,2.7,w===depth);return;
    case 'coffee':case 'lamp':full(paper,sub,2,true);return;
    case 'kitchen':case 'island':{
      full(wood,sub);
      const fit=k==='kitchen'?wallFit(i,i.fit!=='sink-niche'):null;
      if(fit&&i.fit!=='return')part(fit.sinkX,0,fit.sinkW,.39,paper,sub);
      if(i.integratedFridge)part(fit.l+.6,0,1.20,depth,paving,sub);
      const hob=fit?fit.hob:i.fit==='pine'?frontBody(i).hob:islandLayout(i).hob;
      if(hob){
        part(hob.x,hob.y,hob.w,hob.d,paper,sub,2,false,true);
        for(const z of hobZones(hob))part(z.x,z.y,2*z.rad,2*z.rad,'none',sub,1.5,true);
      }
      if(k==='island')for(const seat of islandSeats(i,d.stools))part(seat.x,seat.y,.39,.39,paper,sub,2,true);
      return;
    }
    case 'vanity':full(paper);part(0,0,w*.70,depth*.66,'none',glass,2,true);return;
    case 'toilet':part(0,-.04,w*.88,depth*.83,paper,sub,2,true);part(0,depth*.37,w*.95,.11,paper);return;
    case 'shower':
      full(paper,glass);
      for(const sign of [1,-1])local([[-w/2,sign*depth/2],[w/2,-sign*depth/2]],faint,1.6);
      part(0,0,.09,.09,paper,glass);return;
    case 'bed':
      full(paper);part(0,depth*.37,w*.74,.30,paving,faint);
      part(0,-.24,w-.04,depth-.54,paving,faint,1.3);return;
    case 'entryCloset':case 'closet':case 'fridge':case 'media':case 'desk':{
      full(k==='media'?sub:wood);
      const bays=Math.round(w/.58);
      if(k!=='desk'&&k!=='media')for(let j=1;j<bays;j++)part(-w/2+w*j/bays,0,.012,depth,sub,'none');
      if(k==='fridge')local([[-w/2,-depth/2],[w/2,depth/2]],sub,2);
      return;
    }
  }
}

rule(140,4060,260,ink,3);
box(142,108,14,104,accent);
text(192,149,'DORI HOUSE     /     G.08',42,'start',700,ink);
text(192,208,'A3     •     1 : 75     /     USE ACTUAL SIZE',27,'start',500,sub);
he(156,'כניסה שקועה לבית הצפוני',67,700);
he(218,'חלופה לפי הסקיצה  •  קומת הקרקע של שני הבתים  •  מידות במטרים',34,400,sub);
line([[2136,333],[2136,2730]],fine,2);
// Full ground plan
for(const r of g.floor)slab(r,north);
slab(R(0,0,6.25,party.main),south);slab(R(6.25,bay.front,party.turn,party.main),south);
slab(R(party.turn,bay.front,bay.east,party.lower),south);
for(const r of g.wet)slab(r,wet);
slab({...approach,y:0},paving);slab(landing,paving);
for(let y=.30;y<8;y+=.55)path([[10.08,y],[11.86,y]],fine,1.5);
// Cut through the switchback at ground level: the right-hand descent is
// shorter than the overhead flight. Leave the extra 50 cm of floor visible.
for(const s of stairs)for(const t of s.steps){
  if(s.lower==='G'&&(!s.guards||t.v[0]<=0)||s.upper==='G'&&s.guards&&t.v[0]>0)
    slab(t.r,paper,sub,1.8);
}
for(const r of landingGuards.G)slab(r,sub);
const island=footprint(g.items.find(i=>i.k==='island'&&i.row));
const toChairs=Math.min(...chairRects(d).map(r=>r.y))-island.Y;
const front=frontEntrance(g,d);
for(const {item} of withEntry(g,d,withFurniture(g,d)))if(item.y>0)furnish(item);
for(const p of piecesFor(g,d).filter(p=>p.item.k==='dining')){
  const [top,...seats]=partsOf(p.item,p.key,d);
  seats.forEach(furnish);furnish(top);
}
walls();
path([[0,party.main],[party.turn,party.main],[party.turn,party.lower],[bay.east,party.lower]],accent,6);
path([[party.turn,eastBay.lower],[eastBay.east,eastBay.lower]],old,3,true);
for(const [y,x] of [[12.42,6.99],[11.29,7.44]]){
  path([[x,y],[6.52,y]],sub,3);arrow([[5.38,y],[4.74,y]].map(P),sub,3);
}
arrow([[1.75,8.76],[5.87,8.76],[5.87,6.72]].map(P),sub,3);
tag(5.95,12.42,'למרתף',24);tag(5.95,11.29,'לקומה א׳',24);
tag(5.98,15.39,'בית צפוני',36);tag(2.42,14.57,'פינת אוכל',26);tag(2.42,14.29,'2.06 × 0.90',22);
tag(10.26,14.02,'סלון',26);tag(2.35,11.78,'מטבח',25);
tag(5.61,10.42,'רחצה',25);tag(8.92,7.56,'חדר',26);tag(8.92,7.23,`${fmt(room.X-room.x)} × ${fmt(room.Y-room.y)}`,24);
tag(3.06,8.76,'מדרגות דרומי',25);tag(3.26,6.11,'מטבח',26);tag(2.82,2.63,'סלון',26);
tag(7.14,4.92,'אוכל',24);tag(4.48,4.80,'בית דרומי',35);
tag(10.70,10.8,'מבואה',25);tag(11.03,.53,'מהחניה',27,accent);
arrow([[11.14,.86],[11.14,8.95],[10.55,9.57],[10.55,10.32],[8.12,10.32],[8.12,13.74]].map(P),accent,4,true);
arrow([[11.14,3.70],[8.10,3.70]].map(P),green,4,true);
tag(10.96,6.97,'לצפוני',29,accent);tag(10.71,4.16,'לדרומי',29,green);
tag(10.85,7.71,fmt(front.gap.w),24);
dim(.83,island.x,py(11.72));dim(10.03,island.y,px(2.28),false);
dim(bay.east,11.75,py(9.36));dim(room.Y+.25,crossCore.south,px(7.72),false);
dim(crossCore.west,crossCore.east,py(13.28));dim(crossCore.south,crossCore.north,px(3.82),false);
dim(0,11.97,366);
for(const x of [0,11.97])line([[px(x),343],[px(x),py(16.16)-12]],faint,1.7);
dim(0,16.16,164,false);
for(const y of [0,16.16])rule(140,245,py(y),faint);
for(const [u,v] of [[0,6.25],[6.25,bay.east],[bay.east,11.97]])dim(u,v,2689);
for(const x of [0,6.25,bay.east,11.97])line([[px(x),2617],[px(x),2710]],faint,1.7);
for(const [u,v] of [[0,bay.front],[bay.front,bay.cut],[bay.cut,bay.door],[bay.door,16.16]])dim(u,v,1982,false);
for(const y of [0,bay.front,bay.cut,bay.door,16.16])rule(1870,2010,py(y),faint);
text(1990,348,'N',31,'middle',700);arrow([[1990,425],[1990,365]],ink,4);
// Area table
he(381,'השוואת שטחים במ״ר',47,700);
const cols=[3860,3480,3210,2910,2630,2330];
['קומת קרקע','ברוטו 19.11','ברוטו מוצע','רצפה 19.11','רצפה מוצעת','שינוי ברצפה'].forEach((t,j)=>text(cols[j],478,t,30,'middle',600,sub));
rule(2215,4054,509,ink,2.2);
for(const [j,key] of ['south','north','total'].entries()){
  const y=582+j*111,delta=b.clear[key]-a.clear[key];
  const cells=[['בית דרומי','בית צפוני','שני הבתים'][j],fmt(a.gross[key]),fmt(b.gross[key]),fmt(a.clear[key]),fmt(b.clear[key]),'+'+fmt(delta)];
  cells.forEach((value,k)=>text(cols[k],y,value,38,'middle',k===5||!j?700:400,k===5?green:ink));
  rule(2215,4054,y+37);
}
he(921,'ברוטו: עד פני קירות החוץ וציר הקיר המשותף, ללא ריצוף חוץ ומבואת החוץ.',31,400,sub);
he(977,'רצפה: בניכוי רצועות הקירות כולל ספי פתחים, פתחי המדרגות, המהלכים ומשטחי הביניים.',31,400,sub);
he(1033,'הקיר המערבי קיים בשתי החלופות. ריהוט ומעקות לא נוכו. כל ערך עוגל בנפרד.',31,400,sub);
rule(2215,4054,1100);
he(1189,'איך נשמר שטח הבית הדרומי?',45,700);
// Magnified change diagram. All coloured regions are disjoint, not netted by eye.
const zoom=122,Q=([x,y])=>[2295+(x-6.25)*zoom,2140-(y-2.25)*zoom];
function panel(r,color,border){
  const [x,y]=Q([r.x,r.Y]);
  box(x,y,(r.X-r.x)*zoom,(r.Y-r.y)*zoom,color,border,2);
}
panel(exchange.given,'#f5d3db',accent);
exchange.recovered.forEach(r=>panel(r,'#c7e4d8',green));
panel(exchange.roomExtension,'#f0debf',sub);
panel(exchange.recessed,'#e4e4e1',old);
const diagram=(p,c=ink,w=3,dash=false)=>line(p.map(Q),c,w,dash);
diagram([[5.96,party.main],[party.turn,party.main],[party.turn,party.lower],[bay.east,party.lower]],accent,5);
diagram([[6.25,2.35],[6.25,bay.front],[bay.east,bay.front],[bay.east,bay.door],[11.97,bay.door],[11.97,9.63]],ink,4);
diagram([[6.25,3],[eastBay.east,3],[eastBay.east,eastBay.door],[11.97,eastBay.door]],old,3.4,true);
diagram([[party.turn,eastBay.lower],[eastBay.east,eastBay.lower]],old,3.4,true);
const title=(x,y,t,s=28,c=ink)=>label(...Q([x,y]),t,s,c);
title(8.16,8.52,'חדר צפוני');title(7.93,6.69,`−${balances.given.toFixed(4)}`,29,accent);title(7.91,4.58,'פינת אוכל דרומית');
title(10.91,7.64,'מבואת חוץ',25);title(10.91,7.25,'2.11 × 1.14',23);
diagram([[9.65,6.63],[10.28,6.63]],sub,2);
title(10.94,6.63,`+${balances.roomExtension.toFixed(4)}`,26,sub);
title(7.94,2.39,'+ 21 cm',26,green);title(10.58,4.45,'+ 42 cm',26,green);
line([[2224,1246],[2300,1246]],old,3,true);text(2320,1254,'19.11',25,'start',500,sub);
rule(2575,2650,1246,accent,5);text(2815,1254,'ציר מוצע',26,'end',500,ink);
function note(y,c,h,lines){
  box(4034,y-27,16,29,c);text(4008,y,h,36,'end',700);
  lines.forEach((line,j)=>he(y+56*(j+1),line,30,400,sub));
}
note(1344,accent,'הסטה נקודתית',[
  'הקיר שמאחורי המדרגות נשאר במקומו.',
  'רק הקטע ליד החדר זז דרומה ב־74 ס״מ.',
  `הגריעה מהדרומי: ${balances.given.toFixed(4)} מ״ר לאורך 2.90 מ׳.`,
]);
note(1608,green,'החזר בפינת האוכל ובכניסה',[
  'החזית מתרחבת ב־42 ס״מ מזרחה',
  'וב־21 ס״מ דרומה, לכיוון הרחוב.',
  `התוספת לדרומי: ${balances.recovered.toFixed(4)} מ״ר.`,
]);
note(1873,old,'הכניסה הצפונית נסוגה',[
  `לצפוני נוספו עוד ${balances.roomExtension.toFixed(4)} מ״ר לצד החדר.`,
  `${balances.recessed.toFixed(4)} מ״ר סגורים הופכים לשטח חוץ.`,
  'השטח ברוטו נשמר עד למאית המ״ר.',
]);
rule(2215,4054,2180);
he(2264,'מידות ובדיקות להמשך',43,700);
[
  `הדלת פונה דרומה ונפתחת פנימה. רוחב המבואה 1.89 מ׳, עומק השקע 1.88 מ׳ ורוחב הפתח ${fmt(front.gap.w)} מ׳.`,
  'מהחדר עד שפת המדרגות 1.00 מ׳, לפני המעקה. חדר הרחצה קומפקטי: 2.17 × 1.31 מ׳.',
  `האי במטבח הצפוני: 2.04 × 1.04 מ׳. מאחורי כיסאות האוכל הסגורים נשארים ${Math.round(100*toChairs)} ס״מ בלבד.`,
  'סיבוב המדרגות מחייב שינויי מחיצות במרתף ובקומות העליונות וצמצום פינת המשפחה.',
  'נדרשת בדיקת אדריכל ומהנדס: קווי בניין, חניה, שלד, מיגון, גובה ראש, ניקוז ופרטיות.',
].forEach((s,j)=>he(2354+j*76,s,32,400,j===4?accent:ink));
rule(140,4060,2787,ink,2.5);
for(let j=0;j<5;j++)box(262+j*S,2855,S,15,j%2?paper:ink,ink,2);
for(const k of [0,1,2,5])text(262+k*S,2841,k===5?'5 m':k,24,'middle',500);
text(1100,2864,'1 : 75',30,'start',600);
text(1845,2864,'קנה מידה בתכנית הראשית',28,'end',400,sub);
he(2866,'חלופה רעיונית לפי מידות המודל  •  לא תכנית להיתר או לביצוע  •  הדפסה בגודל מלא',32,600);

const doc=`<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 4200 2970"
  stroke-linejoin="round" stroke-linecap="round" font-family="Arial, sans-serif">
  <title>הבית בדורי — חלופת כניסה שקועה</title>
  <style>@page {size:420mm 297mm; margin:0} svg{background:white;print-color-adjust:exact}</style>
  ${svg.join('\n')}</svg>`;
await writeFile(file('svg'),doc);
const executablePath=process.env.CHROME_PATH||chromium.executablePath();
const browser=await chromium.launch(existsSync(executablePath)?{executablePath}:{channel:'chrome'});
try{
  const page=await browser.newPage({offline:true});
  await page.goto('data:image/svg+xml;base64,'+Buffer.from(doc).toString('base64'));
  const metrics=await page.evaluate(()=>Array.from(document.querySelectorAll('text'),t=>t.getComputedTextLength()));
  for(const [j,{el,x,y,align,size}] of labels.entries()){
    const width=metrics[j]*1.05+4;
    if(!(width>4))throw new Error(`Empty label: ${el.text}`);
    el.width=width;el.x=x-(align==='middle'?width/2:align==='end'?width:0);el.y=y-size*.97;
    if(el.angle){el.x+=(el.height-size*1.25)/2;el.y-=(el.height-size*1.25)/2;}
  }
  await page.pdf({path:file('pdf'),width:'420mm',height:'297mm',preferCSSPageSize:true,printBackground:true});
}finally{await browser.close();}
const scene={type:'excalidraw',version:2,source:'claude',elements,appState:{viewBackgroundColor:paper,gridSize:null},files:{}};
await writeFile(file('excalidraw'),JSON.stringify(scene));
console.log(`${elements.length} editable elements, ${labels.length} labels. ${file('pdf')}`);
if(process.argv.includes('--tour')){
  const html=await readFile(new URL('../../Dori House.html',import.meta.url),'utf8');
  const head=html.indexOf('</script>');
  if(head<0||!html.slice(0,head).includes('clawpilotTheme')||!html.includes('Compare footprints'))
    throw new Error('Build the walkthrough with the recessed entry study first.');
  const preset=search+'&view=approach&tvWall=concrete&worktop=marble&light=late&doorStyle=rustic&glazing=gap10';
  const launch=`<script>
    (()=>{
      const url=new URL(location.href);
      if(url.searchParams.has('plan'))return;
      for(const [key,value] of new URLSearchParams(${JSON.stringify(preset)}))
        if(!url.searchParams.has(key))url.searchParams.set(key,value);
      history.replaceState(history.state,'',url);
    })();
  </script>`;
  await writeFile(file('html'),html.replace('</script>',`</script>${launch}`));
  console.log(`Offline study: ${file('html')}`);
}
