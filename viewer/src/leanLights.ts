import { ShaderChunk,Vector3,Matrix4,PointLight,RectAreaLight,SpotLight,type Camera,type Frustum,type Object3D } from 'three';

/** Room for the lamps in their shared buffer, counted in groups of four numbers. */
const room=128;

// The scene keeps a constant number of lamps so that shaders never recompile. Most of them
// are off in daylight, and the rest light a small part of the picture. The renderer would
// send all of them again with every change of finish, a hundred times in a frame. Here all
// finishes read one buffer, and it holds only the lamps that shine into the view.
// None of this changes the image.
function edit(chunk:string,from:string,to:string){
  if(!chunk.includes(from))throw new Error(`Unexpected light shader: ${from} is missing`);
  return chunk.replace(from,()=>to);
}
const loop=(lamp:string)=>new RegExp(`#pragma unroll_loop_start\\s+(for \\( int i = 0; i < NUM_${lamp}_LIGHTS; i \\+\\+ \\) \\{[\\s\\S]*?)#pragma unroll_loop_end`);
/** One loop instead of a copy of the whole material for every lamp: a third of the compile time. */
function compact(chunk:string,lamp:'POINT'|'SPOT'|'RECT_AREA',change:(body:string)=>string){
  const found=loop(lamp).exec(chunk);
  if(!found)throw new Error(`Unexpected light shader: no loop over the ${lamp} lights`);
  const lean=change(found[1]).replaceAll('UNROLLED_LOOP_INDEX','0');
  // Lamps with their own shadow or picture need constant indices, and keep the original loop.
  return chunk.replace(found[0],()=>lamp==='RECT_AREA'?lean:`#if NUM_${lamp}_LIGHT_SHADOWS == 0${lamp==='SPOT'?' && NUM_SPOT_LIGHT_MAPS == 0':''}
	${lean}
	#else
	${found[0]}
	#endif`);
}
ShaderChunk.lights_pars_begin=edit(ShaderChunk.lights_pars_begin,'uniform vec3 ambientLightColor;',`uniform vec3 ambientLightColor;
#if NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 || NUM_RECT_AREA_LIGHTS > 0
	layout( std140 ) uniform Lamps {
		ivec4 lampsLit; // Points, spots and rectangles, in this order.
		vec4 lampData[ ${room} ];
	};
#endif`);
let lights=ShaderChunk.lights_fragment_begin;
// Outside the cone of a downlight, or beyond its range, there is nothing to add.
const reach=(body:string)=>edit(body,'RE_Direct(','if ( directLight.visible ) RE_Direct(');
lights=compact(lights,'POINT',body=>reach(edit(edit(body,'i < NUM_POINT_LIGHTS','i < lampsLit.x'),'pointLight = pointLights[ i ];',`vec4 place = lampData[ 2 * i ], power = lampData[ 2 * i + 1 ];
		pointLight = PointLight( place.xyz, power.rgb, place.w, power.w );`)));
lights=compact(lights,'SPOT',body=>reach(edit(edit(body,'i < NUM_SPOT_LIGHTS','i < lampsLit.y'),'spotLight = spotLights[ i ];',`int at = 2 * lampsLit.x + 4 * i;
		vec4 place = lampData[ at ], power = lampData[ at + 1 ], aim = lampData[ at + 2 ];
		spotLight = SpotLight( place.xyz, aim.xyz, power.rgb, place.w, power.w, aim.w, lampData[ at + 3 ].x );`)));
lights=compact(lights,'RECT_AREA',body=>edit(edit(body,'i < NUM_RECT_AREA_LIGHTS','i < lampsLit.z'),'rectAreaLight = rectAreaLights[ i ];',`int at = 2 * lampsLit.x + 4 * ( lampsLit.y + i );
		rectAreaLight = RectAreaLight( lampData[ at ].rgb, lampData[ at + 1 ].xyz, lampData[ at + 2 ].xyz, lampData[ at + 3 ].xyz );`));
// A face turned away from the sun is dark before its shadow is looked up. Leaves
// and other two-sided surfaces also let the light through, so they always look.
lights=edit(lights,'getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
		#if !defined( DOUBLE_SIDED ) && !defined( USE_CLEARCOAT )
			directLight.visible = dot( geometryNormal, directLight.direction ) > 0.0;
		#endif`);
ShaderChunk.lights_fragment_begin=lights;

// The windows and LED strips are one-sided rectangles. Test the side before the costly integral.
let physical=edit(ShaderChunk.lights_physical_pars_fragment,'vec2 uv = LTC_Uv( normal, viewDir, roughness );',`
		vec3 corner = rectCoords[ 0 ] - position;
		if ( dot( cross( halfWidth, halfHeight ), corner ) < 0.0 ) return;
		vec4 above = vec4( dot( normal, corner ), dot( normal, rectCoords[ 1 ] - position ), dot( normal, rectCoords[ 2 ] - position ), dot( normal, rectCoords[ 3 ] - position ) );
		if ( all( lessThanEqual( above, vec4( 0.0 ) ) ) ) return;

		vec2 uv = LTC_Uv( normal, viewDir, roughness );`);
// These tables have no smaller versions. Without derivatives they can be read inside a loop.
for(const table of ['ltc_1','ltc_2'])physical=edit(physical,`texture2D( ${table}, uv )`,`textureLod( ${table}, uv, 0.0 )`);
ShaderChunk.lights_physical_pars_fragment=physical;

type Lamp=PointLight|SpotLight|RectAreaLight;
const kind=(l:Lamp)=>l instanceof PointLight?0:l instanceof SpotLight?1:2;
const shows=(o:Object3D|null):boolean=>!o||o.visible&&shows(o.parent);
const place=new Vector3(),aim=new Vector3(),turn=new Matrix4();

/** The lamps as the current camera sees them, in the buffer that every finish reads. */
export class Lamps {
  private lamps:Lamp[]=[];
  private bytes=new Uint8Array(16*(room+1));
  readonly lit=new Int32Array(this.bytes.buffer,0,4);
  readonly values=new Float32Array(this.bytes.buffer,16);
  private gl?:WebGL2RenderingContext;
  private buffer:WebGLBuffer|null=null;
  /** Follow the lamps among these objects, also while they are off. */
  watch(objects:Object3D[]){
    this.lamps=[];
    for(const root of objects)root.traverse(o=>{if(o instanceof PointLight||o instanceof SpotLight||o instanceof RectAreaLight)this.lamps.push(o);});
    this.lamps.sort((a,b)=>kind(a)-kind(b));
  }
  /** List the lamps that shine into the view, not those that are dark, hidden or too far away. Returns how many numbers they take. */
  pack(camera:Camera,view:Frustum){
    const {lit,values}=this,eye=camera.matrixWorldInverse;
    let n=0;
    const put=(x:number,y:number,z:number,w:number)=>{values[n++]=x;values[n++]=y;values[n++]=z;values[n++]=w;};
    lit.fill(0);
    for(const lamp of this.lamps){
      const {color:{r,g,b},intensity:i,matrixWorld}=lamp;
      if(i*(r+g+b)<=0||n+16>values.length||!shows(lamp))continue;
      place.setFromMatrixPosition(matrixWorld);
      if(lamp instanceof RectAreaLight){
        place.applyMatrix4(eye);
        const e=turn.multiplyMatrices(eye,matrixWorld).extractRotation(turn).elements,w=lamp.width/2,h=lamp.height/2;
        put(r*i,g*i,b*i,0);put(place.x,place.y,place.z,0);put(e[0]*w,e[1]*w,e[2]*w,0);put(e[4]*h,e[5]*h,e[6]*h,0);
      }else{
        const {distance,decay}=lamp;
        if(distance&&view.planes.some(p=>p.distanceToPoint(place)<-distance))continue;
        if(lamp instanceof SpotLight)aim.setFromMatrixPosition(lamp.target.matrixWorld).subVectors(place,aim).transformDirection(eye);
        place.applyMatrix4(eye);
        put(place.x,place.y,place.z,distance);put(r*i,g*i,b*i,decay);
        if(lamp instanceof SpotLight){put(aim.x,aim.y,aim.z,Math.cos(lamp.angle));put(Math.cos(lamp.angle*(1-lamp.penumbra)),0,0,0);}
      }
      lit[kind(lamp)]++;
    }
    return n;
  }
  send(gl:WebGL2RenderingContext,camera:Camera,view:Frustum){
    const n=this.pack(camera,view);
    if(!this.buffer){
      this.gl=gl;this.buffer=gl.createBuffer();
      gl.bindBuffer(gl.UNIFORM_BUFFER,this.buffer);gl.bufferData(gl.UNIFORM_BUFFER,this.bytes.length,gl.DYNAMIC_DRAW);
    }
    // A program reads its only block from the first binding, unless it is told otherwise.
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.buffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER,0,this.bytes,0,16+4*n);
  }
  dispose(){this.gl?.deleteBuffer(this.buffer);this.buffer=null;}
}