import { readFurniture } from './furnitureSpace';
import { moves,northSet } from './furniture';
import { byId } from './levels';
import { diningObstacles,fits } from './diningSpace';
import { designSettings,selectedPlan } from './options';
import { restorePlanUrl } from './planStore';
import { currentEdits,currentEditsRaw,isEmpty } from './structure';

function fitsModel(params:URLSearchParams){
  const settings=designSettings(params);
  const furniture=readFurniture(params.get('furniture')??'',selectedPlan.id,{
    ...settings,office:params.get('office')==='bridge'?'bridge':'office',
  });
  if(!furniture)return false;
  // Plan editor designs place the table freely, like the walls around it.
  if(params.has('northTable')&&!moves({furniture})[northSet]&&isEmpty(currentEdits())){
    return fits(byId.G,settings,diningObstacles(byId.G,{...settings,furniture}));
  }
  return true;
}

// Levels are built once at module initialization. Check edits for a different
// base in an isolated copy of that model, without starting React or WebGL.
const checkId='dori-check-layout';
export function answerLayoutCheck(){
  if(window.parent===window||location.hash!==`#${checkId}`)return false;
  window.parent.postMessage({type:checkId,fits:fitsModel(new URLSearchParams(location.search))},'*');
  return true;
}
function checkOtherBase(address:URL){
  return new Promise<boolean>((resolve,reject)=>{
    const frame=document.createElement('iframe'),url=new URL(address.href);
    url.hash=checkId;
    function close(){
      clearTimeout(timeout);window.removeEventListener('message',receive);frame.remove();
    }
    function receive(e:MessageEvent){
      if(e.source!==frame.contentWindow||e.data?.type!==checkId||typeof e.data.fits!=='boolean')return;
      close();resolve(e.data.fits);
    }
    function fail(){
      close();reject(new Error('Could not verify the selected layout. Your current work is unchanged.'));
    }
    const timeout=window.setTimeout(fail,30000);
    window.addEventListener('message',receive);
    frame.hidden=true;frame.onerror=fail;frame.src=url.href;document.body.append(frame);
  });
}
export async function checkedPlanUrl(params:URLSearchParams){
  const address=await restorePlanUrl(params);
  if(!params.has('furniture')&&!params.has('northTable'))return address;
  // The model here includes this page's plan editor changes; check other ones separately.
  const here=params.get('plan')===selectedPlan.id&&(params.get('model')??'')===currentEditsRaw();
  const valid=here?fitsModel(params):await checkOtherBase(address);
  if(!valid)throw new Error('The object or window edits do not fit this plan. Your current work is unchanged.');
  return address;
}
