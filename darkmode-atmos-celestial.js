/* Offline low-precision astronomy. Not an eclipse or navigation ephemeris. */
let celestialMode=false,spaceOffset=0,spaceFollowing=true,spacePlaying=false;
const spaceDay=86400000,spaceStart=Math.floor(Date.now()/spaceDay)*spaceDay;
const circle360=x=>((x%360)+360)%360;
const dsin=x=>Math.sin(x*rad),dcos=x=>Math.cos(x*rad);
const wrapLon=x=>circle360(x+180)-180;
function astronomy(t){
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
function celestialTime(){return spaceFollowing?(Date.parse(dataset?.frames[frame]?.time)||Date.now()):spaceStart+spaceOffset*3600000}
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
let skyKey='',skyCanvas=document.createElement('canvas'),skyCtx=skyCanvas.getContext('2d');
function paintCelestialSurface(){
  const t=celestialTime(),a=astronomy(t),p=project(a.sun);
  const key=[W,H,R.toFixed(2),...p.map(x=>x.toFixed(3))].join('|');
  if(key!==skyKey){
    skyKey=key;const w=skyCanvas.width=Math.max(1,Math.ceil(W/3)),h=skyCanvas.height=Math.max(1,Math.ceil(H/3)),im=skyCtx.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=((i+.5)*W/w-W/2)/R,y=(H/2-(j+.5)*H/h)/R,rr=x*x+y*y;if(rr>1)continue;
      const light=x*p[0]+y*p[1]+Math.sqrt(1-rr)*p[2],idx=(j*w+i)*4;
      if(light<.08){im.data[idx]=5;im.data[idx+1]=11;im.data[idx+2]=28;im.data[idx+3]=Math.round(220*clamp((.08-light)/.24,0,1));}
      else{im.data[idx]=255;im.data[idx+1]=218;im.data[idx+2]=142;im.data[idx+3]=Math.round(22*light);}
    }skyCtx.putImageData(im,0,0);
  }
  ctx.drawImage(skyCanvas,0,0,W,H);
  if(p[2]>0){const [x,y]=xy(p);ctx.fillStyle='#ffe6a5';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
}
function paintCelestialOrbit(){
  const t=celestialTime(),a=astronomy(t);if(z>1.25)return;
  const orbit=Math.min(W,H)*.425,center=[W/2,H/2],sun=project(a.sun),moon=project(a.moon);
  const projectOrbit=(offset)=>{const when=astronomy(t+offset*spaceDay);return project([wrapLon(when.moonRA-a.gmst),when.moon[1]])};
  ctx.save();ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.strokeStyle='#56718b';
  // Draw only orbit portions visible outside or in front of Earth.
  let previous=null;
  for(let i=0;i<=110;i++){const p=projectOrbit(i/110*27.32166),x=center[0]+orbit*p[0],y=center[1]-orbit*p[1];const visible=p[2]>=0||Math.hypot(x-center[0],y-center[1])>R;if(previous&&visible&&previous.visible){ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(x,y);ctx.stroke()}previous={x,y,visible}}
  ctx.setLineDash([]);const sx=center[0]+sun[0]*orbit,sy=center[1]-sun[1]*orbit;
  const mx=center[0]+moon[0]*orbit,my=center[1]-moon[1]*orbit;
  const hidden=moon[2]<0&&Math.hypot(mx-center[0],my-center[1])<R;
  if(!hidden)phaseDisc(mx,my,Math.max(9,Math.min(17,orbit*.08)),a);
  ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#dcecff';
  if(hidden)ctx.fillText('Moon behind Earth (schematic)',center[0],H-29);
  else ctx.fillText('Moon',mx,my+25);
  if(sun[2]>=0||Math.hypot(sx-center[0],sy-center[1])>R){ctx.fillStyle='#ffca6d';ctx.beginPath();ctx.arc(sx,sy,7,0,Math.PI*2);ctx.fill();ctx.fillText('Sun direction',sx,sy-13)}
  ctx.restore();
}
let spaceInfoKey='';
function updateCelestial(){
  if(!celestialMode)return;
  const t=celestialTime(),key=[Math.floor(t/60000),...selected,spaceFollowing].join('|');
  if(key===spaceInfoKey)return;spaceInfoKey=key;
  const a=astronomy(t),e=sunEvents(t,selected),fmt=x=>x===null?'—':new Date(x).toISOString().slice(5,16).replace('T',' ')+' UTC';
  document.getElementById('spaceDate').textContent=new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
  const metrics=[['Moon phase',phaseNames[Math.round(a.phase/45)%8]],['Illumination',Math.round(a.lit*100)+'%'],['Sunrise',fmt(e.rise)],['Sunset',fmt(e.set)],['Sun altitude',solarAlt(t,selected).toFixed(1)+'°'],['Daylight',e.rise!==null&&e.set!==null?((e.set-e.rise)/3600000).toFixed(1)+' h':e.polar]];
  document.getElementById('spaceMetrics').innerHTML=metrics.map(([n,v])=>'<div class="metric"><small>'+n+'</small><strong>'+v+'</strong></div>').join('');
}
function setCelestial(on){
  celestialMode=on;spacePlaying=false;document.getElementById('spacePlay').textContent='▶';
  document.getElementById('spaceToggle').setAttribute('aria-pressed',on);
  document.getElementById('spaceToggle').setAttribute('aria-label',on?'Switch to weather view':'Switch to Sun and Moon view');
  document.getElementById('spaceToggle').innerHTML=on?'☀ Weather view':'<span aria-hidden="true">☾</span> Sun &amp; Moon';
  document.getElementById('celestialPanel').hidden=!on;
  document.getElementById('mapLegend').hidden=on;
  if(on){target=1;playing=false;document.getElementById('play').textContent='▶';}
  rasterKey='';analysisKey='';spaceInfoKey='';updateCelestial();dirty=true;
}
document.addEventListener('DOMContentLoaded',()=>{
  const el=id=>document.getElementById(id);
  el('spaceToggle').onclick=()=>setCelestial(!celestialMode);el('spaceBack').onclick=()=>setCelestial(false);
  function follow(on){spaceFollowing=on;el('spaceSync').setAttribute('aria-pressed',on);spaceInfoKey='';updateCelestial();dirty=true}
  el('spaceSync').onclick=()=>{spacePlaying=false;el('spacePlay').textContent='▶';follow(!spaceFollowing)};
  el('spaceTime').oninput=e=>{spaceOffset=+e.target.value;follow(false)};
  el('spacePlay').onclick=()=>{spacePlaying=!spacePlaying;if(spacePlaying)follow(false);el('spacePlay').textContent=spacePlaying?'Ⅱ':'▶'};
  setInterval(()=>{if(!celestialMode)return;if(spacePlaying){spaceOffset=(spaceOffset+3)%745;el('spaceTime').value=spaceOffset;dirty=true;}updateCelestial();if(spaceFollowing&&!dataset)dirty=true;},180);
});
