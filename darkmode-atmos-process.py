"""Download public GFS 1-degree GRIB2 files, publish only complete forecast."""
import datetime as dt, json, tempfile, pathlib, time
import requests, eccodes as ec, numpy as np
root=pathlib.Path(__file__).resolve().parent
now=dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=5)
run=now.replace(hour=now.hour//6*6,minute=0,second=0,microsecond=0)
manifest=root/'darkmode-atmos-manifest.json'
if manifest.exists() and json.loads(manifest.read_text())['run']==run.isoformat(): raise SystemExit(0)
fields={'10u':('u',1,0),'10v':('v',1,0),'2t':('t',1.8,-459.67),'2r':('rh',1,0),'prate':('rain',3600,0),'csnow':('snow',1,0),'gust':('gust',2.23694,0),'prmsl':('pressure',.01,0),'tcc':('cloud',1,0),'vis':('vis',.000621371,0)}
frames=[]
for hour in range(0,73,3):
 params={'file':f'gfs.t{run.hour:02}z.pgrb2.1p00.f{hour:03}','dir':f'/gfs.{run:%Y%m%d}/{run.hour:02}/atmos'}
 for var in ['UGRD','VGRD','TMP','RH','PRATE','CSNOW','GUST','PRMSL','TCDC','VIS']:params['var_'+var]='on'
 for lev in ['10_m_above_ground','2_m_above_ground','surface','mean_sea_level','entire_atmosphere']:params['lev_'+lev]='on'
 r=requests.get('https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_1p00.pl',params=params,timeout=120);r.raise_for_status()
 frame={'time':(run+dt.timedelta(hours=hour)).isoformat()}
 with tempfile.TemporaryFile() as f:
  f.write(r.content);f.seek(0)
  while (gid:=ec.codes_grib_new_from_file(f)) is not None:
   try:
    key=ec.codes_get(gid,'shortName')
    if key not in fields:continue
    name,scale,offset=fields[key]; vals=ec.codes_get_values(gid); lats=ec.codes_get_array(gid,'latitudes'); lons=ec.codes_get_array(gid,'longitudes'); grid=np.full((181,360),np.nan);grid[np.rint(90-lats).astype(int),np.rint(lons).astype(int)%360]=vals*scale+offset
    frame[name]=[round(float(v),2) if np.isfinite(v) and abs(v)<1e8 else None for v in grid.ravel()]
   finally:ec.codes_release(gid)
 if not all(k in frame for k in ['u','v','rain']):raise RuntimeError('Required fields missing')
 frames.append(frame);time.sleep(10)
name='darkmode-atmos-forecast.json'; tmp=root/(name+'.tmp');tmp.write_text(json.dumps({'run':run.isoformat(),'frames':frames},separators=(',',':'),allow_nan=False));tmp.replace(root/name);manifest.write_text(json.dumps({'run':run.isoformat(),'file':name}))
