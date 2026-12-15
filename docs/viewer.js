'use strict';

// Each comparison has its own passband, time grid and amplitude calibration.
let D=series.V783, info=referenceInfo("V783"), sectionGain=40, spanPercent=.5, temperatureSpan=0.05, tMin=5800, tRange=2100;
// The two radius legends represent the same physical limits in different units.
let radiusMode=false, radiusSpan, radiusLabels, motionLimit, residualLimit;
let c, ink, gray, rust, blue, line, paper, fill, soft;
let day=0, active=false, last=0, scheduled=0;
const $=id=>document.getElementById(id);
const {PI,sin,cos,sqrt,abs,round,min,max,floor}=Math, tau=2*PI;
const secondsPerPulse=2.4;
const systemDark=matchMedia('(prefers-color-scheme: dark)');
const blazhkoOnly=()=>$('timescale').value==='beat';
const samples=Array.from({length:901},(_,i)=>i/900-.2);
const plotCache=new Map();

function prepare(id, width, height, ratio=1) {
  const canvas=$(id);
  if (canvas.width!==round(width*ratio)) canvas.width=round(width*ratio);
  if (canvas.height!==round(height*ratio)) canvas.height=round(height*ratio);
  c=canvas.getContext('2d',{alpha:id==='dipole'||id==='star'});
  c.setTransform(ratio,0,0,ratio,0,0);
  c.fillStyle=paper;
  c.fillRect(0,0,width,height);
  c.lineJoin='round';
  c.lineCap='round';
  return canvas;
}
const font='"Times New Roman", "Liberation Serif", serif';
const clamp=(a,b,x)=>max(a,min(b,x)), frac=x=>x-floor(x), mix=(a,b,t)=>a+(b-a)*t;
function label(x,y,s,size=26,color=ink,anchor='center',italic=false){
  c.font=(italic?'italic ':'')+size+'px '+font; c.textAlign=anchor;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);
}
function path(points,color=ink,width=1.6,dash=[],fill=null){
  c.beginPath();let start=true;
  for(let v of points){if(!v){start=true;continue}if(start)c.moveTo(...v);else c.lineTo(...v);start=false}
  if(fill){c.fillStyle=fill;c.fill()}
  if(color){c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dash);c.stroke();c.setLineDash([])}
}
function circle(x,y,r,fill,edge=null,width=1.5,dash=[]){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([])}
}
function signed(x,n){return (x<-.5*10**(-n)?'−':x>=.5*10**(-n)?'+':'')+abs(x).toFixed(n)}
function sample(phase){
  let x=frac(phase+D.phase0), a=0, b=D.fields.length-1;
  while(b-a>1){let j=(a+b)>>1;if(D.fields[j][0]>x)b=j;else a=j}
  let f=D.fields[a],g=D.fields[b],r=(x-f[0])/(g[0]-f[0]);
  return f.map((v,k)=>mix(v,g[k],r));
}
function phot(phase,table=D.light){
  let x=frac(phase)*table.length, j=floor(x), k=(j+1)%table.length;
  return table[j].map((v,a)=>mix(v,table[k][a],x-j));
}
function state(t,inc){
  const phase=blazhkoOnly()?+$('fixedPulse').value:frac(t/D.period);
  const beat=t/D.beat, A=cos(tau*beat), B=sin(tau*beat);
  let f=sample(phase), p=phot(phase), C=inc===90?0:cos(inc*PI/180), S=sin(inc*PI/180);
  return {phase,beat,A,B,C,S,R:f[1],T:f[2],temp:f[3]*A-f[4]*B,u:f[5]*A-f[6]*B,h:f[7]*A-f[8]*B,
          mean:p[0],dm:(p[1]*A-p[2]*B)*C};
}
// The meridional section and absolute temperature retain their original scales.
const anomaly=[[153,39,24],[219,97,48],[249,188,125],[250,244,222],[144,198,219],[54,135,190],[21,75,147]];
const kelvin=[[190,63,26],[240,130,64],[254,193,116],[252,241,207],[193,219,228],[113,169,205],[50,102,158]];
function palette(colors){
  let a=new Uint8ClampedArray(3*2049);
  for(let n=0;n<=2048;n++){
    let q=n/2048*(colors.length-1),j=min(floor(q),colors.length-2);
    for(let m=0;m<3;m++)a[3*n+m]=mix(colors[j][m],colors[j+1][m],q-j);
  }return a
}
const colors=[palette(anomaly),palette(kelvin)];
const dipoleColors=palette(managua);
// Draw into each visible canvas at its own pixel centers. WebKit can defer
// drawImage from a reused canvas until a different disk has overwritten it.
const diskSize=400;
const diskImages=[new ImageData(diskSize,diskSize),new ImageData(diskSize,diskSize)];
const shading=Float32Array.from({length:4097},(_,j)=>.61+.39*Math.pow(j/4096,.60));

function sphere(cx,cy,r,v,kind,gain,grid){
  const scale=26, x0=cx, y0=cy-scale*v.u*v.S*gain;
  const image=diskImages[kind], rgba=image.data;
  const showRadius=kind===0 && radiusMode;
  const pal=kind===0 ? dipoleColors : colors[kind];
  const base=kind ? (v.T-tMin)*2048/tRange : 1024;
  // The radial coefficient is in solar radii. The projection mu below is
  // cos(colatitude) on the visible hemisphere. Never apply the geometry gain.
  const polarFraction=showRadius ? v.u/radiusSpan : v.temp/temperatureSpan;
  const amp=kind ? v.T*v.temp*2048/tRange : polarFraction*1024;
  const left=cx-diskSize/2, top=cy-diskSize/2;
  // Clear the old limb, then composite the current disk over the theme color.
  rgba.fill(0);
  for(let j=0;j<diskSize;j++){
    const y=(y0-top-j-.5)/r;
    const width2=1-y*y;
    if(width2<=0)continue;
    const halfWidth=r*sqrt(width2);
    const start=Math.ceil(diskSize/2-halfWidth-.5);
    const end=diskSize-start;
    for(let i=start;i<end;i++){
      const x=(i+.5-diskSize/2)/r;
      const z=sqrt(max(0,width2-x*x));
      const mu=y*v.S+z*v.C;
      const index=3*clamp(0,2048,round(base+amp*mu));
      const depth=shading[round(4096*z)];
      const m=4*(j*diskSize+i);
      rgba[m]=pal[index]*depth;
      rgba[m+1]=pal[index+1]*depth;
      rgba[m+2]=pal[index+2]*depth;
      rgba[m+3]=255;
    }
  }
  c.putImageData(image,left,top);
  c.save();
  c.globalCompositeOperation='destination-over';
  c.fillStyle=paper;
  c.fillRect(left,top,diskSize,diskSize);
  c.restore();
  c.save();c.beginPath();c.arc(x0,y0,r,0,tau);c.clip();
  // A translated sphere is the l=1 outline to first order. Move the
  // material grid tangentially by (xi_h - xi_r) relative to that sphere.
  function proj(t,l){
    let a=t+gain*(v.u-v.h)*scale*sin(t)/r;
    let x=sin(a)*sin(l),y=cos(a)*v.S-sin(a)*cos(l)*v.C,z=cos(a)*v.C+sin(a)*cos(l)*v.S;
    return z<0?null:[x0+r*x,y0-r*y,z]
  }
  function curve(fn,count,w,alpha){
    c.beginPath();let draw=false;
    for(let k=0;k<=count;k++){
      let p=fn(k/count);if(!p){draw=false;continue}
      if(draw)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);draw=true
    }
    c.lineWidth=w;c.strokeStyle='rgba(29,44,54,'+alpha+')';c.stroke()
  }
  if(grid){
    for(let n=1;n<12;n++)curve(t=>proj(n*PI/12,t*tau),160,n===6?1.7:1.05,n===6?.55:.26);
    for(let n=0;n<18;n++)curve(t=>proj(t*PI,n*tau/18),96,1.05,.25);
    for(let n=2;n<=10;n+=2)for(let j=0;j<18;j+=2){
      let p=proj(n*PI/12,j*tau/18);if(p&&p[2]>.035)circle(p[0],p[1],1.2+1.1*sqrt(p[2]),'#233844','#ffffffbc',.8)
    }
  }
  for(let n=0;n<=1;n++){let p=proj(n*PI,0);if(p&&p[2]>.02)circle(p[0],p[1],5,'white','#1c3344',2.4)}
  c.restore();circle(x0,y0,r,null,gray,1.4);
}
function key(cx,y,stops,labels){
  const w=350,h=15,x=cx-w/2,grad=c.createLinearGradient(x,y,x+w,y);
  stops.forEach((v,i)=>grad.addColorStop(i/(stops.length-1),'rgb('+v.join(',')+')'));
  c.fillStyle=grad;c.fillRect(x,y,w,h);c.lineWidth=.9;c.strokeStyle=gray;c.strokeRect(x,y,w,h);
  labels.forEach((val,k)=>{
    let q=x+w*k/(labels.length-1);path([[q,y+h],[q,y+h+5]],ink,1.1);label(q,y+34,val,23)
  })
}
function section(x,y,v){
  const gain=sectionGain;
  const r=v.R*24,u=v.u*24*gain,h=v.h*24*gain;
  // Normal and tangential displacements of 24 surface elements. To linear
  // order the meridian is a circle of unchanged radius centered at y-u.
  // Apply the displacement vector at each original point before drawing.
  function point(q){
    const a=sin(q), b=cos(q);
    return [x+(r+u*b)*a-h*b*a, y-(r+u*b)*b-h*a*a];
  }
  const outline=Array.from({length:361},(_,j)=>point(j*tau/360));
  circle(x,y,r,soft);
  c.save();c.beginPath();c.arc(x,y,r,0,tau);c.moveTo(...outline[0]); for(let a of outline)c.lineTo(...a);c.closePath();c.fillStyle=fill;c.fill('evenodd');c.restore();
  path([[x,y-r-3],[x,y+r+3]],line,1.2,[5,6]);path([[x-r,y],[x+r,y]],line,1.2,[5,6]);
  circle(x,y,r,null,gray,2,[7,6]);
  path(outline,gray,10);
  for(let i=0;i<360;i++){
    let q=(i+.5)*tau/360;
    let j=3*clamp(0,2048,round(1024+v.temp*cos(q)*1024/temperatureSpan));
    let col='rgb('+colors[0].slice(j,j+3).join(',')+')';
    path([outline[i],outline[i+1]],col,7.7)
  }
  for(let i=0;i<24;i++){
    let q=i*tau/24, px=x+r*sin(q),py=y-r*cos(q);
    let [dx,dy]=point(q);
    let col=i%12===0?rust:i%6===0?blue:ink;
    let d=Math.hypot(dx-px,dy-py);
    if(d>3){
      path([[px,py],[dx,dy]],col,1.6);circle(px,py,2.6,paper,col,1.25);
      if(d>13){
        let ax=(dx-px)/d,ay=(dy-py)/d;
        path([[dx-10*ax-3.4*ay,dy-10*ay+3.4*ax],[dx-3*ax,dy-3*ay],[dx-10*ax+3.4*ay,dy-10*ay-3.4*ax]],col,1.8)
      }
    }
    circle(dx,dy,i%6===0?5.9:3.3,col,paper,1.2)
  }
  path([[x-8,y],[x+8,y]],ink,1.8);path([[x,y-8],[x,y+8]],ink,1.8);
  label(x,y-61,'Positive pole',22,gray);label(x,y+61,'Opposite pole',22,gray);
  path([[x-196,438],[x-150,438]],ink,2,[7,6]);
  label(x-137,438,'Radial only',24,ink,'left');
  path([[x+11,438],[x+57,438]],ink,3);
  circle(x+34,438,4.3,ink,paper,1);
  label(x+70,438,'With dipole',24,ink,'left');
  label(x,471,'Dipole temperature change',22,gray);
}

function configureMap() {
  const field=$('field').value;
  radiusMode=field!=='temperature';
  const solar=field==='solar';
  radiusSpan=D.meanRadius*spanPercent/100;
  radiusLabels=[-1,-.5,0,.5,1].map(f=>{
    if(f===0)return '0';
    if(solar)return signed(f*radiusSpan,4);
    return signed(f*spanPercent,Number.isInteger(f*spanPercent*100) ? 2 : 3);
  });
  const mean=D.meanRadius.toFixed(3)+' R☉';
  $('dipole').setAttribute('aria-label',radiusMode
    ? 'Dipole radial displacement in '+(solar?'solar radii':'percent of the mean stellar radius')+'. Gold is inward and cyan is outward.'
    : 'Dipole temperature perturbation relative to the radial background.');
  $('mapNote').textContent=radiusMode
    ? 'On the left, gold marks inward displacement and cyan marks outward displacement relative to the radial pulsation alone. Dark purple marks zero. The percentage uses the mean radius of '+mean+'. The middle disk and section retain their temperature colors.'
    : 'The left disk holds the background at the mean radius of '+mean+'. On the left, gold marks cooling, cyan marks heating and dark purple marks zero change. On the middle disk, blue marks higher temperatures and red marks lower temperatures.';
}

function disks(v) {
  const gain=+$('gain').value, grid=$('mesh').checked;
  prepare('dipole',520,492);
  sphere(260,201,D.meanRadius*26,v,0,gain,grid);
  if(radiusMode){
    const solar=$('field').value==='solar';
    label(260,410,solar?'Radial displacement (R☉)':'Radial displacement (% of mean radius)',23);
    key(260,433,managua,radiusLabels);
    const length=signed(v.u,4)+' R☉';
    const percent=signed(100*v.u/D.meanRadius,3)+'%';
    $('poleMain').textContent=solar?length:percent;
    $('poleOther').textContent=' ('+(solar?percent:length)+')';
  }else{
    label(260,410,'Dipole temperature change (%)',24);
    key(260,433,managua,[-1,-.5,0,.5,1].map(f=>f?signed(f*100*temperatureSpan,Number.isInteger(f*100*temperatureSpan)?0:1):'0'));
    $('poleMain').textContent=signed(100*v.temp,2)+'%';
    $('poleOther').textContent='';
  }
  prepare('star',520,492);
  sphere(260,201,v.R*26,v,1,gain,grid);
  label(260,410,'Surface temperature (K)',24);
  key(260,433,kelvin,[0,1,2,3].map(j=>String(tMin+j*tRange/3)));
  prepare('section',520,492);
  section(260,201,v);
  $('radiusValue').textContent=v.R.toFixed(3);
  $('bright').textContent=signed(-1000*v.dm,1);
  $('shift').textContent=signed(695700*v.u,0);
}

// Reconstruct the curves used for Figure 3. Each has its own clock. The model
// coefficient is the pole-on fit, so only cos(i) is still needed here.
function valueAt(f, b, projection) {
  return f[0]+projection*(f[1]*cos(tau*b)-f[2]*sin(tau*b));
}
function cycle(table,P,B,projection) {
  const N=table.length;
  const at=t=>valueAt(phot(t/P,table),t/B,projection);
  // The same half-period search and native interpolation knots as the paper.
  const peaks=[], bright=[], faint=[];
  for (let k=-1;k<=Math.ceil(B/P)+1;k++) {
    let best=Infinity, time=0;
    for(let j=-N/2;j<N/2;j++) {
      const t=(k+j/N)*P;
      const m=valueAt(table[(j+N)%N],t/B,projection);
      if(m<best){best=m;time=t}
    }
    peaks.push(time);
    if(time>=0 && time<=B) bright.push([time,best]);
  }
  for (let j=1;j<peaks.length;j++) {
    const left=Math.ceil(peaks[j-1]*N/P-1e-8), right=Math.ceil(peaks[j]*N/P-1e-8);
    let best=-Infinity, time=0;
    for(let k=left;k<right;k++) {
      const t=k*P/N;
      const m=valueAt(table[(k%N+N)%N],t/B,projection);
      if(m>best){best=m;time=t}
    }
    if(time>=0 && time<=B) faint.push([time,best]);
  }
  const n=Math.ceil(B/P*750), points=[];
  for(let j=0;j<=n;j++) {
    const t=j*B/n;
    points.push([t,at(t)]);
  }
  points.push(...bright,...faint);
  points.sort((a,b)=>a[0]-b[0]);
  return {points,bright,faint,at,B};
}

function axes(id,xmax,disp=false) {
  const width=round($(id).getBoundingClientRect().width)||480;
  const small=width<440, single=xmax===.8;
  const residual=id==='difference';
  const height=residual ? 252 : single ? (small?314:370) : (small?355:420);
  const ratio=clamp(1.5,2.5,window.devicePixelRatio||1);
  const canvas=prepare(id,width,height,ratio);
  const X=small?52:61, Y=10, W=width-X-13, H=height-56;
  const xmin=single?-.2:0;
  const isV=info.band==='V';
  const lower=residual?-residualLimit[0]:disp?-motionLimit[0]:(isV?.48:.43);
  const upper=(disp||residual)?-lower:(isV?-.97:info.ogle?-.74:-.7);
  const xs=x=>X+(x-xmin)*W/(xmax-xmin), ys=y=>Y+(upper-y)*H/(upper-lower);
  const fontSize=small?13:15;
  path([[X,Y],[X+W,Y],[X+W,Y+H],[X,Y+H],[X,Y]],ink,1.25);
  const dy=residual?residualLimit[1]:disp?motionLimit[1]:(isV?.4:.2);
  for(let j=Math.ceil(min(lower,upper)*4/dy-1e-8);j<=max(lower,upper)*4/dy+1e-8;j++){
    const value=j*dy/4,y=ys(value),n=j%4===0?6:3;
    if(n===6)label(X-8,y,value.toFixed(disp||residual?0:1).replace('-','−'),fontSize,ink,'right');
    path([[X,y],[X+n,y]],ink,1);
    path([[X+W,y],[X+W-n,y]],ink,1);
  }
  const dx=single?.2:(xmax>20?(width<650?5:2):(small?3:2));
  for(let j=Math.ceil(xmin*4/dx-1e-7);j<=xmax*4/dx+1e-7;j++){
    const value=j*dx/4,x=xs(value),n=j%4===0?6:3;
    if(n===6) label(x,Y+H+13,value.toFixed(single?1:0).replace('-','−'),fontSize);
    path([[x,Y],[x,Y+n]],ink,1);
    path([[x,Y+H],[x,Y+H-n]],ink,1);
  }
  label(X+W/2,height-11,single?'Pulsation phase':'Elapsed time (d)',fontSize+1);
  c.save();c.translate(10,Y+H/2);c.rotate(-PI/2);
  if(!residual && !disp && info.band==='Kepler'){
    label(-5,0,'Δm',fontSize+1,ink,'right');
    label(1,4,'Kp',fontSize-3);
    label(11,0,'(mag)',fontSize+1,ink,'left');
  }else{
    label(0,0,residual?'Brightening (mmag)':disp?'Displacement (10³ km)':'Δ'+info.band+' (mag)',fontSize+1);
  }
  c.restore();
  if(residual){
    c.fillStyle=soft;
    c.fillRect(xs(.3),Y+2,xs(.5)-xs(.3),H-4);
  }
  if(single){
    path([[X,ys(0)],[X+W,ys(0)]],line,1);
    path([[xs(0),Y],[xs(0),Y+H]],gray,1,[2,4]);
  }
  return {canvas,width,height,ratio,X,Y,H,W,xs,ys,xmax};
}
function marker(g,value,dots) {
  const x=g.xs(value);
  path([[x,g.Y],[x,g.Y+g.H]],gray,1.05);
  for(let [m,col] of dots)circle(x,g.ys(m),4.65,col,paper,1.45);
}
function pulsePanels(v) {
  const phase=v.phase>.8?v.phase-1:v.phase;
  const m=f=>valueAt(f,v.beat,v.C), o=f=>valueAt(f,v.beat,1);
  let g=axes('pulse',.8);
  const plot=(fn,col,w,dash=[])=>path(pulses.map(([x,f,p,r])=>[g.xs(x),g.ys(fn(f,p,r))]),col,w,dash);
  plot((f,p)=>p[0],gray,1.55,[5,4]);
  plot((f,p,r)=>o(r),blue,2.2);
  plot((f,p)=>m(p),rust,2.2);
  marker(g,phase,[[o(phot(v.phase,D.obs)),blue],[v.mean+v.dm,rust]]);
  g=axes('difference',.8);
  const r=phot(v.phase,D.obs);
  plot((f,p,r)=>-1000*(o(r)-r[0]),blue,2.2);
  plot((f,p)=>-1000*(m(p)-p[0]),rust,2.2);
  marker(g,phase,[[-1000*(o(r)-r[0]),blue],[-1000*v.dm,rust]]);
  g=axes('motion',.8,true);
  plot(f=>695.7*(f[5]*v.A-f[6]*v.B),rust,2.2);
  plot(f=>695.7*(f[7]*v.A-f[8]*v.B),blue,2.2);
  marker(g,phase,[[695.7*v.u,rust],[695.7*v.h,blue]]);
}

let pulses, observedCycle, modelCycle, projection;
function drawCycle(id,data,b,col) {
  let g=plotCache.get(id);
  if(!g){
    g=axes(id,data.B);
    const mapped=arr=>arr.map(([x,y])=>[g.xs(x),g.ys(y)]);
    if(!$('envelope').checked){
      c.globalAlpha=.74;
      path(mapped(data.points),col,g.W>600?1.1:.9);
      c.globalAlpha=1;
    }
    for(const points of [data.bright,data.faint]){
      const xy=mapped(points);
      path(xy,ink,1.5);
      for(const [x,y] of xy)circle(x,y,g.W>600?2.1:1.45,ink);
    }
    g.back=document.createElement('canvas');
    g.back.width=g.canvas.width;g.back.height=g.canvas.height;
    g.back.getContext('2d').drawImage(g.canvas,0,0);
    plotCache.set(id,g);
  }
  c=g.canvas.getContext('2d');
  c.setTransform(1,0,0,1,0,0);
  c.drawImage(g.back,0,0);
  c.setTransform(g.ratio,0,0,g.ratio,0,0);
  const t=data.B*b;
  marker(g,t,blazhkoOnly()||$('envelope').checked?[]:[[data.at(t),col]]);
}
function paint() {
  const inc=+$('inc').value;
  const v=state(day,inc);
  if(v.C!==projection) {
    modelCycle=cycle(D.light,D.period,D.beat,v.C);
    projection=v.C;
    plotCache.delete('modeled');
  }
  const figure=document.querySelector('.disks').getBoundingClientRect();
  const showSurface=figure.bottom>=0 && figure.top<=innerHeight;
  if(showSurface||!active) disks(v);
  pulsePanels(v);
  drawCycle('observed',observedCycle,v.beat,blue);
  drawCycle('modeled',modelCycle,v.beat,rust);
  $('dayread').textContent=(blazhkoOnly()?v.beat:day).toFixed(3);
  $('fixedRead').textContent=v.phase.toFixed(3);
  $('days').value=blazhkoOnly()?v.beat:day;
  $('phase').textContent=v.phase.toFixed(3);
  $('beat').textContent=v.beat.toFixed(3);
  $('angle').textContent=inc.toFixed(1)+'°';
  $('signal').textContent=(v.C<0?'−':'')+abs(100*v.C).toFixed(1)+'%';
  $('obsTimes').textContent=(D.obsBeat*v.beat).toFixed(2)+' / '+D.obsBeat.toFixed(3)+' d';
  $('modTimes').textContent=day.toFixed(2)+' / '+D.beat.toFixed(3)+' d';
}
function choose(key) {
  const fraction=day/D.beat;
  D=series[key];
  day=fraction*D.beat;
  info=setReference(key);
  const {name,band,model,orders,partner,ogle}=info;
  const isV=band==='V';
  const passband=band==='Kepler'?band:band+'-band';
  $('band').textContent=passband;
  $('pulseTitle').textContent=passband+' light curve';
  for(const el of document.querySelectorAll('.ref')) el.textContent=name;
  for(const el of document.querySelectorAll('.modelName')) el.textContent='Model '+model;
  $('days').max=blazhkoOnly()?1:D.beat;
  $('scale').textContent=(100*D.amplitude).toFixed(2)+'%';
  $('drift').textContent=(360*D.period/D.beat).toFixed(3);
  $('beatPeriod').textContent=D.beat.toFixed(3);
  $('period').textContent=D.period.toFixed(6);
  $('modeDescription').textContent='For the '+name+' comparison, the main low-frequency component has orders '+orders+' and the coupled high-frequency component has orders '+partner+'.';
  $('photometry').textContent='The radial model uses 100 pulsation harmonics. '+(ogle?
    'We fit the dipole brightening with '+D.modelOrder+' harmonics in pulsation phase. The OGLE fit uses '+D.order+' harmonics for the modulation. ':
    isV?'':'The Kepler calculation averages each exposure over 29.4 minutes. ')+
    'The surface uses all '+D.fields.length+' profiles in cycle '+info.cycle+'.';
  $('calibrationNote').textContent=ogle?'The dipole brightening uses '+D.modelOrder+' harmonics. The surface shows all '+D.fields.length+' profiles.':'';
  $('comparison').textContent=name+' pulsates every '+D.obsPeriod.toFixed(5)+' d and the model every '+D.period.toFixed(5)+' d. We scale the pole-on dipole to the '+D.target.toFixed(2)+' mmag first Fourier semiamplitude of maximum light in '+name+'. The upper curve is a Fourier reconstruction. Changing the inclination affects only the model.';
  if(ogle) {
    const r=Math.max(...D.fields.map(f=>Math.hypot(f[5],f[6])));
    const h=Math.max(...D.fields.map(f=>Math.hypot(f[7],f[8])));
    sectionGain=Math.min(40,Math.max(1,Math.floor(1.35/Math.max(r,h))));
    spanPercent=Math.ceil(1000*r/D.meanRadius)/10;
    temperatureSpan=Math.ceil(D.amplitude*100)/100;
    tMin=100*Math.floor(Math.min(...D.fields.map(f=>f[2]*(1-Math.hypot(f[3],f[4]))))/100);
    tRange=300*Math.ceil((Math.max(...D.fields.map(f=>f[2]*(1+Math.hypot(f[3],f[4]))))-tMin)/300);
    const lim=Math.max(r,h)*695.7;
    const step=lim>30?20:lim>15?10:5;
    motionLimit=[step*Math.ceil(1.08*lim/step),step];
    residualLimit=D.ng===197?[32,10]:[105,40];
  }else{
    sectionGain=isV?15:40;
    spanPercent=isV?1.25:.5;
    temperatureSpan=isV?.12:.05;
    tMin=isV?5700:5800;
    tRange=isV?2700:2100;
    motionLimit=isV?[60,20]:[25,10];
    residualLimit=isV?[340,100]:[100,40];
  }
  $('factor').textContent='Dipole displacement ×'+sectionGain;
  configureMap();
  pulses=samples.map(x=>[x,sample(x),phot(x),phot(x,D.obs)]);
  observedCycle=cycle(D.obs,D.obsPeriod,D.obsBeat,1);
  projection=null;
  plotCache.clear();
  paint();
}
function setTheme(){
  syncLinks();
  const mode=$('theme').value;
  document.documentElement.toggleAttribute('data-dark',mode==='dark'||(mode==='auto'&&systemDark.matches));
  const css=getComputedStyle(document.documentElement);
  [ink,gray,rust,blue,line,paper,fill,soft]=['ink','muted','rust','blue','line','paper','fill','soft']
    .map(name=>css.getPropertyValue('--'+name).trim());
  plotCache.clear();
  if(pulses)paint();
}
function animate(now){
  if(!active)return;
  if(now-last<1000/40 && last){scheduled=requestAnimationFrame(animate);return}
  const rate=blazhkoOnly()?D.beat/9:D.period/secondsPerPulse;
  if(last)day+=max(0,now-last)/1000*rate*+$('speed').value;
  if(day>=D.beat)day%=D.beat;
  last=now;
  paint();
  scheduled=requestAnimationFrame(animate);
}
function play(on){
  cancelAnimationFrame(scheduled);
  active=on;
  last=0;
  $('go').textContent=active?'Pause':'Play';
  if(active)scheduled=requestAnimationFrame(animate);
}
function seek(t){play(false);day=clamp(0,D.beat,t);paint()}
$('days').oninput=()=>seek(+$('days').value*(blazhkoOnly()?D.beat:1));
$('go').onclick=()=>play(!active);
function showClock(){
  const fixed=blazhkoOnly();
  document.querySelector('.playback .pair').hidden=fixed;
  document.querySelector('.playback .hold').hidden=!fixed;
  $('days').max=fixed?1:D.beat;
  $('clockLabel').textContent=fixed?'Blazhko phase':'Model day';
  $('days').setAttribute('aria-label',$('clockLabel').textContent);
  last=0;
}
$('timescale').onchange=()=>{
  if(blazhkoOnly()){
    $('fixedPulse').value=frac(day/D.period);
  }else{
    // Return to the nearest physical pulse with the selected phase.
    const phase=+$('fixedPulse').value;
    const n=clamp(0,floor(D.beat/D.period-phase),round(day/D.period-phase));
    day=(n+phase)*D.period;
  }
  showClock();
  paint();
};
$('fixedPulse').oninput=paint;
$('reset').onclick=()=>{
  day=0;
  $('timescale').value='linked';
  $('speed').value='1';
  $('inc').value=60;
  $('field').value='percent';
  $('gain').value='1';
  $('mesh').checked=true;
  $('envelope').checked=false;
  showClock();
  choose(selectedStar);
};
$('prev').onclick=()=>seek(day-D.period<0?day+floor((D.beat-day)/D.period)*D.period:day-D.period);
$('next').onclick=()=>seek(day+D.period>D.beat?day-floor(day/D.period)*D.period:day+D.period);
for(const [id,i] of [['pole',0],['edge',90],['far',180]])$(id).onclick=()=>{$('inc').value=i;syncLinks();paint()};
for(const id of ['gain','mesh'])$(id).oninput=paint;
$('inc').oninput=()=>{syncLinks();paint()};
for(const key of starKeys)$(key).onclick=()=>choose(key);
$('field').onchange=()=>{configureMap();paint()};
$('theme').onchange=setTheme;
systemDark.addEventListener('change',setTheme);
window.addEventListener('pageshow', event => { if (event.persisted) setTheme(); });
$('envelope').onchange=()=>{plotCache.clear();paint()};
for (const id of ['observed','modeled']){
  const el=$(id);
  const move=e=>{
    const g=plotCache.get(id);
    if(g) seek(D.beat*(e.clientX-el.getBoundingClientRect().left-g.X)/g.W);
  };
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)};
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)};
}
for(const btn of document.querySelectorAll('.movie')){
  btn.onclick=()=>{
    const on=btn.classList.toggle('playing');
    const image=btn.querySelector('img');
    image.src='figures/'+btn.dataset.file+(on?'.gif':'.png')+new URL(image.src).search;
    btn.querySelector('span').textContent=on?'■ Stop':'▶ Play';
    btn.setAttribute('aria-label',(on?'Stop':'Play')+btn.getAttribute('aria-label').slice(4));
  };
}
addEventListener('keydown',e=>{
  if(/^(INPUT|SELECT|BUTTON|A)$/.test(e.target.tagName))return;
  if(e.code==='Space'){e.preventDefault();play(!active)}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(day+(e.key==='ArrowRight'?1:-1)*D.period/144)}
});
addEventListener('resize',()=>{plotCache.clear();paint()});
document.addEventListener('visibilitychange',()=>{last=0});
new IntersectionObserver(entries=>{
  if(entries[0].isIntersecting)paint();
}).observe(document.querySelector('.disks'));
initSettings();
viewSession.remember(['inc','field','gain','mesh','envelope','timescale','fixedPulse','speed',
  'spectrumStar','spectrumHarmonic'],()=>({star:selectedStar, day, playing:active}));
showClock();
setTheme();
choose(initialStar);
if(viewSession.saved)seek(viewSession.saved.day);
play(viewSession.autoplay);
