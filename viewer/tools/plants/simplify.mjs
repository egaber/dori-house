// Reduce scanned trunks and twigs. Twig tubes keep three or four sides.
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { readFileSync,writeFileSync } from 'node:fs';
await S.ready;
const [name,...targets]=process.argv.slice(2),J=JSON.parse(readFileSync(`work/${name}.raw.json`,'utf8')),b=readFileSync(`work/${name}.raw`);
const buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);let o=0,parts=[],out=[];
J.forEach((g,k)=>{
  const f=(n,T)=>{const a=new T(buf,o,n);o+=n*4;return a;};
  const P=f(g.v*3,Float32Array),N=f(g.v*3,Float32Array),U=f(g.v*2,Float32Array),F=f(g.t*3,Uint32Array),want=Math.min(F.length,(+targets[k]||4000)*3);
  const A=new Float32Array(g.v*5);for(let i=0;i<g.v;i++){A.set(N.subarray(i*3,i*3+3),i*5);A[i*5+3]=U[i*2]*2;A[i*5+4]=U[i*2+1]*2;}
  let [I,err]=S.simplifyWithAttributes(F,P,3,A,5,[.35,.35,.35,.4,.4],null,want,1,[]);
  if(I.length>want*1.15)[I,err]=S.simplifyWithAttributes(F,P,3,A,5,[.1,.1,.1,.1,.1],null,want,1,['Prune']);
  const map=new Map(),idx=new Uint32Array(I.length);let n=0;for(let i=0;i<I.length;i++){let q=map.get(I[i]);if(q===undefined){q=n++;map.set(I[i],q);}idx[i]=q;}
  const p=new Float32Array(n*3),m=new Float32Array(n*3),u=new Float32Array(n*2);for(const [a,q] of map){p.set(P.subarray(a*3,a*3+3),q*3);m.set(N.subarray(a*3,a*3+3),q*3);u.set(U.subarray(a*2,a*2+2),q*2);}
  console.log(name,g.material,g.t,'->',I.length/3,'tris',n,'verts err',err.toFixed(4));
  parts.push(Buffer.from(p.buffer),Buffer.from(m.buffer),Buffer.from(u.buffer),Buffer.from(idx.buffer));out.push({material:g.material,v:n,t:I.length/3});
});
writeFileSync(`work/${name}.lod`,Buffer.concat(parts));writeFileSync(`work/${name}.lod.json`,JSON.stringify(out));
