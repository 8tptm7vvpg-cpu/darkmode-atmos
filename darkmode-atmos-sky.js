/* Directional celestial panorama, from NASA SVS #4851 (Galactic coordinates).
   Ecliptic J2000 -> ICRS -> IAU Galactic. Camera inverse matches solarProject.
   The sky is an angular panorama at infinity, not a fabricated 3-D star cloud. */
const SKY_OBL=23.439291111*Math.PI/180;
const SKY_EQ_TO_GAL=[
 [-.0548755604162154,-.8734370902348850,-.4838350155487132],
 [ .4941094278755837,-.4448296299600112, .7469822444972189],
 [-.8676661490190047,-.1980763734312015, .4559837761750669]
];
function skyEclipticToGal(v){
 const [x,y,z]=v,co=Math.cos(SKY_OBL),si=Math.sin(SKY_OBL),eq=[x,y*co-z*si,y*si+z*co];
 return SKY_EQ_TO_GAL.map(row=>row.reduce((a,n,i)=>a+n*eq[i],0));
}
function skyRay(u,v,yaw,pitch){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const y=v*cp-sp,z=-v*sp-cp;
 return [u*cy+y*sy,-u*sy+y*cy,z];
}
function skyUV(ray){
 const g=skyEclipticToGal(ray),lon=Math.atan2(g[1],g[0]),lat=Math.asin(Math.max(-1,Math.min(1,g[2]/Math.hypot(...g))));
 return [((.5-lon/(2*Math.PI))%1+1)%1,.5-lat/Math.PI];
}
let skyImage=null,skyLoaded=false,skyFailed=false,skyCanvas=null,skyGL=null,skyProgram=null,skyTexture=null,skyBuffer=null,skyKey='',skyPixels=null,skyFallback=null;
function skyLoad(){
 if(skyImage)return;
 skyImage=new Image();
 skyImage.onload=()=>{skyLoaded=true;skyKey='';dirty=true;skyStatus()};
 skyImage.onerror=()=>{skyFailed=true;dirty=true;skyStatus()};
 skyImage.src=ATMOS_SKY_ASSETS.sky;
}
function skyStatus(){
 const e=document.getElementById('skyStatus');
 if(e)e.textContent=skyFailed?'Star map unavailable · no substitute displayed':skyLoaded?'NASA SVS / Gaia DR2 · Galactic coordinates':'Loading NASA star map…';
}
function skyInitGL(){
 try{
  skyCanvas=document.createElement('canvas');
  const gl=skyCanvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)return false;
  const make=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const p=gl.createProgram();
  gl.attachShader(p,make(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){uv=p;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(p,make(gl.FRAGMENT_SHADER,`
   precision highp float; varying vec2 uv;
   uniform sampler2D tex; uniform vec2 aspect; uniform vec2 angles; uniform float grid;
   void main(){
    float cy=cos(angles.x),sy=sin(angles.x),cp=cos(angles.y),sp=sin(angles.y);
    vec2 s=uv*aspect; float y=s.y*cp-sp,z=-s.y*sp-cp;
    vec3 ec=normalize(vec3(s.x*cy+y*sy,-s.x*sy+y*cy,z));
    vec3 eq=vec3(ec.x,ec.y*.917482062-ec.z*.397777156,ec.y*.397777156+ec.z*.917482062);
    vec3 g=vec3(dot(eq,vec3(-.0548755604,-.8734370902,-.4838350155)),dot(eq,vec3(.4941094279,-.4448296300,.7469822445)),dot(eq,vec3(-.8676661490,-.1980763734,.4559837762)));
    vec2 st=vec2(fract(.5-atan(g.y,g.x)/6.28318530718),.5-asin(clamp(g.z,-1.,1.))/3.14159265359);
    vec3 col=texture2D(tex,st).rgb*.76;
    if(grid>.5){
     float ep=1.-smoothstep(.001,.005,abs(ec.z));
     float ga=1.-smoothstep(.001,.005,abs(g.z));
     col=mix(col,vec3(.24,.68,.97),ep*.65);
     col=mix(col,vec3(.96,.69,.31),ga*.65);
    }
    gl_FragColor=vec4(col,1.);
   }`));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
  skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  skyTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,skyTexture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,skyImage);
  skyGL=gl;skyProgram=p;return true;
 }catch(e){console.warn('Star map renderer fallback',e.message);skyGL=null;return false}
}
function skyPaintFallback(w,h,ax,ay,yaw,pitch,grid){
 if(!skyPixels){
  const src=document.createElement('canvas');src.width=skyImage.naturalWidth;src.height=skyImage.naturalHeight;
  const sc=src.getContext('2d');sc.drawImage(skyImage,0,0);skyPixels=sc.getImageData(0,0,src.width,src.height);
  skyFallback=document.createElement('canvas');
 }
 // Canvas fallback caps pixel cost on devices without WebGL.
 const f=Math.min(1,320/Math.max(w,h));w=Math.max(2,Math.round(w*f));h=Math.max(2,Math.round(h*f));
 skyFallback.width=w;skyFallback.height=h;const g=skyFallback.getContext('2d'),out=g.createImageData(w,h),src=skyPixels;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const ray=skyRay((2*(x+.5)/w-1)*ax,(1-2*(y+.5)/h)*ay,yaw,pitch);
  const [u,v]=skyUV(ray),sx=Math.min(src.width-1,Math.floor(u*src.width)),sy=Math.min(src.height-1,Math.max(0,Math.floor(v*src.height))),i=4*(y*w+x),j=4*(sy*src.width+sx);
  let col=[src.data[j]*.76,src.data[j+1]*.76,src.data[j+2]*.76];
  if(grid){const n=Math.hypot(...ray);if(Math.abs(ray[2]/n)<.006)col=[61,173,247];if(Math.abs(skyEclipticToGal(ray)[2]/n)<.006)col=[245,176,79]}
  out.data[i]=col[0];out.data[i+1]=col[1];out.data[i+2]=col[2];out.data[i+3]=255;
 }
 g.putImageData(out,0,0);return skyFallback;
}
function paintSolarSky(){
 if(!skyLoaded||!document.getElementById('skyEnabled').checked)return;
 const w=Math.max(2,Math.min(1440,Math.round(W*(devicePixelRatio||1)))),h=Math.max(2,Math.round(w*H/W));
 const aspect=W/H,ax=Math.max(1,aspect),ay=Math.max(1,1/aspect),grid=document.getElementById('skyGrid').checked;
 const key=[w,h,solarYaw.toFixed(5),solarPitch.toFixed(5),grid].join('|');
 if(skyKey!==key){
  if(!skyCanvas)skyInitGL();
  if(skyGL&&skyGL.isContextLost()){skyGL=null;}
  if(skyGL){
   const gl=skyGL,p=skyProgram;skyCanvas.width=w;skyCanvas.height=h;gl.viewport(0,0,w,h);gl.useProgram(p);
   gl.uniform2f(gl.getUniformLocation(p,'aspect'),ax,ay);gl.uniform2f(gl.getUniformLocation(p,'angles'),solarYaw,solarPitch);gl.uniform1f(gl.getUniformLocation(p,'grid'),grid?1:0);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }else{skyPaintFallback(w,h,ax,ay,solarYaw,solarPitch,grid)}
  skyKey=key;
 }
 ctx.drawImage(skyGL?skyCanvas:skyFallback,0,0,W,H);
}
