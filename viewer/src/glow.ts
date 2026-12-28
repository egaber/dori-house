import { DataTexture,type Texture } from 'three';

const dark=new DataTexture(new Uint8Array([0,0,0,255]),1,1);
dark.needsUpdate=true;
/**
 * Light that the garden lanterns spill on the ground at night, baked by `night.ts` over
 * plan x -3…18 and y -9…31. Grass and low plants stand in the same light as the paving.
 */
export const glow={glowMap:{value:dark as Texture},glowPower:{value:0}};
