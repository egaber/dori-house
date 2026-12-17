import { useEffect,useReducer,useState } from 'react';
import { selectedPlan } from './options';
import { checkedPlanUrl } from './planNavigation';
import { createPlanStore,type PlanRef,type StoredPlan } from './planStore';
import type { Library,PlanEntry } from './PlanLibrary';

interface Page { base:string;name:string;baseline:string|null;ref?:PlanRef }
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
  const page:Page={base:params.get('plan')!,name,ref,baseline:ref&&!item.draft?signature(params):null};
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

export function usePlanLibrary(capture:()=>URLSearchParams):
  Library&{changed:(params:URLSearchParams)=>Page;canLeave:()=>boolean}{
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
    session.page={base:selectedPlan.id,name,baseline:session.current,ref};
    draft(null);
    try{history.replaceState({...history.state,dori:session.page},'');}
    catch(e){
      if(!(e instanceof DOMException&&e.name==='SecurityError'))throw e;
      session.problem='Saved locally. Reopen the named plan from My plans after reloading this page.';
    }
    refresh();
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
    list:()=>files.list().map(entry),save,changed,canLeave,download,loadFile:async file=>entry(await files.importJSON(file))};
}
