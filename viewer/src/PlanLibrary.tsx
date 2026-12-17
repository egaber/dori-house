import { useRef,useState } from 'react';
import { Download,FolderOpen,Save,Upload } from 'lucide-react';
import { planChoices,selectedPlan } from './options';
import type { StoredPlan } from './planStore';
import './planLibrary.css';

export interface PlanEntry extends StoredPlan {
  prepare:()=>Promise<()=>void>;
}
export interface Library {
  name:string;dirty:boolean;problem:string;
  list:()=>PlanEntry[];
  save:(name:string,copy:boolean)=>void;
  download:(name:string)=>void;
  loadFile:(file:File)=>Promise<PlanEntry>;
}
export function PlansButton({library,show}:{library:Library;show:()=>void}){
  const {name,dirty,problem}=library;
  return <button className="planButton planLibraryButton" onClick={show} aria-label="My plans"
    title={problem||`${name||'My plans'}${dirty?' · Unsaved changes':''}`} data-dirty={dirty}>
    <FolderOpen/><span>My plans</span>
    {problem?<b aria-label="Storage unavailable">!</b>:dirty?<i aria-label="Unsaved changes"/>:null}
  </button>;
}

export function PlanLibrary({library}:{library:Library}){
  const [name,setName]=useState(library.name);
  const [message,setMessage]=useState(''),[error,setError]=useState('');
  const [pending,setPending]=useState<{name:string;open:()=>void}|null>(null);
  const [checking,setChecking]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  let entries:PlanEntry[]=[],readError='';
  try{entries=library.list();}
  catch(e){
    if(!(e instanceof Error))throw e;
    readError=e.message;
  }
  function report(e:unknown){
    if(!(e instanceof Error))throw e;
    setError(e.message);setMessage('');
  }
  function run(fn:()=>void){
    setPending(null);setError('');setMessage('');
    try{fn();}catch(e){report(e);}
  }
  function save(copy:boolean){
    run(()=>{
      const title=name.trim();
      library.save(title,copy);
      setName(title);
      setMessage(`Saved “${title}” in this browser.`);
    });
  }
  async function requestOpen(source:PlanEntry|File){
    setChecking(true);setPending(null);setError('');setMessage('Checking layout…');
    try{
      const item=source instanceof File?await library.loadFile(source):source;
      const open=await item.prepare();
      if(!file.current)return; // The user closed the dialog during validation.
      if(library.dirty){setMessage('');setPending({name:item.name,open});}
      else run(open);
    }catch(e){report(e);}
    finally{setChecking(false);}
  }
  return <section className="library" aria-busy={checking} inert={checking}>
    <form onSubmit={e=>{e.preventDefault();save(false);}}>
      <section>
        <label htmlFor="plan-name">Plan name</label>
        <span>{library.dirty?'Unsaved changes':library.name?'Saved':'New design'}</span>
      </section>
      <input id="plan-name" dir="auto" autoComplete="off" placeholder="Name this design" value={name}
        onChange={e=>{setName(e.target.value);setPending(null);setMessage('');setError('');}}/>
      <p>{selectedPlan.label} · Design settings, lighting and layouts A &amp; B</p>
      <div className="planFileActions">
        <button className="primary" disabled={!name.trim()}><Save/>Save plan</button>
        <button type="button" onClick={()=>save(true)} disabled={!name.trim()}>Save as new</button>
      </div>
    </form>
    {pending&&<div role="alert" className="pendingPlan">
      <p>Open “<bdi>{pending.name}</bdi>” instead? This will replace your unsaved changes.</p>
      <div className="planFileActions">
        <button onClick={()=>setPending(null)}>Keep editing</button>
        <button onClick={()=>run(pending.open)}>Open anyway</button>
      </div>
    </div>}
    {(error||library.problem||readError)&&<p className="planError" role="alert">{error||library.problem||readError}</p>}
    {message&&<p className="planSaved" role="status">{message}</p>}
    <div className="localPlans">
      <h3>Saved on this device</h3>
      {!entries.length&&!readError&&<p>No plans saved here yet.</p>}
      {entries.map(entry=><button key={entry.key} onClick={()=>requestOpen(entry)} aria-label={`${entry.draft?'Recover draft':'Open'} ${entry.name}`}>
        <span><strong dir="auto">{entry.name}</strong>
          <small>{planChoices.find(p=>p.id===entry.params.get('plan'))?.label} · {new Date(entry.updated).toLocaleString()}</small></span>
        <b>{entry.draft?'Recover draft':'Open'}</b>
      </button>)}
    </div>
    <div className="portablePlans">
      <h3>Portable backup</h3>
      <p>Export a copy before moving this viewer or clearing browser data. Import it on another device with Dori House.</p>
      <div className="planFileActions">
        <button onClick={()=>run(()=>library.download(name.trim()))}><Download/>Export JSON</button>
        <button onClick={()=>file.current?.click()}><Upload/>Import JSON</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Plan file" onChange={e=>{
          const selected=e.target.files?.[0];e.target.value='';
          if(selected)void requestOpen(selected);
        }}/>
      </div>
    </div>
  </section>;
}
