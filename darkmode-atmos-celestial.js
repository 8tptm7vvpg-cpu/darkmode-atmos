/* Offline low-precision astronomy. Not an eclipse or navigation ephemeris. */
let celestialMode=false,spaceOffset=0,spaceFollowing=true,spacePlaying=false;
const spaceDay=86400000,spaceHour=3600000;
let spaceStart=Math.floor(Date.now()/spaceDay)*spaceDay,spaceSpan=24,spaceRate=.5,spaceRenderedTime=null,spaceLastTick=0,spaceLastDraw=0,spaceLastUI=0;
const SPACE_MINUTE_STEP=5/60;
function advanceSpaceOffset(offset,elapsedMs,hoursPerSecond,span){
  return Math.min(span,offset+Math.max(0,Math.min(100,elapsedMs))*hoursPerSecond/1000);
}
function weatherSpaceTime(){return Date.parse(dataset?.frames[frame]?.time)||Date.now()}
function desiredSpaceTime(){return spaceFollowing?weatherSpaceTime():spaceStart+spaceOffset*spaceHour}

const circle360=x=>((x%360)+360)%360;
const dsin=x=>Math.sin(x*rad),dcos=x=>Math.cos(x*rad);
const wrapLon=x=>circle360(x+180)-180;
function approximateAstronomy(t){
  const d=t/spaceDay-10956; // days since 2000 Jan 0.0 UT
  const ob=23.4393-3.563e-7*d,gmst=circle360(280.46061837+360.98564736629*(d-1.5));
  const sm=circle360(356.0470+.9856002585*d),sw=282.9404+4.70935e-5*d,se=.016709-1.151e-9*d;
  const solve=(m,e)=>{let E=m*rad;for(let i=0;i<8;i++)E-=(E-e*Math.sin(E)-m*rad)/(1-e*Math.cos(E));return E};
  const S=solve(sm,se),sl=circle360(Math.atan2(Math.sqrt(1-se*se)*Math.sin(S),Math.cos(S)-se)/rad+sw);
  const eq=(x,y,z)=>[circle360(Math.atan2(y*dcos(ob)-z*dsin(ob),x)/rad),Math.atan2(y*dsin(ob)+z*dcos(ob),Math.hypot(x,y*dcos(ob)-z*dsin(ob)))/rad];
  const sun=eq(dcos(sl),dsin(sl),0);
  const N=circle360(125.1228-.0529538083*d),I=5.1454,w=circle360(318.0634+.1643573223*d),m=circle360(115.3654+13.0649929509*d),e=.0549;
  const E=solve(m,e),v=Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e)/rad;
  const x=dcos(N)*dcos(v+w)-dsin(N)*dsin(v+w)*dcos(I),y=dsin(N)*dcos(v+w)+dcos(N)*dsin(v+w)*dcos(I),z=dsin(v+w)*dsin(I);
  let ml=circle360(Math.atan2(y,x)/rad),mb=Math.atan2(z,Math.hypot(x,y))/rad;
  // Major lunar perturbations, sufficient for illustrative phase/position.
  const L=circle360(N+w+m),D=L-(sm+sw),F=L-N;
  ml+=-1.274*dsin(m-2*D)+.658*dsin(2*D)-.186*dsin(sm)-.059*dsin(2*m-2*D)-.057*dsin(m-2*D+sm)+.053*dsin(m+2*D)+.046*dsin(2*D-sm)+.041*dsin(m-sm)-.035*dsin(D)-.031*dsin(m+sm)-.015*dsin(2*F-2*D)+.011*dsin(m-4*D);
  mb+=-.173*dsin(F-2*D)-.055*dsin(m-F-2*D)-.046*dsin(m+F-2*D)+.033*dsin(F+2*D)+.017*dsin(2*m+F);
  const moon=eq(dcos(mb)*dcos(ml),dcos(mb)*dsin(ml),dsin(mb));
  const phase=circle360(ml-sl),lit=(1-dcos(mb)*dcos(ml-sl))/2;
  return {sun:[wrapLon(sun[0]-gmst),sun[1]],moon:[wrapLon(moon[0]-gmst),moon[1]],moonRA:moon[0],gmst,phase,lit};
}
function astronomy(t){return jplAstronomy(t)||approximateAstronomy(t)}
function celestialTime(){return spaceRenderedTime??desiredSpaceTime()}
function solarAlt(t,loc){const a=astronomy(t).sun;return Math.asin(dsin(loc[1])*dsin(a[1])+dcos(loc[1])*dcos(a[1])*dcos(loc[0]-a[0]))/rad}
function sunEvents(t,loc){
  const shift=loc[0]/360*spaceDay,base=Math.floor((t+shift)/spaceDay)*spaceDay-shift;
  let rise=null,set=null,last=solarAlt(base,loc)+.833;
  for(let i=1;i<=24;i++){
    const b=base+i*3600000,alt=solarAlt(b,loc)+.833;
    if((last<0)!=(alt<0)){let lo=b-3600000,hi=b;for(let j=0;j<16;j++){let mid=(lo+hi)/2;if((solarAlt(mid,loc)+.833<0)===(last<0))lo=mid;else hi=mid}if(last<0)rise=(lo+hi)/2;else set=(lo+hi)/2;}
    last=alt;
  }
  return {rise,set,polar:solarAlt(base+spaceDay/2,loc)>-.833?'Sun above horizon all day':'Sun below horizon all day'};
}
const phaseNames=['New Moon','Waxing crescent','First quarter','Waxing gibbous','Full Moon','Waning gibbous','Last quarter','Waning crescent'];
function phaseDisc(x,y,r,a){
  ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle='#252e3d';ctx.fill();ctx.clip();
  // Conventional illuminated-disc symbol, not an observer-specific orientation.
  ctx.fillStyle='#edf5ff';ctx.beginPath();
  const side=a.phase<180?1:-1,k=1-2*a.lit;
  for(let i=0;i<=48;i++){const y=-r+2*r*i/48,half=Math.sqrt(Math.max(0,r*r-y*y));const xx=side*half;i?ctx.lineTo(xx,y):ctx.moveTo(xx,y)}
  for(let i=48;i>=0;i--){const y=-r+2*r*i/48,half=Math.sqrt(Math.max(0,r*r-y*y));ctx.lineTo(side*k*half,y)}
  ctx.closePath();ctx.fill();ctx.restore();ctx.strokeStyle='#9eafc6';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
}
let celestialSkyKey='',celestialSkyCanvas=document.createElement('canvas'),celestialSkyCtx=celestialSkyCanvas.getContext('2d');
function paintCelestialSurface(){
  const t=celestialTime(),a=astronomy(t),p=project(a.sun);
  const key=[W,H,R.toFixed(2),...p.map(x=>x.toFixed(3))].join('|');
  if(key!==celestialSkyKey){
    celestialSkyKey=key;const w=celestialSkyCanvas.width=Math.max(1,Math.ceil(W/3)),h=celestialSkyCanvas.height=Math.max(1,Math.ceil(H/3)),im=celestialSkyCtx.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=((i+.5)*W/w-W/2)/R,y=(H/2-(j+.5)*H/h)/R,rr=x*x+y*y;if(rr>1)continue;
      const light=x*p[0]+y*p[1]+Math.sqrt(1-rr)*p[2],idx=(j*w+i)*4;
      if(light<.08){im.data[idx]=5;im.data[idx+1]=11;im.data[idx+2]=28;im.data[idx+3]=Math.round(220*clamp((.08-light)/.24,0,1));}
      else{im.data[idx]=255;im.data[idx+1]=218;im.data[idx+2]=142;im.data[idx+3]=Math.round(22*light);}
    }celestialSkyCtx.putImageData(im,0,0);
  }
  ctx.drawImage(celestialSkyCanvas,0,0,W,H);
  if(p[2]>0){const [x,y]=xy(p);ctx.fillStyle='#ffe6a5';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
}
let orbitAnchor=null,orbitSamples=[];
function sampleOrbit(t){
  // Keep the illustrative orbital track stable for the session. Actual Moon positions
  // still use the time-dependent ephemeris, and the frame rotates with Earth.
  if(orbitAnchor===null||Math.abs(t-orbitAnchor)>45*spaceDay){
    orbitAnchor=Math.floor(t/spaceDay)*spaceDay;
    orbitSamples=Array.from({length:111},(_,i)=>{const a=astronomy(orbitAnchor+i/110*27.32166*spaceDay);return [a.moonRA,a.moon[1]]});
  }
  return orbitSamples;
}
function paintCelestialOrbit(){
  const t=celestialTime(),a=astronomy(t);if(z>1.25)return;
  const orbit=Math.min(W,H)*.425,center=[W/2,H/2],sun=project(a.sun),moon=project(a.moon);
  const points=sampleOrbit(t);
  ctx.save();ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.strokeStyle='#56718b';
  // Draw only orbit portions visible outside or in front of Earth.
  let previous=null;
  for(const [ra,dec] of points){const p=project([wrapLon(ra-a.gmst),dec]),x=center[0]+orbit*p[0],y=center[1]-orbit*p[1];const visible=p[2]>=0||Math.hypot(x-center[0],y-center[1])>R;if(previous&&visible&&previous.visible){ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(x,y);ctx.stroke()}previous={x,y,visible}}
  ctx.setLineDash([]);const sx=center[0]+sun[0]*orbit,sy=center[1]-sun[1]*orbit;
  const mx=center[0]+moon[0]*orbit,my=center[1]-moon[1]*orbit;
  const hidden=moon[2]<0&&Math.hypot(mx-center[0],my-center[1])<R;
  const moonRadius=Math.max(9,Math.min(17,orbit*.08));
  ctx.font='600 11px system-ui';ctx.textAlign='center';
  // A faint outlined marker tracks an occluded body without claiming it is visible.
  if(hidden){ctx.setLineDash([2,3]);ctx.strokeStyle='#90a6c3a0';ctx.beginPath();ctx.arc(mx,my,moonRadius,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#aabbd2';ctx.fillText('Moon · behind Earth',mx,my+25)}
  else{phaseDisc(mx,my,moonRadius,a);ctx.fillStyle='#dcecff';ctx.fillText('Moon',mx,my+25)}
  const sunHidden=sun[2]<0&&Math.hypot(sx-center[0],sy-center[1])<R;
  if(sunHidden){ctx.strokeStyle='#ffca6d99';ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc(sx,sy,8,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#e9c990';ctx.fillText('Sun · far side',sx,sy-13)}
  else{const glow=ctx.createRadialGradient(sx,sy,2,sx,sy,18);glow.addColorStop(0,'#fff0c6');glow.addColorStop(.35,'#ffca6d');glow.addColorStop(1,'#ffc45b00');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(sx,sy,18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffca6d';ctx.fillText('Sun direction',sx,sy-15)}
  ctx.restore();
}
let spaceInfoKey='',spaceEventKey='',spaceEvents=null;
function updateCelestial(){
  if(!celestialMode)return;
  const t=celestialTime(),key=[Math.floor(t/60000),...selected,spaceFollowing].join('|');
  if(key===spaceInfoKey)return;spaceInfoKey=key;
  const eventKey=[Math.floor((t+selected[0]/360*spaceDay)/spaceDay),...selected].join('|');if(eventKey!==spaceEventKey){spaceEventKey=eventKey;spaceEvents=sunEvents(t,selected)}
  const a=astronomy(t),e=spaceEvents,fmt=x=>x===null?'—':new Date(x).toISOString().slice(5,16).replace('T',' ')+' UTC';
  document.getElementById('spaceSource').textContent=a.jpl?'NASA/JPL DE440s positions · modeled sunrise/sunset and horizon':'Approximate Sun/Moon calculations · verified JPL data unavailable at this date';
  document.getElementById('spaceDate').textContent=new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
  const metrics=[['Moon phase',phaseNames[Math.round(a.phase/45)%8]],['Illumination',Math.round(a.lit*100)+'%'],['Sunrise',fmt(e.rise)],['Sunset',fmt(e.set)],['Sun altitude',solarAlt(t,selected).toFixed(1)+'°'],['Daylight',e.rise!==null&&e.set!==null?((e.set-e.rise)/3600000).toFixed(1)+' h':e.polar]];
  if(a.jpl){const d=jplGeometry(t);if(d)metrics.push(['Sun–Moon elongation',d.elongation.toFixed(3)+'°'],['Moon distance',Math.round(d.moonDistance).toLocaleString()+' km'],['Sun distance',(d.sunDistance/ SOLAR_AU).toFixed(5)+' AU'],['Solar ecliptic longitude',d.solarLongitude.toFixed(2)+'°'])}
  document.getElementById('spaceMetrics').innerHTML=metrics.map(([n,v])=>'<div class="metric"><small>'+n+'</small><strong>'+v+'</strong></div>').join('');
}
function setCelestial(on){
  if(!on&&solarMode)leaveSolar();
  celestialMode=on;setSpacePlaying(false);
  document.getElementById('spaceToggle').setAttribute('aria-pressed',on);
  document.getElementById('spaceToggle').setAttribute('aria-label','Sun and Moon view');
  document.getElementById('spaceToggle').title='Sun & Moon';
  document.getElementById('celestialPanel').hidden=!on;
  document.getElementById('mapLegend').hidden=on;
  if(on){loadEphemeris();target=1;playing=false;document.getElementById('play').textContent='▶';spaceRenderedTime=desiredSpaceTime();if(spaceFollowing)alignSpaceRange(spaceRenderedTime);}
  spaceLastTick=0;spaceLastDraw=0;spaceLastUI=0;
  rasterKey='';analysisKey='';spaceInfoKey='';updateCelestial();dirty=true;
}
function alignSpaceRange(t){
  spaceStart=Math.floor(t/spaceDay)*spaceDay;
  spaceOffset=Math.min(spaceSpan,Math.max(0,(t-spaceStart)/spaceHour));
  syncSpaceSlider();
}
function syncSpaceSlider(){
  const slider=document.getElementById('spaceTime');
  slider.max=spaceSpan;slider.value=spaceOffset;
  const date=t=>new Date(t).toISOString().slice(5,10).replace('-','/');
  document.getElementById('spaceRangeStart').textContent=date(spaceStart)+' 00:00';
  document.getElementById('spaceRangeEnd').textContent=date(spaceStart+spaceSpan*spaceHour)+' 00:00';
}
function setSpacePlaying(on){
  spacePlaying=on;const play=document.getElementById('spacePlay');
  play.textContent=on?'Ⅱ':'▶';play.setAttribute('aria-label',on?'Pause celestial playback':'Animate celestial timeline');
}
function followSpace(on){
  if(spaceFollowing===on)return;
  const t=celestialTime();
  spaceFollowing=on;
  document.getElementById('spaceSync').setAttribute('aria-pressed',on);
  alignSpaceRange(on?weatherSpaceTime():t);
  spaceInfoKey='';updateCelestial();dirty=true;
}
function tickCelestial(now){
  if(!celestialMode){spaceLastTick=0;return}
  const elapsed=spaceLastTick?Math.min(100,Math.max(0,now-spaceLastTick)):0;
  spaceLastTick=now;
  if(spacePlaying){
    spaceOffset=advanceSpaceOffset(spaceOffset,elapsed,spaceRate,spaceSpan);
    if(spaceOffset>=spaceSpan)setSpacePlaying(false);
  }
  const desired=desiredSpaceTime(),before=spaceRenderedTime??desired,diff=desired-before;
  // Small scrubs and forecast-frame changes ease into position. Large jumps
  // are deliberate date navigation and snap instead of whipping around Earth.
  const next=Math.abs(diff)>8*spaceHour?desired:Math.abs(diff)<500?desired:spacePlaying?desired:before+diff*(1-Math.exp(-elapsed/100));
  spaceRenderedTime=next;
  if(spaceFollowing&&(desired<spaceStart||desired>spaceStart+spaceSpan*spaceHour))alignSpaceRange(desired);
  if(now-spaceLastUI>=200){
    spaceLastUI=now;
    if(spaceFollowing){spaceOffset=Math.min(spaceSpan,Math.max(0,(desired-spaceStart)/spaceHour));}
    if(spacePlaying||spaceFollowing)document.getElementById('spaceTime').value=spaceOffset;
    updateCelestial();
  }
  if(now-spaceLastDraw>=32&&Math.abs(next-before)>.1){spaceLastDraw=now;dirty=true}
}
document.addEventListener('DOMContentLoaded',()=>{
  const el=id=>document.getElementById(id);
  
  el('spaceSync').onclick=()=>{setSpacePlaying(false);followSpace(!spaceFollowing)};
  el('spaceRange').onchange=e=>{
    const t=celestialTime();setSpacePlaying(false);spaceSpan=+e.target.value;alignSpaceRange(t);spaceInfoKey='';updateCelestial();dirty=true;
  };
  el('spaceSpeed').onchange=e=>{spaceRate=+e.target.value};
  el('spaceTime').oninput=e=>{
    const requested=+e.target.value,anchor=spaceStart;
    setSpacePlaying(false);
    if(spaceFollowing){followSpace(false);spaceStart=anchor;}
    spaceOffset=requested;syncSpaceSlider();dirty=true;
  };
  el('spacePlay').onclick=()=>{
    if(spacePlaying){setSpacePlaying(false);return}
    followSpace(false);
    if(spaceOffset>=spaceSpan){spaceOffset=0;spaceRenderedTime=spaceStart;syncSpaceSlider()}
    setSpacePlaying(true);
  };
  syncSpaceSlider();
});
