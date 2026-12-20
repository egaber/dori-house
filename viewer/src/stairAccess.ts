import { H,V,door,item,stop,dim,wardrobeDepth as depth,wardrobeFront } from './plan';
import type { Id,Pt,Wall } from './plan';
import type { StairArgs } from './stairEdits';
import { mainPlan } from './plans';

// 26-20 Main, world metres from first nosing to upper threshold. Counts
// exclude the rectangular turns and the final rise onto the floor.
export const mainGardenLip=11.94;
function run(lower:Id,upper:Id,railSide:1|-1,path:Pt[],counts:number[],lastTurnExtra=0):StairArgs{
  return {lower,upper,path,w:.90,railSide,exterior:false,schedule:{counts,lastTurnExtra}};
}
export const mainRuns={
  gardenBase:run('B','G',1,[[2.60,9.87],[6.29,9.87],[6.29,11.13]],[12,3]),
  frontBase:run('B','G',-1,[[2.47,8.77],[5.89,8.77],[5.89,7.24]],[11,4]),
  gardenUp:run('G','F',1,[[2.60,9.87],[6.29,9.87],[6.29,mainGardenLip]],[12,6]),
  frontUp:run('G','F',-1,[[1.66,8.77],[5.89,8.77],[5.89,7.24]],[14,4]),
  gardenRoof:run('F','A',1,[[4.77,mainGardenLip],[4.77,9.87],[6.29,9.87],[6.29,12.48]],[6,2,8],.08),
  frontRoof:run('F','A',-1,[[3.15,7.77],[3.15,8.77],[5.89,8.77],[5.89,6.12]],[2,6,8],.19),
};

// The finish stops at the landing doorway; the room behind stays plaster.
export const stairSide=(w:Wall,side:1|-1,lo=w.lo,hi=w.gaps[0]?.at??w.hi):Wall=>({...w,stairFace:{side,lo,hi}});
export const gardenDivider=stairSide(H(9.32,.22,7.26,.20),1);
export const gardenReturnWall=stairSide(V(7.26,9.40,10.58,.20),-1);
const width=.90,east=gardenReturnWall.line-gardenReturnWall.t/2,west=east-width;
const roomDoor=mainPlan?door(7.60,.85,-1,'concealed'):door(7.64,.93,-1,'concealed');
export const welcomeWall=mainPlan?H(10.42,7.52,9.64,.20,[roomDoor]):H(10.445,east,11.75,.25,[roomDoor]);
const wallFace=welcomeWall.line+welcomeWall.t/2,lip=wardrobeFront(welcomeWall),cy=wallFace+depth/2;
const endWidth=roomDoor.at-east, start=roomDoor.at+roomDoor.w;

// Both depths are measured from the finished living-room face, not from the
// centre of the stair turn. The two closet modules flank the bedroom doorway.
export const basementAccess={
  count:5,width,east,west,lip,wallFace,depth,cx:(west+east)/2,
  welcome:item('entryCloset',(start+welcomeWall.hi)/2,cy,welcomeWall.hi-start,depth,180),
  endCabinet:item('closet',east+endWidth/2,cy,endWidth,depth,180,1),
  projection:dim('0.60 m stair projection',[(east+west)/2,wallFace],[(east+west)/2,lip]),
  view:stop('Basement stair landing',[(west+east)/2,lip+.67],[(west+east)/2,9.86],-.62),
  entryView:stop('Front door view',[11.69,11.79],[(west+east)/2,10.86],-.09),
};
