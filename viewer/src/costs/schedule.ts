// Stage order matters: every stage depends only on stages above it.
// "raft+3" waits 3 calendar days after the raft ends; "floor~8" starts 8 working days after the floor starts.
export const phases={
  permit:'תכנון והיתר',site:'התארגנות וחפירה',cellar:'מרתף',shell:'שלד',systems:'מערכות',envelope:'מעטפת',interior:'גמרים בפנים',yard:'חצר ובריכה',handover:'בדיקות וכניסה',
} as const;
export type Phase=keyof typeof phases;
type Crew=readonly (readonly [string,number])[];
export interface Stage {phase:Phase;name:string;what:string;crew:Crew;after:readonly string[];min:number;tools?:string;check?:string;outdoor?:true;office?:true;fixed?:true}
const t=(phase:Phase,name:string,crew:Crew,after:string,min:number,what:string,o:Partial<Stage>={}):Stage=>
  ({phase,name,crew,after:after?after.split(' '):[],min,what,...o});
const out={outdoor:true} as const,office={office:true,fixed:true} as const;

export const stages={
  design:t('permit','תכנון אדריכלי ומפרט',[['אדריכל',1]],'',50,'תוכניות להיתר, תוכניות עבודה ובחירת מפרט. שינוי עכשיו עולה מעט, ובזמן הבנייה הוא יקר.',office),
  engineering:t('permit','קונסטרוקציה, קרקע ויועצים',[['מהנדסים ויועצים',3]],'design~25',40,'קידוח ניסיון ודוח קרקע, תוכנית דיפון, חישובים סטטיים, אינסטלציה, חשמל, מיזוג ובידוד.',{...office,check:'דוח הקרקע קובע רפסודה או כלונסאות'}),
  permit:t('permit','הגשה וקבלת היתר בנייה',[['אדריכל רישוי',1]],'engineering~20',130,'מידע להיתר, בקרת תכן, אישורי פיקוד העורף, כיבוי, תאגיד המים ועצים, תשלום אגרות.',{...office,check:'היתר חתום לפני כל עבודה בשטח'}),
  tender:t('permit','מכרז קבלנים וחוזים',[['מפקח',1]],'engineering',30,'שליחת כתב הכמויות לקבלנים, השוואת הצעות באותו מפרט, חוזה ולוח תשלומים לפי שלבים.',office),
  ready:t('permit','תנאים לתחילת עבודות',[['מפקח',1]],'permit tender',10,'מינוי אחראי לביצוע, חוזה עם מעבדה ועם אתר פסולת, ביטוח קבלני, הודעה לעירייה ותיעוד בתי השכנים.',{...office,check:'ביטוח בתוקף ואישור תחילת עבודות'}),

  setup:t('site','הקמת אתר',[['פועלים',3],['חשמלאי',1]],'ready',4,'גדר, שער ושילוט, מכולה ושירותים, חשמל ומים זמניים, סימון גבולות ומפלס אפס.',{...out,tools:'משאית מנוף, בובקט',check:'מודד מסמן גבולות ומפלס'}),
  clear:t('site','ניקוי המגרש ועצים',[['מפעיל',1],['גוזם',1],['פועלים',2]],'setup',2,'כריתה או העתקה לפי ההיתר, הגנה על עצים שנשארים, ניתוק תשתיות והריסה אם יש מבנה.',{...out,tools:'מיני מחפר, משאית'}),
  piles:t('site','כלונסאות דיפון',[['צוות קידוח',3],['ברזלנים',2]],'clear',3,'קידוח לאורך הגבול המזרחי, הורדת כלוב ברזל ויציקה באותו יום. הקיר מחזיק את הקרקע ליד השכן.',{...out,tools:'מכונת קידוח, מנוף, מערבלים',check:'קונסטרוקטור בודק קוטר, עומק וכלוב'}),
  cap:t('site','קורת ראש ובדיקות סוניות',[['טפסנים',2],['ברזלנים',2]],'piles+2',3,'חישוף ראשי הכלונסאות, קורה שמחברת ביניהם ובדיקה סונית לפני החפירה.',{...out,tools:'משאבת בטון',check:'כל הכלונסאות תקינים בבדיקה'}),
  dig:t('site','חפירת המרתף ופינוי עפר',[['מפעיל מחפר',1],['נהגי משאיות',3],['פועלים',1]],'cap+7',5,'חפירה בשלבים עד תחתית המצע. ליד הבית השכן חופרים במקטעים קצרים. העפר יוצא לאתר מורשה.',{...out,tools:'מחפר 20–30 טון, 3–4 משאיות',check:'יועץ קרקע מאשר תחתית. מעל 1.20 מ׳ אסור בלי הגנה'}),
  base:t('site','יישור, התזת בטון ומצע',[['מפעיל',1],['פועלים',4]],'dig',4,'יישור ידני, התזת בטון בין הכלונסאות, מצע סוג א׳ בשכבות של 20 ס״מ והידוק.',{...out,tools:'בובקט, מכבש, משאבת התזה',check:'בדיקת צפיפות 98%'}),

  lean:t('cellar','בטון רזה והדברה',[['פועלים',4]],'base',1,'הדברת טרמיטים ומשטח בטון של 5 ס״מ. הוא נותן בסיס נקי לאיטום ולברזל.',{...out,tools:'מערבל ומשאבה'}),
  sealBase:t('cellar','איטום מתחת לרפסודה',[['אוטמים',3]],'lean+2',3,'פריימר, יריעות או ממברנה ושכבת הגנה. משאירים קצה לחיבור לקירות.',{...out,tools:'מבערים',check:'מפקח איטום לפני הברזל'}),
  under:t('cellar','צנרת מתחת לרצפה והארקה',[['אינסטלטורים',2],['חשמלאי',1]],'sealBase',3,'ביוב, בורות שאיבה, שרוולים והארקת יסוד. אחרי היציקה אין גישה אליהם.',{...out,check:'בדיקת אטימות לצנרת וצילום'}),
  raft:t('cellar','רפסודה: ברזל, תבנית ויציקה',[['ברזלנים',5],['טפסנים',3]],'under',6,'שתי רשתות ברזל, קוצים לקירות, עצר מים ויציקה רציפה ביום אחד. אשפרה שבוע.',{...out,tools:'משאבת בום, מערבלים ברצף',check:'קונסטרוקטור בודק ברזל. דגימות מעבדה'}),
  bwalls:t('cellar','קירות מרתף וחצרות אנגליות',[['טפסנים',6],['ברזלנים',3]],'raft+3',10,'ברזל, תבניות משני הצדדים, שרוולים ויציקה בשתי מנות. מול הבית השכן התבנית חד־צדדית.',{...out,tools:'תבניות, מנוף, משאבה',check:'ברזל, שרוולים ועצר מים לפני סגירה'}),
  bslab:t('cellar','תקרת מרתף ומדרגות',[['טפסנים',6],['ברזלנים',4]],'bwalls+2',9,'תמיכות ותבנית, צנרת חשמל, פתחי מדרגות, ברזל ויציקה.',{...out,tools:'תמיכות, משאבה',check:'קונסטרוקטור וחשמלאי לפני יציקה'}),
  sealSide:t('cellar','איטום קירות וניקוז',[['אוטמים',3],['פועלים',1]],'bwalls+7',5,'ניקוי, רולקות, איטום, לוחות הגנה, צינור ניקוז ובורות חלחול.',{...out,check:'צילום וחתימה לפני שמכסים'}),
  backfill:t('cellar','מילוי חוזר מהודק',[['מפעיל',1],['פועלים',2]],'sealSide bslab+10',3,'מילוי בשכבות סביב הקירות. רק אחרי שתקרת המרתף מחזיקה את ראש הקירות.',{...out,tools:'בובקט, מהדק',check:'הידוק בכל שכבה'}),

  gwalls:t('shell','קומת קרקע: קירות, עמודים וממ״ד',[['טפסנים',6],['ברזלנים',3]],'bslab+3',7,'קירות הפרדה, עמודים, ארבעת קירות הממ״ד עם משקוף דלת ההדף והחלון.',{...out,tools:'תבניות, מנוף, משאבה',check:'מפקח לפני יציקת הממ״ד'}),
  gslab:t('shell','תקרת קומת קרקע ומדרגות',[['טפסנים',7],['ברזלנים',4]],'gwalls+2',9,'קורות מעל הוויטרינות, החלק התלוי מעל הכניסה הדרומית, צנרת, ברזל ויציקה.',{...out,tools:'תמיכות, משאבה',check:'קונסטרוקטור לפני יציקה'}),
  fwalls:t('shell','קומה א׳: קירות ועמודים',[['טפסנים',6],['ברזלנים',3]],'gslab+3',5,'קיר ההפרדה בין הבתים, עמודים ומדרגות לעליית הגג.',{...out,tools:'תבניות, מנוף, משאבה'}),
  fslab:t('shell','תקרת קומה א׳ ומרפסות גג',[['טפסנים',7],['ברזלנים',4]],'fwalls+2',9,'תקרה עם הנמכה במרפסות, שיפועים וקולטנים.',{...out,tools:'תמיכות, משאבה',check:'קונסטרוקטור לפני יציקה'}),
  attic:t('shell','קירות עליית הגג',[['טפסנים',5],['ברזלנים',2]],'fslab+3',5,'קירות בשיפוע, חגורה עליונה ועוגנים לקורות הגג.',{...out,tools:'תבניות, מנוף, משאבה',check:'גובה רכס +10.50 לפי מודד'}),
  roof:t('shell','גג עץ ורעפים',[['נגרי גגות',4]],'attic+5',10,'קורות, ציפוי עץ, בידוד, יריעה, רעפים, מרזבים וביטון בין הקורות.',{...out,tools:'מנוף, רתמות וקו חיים',check:'קונסטרוקטור בודק עיגון'}),
  blocks:t('shell','קירות בלוקים ומחיצות',[['בנאים',4],['פועלים',2]],'gslab+16 fslab+5',10,'בנייה מהקרקע למעלה, אחרי פירוק התמיכות. חגורות, משקופים וחיבור לעמודים.',{tools:'מנוף להעלאת משטחים',check:'מידות פתחים לפני הזמנת אלומיניום'}),
  poolShell:t('shell','שלד בריכה וחדר מכונות',[['טפסנים',3],['ברזלנים',2]],'backfill roof',6,'חפירה, ברזל, אביזרים בתוך הבטון ויציקה. אחרי שהמנוף כבר לא עומד בחזית.',{...out,tools:'מיני מחפר, משאבה',check:'בדיקת מילוי מים לפני חיפוי'}),
  shellDone:t('shell','קבלת השלד',[['מפקח',1]],'roof blocks',3,'בדיקת אנכיות, מפלסים ופתחים, דוחות מעבדה ותשלום אחרון לקבלן השלד.',{...office,check:'לא משחררים תשלום בלי דוחות מעבדה'}),

  frames:t('systems','מדידת אלומיניום ומשקופים עיוורים',[['מתקיני אלומיניום',2]],'blocks',3,'מדידה בשטח, הזמנה לייצור והתקנת מסגרות לטיח.',{check:'אישור מידות לפני ייצור'}),
  plumbing:t('systems','צנרת מים, ביוב וגז',[['אינסטלטורים',3]],'blocks',8,'מים בתוך שרוול, מכלים סמויים, דלוחין, קולטנים, ניקוז מזגנים וגז.',{check:'בדיקת לחץ וצילום כל קיר'}),
  electric:t('systems','צנרת וחיווט חשמל',[['חשמלאים',4]],'blocks',8,'קופסאות, צנרת, לוחות, מתח נמוך והכנות למצלמות ולתריסים.',{check:'סיור נקודות עם בעלי הבית לפני הטיח'}),
  hvac:t('systems','תשתית מיזוג וחימום',[['מתקיני מיזוג',3]],'plumbing~4',5,'צנרת גז, תעלות, ניקוזים ומקום למנועים.',{check:'בדיקת לחץ חנקן'}),
  roughDone:t('systems','בדיקת מערכות לפני סגירה',[['מפקח',1]],'plumbing electric hvac',2,'השוואה לתוכניות, תיקונים ותיעוד בתמונות.',{...office,check:'אחרי הטיח כל תוספת יקרה פי כמה'}),

  facade:t('envelope','פיגום, בידוד וטיח חוץ',[['טייחים',5],['פועלים',2]],'shellDone frames',10,'פיגום, איטום סביב פתחים, לוחות בידוד, הרבצה וטיח מיישר.',{...out,tools:'פיגום, משאבת טיח',check:'חוזק הדבקה של הבידוד'}),
  plaster:t('interior','טיח פנים',[['טייחים',7],['פועלים',1]],'roughDone',12,'רשתות בחיבורי בטון ובלוק, פינות, הרבצה וטיח מיישר. בממ״ד טיח תקני בלבד.',{tools:'משאבת טיח',check:'מישוריות וזוויות בקירות המטבח'}),
  windows:t('envelope','התקנת חלונות, ויטרינות ותריסים',[['מתקיני אלומיניום',4]],'frames+45 plaster facade~8',6,'התקנה, איטום, זיגוג ותריסים. הזכוכיות הגדולות נכנסות במנוף.',{tools:'מנוף עם ונטוזה',check:'בדיקת המטרה לפתחים'}),
  render:t('envelope','שליכט, אבן ופירוק פיגום',[['טייחים',4],['סתתים',2]],'facade+14 windows',7,'גמר צבעוני, אבן סביב הכניסות, מרזבים ופירוק הפיגום.',{...out,tools:'פיגום'}),
  terraces:t('envelope','איטום וריצוף מרפסות הגג',[['אוטמים',2],['רצפים',2]],'facade',8,'שיפועים, איטום, בדיקת הצפה של 72 שעות, בידוד וריצוף.',{...out,check:'הצפה 72 שעות לפני ריצוף'}),

  wetSeal:t('interior','איטום חדרים רטובים',[['אוטמים',2]],'plaster+10',5,'רולקות, שתי שכבות איטום ובדיקת הצפה בכל חדר.',{check:'הצפה 72 שעות בכל חדר'}),
  floor:t('interior','מדה וריצוף פנים',[['רצפים',5],['פועלים',2]],'wetSeal+3',12,'חימום רצפתי אם נבחר, מדה, ריצוף מהקומה העליונה למטה והגנה בלוחות גבס.',{check:'גובה אחיד בין הריצוף, המדרגות והוויטרינות'}),
  wetTiles:t('interior','חיפוי חדרי רחצה',[['רצפים',4]],'floor~8',8,'חיפוי, נישות, תעלות ניקוז ושיפועים.',{check:'שיפוע לניקוז בכל מקלחת'}),
  gypsum:t('interior','תקרות וסינרים מגבס',[['גבסנים',4]],'windows floor~5',6,'הנמכות, סינרים לתעלות, פתחי שירות ותאורה סמויה.',{check:'גישה לשסתומים ולמסננים'}),
  stairs:t('interior','חיפוי מדרגות ואדנים',[['סתתים',3]],'floor',4,'מדידה, ייצור והנחה של מדרגות ואדנים.'),
  paint1:t('interior','שפכטל ושכבות צבע ראשונות',[['צבעים',7]],'gypsum floor stairs',10,'שתי שכבות שפכטל, ליטוש, יסוד ושכבה ראשונה.'),
  kitchen:t('interior','מטבחים, אי ומשטחים',[['נגרים',4],['מתקין שיש',1]],'floor+45 paint1',6,'מדידה אחרי הריצוף, ייצור של כ־45 יום, הרכבה, מדידת משטח והתקנה.',{check:'נקודות מים, חשמל וגז מול התוכנית'}),
  doors:t('interior','דלתות פנים וכניסה',[['מתקיני דלתות',3]],'paint1',3,'משקופים, כנפיים, ידיות ודלתות הכניסה.'),
  wardrobes:t('interior','ארונות קיר',[['נגרים',3]],'paint1',4,'הרכבה והתאמה לקיר ולתקרה.'),
  rails:t('interior','מעקות מדרגות ומרפסות',[['מסגרים',3]],'stairs paint1 terraces',4,'עיגון, זכוכית או מוטות ובדיקת יציבות.',{check:'גובה 105 ס״מ ומרווחים עד 10 ס״מ'}),
  sanitary:t('interior','כלים סניטריים',[['אינסטלטורים',3]],'wetTiles paint1',4,'אסלות, ארונות, ברזים, מקלחונים וחיבור מטבח.'),
  fixtures:t('interior','אביזרי חשמל ותאורה',[['חשמלאים',4]],'paint1',5,'מפסקים, שקעים, לוחות, גופים, מצלמות ואינטרקום.'),
  acUnits:t('interior','התקנה והפעלה של המיזוג',[['מתקיני מיזוג',3]],'paint1',4,'יחידות פנים וחוץ, גריל, ויסות והדרכה.'),
  paint2:t('interior','צבע סופי ותיקונים',[['צבעים',5]],'kitchen doors wardrobes rails sanitary fixtures acUnits',4,'תיקונים אחרי ההתקנות, שכבה אחרונה ואיטום סיליקון.'),

  utilities:t('yard','תשתיות בחצר',[['אינסטלטורים',2],['מפעיל',1],['פועלים',1]],'render backfill',5,'ביוב עד הרחוב, מים, ניקוז, חשמל, תקשורת ונישות.',{...out,tools:'מיני מחפר',check:'צילום קווים לפני כיסוי'}),
  fences:t('yard','חומות, גדרות ושערים',[['בנאים',3],['פועלים',2]],'utilities',6,'יסודות, חומת רחוב, גדרות, פשפשים ונישת אשפה.',out),
  poolFinish:t('yard','גמר בריכה והפעלה',[['צוות בריכה',4]],'poolShell utilities',7,'איטום, פסיפס, אבן שפה, משאבה, מסנן ומילוי מים.',{...out,check:'גדר או כיסוי בטיחות לפני מילוי'}),
  paving:t('yard','חניות, שבילים ומשטחים',[['רצפים',5]],'fences',7,'מצע מהודק, אבני שפה, ארבע חניות ומשטחי חוץ.',{...out,tools:'בובקט, מהדק',check:'שיפוע מים מהבית החוצה'}),
  garden:t('yard','גינון, השקיה ותאורה',[['גננים',3]],'paving poolFinish',4,'אדמת גן, השקיה, שתילה, דשא ותאורה.',out),

  tests:t('handover','בדיקות ואישורים',[['בודקים מוסמכים',2]],'paint2 paving',8,'חשמל, גז, לחץ מים, אטימות הממ״ד, צילום ביוב, חיטוי מים, כיבוי ומפת עדות.',{...office,check:'כל הדוחות תקינים'}),
  form4:t('handover','ביקורת וקבלת טופס 4',[['אדריכל',1]],'tests',25,'הגשת התיק, ביקורת העירייה ותיקון הערות. מאפשר אכלוס וחיבור קבוע.',{...office,check:'אסור לגור בבית לפני האישור'}),
  grid:t('handover','חיבור קבוע לחשמל ולמים',[['חשמלאי',1]],'form4',8,'התקנת מונים, החלפת החיבור הזמני והפעלת כל המערכות.',{fixed:true}),
  clean:t('handover','ניקיון ותיקונים אחרונים',[['צוות ניקיון',6]],'garden form4~12',3,'ניקוי אבק וזכוכיות, רשימת תיקונים וסימון ליקויים לקבלנים.'),
  movein:t('handover','הובלה וכניסה לבית',[['מובילים',4]],'grid clean',2,'הובלה, הרכבת רהיטים והדרכה על המערכות. שומרים 10% מהתשלומים עד סוף התיקונים.',{fixed:true}),
} satisfies Record<string,Stage>;
export type StageId=keyof typeof stages;
export const stageIds=Object.keys(stages) as StageId[];

// Costs that run alongside the work instead of driving it.
export const spans={
  shellRun:['ניהול האתר בשלב השלד','setup','shellDone'],
  finishRun:['ניהול האתר בשלב הגמרים','frames','clean'],
  supervision:['פיקוח צמוד','setup','movein'],
  living:['עלויות עד הכניסה','setup','movein'],
} satisfies Record<string,readonly [string,StageId,StageId]>;
export type SpanId=keyof typeof spans;
export type WorkId=StageId|SpanId;

// ---------- Calendar ----------
export const dayOf=(iso:string)=>Math.round(Date.parse(iso+'T00:00:00Z')/864e5);
export const isoOf=(day:number)=>new Date(day*864e5).toISOString().slice(0,10);
export const monthOf=(day:number)=>isoOf(day).slice(0,7);
const hebrew=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',timeZone:'UTC'}),holidays=new Map<number,boolean>();
function holiday(day:number){
  let off=holidays.get(day);
  if(off===undefined){
    const parts=hebrew.formatToParts(new Date(day*864e5)),get=(type:string)=>parts.find(p=>p.type===type)?.value??'';
    const d=Number(get('day')),m=get('month');
    off=m==='Tishri'&&(d<3||d===9||d===10||d>14&&d<23)||m==='Nisan'&&d>13&&d<22||m==='Iyar'&&d===5||m==='Sivan'&&d===6;
    holidays.set(day,off);
  }
  return off;
}
export function working(day:number,week:5|6){
  const weekday=(day+4)%7;
  return weekday<week&&!holiday(day);
}
// One winter working day in seven is lost to rain in open-air stages.
const rainy=(day:number)=>['12','01','02'].includes(monthOf(day).slice(5))&&day%7===2;

// `share` is the part of the stage in which its crew is on site; the rest is coordination and waiting.
export interface Task {id:StageId;stage:Stage;days:number;crew:number;effort:number;share:number;start:number;end:number;dates:number[];driver?:StageId;critical:boolean}
export interface TaskEdit {crew?:number;days?:number}
export const crewOf=(s:Stage)=>s.crew.reduce((n,[,k])=>n+k,0);
export function schedule(effort:Partial<Record<WorkId,number>>,start:string,week:5|6,edits:Readonly<Record<string,TaskEdit>>={},slack=0){
  const tasks={} as Record<StageId,Task>;
  const open=(day:number,s:Stage)=>working(day,week)&&!(s.outdoor&&rainy(day));
  for(const id of stageIds){
    const s:Stage=stages[id],edit=edits[id]??{},crew=edit.crew??crewOf(s),work=effort[id]??0;
    // A larger crew shortens the work, but not below a third of the usual minimum.
    const least=s.fixed?s.min:Math.max(1,Math.ceil(s.min*Math.max(1/3,Math.min(1,crewOf(s)/crew))));
    const busy=s.fixed?s.min:Math.max(least,Math.ceil(work/crew-.05));
    const days=edit.days??(s.fixed?s.min:Math.round(busy*(1+slack/100)));
    let from=dayOf(start),driver:StageId|undefined;
    for(const rule of s.after){
      const [,key,sign,lag]=/^(\w+?)(?:([+~])(\d+))?$/.exec(rule)!,before=tasks[key as StageId];
      let at=before.end+1+(sign==='+'?Number(lag):0);
      if(sign==='~')at=(before.dates[Math.min(Number(lag),before.dates.length-1)]??before.end)+1;
      if(at>from||driver===undefined){if(at>=from){from=at;driver=key as StageId;}}
    }
    const dates:number[]=[];
    for(let day=from;dates.length<days;day++)if(open(day,s))dates.push(day);
    tasks[id]={id,stage:s,days,crew,effort:work,share:Math.min(1,busy/days),start:dates[0],end:dates[dates.length-1],dates,driver,critical:false};
  }
  for(let id:StageId|undefined='movein';id;id=tasks[id].driver)tasks[id].critical=true;
  return tasks;
}
export type Tasks=ReturnType<typeof schedule>;
export function spanDates(tasks:Tasks,id:SpanId,week:5|6){
  const [,a,b]=spans[id],dates:number[]=[];
  for(let day=tasks[a].start;day<=tasks[b].end;day++)if(working(day,week))dates.push(day);
  return dates;
}
export const monthsBetween=(from:number,to:number)=>Math.round((to-from+1)/30.44*10)/10;
