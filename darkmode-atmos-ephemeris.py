"""Generate verified, interpolable JPL DE440s data for ATMOS. No fake fallback."""
import datetime as dt
import hashlib
import json
import os
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
URL = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp"
MD5 = "3917ee56769db332790c751e2168843d"  # NASA NAIF aa_checksums.txt
CACHE = Path(os.getenv("ATMOS_EPHEMERIS_CACHE", str(Path.home()/".cache/darkmode-atmos")))
BODY_IDS = {"Sun": 10, "Mercury": 199, "Venus": 299, "Earth": 399, "Moon": 301,
            "Mars": 4, "Jupiter": 5, "Saturn": 6, "Uranus": 7, "Neptune": 8, "Pluto": 9}
# Verified NASA Horizons Mars center response, Dec 23 2026 00:00 TDB, J2000 ecliptic, km.
REFERENCE_JD = 2461397.5
REFERENCE_MARS = np.array([-1.388086580579874e8, 2.023088849819129e8, 7.643165557000622e6])
POSITION_STEP = 21600
DIRECTION_STEPS = (600, 300)  # 10 minutes; retry at 5 minutes if needed
DAY = 86400

def checksum(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "md5").hexdigest()

def kernel():
    import requests
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE/"de440s.bsp"
    if not path.exists() or checksum(path) != MD5:
        temp = path.with_suffix(".part")
        with requests.get(URL, stream=True, timeout=(30,120)) as r:
            r.raise_for_status()
            with temp.open("wb") as f:
                for chunk in r.iter_content(1024*1024):
                    f.write(chunk)
        if checksum(temp) != MD5:
            temp.unlink(missing_ok=True)
            raise RuntimeError("NASA kernel checksum mismatch; aborting")
        temp.replace(path)
    return path

def hermite(p0,p1,v0,v1,f,step):
    return ((2*f**3-3*f**2+1)*p0+(f**3-2*f**2+f)*step*v0+
            (-2*f**3+3*f**2)*p1+(f**3-f**2)*step*v1)

def utc_series(ts,start,count,step,offset=0):
    return ts.from_datetimes([start+dt.timedelta(seconds=(i+offset)*step) for i in range(count)])

def positions(eph,t,frame):
    result={}
    sun=eph[10]
    for name,id in BODY_IDS.items():
        if name=="Sun":
            n=np.size(t.tt)
            result[name]=(np.zeros((n,3)),np.zeros((n,3)))
        else:
            p,v=(eph[id]-sun).at(t).frame_xyz_and_velocity(frame)
            result[name]=(np.asarray(p.km).T,np.asarray(v.km_per_s).T)
    return result

def directions(eph,t):
    from skyfield.framelib import itrs
    earth=eph[399].at(t)
    out=[]
    for name in ("Sun","Moon"):
        p=earth.observe(eph[BODY_IDS[name]]).apparent().frame_xyz(itrs).km.T
        p=p/np.linalg.norm(p,axis=1,keepdims=True)
        out.append(p)
    gast=np.unwrap(np.deg2rad(t.gast*15))*180/np.pi
    return np.column_stack([*out,gast])

def unit_rows(v):
    return v/np.linalg.norm(v,axis=1,keepdims=True)

def main():
    from skyfield.api import load,load_file
    from skyfield.framelib import ecliptic_J2000_frame
    path=kernel()
    eph=load_file(str(path)); ts=load.timescale(builtin=True)
    reference=(eph[4]-eph[10]).at(ts.tdb_jd(REFERENCE_JD)).frame_xyz(ecliptic_J2000_frame).km
    ref_error=float(np.linalg.norm(reference-REFERENCE_MARS))
    print(f"Horizons Mars center vs DE440s Mars-system barycenter: {ref_error:.3f} km")
    if ref_error>100:
        raise RuntimeError("Reference mismatch >100 km; no publication")
    now=dt.datetime.now(dt.timezone.utc)
    start=now.replace(hour=0,minute=0,second=0,microsecond=0)-dt.timedelta(days=40)
    days=440
    n=days*DAY//POSITION_STEP+1
    pos=positions(eph,utc_series(ts,start,n,POSITION_STEP),ecliptic_J2000_frame)
    max_err=0.0
    for fraction in (.25,.5,.75):
        exact=positions(eph,utc_series(ts,start,n-1,POSITION_STEP,fraction),ecliptic_J2000_frame)
        for name,(p,v) in pos.items():
            interp=hermite(p[:-1],p[1:],v[:-1],v[1:],fraction,POSITION_STEP)
            max_err=max(max_err,float(np.max(np.linalg.norm(interp-exact[name][0],axis=1))))
    if max_err>5:raise RuntimeError(f"Position interpolation exceeds 5 km: {max_err}")
    # Earth-fixed direction vectors sweep across small circles as Earth rotates.
    # Shorter intervals reduce normalized-linear interpolation curvature error.
    # Keep the original 0.01-degree gate; increase resolution instead of relaxing it.
    for direction_step in DIRECTION_STEPS:
        dn=days*DAY//direction_step+1
        print(f"Testing Sun/Moon directions at {direction_step//60}-minute cadence ({dn} samples)",flush=True)
        earth_dir=directions(eph,utc_series(ts,start,dn,direction_step))
        max_angle=0.0
        # Three interior points every 3 hours across the entire cache interval.
        ids=np.arange(0,dn-1,3*3600//direction_step)
        for fraction in (.25,.5,.75):
            times=ts.from_datetimes([start+dt.timedelta(seconds=(int(i)+fraction)*direction_step) for i in ids])
            actual=directions(eph,times)
            for k in (0,3):
                interp=unit_rows((1-fraction)*earth_dir[ids,k:k+3]+fraction*earth_dir[ids+1,k:k+3])
                angle=np.degrees(np.arccos(np.clip(np.sum(interp*actual[:,k:k+3],axis=1),-1,1)))
                max_angle=max(max_angle,float(np.max(angle)))
        print(f"Sampled Sun/Moon direction maximum: {max_angle:.8f} degree (limit 0.01)",flush=True)
        if max_angle<=.01:
            break
        print("Increasing direction resolution; no data published yet",flush=True)
        del earth_dir
    else:
        raise RuntimeError(f"Sun/Moon direction interpolation exceeds .01 degree: {max_angle}")
    payload={"schema":1,"source":"NASA/JPL DE440s","kernelMd5":MD5,"kernelUrl":URL,
             "frame":"Ecliptic J2000, Sun-centered geometric states, km and km/s",
             "outerBodyDefinition":"Mars, Jupiter, Saturn, Uranus, Neptune and Pluto system barycenters",
             "start":start.isoformat(),"end":(start+dt.timedelta(days=days)).isoformat(),
             "generated":now.isoformat(),"stepSeconds":POSITION_STEP,"directionStepSeconds":direction_step,
             "validation":{"horizonsMarsKm":round(ref_error,6),"sampledInterpolationKm":round(max_err,6),
                           "sampledDirectionDegrees":round(max_angle,8)},
             "bodies":{name:np.column_stack([np.round(p,3),np.round(v,9)]).tolist() for name,(p,v) in pos.items()},
             "earthDirections":np.round(earth_dir,9).tolist()}
    output=ROOT/"darkmode-atmos-ephemeris.json"
    tmp=output.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload,separators=(",",":"),allow_nan=False))
    tmp.replace(output)
    print(f"Verified JPL coordinates: {n} samples/body, {dn} direction samples, {output.stat().st_size/1048576:.2f} MiB")
    print(json.dumps(payload["validation"]))
if __name__=="__main__":main()
