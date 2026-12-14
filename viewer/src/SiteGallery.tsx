import { useState } from 'react';
import { ArrowLeft,ArrowRight,ArrowUpRight } from 'lucide-react';

const address='יעקב דורי 50, רעננה, ישראל';
const streetMapUrl=`https://www.google.com/maps/search/?${new URLSearchParams({api:'1',query:address})}`;
export function StreetLink(){
  return <a className="siteReference" href={streetMapUrl} target="_blank" rel="noopener noreferrer"
    title="Open Yaakov Dori 50, Ra'anana in Google Maps, then select Street View">Google Maps · South<ArrowUpRight/></a>;
}

const photos=import.meta.glob<string>('./assets/site/reference-*.webp',{eager:true,import:'default'});
const captions=[
  'Right boundary · white wall and neighbouring timber roof',
  'Left boundary · climbing plants and neighbouring house',
  'Looking toward the rear of the plot',
  'Rear corner · planting and green gate',
  'Rear-right corner · palms and boundary wall',
  'Rear boundary · green gate between the neighbours',
  'Existing palms along the right boundary',
  'Looking toward the street beside the timber-gabled neighbour',
  'Right neighbour · timber gable and weathered wall',
  'Street end · left neighbouring house',
  'Street frontage · lattice fence and opposite houses',
  'Full plot · street to rear',
  'Full plot · beneath the existing tree canopy',
  'Full plot · neighbouring walls and rear planting',
];
export function SiteGallery(){
  const [index,setIndex]=useState(2);
  const step=(d:number)=>setIndex(i=>(i+d+captions.length)%captions.length);
  return <section className="siteGallery" aria-label="Real plot photographs">
    <aside className="streetAccess" dir="rtl" aria-label="Southern street frontage">
      <h3>החזית הדרומית · הבית הקדמי</h3>
      <p>כדי לראות את רחוב יעקב דורי ואת הבניין ממול מתוך הסלון, בחרו <b dir="ltr">Real site</b> ובתפריט נקודות המבט <b dir="ltr">Yaakov Dori · south view</b>. למבט מלמעלה בחרו <b dir="ltr">Yaakov Dori · terrace</b>.</p>
      <p>המדרכות, הכביש, העצים והבניין ממול נבנו בתלת־ממד לפי התמונות. המרחקים והגבהים משוערים. למבט מהחצר חזרה אל הבית בחרו <b dir="ltr">South frontage · front house</b>.</p>
      <StreetLink/>
      <p>הקישור פותח את יעקב דורי 50, רעננה בלשונית נפרדת. אפשר לבחור שם Street View להשוואה. הסיור המקומי אינו מסונכרן עם Google Maps ולא מוטמעים בו צילומי Google.</p>
    </aside>
    <p dir="rtl">תמונות המגרש · 7 בדצמבר 2026. הצילומים משולבים בצדי המגרש ומאחור. ההתאמה משוערת ואינה מדידה או סריקת תלת־ממד.</p>
    <figure>
      <img src={photos[`./assets/site/reference-${String(index).padStart(2,'0')}.webp`]} alt={captions[index]}/>
      <figcaption><button className="iconButton" aria-label="Previous site photograph" onClick={()=>step(-1)}><ArrowLeft/></button>
        <span aria-live="polite">{index+1} / {captions.length} · {captions[index]}</span>
        <button className="iconButton" aria-label="Next site photograph" onClick={()=>step(1)}><ArrowRight/></button></figcaption>
    </figure>
    <div className="siteThumbnails">{captions.map((caption,i)=><button key={caption} aria-label={`Site photo ${i+1}: ${caption}`} aria-pressed={i===index} onClick={()=>setIndex(i)}>
      <img src={photos[`./assets/site/reference-${String(i).padStart(2,'0')}.webp`]} alt="" loading="lazy"/><span>{i+1}</span>
    </button>)}</div>
  </section>;
}
