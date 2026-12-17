import { capturePlan,invalid,PlanStoreError,readSnapshot,record,snapshot,type PlanSnapshot } from './planCodec';

export { capturePlan,PlanStoreError,type PlanSnapshot } from './planCodec';

export interface PlanRef { readonly id:string; readonly revision:number }
export interface StoredPlan {
  readonly key:string;
  readonly name:string;
  readonly updated:number;
  readonly params:URLSearchParams;
  readonly draft:boolean;
  readonly ref?:PlanRef;
}
export type ModelValidator=(params:URLSearchParams)=>boolean|void|Promise<boolean|void>;
export interface PlanStoreOptions {
  localStorage?:Storage|null;
  sessionStorage?:Storage|null;
  onReadError?:(error:PlanStoreError)=>void;
}

const format='dori-house-plan',version=1,maxSize=512*1024;
const prefix='dori:plan:',draftKey='dori:draft';
interface PlanDocument {
  format:typeof format;
  version:typeof version;
  name:string;
  updated:number;
  design:PlanSnapshot;
  ref?:PlanRef;
}

function title(value:unknown){
  const name=typeof value==='string'?value.trim().normalize('NFC'):'';
  if(!/[^\s\p{Cf}]/u.test(name)||name.length>100||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(name))
    throw new PlanStoreError('name','Enter a plan name of 1 to 100 characters on one line.');
  return name;
}
function validId(value:unknown):value is string{
  return typeof value==='string'&&/^[0-9a-f]{32}$/.test(value);
}
function reference(value:unknown):PlanRef{
  if(!record(value)||Object.keys(value).length!==2||!validId(value.id)||typeof value.revision!=='number'||
    !Number.isSafeInteger(value.revision)||value.revision<1)invalid();
  return {id:value.id,revision:value.revision};
}
function documentFor(name:string,params:URLSearchParams):PlanDocument{
  return {format,version,name:title(name),updated:Date.now(),design:snapshot(params)};
}

// Only local documents may carry an overwrite reference. A portable file
// always opens as an independent, unsaved design, even in its original tab.
function parse(text:string,key='import'):StoredPlan{
  if(typeof text!=='string'||text.length>maxSize)invalid();
  let doc:unknown;
  try{doc=JSON.parse(text);}catch{invalid();}
  if(!record(doc)||doc.format!==format)invalid();
  if(doc.version!==version)throw new PlanStoreError('version','Unsupported house plan version.');
  if(Object.keys(doc).some(k=>!['format','version','name','updated','design','ref'].includes(k))||
    typeof doc.updated!=='number'||!Number.isSafeInteger(doc.updated)||doc.updated<0||doc.updated>8.64e15)invalid();
  const ref=doc.ref===undefined?undefined:reference(doc.ref);
  if(key==='import'?ref!==undefined:key!==draftKey&&ref?.id!==key)invalid();
  return {key,name:title(doc.name),updated:doc.updated,params:readSnapshot(doc.design),draft:key===draftKey,ref};
}

export function exportJSON(name:string,params:URLSearchParams){
  return JSON.stringify(documentFor(name,params),null,2);
}
async function verify(params:URLSearchParams,validate?:ModelValidator){
  if(validate&&await validate(new URLSearchParams(params))===false)
    throw new PlanStoreError('model','The edits do not fit this plan. Your current work is unchanged.');
}
export async function importJSON(source:Blob|string,validate?:ModelValidator):Promise<StoredPlan>{
  if(typeof source!=='string'&&source.size>maxSize)invalid();
  const plan=parse(typeof source==='string'?source:await source.text());
  await verify(plan.params,validate);
  return plan;
}

// The page is supplied by the caller, never read from the document. Keep
// the exact path (including file:), not just the origin, which can be null.
export async function restorePlanUrl(params:URLSearchParams,validate?:ModelValidator,page=new URL(location.href)){
  const url=new URL(page.href),theme=url.searchParams.get('clawpilotTheme'),quality=url.searchParams.get('quality');
  if(!['http:','https:','file:'].includes(url.protocol))invalid();
  const checked=capturePlan(params);
  await verify(checked,validate);
  url.search=checked.toString();
  url.hash='';
  if(theme==='dark'||theme==='light')url.searchParams.set('clawpilotTheme',theme);
  if(quality==='insane')url.searchParams.set('quality',quality);
  return url;
}

function conflict():never{
  throw new PlanStoreError('conflict','This plan changed in another tab. Reopen it or save as new.');
}

// One key per plan: no shared index or library-wide read/modify/write.
// Web Storage has no atomic CAS. Recheck the original bytes immediately
// before the single write and detect a competing write on readback.
function replace(db:Storage,key:string,before:string|null,doc:PlanDocument|null){
  const next=doc===null?null:JSON.stringify(doc);
  if(db.getItem(key)!==before)conflict();
  if(next===null)db.removeItem(key);else db.setItem(key,next);
  if(db.getItem(key)!==next)conflict();
}

export function createPlanStore(options:PlanStoreOptions={}){
  // Accessing the browser storage properties themselves can throw.
  function use<T>(area:'localStorage'|'sessionStorage',fn:(db:Storage)=>T):T{
    try{
      const supplied=options[area];
      const db=supplied===undefined?globalThis[area]:supplied;
      if(!db)throw new PlanStoreError('storage','Browser storage is unavailable. You can still export and import JSON.');
      return fn(db);
    }catch(error){
      if(error instanceof PlanStoreError)throw error;
      if(error instanceof Error&&['QuotaExceededError','NS_ERROR_DOM_QUOTA_REACHED'].includes(error.name))
        throw new PlanStoreError('quota','Browser storage is full. Export JSON to keep your work.');
      if(error instanceof DOMException)
        throw new PlanStoreError('storage','Browser storage is unavailable. You can still export and import JSON.');
      throw error;
    }
  }

  function open(id:string):StoredPlan{
    if(!validId(id))invalid();
    const raw=use('localStorage',db=>db.getItem(prefix+id));
    if(raw===null)throw new PlanStoreError('missing','This plan is no longer saved here.');
    return parse(raw,id);
  }
  // Pass the ref returned by open/save to overwrite. Without it even a
  // duplicate title creates a new plan, never replacing one by name.
  function save(name:string,params:URLSearchParams,ref?:PlanRef):PlanRef{
    const doc=documentFor(name,params),expected=ref===undefined?undefined:reference(ref);
    return use('localStorage',db=>{
      const id=expected?.id??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      const key=prefix+id,before=db.getItem(key);
      if(expected){
        if(before===null||parse(before,id).ref?.revision!==expected.revision)conflict();
      }else if(before!==null)conflict();
      const next=reference({id,revision:(expected?.revision??0)+1});
      replace(db,key,before,{...doc,ref:next});
      return next;
    });
  }

  // sessionStorage is scoped to the tab, survives reloads, and cannot
  // overwrite a named plan or another tab's recovery point.
  function readDraft(){
    const raw=use('sessionStorage',db=>db.getItem(draftKey));
    return raw===null?null:parse(raw,draftKey);
  }
  function draft(name:string,params:URLSearchParams|null,ref?:PlanRef){
    const doc=params===null?null:documentFor(name,params);
    if(doc&&ref!==undefined)doc.ref=reference(ref);
    use('sessionStorage',db=>{
      const before=db.getItem(draftKey);
      if(before!==null)parse(before,draftKey);
      if(doc||before!==null)replace(db,draftKey,before,doc);
    });
  }

  function list():StoredPlan[]{
    const plans:StoredPlan[]=[];
    let failure:PlanStoreError|undefined;
    // One corrupt item should not make the other plans unrecoverable.
    function collect(read:()=>void){
      try{read();}catch(error){
        if(!(error instanceof PlanStoreError))throw error;
        failure=error;
        options.onReadError?.(error);
      }
    }
    collect(()=>{const recovery=readDraft();if(recovery)plans.push(recovery);});
    collect(()=>use('localStorage',db=>{
      for(let i=0;i<db.length;i++){
        const key=db.key(i);
        if(key?.startsWith(prefix))collect(()=>plans.push(open(key.slice(prefix.length))));
      }
    }));
    if(!plans.length&&failure)throw failure;
    return plans.sort((a,b)=>b.updated-a.updated||a.key.localeCompare(b.key));
  }
  return {save,saveAs:(name:string,params:URLSearchParams)=>save(name,params),open,list,draft,readDraft,exportJSON,importJSON};
}
