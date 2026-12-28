import type { Id } from '../plan';
import type { Factors } from './assumptions';
import { plus,split,times,total,type Split } from './geometry';
import type { PriceKey } from './prices';
import type { WorkId } from './schedule';
import { slot,type Grades,type SpecId,type Use } from './specs';
import type { Basin,Design,Element,Takeoff } from './takeoff';
import { stoneById } from '../stones';

export type Section='shell'|'finish'|'soft';
export interface Part {key:PriceKey;n:Split}
export interface Line {
  key:string;no:string;section:Section;chapter:string;title:string;unit:string;qty:Split;parts:Part[];stage:WorkId;how:string;
  optional?:true;spec?:SpecId;note?:string;
}
// Numbered like the inter-ministerial specification (the "blue book").
export const chapters:Record<string,string>={
  '00':'מוקדמות והתארגנות','01':'עבודות עפר','02':'בטון יצוק באתר וברזל','04':'עבודות בנייה','05':'איטום וניקוז','06':'נגרות ודלתות','07':'אינסטלציה וגז','08':'חשמל ותקשורת','09':'טיח וחזיתות',
  '10':'ריצוף וחיפוי','11':'צבע','12':'אלומיניום','15':'מיזוג וחימום','17':'מעלית','19':'מסגרות ומעקות','20':'גג עץ ורעפים','22':'גבס','23':'כלונסאות ודיפון','24':'ניקוי והריסה',
  '30':'מטבחים וארונות','34':'בטיחות אש','40':'פיתוח חצר','41':'גינון','44':'גדרות ושערים','57':'קווי מים וביוב','59':'ממ״ד','60':'בריכה','90':'אכלוס','95':'תכנון ויועצים','96':'אגרות וחיבורים','97':'ניהול, ביטוח ומסירה',
};
export interface Mix {key:string;title:string;volume:number;kg:number;steel:number;trips:number}
export interface Time {shell:number;finish:number;all:number}
const n=(v:number,d=1)=>v.toLocaleString('he-IL',{maximumFractionDigits:d});
const floors:Record<Id,string>={B:'מרתף',G:'קומת קרקע',F:'קומה א׳',A:'עליית גג'};
const round=(q:Split)=>split(Math.ceil(q.N-.02),Math.ceil(q.S-.02));

export function bill(t:Takeoff,f:Factors,grades:Grades,design:Design,time:Time){
  const lines:Line[]=[],mixes:Mix[]=[],steel=new Map<WorkId,{title:string;tons:Split}>(),numbers=new Map<string,number>();
  let section:Section='shell',chapter='00',pours=0;
  interface Options {optional?:true;spec?:SpecId;note?:string;extra?:Part[]}
  function add(key:string,title:string,unit:string,qty:Split,stage:WorkId,how:string,use:Use,{extra=[],...o}:Options={}){
    if(total(qty)<=.0001)return;
    const count=(numbers.get(chapter)??0)+10;numbers.set(chapter,count);
    lines.push({key,no:`${chapter}.${String(count).padStart(3,'0')}`,section,chapter,title,unit,qty,stage,how,
      parts:[...use.filter(([,k])=>k).map(([p,k])=>({key:p,n:times(qty,k)})),...extra.filter(p=>total(p.n))],...o});
  }
  const pick=(id:SpecId,name:string)=>slot(id,grades[id],name);
  const gross=total(t.gross),one=times(t.gross,1/gross),houses=split(1,1);
  const {elements:e,stairs,fittings:fit,yard}=t,waste=1+f.concreteWaste/100,scrap=1+f.steelWaste/100;
  const along=(q:Split,v:number)=>total(q)?times(q,v/total(q)):split();
  function reinforce(stage:WorkId,title:string,tons:Split){
    const old=steel.get(stage);
    steel.set(stage,{title:old?.title??title,tons:old?plus(old.tons,tons):tons});
  }
  // Ready-mix arrives by the truck; every pour pays for bringing the pump.
  function cast(key:string,title:string,volume:Split,stage:WorkId,how:string,count:number,kg:number,group:string,forms:Part[],o:Options={}){
    const ready=total(volume)*waste,trips=Math.ceil(ready/f.mixer-.05);
    pours+=count;
    add(key,title,'מ״ק',volume,stage,how,[['c30',waste],['pour',1]],{...o,extra:[...forms,{key:'mixer',n:along(volume,trips)},
      {key:'pump',n:along(volume,count)},{key:'pumpMore',n:along(volume,Math.max(0,ready-10*count))},...(o.extra??[])]});
    if(!o.optional){
      mixes.push({key,title,volume:total(volume),kg,steel:total(volume)*kg/1000,trips});
      if(kg)reinforce(stage,group,times(volume,kg/1000));
    }
  }
  const walls=(...keys:Element[])=>{
    const face=plus(...keys.map(k=>plus(e[k].form,times(e[k].oneSided,1.5))));
    return [{key:'formWall',n:face},{key:'formWallWork',n:face}] satisfies Part[];
  };
  const beamForms=(q:Split)=>[{key:'formBeam',n:q},{key:'formBeamWork',n:q}] satisfies Part[];
  const slabForms=(q:Split)=>[{key:'formSlab',n:q},{key:'formSlabWork',n:q}] satisfies Part[];

  // ================= Shell =================
  add('fence','גדר אתר, שער ושילוט','מ׳',along(one,27),'setup','רוחב המגרש 15.40 מ׳ ושתי פאות החזית',[['siteFence',1]],{extra:[{key:'siteGate',n:one}]});
  add('tempPower','חשמל ומים זמניים','קומפ׳',one,'setup','חיבור אחד לשני הבתים',[['tempPower',1]]);
  add('survey','מודד: סימון, מפלסים ובדיקת שלד','ביקור',along(one,8),'shellRun','גבולות, דיפון, רפסודה, ארבע קומות ורכס',[['surveyor',1]]);
  add('neighbours','תיעוד בתי השכנים לפני החפירה','קומפ׳',one,'setup','הבית במערב צמוד, והחפירה קרובה לגבול המזרחי',[['neighbours',1]]);
  add('camp','מכולה, שירותים, מים וחשמל','חודש',along(one,time.shell),'shellRun','משך השלד בלוח הזמנים',[['container',1],['toilet',1],['utilities',1]]);
  add('foreman','מנהל עבודה בשלד','חודש',along(one,time.shell),'shellRun','משך השלד בלוח הזמנים',[['foreman',1]]);
  add('safety','בטיחות: ממונה, מעקות ומיגון פתחים','חודש',along(one,time.shell),'shellRun','משך השלד בלוח הזמנים',[['safety',1]]);
  add('hoist','מנוף או מניטו להרמות','יום',along(one,Math.ceil(gross/25)),'shellRun',`יום לכל 25 מ״ר מתוך ${n(gross,0)} מ״ר`,[['hoist',1]]);
  add('crane','עגורן קבוע במקום מנוף יומי','חודש',along(one,Math.max(1,time.shell-2)),'shellRun','מההקמה עד הגג',[['crane',1]],{optional:true,note:'אם מפעילים, כדאי לכבות את שורת המנוף'});
  add('guard','מצלמות ומוקד לילה','חודש',along(one,time.all),'supervision','כל תקופת הבנייה',[['guard',1]],{optional:true});
  add('wasteShell','פינוי פסולת בשלד','מכולה',along(one,Math.ceil(gross*f.debris*.4/8)),'shellRun',`${n(gross,0)} מ״ר × ${f.debris} מ״ק × 40%, מכולה של 8 מ״ק`,[['debris',1]]);

  chapter='24';
  add('clear','ניקוי צמחייה ויישור המגרש','מ״ר',along(one,t.plotArea),'clear','שטח המגרש',[['clear',1]]);
  add('trees','כריתה או העתקה של עצים','יח׳',along(one,yard.trees),'clear','הערכה. לפי סקר העצים שבתוכנית',[['tree',1]]);
  add('demolish','הריסת מבנה קיים','מ״ר',along(one,150),'clear','בתמונות המגרש אין בית. להפעיל אם נשאר מבנה',[['demolish',1]],{optional:true,extra:[{key:'cutoff',n:one}]});

  chapter='01';
  const dig=total(t.dig),back=total(t.backfill),haul=Math.max(0,dig-back)*f.swell,
    perPool=(value:(p:Basin)=>number)=>split(yard.pools.N?value(yard.pools.N):0,value(yard.pools.S)),
    poolDig=perPool(p=>p.w*p.d*(f.poolDepth+.45)*1.6+14),poolSizes=[yard.pools.S,yard.pools.N].flatMap(p=>p?[`${n(p.w)}×${n(p.d)}`]:[]).join(' ועוד '),several=!!yard.pools.N;
  add('dig','חפירת מרתף','מ״ק',t.dig,'dig',`${n(total(t.pitArea))} מ״ר × ${n(t.depth,2)} מ׳ עומק, ועוד ${f.slope}% לרמפה ולשיפועים`,[['dig',1]]);
  add('haul','הובלת עפר והטמנה','מ״ק',along(t.dig,haul),'dig',`(${n(dig,0)} חפירה − ${n(back,0)} למילוי) × ${f.swell} תפיחה, ${f.soilTruck} מ״ק במשאית`,[['soilDump',1]],{extra:[{key:'soilTrip',n:along(t.dig,Math.ceil(haul/f.soilTruck))}]});
  add('underpin','חפירה במקטעים ליד הבית השכן','מ׳',t.neighbour,'dig','אורך הצד המערבי של המרתף',[['underpin',1]],{note:'למרתף השכן יש רצפה במפלס דומה. תוכנית הביסוס שלו קובעת אם צריך חיזוק'});
  add('trim','חפירה עדינה ויישור תחתית','מ״ר',t.raft,'base','שטח הרפסודה',[['digFine',1]]);
  add('subbase','מצע סוג א׳ מהודק','מ״ק',times(t.raft,f.subbase*1.15),'base',`${n(total(t.raft))} מ״ר × ${f.subbase} מ׳ × 1.15`,[['base',1],['compact',1]],{extra:[{key:'soilTest',n:along(one,2)}]});
  add('backfill','מילוי חוזר סביב המרתף','מ״ק',t.backfill,'backfill','נפח החפירה פחות נפח המרתף',[['fill',1]],{extra:[{key:'soilTest',n:along(one,3)}]});
  add('termite','הדברת טרמיטים','מ״ר',t.raft,'lean','שטח הרפסודה',[['termite',1]]);
  add('poolDig',several?'חפירת שתי בריכות וחדרי מכונות':'חפירת בריכה וחדר מכונות','מ״ק',poolDig,'poolShell','נפח הבריכה, הקירות ומרווח עבודה',[['dig',1.6],['soilDump',f.swell]],{extra:[{key:'soilTrip',n:split(Math.ceil(poolDig.N*f.swell/f.soilTruck),Math.ceil(poolDig.S*f.swell/f.soilTruck))}]});

  chapter='23';
  const piles=split(...([t.shoring.N,t.shoring.S].map(v=>Math.ceil(v/f.pileEvery)) as [number,number])),pileArea=Math.PI*.25**2;
  add('rig','הגעת מכונת קידוח','קומפ׳',one,'piles','הבאה, הצבה ופינוי',[['rig',1]]);
  const pileTrips=Math.ceil(total(piles)*f.pileLength*pileArea*1.12/f.mixer);
  add('piles','כלונסאות דיפון בקוטר 50 ס״מ','מ׳',times(piles,f.pileLength),'piles',`${n(total(t.shoring))} מ׳ ÷ ${f.pileEvery} מ׳ = ${total(piles)} כלונסאות × ${f.pileLength} מ׳`,
    [['drill50',1],['c30',pileArea*1.12]],{extra:[{key:'mixer',n:along(piles,pileTrips)},{key:'sonic',n:piles}],note:'בצד המזרחי אין מקום לשיפוע חפירה. קונסטרוקטור ויועץ קרקע קובעים קוטר, עומק ומרווח'});
  const pileVolume=times(piles,f.pileLength*pileArea);
  mixes.push({key:'piles',title:'כלונסאות דיפון',volume:total(pileVolume),kg:f.kgPile,steel:total(pileVolume)*f.kgPile/1000,trips:pileTrips});
  reinforce('piles','כלובי ברזל לכלונסאות',times(pileVolume,f.kgPile/1000));
  cast('cap','קורת ראש לכלונסאות',times(t.shoring,.30),'cap','אורך הדיפון × 50×60 ס״מ',1,f.kgPile,'קורת ראש',beamForms(times(t.shoring,1.2)));
  add('gunite','התזת בטון ויישור הדיפון','מ״ר',times(t.shoring,t.depth),'base','אורך הדיפון × עומק החפירה',[['gunite',1]]);
  add('bentonite','תוספת בנטוניט','מ׳',times(piles,f.pileLength),'piles','אם הקידוח קורס בחול או במים',[['bentonite',1]],{optional:true});
  const footings=split(...([t.raft.N,t.raft.S].map(v=>Math.ceil(v/f.footings)) as [number,number])),footArea=Math.PI*.3**2;
  add('footings','כלונסאות ביסוס בקוטר 60 ס״מ','מ׳',times(footings,f.footingLength),'piles',`${total(footings)} כלונסאות × ${f.footingLength} מ׳, אם דוח הקרקע לא מאפשר רפסודה`,
    [['drill60',1],['c30',footArea*1.12],['mixer',footArea*1.12/f.mixer],['rebar',footArea*.065],['bend',footArea*.065],['tie',footArea*.065]],{optional:true,extra:[{key:'sonic',n:footings}],note:'אפשר אז להקטין את עובי הרפסודה בהנחות'});

  chapter='02';
  const leanTrips=Math.ceil(total(t.raft)*f.lean*waste/f.mixer);
  add('lean','בטון רזה','מ״ק',times(t.raft,f.lean),'lean',`${n(total(t.raft))} מ״ר × ${f.lean} מ׳`,[['lean',waste],['pour',1]],{extra:[{key:'mixer',n:along(t.raft,leanTrips)},{key:'pump',n:one}]});
  cast('raft','רפסודה',times(t.raft,f.raft),'raft',`${n(total(t.raft))} מ״ר × ${f.raft} מ׳`,1,f.kgRaft,'רפסודה',[{key:'formEdge',n:t.raftEdge}],{extra:[{key:'seal',n:times(t.raft,f.raft)}],note:'כולל חצרות אנגליות. יציקה רציפה אחת'});
  const wallNote='אורך × עובי × גובה מהמודל, פחות פתחים';
  cast('bwalls','קירות מרתף חיצוניים',e.basementOuter.volume,'bwalls',`${wallNote}. גובה ${n(t.storey.B,2)} מ׳`,1,f.kgBasement,'קירות מרתף וחצרות',walls('basementOuter'),{extra:[{key:'seal',n:e.basementOuter.volume}]});
  cast('binner','קירות מרתף פנימיים',e.basementInner.volume,'bwalls',wallNote,0,f.kgWall,'קירות מרתף וחצרות',walls('basementInner'));
  cast('wells','קירות חצרות אנגליות',e.wells.volume,'bwalls','עד 20 ס״מ מעל פני הקרקע',1,f.kgBasement,'קירות מרתף וחצרות',walls('wells'),{extra:[{key:'seal',n:e.wells.volume}]});
  const wideBeam=.22;
  function deck(id:'G'|'F'|'A',stage:WorkId,name:string,group:string,run:Split){
    const area=t.slab[id],beams=plus(run,times(area,f.spans));
    cast(`slab${id}`,`${name}, ${n(f.slab*100,0)} ס״מ`,times(area,f.slab),stage,`${n(total(area))} מ״ר אחרי פתחי מדרגות × ${f.slab} מ׳`,1,f.kgSlab,group,slabForms(plus(area,times(t.slabEdge[id],f.slab+.05))));
    cast(`beams${id}`,`קורות ב${name}`,times(beams,wideBeam*f.beam),stage,`${n(total(beams))} מ׳ × 22×${n(f.beam*100,0)} ס״מ מתחת לתקרה`,0,f.kgBeam,group,beamForms(times(beams,2*f.beam+wideBeam)));
  }
  deck('G','bslab','תקרת מרתף','תקרת מרתף ומדרגות',split());
  const columns=(l:'G'|'F')=>split(...(['N','S'] as const).map(s=>Math.ceil(t.blockRun[l][s]/f.columnEvery)+2) as [number,number]);
  function upright(l:'G'|'F',stage:WorkId,key:'ground'|'first',group:string){
    const posts=columns(l),height=t.storey[l];
    cast(`walls${l}`,`קירות בטון ב${floors[l]}`,e[key].volume,stage,`${wallNote}. גובה ${n(height,2)} מ׳`,1,f.kgWall,group,walls(key),{note:'קירות 20 ס״מ בין הבתים וסביב המדרגות'});
    cast(`posts${l}`,`עמודים ב${floors[l]}`,times(posts,f.column*height),stage,`${total(posts)} עמודים, אחד לכל ${f.columnEvery} מ׳ קיר בלוקים ובפינות`,0,f.kgColumn,group,beamForms(times(posts,1.4*height)));
  }
  upright('G','gwalls','ground','קומת קרקע');
  deck('F','gslab','תקרת קומת קרקע','תקרת קומת קרקע ומדרגות',t.blockRun.G);
  upright('F','fwalls','first','קומה א׳');
  deck('A','fslab','תקרת קומה א׳','תקרת קומה א׳',t.blockRun.F);
  cast('attic','קירות עליית הגג',e.attic.volume,'attic','לפי שיפוע הגג, רכס +10.50',1,f.kgWall,'עליית גג',walls('attic'));
  const belts=plus(t.blockRun.G,t.blockRun.F,t.blockRun.A);
  cast('belts','חגורות ומשקופים בקירות בלוקים',times(belts,f.belt),'blocks',`${n(total(belts))} מ׳ × ${n(f.belt*1e4,0)} סמ״ר`,1,f.kgBelt,'חגורות',beamForms(times(belts,.4)));
  cast('stairs','מדרגות בטון',stairs.volume,'gslab',`${stairs.flights.length} מהלכים, ${stairs.flights.reduce((k,s)=>k+s.risers,0)} רומים ברוחב ${n(stairs.width*100,0)} ס״מ`,0,f.kgStair,'תקרת קומת קרקע ומדרגות',[{key:'formStairWork',n:stairs.form}]);
  const ring=(p:Basin)=>2*(p.w+p.d)+1,poolSkin=perPool(p=>p.w*p.d+2*(p.w+p.d)*f.poolDepth),poolForms=perPool(p=>ring(p)*f.poolDepth*1.5+30);
  const poolVolume=perPool(p=>(p.w+.5)*(p.d+.5)*.25+ring(p)*(f.poolDepth+.15)*.25+7),basins=perPool(()=>1);
  cast('pool',several?'שתי בריכות וחדרי מכונות':'בריכה וחדר מכונות',poolVolume,'poolShell',`${poolSizes} מ׳, רצפה וקירות 25 ס״מ, ועוד 7 מ״ק לכל חדר מכונות`,2*total(basins),f.kgPool,'בריכה',[{key:'formWall',n:poolForms},{key:'formWallWork',n:poolForms}],{extra:[{key:'seal',n:poolVolume}]});

  chapter='59';
  const safeVolume=plus(e.safe.volume,split(t.safe.area*f.safeSlab));
  cast('safe','קירות ותוספת תקרה לממ״ד',safeVolume,'gwalls',`חדר ${t.safe.w}×${t.safe.d} מ׳, ארבעה קירות בטון`,1,f.kgSafe,'קומת קרקע',walls('safe'),
    {note:t.lightSafeWall>.1?`הקיר הפנימי באורך ${n(t.lightSafeWall)} מ׳ מצויר כמחיצה דקה. כאן הוא מתומחר כקיר בטון`:undefined});
  add('safeFit','דלת הדף, חלון ושרוולים','קומפ׳',split(1),'gwalls','ממ״ד אחד, בבית הצפוני',[['blastDoor',1],['safeWindow',1],['safeSleeve',1]]);
  add('safeSecond','ממ״ד שני לבית הדרומי','קומפ׳',split(0,1),'gwalls','לא מסומן בתוכנית. מחיר התוספת להפיכת חדר לממ״ד',[['safeSecond',1]],{optional:true,note:'לכל יחידת דיור חדשה נדרש בדרך כלל מרחב מוגן. לברר עם האדריכל'});

  chapter='02';
  for(const [stage,{title,tons}] of steel){
    const deliveries=Math.max(1,Math.round(total(tons)*scrap/f.steelTruck));
    add(`steel-${stage}`,`ברזל זיון: ${title}`,'טון',tons,stage,'נפח הבטון × ק״ג למ״ק מההנחות',[['rebar',scrap],['bend',scrap],['wire',1],['tie',1]],{extra:[{key:'steelTrip',n:along(tons,deliveries)}]});
  }

  chapter='05';
  add('sealBase','איטום מתחת לרפסודה','מ״ר',t.raft,'sealBase','שטח הרפסודה',pick('seal','base'),{spec:'seal'});
  add('sealSide','איטום קירות מול הקרקע','מ״ר',t.soilFace,'sealSide','אורך הקירות שנוגעים בקרקע × גובה הקיר והרפסודה',pick('seal','side'),{spec:'seal'});
  add('waterStop','עצר מים בין הרפסודה לקירות','מ׳',times(t.raftEdge,1.15),'raft','היקף המרתף ועוד 15% לתפרים',[['waterStop',1]]);
  add('drain','ניקוז היקפי','מ׳',times(t.raftEdge,.7),'sealSide','היקף המרתף, ללא הצד הצמוד לשכן',[['drain',1]]);
  add('soakaway','בורות חלחול לחצרות האנגליות','יח׳',along(t.wells,t.wellCount),'sealSide','בור לכל חצר',[['soakaway',1]]);
  add('sump','בור שאיבה והתראת הצפה','יח׳',houses,'under','אחד לכל בית, עם שתי משאבות',[['sump',1]]);
  add('basementRoof','איטום תקרת מרתף מתחת לחצר','מ״ר',t.basementRoof,'backfill','המרתף גדול מקומת הקרקע ליד הכניסה הדרומית',pick('terraces','m2').slice(0,1));

  chapter='04';
  for(const l of ['G','F','A'] as const){
    const load=(1+f.blockWaste/100)*2/85;
    add(`block${l}`,`קירות חוץ מבלוקים, ${floors[l]}`,'מ״ר',t.block[l],'blocks','שטח קירות 22 ס״מ פחות פתחים',[...pick('blocks','outer').map(([k,v])=>[k,v*(1+f.blockWaste/100)] as const),['blockWork',1],['blockTrip',load]],{spec:'blocks'});
    add(`part${l}`,`מחיצות 10 ס״מ, ${floors[l]}`,'מ״ר',t.partition[l],'blocks','שטח מחיצות פחות פתחים',[...pick('blocks','inner').map(([k,v])=>[k,v*(1+f.blockWaste/100)] as const),['partWork',1],['blockTrip',load/2]],{spec:'blocks'});
  }

  chapter='20';
  add('roofFrame','קורות וציפוי עץ','מ״ר',t.roof.area,'roof','שטח משופע ב־40%, כולל בליטות',[['roofFrame',1]]);
  add('roofCover','רעפים, יריעה ובידוד','מ״ר',t.roof.area,'roof','שטח משופע',pick('roof','cover'),{spec:'roof'});
  add('gutter','מרזבים וצינורות הורדה','מ׳',plus(t.roof.eave,houses,houses,houses,houses),'roof','שני קווי גג ועוד ירידות',pick('roof','gutter'),{spec:'roof'});
  add('roofInfill','ביטון בין קורות הגג','מ׳',t.roof.eave,'roof','אורך הקירות שנושאים את הקורות',[['roofInfill',1]]);

  chapter='19';
  add('grates','סבכות לחצרות האנגליות','מ״ר',t.wells,'backfill','שטח החצרות',[['grate',1]]);
  chapter='07';
  add('underPipes','ביוב ושרוולים מתחת לרפסודה','בית',houses,'under','לפני הברזל',[['underPipes',1]]);
  chapter='08';
  add('earthing','הארקת יסוד','בית',houses,'under','מחוברת לברזל הרפסודה',[['earthing',1]]);
  add('slabPipes','צנרת חשמל בתקרות','מ״ר',plus(t.slab.G,t.slab.F,t.slab.A),'gslab','שטח שלוש התקרות',[['slabPipes',1]]);
  chapter='00';
  add('lab','מעבדה: דגימות בטון ולחיצה','יציקה',along(one,pours),'shellRun','מספר ימי היציקה',[['labTest',1]]);

  // ================= Finishes =================
  section='finish';
  chapter='07';
  const kitchens=houses,points={cold:plus(fit.toilet,fit.vanity,fit.shower,times(kitchens,3),times(houses,4)),hot:plus(fit.vanity,fit.shower,kitchens),drain:plus(fit.toilet,fit.vanity,fit.shower,times(kitchens,2),times(houses,2))};
  add('cold','נקודות מים קרים','יח׳',points.cold,'plumbing','אסלות, כיורים, מקלחות, מטבח, כביסה וגינה',[['cold',1]]);
  add('hot','נקודות מים חמים','יח׳',points.hot,'plumbing','כיורים, מקלחות ומטבח',[['hot',1]]);
  add('drains','נקודות ביוב ודלוחין','יח׳',points.drain,'plumbing','לפי הכלים במודל',[['waste',1]]);
  add('stacks','קולטנים ואוורור','מ׳',split(48,40),'plumbing','4 קולטנים מהגג למרתף בצפון, 3 בדרום',[['stack',1]]);
  add('manifolds','מחלקי מים','יח׳',split(3,3),'plumbing','אחד לכל קומה',[['manifold',1]],{extra:[{key:'pipeTest',n:houses}]});
  add('gas','מערכת גז','בית',houses,'plumbing','כיריים ונקודת חוץ',[['gas',1]]);
  add('hotWater','מערכת מים חמים','בית',houses,'sanitary','אחת לכל בית',pick('hotWater','set'),{spec:'hotWater'});
  add('wc','אסלות ומכלים סמויים','יח׳',fit.toilet,'sanitary','לפי המודל',pick('sanitary','wc'),{spec:'sanitary'});
  add('vanity','ארונות רחצה, כיורים וברזים','יח׳',fit.vanity,'sanitary','לפי המודל',pick('sanitary','van'),{spec:'sanitary'});
  add('bath','סוללות מקלחת וניקוז','יח׳',fit.shower,'sanitary','לפי המודל',pick('sanitary','bath'),{spec:'sanitary'});
  add('screens','מקלחונים','יח׳',fit.shower,'sanitary','לפי המודל',pick('sanitary','glass'),{spec:'sanitary'});

  chapter='08';
  const living=plus(t.levels.G.net,t.levels.F.net,t.levels.A.net),cellar=t.levels.B.net,wired=plus(living,times(cellar,grades.cellar==='low'?.35:.7));
  const spots=round(times(wired,f.lightPoints+f.socketPoints)),pointHow=`${n(total(wired),0)} מ״ר × ${n(f.lightPoints+f.socketPoints,2)} נקודות`;
  add('points','נקודות מאור ושקע: צנרת וחיווט','נק׳',spots,'electric',pointHow,pick('electric','point').map(([k,v])=>[k,v*.65]),{spec:'electric'});
  add('pointsEnd','נקודות מאור ושקע: אביזרים','נק׳',spots,'fixtures',pointHow,pick('electric','point').map(([k,v])=>[k,v*.35]),{spec:'electric'});
  const bedrooms=t.openings.filter(o=>o.kind!=='small'&&o.kind!=='safe'&&o.level!=='G'),shutters=grades.shutters==='low'?split():split(...(['N','S'] as const).map(s=>bedrooms.filter(o=>o.side===s).length) as [number,number]);
  add('power','נקודות כוח','נק׳',plus(split(14,12),shutters),'electric','תנור, מדיח, כביסה, מזגנים, דוד ותריסים',[['powerPoint',1]]);
  add('data','נקודות תקשורת','נק׳',round(times(wired,f.dataPoints)),'electric',`${n(total(wired),0)} מ״ר × ${f.dataPoints}`,[['dataPoint',1]]);
  add('panels','לוח ראשי, קו הזנה והכנה לטעינת רכב','בית',houses,'electric','תלת־פאזי לכל בית',[['panel',1],['mainLine',1],['ev',1]]);
  add('smart','אינטרקום, אבטחה ובית חכם','בית',houses,'fixtures','לפי רמת המפרט',pick('electric','low'),{spec:'electric'});
  add('solar','מערכת סולארית','קו״ט',split(7,5),'fixtures','כ־5 מ״ר גג לכל קו״ט במדרון הדרומי והמערבי',[['solar',1]],{optional:true});

  chapter='15';
  add('airPipes','מיזוג: צנרת, תעלות וניקוז','מ״ר',living,'hvac','שטח הקומות שמעל הקרקע',pick('climate','air').map(([k,v])=>[k,v*.4]),{spec:'climate',extra:[{key:'acDrain',n:split(6,6)}]});
  add('airUnits','מיזוג: יחידות והפעלה','מ״ר',living,'acUnits','שטח הקומות שמעל הקרקע',pick('climate','air').map(([k,v])=>[k,v*.6]),{spec:'climate'});
  add('fans','מפוחים לחדרים רטובים','יח׳',plus(fit.toilet,houses),'hvac','חדרי שירותים וכביסה',[['fan',1]]);
  const wetFloor=plus(t.levels.G.wet,t.levels.F.wet,t.levels.A.wet),dryFloor=plus(t.levels.G.dry,t.levels.F.dry,t.levels.A.dry);
  add('heatWet','חימום רצפה בחדרי רחצה','מ״ר',wetFloor,'floor','שטח החדרים הרטובים',pick('climate','wet'),{spec:'climate'});
  add('heatDry','חימום תת־רצפתי בכל הבית','מ״ר',dryFloor,'floor','שטח הריצוף היבש',pick('climate','dry'),{spec:'climate',extra:pick('climate','pump').map(([key,k])=>({key,n:times(houses,k)}))});

  chapter='09';
  const tops=plus(t.plaster.G,t.plaster.F,t.plaster.A),tiled=plus(t.tiles.G,t.tiles.F,t.tiles.A),flat=plus(t.levels.G.net,t.levels.F.net);
  add('plaster','טיח פנים על קירות','מ״ר',plus(tops,tiled),'plaster','שני צדי הקירות פחות פתחים, כולל בסיס לחיפוי',[['plasterIn',1]]);
  add('ceilings','טיח תקרות','מ״ר',times(flat,.75),'plaster','קרקע וקומה א׳, ללא אזורי הגבס',[['plasterCeil',1]]);
  const front=plus(t.facade.G,t.facade.F,t.facade.A);
  add('facade','חזיתות: טיח, בידוד וגמר','מ״ר',front,'facade','קירות החוץ פחות פתחים',pick('facade','wall').slice(0,2),{spec:'facade',extra:[{key:'scaffold',n:times(front,1.25)}]});
  add('render','שליכט לחזיתות ולתקרות חוץ','מ״ר',plus(front,t.overhang),'render','כולל תחתית החלק התלוי מעל הכניסה',pick('facade','wall').slice(2),{spec:'facade',extra:[{key:'plasterOut',n:t.overhang}]});
  // A stone chosen in the Stone panel covers the whole ground floor instead of the share in the specification.
  const cladding=design.stones?.F&&stoneById(design.stones.F.stone);
  add('stone',cladding?`חיפוי אבן בקומת הקרקע · ${cladding.name}`:'חיפוי אבן בחזית','מ״ר',cladding?t.facade.G:times(front,pick('facade','stone')[0][1]),'render',
    cladding?'חזית קומת הקרקע פחות פתחים, לפי הבחירה בפאנל האבן. מחיר ממוצע, לא הצעה לאבן הזאת':'אחוז מהחזית לפי המפרט',[['stone',1]],cladding?{}:{spec:'facade'});
  add('wellRender','טיח וצבע בחצרות האנגליות','מ״ר',t.wellFace,'render','קירות החצרות',[['plasterOut',.7],['renderLow',1]]);

  chapter='05';
  add('wetSeal','איטום חדרים רטובים','מ״ר',times(wetFloor,2.3),'wetSeal','רצפה וקירות מקלחת, כ־2.3 משטח הרצפה',[['wetSeal',1]],{extra:[{key:'flood',n:plus(fit.shower,houses)}]});
  add('terraces','מרפסות גג: איטום וריצוף','מ״ר',plus(t.terraces,t.balcony),'terraces','שטח המרפסות בקומה א׳ ובעליית הגג',pick('terraces','m2'),{spec:'terraces',extra:[{key:'flood',n:split(2,3)}]});

  chapter='10';
  const cut=1+f.tileWaste/100,tile=(u:Use)=>u.map(([k,v])=>[k,/^(tile(Low|Mid|High)|wallTile)/.test(k)?v*cut:v] as const);
  for(const l of ['G','F','A'] as const)add(`floor${l}`,`ריצוף, ${floors[l]}`,'מ״ר',t.levels[l].dry,'floor',`שטח נטו, ${f.tileWaste}% פחת בחומר`,tile(pick('floor','m2')),{spec:'floor'});
  add('skirting','פנלים','מ׳',plus(t.skirting.G,t.skirting.F,t.skirting.A),'floor','אורך הקירות ללא דלתות וחדרים רטובים',pick('floor','edge'),{spec:'floor'});
  add('wetFloor','ריצוף חדרים רטובים','מ״ר',wetFloor,'wetTiles','שטח נטו',tile(pick('wetTiles','floor')),{spec:'wetTiles',extra:[{key:'screed',n:wetFloor}]});
  add('wetWalls','חיפוי קירות בחדרים רטובים','מ״ר',tiled,'wetTiles',`קירות עד ${n(f.tileHeight)} מ׳, פחות פתחים`,tile(pick('wetTiles','wall')),{spec:'wetTiles'});
  add('treads','חיפוי מדרגות','יח׳',plus(stairs.treads,round(times(stairs.landing,2.2))),'stairs',`${total(stairs.treads)} שלחים ומשטחי ביניים`,pick('stairs','tread'),{spec:'stairs'});
  const sills=split(...(['N','S'] as const).map(s=>t.openings.filter(o=>o.side===s&&o.sill>.1).reduce((v,o)=>v+o.w+.1,0)) as [number,number]);
  add('sills','אדני חלונות','מ׳',sills,'stairs','רוחב החלונות',[[grades.floor==='high'?'sillHigh':'sillLow',1]]);
  add('cellarFloor','גמר רצפת מרתף','מ״ר',cellar,'floor','שטח נטו',tile(pick('cellar','floor')),{spec:'cellar'});
  add('cellarWalls','גמר קירות מרתף','מ״ר',t.plaster.B,'paint1','שטח הקירות בפנים',pick('cellar','wall'),{spec:'cellar'});
  add('cellarAir','מיזוג המרתף','מ״ר',cellar,'acUnits','שטח נטו',pick('cellar','air'),{spec:'cellar'});
  add('cellarBath','חדר רחצה במרתף','יח׳',houses,'sanitary','אחד לכל בית',pick('cellar','bath'),{spec:'cellar'});

  chapter='22';
  add('gypsumWet','תקרות גבס בחדרים רטובים','מ״ר',wetFloor,'gypsum','שטח החדרים',pick('ceilings','wet'),{spec:'ceilings'});
  add('gypsum','תקרות גבס בקומת הקרקע','מ״ר',t.levels.G.dry,'gypsum','חלק מהשטח לפי המפרט',pick('ceilings','living'),{spec:'ceilings'});
  add('edges','סינרים ותאורה סמויה','מ׳',t.skirting.G,'gypsum','אורך קירות קומת הקרקע, לפי המפרט',pick('ceilings','edge'),{spec:'ceilings'});
  chapter='11';
  add('paint','שפכטל וצבע','מ״ר',plus(tops,flat),'paint1','קירות ותקרות, ללא חיפויים',pick('walls','wall').map(([k,v])=>[k,v*.8]),{spec:'walls'});
  add('paintEnd','צבע סופי ותיקונים','מ״ר',plus(tops,flat),'paint2','20% מהמחיר, אחרי ההתקנות',pick('walls','wall').map(([k,v])=>[k,v*.2]),{spec:'walls'});

  chapter='12';
  const opening=(test:(o:Takeoff['openings'][number])=>boolean)=>split(...(['N','S'] as const).map(s=>t.openings.filter(o=>o.side===s&&test(o)).reduce((v,o)=>v+o.w*o.h,0)) as [number,number]);
  const big=opening(o=>o.kind==='vitrine'),small=opening(o=>o.kind==='window'||o.kind==='small');
  add('vitrines','ויטרינות','מ״ר',big,'windows',t.openings.filter(o=>o.kind==='vitrine').map(o=>o.id).join(', '),pick('windows','big'),{spec:'windows'});
  add('windows','חלונות','מ״ר',small,'windows',t.openings.filter(o=>o.kind==='window'||o.kind==='small').map(o=>o.id).join(', '),pick('windows','small'),{spec:'windows'});
  add('shutBeds','תריסים בקומות העליונות','מ״ר',times(opening(o=>o.level!=='G'&&(o.kind==='vitrine'||o.kind==='window')),1.1),'windows','שטח הפתחים ועוד 10% לארגז',pick('shutters','bed'),{spec:'shutters'});
  add('shutLiving','תריסים בקומת הקרקע','מ״ר',times(opening(o=>o.level==='G'&&o.kind==='vitrine'),1.1),'windows','רק במפרט הגבוה',pick('shutters','living'),{spec:'shutters'});
  add('nets','רשתות נגד יתושים','מ״ר',plus(big,small),'windows','חצי מכל פתח',pick('shutters','net'),{spec:'shutters'});
  const office=split(t.doors.filter(d=>d.leaf==='belgian'&&d.side==='N').reduce((v,d)=>v+d.w*d.h,0),t.doors.filter(d=>d.leaf==='belgian'&&d.side==='S').reduce((v,d)=>v+d.w*d.h,0));
  add('office','חזית משרד בפרופיל בלגי','מ״ר',office,'windows','הדלת הכפולה בקומה א׳',[['belgian',1]]);
  add('safeAir','מערכת סינון ובדיקות לממ״ד','קומפ׳',split(1),'tests','אחרי טיח ואטימות',[['filter',1],['safeTest',1]]);

  chapter='06';
  const leaves=(test:(d:Takeoff['doors'][number])=>boolean)=>split(...(['N','S'] as const).map(s=>t.doors.filter(d=>d.side===s&&test(d)).length) as [number,number]);
  add('doors','דלתות פנים','יח׳',leaves(d=>d.leaf!=='entrance'&&d.leaf!=='belgian'),'doors','לפי המודל',pick('doors','inner'),{spec:'doors'});
  add('hidden','תוספת לדלתות סמויות','יח׳',leaves(d=>d.leaf==='concealed'),'doors','לפי המודל',[['hidden',1]]);
  add('entries','דלתות כניסה','יח׳',leaves(d=>d.leaf==='entrance'),'doors','אחת לכל בית',pick('doors','entry'),{spec:'doors'});

  chapter='30';
  const runs=plus(fit.kitchen,fit.fridgeWidth);
  add('kitchen','ארונות מטבח','מ׳',runs,'kitchen','אורך הארונות והמקרר במודל',pick('kitchen','run'),{spec:'kitchen'});
  add('islands','איים','מ׳',fit.islandWidth,'kitchen','אורך האיים במודל',pick('kitchen','isle'),{spec:'kitchen'});
  add('worktops','משטחי עבודה','מ׳',plus(times(fit.kitchen,.75),times(fit.islandWidth,1.6)),'kitchen','75% מהארונות, אי לפי 1.6 מרוחב רגיל',pick('kitchen','top'),{spec:'kitchen'});
  add('sinks','כיורי מטבח וברזים','יח׳',houses,'kitchen','אחד לכל בית',pick('kitchen','sink'),{spec:'kitchen'});
  add('wardrobes','ארונות קיר','מ״ר',times(fit.closet,f.closetHeight),'wardrobes',`אורך הארונות במודל × ${n(f.closetHeight)} מ׳`,pick('wardrobes','m2'),{spec:'wardrobes'});

  chapter='19';
  add('stairRails','מעקות מדרגות','מ׳',stairs.rail,'rails','אורך המהלכים ושולי הפתחים',pick('stairs','rail'),{spec:'stairs'});
  add('balconyRails','מעקות מרפסות','מ׳',plus(t.guards.G,t.guards.F,t.guards.A),'rails','מעקות הזכוכית במודל',pick('stairs','balcony'),{spec:'stairs'});
  chapter='34';
  add('fire','גלאי עשן, מטפה וגלגלון','בית',houses,'fixtures','דרישת כיבוי אש לטופס 4',[['fireKit',1]]);

  chapter='57';
  add('sewer','קו ביוב ושוחות עד הרחוב','מ׳',split(26,12),'utilities','לאורך השביל המזרחי ומהבית הקדמי',[['sewer',1]],{extra:[{key:'manhole',n:split(3,2)}]});
  add('water','קווי מים לחצר','מ׳',split(34,14),'utilities','מהמונה לבתים ולגינה',[['waterLine',1]]);
  add('yardDrain','ניקוז חצר','מ׳',split(26,16),'utilities','תעלות ליד הוויטרינות ולאורך השביל',[['yardDrain',1]]);
  chapter='44';
  add('niches','נישות מונים','בית',houses,'utilities','חשמל, מים, גז ותקשורת',[['niche',1]]);
  add('streetWall','חומות בחזית','מ׳',split(0,yard.streetWall),'fences','החומות הדרומיות במודל',[['streetWall',1]]);
  add('fences','גדר בצד הצפוני','מ׳',yard.fence,'fences','רוחב המגרש והדופן המערבית של הגינה',pick('yard','fence'),{spec:'yard'});
  add('wallFix','תיקון החומה המזרחית הקיימת','מ׳',yard.oldWall,'fences','החומה נראית בתמונות המגרש',[['wallFix',1]]);
  add('gates','פשפשים, אינטרקום ונישת אשפה','יח׳',houses,'fences','כניסה לכל בית',[['gate',1]],{extra:[{key:'bins',n:one}]});
  chapter='40';
  add('parking','ארבע חניות ושביל הכניסה','מ״ר',yard.parking,'paving','שטח החניה במודל',pick('yard','park'),{spec:'yard'});
  add('paving','שבילים ומשטחי חוץ','מ״ר',yard.paving,'paving','המגרש פחות בית, צמחייה, דק, בריכות וחניות',pick('yard','pave'),{spec:'yard'});
  add('gardenDeck','דק עץ בגינה','מ״ר',yard.deck,'paving','לפי פריסת הגינה שנבחרה',[['deckTileHigh',1]]);
  const shade=split(design.pergolaWidth*design.pergolaDepth/1e4);
  add('pergola','פרגולה בגינה הצפונית','מ״ר',shade,'paving','המידות מפאנל Pergola',[['pergola',1]],design.pergola?{}:{optional:true});
  add('outKitchen','מטבח חוץ','קומפ׳',split(0,1),'paving','בחצר הדרומית, לפי המודל',[['outKitchen',1]]);
  chapter='41';
  add('garden','גינון, השקיה ותאורה','מ״ר',yard.green,'garden','שטח הדשא והערוגות במודל',pick('garden','m2'),{spec:'garden'});
  chapter='60';
  add('poolSkin','איטום וחיפוי בריכה','מ״ר',poolSkin,'poolFinish',`רצפה וקירות בעומק ממוצע ${n(f.poolDepth)} מ׳`,pick('pool','skin'),{spec:'pool'});
  add('poolKit','ציוד בריכה','קומפ׳',basins,'poolFinish','משאבה, סינון ותאורה',pick('pool','kit'),{spec:'pool'});
  add('poolFence','גדר בטיחות לבריכה','מ׳',split(yard.pools.N?ring(yard.pools.N):0,ring(yard.pools.S)-4),'poolFinish',several?'היקף הבריכות, בחזית פחות החומה':'היקף הבריכה פחות החומה',[['poolFence',1]]);
  add('poolCover','כיסוי חשמלי לבריכה','קומפ׳',basins,'poolFinish','במקום גדר',[['poolCover',1]],{optional:true});
  chapter='17';
  add('lift','מעלית ביתית','יח׳',split(1),'fixtures','לא מצוירת בתוכנית. דורשת פיר מראש בשלד',[['lift',1]],{optional:true});

  chapter='00';
  add('campEnd','מכולה, שירותים, מים וחשמל בגמרים','חודש',along(one,time.finish),'finishRun','משך הגמרים בלוח הזמנים',[['container',.6],['toilet',1],['utilities',1]]);
  add('wasteEnd','פינוי פסולת בגמרים','מכולה',along(one,Math.ceil(gross*f.debris*.6/8)),'finishRun',`${n(gross,0)} מ״ר × ${f.debris} מ״ק × 60%`,[['debris',1]]);
  chapter='90';
  add('movein','גופי תאורה ומוצרי חשמל','בית',houses,'movein','סט לכל בית',pick('movein','set'),{spec:'movein'});
  add('clean','ניקיון לפני כניסה','מ״ר',t.gross,'clean','כל השטח הבנוי',[['clean',1]]);
  add('move','הובלת דירה','בית',houses,'movein','שתי משפחות',[['move',1]]);
  add('furnish','ריהוט, וילונות ואביזרים','מ״ר',living,'movein','1,000–1,500 ₪ למ״ר לפי מדריכי בנייה',[['furnish',1]],{optional:true});
  add('rent','שכר דירה בזמן הבנייה','חודש',along(one,time.all),'living','מתחילת העבודות עד הכניסה',[['rent',1]],{optional:true});

  // ================= Design, fees and management =================
  section='soft';chapter='95';
  const above=plus(t.levels.G.gross,t.levels.F.gross,t.levels.A.gross);
  add('architect','אדריכל','מ״ר',above,'design','שטח מעל הקרקע',[['architect',1]]);
  add('interior','עיצוב פנים','מ״ר',above,'design','שטח מעל הקרקע',[['interior',1]],{optional:true});
  add('engineer','קונסטרוקטור','מ״ר',t.gross,'engineering','כל השטח הבנוי, כולל דיפון',[['engineer',1]]);
  add('soil','יועץ קרקע ומפה טופוגרפית','קומפ׳',one,'engineering','לפני תכנון הביסוס',[['soilReport',1],['permitSurvey',1]]);
  add('consultants','יועצי מערכות ובטיחות','קומפ׳',one,'engineering','תוכניות לכל תחום',[['consultants',1]]);
  add('lawyer','עורך דין','קומפ׳',one,'tender','חוזי קבלנים והסכם בין בעלי הבתים',[['lawyer',1]]);
  chapter='96';
  add('permit','אגרת בנייה','מ״ר',t.gross,'permit','כל השטח הבנוי. התעריף לשנת 2026',[['permit',1]]);
  add('waterFee','דמי הקמה למים ולביוב','מ״ר',t.gross,'permit','תעריף ארצי לצפיפות נמוכה',[['waterFee',1]]);
  add('levy','היטלי פיתוח עירוניים','מ״ר',t.gross,'permit','הערכה. ייתכן זיכוי על בנייה קודמת',[['levy',1]],{note:'הסכום האמיתי מופיע בדף ההיטלים של עיריית רעננה'});
  add('betterment','היטל השבחה','קומפ׳',one,'permit','לפי שומה, אם התוכנית השביחה את המגרש',[['betterment',1]],{optional:true});
  add('grid','חיבורי חשמל, מים, גז ותקשורת','בית',houses,'grid','חיבור נפרד לכל בית',[['gridFee',1],['services',1]]);
  chapter='97';
  add('supervise','ניהול ופיקוח','חודש',along(one,time.all),'supervision','מתחילת העבודות עד הכניסה',[['supervise',1]]);
  add('visits','ביקורי מתכננים באתר','ביקור',along(one,18),'supervision','יציקות, איטום, מערכות ומסירה',[['visits',1]]);
  add('responsible','אחראי לביצוע ולביקורת','קומפ׳',one,'ready','מינוי חובה לפני תחילת העבודות',[['responsible',1]]);
  add('form4','מפת עדות, בודקים ותיק טופס 4','קומפ׳',one,'form4','לשני הבתים',[['asMade',1],['form4',1]],{extra:[{key:'pipesFilm',n:houses},{key:'powerTest',n:houses}]});
  return {lines,mixes,pours,trucks:mixes.reduce((k,m)=>k+m.trips,0)+leanTrips,soilTrips:Math.ceil(haul/f.soilTruck),haul};
}
export type Bill=ReturnType<typeof bill>;
