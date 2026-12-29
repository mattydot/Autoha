"""How far every spot of water is from the nearest bank: assets/hamburg/water.bin, one byte per 10 m square (metres, at most 250;
0 = land), row by row from the south-west corner, deflated. The game paints the depth of the Elbe with it, and boats keep to it.
   python water.py <folder with the .parquet files> [out folder]"""
import sys, os, zlib
import numpy as np, shapely
from scipy.ndimage import distance_transform_edt
import build
G = 10; b = build; nx, ns = (b.X1 - b.X0) // G, (b.S1 - b.S0) // G; x, s = np.meshgrid(b.X0 + (np.arange(nx) + 0.5) * G, b.S0 + (np.arange(ns) + 0.5) * G)
ok = np.zeros(nx * ns, bool); t = shapely.STRtree(shapely.points(x.ravel(), s.ravel())); w = np.array([g for g in b.waters() if g.area > 250], dtype=object); ok[t.query(w, predicate='intersects')[1]] = True; ok = ok.reshape(ns, nx)
d = np.where(ok, np.clip(np.round(distance_transform_edt(np.pad(ok, 1, constant_values=True))[1:-1, 1:-1] * G - 4), 1, 250), 0).astype(np.uint8)
z = zlib.compress(d.tobytes(), 9); open(os.path.join(b.OUT, 'water.bin'), 'wb').write(z); print(nx, ns, 'share', round(float(ok.mean()), 3), 'KB', len(z) // 1024)
