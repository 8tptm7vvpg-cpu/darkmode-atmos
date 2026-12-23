/* NASA/JPL verified DE440s ephemeris. No invented planetary positions. */
const SOLAR_AU=149597870.7,SOLAR_DAY=86400000,SOLAR_MD5='3917ee56769db332790c751e2168843d';
const solarBodies={
  Sun:['#ffc85a',8],Mercury:['#b8b1a7',3.5],Venus:['#e6bb79',5],Earth:['#66baff',5.5],Moon:['#c5d2e0',3],
  Mars:['#f37e64',4.5],Jupiter:['#daa578',7],Saturn:['#dfc589',6.5],Uranus:['#8fe3e7',5.5],Neptune:['#6985fa',5.5],Pluto:['#b8a29e',3]
};
let ephemeris=null,ephemerisPromise=null,solarMode=false,solarTime=0,solarStart=0,solarEnd=0,solarSpan=31,solarSpeed=1,solarPlaying=false,solarScale='enhanced',solarLimit=2.2,solarTarget=2.2,solarYaw=-.5,solarPitch=.68,solarSelected='Earth',solarTick=0,solarUI=0,solarDraw=0,solarHit=[],solarTap=null;
const se=id=>document.getElementById(id);
const vnorm=v=>Math.hypot(...v);
const vsub=(a,b)=>a.map((v,i)=>v-b[i]);
const vdot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=v=>{const d=vnorm(v);return v.map(n=>n/d)};
function ephemerisValidate(d){
  if(d?.schema!==1||d.source!=='NASA/JPL DE440s'||d.kernelMd5!==SOLAR_MD5)throw Error('Unverified ephemeris metadata');
  const start=Date.parse(d.start),end=Date.parse(d.end),step=d.stepSeconds*1000,ds=d.directionStepSeconds*1000;
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||step!==21600000||![600000,300000].includes(ds))throw Error('Invalid ephemeris coverage');
  const count=(end-start)/step+1,dc=(end-start)/ds+1;
  if(!Number.isInteger(count)||!Number.isInteger(dc)||count<2||count>20000||dc>200000)throw Error('Invalid ephemeris dimensions');
  const v=d.validation;
  if(!v||![v.horizonsMarsKm,v.sampledInterpolationKm,v.sampledDirectionDegrees].every(x=>Number.isFinite(x)&&x>=0)||v.horizonsMarsKm>100||v.sampledInterpolationKm>5||v.sampledDirectionDegrees>.01)throw Error('Ephemeris validation failed');
  function rows(a,n,m){return Array.isArray(a)&&a.length===n&&a.every(r=>Array.isArray(r)&&r.length===m&&r.every(Number.isFinite))}
  for(const name of Object.keys(solarBodies))if(!rows(d.bodies?.[name],count,6))throw Error('Incomplete '+name+' data');
  if(!rows(d.earthDirections,dc,7))throw Error('Incomplete Earth-relative data');
  return {...d,startMs:start,endMs:end,stepMs:step,directionStepMs:ds};
}
function ephemerisAt(t,name,d=ephemeris){
  if(!d||!Number.isFinite(t)||t<d.startMs||t>d.endMs||!d.bodies[name])return null;
  const x=(t-d.startMs)/d.stepMs,i=Math.min(d.bodies[name].length-2,Math.floor(x)),f=x-i,a=d.bodies[name][i],b=d.bodies[name][i+1],step=d.stepMs/1000;
  return [0,1,2].map(k=>(2*f**3-3*f*f+1)*a[k]+(f**3-2*f*f+f)*step*a[k+3]+(-2*f**3+3*f*f)*b[k]+(f**3-f*f)*step*b[k+3]);
}
function ephemerisVelocity(t,name,d=ephemeris){
 if(!d||!Number.isFinite(t)||t<d.startMs||t>d.endMs||!d.bodies[name])return null;
 const a=d.bodies[name],x=(t-d.startMs)/d.stepMs,i=Math.min(a.length-2,Math.floor(x)),f=x-i,p=a[i],q=a[i+1],step=d.stepMs/1000;
 return [0,1,2].map(k=>((6*f*f-6*f)*p[k]+(-6*f*f+6*f)*q[k])/step+(3*f*f-4*f+1)*p[k+3]+(3*f*f-2*f)*q[k+3]);
}
function angleBetween(a,b){return Math.acos(Math.max(-1,Math.min(1,vdot(unit(a),unit(b)))))*180/Math.PI}
function jplGeometry(t){
 const e=ephemerisAt(t,'Earth'),m=ephemerisAt(t,'Moon'),s=ephemerisAt(t,'Sun');if(!e||!m||!s)return null;
 const es=vsub(s,e),em=vsub(m,e);
 return {elongation:angleBetween(es,em),moonDistance:vnorm(em),sunDistance:vnorm(es),solarLongitude:(Math.atan2(es[1],es[0])*180/Math.PI+360)%360};
}
function jplAstronomy(t){
  const d=ephemeris;if(!d||t<d.startMs||t>d.endMs)return null;
  const x=(t-d.startMs)/d.directionStepMs,i=Math.min(d.earthDirections.length-2,Math.floor(x)),f=x-i,a=d.earthDirections[i],b=d.earthDirections[i+1];
  const row=a.map((v,k)=>v+(b[k]-v)*f);
  const angle=v=>[Math.atan2(v[1],v[0])*180/Math.PI,Math.atan2(v[2],Math.hypot(v[0],v[1]))*180/Math.PI];
  const sun=angle(row.slice(0,3)),moon=angle(row.slice(3,6)),gmst=((row[6]%360)+360)%360;
  const e=ephemerisAt(t,'Earth'),m=ephemerisAt(t,'Moon'),s=ephemerisAt(t,'Sun');
  const em=vsub(m,e),es=vsub(s,e),ms=vsub(s,m),me=vsub(e,m);
  const phase=((Math.atan2(em[1],em[0])-Math.atan2(es[1],es[0]))*180/Math.PI+360)%360;
  const lit=(1+Math.max(-1,Math.min(1,vdot(unit(ms),unit(me)))))/2;
  return {sun,moon,gmst,moonRA:(moon[0]+gmst+360)%360,phase,lit,jpl:true};
}
async function loadEphemeris(force=false){
  if(ephemeris&&!force)return ephemeris;
  if(ephemerisPromise)return ephemerisPromise;
  se('ephemerisStatus').textContent='Loading and checking NASA/JPL data…';se('ephemerisRetry').hidden=true;
  ephemerisPromise=(async()=>{
    try{
      const r=await fetch('darkmode-atmos-ephemeris.json',{cache:force?'reload':'no-cache'});
      if(!r.ok)throw Error('NASA file not yet published');
      ephemeris=ephemerisValidate(await r.json());
      
      se('ephemerisStatus').textContent='NASA/JPL DE440s verified · '+new Date(ephemeris.startMs).toISOString().slice(0,10)+' to '+new Date(ephemeris.endMs).toISOString().slice(0,10);
      // Invalidate approximate-mode caches as soon as authoritative data arrives.
      if(typeof orbitAnchor!=='undefined'){orbitAnchor=null;spaceInfoKey='';spaceEventKey='';updateCelestial();dirty=true}
      return ephemeris;
    }catch(e){
      se('ephemerisStatus').textContent=(ephemeris?'Using previously verified NASA data. ':'Solar system unavailable · ')+e.message;
      se('ephemerisRetry').hidden=false;
      return ephemeris;
    }finally{ephemerisPromise=null}
  })();
  return ephemerisPromise;
}
function solarWindow(t){
  const min=ephemeris.startMs,max=ephemeris.endMs;
  solarStart=Math.max(min,Math.floor(t/SOLAR_DAY)*SOLAR_DAY);
  solarStart=Math.min(solarStart,Math.max(min,max-solarSpan*SOLAR_DAY));solarEnd=Math.min(max,solarStart+solarSpan*SOLAR_DAY);
  solarTime=Math.max(solarStart,Math.min(solarEnd,t));
  se('solarTime').max=(solarEnd-solarStart)/SOLAR_DAY;
  se('solarDay').min=new Date(min).toISOString().slice(0,10);
  se('solarDay').max=new Date(max).toISOString().slice(0,10);
  se('solarStartLabel').textContent=new Date(solarStart).toISOString().slice(0,10);
  se('solarEndLabel').textContent=new Date(solarEnd).toISOString().slice(0,10);
  updateSolarUI();
}
function updateSolarUI(){
  if(!solarMode)return;
  const iso=new Date(solarTime).toISOString();
  se('solarDate').textContent=iso.slice(0,16).replace('T',' ')+' UTC';
  se('solarTime').value=(solarTime-solarStart)/SOLAR_DAY;
  if(document.activeElement!==se('solarDay'))se('solarDay').value=iso.slice(0,10);
  const p=ephemerisAt(solarTime,solarSelected),e=ephemerisAt(solarTime,'Earth');
  if(!p||!e)return;
  const sunDist=vnorm(p),earthDist=vnorm(vsub(p,e)),fmt=v=>Math.round(v).toLocaleString()+' km';
  const metrics=[['Selected body',solarSelected],['Distance from Sun',fmt(sunDist)],['Distance from Earth',fmt(earthDist)],['Sun distance (AU)',(sunDist/SOLAR_AU).toFixed(5)]];
  const v=ephemerisVelocity(solarTime,solarSelected);
  if(v&&solarSelected!=='Sun'){
   metrics.push(['Heliocentric speed',vnorm(v).toFixed(2)+' km/s']);
   const h=[p[1]*v[2]-p[2]*v[1],p[2]*v[0]-p[0]*v[2],p[0]*v[1]-p[1]*v[0]];
   if(vnorm(h)>0)metrics.push(['Heliocentric orbit-plane tilt',(Math.atan2(Math.hypot(h[0],h[1]),h[2])*180/Math.PI).toFixed(3)+'°']);
   const earthSun=vsub([0,0,0],e),earthBody=vsub(p,e);
   if(vnorm(earthBody)>0)metrics.push(['Geocentric elongation',angleBetween(earthSun,earthBody).toFixed(2)+'°']);
   if(solarSelected==='Moon'){const ev=ephemerisVelocity(solarTime,'Earth');if(ev)metrics.push(['Earth-relative speed',vnorm(vsub(v,ev)).toFixed(3)+' km/s'])}
  }
  if(solarSelected==='Sun')metrics.push(['Reference frame','Sun-centered']);
  se('solarMetrics').innerHTML=metrics.map(([n,v])=>'<div class="metric"><small>'+n+'</small><strong>'+v+'</strong></div>').join('');
}
function setSolarPlay(on){solarPlaying=on;se('solarPlay').textContent=on?'Ⅱ':'▶';se('solarPlay').setAttribute('aria-label',on?'Pause solar timeline':'Play solar timeline')}
function enterSolar(candidate=celestialTime()){
  if(!ephemeris){loadEphemeris(true);return false}
  setSpacePlaying(false);playing=false;se('play').textContent='▶';
  solarMode=true;solarTick=0;solarTarget=solarLimit=2.2;solarYaw=-.5;solarPitch=.68;
  se('celestialPanel').hidden=true;se('solarPanel').hidden=false;se('forecastPanel').hidden=true;
  solarWindow(Math.max(ephemeris.startMs,Math.min(ephemeris.endMs,candidate)));
  const v=ephemeris.validation;
  se('solarAccuracy').textContent='NASA kernel checksum verified · Mars reference difference '+v.horizonsMarsKm.toFixed(2)+' km · sampled interpolation max '+v.sampledInterpolationKm.toFixed(3)+' km. Outer bodies use system barycenters (Mars through Pluto).';
  setSolarPlay(false);skyLoad();dirty=true;return true;
}
function leaveSolar(){
  if(!solarMode)return;solarMode=false;setSolarPlay(false);solarTap=null;vel=[0,0];
  se('solarPanel').hidden=true;se('forecastPanel').hidden=false;se('celestialPanel').hidden=!celestialMode;dirty=true;
}
function zoomSolar(f){
  // Plus zooms toward inner solar system, minus reveals outer bodies.
  
  solarTarget=Math.max(.36,Math.min(65,solarTarget/f));dirty=true;
}
function rotateSolar(dx,dy){solarYaw+=dx*.008;solarPitch=clamp(solarPitch+dy*.007,-1.48,1.48);dirty=true}
function solarProject(v){
  const a=v.map(x=>x/SOLAR_AU),r=vnorm(a),limit=solarLimit;
  const scale=Math.min(W,H)*.415;
  const factor=solarScale==='enhanced'?(r?Math.log1p(5*r)/Math.log1p(5*limit)/r:0):1/limit;
  const x=(a[0]*Math.cos(solarYaw)-a[1]*Math.sin(solarYaw))*factor;
  const y=(a[0]*Math.sin(solarYaw)+a[1]*Math.cos(solarYaw))*factor;
  const z=a[2]*factor;
  return [W/2+x*scale,H/2-(y*Math.cos(solarPitch)-z*Math.sin(solarPitch))*scale,y*Math.sin(solarPitch)+z*Math.cos(solarPitch)];
}
let solarPathCanvas=document.createElement('canvas'),solarPathCtx=solarPathCanvas.getContext('2d'),solarPathKey='';
function paintSolarPaths(){
  const key=[W,H,c.width,c.height,solarScale,solarLimit.toFixed(4),solarYaw.toFixed(4),solarPitch.toFixed(4),ephemeris.generated].join('|');
  if(key!==solarPathKey){
    solarPathKey=key;solarPathCanvas.width=c.width;solarPathCanvas.height=c.height;
    const g=solarPathCtx;g.setTransform(c.width/W,0,0,c.height/H,0,0);g.lineWidth=.85;
    // 440 days of actual trajectories; outer-planet arcs are not closed into fictional circles.
    for(const [name,[color]] of Object.entries(solarBodies)){
      if(name==='Sun'||name==='Moon')continue;
      const a=ephemeris.bodies[name],stride=name==='Mercury'?1:4;
      g.strokeStyle=color+'55';g.beginPath();let started=false;
      for(let i=0;i<a.length;i+=stride){const p=solarProject(a[i].slice(0,3));if(started)g.lineTo(p[0],p[1]);else{g.moveTo(p[0],p[1]);started=true}}
      g.stroke();
    }
  }
  ctx.drawImage(solarPathCanvas,0,0,W,H);
}
function paintSolarSystem(){
  ctx.clearRect(0,0,W,H);ctx.save();
  const glow=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.min(W,H)*.6);
  glow.addColorStop(0,'#111822');glow.addColorStop(1,'#020408');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  paintSolarSky();paintSolarPaths();solarHit=[];
  const objects=[];
  for(const [name,[color,size]] of Object.entries(solarBodies)){
    const p=ephemerisAt(solarTime,name);if(!p)continue;
    if(name==='Moon'&&solarLimit>.7)continue;
    const [x,y,depth]=solarProject(p);
    if(x<8||x>W-8||y<8||y>H-8)continue;
    objects.push({name,color,size,x,y,depth});
  }
  objects.sort((a,b)=>a.depth-b.depth);
  const labels=[];
  for(const q of objects){
    const {name,color,size,x,y}=q,r=name==='Sun'?11:size;
    if(name==='Sun'){const g=ctx.createRadialGradient(x,y,1,x,y,28);g.addColorStop(0,'#fff7cd');g.addColorStop(.3,'#ffbf5f');g.addColorStop(1,'#ffab3900');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,28,0,Math.PI*2);ctx.fill()}
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    if(name==='Saturn'){ctx.strokeStyle='#eadbb9';ctx.beginPath();ctx.ellipse(x,y,r*1.8,r*.55,-.3,0,Math.PI*2);ctx.stroke()}
    if(name===solarSelected){ctx.strokeStyle='#d6f1ff';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.stroke()}
    solarHit.push({name,x,y,r});
    ctx.font='600 11px system-ui';const w=ctx.measureText(name).width;
    let lx=Math.min(W-w-8,Math.max(8,x+r+6)),ly=y-7;
    if(labels.some(l=>Math.abs(l.y-ly)<13&&lx<l.x+l.w+3&&lx+w+3>l.x))ly=y+r+12;
    if(!labels.some(l=>Math.abs(l.y-ly)<13&&lx<l.x+l.w+3&&lx+w+3>l.x)||name===solarSelected){ctx.fillStyle='#e6f2ff';ctx.fillText(name,lx,ly);labels.push({x:lx,y:ly,w})}
  }
  ctx.fillStyle='#9db5cc';ctx.font='11px system-ui';ctx.fillText('JPL DE440s · '+(solarScale==='true'?'true distances':'enhanced distances')+' · '+solarLimit.toFixed(1)+' AU range',12,H-14);
  ctx.restore();
  se('pos').textContent='';
}
function selectSolarAt(e){
  const rect=c.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  let best=null,d=22;for(const q of solarHit){const dist=Math.hypot(q.x-x,q.y-y);if(dist<d){best=q;d=dist}}
  if(best){solarSelected=best.name;se('solarBody').value=solarSelected;updateSolarUI();dirty=true;}
}
function tickSolar(now){
  if(!solarMode){solarTick=0;return}
  const elapsed=solarTick?Math.max(0,Math.min(100,now-solarTick)):0;solarTick=now;
  if(solarPlaying){solarTime=Math.min(solarEnd,solarTime+elapsed*solarSpeed*SOLAR_DAY/1000);if(solarTime>=solarEnd){setSolarPlay(false);dirty=true;}if(now-solarDraw>=32){solarDraw=now;dirty=true}}
  if(Math.abs(solarTarget-solarLimit)>.001){solarLimit+=(solarTarget-solarLimit)*.18;dirty=true}
  if(now-solarUI>=200){solarUI=now;updateSolarUI()}
}
document.addEventListener('DOMContentLoaded',()=>{
  se('ephemerisRetry').onclick=()=>loadEphemeris(true);
  for(const name of Object.keys(solarBodies)){const o=document.createElement('option');o.value=o.textContent=name;se('solarBody').append(o)}
  se('solarBody').value=solarSelected;
  se('solarBody').onchange=e=>{solarSelected=e.target.value;updateSolarUI();dirty=true};
  se('solarTime').oninput=e=>{setSolarPlay(false);solarTime=Math.min(solarEnd,solarStart+(+e.target.value)*SOLAR_DAY);updateSolarUI();dirty=true};
  se('solarDay').onchange=e=>{if(!e.target.value)return;setSolarPlay(false);solarWindow(Math.max(ephemeris.startMs,Math.min(ephemeris.endMs,Date.parse(e.target.value+'T00:00:00Z'))));dirty=true};
  se('solarSpan').onchange=e=>{setSolarPlay(false);solarSpan=+e.target.value;solarWindow(solarTime);dirty=true};
  se('solarSpeed').onchange=e=>{solarSpeed=+e.target.value};
  se('solarScale').onchange=e=>{solarScale=e.target.value;dirty=true};
  se('solarPlay').onclick=()=>{if(!solarPlaying&&solarTime>=solarEnd)solarTime=solarStart;setSolarPlay(!solarPlaying);dirty=true};
});
