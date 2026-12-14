import type { Batch } from './batch';
import { random } from './materials';
import type { StreetMaterials } from './streetMaterials';

type PlantMaterials=Pick<StreetMaterials,'hedge'|'crown'|'leaf'|'leafDark'|'bark'|'trunk'>;
export function streetPlanting(b:Batch,m:PlantMaterials){
  const r=random(569),tau=Math.PI*2;
  // Fixed, curved sprays sit on the tips of independent branches. They don't
  // turn with the camera or flatten into one silhouette from upstairs.
  function spray(x:number,y:number,z:number,w:number,h:number,angle:number,dense:boolean,depth=1){
    const c=Math.cos(angle),s=Math.sin(angle),lean=(r()-.5)*h,roll=(r()-.5)*h*.65;
    b.surface(2,1,(u,v)=>{
      const a=(u-.5)*w,d=depth*((v-.5)*lean+.12*w*Math.sin(u*Math.PI));
      return [x+c*a-s*d,y+s*a+c*d,z+(v-.5)*h+(u-.5)*roll];
    },dense?m.hedge:m.crown,r()>.5?1:-1);
  }
  function tree(x:number,y:number,z:number,h:number,dense=false){
    const s=h/5.4,dx=(r()-.5)*.43,dy=(r()-.5)*.32;
    const trunk=z+h*(.28+.062*r()),twist=r()*tau;
    b.rod(x,y,z,x+dx,y+dy,trunk,.137*s,m.trunk,.094*s,9);
    b.rod(x+dx,y+dy,trunk,x+dx*1.9,y+dy*1.6,trunk+h*.33,.093*s,m.trunk,.041*s);
    for(let i=0;i<4;i++){
      const angle=i*2.4+twist,d=(.69+r()*.53)*s,t=i*.26;
      const u=x+Math.cos(angle)*d,v=y+Math.sin(angle)*d,w=trunk+h*(.13+.21*t+.12*r());
      b.rod(x+dx*(1+.9*t),y+dy*(1+.6*t),trunk+t*h*.33,u,v,w,.066*s,m.trunk,.047*s,6);
      for(let j=-1;j<=1;j++){
        const a=angle+j*1.24+r()*.43,f=(.42+r()*.88)*s;
        const X=u+Math.cos(a)*f,Y=v+Math.sin(a)*f,Z=w+(.38+r()*.72)*s;
        b.rod(u,v,w,X,Y,Z,.038*s,m.trunk,.013*s,5);
        for(let k=0;k<3;k++){
          const A=a+k*2.35,D=r()*.79*s,U=X+Math.cos(A)*D,V=Y+Math.sin(A)*D,H=Z+r()*.92*s;
          b.rod(X,Y,Z,U,V,H,.016*s,m.trunk,.005*s,4);
          spray(U,V,H,(1.44+r()*.98)*s,(1.12+r()*.77)*s,A,dense);
        }
      }
    }
    for(let j=0;j<7;j++)spray(x+dx*2,y+dy,z+h*.88,2*s,1.76*s,j*2.42,dense);
  }
  function thicket(x:number,y:number,z:number,w:number,h:number){
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      spray(x+.21*w*Math.cos(a),y+.15*w*Math.sin(a),z+h*(.36+.09*r()),w*.81,h*(1+r()*.4),a+1.57,true);
    }
  }
  function shrub(x:number,y:number,z:number,w:number,h:number){
    const n=Math.ceil(h/w*3)+3;
    b.cyl(x,y,z,.034,.072,h*.8,m.bark,6);
    for(let k=0;k<n;k++){
      const a=k*2.4,t=k/n,span=w*(1-.34*t*t),v=z+h*(.16+.65*t);
      for(let j=0;j<3;j++){
        const angle=a+j*2.09;
        spray(x+Math.cos(angle)*span*.16,y+Math.sin(angle)*span*.16,v,span,Math.min(h*.63,w*1.15),angle+1.57,true);
      }
    }
  }
  function palm(x:number,y:number,z:number,h:number){
    const s=h/7,top=z+h;
    b.rod(x,y,z,x+.21,y,top,.21*s,m.bark,.115*s,12);
    for(let j=0;j<13;j++){
      const a=2.4*j+r()*.33,c=Math.cos(a),d=Math.sin(a),len=(1.35+r()*1.18)*s;
      const rise=(j/12*2.12-1.52)*s,curve=(.55+r()*.71)*s;
      const height=(t:number)=>top+t*rise+4*t*(1-t)*curve;
      b.tube([[x+.21,y,top],[x+.21+c*len*.5,y+d*len*.5,height(.5)],[x+.21+c*len,y+d*len,height(1)]],.025*s,m.leafDark,false,6);
      for(let k=1;k<=15;k++){
        const t=k/15,f=(.13+.55*Math.sin(Math.PI*t))*(.87+.22*r())*s;
        for(const side of [-1,1])b.leaf(x+.21+c*len*t,y+d*len*t,height(t),a+side*(1.13-.6*t),f,.111*s,-f*(.48+r()*.6),j%3?m.leaf:m.leafDark);
      }
    }
  }
  return {tree,shrub,palm,thicket,spray};
}
