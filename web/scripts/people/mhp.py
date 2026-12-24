"""Reads the .pack files of the ara3d-data npm package (CC0 MakeHuman data)."""
import gzip,json,os,struct,numpy as np
A=os.environ['PEOPLE_DATA']+'/'  # .../ara3d-data/package/assets
T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int8Array':'i1','Int32Array':'<i4'}
def load(f):
    b=gzip.open(A+f).read(); assert b[:4]==b'MHP1'; L=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+L]); o=(8+L+3)//4*4
    end=max(a['offset']+a['length']*np.dtype(T[a['type']]).itemsize for a in h['arrays']); best=len(b)-end
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']},(o,best)
