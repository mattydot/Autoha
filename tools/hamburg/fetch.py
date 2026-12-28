# Downloads one layer of open map data (Overture Maps, built from OpenStreetMap and official data) for Hamburg
# into <type>.parquet in the current folder. Usage: python fetch.py <release> <theme> <type>, for example
#   fetch.py 2026-12-16.0 buildings building        transportation segment      base water|land|land_use|infrastructure
#   divisions division        places place
# then: python build.py <that folder>   (needs pyarrow, numpy, shapely, scipy, mapbox_earcut)
import sys,os,time,json,urllib.request
import pyarrow as pa, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq
from pyarrow import fs
rel,theme,typ=sys.argv[1:4]; W,E,Sx,N=9.88,10.27,53.40,53.62; t=time.time()
opt={}
if os.environ.get('HTTPS_PROXY'): opt['proxy_options']=os.environ['HTTPS_PROXY']
if os.environ.get('SSL_CERT_FILE'): opt['tls_ca_file_path']=os.environ['SSL_CERT_FILE']
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',**opt)
d=ds.dataset(f'overturemaps-us-west-2/release/{rel}/theme={theme}/type={typ}/',filesystem=s3,format='parquet')
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>Sx)
want=['id','geometry','names','height','num_floors','class','subtype','roof_shape','roof_height','facade_color','facade_material','roof_color','min_height','level','road_surface','road_flags','level_rules','connectors','speed_limits','access_restrictions','width_rules','lane_count','is_salt','source_tags','categories','taxonomy','basic_category','has_parts','rail_flags']
cols=[c for c in want if c in d.schema.names]
tb=d.to_table(columns=cols,filter=f); pq.write_table(tb,typ+'.parquet'); print(typ,tb.num_rows,round(time.time()-t),'s',cols)
