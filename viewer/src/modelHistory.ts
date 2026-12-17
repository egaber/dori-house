import type { Variations } from './edits';
import type { ModelEdits } from './structure';

export interface DesignState { model:ModelEdits; furniture:Variations }
// A state before a change, and the name of that change.
export interface DesignStep extends DesignState { note:string }

// Plan editor undo: structural edits plus the furniture layouts (the dining
// sets move as layout offsets). Each step restores a whole state.
export class ModelHistory {
  private past:DesignStep[]=[];
  private future:DesignStep[]=[];
  record(before:DesignState,note:string){
    this.past.push({...before,note});
    if(this.past.length>200)this.past.shift();
    this.future=[];
  }
  undo(current:DesignState){
    const step=this.past.pop();
    if(step)this.future.push({...current,note:step.note});
    return step;
  }
  redo(current:DesignState){
    const step=this.future.pop();
    if(step)this.past.push({...current,note:step.note});
    return step;
  }
  // Put back a step whose state could not be applied.
  cancel(step:DesignStep,redo:boolean){
    (redo?this.future:this.past).push(step);
    (redo?this.past:this.future).pop();
  }
  get canUndo(){return this.past.length>0;}
  get canRedo(){return this.future.length>0;}
  get undoNote(){return this.past.at(-1)?.note;}
  get redoNote(){return this.future.at(-1)?.note;}
}
