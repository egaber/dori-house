import { decodeFurniture,encodeFurniture,validVariations,type Variations } from './edits';
import { isCentralPlan,readTvHeight,writeTvHeight } from './centralDesign';
import { readEastKitchen,writeEastKitchen } from './eastKitchen';
import { frontDoorKeys,readFrontDoor,writeFrontDoor } from './frontDoor';
import { readDesign,writeDesign } from './gardenDesign';
import { entryKeys,heightKeys,readEntry,readHeights,writeEntry,writeHeights } from './homeDesign';
import { livingKeys,readLiving,writeLiving } from './living';
import { readNorthDining,writeNorthDining } from './northDining';
import { readParking,writeParking } from './parking';
import { readStyles,writeStyles } from './designLibrary';
import { readGarden,writeGarden } from './gardenChoices';
import { readStones,writeStones } from './stones';
import { pergolaKeys,readPergola,writePergola } from './pergolaDesign';
import { lightingKeys,readLighting,writeLighting } from './solar';
import { isEmpty,readModelEdits,writeModelEdits } from './structure';
import type { planChoices } from './options';

export class PlanStoreError extends Error {
  constructor(readonly code:'invalid'|'version'|'name'|'missing'|'conflict'|'storage'|'quota'|'model',message:string){
    super(message);
    this.name='PlanStoreError';
  }
}
export function invalid():never{
  throw new PlanStoreError('invalid','Invalid or damaged house plan. Your current work is unchanged.');
}
export const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

type Base=typeof planChoices[number]['id'];
// This must describe the target sheet, not the model loaded by options.ts.
const switchback:Record<Base,boolean>={
  main:false,placement:false,cinema:false,central:false,'north-tv':false,kitchen:true,living:true,north:true,east:true,sketch:true,
};
function isBase(value:unknown):value is Base{
  return typeof value==='string'&&Object.hasOwn(switchback,value);
}

// V1 stores the non-default wire values emitted by viewUrl, never a URL.
const presets={
  office:['bridge'],mesh:['white'],stairs:['steel'],railing:['bars','glass','iron','slats'],
  chairs:['sling'],site:['study'],tvWall:['stone','concrete'],southTv:['stone','original'],
  stairWall:['concrete'],roofFloor:['travertine','basalt','teak','original'],
};
const fields=[
  'islandEnd','worktop','islandFront','glazing','southDining','southSetback','stools',
  ...entryKeys,...heightKeys,...frontDoorKeys,...livingKeys,...pergolaKeys,...lightingKeys,
  'eastCabinets','eastOffset','worktopWindow','northTable','northSeats','northChairs',
  'centralTv','tvHeight','westWall','railColor','screen','projector','model','parking','styles','garden','trees','greenWalls','stone',
] as const;
type Setting=typeof fields[number]|keyof typeof presets;
const allowed=new Set<string>([...fields,...Object.keys(presets)]);
export interface PlanSnapshot {
  readonly plan:Base;
  readonly settings:Readonly<Partial<Record<Setting,string>>>;
  readonly furniture:Variations;
}

// The viewer tolerates bad links by clamping or falling back to defaults.
// A saved design must instead survive a full reader/writer cycle unchanged.
function check(settings:URLSearchParams,plan:Base){
  // Saved when a pergola had to be added. Now the terrace has one unless it is hidden.
  if(settings.get('pergola')==='on')settings.delete('pergola');
  const garden=readGarden(settings);
  if(!garden)invalid();
  // A layout can later take over a tree that was chosen for it.
  writeGarden(settings,garden);
  const out=new URLSearchParams(),door=readFrontDoor(settings);
  writeGarden(out,garden);
  writeDesign(out,readDesign(settings,plan),plan);
  writeEntry(out,readEntry(settings));
  writeHeights(out,readHeights(settings));
  const styles=readStyles(settings);
  if(!styles)invalid();
  writeStyles(out,styles);
  const stones=readStones(settings);
  if(!stones)invalid();
  writeStones(out,stones);
  writeFrontDoor(out,door);
  writeEastKitchen(out,readEastKitchen(settings,plan==='east',door));
  writePergola(out,readPergola(settings));
  const light=readLighting(settings);
  if(!light)invalid();
  writeLighting(out,light);
  const living=readLiving(settings);
  if(plan!=='sketch'&&plan!=='main'&&!isCentralPlan(plan))writeLiving(out,living);
  writeNorthDining(out,{...living,...readNorthDining(settings,plan)},plan);
  if(plan==='main'){
    const parking=readParking(settings.get('parking'));
    if(!parking)invalid();
    writeParking(out,parking);
  }
  if(switchback[plan]&&settings.get('westWall')==='off')out.set('westWall','off');
  if(plan==='central'&&settings.get('centralTv')==='on')out.set('centralTv','on');
  if(isCentralPlan(plan))writeTvHeight(out,readTvHeight(settings));
  if(plan==='cinema'&&settings.get('screen')==='down'){
    out.set('screen','down');
    if(settings.get('projector')==='on')out.set('projector','on');
  }
  const color=settings.get('railColor');
  if(color&&/^[a-f0-9]{6}$/i.test(color)&&!settings.has('mesh'))out.set('railColor',color);
  // Plan editor edits are stored in their canonical form only.
  const model=readModelEdits(settings.get('model'),plan==='main');
  if(model&&!isEmpty(model))out.set('model',writeModelEdits(model));
  for(const [key,values] of Object.entries(presets)){
    const value=settings.get(key);
    if(value!==null&&values.includes(value))out.set(key,value);
  }
  settings.sort();out.sort();
  if(settings.toString()!==out.toString())invalid();
}

export function snapshot(input:URLSearchParams,plan=input.get('plan')):PlanSnapshot{
  if(!isBase(plan)||input.getAll('plan').length>1||input.getAll('furniture').length>1)invalid();
  const settings=new URLSearchParams();
  for(const [key,value] of input){
    if(plan!=='cinema'&&(key==='screen'||key==='projector'))continue;
    if(allowed.has(key))settings.append(key,value);
  }
  check(settings,plan);
  const raw=input.get('furniture')??'',furniture=decodeFurniture(raw,plan);
  if(!furniture||encodeFurniture(furniture,plan)!==raw)invalid();
  return {plan,settings:Object.fromEntries(settings),furniture};
}

function toParams(plan:Base,settings:URLSearchParams,furniture:Variations){
  const raw=encodeFurniture(furniture,plan);
  if(raw.length>200000)invalid();
  if(raw)settings.set('furniture',raw);
  settings.set('plan',plan);
  settings.sort();
  return settings;
}

export function capturePlan(input:URLSearchParams,selectedPlanId=input.get('plan')){
  const {plan,settings,furniture}=snapshot(input,selectedPlanId);
  return toParams(plan,new URLSearchParams(settings),furniture);
}

export function readSnapshot(value:unknown){
  if(!record(value)||Object.keys(value).length!==3)invalid();
  const {plan,settings,furniture}=value;
  if(!isBase(plan)||!record(settings)||!validVariations(furniture))invalid();
  const params=new URLSearchParams();
  for(const [key,v] of Object.entries(settings)){
    if(!allowed.has(key)||typeof v!=='string')invalid();
    params.set(key,v);
  }
  check(params,plan);
  return toParams(plan,params,furniture);
}
