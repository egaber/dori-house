import { openingEdits,openingKey,type Arrangement,type OpeningEdit } from './edits';
import { eastKitchenGlass,eastRun,worktopGeometry,worktopSpan } from './eastKitchen';
import { doorPier,isFrontGap,minWindow,wallReturn } from './frontDoor';
import { footprint,sillOf,type Gap,type Level,type Wall } from './plan';

export interface Opening {key:string;wall:Wall;home:Gap;gap:Gap;deleted:boolean}
export type Dimension='width'|'sill'|'top'|'height'|'offset';
export const glazedGap=(g:Gap):g is Gap&{id:string}=>!!g.id&&!g.leaf;
const cm=(m:number)=>Math.round(100*m);
const eps=1e-7;

export function openingDimension(l:Level,{wall,gap:g}:Opening,edit:OpeningEdit|undefined,field:Dimension,value:number):OpeningEdit{
  const sill=cm(sillOf(g));
  switch(field){
    case 'sill':return {...edit,sill:value,height:sill+cm(g.h)-value};
    case 'top':return {...edit,sill,height:cm(wall.height??l.clear)-sill-value};
    case 'height':return {...edit,sill,height:value};
    default:return {...edit,[field]:value};
  }
}

function effectiveGap(l:Level,home:Gap,edit?:OpeningEdit):Gap{
  if(!edit)return home;
  const width=edit.width??cm(home.w);
  const span=edit.width===undefined?home:l.eastKitchen&&home.id===worktopSpan.id?
    worktopGeometry(width):{w:width/100,at:home.at+(home.w-width/100)/2};
  const at=span.at+(edit.offset??0)/100,w=span.w;
  const sill=edit.sill===undefined?sillOf(home):edit.sill/100,h=edit.height===undefined?home.h:edit.height/100;
  let pass=home.pass&&sill===0&&h>=2;
  let slider=home.slider;
  if(slider){
    // Keep the opening and the stacking pocket in the same proportions as the preset.
    const track=(x:number)=>at+(x-home.at)*w/home.w;
    const lo=track(slider.lo),hi=track(slider.hi),pocket=slider.right?at+w-hi:lo-at;
    pass=pass&&hi-lo>=.8-eps&&pocket>=hi-lo-eps;
    slider=pass?{...slider,lo,hi}:undefined;
  }else if(pass)pass=w*.54>=.8-eps;
  return {...home,at,w,h,sill,pass,slider,glass:edit.glass??home.glass};
}

export function editedWall(l:Level,wall:Wall,d:Arrangement):Wall{
  const edits=openingEdits(d);
  if(!wall.gaps.some(g=>glazedGap(g)&&edits[openingKey(l.id,g.id)]))return wall;
  return {...wall,gaps:wall.gaps.flatMap(g=>{
    const edit=glazedGap(g)?edits[openingKey(l.id,g.id)]:undefined;
    return edit?.deleted?[]:[effectiveGap(l,g,edit)];
  })};
}

// Keep the preset geometry for numeric edits, dragging and restoring a filled opening.
export function wallOpenings(l:Level,wall:Wall,d:Arrangement):Opening[]{
  const edits=openingEdits(d);
  return wall.gaps.filter(glazedGap).map(home=>{
    const key=openingKey(l.id,home.id),edit=edits[key];
    return {key,wall,home,gap:effectiveGap(l,home,edit),deleted:!!edit?.deleted};
  });
}

export function wallProblem(l:Level,wall:Wall,d:Arrangement,blocked?:{x:number;X:number}){
  const edits=openingEdits(d);
  let prev:Gap|undefined;
  for(const home of wall.gaps){
    const edit=glazedGap(home)?edits[openingKey(l.id,home.id)]:undefined;
    if(edit?.deleted)continue;
    const g=effectiveGap(l,home,edit),end=g.at+g.w;
    if(edit){
      const id=home.id,top=wall.height??l.clear,sill=sillOf(g);
      if(sill<0||g.h<.20||sill+g.h>top+eps)
        return `${id}: allow at least 20 cm of glass between floor and ceiling (${cm(top)} cm).`;
      if(g.w<minWindow-eps)return `${id}: width must be at least ${cm(minWindow)} cm.`;
      if(g.muntins&&sill<1)return `${id}: keep the sill at least 100 cm above the floor to clear the worktop.`;
      if(l.eastKitchen&&id===worktopSpan.id){
        const run=footprint(eastRun);
        if(cm(g.w)<worktopSpan.min||cm(g.w)>worktopSpan.max)
          return `${id}: worktop window width must be ${worktopSpan.min}–${worktopSpan.max} cm.`;
        if(g.at<run.x-eps||end>run.X+eps)return `${id}: keep both ends of the window over the worktop.`;
      }
      if(id===eastKitchenGlass&&end>home.at+home.w+eps)return `${id}: leave space for the kitchen counter.`;
      if(g.at<Math.min(home.at,wall.lo+wallReturn)-eps||end>Math.max(home.at+home.w,wall.hi-wallReturn)+eps)
        return `${id}: opening extends past the end of the wall or its corner return.`;
      if(blocked&&(home.at<blocked.x?end>blocked.x+eps:g.at<blocked.X-eps))
        return `${id}: leave space for the TV wall.`;
    }
    if(prev){
      const pier=isFrontGap(prev)||isFrontGap(g)?doorPier:wallReturn;
      if(g.at<prev.at+prev.w+pier-eps)
        return `Leave ${cm(pier)} cm between ${prev.id??'the door'} and ${g.id??'the door'}.`;
    }
    prev=g;
  }
  return '';
}
