import { ShaderChunk } from 'three';

// The scene keeps a constant number of lamps so that shaders never recompile.
// Most of them are off in daylight. Skip a dark lamp instead of evaluating the
// full material response and multiplying it by black.
function skipDark(chunk:string,lamp:'point'|'spot'){
  const pick=`${lamp}Light = ${lamp}Lights[ i ];`,start=chunk.indexOf(pick);
  if(start<0)throw new Error(`Unexpected ${lamp} light shader`);
  const end=chunk.indexOf('reflectedLight );',start)+'reflectedLight );'.length;
  return `${chunk.slice(0,start+pick.length)}
\t\tif ( ${lamp}Light.color != vec3( 0.0 ) ) {${chunk.slice(start+pick.length,end)}
\t\t}${chunk.slice(end)}`;
}
ShaderChunk.lights_fragment_begin=skipDark(skipDark(ShaderChunk.lights_fragment_begin,'point'),'spot')
  .replace('RE_Direct_RectArea( rectAreaLight','if ( rectAreaLight.color != vec3( 0.0 ) ) RE_Direct_RectArea( rectAreaLight');
