import { useEffect,useRef,useState } from 'react';
import { Download,Aperture,Copy,CopyCheck } from 'lucide-react';
import type { Tour } from './engine';
import { formats,refinePhoto,png } from './photograph';
import type { Format,PhotoProgress } from './photograph';
import { lightLabels } from './options';
import { clock } from './solar';

function photoName({id,spot,light,solar}:Tour['state']){
  const label=spot.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const lighting=solar?`solar-${solar.date}-${clock(solar.minute).replace(':','')}`:light;
  return `Dori-House-${id}-${label}-${lighting}.png`;
}

export function SaveImageButton({tour,onError}:{tour:Tour;onError:(text:string)=>void}){
  const [saving,setSaving]=useState(false);
  async function save(){
    setSaving(true);
    try{
      const link=document.createElement('a');
      link.download=photoName(tour.state);
      const url=URL.createObjectURL(await tour.snapshot());
      // Give the browser time to start reading the download before releasing it.
      window.setTimeout(()=>URL.revokeObjectURL(url),10000);
      link.href=url;
      link.click();
    }catch(e){
      onError(`Could not save image: ${e instanceof Error?e.message:String(e)}`);
    }finally{setSaving(false);}
  }
  return <button className="saveImage" aria-label="Save image" title="Download this view as a PNG without controls (1920 px)"
    disabled={saving} aria-busy={saving} onClick={save}><Download/><span>{saving?'Saving…':'Save image'}</span></button>;
}

export function CopyImageButton({tour,onError}:{tour:Tour;onError:(text:string)=>void}){
  const [status,setStatus]=useState<'ready'|'copying'|'copied'>('ready'),reset=useRef(0);
  useEffect(()=>()=>window.clearTimeout(reset.current),[]);
  async function copy(){
    window.clearTimeout(reset.current);setStatus('copying');
    let refused=false,renderError:unknown;
    try{
      if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('this browser cannot put images on the clipboard. Use Save image instead.');
      // Start the write within the click, then render once the busy label has painted.
      // Some browsers withdraw clipboard access if a long render delays the request.
      const image=new Promise<void>(paint=>requestAnimationFrame(()=>window.setTimeout(paint))).then(()=>{
        if(refused)throw new Error('The clipboard refused the image.');
        return tour.snapshot();
      }).catch(e=>{renderError=e;throw e;});
      image.catch(()=>{});
      await navigator.clipboard.write([new ClipboardItem({'image/png':image})]);
      setStatus('copied');reset.current=window.setTimeout(()=>setStatus('ready'),2000);
    }catch(e){
      // Skip the render if the browser refused the write before it began.
      refused=true;setStatus('ready');
      const cause=renderError??e;
      onError(`Could not copy image: ${cause instanceof Error?cause.message:String(cause)}`);
    }
  }
  return <button className="copyImage" aria-label={status==='copied'?'Image copied':'Copy image'} title="Copy this view to the clipboard as an HD PNG without controls (1920 px), ready to paste"
    disabled={status==='copying'} aria-busy={status==='copying'} onClick={copy}>
    {status==='copied'?<CopyCheck/>:<Copy/>}<span>{status==='copying'?'Copying…':status==='copied'?'Copied':'Copy'}</span>
  </button>;
}

export function PhotoStudio({tour}:{tour:Tour}){
  const [url,setUrl]=useState(''),[format,setFormat]=useState<Format>('gallery'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [progress,setProgress]=useState<PhotoProgress|null>(null),[caption,setCaption]=useState('Preparing clean snapshot');
  const preview=useRef<HTMLCanvasElement>(null),abort=useRef<AbortController|null>(null),alive=useRef(false),last=useRef('');
  function useImage(blob:Blob){const next=URL.createObjectURL(blob);if(last.current)URL.revokeObjectURL(last.current);last.current=next;setUrl(next);}
  useEffect(()=>{
    alive.current=true;tour.pause(true);
    const timer=setTimeout(()=>{tour.snapshot().then(blob=>{
      if(alive.current){useImage(blob);setCaption('Clean snapshot · 1920 px');}
    }).catch(e=>{if(alive.current)setError(`Snapshot unavailable: ${e instanceof Error?e.message:String(e)}`);});},0);
    return ()=>{alive.current=false;clearTimeout(timer);abort.current?.abort();if(last.current)URL.revokeObjectURL(last.current);};
  },[tour]);
  async function refine(){
    if(abort.current||!preview.current)return;
    const ctl=new AbortController();abort.current=ctl;setError('');setBusy(true);setProgress({stage:'Starting the photo renderer',samples:0,target:formats[format].samples});
    try {
      const count=await refinePhoto(tour.photoSet(),preview.current,format,ctl.signal,p=>{if(alive.current)setProgress(p);});
      if(count&&alive.current){
        const blob=await png(preview.current);if(alive.current){useImage(blob);setCaption(`${formats[format].edge} px · ${count} ray-traced samples${ctl.signal.aborted?' · stopped early':''}`);}
      }
    }catch(e){if(alive.current)setError(`${e instanceof Error?e.message:String(e)} Your previous photo is unchanged.`);}
    finally{abort.current=null;if(alive.current){setBusy(false);setProgress(null);}}
  }
  const showTrace=busy&&(progress?.samples??0)>0;
  const {spot,solar,light}=tour.state;
  return <section className="studio">
    <figure className="photoFrame">
      {url&&<img hidden={showTrace} src={url} alt={`Interior rendering: ${tour.state.spot}`}/>}
      <canvas hidden={!showTrace} ref={preview} aria-label="Progressive ray-traced photograph"/>
      {!url&&!error&&<p>Rendering the current view without controls…</p>}
    </figure>
    <div className="photoCaption"><span>{spot} <b>/</b> {solar?`${solar.date} · ${clock(solar.minute)} Israel time`:lightLabels[light]}</span><span>{caption}</span></div>
    <div className="photoControls"><label>Refinement <select aria-label="Photo quality" value={format} disabled={busy} onChange={e=>{const value=e.target.value;if(value==='proof'||value==='gallery'||value==='print')setFormat(value);}}>
      {Object.entries(formats).map(([v,f])=><option key={v} value={v}>{f.label}</option>)}</select></label>
      {busy?<button onClick={()=>abort.current?.abort()}>{showTrace?'Finish early':'Cancel refinement'}</button>:<button disabled={!url} onClick={refine}><Aperture/>Refine lighting</button>}
      {url&&!busy&&<a className="savePhoto" href={url} download={photoName(tour.state)}><Download/>Save PNG</a>}
    </div>
    <p className="photoStatus" role="status">{error||(busy?`${progress?.stage} · ${progress?.samples??0} / ${progress?.target??0} samples`:'Save this view now, or refine it locally for bounced light, soft shadows and reflections of the actual room. Higher settings take longer.')}</p>
    {busy&&progress&&<progress value={progress.samples} max={progress.target} aria-label="Photo refinement progress"/>}
  </section>;
}
