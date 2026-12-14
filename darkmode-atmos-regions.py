import json, pathlib, requests
p=pathlib.Path(__file__).with_name('darkmode-atmos-regions.json')
if p.exists(): raise SystemExit(0)
u='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson'
r=requests.get(u,timeout=120);r.raise_for_status();out=[]
from shapely.geometry import shape
for f in r.json()['features']:
 g=shape(f['geometry']).simplify(.035,preserve_topology=True); pt=g.representative_point(); rings=[]
 for poly in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
  if poly.geom_type=='Polygon':rings.append([[round(x,4),round(y,4)] for x,y in poly.exterior.coords])
 out.append([f['properties'].get('name_en') or f['properties'].get('name') or '',round(pt.x,4),round(pt.y,4),rings])
assert len(out)>3000
p.write_text(json.dumps(out,separators=(',',':')))
