import type { Light } from './options';

const rad=Math.PI/180,latitude=32.1799155*rad,longitude=34.8606254;
const hour=3600000,minuteMs=60000;
const israelHour=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',hourCycle:'h23'});
// The garden axis is perpendicular to Yaakov Dori on the north-up road map, not a survey bearing.
export const mapBearing=14;
export interface SunSettings { date:string; minute:number; bearing:number }
export const clock=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
export const validBearing=(bearing:number)=>Number.isInteger(bearing*10)&&Math.abs(bearing)<=90;

// USNO approximate solar coordinates, days from J2000.0. Convert right ascension
// to the equation of time, wrapping across 0° before converting to minutes.
function coordinates(utc:number){
  const days=(utc-Date.UTC(2000,0,1,12))/86400000;
  const anomaly=(357.529+.98560028*days)*rad,mean=(280.459+.98564736*days)%360;
  const ecliptic=(mean+1.915*Math.sin(anomaly)+.020*Math.sin(2*anomaly))*rad;
  const tilt=(23.439-.00000036*days)*rad;
  const ascension=Math.atan2(Math.cos(tilt)*Math.sin(ecliptic),Math.cos(ecliptic))/rad;
  const equation=4*((mean-ascension+540)%360-180);
  return {declination:Math.asin(Math.sin(tilt)*Math.sin(ecliptic)),noon:720-4*longitude-equation};
}

function daylightTimes(day:number){
  const offset=(Number(israelHour.format(day+12*hour))-12)*60;
  const {noon}=coordinates(day+10*hour);
  function event(side:number){
    const at=coordinates(day+(noon+side*360)*minuteMs);
    // The apparent upper limb reaches a level horizon at about -0.833° centre elevation.
    const arc=Math.acos((Math.sin(-.833*rad)-Math.sin(latitude)*Math.sin(at.declination))/
      (Math.cos(latitude)*Math.cos(at.declination)));
    return Math.round(offset+at.noon+side*4*arc/rad);
  }
  return {sunrise:event(-1),noon:Math.round(offset+noon),sunset:event(1)};
}

export function sunAt({date,minute,bearing}:SunSettings){
  const day=Date.parse(`${date}T00:00:00Z`);
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date||
    !Number.isInteger(minute)||minute<0||minute>=1440||!validBearing(bearing))return null;
  // Resolve wall time independently of the computer's zone. Prefer standard time
  // in the repeated autumn hour and reject the skipped spring hour.
  const local=day+minute*minuteMs;
  const offset=[2,3].find(h=>Number(israelHour.format(local-h*hour))===Math.floor(minute/60));
  if(!offset)return null;
  const {declination,noon}=coordinates(local-offset*hour);
  const angle=(minute-offset*60-noon)*rad/4;
  const east=-Math.cos(declination)*Math.sin(angle);
  const north=Math.cos(latitude)*Math.sin(declination)-Math.sin(latitude)*Math.cos(declination)*Math.cos(angle);
  const up=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle);
  const azimuth=(Math.atan2(east,north)/rad+360)%360,elevation=Math.asin(up)/rad;
  // Plan +Y (garden) is world -Z. This is the direction TO the sun, not the shadow.
  const a=(azimuth-bearing)*rad,horizontal=Math.hypot(east,north);
  const direction={x:horizontal*Math.sin(a),y:up,z:-horizontal*Math.cos(a)};
  const sky:Light=elevation<=0?'night':elevation<12?'late':'day';
  return {date,minute,bearing,offset,azimuth,elevation,direction,sky,...daylightTimes(day)};
}
export type SunPosition=NonNullable<ReturnType<typeof sunAt>>;
export const defaultSun=sunAt({date:'2026-06-21',minute:720,bearing:mapBearing})!;
export type Lighting=Light|SunPosition;
export const lightingKeys=['light','sunDate','sunTime','sunBearing'] as const;

export function readLighting(params:URLSearchParams):Lighting|null{
  const light=params.get('light')??'day';
  if(light==='day'||light==='late'||light==='night')return light;
  if(light!=='solar')return null;
  const date=params.get('sunDate')??defaultSun.date,time=params.get('sunTime')??clock(defaultSun.minute);
  const bearing=params.get('sunBearing')??String(mapBearing);
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!/^-?\d+(\.\d)?$/.test(bearing))return null;
  return sunAt({date,minute:Number(time.slice(0,2))*60+Number(time.slice(3)),bearing:Number(bearing)});
}
export function writeLighting(params:URLSearchParams,choice:Lighting){
  for(const key of lightingKeys)params.delete(key);
  if(typeof choice==='string'){
    if(choice!=='day')params.set('light',choice);
  }else{
    params.set('light','solar');
    params.set('sunDate',choice.date);params.set('sunTime',clock(choice.minute));
    if(choice.bearing!==mapBearing)params.set('sunBearing',String(choice.bearing));
  }
}
