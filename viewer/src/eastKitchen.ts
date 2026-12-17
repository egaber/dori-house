import { defaultFrontDoor,doorPier,openingWidth,type FrontDoorDesign } from './frontDoor';
import { fitted,footprint,stop,win,type Gap,type Item,type Level,type Rect,type Wall } from './plan';

export interface EastKitchenDesign { eastCabinets:boolean; eastOffset:number; worktopWindow:number }
type Settings=Partial<EastKitchenDesign&FrontDoorDesign>;
export const eastDoorAt=11.18;
export const eastRun=fitted({k:'kitchen',fit:'window-run'},9.15,15.63,4.98,.60,0);
export const worktopSpan={id:'G03',at:7.98,min:244,max:Math.round(eastRun.w*100)};
export const worktopView=stop('Worktop window',[eastRun.x,11.65],[eastRun.x,15.94],-.04,78,58);
export const eastKitchenView=stop('East kitchen glass',[7.56,11.66],[11.43,14.10],-.118,89,64);
export const eastKitchenGlass='Kitchen glass';
export const refrigerator=.86,pantry=.42,islandShift=.70;
const width=refrigerator+2*pantry,depth=.64;
const end=footprint(eastRun).y-.05;
const start=eastDoorAt+openingWidth(defaultFrontDoor)+doorPier;
export const eastBankFace=11.75-.02-depth;

export function worktopWidth(cm:number){
  return Number.isFinite(cm)?Math.max(worktopSpan.min,Math.min(worktopSpan.max,Math.round(cm))):worktopSpan.min;
}
export function worktopGeometry(width:number){
  // The drawn window centre is 5 cm east of the counter centre. Grow to both ends without a jump.
  const t=(width-worktopSpan.min)/(worktopSpan.max-worktopSpan.min);
  return {at:worktopSpan.at+(footprint(eastRun).x-worktopSpan.at)*t,w:width/100};
}
export function withWorktopWindow(w:Wall,cm=worktopSpan.min):Wall{
  const width=worktopWidth(cm);
  if(width===worktopSpan.min)return w;
  return {...w,gaps:w.gaps.map(g=>g.id===worktopSpan.id?{...g,...worktopGeometry(width)}:g)};
}

// G11 can grow towards the kitchen. Keep the same pier for the glass and the cabinet travel.
export function kitchenFront(l:Level,w:Wall):Wall{
  if(!l.eastKitchen||!w.gaps.some(g=>g.id==='G11'))return w;
  return {...w,gaps:[...w.gaps,win(eastKitchenGlass,start,end-start,l.clear,0)]};
}
export function eastGlassWidth(d:Settings){
  const jamb=eastDoorAt+openingWidth({...defaultFrontDoor,...d})+doorPier;
  return end-Math.max(jamb,start);
}
export function eastTravel(d:Settings){
  return Math.round(100*(eastGlassWidth(d)-width));
}
export function readEastKitchen(params:URLSearchParams,east:boolean,door:FrontDoorDesign):EastKitchenDesign{
  const cm=params.get('eastOffset'),span=params.get('worktopWindow');
  return {eastCabinets:east&&params.get('eastCabinets')==='on',
    worktopWindow:east&&span&&/^\d{1,3}$/.test(span)?worktopWidth(+span):worktopSpan.min,
    eastOffset:east&&cm&&/^\d{1,3}$/.test(cm)?Math.min(+cm,eastTravel(door)):0};
}
export function writeEastKitchen(params:URLSearchParams,d:EastKitchenDesign){
  if(d.worktopWindow!==worktopSpan.min)params.set('worktopWindow',String(d.worktopWindow));else params.delete('worktopWindow');
  if(d.eastCabinets)params.set('eastCabinets','on');else params.delete('eastCabinets');
  if(d.eastOffset)params.set('eastOffset',String(d.eastOffset));else params.delete('eastOffset');
}
export function eastBank(d:Settings){
  const offset=Math.max(0,Math.min(d.eastOffset??0,eastTravel(d)));
  return fitted({k:'fridge',fit:'bank'},eastBankFace+depth/2,end-width/2-offset/100,width,depth,-90);
}
export function withEastKitchen(l:Level,d:Settings,items:Item[]){
  if(!l.eastKitchen||!d.eastCabinets)return items;
  return [...items.map(i=>i.k==='island'&&i.fit==='oak'?{...i,x:i.x-islandShift}:i),eastBank(d)];
}
export function clearKitchenGlass(g:Gap,bank:Rect){
  if(g.id!==eastKitchenGlass)return [g];
  if(bank.Y<=g.at||bank.y>=g.at+g.w)return [g];
  return [{...g,id:g.id+'-entry',w:bank.y-g.at},{...g,id:g.id+'-sink',at:bank.Y,w:g.at+g.w-bank.Y}].filter(g=>g.w>.001);
}
