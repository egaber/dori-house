import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vertex=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// Denoise lighting rather than painted colour: normals, distance and albedo
// keep the filter from smearing wood grain, cabinet reveals or silhouette edges.
const filter=`
varying vec2 v;
uniform sampler2D image,albedo,normals,depth;
uniform vec2 pixel;
uniform float stride,nearZ,farZ,first,noise;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float distAt(vec2 uv){float z=texture2D(depth,uv).r;return nearZ*farZ/(farZ-z*(farZ-nearZ));}
vec3 guide(vec2 uv){return max(vec3(.12),texture2D(albedo,uv).rgb*.84+.08);}
vec3 signalAt(vec2 uv){vec3 a=max(vec3(0.),texture2D(image,uv).rgb);return first>.5?a/guide(uv):a;}
void main(){
 vec3 c=signalAt(v),a=guide(v),n=texture2D(normals,v).xyz*2.-1.;float z=distAt(v),cl=lum(c),limit=1.e7;
 if(first>.5){
  float s[9];for(int j=0;j<3;j++)for(int i=0;i<3;i++){s[3*j+i]=lum(signalAt(v+vec2(float(i-1),float(j-1))*pixel));}
  for(int j=1;j<9;j++)for(int i=8;i>=1;i--){if(s[i]<s[i-1]){float t=s[i];s[i]=s[i-1];s[i-1]=t;}}
  limit=max(.24+s[6]*2.05,s[4]*3.0+.12);cl=min(cl,limit);
 }
 vec3 sum=vec3(0.);float weights=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 uv=clamp(v+vec2(float(i),float(j))*stride*pixel,pixel*.5,1.-pixel*.5);
  vec3 b=signalAt(uv),nn=texture2D(normals,uv).xyz*2.-1.,aa=guide(uv);float ll=max(.00001,lum(b));
  b*=min(1.,limit/ll);ll=min(limit,ll);
  float kernel=(i==0?6.:abs(i)==1?4.:1.)*(j==0?6.:abs(j)==1?4.:1.);
  float normalWeight=pow(clamp(dot(n,nn),.0001,1.),24.);
  float edge=abs(distAt(uv)-z)/(.025+z*.014*stride)+length(a-aa)*3.2;
  float rad=abs(log(.07+cl)-log(.07+ll));
  float w=kernel*normalWeight*exp(-min(edge+rad/(noise*(first>.5?2.3:1.)),28.));
  sum+=b*w;weights+=w;
 }
 gl_FragColor=vec4(weights>.0001?sum/weights:c*min(1.,limit/max(.00001,lum(c))),1.);
}`;
// readPixels returns the bottom row first; write that row at the top of the PNG.
const finish=`
varying vec2 v;uniform sampler2D image,albedo;uniform vec3 balance,siteLight;
void main(){vec2 uv=vec2(v.x,1.-v.y);vec4 base=texture2D(albedo,uv);
 gl_FragColor=vec4(base.a<.5?base.rgb*siteLight:texture2D(image,uv).rgb*max(vec3(.12),base.rgb*.84+.08)*balance,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class PhotoFilm{
  private colors:T.WebGLRenderTarget;
  private normal:T.WebGLRenderTarget;
  private a:T.WebGLRenderTarget;
  private b:T.WebGLRenderTarget;
  private quad=new FullScreenQuad();
  private pass:T.ShaderMaterial;
  private output:T.ShaderMaterial;
  constructor(private r:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,w:number,h:number,night:boolean){
    const make=()=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false});
    this.a=make();this.b=make();this.colors=new T.WebGLRenderTarget(w,h);
    this.normal=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
    const materials=new Map<T.Material,T.MeshBasicMaterial>(),restore:{o:T.Mesh;m:T.Material;visible:boolean}[]=[];
    const nmat=new T.MeshNormalMaterial({side:T.DoubleSide}),bg=scene.background,siteLight=new T.Color(0xffffff);
    try{
      scene.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)){
        const m=o.material;restore.push({o,m,visible:o.visible});
        // Guide the filter with the shelves, bottles and ceramics behind the pane, not a flat glass surface.
        if(m.transmission>.9||m.name==='Tinted appliance glass'){o.visible=false;return;}
        let flat=materials.get(m);if(!flat){
          flat=new T.MeshBasicMaterial({color:m.color,map:m.map,side:m.side,alphaTest:m.alphaTest});
          if(m.name==='Site photograph'){
            // Photographs contain resolved lighting; do not denoise their painted detail.
            flat.color.set(0xffffff);
            // Apply the night tint after the 8-bit albedo pass to preserve shadow detail.
            if(night)siteLight.copy(m.emissive).multiplyScalar(m.emissiveIntensity);
            flat.onBeforeCompile=shader=>{
              shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=0.;');
            };
            flat.customProgramCacheKey=()=>'site-photo-albedo';
          }
          materials.set(m,flat);
        }
        o.material=flat;
      }});
      scene.background=new T.Color(.72,.72,.72);r.setRenderTarget(this.colors);r.render(scene,camera);
      scene.background=new T.Color(.5,.5,1);scene.overrideMaterial=nmat;r.setRenderTarget(this.normal);r.render(scene,camera);
    }finally{scene.overrideMaterial=null;scene.background=bg;for(const {o,m,visible} of restore){o.material=m;o.visible=visible;}
      for(const m of materials.values())m.dispose();nmat.dispose();r.setRenderTarget(null);}
    this.pass=new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:filter,uniforms:{image:{value:null},albedo:{value:this.colors.texture},normals:{value:this.normal.texture},depth:{value:this.normal.depthTexture},pixel:{value:new T.Vector2(1/w,1/h)},nearZ:{value:camera.near},farZ:{value:camera.far},stride:{value:1},first:{value:1},noise:{value:1}}});
    this.output=new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:finish,uniforms:{image:{value:null},albedo:{value:this.colors.texture},siteLight:{value:siteLight},balance:{value:new T.Vector3(.97,1.005,1.065)}}});
  }
  draw(texture:T.Texture,samples:number){
    this.quad.material=this.pass;const u=this.pass.uniforms;let src=texture;
    for(let k=0;k<(samples<80?4:3);k++){
      const dest=k%2===0?this.a:this.b;u.image.value=src;u.stride.value=2**k;u.first.value=k===0?1:0;u.noise.value=Math.max(.31,1.24/Math.pow(Math.max(1,samples)/8,.34));
      this.r.setRenderTarget(dest);this.quad.render(this.r);src=dest.texture;
    }
    this.r.setRenderTarget(null);this.quad.material=this.output;this.output.uniforms.image.value=src;this.quad.render(this.r);
  }
  dispose(){this.a.dispose();this.b.dispose();this.colors.dispose();this.normal.dispose();this.pass.dispose();this.output.dispose();this.quad.dispose();}
}
