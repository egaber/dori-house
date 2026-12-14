import { readFile,writeFile,rename,rmdir } from 'node:fs/promises';
const file=new URL('../dist/index.html',import.meta.url), html=await readFile(file,'utf8');
const notices=await Promise.all(['three','react','react-dom','scheduler','lucide-react','three-gpu-pathtracer','three-mesh-bvh'].map(async name=>
  `${name}\n${await readFile(new URL(`../node_modules/${name}/LICENSE`,import.meta.url),'utf8')}`));
await writeFile(file,html.replace('</body>',`<script type="text/plain" id="software-notices">\n${notices.join('\n\n')}\n</script></body>`));
await rename(file, new URL('../../Dori House.html', import.meta.url));
await rmdir(new URL('../dist/', import.meta.url));
console.log('Ready to open: Dori House.html (no server required)');
