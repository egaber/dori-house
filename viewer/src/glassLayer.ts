import { Mesh } from 'three';
import type { Object3D } from 'three';

// The occlusion pass renders layer 0 with an opaque normal override that ignores
// alpha. Keep glass, and alpha-cut branches and rooftops, on layer 1, which the
// cameras also render, so they don't turn into solid rectangles in that pass.
export function separateGlass(root:Object3D){
  root.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&(o.material.transparent||o.material.alphaTest>0))o.layers.set(1);});
}
