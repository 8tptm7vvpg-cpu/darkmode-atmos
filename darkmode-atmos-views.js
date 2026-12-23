/* Single-click view navigation. Galaxy map is an annotated NASA reconstruction,
   not an observed external photograph or a fabricated 3-D model. */
let galaxyMode=false,galaxyImage=null,galaxyLoaded=false,galaxyFailed=false,galaxyZoom=1,galaxyTarget=1,galaxyX=0,galaxyY=0,viewTicket=0;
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
 document.body.dataset.view=mode;dirty=true;
}
async function setAtmosView(mode){
 const ticket=++viewTicket,button=document.getElementById('solarOpen');
 if(mode==='solar'){
  if(solarMode&&!galaxyMode)return;
  button.setAttribute('aria-busy','true');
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
 if(mode==='galaxy'){galaxyMode=true;galaxyZoom=galaxyTarget=1;galaxyX=galaxyY=0;loadGalaxy()}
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
function panGalaxy(dx,dy){galaxyX+=dx;galaxyY+=dy;galaxyBounds();dirty=true}
function tickGalaxy(){if(Math.abs(galaxyTarget-galaxyZoom)>.001){galaxyZoom+=(galaxyTarget-galaxyZoom)*.2;dirty=true}}
function paintGalaxy(){
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 const size=galaxyBounds();
 if(galaxyLoaded)ctx.drawImage(galaxyImage,(W-size)/2+galaxyX,(H-size)/2+galaxyY,size,size);
 else {ctx.fillStyle='#a7c8e0';ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillText(galaxyFailed?'NASA image unavailable':'Loading galaxy atlas…',W/2,H/2);ctx.textAlign='left'}
 document.getElementById('pos').textContent='Milky Way atlas · '+galaxyZoom.toFixed(1)+'×';
}
document.addEventListener('DOMContentLoaded',()=>{
 document.getElementById('home').onclick=()=>setAtmosView('weather');
 document.getElementById('spaceToggle').onclick=()=>setAtmosView('celestial');
 document.getElementById('solarOpen').onclick=()=>setAtmosView('solar');
 document.getElementById('galaxyOpen').onclick=()=>setAtmosView('galaxy');
 for(const id of ['skyEnabled','skyGrid'])document.getElementById(id).addEventListener('change',()=>{skyKey='';dirty=true});
 setMapViewState('weather');
});
