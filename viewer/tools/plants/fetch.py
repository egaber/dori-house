"""Download the CC0 plant scans and photographs from Poly Haven and ambientCG (about 330 MB)."""
import paths
import concurrent.futures as cf,io,json,os,urllib.request,zipfile
UA={'User-Agent':'DoriHouse/1.0 (github.com/egaber/dori-house)'}
MODELS='island_tree_01 island_tree_02 tree_small_02 flower_gazania periwinkle_plant fern_02 anthurium_botany_01'.split()
LEAVES=(1,3,13,24,29)
GROUND=('Grass004','Ground048')
SURFACES={'bark_willow_02':'1k','rock_08':'2k','rock_2':'2k','teak_veneer':'2k'}
SHARP={'island_tree_01':('diff:Diffuse','nor:nor_gl'),'island_tree_02':('diff:Diffuse','nor:nor_gl'),'tree_small_02':('diff:Diffuse','nor:nor_gl'),
 'flower_gazania':('diffuse:Diffuse','alpha:Alpha'),'periwinkle_plant':('diffuse:Diffuse','opacity:opacity'),'fern_02':('diffuse:Diffuse','alpha:Alpha'),'anthurium_botany_01':('diffuse:Diffuse','alpha:Alpha')}
def raw(u):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=300).read()
        except OSError as e: err=e
    raise err
def put(u,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p):
        b=raw(u)
        with open(p,'wb') as f: f.write(b)
files=lambda i:json.loads(raw('https://api.polyhaven.com/files/'+i))
def model(i):
    d=f'ph/{i}';f=files(i);g=f['gltf']['1k']['gltf'];put(g['url'],f'{d}/model.gltf')
    for n,v in g.get('include',{}).items(): put(v['url'],f'{d}/{n}')
    for k,v in f.items():
        if k.lower().endswith('alpha') or k.lower()=='opacity':
            e=v['1k'].get('png') or v['1k'].get('jpg');put(e['url'],f"{d}/textures/{e['url'].split('/')[-1]}")
    for pair in SHARP[i]:
        tag,k=pair.split(':');e=f[k]['2k'];e=e['png'] if k in('Alpha','opacity') else e['jpg'];put(e['url'],f"hi/{i}_{tag}.{e['url'].split('.')[-1]}")
    return i
def surface(i):
    f=files(i);r=SURFACES[i]
    for kind,k in (('diff','Diffuse'),('nor','nor_gl')):
        if k in f: put(f[k][r]['jpg']['url'],f'surf/{i}_{kind}.jpg')
    return i
def bundle(name,folder):
    if not os.path.isdir(folder) or not os.listdir(folder): zipfile.ZipFile(io.BytesIO(raw(f'https://ambientcg.com/get?file={name}_2K-JPG.zip'))).extractall(folder)
    return name
if __name__=='__main__':
    with cf.ThreadPoolExecutor(6) as x:
        jobs=[x.submit(model,i) for i in MODELS]+[x.submit(surface,i) for i in SURFACES]+[x.submit(bundle,f'LeafSet{n:03d}',f'leaves/LeafSet{n:03d}') for n in LEAVES]+[x.submit(bundle,n,f'ground/{n}') for n in GROUND]
        for j in cf.as_completed(jobs): print(j.result(),flush=True)
