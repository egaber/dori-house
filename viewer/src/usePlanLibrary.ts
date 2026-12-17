import { useEffect,useReducer,useState } from 'react';
import { selectedPlan } from './options';
import { checkedPlanUrl } from './planNavigation';
import { createPlanStore,PlanStoreError,type PlanRef,type StoredPlan } from './planStore';
import { addVersion,hasVersions,readVersions,type PlanVersion } from './planVersions';
import type { Library,PlanEntry } from './PlanLibrary';

// auto: the plan editor saves into this plan, so later edits update it.
interface Page { base:string;name:string;baseline:string|null;ref?:PlanRef;auto?:boolean }
function signature(params:URLSearchParams){
  const copy=new URLSearchParams(params);
  copy.sort();
  return copy.toString();
}
function start(params:URLSearchParams){
  const current=signature(params),base=selectedPlan.id;
  const previous:Page|undefined=history.state?.dori;
  const page:Page=previous?.base===base?previous:{base,name:'',baseline:current};
  return {page,current,problem:''};
}
function openDesign(item:StoredPlan,url:URL){
  const {params,name,ref}=item;
  // History state belongs to this tab, not a shared link or imported file.
  // A plan with automatic versions keeps receiving the plan editor's changes.
  const page:Page={base:params.get('plan')!,name,ref,baseline:ref&&!item.draft?signature(params):null,
    auto:!!ref&&!item.draft&&hasVersions(ref.id)};
  try{history.pushState({dori:page},'',url);}
  catch(e){
    if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
    location.assign(url.href);return;
  }
  location.reload();
}
const entry=(item:StoredPlan):PlanEntry=>({...item,prepare:async()=>{
  const url=await checkedPlanUrl(item.params);
  return ()=>openDesign(item,url);
}});
const stamp=()=>new Date().toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const editName=(name:string)=>`${name.replace(/ · edited .*$/,'').slice(0,70)} · edited ${stamp()}`;
export interface AutoSave { ok:boolean; name:string; message?:string }
export interface PlanHistory {
  autoSave:(note:string,start?:URLSearchParams)=>AutoSave;
  versions:()=>PlanVersion[];
  editingName:()=>string|undefined;
  restoreVersion:(v:PlanVersion)=>Promise<()=>void>;
}

export function usePlanLibrary(capture:()=>URLSearchParams):
  Library&PlanHistory&{changed:(params:URLSearchParams)=>Page;canLeave:()=>boolean}{
  const [files]=useState(()=>createPlanStore()),[session]=useState(()=>start(capture()));
  const [,refresh]=useReducer(n=>n+1,0);
  useEffect(()=>{
    const update=()=>refresh();
    window.addEventListener('storage',update);
    return ()=>window.removeEventListener('storage',update);
  },[]);
  function draft(params:URLSearchParams|null){
    try{
      files.draft(session.page.name||selectedPlan.label,params,session.page.ref);
      session.problem='';
    }catch(e){
      if(!(e instanceof Error))throw e;
      session.problem=e.message;
    }
  }
  function changed(params:URLSearchParams){
    const next=signature(params);
    if(next!==session.current){
      session.current=next;
      draft(next===session.page.baseline?null:params);
      refresh();
    }
    return session.page;
  }
  function save(name:string,copy:boolean){
    const params=capture(),ref=files.save(name,params,copy?undefined:session.page.ref);
    session.current=signature(params);
    session.page={base:selectedPlan.id,name,baseline:session.current,ref,auto:!copy&&session.page.auto};
    draft(null);
    try{history.replaceState({...history.state,dori:session.page},'');}
    catch(e){
      if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
      session.problem='Saved locally. Reopen the named plan from My plans after reloading this page.';
    }
    refresh();
  }
  // The first plan editor change saves a new plan, never over the one it came
  // from; later changes update it. Each save is also a restorable version.
  function autoSave(note:string,start?:URLSearchParams):AutoSave{
    const params=capture(),page=session.page;
    let name=page.name,ref:PlanRef;
    try{
      const continuing=!!page.ref&&(!!page.auto||hasVersions(page.ref.id));
      if(continuing){
        try{ref=files.save(name,params,page.ref);}
        catch(e){
          if(!(e instanceof PlanStoreError&&e.code==='conflict'))throw e;
          name=editName(name);ref=files.save(name,params);
        }
      }else{
        name=editName(page.name||selectedPlan.label);
        ref=files.save(name,params);
        if(start)addVersion(ref.id,{at:Date.now(),note:'Before editing',params:start.toString()});
      }
    }catch(e){
      if(!(e instanceof Error))throw e;
      session.problem=e.message;refresh();
      return {ok:false,name,message:e.message};
    }
    const kept=addVersion(ref.id,{at:Date.now(),note:note.slice(0,200),params:params.toString()});
    session.current=signature(params);
    session.page={base:selectedPlan.id,name,baseline:session.current,ref,auto:true};
    draft(null);
    session.problem=kept?'':'Saved the plan, but this browser has no room for another version.';
    try{history.replaceState({...history.state,dori:session.page},'');}
    catch(e){if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;}
    refresh();
    return {ok:true,name};
  }
  function versions(){
    const ref=session.page.ref;
    return ref&&(session.page.auto||hasVersions(ref.id))?readVersions(ref.id):[];
  }
  // Make an older version the newest revision of this plan, then reopen it.
  async function restoreVersion(v:PlanVersion){
    const params=new URLSearchParams(v.params),url=await checkedPlanUrl(params);
    return ()=>{
      const page=session.page;
      let item:StoredPlan={key:'import',name:page.name,updated:Date.now(),params,draft:false};
      if(page.ref)try{
        const ref=files.save(page.name,params,page.ref);
        addVersion(ref.id,{at:Date.now(),note:`Restored the version from ${new Date(v.at).toLocaleString()}`,params:params.toString()});
        item={...item,key:ref.id,ref};
      }catch(e){if(!(e instanceof Error))throw e;}
      openDesign(item,url);
    };
  }
  function canLeave(){
    changed(capture());
    return session.current===session.page.baseline||!session.problem||
      window.confirm('This browser could not save the draft. Switch plans and lose your changes?');
  }
  function download(name:string){
    const title=name||selectedPlan.label,content=files.exportJSON(title,capture());
    const link=document.createElement('a');
    link.download=title.replace(/[\\/:*?"<>|]/g,'-')+'.json';
    link.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));
    window.setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    link.click();
  }
  return {name:session.page.name,dirty:session.current!==session.page.baseline,problem:session.problem,
    list:()=>files.list().map(entry),save,changed,canLeave,download,loadFile:async file=>entry(await files.importJSON(file)),
    autoSave,versions,restoreVersion,editingName:()=>session.page.auto?session.page.name:undefined};
}
