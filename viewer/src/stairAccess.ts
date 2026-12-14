import { H,V,door,item,stop,dim } from './plan';

export const gardenDivider=H(9.32,.22,7.26,.20);
export const gardenReturnWall=V(7.26,9.40,10.58,.20);
const width=.90,east=gardenReturnWall.line-gardenReturnWall.t/2,west=east-width;
const roomDoor={...door(7.64,.93),leaf:'concealed' as const};
export const welcomeWall=H(10.445,east,11.75,.25,[roomDoor]);
const wallFace=welcomeWall.line+welcomeWall.t/2,depth=.60,lip=wallFace+depth,cy=wallFace+depth/2;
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
