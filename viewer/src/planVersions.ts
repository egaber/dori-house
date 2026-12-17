// Automatic versions of a plan edited in the plan editor, kept beside the
// named plan in this browser. The first version is the starting point.
export interface PlanVersion { at:number; note:string; params:string }
const prefix='dori:versions:',limit=80,maxSize=900_000;

const store=()=>{
  try{return globalThis.localStorage??null;}catch{return null;}
};
const valid=(v:unknown):v is PlanVersion=>!!v&&typeof v==='object'&&
  typeof (v as PlanVersion).at==='number'&&Number.isFinite((v as PlanVersion).at)&&
  typeof (v as PlanVersion).note==='string'&&(v as PlanVersion).note.length<=200&&
  typeof (v as PlanVersion).params==='string'&&(v as PlanVersion).params.length<=400_000;

export function readVersions(id:string,db=store()):PlanVersion[]{
  try{
    const raw=db?.getItem(prefix+id);
    const list:unknown=raw?JSON.parse(raw):[];
    return Array.isArray(list)?list.filter(valid):[];
  }catch{return [];}
}
export const hasVersions=(id:string,db=store())=>readVersions(id,db).length>0;

// Drop the oldest intermediate versions first; keep the starting point.
export function addVersion(id:string,version:PlanVersion,db=store()):boolean{
  if(!db)return false;
  const list=[...readVersions(id,db)];
  const last=list.at(-1);
  if(last&&last.params===version.params&&last.note===version.note)return true;
  list.push(version);
  while(list.length>limit)list.splice(1,1);
  let text=JSON.stringify(list);
  while(text.length>maxSize&&list.length>2){list.splice(1,1);text=JSON.stringify(list);}
  try{db.setItem(prefix+id,text);return true;}
  catch{return false;}
}
