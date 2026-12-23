"""Retain elapsed 3-hour GFS estimates, not observations."""
import datetime as dt, json, gzip, pathlib
root=pathlib.Path(__file__).resolve().parent
out=root/'darkmode-atmos-history';out.mkdir(exist_ok=True)
now=dt.datetime.now(dt.timezone.utc); cutoff=now-dt.timedelta(days=30)
parse=dt.datetime.fromisoformat
forecast=json.loads((root/'darkmode-atmos-forecast.json').read_text())
for f in forecast['frames']:
    t=parse(f['time'])
    if not cutoff<=t<=now: continue
    path=out/(t.strftime('%Y%m%dT%H%MZ')+'.json.gz')
    if not path.exists():
        payload=json.dumps({'run':forecast['run'],'schema':forecast.get('schema',0),'frames':[f]},separators=(',',':')).encode()
        tmp=path.with_suffix('.tmp');tmp.write_bytes(gzip.compress(payload,compresslevel=6,mtime=0));tmp.replace(path)
entries=[]
for path in sorted(out.glob('*.json.gz')):
    t=dt.datetime.strptime(path.name.split(".")[0],'%Y%m%dT%H%MZ').replace(tzinfo=dt.timezone.utc)
    if t<cutoff: path.unlink();continue
    entries.append({'time':t.isoformat(),'file':path.name,'bytes':path.stat().st_size})
size=sum(e['bytes'] for e in entries)
(out/'index.json').write_text(json.dumps({'frames':entries,'bytes':size,'updated':now.isoformat()}))
print(f'Archive: {len(entries)} frames, {size/1048576:.2f} MiB; 30-day estimate: {size/max(1,len(entries))*240/1048576:.2f} MiB')
if size>500*1048576: print('::warning::Archive exceeds 500 MiB; review hosting and repository size')
