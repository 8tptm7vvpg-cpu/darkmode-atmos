/* Single-click view navigation. Galaxy map is an annotated NASA reconstruction,
   not an observed external photograph or a fabricated 3-D model. */
let galaxyMode=false,galaxyImage=null,galaxyLoaded=false,galaxyFailed=false,galaxyZoom=1,galaxyTarget=1,galaxyX=0,galaxyY=0,viewTicket=0;
let galaxyAngle=0,galaxyAngleTarget=0,galaxyTilt=0,galaxyTiltTarget=.22,galaxyGesture="rotate";
function setMapViewState(mode){
 const ids={weather:'home',celestial:'spaceToggle',solar:'solarOpen',galaxy:'galaxyOpen'};
 for(const [name,id] of Object.entries(ids))document.getElementById(id).setAttribute('aria-pressed',String(name===mode));
 document.getElementById('mapLegend').hidden=mode!=='weather';
 document.getElementById('forecastPanel').hidden=mode!=='weather';
 document.getElementById('weatherDetails').hidden=mode!=='weather';
 document.getElementById('weatherSync').hidden=mode!=='weather';
 document.getElementById('celestialPanel').hidden=mode!=='celestial';
 document.getElementById('solarPanel').hidden=mode!=='solar';
 document.getElementById('galaxyPanel').hidden=mode!=='galaxy';
 document.getElementById('map').setAttribute('aria-label',({weather:'Interactive Earth weather map',celestial:'Earth, Sun and Moon',solar:'Interactive solar system and Milky Way sky',galaxy:'NASA annotated Milky Way atlas'})[mode]);
 document.body.dataset.view=mode;syncViewMenu();dirty=true;
}
async function setAtmosView(mode){
 const ticket=++viewTicket,button=document.getElementById('solarOpen');
 if(mode==='solar'){
  if(solarMode&&!galaxyMode)return;
  button.setAttribute('aria-busy','true');
  document.getElementById('viewStatus').textContent='Loading NASA orbital coordinates…';
  const d=await loadEphemeris();
  if(ticket!==viewTicket)return;
  button.removeAttribute('aria-busy');
  if(!d){document.getElementById('viewStatus').textContent='NASA coordinates unavailable. Open Sun & Moon to retry.';return}
 }
 button.removeAttribute('aria-busy');document.getElementById('viewStatus').textContent='';
 const previous=solarMode?solarTime:celestialMode?celestialTime():weatherSpaceTime();
 if(solarMode)leaveSolar();
 if(celestialMode)setCelestial(false);
 galaxyMode=false;vel=[0,0];pts.clear();solarTap=null;
 if(mode==='weather'){target=1;lon=-75.978;lat=36.8529}
 if(mode==='celestial')setCelestial(true);
 if(mode==='solar'){if(!enterSolar(previous))return;skyLoad()}
 if(mode==='galaxy'){galaxyMode=true;galaxyZoom=galaxyTarget=1;galaxyX=galaxyY=0;resetGalaxyCamera();loadGalaxy()}
 setMapViewState(mode);if(mode==='weather'){readings();refreshAnalysis()}
}
function loadGalaxy(){
 if(galaxyImage)return;
 galaxyImage=new Image();
 galaxyImage.onload=()=>{galaxyLoaded=true;dirty=true;document.getElementById('galaxyStatus').textContent='NASA/JPL-Caltech, ESO, Robert Hurt · annotated scientific reconstruction'};
 galaxyImage.onerror=()=>{galaxyFailed=true;dirty=true;document.getElementById('galaxyStatus').textContent='NASA galaxy image unavailable'};
 galaxyImage.src=ATMOS_SKY_ASSETS.galaxy;
}
function galaxyBounds(){
 const s=Math.min(W,H)*galaxyZoom,limX=Math.max(0,(s-W)/2),limY=Math.max(0,(s-H)/2);
 galaxyX=Math.max(-limX,Math.min(limX,galaxyX));galaxyY=Math.max(-limY,Math.min(limY,galaxyY));return s;
}
function zoomGalaxy(f){galaxyTarget=Math.max(1,Math.min(5,galaxyTarget*f));dirty=true}
function resetGalaxyCamera(){galaxyAngle=galaxyAngleTarget=0;galaxyTilt=galaxyTiltTarget=.22;galaxyX=galaxyY=0;galaxyTarget=1;dirty=true}
function panGalaxy(dx,dy){
 if(galaxyGesture==='pan'){galaxyX+=dx;galaxyY+=dy;galaxyBounds()}
 else{galaxyAngleTarget+=dx*.007;galaxyTiltTarget=Math.max(-1.12,Math.min(1.12,galaxyTiltTarget+dy*.006))}
 dirty=true
}
function tickGalaxy(){
 for(const [value,goal,set] of [[galaxyZoom,galaxyTarget,v=>galaxyZoom=v],[galaxyAngle,galaxyAngleTarget,v=>galaxyAngle=v],[galaxyTilt,galaxyTiltTarget,v=>galaxyTilt=v]]){
  if(Math.abs(goal-value)>.0002){set(value+(goal-value)*.18);dirty=true}
 }
}
function paintGalaxy(){
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 const size=galaxyBounds();
 if(galaxyLoaded){
  ctx.save();ctx.translate(W/2+galaxyX,H/2+galaxyY);
  // Orthographic camera on the original atlas plane: no invented Z positions.
  ctx.scale(1,Math.cos(galaxyTilt));ctx.rotate(galaxyAngle);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(galaxyImage,-size/2,-size/2,size,size);ctx.restore();
 }
 else {ctx.fillStyle='#a7c8e0';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(galaxyFailed?'NASA image unavailable':'Loading galaxy atlas…',W/2,H/2);ctx.textAlign='left'}
 document.getElementById('pos').textContent='Milky Way atlas · '+galaxyZoom.toFixed(1)+'× · '+Math.round(galaxyTilt*180/Math.PI)+'° tilt';
}
function syncViewMenu(){
 const mode=document.body.dataset.view||'weather',cloud=mode==='weather'&&typeof activeLayer!=='undefined'&&activeLayer==='cloud';
 document.getElementById('cloudOpen').setAttribute('aria-pressed',String(cloud));
 document.getElementById('home').setAttribute('aria-pressed',String(mode==='weather'&&!cloud));
}
function setViewMenu(open,focus=false){
 const panel=document.getElementById('viewMenu'),toggle=document.getElementById('viewMenuToggle');
 panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close views':'Open views');
 if(focus)(open?panel.querySelector('[aria-pressed=true]')||panel.querySelector('button'):toggle).focus();
}
document.addEventListener('DOMContentLoaded',()=>{
 const toggle=document.getElementById('viewMenuToggle'),menu=document.getElementById('viewMenu');
 toggle.onclick=()=>setViewMenu(menu.hidden,true);
 document.getElementById('viewMenuClose').onclick=()=>setViewMenu(false,true);
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!toggle.contains(e.target))setViewMenu(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden)setViewMenu(false,true)});
 menu.addEventListener('click',e=>{if(e.target.closest('[data-view-label]'))setViewMenu(false,true)});
 document.getElementById('cloudOpen').onclick=async()=>{if(document.body.dataset.view!=='weather')await setAtmosView('weather');chooseMapLayer('cloud');syncViewMenu()};
 document.getElementById('galaxyReset').onclick=resetGalaxyCamera;
 for(const [id,mode] of [['galaxyOrbit','rotate'],['galaxyPan','pan']])document.getElementById(id).onclick=()=>{
  galaxyGesture=mode;
  document.getElementById('galaxyOrbit').setAttribute('aria-pressed',String(mode==='rotate'));
  document.getElementById('galaxyPan').setAttribute('aria-pressed',String(mode==='pan'));
 };

 document.getElementById('home').onclick=async()=>{await setAtmosView('weather');chooseMapLayer('precip');syncViewMenu()};
 document.getElementById('spaceToggle').onclick=()=>setAtmosView('celestial');
 document.getElementById('solarOpen').onclick=()=>setAtmosView('solar');
 document.getElementById('galaxyOpen').onclick=()=>setAtmosView('galaxy');
 for(const id of ['skyEnabled','skyGrid'])document.getElementById(id).addEventListener('change',()=>{skyKey='';dirty=true});
 setMapViewState('weather');
});
