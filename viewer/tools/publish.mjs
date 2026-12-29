import { copyFile,readFile,writeFile,rename,rmdir,unlink } from 'node:fs/promises';
const file=new URL('../dist/index.html',import.meta.url), html=await readFile(file,'utf8');
const notices=await Promise.all(['three','react','react-dom','scheduler','lucide-react','three-gpu-pathtracer','three-mesh-bvh'].map(async name=>
  `${name}\n${await readFile(new URL(`../node_modules/${name}/LICENSE`,import.meta.url),'utf8')}`));
// The person's body and movement come from this library.
notices.push(`Microsoft Rocketbox Avatar Library\n${await readFile(new URL('person/LICENSE',import.meta.url),'utf8')}`);
await writeFile(file,html.replace('</body>',`<script type="text/plain" id="software-notices">\n${notices.join('\n\n')}\n</script></body>`));
const target=new URL('../../Dori House.html',import.meta.url);
try{
  await rename(file,target);
}catch(e){
  // A Windows sync client can allow a file update but temporarily block a rename.
  if(process.platform!=='win32'||e.code!=='EPERM')throw e;
  console.warn('Windows blocked the rename. Copying the completed walkthrough instead.');
  await copyFile(file,target);
  await unlink(file);
}
await rmdir(new URL('../dist/', import.meta.url));
console.log('Ready to open: Dori House.html (no server required)');
