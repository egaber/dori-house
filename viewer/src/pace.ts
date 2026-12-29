/**
 * Keeps a walk smooth on any graphics card. After every frame it hears how long the frame took
 * and chooses how large the next one is drawn. Only if small frames are not enough does it also
 * give up reflections and detail.
 */
export interface Limits {
  /** Smallest and largest side of a drawn frame, relative to the finished picture. */
  least:number;most:number;
}
/** Graphics time of a frame that still leaves room for a larger one, in milliseconds. */
export const goal=10.5;
/** A frame that takes longer than this has missed its turn on a 60 Hz screen. */
const late=20.5;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export class Pace {
  share:number;
  /** 0: everything. 1: a coarser finished picture and fewer reflections. 2: also fewer leaves, no occlusion. */
  ease:0|1|2=0;
  /** Smoothed graphics time, share of late frames, and the best rhythm this screen has shown. */
  private load=0;
  private missed=0;
  private rhythm=late;
  private beat=0;
  private steady=0;
  /** Frames since the last late one, since the last step up, and until the next decision. */
  private calm=0;
  private quiet=0;
  private hold=0;
  private strain=0;
  private patience=600;
  /** The size that was last too much, whether the last step went up, and how slowly to try the next. */
  private ceiling:number;
  private climbed=false;
  private caution=1;
  constructor(private limits:Limits={least:.45,most:1},start=.7){this.share=clamp(start,limits.least,limits.most);this.ceiling=limits.most;}
  limit(limits:Limits){
    this.limits=limits;this.share=clamp(.7,limits.least,limits.most);this.ceiling=limits.most;
    this.load=this.missed=this.calm=this.hold=this.strain=0;this.ease=0;this.patience=600;this.caution=1;
  }
  /** A first guess from a picture at rest, until a walk tells more. Later ones do not count: at rest the card slows down. */
  guess(gpu:number){this.load||=gpu;}
  /** Estimated graphics time of a frame at full size, or 0 before there is any. */
  get full(){return this.load*(.35+.65/this.share**2);}
  /** A new walk starts, perhaps in a simpler room. Its first frame says nothing about speed. */
  rest(){this.missed=this.steady=0;this.hold=3;this.caution=Math.max(1,this.caution/2);}
  /**
   * `interval`: milliseconds since the frame before. `gpu`: what the graphics card itself needed, if it can tell. `busy`: what this page needed.
   * Late frames decide. A card that is not in a hurry slows its clock, so its own time only shows whether there is room to spare.
   */
  frame(interval:number,gpu?:number,busy=0){
    const {least,most}=this.limits;
    if(gpu!==undefined)this.load=this.load?this.load+(Math.min(gpu,this.load*2.5)-this.load)*.2:gpu;
    // Several frames in time show that the screen can do better. One may be chance.
    this.rhythm+=(Math.min(this.rhythm,Math.max(4,interval))-this.rhythm)*.2;
    this.steady=Math.abs(interval-this.beat)<this.beat*.12?this.steady+1:0;
    this.beat=interval;
    // An even, slow beat although nobody is busy: a browser that saves the battery, or a 30 Hz screen.
    // The same if nothing we gave up has helped. Smaller frames would only look worse, so take it all back.
    const spare=this.load>0&&this.load<interval*.4&&busy<interval*.4,given=this.ease===2&&this.share<=least+.02;
    if(interval>late&&this.steady>(spare?24:given?90:Infinity)){
      this.rhythm=interval;this.ceiling=most;this.caution=1;this.patience=60;
      this.steady=this.missed=this.strain=0;
    }
    const miss=interval>Math.max(late,this.rhythm*1.4);
    this.missed+=((miss?1:0)-this.missed)*.09;
    this.calm=miss?0:this.calm+1;
    if(this.hold>0){this.hold--;return;}
    if(this.missed>.12){
      // With time to spare on the graphics card, smaller frames would not come any sooner.
      const heavy=!this.load||this.load>goal*.6;
      this.quiet=0;
      if(heavy&&this.share>least){
        if(this.climbed)this.caution=Math.min(32,this.caution*2);
        // Without the card's own time nobody knows how much is too much, so take larger steps.
        const fixed=this.load*.35,cut=this.load>16?Math.sqrt((14-Math.min(fixed,9))/(this.load-fixed)):this.load?.93:.87;
        this.share=Math.max(least,this.share*clamp(cut,.6,.95));
        this.ceiling=Math.max(least,this.share*1.03);this.climbed=false;this.hold=this.load?14:8;this.missed*=.5;
      }else{
        this.strain+=heavy?1:.4;this.hold=3;
        if(this.strain>=5&&this.ease<2){this.ease++;this.strain=0;this.hold=30;this.missed=0;}
      }
    }else if(this.calm>70&&this.missed<.02&&++this.quiet>24){
      // Come back slowly, and only little by little beyond the size that was once too much.
      this.quiet=0;this.strain=Math.max(0,this.strain-1);
      if(this.load<goal&&this.share<most){
        this.share=Math.min(most,this.ceiling,this.share*1.03);this.climbed=true;
        // The card's own time warns before it is too much. Without it, only a late frame does.
        this.ceiling=Math.min(most,this.ceiling*(1+(this.load?.012:.006/this.caution)));
      }
      if(this.ease&&this.share>=Math.min(most,.7)&&this.calm>this.patience){this.ease--;this.patience*=3;this.calm=0;}
    }
  }
}

/** Graphics time of whole frames, measured by the graphics card. Few browsers besides Chrome and Edge offer it. */
export class Stopwatch {
  private readonly TIME=0x88BF;
  private readonly DISJOINT=0x8FBB;
  private pending:{q:WebGLQuery;share:number}[]=[];
  private running?:{q:WebGLQuery;share:number};
  private able:boolean;
  constructor(private gl:WebGL2RenderingContext){this.able=!!gl.getExtension('EXT_disjoint_timer_query_webgl2');}
  start(share:number){
    if(!this.able||this.running||this.pending.length>4||this.gl.isContextLost())return;
    const q=this.gl.createQuery();
    if(q){this.gl.beginQuery(this.TIME,q);this.running={q,share};}
  }
  stop(){
    if(!this.running)return;
    this.gl.endQuery(this.TIME);this.pending.push(this.running);this.running=undefined;
  }
  /** Milliseconds of the last finished frame of about this size, once. */
  read(size:number):number|undefined{
    const {gl}=this;
    if(!this.able||gl.isContextLost())return;
    // After a change of clock speed or a pause of the computer, everything still under way is wrong.
    const wrong=this.pending.length>0&&gl.getParameter(this.DISJOINT) as boolean;
    let found:number|undefined;
    while(this.pending.length&&gl.getQueryParameter(this.pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,share}=this.pending.shift()!,ms=(gl.getQueryParameter(q,gl.QUERY_RESULT) as number)/1e6;
      gl.deleteQuery(q);
      // Some drivers now and then report minutes.
      if(!wrong&&ms>.05&&ms<400&&Math.abs(share/size-1)<.1)found=ms;
    }
    return found;
  }
  dispose(){
    this.stop();
    for(const {q} of this.pending)this.gl.deleteQuery(q);
    this.pending=[];
  }
}
