/* The optional compact extension stays inside existing forecast/history JSON.
   Never infer missing data from a different run. */
const extraCache=new WeakMap();
async function decodeExtras(d){
  if(!d?.frames)return d;
  for(const f of d.frames){
    if(extraCache.has(f))continue;
    const decoded={};
    const entries=Object.entries(f.extra||{});
    await Promise.all(entries.map(async ([key,pair])=>{
      try{
        if(!Array.isArray(pair)||!(pair[0]>0)||typeof pair[1]!=='string')return;
        const raw=Uint8Array.from(atob(pair[1]),v=>v.charCodeAt(0));
        const out=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        if(out.byteLength!==65160*2)return;
        const view=new DataView(out),values=new Int16Array(65160);
        for(let i=0;i<values.length;i++)values[i]=view.getInt16(i*2,true);
        if(values.some(v=>v!==-32768))decoded[key]={values,q:pair[0]};
      }catch(err){console.warn('Optional weather field unavailable:',key)}
    }));
    extraCache.set(f,decoded);availabilityCache.delete(f);
  }
  return d;
}
function sampleFrame(f,key,x,y){
  if(!f)return null;
  const base=f[key],ex=base?null:extraCache.get(f)?.[key];
  if(!base&&!ex)return null;
  const a=base||ex.values;
  let i=((x%360)+360)%360,j=90-Math.max(-90,Math.min(90,y)),i0=Math.floor(i),j0=Math.floor(j),u=i-i0,v=j-j0;
  const j1=Math.min(180,j0+1),i1=(i0+1)%360;
  const a0=a[j0*360+i0],a1=a[j0*360+i1],a2=a[j1*360+i0],a3=a[j1*360+i1];
  if(!Number.isFinite(a0)||!Number.isFinite(a1)||!Number.isFinite(a2)||!Number.isFinite(a3))return null;
  if(ex&&(a0===-32768||a1===-32768||a2===-32768||a3===-32768))return null;
  return ((a0*(1-u)+a1*u)*(1-v)+(a2*(1-u)+a3*u)*v)*(ex?ex.q:1);
}
function metricAt(f,key,x,y){
  if(key==='speed'||key==='direction'){
    const u=sampleFrame(f,'u',x,y),v=sampleFrame(f,'v',x,y);
    if(u===null||v===null)return null;
    return key==='speed'?Math.hypot(u,v)*2.23694:Math.hypot(u,v)<.01?null:(Math.atan2(-u,-v)*180/Math.PI+360)%360;
  }
  return sampleFrame(f,key,x,y);
}
const tempColors=['#5548da','#517eff','#48d8ff','#43dd95','#f7eb6d','#ff8c44','#f54765'];
const moistureColors=['#2e2639','#5264a9','#3dc3df','#a8f4ff'];
const gustColors=['#29445e','#2cd4dd','#ecf06f','#ee9349','#fb548d'];
const cloudColors=['#8798ae','#b5c3d4','#e1ebf5','#fff'];
// [label, units, lower, upper, color ramp, threshold or null, icon]
const mapLayers={
  precip:['Precipitation','',0,1,[],null,'rain'],
  t:['Temperature','°F',-20,110,tempColors,null,'temp'],
  speed:['Wind speed','mph',0,70,gustColors,null,'wind'],
  gust:['Wind gusts','mph',0,90,gustColors,null,'wind'],
  pressure:['Pressure','hPa',960,1040,['#ad55ff','#3e85dd','#45d4d2','#ffcf60','#e77443'],null,'gauge'],
  cloud:['Cloud cover','%',0,100,cloudColors,1,'cloud'],
  rh:['Humidity','%',0,100,moistureColors,null,'drop'],
  vis:['Visibility','mi',0,12,['#e898ff','#7f6bd1','#4a91bd','#29444f'],null,'eye'],
  dew:['Dew point','°F',0,85,tempColors,null,'drop'],
  feels:['Feels like','°F',-20,110,tempColors,null,'temp'],
  accum:['Run precip. total','mm',0,100,['#183b70','#48c7fa','#70edb1','#ffff8b','#d55aff'],.05,'rain'],
  depth:['Snow depth','in',0,24,['#ffffff','#ff9cda','#ff28a8'],.05,'snow'],
  frozen:['Frozen precip.','%',0,100,['#682dbe','#b574ff','#fff'],1,'snow'],
  frzr:['Freezing rain','index',0,1,['#9a35f9','#e4a7ff','#fff'],.05,'ice'],
  icep:['Sleet','index',0,1,['#9840f8','#debdff','#fff'],.05,'ice'],
  refc:['Forecast radar','dBZ',5,65,['#183a92','#26dccd','#e4ef38','#ff803c','#ed426a','#efc3ff'],5,'radar'],
  cape:['Instability (CAPE)','J/kg',0,4000,['#253b6d','#37a9db','#ffe967','#ff8040','#e53f93'],20,'bolt'],
  cin:['Inhibition (CIN)','J/kg',-300,0,['#a671ff','#3d8cca','#26384e'],null,'bolt'],
  lowcloud:['Low clouds','%',0,100,cloudColors,1,'cloud'],
  midcloud:['Mid clouds','%',0,100,cloudColors,1,'cloud'],
  highcloud:['High clouds','%',0,100,cloudColors,1,'cloud'],
  pwat:['Atmospheric water','mm',0,70,moistureColors,null,'drop']
};
const symbols={
 rain:'<path d="M6 14a4 4 0 1 1 .5-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6M8 17l-2 3m7-3-2 3m7-3-2 3"/>',
 temp:'<path d="M9 15V5a3 3 0 0 1 6 0v10a5 5 0 1 1-6 0zM12 8v10"/><circle cx="12" cy="18" r="1.6" fill="currentColor"/>',
 wind:'<path d="M3 7h13a3 3 0 1 0-3-3M3 12h17M3 17h11a3 3 0 1 1-3 3"/>',
 gauge:'<path d="M4 19a9 9 0 1 1 16 0zM12 15l5-6"/>',
 cloud:'<path d="M5 17a5 5 0 1 1 0-10 7 7 0 0 1 13 1 4.5 4.5 0 1 1 1 9z"/>',
 drop:'<path d="M12 3C9 8 5 12 5 16a7 7 0 0 0 14 0c0-4-4-8-7-13z"/>',
 eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
 snow:'<path d="M12 2v20M3 7l18 10M3 17 21 7M8 4l4 4 4-4M8 20l4-4 4 4"/>',
 ice:'<path d="m12 3 8 5v8l-8 5-8-5V8zM4 8l8 5 8-5M12 13v8"/>',
 radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>'
};
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function rampColor(value,lo,hi,colors){
  const t=Math.min(1,Math.max(0,(value-lo)/(hi-lo)))*(colors.length-1);
  const i=Math.min(colors.length-2,Math.floor(t)),f=t-i,a=colors[i],b=colors[i+1];
  return a.map((n,j)=>Math.round(n+(b[j]-n)*f));
}
const ramps=Object.fromEntries(Object.entries(mapLayers).map(([k,l])=>[k,l[4].map(rgb)]));
let availableOnly=false;const availabilityCache=new WeakMap();
let activeLayer='precip',analysisRaster=document.createElement('canvas'),analysisCtx=analysisRaster.getContext('2d'),analysisKey='',analysisFrame=null,legendKey='';
function fieldAvailable(f,key){
  if(!f)return false;
  let cache=availabilityCache.get(f);
  if(!cache){cache={};availabilityCache.set(f,cache)}
  if(key in cache)return cache[key];
  return cache[key]=checkField(f,key);
}
function checkField(f,key){
  if(key==='precip')return !!f.rain;
  if(key==='speed')return !!f.u&&!!f.v;
  return (Array.isArray(f[key])&&f[key].some(Number.isFinite))||!!extraCache.get(f)?.[key];
}
function chooseMapLayer(key){
  if(!mapLayers[key])return;
  activeLayer=key;rain=key==='precip';document.getElementById('rainToggle').setAttribute('aria-pressed',rain);
  document.getElementById('mapLayer').value=key;
  analysisKey='';dirty=true;syncAnalysis();if(typeof syncViewMenu==='function')syncViewMenu();
}
function syncAnalysis(){
  const f=dataset?.frames[frame],available=fieldAvailable(f,activeLayer);
  const forecast=forecastDataset?.frames||[],keys=Object.keys(mapLayers);
  const count=keys.filter(k=>fieldAvailable(f,k)).length;
  const forecastCount=forecast.filter(x=>fieldAvailable(x,activeLayer)).length;
  for(const b of document.querySelectorAll('[data-map-layer]')){
    const k=b.dataset.mapLayer,has=fieldAvailable(f,k);
    b.setAttribute('aria-pressed',k===activeLayer);
    b.dataset.available=String(has);
    b.hidden=availableOnly&&!has;
    b.querySelector('.layer-badge').textContent=has?'Ready':forecast.some(x=>fieldAvailable(x,k))?'Other frame':'No data';
  }
  for(const option of document.getElementById('mapLayer').options){
    const has=fieldAvailable(f,option.value);
    option.textContent=mapLayers[option.value][0]+(has?'':' · unavailable here');
    option.hidden=availableOnly&&!has&&option.value!==activeLayer;
  }
  const state=document.getElementById('layerAvailability');
  state.textContent=available?'GFS '+(historyMode?'archive':'forecast')+(activeLayer==='accum'?' · since model run':''):(dataset?'Unavailable at this time':'Waiting for data');
  document.getElementById('layerCount').textContent=count+' / '+keys.length+' layers ready';
  document.getElementById('jumpForecast').hidden=available||!forecastCount;
  document.getElementById('layerExplanation').textContent=available?
    (activeLayer==='depth'?'Snow already on the ground, as modeled by GFS. Playback shows accumulation and melt at model resolution.':activeLayer.includes('cloud')?'GFS modeled cloud coverage, rendered as a continuous field. The native 1° grid is interpolated, not satellite imagery.':'Available globally at this timestamp. Zoom changes the map, not the data source.'):
    !dataset?'Waiting for a forecast or archive frame.':
    forecastCount?'This layer is missing at the selected time. It is available in '+forecastCount+' of '+forecast.length+' current forecast frames.':
    historyMode?'This archive frame does not contain this field, and the current forecast has no usable copy. Older archives cannot be retroactively filled.':
    (dataset.schema||0)<17?'The loaded forecast predates v17. Run the GitHub forecast workflow and refresh.':
    f.extra?.[activeLayer]?'The field was published but could not be decoded on this device. Try refreshing or a current browser.':
    'NOAA did not supply a usable field in the current forecast, or the collector omitted it to stay within the file limit. Changing zoom will not restore it.';
  // Avoid replacing DOM during every wind-animation frame.
  const legend=document.getElementById('mapLegend');
  const key=[activeLayer,rain,wind,available].join('|');
  if(key===legendKey)return;legendKey=key;
  let items='';
  if(activeLayer!=='precip'){
    const l=mapLayers[activeLayer];
    items+='<div class="scalar-legend"><span>'+l[0]+(available?'':' · unavailable')+'</span><div><div class="color-ramp" style="background:linear-gradient(90deg,'+l[4].join(',')+')"></div><div class="legend-values"><span>'+l[2]+'</span><span>'+l[3]+' '+l[1]+'</span></div></div></div>';
  }
  if(rain)items+='<span class="legend-item"><i class="intensity rain-scale"></i>Rain</span><span class="legend-item"><i class="intensity mix-scale"></i>Wintry mix</span><span class="legend-item"><i class="intensity snow-scale"></i>Snow</span>';
  if(wind)items+='<span style="color:#fff0b0">● Wind</span>';
  legend.innerHTML=items||'<span>Weather overlays off</span>';
}
let analysisNeedsRefine=false;
function cloudCameraMoving(){return pts.size>0||Math.hypot(...vel)>.02||Math.abs(z-target)>.001}
function paintAnalysis(){
  if(activeLayer==='precip'||!dataset){analysisNeedsRefine=false;return;}
  const f=dataset.frames[frame],l=mapLayers[activeLayer];
  if(!fieldAvailable(f,activeLayer)){analysisNeedsRefine=false;return;}
  const isCloud=['cloud','lowcloud','midcloud','highcloud'].includes(activeLayer),moving=isCloud&&cloudCameraMoving();
  analysisNeedsRefine=moving;
  const key=[activeLayer,W,H,lon.toFixed(4),lat.toFixed(4),z.toFixed(4),moving?'motion':'detail'].join('|');
  if(analysisFrame!==f||analysisKey!==key){
    analysisFrame=f;analysisKey=key;
    // Limit cost while retaining smooth interpolation from the native 1° grid.
    const s=isCloud?(moving?Math.max(3,Math.sqrt(W*H/70000)):Math.max(1.5,Math.sqrt(W*H/260000))):Math.max(2,Math.sqrt(W*H/180000));
    analysisRaster.width=Math.max(1,Math.ceil(W/s));analysisRaster.height=Math.max(1,Math.ceil(H/s));
    const w=analysisRaster.width,h=analysisRaster.height,im=analysisCtx.createImageData(w,h),colors=ramps[activeLayer];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const g=geo((i+.5)*W/w,(j+.5)*H/h);if(!g)continue;
      const a=metricAt(f,activeLayer,...g);if(a===null||(l[5]!==null&&a<l[5]))continue;if(['frzr','icep','frozen'].includes(activeLayer)&&!(sampleFrame(f,'rain',...g)>.03))continue;
      const color=rampColor(a,l[2],l[3],colors),k=(j*w+i)*4;
      im.data[k]=color[0];im.data[k+1]=color[1];im.data[k+2]=color[2];
      let alpha=1;
      if(isCloud){
        // Coverage is a fraction, not a measured cloud photograph or optical depth.
        // Feathered coverage and a cool-to-white ramp retain the original 1° field.
        const coverage=Math.max(0,Math.min(1,a/100));
        alpha=coverage;
      }
      if(['depth','accum','frzr','icep','frozen'].includes(activeLayer))alpha=.22+.78*Math.min(1,(a-l[2])/(l[3]-l[2]));
      // Pressure contours every 4 hPa, over pressure shading.
      if(activeLayer==='pressure'&&Math.abs(a/4-Math.round(a/4))<.045){
        im.data[k]=im.data[k+1]=im.data[k+2]=240;
      }
      im.data[k+3]=Math.round(255*alpha);
    }
    analysisCtx.putImageData(im,0,0);
  }
  ctx.save();ctx.globalAlpha=prefs.scalar/100;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(analysisRaster,0,0,W,H);ctx.restore();
}
let pressureFrame=null,pressureCenters=[];
function drawPressureCenters(){
  if(activeLayer!=='pressure'||!dataset)return;
  const f=dataset.frames[frame];if(!f?.pressure)return;
  if(f!==pressureFrame){
    pressureFrame=f;const candidates=[];
    for(let y=-75;y<=75;y+=5)for(let x=-180;x<180;x+=5){
      const a=sampleFrame(f,'pressure',x,y);if(a===null)continue;
      const neighbors=[[-5,-5],[0,-5],[5,-5],[-5,0],[5,0],[-5,5],[0,5],[5,5]].map(([dx,dy])=>sampleFrame(f,'pressure',x+dx,y+dy));
      if(neighbors.some(v=>v===null))continue;
      const high=a>Math.max(...neighbors)+.2,low=a<Math.min(...neighbors)-.2;
      if((high&&a>=1016)||(low&&a<=1008))candidates.push({x,y,a,high,strength:Math.abs(a-1013)});
    }
    candidates.sort((a,b)=>b.strength-a.strength);pressureCenters=[];
    for(const v of candidates){
      if(pressureCenters.some(p=>Math.hypot(Math.min(Math.abs(p.x-v.x),360-Math.abs(p.x-v.x)),p.y-v.y)<12))continue;
      pressureCenters.push(v);if(pressureCenters.length>=30)break;
    }
  }
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  const shown=[];
  for(const v of pressureCenters){
    const p=project([v.x,v.y]);if(p[2]<.12)continue;
    const [x,y]=xy(p);
    if(x<22||x>W-60||y<20||y>H-24||shown.some(p=>Math.hypot(p[0]-x,p[1]-y)<56))continue;
    shown.push([x,y]);ctx.font='800 20px system-ui';ctx.strokeStyle='#091520';ctx.lineWidth=4;
    ctx.strokeText(v.high?'H':'L',x,y-6);ctx.fillStyle=v.high?'#7ceaff':'#ffb8ff';ctx.fillText(v.high?'H':'L',x,y-6);
    ctx.font='600 10px system-ui';ctx.strokeText(Math.round(v.a),x,y+9);ctx.fillStyle='#fff';ctx.fillText(Math.round(v.a),x,y+9);
  }
  ctx.restore();
}
const chartKeys=['t','speed','gust','rain','pressure','cloud','rh','vis','dew','feels','accum','depth','cape','refc','pwat'];
const chartLabels={rain:['Precipitation rate','mm/h']};
function chartLabel(k){return chartLabels[k]||mapLayers[k]}
function drawLocalChart(){
  const canvas=document.getElementById('forecastChart'),summary=document.getElementById('chartSummary'),k=document.getElementById('chartMetric').value||'t';
  if(!canvas||!canvas.clientWidth)return;
  const lc=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  lc.setTransform(d,0,0,d,0,0);lc.clearRect(0,0,w,h);
  const data=forecastDataset?.frames||[],vals=data.map(f=>metricAt(f,k,...selected)),finite=vals.filter(Number.isFinite),label=chartLabel(k);
  if(!finite.length){summary.textContent='No '+label[0].toLowerCase()+' forecast available';canvas.setAttribute('aria-label',summary.textContent);return}
  const low=Math.min(...finite),high=Math.max(...finite),spread=high-low,pad=Math.max(spread*.12,k==='rain'?.05:1),min=low-pad,max=high+pad;
  const left=42,right=w-10,top=12,bottom=h-28;
  const point=i=>[left+i/Math.max(1,data.length-1)*(right-left),bottom-(vals[i]-min)/(max-min)*(bottom-top)];
  lc.font='10px system-ui';lc.textAlign='right';lc.textBaseline='middle';
  for(let i=0;i<=3;i++){const y=top+i/3*(bottom-top),v=max-i/3*(max-min);lc.strokeStyle='#263a4d';lc.beginPath();lc.moveTo(left,y);lc.lineTo(right,y);lc.stroke();lc.fillStyle='#a8bdcd';lc.fillText(v.toFixed(k==='rain'?1:0),left-5,y)}
  lc.strokeStyle='#74d9ff';lc.lineWidth=2;lc.beginPath();let prev=false;
  vals.forEach((v,i)=>{if(v===null){prev=false;return}const p=point(i);prev?lc.lineTo(...p):lc.moveTo(...p);prev=true});lc.stroke();
  lc.fillStyle='#a8bdcd';lc.textBaseline='top';
  const ticks=[0,Math.floor((data.length-1)/2),data.length-1];
  ticks.forEach((i,j)=>{const x=left+i/Math.max(1,data.length-1)*(right-left);lc.textAlign=j===0?'left':j===2?'right':'center';lc.fillText(new Date(data[i].time).toLocaleDateString(undefined,{month:'short',day:'numeric'}),x,bottom+9)});
  if(!historyMode&&dataset===forecastDataset&&Number.isFinite(vals[frame])){const [x,y]=point(frame);lc.strokeStyle='#5b9fbc';lc.beginPath();lc.moveTo(x,top);lc.lineTo(x,bottom);lc.stroke();lc.fillStyle='#fff';lc.beginPath();lc.arc(x,y,4,0,Math.PI*2);lc.fill();}
  const digits=k==='rain'?2:1;
  summary.textContent='Low '+low.toFixed(digits)+' · High '+high.toFixed(digits)+' '+label[1]+(finite.length<data.length?' · partial data':'');
  canvas.setAttribute('aria-label',label[0]+' forecast: '+summary.textContent);document.getElementById('chartNote').textContent=k==='accum'?'Total liquid-equivalent precipitation since model initialization · not observed rainfall':k==='cape'?'GFS modeled atmospheric instability · not a severe-weather warning':'GFS model forecast · selected location · 3-hour intervals';
}
let chartPending=false;
function refreshAnalysis(){
  syncAnalysis();
  if(!chartPending){chartPending=true;requestAnimationFrame(()=>{chartPending=false;drawLocalChart()})}
}
function initAnalysis(){
  const buttons=document.getElementById('layerButtons'),menu=document.getElementById('mapLayer'),chart=document.getElementById('chartMetric');
  for(const [k,l] of Object.entries(mapLayers)){
    const b=document.createElement('button');b.type='button';b.className='layer-choice';b.dataset.mapLayer=k;b.setAttribute('aria-pressed',k==='precip');
    b.innerHTML='<span class="layer-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[l[6]]+'</svg></span><span>'+l[0]+'</span><small class="layer-badge"></small>';
    b.onclick=()=>chooseMapLayer(k);buttons.append(b);
    const o=document.createElement('option');o.value=k;o.textContent=l[0];menu.append(o);
  }
  menu.onchange=()=>chooseMapLayer(menu.value);
  const filter=document.getElementById('availableFilter');
  filter.onclick=()=>{availableOnly=!availableOnly;filter.setAttribute('aria-pressed',availableOnly);syncAnalysis()};
  document.getElementById('jumpForecast').onclick=async()=>{
    const targetTime=Date.parse(dataset?.frames[frame]?.time)||Date.now();
    const list=forecastDataset?.frames||[];
    let best=-1,delta=Infinity;
    list.forEach((f,i)=>{const d=Math.abs(Date.parse(f.time)-targetTime);if(fieldAvailable(f,activeLayer)&&d<delta){best=i;delta=d}});
    if(best<0)return;
    await mode(0);frame=best;document.getElementById('time').value=frame;rasterKey='';readings();
  };
  for(const k of chartKeys){const o=document.createElement('option');o.value=k;o.textContent=chartLabel(k)[0];chart.append(o)}
  chart.onchange=drawLocalChart;
  const canvas=document.getElementById('forecastChart');
  new ResizeObserver(()=>drawLocalChart()).observe(canvas);
  refreshAnalysis();
}
document.addEventListener('DOMContentLoaded',initAnalysis);
