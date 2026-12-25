export interface Assumption {group:string;label:string;unit:string;value:number;low:number;high:number;note?:string}
const f=(group:string,label:string,unit:string,value:number,low:number,high:number,note?:string):Assumption=>({group,label,unit,value,low,high,note});
const size='מידות השלד',soil='חפירה וביסוס',steel='ברזל לכל מ״ק בטון',waste='פחת והובלה',points='נקודות וגמר',money='כסף ועבודה';

// Everything the drawings do not state. Structural values stay editable until the engineer's plans arrive.
export const assumptions={
  slab:f(size,'עובי תקרות בטון','מ׳',.20,.16,.35,'תקרה מקשית. הקונסטרוקטור קובע'),
  raft:f(size,'עובי רפסודה','מ׳',.40,.25,.70,'40 ס״מ מקובל לבית עם מרתף'),
  beam:f(size,'עומק קורות מתחת לתקרה','מ׳',.35,.15,.80),
  spans:f(size,'קורות פנים לכל מ״ר תקרה','מ׳/מ״ר',.10,0,.40,'מפתחים גדולים מעל הסלון והפינות התלויות'),
  columnEvery:f(size,'מרחק בין עמודים בקירות בלוקים','מ׳',3.2,2,5),
  column:f(size,'שטח חתך עמוד','מ״ר',.10,.04,.25,'20×50 ס״מ'),
  belt:f(size,'חתך חגורה בקיר בלוקים','מ״ר',.04,.02,.09,'חגורה אופקית אחת בכל קומה, 20×20 ס״מ'),
  safeSlab:f(size,'תוספת עובי לתקרת הממ״ד','מ׳',.10,0,.25),
  stairWaist:f(size,'עובי משטח מדרגות','מ׳',.15,.12,.22),
  poolDepth:f(size,'עומק בריכה ממוצע','מ׳',1.40,1,2.2,'בתוכנית מסומן רק שיפוע 5%'),

  lean:f(soil,'עובי בטון רזה','מ׳',.05,.03,.10),
  subbase:f(soil,'מצע מהודק מתחת לרפסודה','מ׳',.20,0,1,'דוח הקרקע קובע. יש מגרשים שנדרשו בהם 60 ס״מ'),
  ground:f(soil,'קרקע קיימת מתחת ל־±0.00','מ׳',.15,-.5,1.5,'לפי מפה טופוגרפית'),
  workspace:f(soil,'מרווח עבודה סביב המרתף','מ׳',.80,0,2),
  slope:f(soil,'תוספת לרמפה ולשיפועים','%',8,0,40),
  swell:f(soil,'מקדם תפיחה של עפר חפור','×',1.25,1.05,1.5),
  pileEvery:f(soil,'מרחק בין כלונסאות דיפון','מ׳',.65,.5,1.5),
  pileLength:f(soil,'אורך כלונס דיפון','מ׳',7.5,4,15),
  footings:f(soil,'שטח מבנה לכל כלונס ביסוס','מ״ר',12,6,25,'רלוונטי רק בביסוס כלונסאות'),
  footingLength:f(soil,'אורך כלונס ביסוס','מ׳',10,6,20),

  kgRaft:f(steel,'רפסודה','ק״ג/מ״ק',105,70,150),
  kgBasement:f(steel,'קירות מרתף וחצרות','ק״ג/מ״ק',95,60,140),
  kgWall:f(steel,'קירות בטון בקומות','ק״ג/מ״ק',90,60,130),
  kgColumn:f(steel,'עמודים','ק״ג/מ״ק',190,120,280),
  kgBeam:f(steel,'קורות','ק״ג/מ״ק',170,110,240),
  kgSlab:f(steel,'תקרות','ק״ג/מ״ק',105,75,140),
  kgStair:f(steel,'מדרגות','ק״ג/מ״ק',115,80,150),
  kgSafe:f(steel,'ממ״ד','ק״ג/מ״ק',140,110,200),
  kgBelt:f(steel,'חגורות','ק״ג/מ״ק',120,80,160),
  kgPile:f(steel,'כלונסאות דיפון וקורת ראש','ק״ג/מ״ק',100,60,140),
  kgPool:f(steel,'בריכה','ק״ג/מ״ק',110,80,160),

  concreteWaste:f(waste,'פחת בטון','%',4,2,8),
  steelWaste:f(waste,'פחת ברזל','%',4,2,8),
  blockWaste:f(waste,'פחת בלוקים','%',5,3,10),
  tileWaste:f(waste,'פחת אריחים','%',10,5,20,'אריחים גדולים או הנחה באלכסון מגדילים את הפחת'),
  mixer:f(waste,'בטון בכל מערבל','מ״ק',9,6,12),
  soilTruck:f(waste,'נפח משאית עפר','מ״ק',12,8,20),
  steelTruck:f(waste,'ברזל בכל הובלה','טון',6,2,15),
  debris:f(waste,'פסולת בניין לכל מ״ר בנוי','מ״ק',.14,.05,.3),

  lightPoints:f(points,'נקודות מאור לכל מ״ר','נק׳',.45,.2,1),
  socketPoints:f(points,'נקודות שקע לכל מ״ר','נק׳',.60,.3,1.2),
  dataPoints:f(points,'נקודות תקשורת לכל מ״ר','נק׳',.09,0,.3),
  tileHeight:f(points,'גובה חיפוי בחדרים רטובים','מ׳',2.40,1.2,3),
  closetHeight:f(points,'גובה ארונות קיר','מ׳',2.60,2,3),

  dayCost:f(money,'עלות פועל ליום עבודה','₪',900,500,1500,'כ־20,000 ₪ לחודש לפועל. קובע כמה ימי עבודה נגזרים ממחיר העבודה'),
  slack:f(money,'מרווח לתיאום בין קבלנים','%',40,0,100,'בית גדול עם מרתף ובריכה נבנה בפועל ב־18–24 חודשים'),
  shellProfit:f(money,'תקורה ורווח של קבלן השלד','%',12,0,25),
  finishProfit:f(money,'תקורה ורווח של קבלן ראשי בגמרים','%',0,0,20,'0 כשהבעלים מזמין קבלני משנה ישירות. קבלן מפתח: בדרך כלל 10–15'),
  insurance:f(money,'ביטוח עבודות קבלניות מעלות הביצוע','%',.3,.2,.8),
  contingency:f(money,'בלתי צפוי מראש','%',8,0,20),
  vat:f(money,'מע״מ','%',18,0,25),
} satisfies Record<string,Assumption>;
export type FactorKey=keyof typeof assumptions;
export type Factors=Record<FactorKey,number>;
export const factorKeys=Object.keys(assumptions) as FactorKey[];
export const defaultFactors=Object.fromEntries(factorKeys.map(k=>[k,assumptions[k].value])) as Factors;
