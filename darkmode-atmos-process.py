"""NOAA GFS 1-degree forecast. Optional v17 fields are compact, size-limited,
and backward compatible with v15's JSON and history files."""
import base64, datetime as dt, gzip, json, pathlib, tempfile, time
import requests, eccodes as ec, numpy as np

ROOT = pathlib.Path(__file__).resolve().parent
LIMIT = 95_000_000  # leave space below GitHub's 100 MiB single-file limit
SIZE = 181 * 360
MISSING = -32768
BASE = {'10u':('u',1,0),'10v':('v',1,0),'2t':('t',1.8,-459.67),
        '2r':('rh',1,0),'prate':('rain',3600,0),'csnow':('snow',1,0),
        'gust':('gust',2.23694,0),'prmsl':('pressure',.01,0),
        'tcc':('cloud',1,0),'vis':('vis',.000621371,0)}
# WMO/NCEP GRIB2 category/number (including NCEP local equivalents).
# (key, scale to display units, offset, stored resolution)
EXTRA = {}
def spec(cat, numbers, key, scale=1, offset=0, q=.1):
    for n in numbers: EXTRA[(0,cat,n)] = (key,scale,offset,q)
spec(1,[33,192],'crain',q=.001)
spec(1,[34,193],'frzr',q=.001)
spec(1,[35,194],'icep',q=.001)
spec(1,[39],'frozen',q=.1)
spec(1,[11],'depth',39.3700787,q=.1)
spec(0,[6],'dew',1.8,-459.67,.1)
spec(0,[21],'feels',1.8,-459.67,.1)
spec(7,[6],'cape',q=1)
spec(7,[7],'cin',q=1)
spec(16,[5,196],'refc',q=.1)
spec(6,[3],'lowcloud')
spec(6,[4],'midcloud')
spec(6,[5],'highcloud')
spec(1,[3],'pwat')
# Numeric GRIB2 identity plus vertical level; ecCodes short names vary.
BASE_CODES = {
 (0,2,2):('10u','heightAboveGround',10),(0,2,3):('10v','heightAboveGround',10),
 (0,0,0):('2t','heightAboveGround',2),(0,1,1):('2r','heightAboveGround',2),
 (0,1,7):('prate','surface',None),(0,1,36):('csnow','surface',None),
 (0,1,195):('csnow','surface',None),(0,2,22):('gust','surface',None),
 (0,3,1):('prmsl','meanSea',None),(0,6,1):('tcc','atmos',None),
 (0,19,0):('vis','surface',None)
}
PRIORITY = ['crain','frzr','icep','frozen','depth','accum','dew','feels','refc',
            'cape','cin','lowcloud','midcloud','highcloud','pwat']
VARS = ['UGRD','VGRD','TMP','RH','PRATE','CSNOW','GUST','PRMSL','TCDC','VIS',
        'CRAIN','CFRZR','CICEP','CPOFP','SNOD','APCP','DPT','APTMP',
        'REFC','CAPE','CIN','LCDC','MCDC','HCDC','PWAT']
LEVELS=['10_m_above_ground','2_m_above_ground','surface','mean_sea_level',
        'entire_atmosphere','entire_atmosphere_(considered_as_a_single_layer)',
        'low_cloud_layer','middle_cloud_layer','high_cloud_layer']

def get(gid,key,default=None):
    try: return ec.codes_get(gid,key)
    except Exception: return default

def grid(gid,scale=1,offset=0):
    vals=ec.codes_get_values(gid)*scale+offset
    lats=ec.codes_get_array(gid,'latitudes'); lons=ec.codes_get_array(gid,'longitudes')
    a=np.full((181,360),np.nan)
    a[np.rint(90-lats).astype(int),np.rint(lons).astype(int)%360]=vals
    a[~np.isfinite(a)|(np.abs(a)>=1e8)]=np.nan
    return a.ravel()

def pack(a,q):
    scaled=np.rint(a/q)
    good=np.isfinite(scaled)&(scaled>-32768)&(scaled<=32767)
    b=np.full(SIZE,MISSING,dtype='<i2')
    b[good]=scaled[good].astype('<i2')
    return [q,base64.b64encode(gzip.compress(b.tobytes(),compresslevel=5,mtime=0)).decode('ascii')]

def collect(hour,run,previous_total,allow_extra=True):
    params={'file':f'gfs.t{run.hour:02}z.pgrb2.1p00.f{hour:03}',
            'dir':f'/gfs.{run:%Y%m%d}/{run.hour:02}/atmos'}
    params.update({'var_'+v:'on' for v in (VARS if allow_extra else VARS[:10])})
    params.update({'lev_'+v:'on' for v in (LEVELS if allow_extra else LEVELS[:5])})
    try:
        r=requests.get('https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_1p00.pl',params=params,timeout=180)
        r.raise_for_status()
        if not r.content.startswith(b'GRIB'):raise ValueError('No GRIB2 returned')
    except (requests.RequestException,ValueError):
        if not allow_extra:raise
        print(f'::warning::Expanded request failed for hour {hour}; retrying basic fields')
        return collect(hour,run,previous_total,False)
    frame={'time':(run+dt.timedelta(hours=hour)).isoformat()}
    options={}; ranks={}; totals={}
    with tempfile.TemporaryFile() as f:
        f.write(r.content); f.seek(0)
        while (gid:=ec.codes_grib_new_from_file(f)) is not None:
            try:
                short=get(gid,'shortName','')
                step=get(gid,'stepType','instant')
                level=get(gid,'typeOfLevel','')
                lev=get(gid,'level',-1)
                code=tuple(get(gid,k,-1) for k in ('discipline','parameterCategory','parameterNumber'))
                # Accumulation: use only verified intervals. Never add overlapping
                # cumulative windows. A missing interval leaves a gap, not a zero.
                if code==(0,1,8) and step=='accum' and level=='surface':
                    start=get(gid,'startStep',-1); end=get(gid,'endStep',-1)
                    if end==hour and start in (0,hour-3):
                        totals[start]=grid(gid)
                    continue
                match=BASE_CODES.get(code)
                if match:
                    alias,kind,height=match
                    if ((kind=='atmos' and level in ('atmosphere','entireAtmosphere','entireAtmosphereSingleLayer','nominalTop')) or (kind==level and (height is None or lev==height))):
                        short=alias
                if short in BASE:
                    key,scale,offset=BASE[short]
                    if key in ('u','v') and (level!='heightAboveGround' or lev!=10):continue
                    if key in ('t','rh') and (level!='heightAboveGround' or lev!=2):continue
                    if key=='vis' and level!='surface':continue
                    if key=='cloud' and level not in ('atmosphere','entireAtmosphere','entireAtmosphereSingleLayer'): continue
                    if key in ('rain','snow','gust') and level!='surface': continue
                    rank=2 if step=='instant' else 1
                    if rank>ranks.get(key,0):
                        a=grid(gid,scale,offset)
                        frame[key]=[round(float(v),2) if np.isfinite(v) else None for v in a]
                        ranks[key]=rank
                elif code in EXTRA:
                    key,scale,offset,q=EXTRA[code]
                    if key in ('dew','feels') and (level!='heightAboveGround' or lev!=2):continue
                    if key in ('crain','frzr','icep','frozen','depth','cape','cin') and level!='surface':continue
                    rank=2 if step=='instant' else 1
                    if rank>ranks.get(key,0):
                        options[key]=pack(grid(gid,scale,offset),q);ranks[key]=rank
            finally: ec.codes_release(gid)
    if not all(k in frame and any(v is not None for v in frame[k]) for k in ['u','v','rain']):
        if allow_extra:return collect(hour,run,previous_total,False)
        raise RuntimeError('Required fields missing')
    if hour==0: total=np.zeros(SIZE)
    elif 0 in totals: total=totals[0]
    elif hour-3 in totals and previous_total is not None: total=previous_total+totals[hour-3]
    else: total=None
    if total is not None: options['accum']=pack(np.where(total>=0,total,np.nan),.1)
    print(f'Hour {hour:03}: base={sorted(k for k in frame if k!="time")} extras={sorted(options)}',flush=True)
    return frame,options,total

def assemble(run,frames,extras):
    payload={'run':run.isoformat(),'schema':17,'frames':frames}
    compact=lambda d:json.dumps(d,separators=(',',':'),allow_nan=False)
    # Measure base once; only add complete field groups when the file will fit.
    used=len(compact(payload).encode())
    if used>LIMIT:raise RuntimeError('Base forecast exceeds safe GitHub file limit; retained prior forecast')
    included=[]
    for key in PRIORITY:
        additions=[(i,x[key]) for i,x in enumerate(extras) if key in x]
        if not additions:continue
        cost=sum(len(key)+len(compact(v))+32 for _,v in additions)
        if used+cost>LIMIT:
            print(f'::warning::Optional field {key} deferred to stay under size limit');continue
        for i,v in additions:frames[i].setdefault('extra',{})[key]=v
        included.append(key);used+=cost
    text=compact(payload)
    if len(text.encode())>LIMIT:raise RuntimeError('Forecast exceeds size limit; retained prior forecast')
    return text,included

def main():
    now=dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=5)
    run=now.replace(hour=now.hour//6*6,minute=0,second=0,microsecond=0)
    manifest=ROOT/'darkmode-atmos-manifest.json'
    # Refresh the same model cycle once after upgrading, if needed.
    if manifest.exists():
        existing=json.loads(manifest.read_text())
        if existing.get('run')==run.isoformat() and existing.get('schema')==17:return
    frames=[];extras=[];prev=None
    for hour in range(0,73,3):
        frame,extra,prev=collect(hour,run,prev)
        frames.append(frame);extras.append(extra);time.sleep(10)
    text,included=assemble(run,frames,extras)
    name='darkmode-atmos-forecast.json';tmp=ROOT/(name+'.tmp')
    tmp.write_text(text);tmp.replace(ROOT/name)
    tmp=manifest.with_suffix('.tmp')
    coverage={k:sum(k in f or k in f.get('extra',{}) for f in frames) for k in list(dict.fromkeys(v[0] for v in BASE.values()))+PRIORITY}
    tmp.write_text(json.dumps({'run':run.isoformat(),'file':name,'schema':17,'extraFields':included,'coverage':coverage,'frames':len(frames),'bytes':len(text.encode())}))
    print('Data coverage:',json.dumps(coverage))
    tmp.replace(manifest)
    print(f'Forecast: {len(text.encode())/1048576:.2f} MiB; optional fields: {included}')
if __name__=='__main__':main()
