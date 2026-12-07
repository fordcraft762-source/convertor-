/* ===== Настройки интерфейса ===== */
const THEMES={violet:['Фиалка','#120d1a','#1c1428','#f3ecff','#a898c2','#c58bff','#8a5cf0','#1a0f2a'],
rose:['Роза','#1a0d14','#281420','#ffeef5','#c69aae','#ff8fb8','#ff5c93','#2a0f1a'],
ocean:['Океан','#0a141c','#122230','#eaf6ff','#92b0c4','#6cc4ff','#3b8cf0','#07202f'],
mint:['Мята','#0a1712','#12261d','#e9fff4','#8dbba6','#7ee8b0','#3fc48a','#072a1a'],
sunset:['Закат','#1a110a','#2a1b10','#fff2e6','#c4a58c','#ffad66','#ff7a3d','#2a1405'],
amoled:['AMOLED','#000000','#0c0c10','#f3ecff','#9a90b0','#c58bff','#8a5cf0','#1a0f2a'],
mono:['Моно','#141414','#1f1f1f','#f2f2f2','#9a9a9a','#e8e8e8','#bdbdbd','#111111'],
mono2:['Моно AMOLED','#000000','#0a0a0a','#ffffff','#9a9a9a','#ffffff','#cfcfcf','#000000'],
light:['Светлая','#f4f2f8','#ffffff','#1c1626','#6c6580','#7a3fb8','#b25be8','#ffffff']};
const mq=q=>window.matchMedia&&matchMedia(q).matches;
const DEF={theme:mq('(prefers-color-scheme: light)')?'light':'violet',glass:'liquid',refract:true,snow:!mq('(prefers-reduced-motion: reduce)'),snowAmt:'high',anim:!mq('(prefers-reduced-motion: reduce)')};
const KEY='mp3ogg-settings';
let S={...DEF};
try{S={...DEF,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};

const cv=document.createElement('canvas');cv.id='snow';document.body.appendChild(cv);
const cx=cv.getContext('2d');let flakes=[],raf=0,snowActive=false;
function stopSnow(){snowActive=false;if(raf){cancelAnimationFrame(raf);raf=0}}
function snow(){
  stopSnow();
  if(!S.snow){if(cv.width||cv.height){cx.clearRect(0,0,cv.width,cv.height);cv.width=0;cv.height=0}return}
  const w=innerWidth,h=innerHeight;
  if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;
  const n={low:40,mid:90,high:170}[S.snowAmt]||90;
  flakes=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*2.6,v:.4+Math.random()*1.1,d:Math.random()*6}));
  const col=S.theme==='light'?'rgba(120,140,210,.75)':'rgba(255,255,255,.85)';
  let last=performance.now();
  snowActive=true;
  function tick(now){
    if(!snowActive)return;
    if(document.hidden){last=now;raf=requestAnimationFrame(tick);return}
    const dt=Math.min(2.5,(now-last)/16.667);last=now;
    const cw=cv.width,ch=cv.height;
    cx.clearRect(0,0,cw,ch);cx.fillStyle=col;
    for(let i=0;i<flakes.length;i++){
      const f=flakes[i];
      f.y+=f.v*dt;f.x+=Math.sin(f.y/35+f.d)*.45*dt;
      if(f.y>ch+5){f.y=-5;f.x=Math.random()*cw}
      cx.beginPath();cx.arc(f.x,f.y,f.r,0,6.283);cx.fill();
    }
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.snow&&!snowActive)snow()});

function apply(){
  const t=THEMES[S.theme]||THEMES.violet,r=document.documentElement;
  ['bg','card','text','muted','accent','accent2','on'].forEach((k,i)=>r.style.setProperty('--'+k,t[i+1]));
  r.style.colorScheme=S.theme==='light'?'light':'dark';
  r.dataset.glass=S.glass;
  document.body.classList.toggle('noanim',!S.anim);r.dataset.anim=S.anim?'on':'off';
  document.querySelectorAll('#themes button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.theme));
  document.querySelectorAll('.opts').forEach(o=>o.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===String(S[o.dataset.k]))));
  $('snowOn').checked=S.snow;$('animOn').checked=S.anim;
  $('snowO').style.opacity=S.snow?1:.45;$('refOn').checked=S.refract;$('refRow').style.opacity=S.glass==='liquid'?1:.45;
  scheduleLgScan();
}
function opts(id,key,list){
  const el=$(id);el.dataset.k=key;
  list.forEach(([v,l])=>{const b=document.createElement('button');b.type='button';b.textContent=l;b.dataset.v=v;b.onclick=()=>{S[key]=v;persist();apply();if(key.startsWith('snow'))snow()};el.appendChild(b)});
}
Object.entries(THEMES).forEach(([id,t])=>{
  const b=document.createElement('button');b.type='button';b.dataset.v=id;
  b.innerHTML='<i style="background:linear-gradient(135deg,'+t[2]+' 50%,'+t[5]+' 50%)"></i><span>'+t[0]+'</span>';
  b.onclick=()=>{S.theme=id;persist();apply();if(S.snow)snow()};$('themes').appendChild(b);
});
opts('glassO','glass',[['none','Без размытия'],['blur','Размытие'],['frost','Матовое'],['liquid','Liquid Glass']]);
opts('snowO','snowAmt',[['low','Мало'],['mid','Средне'],['high','Много']]);
$('snowOn').onchange=e=>{S.snow=e.target.checked;persist();apply();snow()};
$('animOn').onchange=e=>{S.anim=e.target.checked;persist();apply()};
$('reset').onclick=()=>{S={...DEF};persist();apply();snow()};
const ov=$('ov'),openS=()=>{ov.classList.remove('closing');ov.hidden=false},closeS=()=>{if(ov.hidden||ov.classList.contains('closing'))return;ov.classList.add('closing');setTimeout(()=>{ov.hidden=true;ov.classList.remove('closing')},S.anim?400:0)};
$('gear').onclick=openS;$('x').onclick=closeS;
ov.addEventListener('click',e=>{if(e.target===ov)closeS()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeS()});
let rTimer=0;
addEventListener('resize',()=>{if(!S.snow)return;clearTimeout(rTimer);rTimer=setTimeout(snow,150)});

const CHR=/Chrome\//.test(navigator.userAgent);
const NS='http://www.w3.org/2000/svg',SC=38;
const svgRoot=document.createElementNS(NS,'svg');svgRoot.setAttribute('width','0');svgRoot.setAttribute('height','0');svgRoot.style.cssText='position:fixed;left:-9999px;top:-9999px;pointer-events:none;opacity:0';
const defs=document.createElementNS(NS,'defs');svgRoot.appendChild(defs);document.body.appendChild(svgRoot);
const LG=new Map();const mapCache=new Map();let lgN=0,lgRaf=0;
const pendingBuild=new Set();

function dispMap(w,h,r,b){
  const key=w+'x'+h+'r'+Math.round(r)+'b'+Math.round(b);
  if(mapCache.has(key))return mapCache.get(key);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data,hw=w*.5,hh=h*.5,rr=Math.max(0,r),bb=Math.max(1,b);
  for(let y=0;y<h;y++){
    const py=y+.5-hh,qy=Math.abs(py)-(hh-rr),oy=Math.max(qy,0);
    for(let x=0;x<w;x++){
      const px=x+.5-hw,qx=Math.abs(px)-(hw-rr),ox=Math.max(qx,0);
      const len=Math.hypot(ox,oy),dep=-(len+Math.min(Math.max(qx,qy),0)-rr);
      let nx=0,ny=0;
      if(qx>0&&qy>0){const inv=len>1e-5?1/len:0;nx=Math.sign(px)*ox*inv;ny=Math.sign(py)*oy*inv}
      else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
      const t=(dep<0||dep>=bb)?0:Math.pow(1-dep/bb,1.45),idx=(y*w+x)*4;
      d[idx]=128-127*nx*t;d[idx+1]=128-127*ny*t;d[idx+2]=128;d[idx+3]=255;
    }
  }
  g.putImageData(im,0,0);
  const url=c.toDataURL();
  if(mapCache.size>48)mapCache.clear();
  mapCache.set(key,url);
  return url;
}

function flushBuild(){
  lgRaf=0;
  pendingBuild.forEach(el=>{
    const rec=LG.get(el);if(!rec||!el.isConnected)return;
    const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);
    if(w<4||h<4||(rec.w===w&&rec.h===h))return;
    rec.w=w;rec.h=h;
    const cs=getComputedStyle(el).borderTopLeftRadius;
    let rad=cs.includes('%')?Math.min(w,h)*.5:(parseFloat(cs)||0);rad=Math.min(rad,w*.5,h*.5);
    const b=Math.max(8,Math.min(36,Math.min(w,h)/1.85));
    const href=dispMap(w,h,rad,b);
    rec.f.setAttribute('x','0');rec.f.setAttribute('y','0');rec.f.setAttribute('width',w);rec.f.setAttribute('height',h);
    rec.f.innerHTML='<feImage href="'+href+'" x="0" y="0" width="'+w+'" height="'+h+'" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="'+SC+'" xChannelSelector="R" yChannelSelector="G"/>';
    const v='url(#'+rec.id+') blur(14px) saturate(185%) brightness(1.06)';
    el.style.backdropFilter=v;el.style.webkitBackdropFilter=v;
  });
  pendingBuild.clear();
}

function lgBuild(el){
  if(!LG.has(el))return;
  pendingBuild.add(el);
  if(!lgRaf)lgRaf=requestAnimationFrame(flushBuild);
}

const RO=new ResizeObserver(es=>{for(let i=0;i<es.length;i++)lgBuild(es[i].target)});

function lgScan(){
  const on=S.glass==='liquid'&&S.refract&&CHR;
  for(const [el,rec] of LG.entries()){
    if(!el.isConnected||!on){
      RO.unobserve(el);pendingBuild.delete(el);rec.f.remove();LG.delete(el);
      if(el.isConnected){el.style.backdropFilter='';el.style.webkitBackdropFilter=''}
    }
  }
  if(!on)return;
  const els=document.querySelectorAll('.g');
  for(let i=0;i<els.length;i++){
    const el=els[i];
    if(!LG.has(el)){
      const f=document.createElementNS(NS,'filter'),id='lg'+(++lgN);
      f.setAttribute('id',id);f.setAttribute('filterUnits','userSpaceOnUse');f.setAttribute('color-interpolation-filters','sRGB');
      defs.appendChild(f);LG.set(el,{id,f,w:0,h:0});RO.observe(el);lgBuild(el);
    }
  }
}

let scanRaf=0;
function scheduleLgScan(){
  if(scanRaf)return;
  scanRaf=requestAnimationFrame(()=>{scanRaf=0;lgScan()});
}

new MutationObserver(scheduleLgScan).observe($('list'),{childList:true});
$('refOn').onchange=e=>{S.refract=e.target.checked;persist();apply()};
apply();snow();

let dPrompt=null;
const standalone=mq('(display-mode: standalone)')||navigator.standalone;
if(!standalone)$('install').style.display='';
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dPrompt=e});
addEventListener('appinstalled',()=>{$('install').style.display='none';$('ihint').style.display='none'});
$('install').onclick=async()=>{
  const h=$('ihint');
  if(dPrompt){dPrompt.prompt();try{await dPrompt.userChoice}catch(e){}dPrompt=null;return}
  h.textContent=/Android/i.test(navigator.userAgent)
    ?'Откройте меню браузера ⋮ и выберите «Установить приложение» (или «Добавить на главный экран»).'
    :'В Chrome нажмите значок установки в адресной строке или меню ⋮ → «Установить Аудиоконвертер». В Edge: меню ⋯ → «Приложения» → «Установить этот сайт как приложение».';
  h.style.display='block';
};
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
