import { X } from 'lucide-react';
import { ceilingOptions } from './homeDesign';
import type { HomeDesign } from './homeDesign';

export function HomePanel({design,select,close,canSwap}:{
  design:HomeDesign;select:(change:Partial<HomeDesign>)=>void;close:()=>void;canSwap:boolean;
}){
  return <aside className="kitchenPanel homePanel" id="home-panel" aria-label="אפשרויות עיצוב הבית" dir="rtl">
    <div className="kitchenTitle"><div><h2>אפשרויות עיצוב</h2><span>השינויים נשמרים בקישור ומופיעים גם בצילומים</span></div>
      <button className="iconButton" aria-label="סגירת אפשרויות עיצוב" onClick={close}><X/></button></div>
    <div className="homeOptions">
      <button aria-pressed={!design.gardenTrees} onClick={()=>select({gardenTrees:!design.gardenTrees})}>הסתרת עצי תלת־ממד בגינה</button>
      <button aria-pressed={design.pergola} onClick={()=>select({pergola:!design.pergola})}>פרגולה לאורך חזית הגינה הצפונית</button>
      <label>הנמכת תקרת גבס — 15 ס״מ
        <select aria-label="אזור הנמכת גבס" value={design.ceiling} onChange={e=>{
          const ceiling=e.target.value;
          if(Object.hasOwn(ceilingOptions,ceiling))select({ceiling:ceiling as HomeDesign['ceiling']});
        }}>{Object.entries(ceilingOptions).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      </label>
      <button disabled={!canSwap} aria-pressed={design.kitchenSwap} onClick={()=>select({kitchenSwap:!design.kitchenSwap})}>החלפת מקרר ותנור עם עמדת הקפה</button>
      {!canSwap&&<p>החלפה זמינה בתכניות עם קיר מכשירים ועמדת קפה.</p>}
      <button aria-pressed={design.curtains} onClick={()=>select({curtains:!design.curtains})}>וילונות לבנים בכל הבית</button>
      <button aria-pressed={design.flooring==='herringbone'} onClick={()=>select({flooring:design.flooring==='original'?'herringbone':'original'})}>רצפת פישבון באזורים היבשים</button>
      <label>ארונות הכניסה הצפונית
        <select aria-label="ארונות כניסה" value={design.entryStorage} onChange={e=>{
          const entryStorage=e.target.value;
          if(entryStorage==='all'||entryStorage==='bench'||entryStorage==='bench-plus')select({entryStorage});
        }}>
          <option value="all">כל הארונות</option><option value="bench">יחידת הישיבה בלבד</option><option value="bench-plus">יחידת הישיבה וארון נוסף אחריה</option>
        </select>
      </label>
      <p>הארון הנוסף ברוחב 60 ס״מ. הדלת הנסתרת לחדר נשארת פעילה. הפרגולה וההנמכות הן להמחשה, לא תכנון לביצוע.</p>
    </div>
  </aside>;
}
