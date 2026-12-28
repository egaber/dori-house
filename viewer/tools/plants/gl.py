"""glTF reader and connected components for the plant scans."""
import json,os,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
T={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Model:
    def __init__(s,d):
        s.d=d;s.g=json.load(open(d+'/model.gltf'));s.b=[np.fromfile(d+'/'+b['uri'],np.uint8) for b in s.g['buffers']]
    def acc(s,i):
        a=s.g['accessors'][i];v=s.g['bufferViews'][a['bufferView']];t=T[a['componentType']];n=N[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
        st=v.get('byteStride',0);sz=np.dtype(t).itemsize*n
        if st and st!=sz: return np.lib.stride_tricks.as_strided(s.b[v['buffer']][o:],(a['count'],sz),(st,1)).copy().view(t).reshape(-1,n)
        r=s.b[v['buffer']][o:o+a['count']*sz].view(t);return r.reshape(-1,n) if n>1 else r
    def matrix(s,n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
        m=np.eye(4);x,y,z,w=n.get('rotation',[0,0,0,1]);sc=n.get('scale',[1,1,1])
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        m[:3,:3]=R*np.array(sc);m[:3,3]=n.get('translation',[0,0,0]);return m
    def prims(s):
        """node name, material, positions, normals, uvs, triangles - in world space (y up)"""
        for n in s.g['nodes']:
            if 'mesh' not in n: continue
            m=s.matrix(n)
            for p in s.g['meshes'][n['mesh']]['primitives']:
                a=p['attributes'];P=s.acc(a['POSITION']).astype(float)@m[:3,:3].T+m[:3,3];Q=s.acc(a['NORMAL']).astype(float)@np.linalg.inv(m[:3,:3]);Q/=np.linalg.norm(Q,axis=1,keepdims=True)+1e-9
                yield n.get('name',''),s.g['materials'][p['material']]['name'],P,Q,s.acc(a['TEXCOORD_0']).astype(float),s.acc(p['indices']).astype(np.int64).reshape(-1,3)
def weld(P,F):
    k=np.round(P*20000).astype(np.int64);_,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);return inv.reshape(-1)[F],len(i)
def components(P,F):
    G,n=weld(P,F);e=np.concatenate([G[:,[0,1]],G[:,[1,2]]]);c=connected_components(coo_matrix((np.ones(len(e),bool),(e[:,0],e[:,1])),(n,n)),directed=False)[1]
    return c[G[:,0]]
