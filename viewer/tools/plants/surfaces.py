"""Bark, turf, mulch, stone and deck photographs -> assets/*.webp"""
import paths
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from paths import OUT
LUM=np.array([.3,.59,.11])
def open_(p,size,mode='RGB'): return np.asarray(Image.open(p).convert(mode).resize((size,size),Image.LANCZOS)).astype(float)/255
def put(a,dst,q):
    Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')).save(f'{OUT}/{dst}',quality=q,method=6);print(dst,a.shape[1],os.path.getsize(f'{OUT}/{dst}')//1024,'KB')
def bark():
    for n,s in (('olive','island_tree_01'),('shade','island_tree_02'),('feather','tree_small_02')):
        put(open_(f'hi/{s}_diff.jpg',1024),f'bark-{n}.webp',66);put(open_(f'hi/{s}_nor.jpg',768),f'bark-{n}-normal.webp',72)
    put(open_('surf/bark_willow_02_diff.jpg',512),'bark-plain.webp',70);put(open_('surf/bark_willow_02_nor.jpg',512),'bark-plain-normal.webp',74)
def ground():
    # Fold the photographed occlusion into the colour, so gaps between blades and chips stay dark.
    for n,dst,low,gain,q,size,qn in (('Grass004','turf',.55,1,58,512,62),('Ground048','mulch',.5,1.12,62,768,66)):
        f=f'ground/{n}/{n}_2K-JPG_';put(open_(f+'Color.jpg',1024)*(low+(1-low)*open_(f+'AmbientOcclusion.jpg',1024,'L'))[...,None]*gain,f'{dst}.webp',q);put(open_(f+'NormalGL.jpg',size),f'{dst}-normal.webp',qn)
def stone():
    # Brightness relative to the stone's own mean: the shader supplies the colour of each slab.
    def detail(n): l=open_(f'surf/{n}_diff.jpg',1024)**2.2@LUM;return .5*l/nd.gaussian_filter(l,164,mode='wrap')
    l=nd.gaussian_filter(open_('surf/rock_2_diff.jpg',1024)@LUM,14,mode='wrap');put(np.dstack([detail('rock_08'),detail('rock_2'),(l-l.min())/np.ptp(l)]),'stone-face.webp',74)
    put(open_('surf/rock_08_nor.jpg',768),'stone-relief-a.webp',68);put(open_('surf/rock_2_nor.jpg',768),'stone-relief-b.webp',68)
def deck():
    t=open_('surf/teak_veneer_diff.jpg',1024)**2.2;l=(t@LUM)[...,None];t=t*.62+l*np.array([1.02,.97,.90])*.38;t=t/t.mean((0,1))*np.array([.315,.205,.118]);m=t.mean((0,1));put((m*(t/m)**1.25)**(1/2.2),'deck-teak.webp',74)
if __name__=='__main__': bark();ground();stone();deck()
