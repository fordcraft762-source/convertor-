/* ui: очередь, выбор формата, настройки экспорта, «Улучшение звука», запуск, ZIP */
(()=>{
const $=id=>document.getElementById(id),el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const crcT=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
const crc32=b=>{let c=~0;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return(~c)>>>0};
const fmtSize=n=>n<1024?n+' Б':n<1048576?(n/1024).toFixed(1)+' КБ':(n/1048576).toFixed(2)+' МБ';
const fmtDur=s=>s?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'—';
/* ---------- сохранённые настройки ---------- */
const LS={get(k,d){try{return{...d,...JSON.parse(localStorage.getItem(k)||'{}')}}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const XD={fmt:'mp3',kbps:192,vbr:false,quality:'std',sr:'',bits:16,ch:'',meta:'keep',cat:'pop'},FXD={dc:0,nr:0,nrAmt:.5,eq:0,bands:[0,0,0,0,0],bass:0,bassDb:6,treble:0,trebleDb:4,comp:0,compTh:-20,compRatio:3,compAtt:10,compRel:150,compMk:0,norm:'none',normPeak:-1,normLufs:-14,bal:0,balVal:0,lim:0,limCeil:-1,limRel:80,fade:0,fadeIn:2,fadeOut:3};
let X=LS.get('ac-export',XD),FX=LS.get('ac-fx',FXD);if(!Array.isArray(FX.bands))FX.bands=[0,0,0,0,0];
const saveX=()=>LS.set('ac-export',X),saveFX=()=>LS.set('ac-fx',FX);
const hasNative=typeof AudioEncoder!=='undefined',NATIVE_IN=['mp3','wav','flac','ogg','oga','opus','m4a','aac','webm','weba'];
/* ---------- форматы ---------- */
const CATS={pop:['Популярные',['mp3','ogg','wav','flac','m4a','opus']],lossless:['Без потерь',['flac','wav','aiff','alac','caf','ape','wv']],lossy:['Сжатые',['mp3','ogg','opus','webm','aac','m4a','ac3','wma','amr']],music:['Для музыки',['mp3','flac','m4a','alac','ogg','aac']],mobile:['Для мобильных',['m4a','aac','mp3','opus','ogg','amr']],pro:['Профессиональные',['wav','aiff','caf','flac','alac','ac3']]};
const INFO={mp3:['хорошее от 192 кбит/с','работает везде','музыка и универсальная отдача'],ogg:['очень хорошее (Opus)','браузеры, Android, плееры','музыка и речь, компактно'],opus:['лучшее на малых битрейтах','современные плееры, мессенджеры','речь, потоковое аудио'],webm:['как Opus','браузеры','веб-проекты'],flac:['без потерь','почти везде, не в старых плеерах','архив, коллекция'],wav:['без сжатия','везде','студия, монтаж'],aiff:['без сжатия','Apple, DAW','студия, macOS'],caf:['без сжатия','Apple (iOS, macOS)','системные звуки Apple'],aac:['хорошее','мобильные, стриминг','мобильные устройства'],m4a:['хорошее (AAC)','Apple, Android, большинство плееров','музыка на телефоне'],alac:['без потерь','Apple, iTunes','архив для техники Apple'],ac3:['среднее','ТВ, домашний кинотеатр','видео, объёмный звук'],wma:['среднее','Windows, старые плееры','Windows-экосистема'],amr:['речь','телефония','голосовые заметки'],ape:['без потерь','редкие плееры','архивы'],wv:['без потерь','редкие плееры','архивы']};
function avail(f){const F=FORMATS[f];if(F.engine==='none')return{s:'none',t:'Не поддерживается: '+F.note};
  if(F.engine==='ffmpeg'||(['ogg','opus','webm'].includes(f)&&!hasNative)){return FF.supported()?{s:'ff',t:'Требуется FFmpeg (загрузится один раз, около 30 МБ, нужен интернет)'}:{s:'none',t:'Формат не поддерживается текущим устройством: нет WebAssembly'}}
  return{s:'ok',t:f==='mp3'?'Доступно в браузере (кодировщик подгружается при первом использовании)':'Доступно в браузере'}}
const kind=f=>FORMATS[f].kind;
/* ---------- очередь ---------- */
const Q=[];let nid=0,running=false,ctl=null;
let sharedDecodeCtx=null;
function getDecodeCtx(sr){
  if(sr){const c=new(window.AudioContext||window.webkitAudioContext)({sampleRate:sr});return{ctx:c,owned:true}}
  if(!sharedDecodeCtx)sharedDecodeCtx=new(window.AudioContext||window.webkitAudioContext)();
  return{ctx:sharedDecodeCtx,owned:false}
}
const BASEOPT=()=>({kbps:+X.kbps,vbr:X.vbr,quality:X.quality,bits:+X.bits});
function baseName(n){return n.replace(/\.[^.]+$/,'')||'audio'}
const srcExt=n=>((n.match(/\.([^.]+)$/)||[,''])[1]||'').toLowerCase();
async function addFiles(list){
  for(let i=0;i<list.length;i++){
    const file=list[i];
    if(!/^audio\//.test(file.type)&&!/\.(mp3|wav|flac|ogg|oga|opus|m4a|aac|webm|weba|mp4|aiff?|caf|wma|ac3|amr|ape|wv|mka)$/i.test(file.name)){toast('Пропущен: '+file.name+' (не аудио)',1);continue}
    if(file.size>2e9){toast(file.name+': больше 2 ГБ, для браузера слишком много',1);continue}
    const it={id:++nid,file,ext:srcExt(file.name),target:X.fmt,st:'wait',p:0,url:null,res:null,tags:{},probe:{fmt:'…'},dur:0};
    Q.push(it);render(it);
    (async()=>{const head=new Uint8Array(await file.slice(0,file.size<2e7?file.size:1<<20).arrayBuffer());it.probe=PROBE.run(head,it.ext)||{fmt:it.ext.toUpperCase()};it.tags=TAGS.clean(TAGS.read(head));it.dur=await PROBE.duration(file);
      if(!it.probe.br&&it.dur&&it.probe.lossy)it.probe.br=Math.round(file.size*8/it.dur/1000);updMeta(it);updWarn()})()}
  sync()}
function render(it){
  const d=el('div','item g');d.id='q'+it.id;
  d.innerHTML=`<div class="ic">🎵</div><div class="mid"><div class="name">${esc(it.file.name)}</div><div class="meta"></div><div class="tagl hint"></div><div class="bar"><i></i></div></div><select class="tg" aria-label="Формат для файла"></select><span class="st">ожидает</span><button class="rm" aria-label="Убрать из очереди">✕</button><div class="acts"></div><div class="tform" hidden></div>`;
  d.querySelector('.rm').onclick=()=>remove(it);
  const sel=d.querySelector('.tg');sel.onchange=()=>{it.target=sel.value;it.manual=1;updWarn();updInfo()};
  $('list').appendChild(d);it.el=d;updMeta(it);fillSel(it)}
function fillSel(it){const s=it.el.querySelector('.tg');s.innerHTML='';for(const f in FORMATS){if(FORMATS[f].engine==='none')continue;const o=el('option',null,FORMATS[f].label+(avail(f).s==='ff'?' · FFmpeg':''));o.value=f;s.appendChild(o)}s.value=it.target}
function updMeta(it){if(!it.el)return;const p=it.probe,b=[p.fmt,fmtSize(it.file.size),fmtDur(it.dur)];if(p.br)b.push(Math.round(p.br)+' кбит/с'+(p.lossy&&!p.sr?'':''));if(p.sr)b.push((p.sr/1000).toString().replace('.',',')+' кГц');if(p.ch)b.push(p.ch===1?'моно':p.ch===2?'стерео':p.ch+' кан.');if(p.bits)b.push(p.bits+' бит');
  it.el.querySelector('.meta').textContent=b.join(' · ');const T=it.tags,tl=[T.artist,T.title].filter(Boolean).join(' — ')+(T.album?' · '+T.album:'')+(T.date?' · '+T.date:'');
  const tg=it.el.querySelector('.tagl');tg.innerHTML=tl?'🏷 '+esc(tl)+' <button class="lnk">изменить теги</button>':'<button class="lnk">добавить теги</button>';tg.querySelector('.lnk').onclick=()=>tagForm(it)}
function tagForm(it){const f=it.el.querySelector('.tform');f.hidden=!f.hidden;if(f.hidden)return;const L={title:'Название',artist:'Исполнитель',album:'Альбом',date:'Год',track:'Трек №',genre:'Жанр',comment:'Комментарий'};
  f.innerHTML=TAGS.K.map(k=>`<label>${L[k]}<input data-k="${k}" value="${esc(it.tags[k]||'')}"></label>`).join('');f.querySelectorAll('input').forEach(i=>i.oninput=()=>{if(i.value)it.tags[i.dataset.k]=i.value;else delete it.tags[i.dataset.k]})}
function remove(it){if(running&&it.st==='run')return;revoke(it);const i=Q.indexOf(it);if(i>=0)Q.splice(i,1);it.el&&it.el.remove();sync()}
function revoke(it){if(it.url){URL.revokeObjectURL(it.url);it.url=null}if(it.ourl){URL.revokeObjectURL(it.ourl);it.ourl=null}it.res=null;if(it.a1){it.a1.pause();it.a1.src='';it.a1=null}if(it.a2){it.a2.pause();it.a2.src='';it.a2=null}}
function sync(){const n=Q.length;$('go').disabled=!n||running;$('clr').hidden=!n;$('retry').hidden=!Q.some(i=>i.st==='err');$('save').hidden=!Q.some(i=>i.st==='ok');$('cnt').textContent=n?`Файлов в очереди: ${n}`:'';updInfo()}
/* ---------- выбор формата ---------- */
function renderCats(){const c=$('cats');c.innerHTML='';for(const k in CATS){const b=el('button','chip'+(X.cat===k?' on':''),CATS[k][0]);b.onclick=()=>{X.cat=k;saveX();renderCats();renderFmt()};c.appendChild(b)}}
function renderFmt(){const q=$('fq').value.trim().toLowerCase(),g=$('fmtSeg');g.innerHTML='';const list=q?Object.keys(FORMATS).filter(f=>(f+FORMATS[f].label).toLowerCase().includes(q)):CATS[X.cat][1];
  if(!list.length)g.innerHTML='<p class="hint">Формат не найден</p>';
  for(const f of list){const a=avail(f),l=el('label',a.s==='none'?'dis':'');l.innerHTML=`<input type="radio" name="fmt" value="${f}" ${f===X.fmt?'checked':''} ${a.s==='none'?'disabled':''}><span>${FORMATS[f].label}<small>${a.s==='ok'?'в браузере':a.s==='ff'?'FFmpeg':'недоступно'}</small></span>`;
    l.querySelector('input').onchange=()=>{X.fmt=f;saveX();Q.forEach(it=>{if(!it.manual){it.target=f;it.el&&(it.el.querySelector('.tg').value=f)}});opts();updInfo()};g.appendChild(l)}}
function estimate(f){const dur=Q.reduce((a,i)=>a+(i.dur||0),0)||180,F=FORMATS[f],k=+X.kbps,sr=+X.sr||44100,ch=+X.ch||2,pcm=sr*ch*(F.kind==='pcm'?(+X.bits===32?4:+X.bits/8):2)*dur;
  const b=F.kind==='lossy'?k*1000/8*dur:F.kind==='lossless'?sr*ch*2*dur*.6:pcm;return fmtSize(Math.round(b))+(Q.length?` на ${Q.length} ${Q.length===1?'файл':'файла(ов)'}`:' на 3 минуты')}
function updInfo(){const f=X.fmt,a=avail(f),i=INFO[f]||['','',''],box=$('finfo');
  box.innerHTML=`<div class="fi-h"><b>${FORMATS[f].label}</b><span class="badge ${a.s}">${a.s==='ok'?'Доступно в браузере':a.s==='ff'?'Требуется FFmpeg':'Не поддерживается'}</span></div><div class="fi-g"><div><small>Размер</small>${estimate(f)}</div><div><small>Качество</small>${i[0]}</div><div><small>Совместимость</small>${i[1]}</div><div><small>Назначение</small>${i[2]}</div></div><p class="hint">${esc(a.t)}</p>`;updWarn()}
function updWarn(){const w=[];for(let i=0;i<Q.length;i++){const it=Q[i],T=it.target,Fk=kind(T),p=it.probe;if(p.lossy&&p.br){const tb=+X.kbps;if(Fk==='lossy'&&tb>p.br*1.05)w.push(`${it.file.name}: источник сжат (≈${Math.round(p.br)} кбит/с). Повышение битрейта до ${tb} не вернёт потерянные детали, файл станет больше без выигрыша в качестве.`);else if(Fk!=='lossy')w.push(`${it.file.name}: источник уже сжат с потерями. ${FORMATS[T].label} сохранит звук как есть, но не улучшит его.`);else if(Fk==='lossy'&&T!==it.ext)w.push(`${it.file.name}: повторное сжатие с потерями слегка ухудшает звук.`)}}
  const b=$('warnq');b.hidden=!w.length;b.innerHTML=w.slice(0,4).map(x=>'⚠ '+esc(x)).join('<br>')}
/* ---------- настройки экспорта (скрываем неприменимое) ---------- */
function opts(){const f=X.fmt,F=FORMATS[f],lossy=F.kind==='lossy',pcm=F.kind==='pcm',opf=['ogg','opus','webm'].includes(f);
  $('o-kbps').hidden=!lossy;$('o-vbr').hidden=!(lossy&&opf);$('o-bits').hidden=!pcm;$('o-meta').hidden=['webm','aac','ac3','wma','amr'].includes(f);
  const bs=$('bitsSel');bs.innerHTML=(f==='aiff'?[8,16,24,32]:[8,16,24,32]).map(b=>`<option value="${b}">${b} бит${b===32&&f!=='aiff'?' (float)':''}</option>`).join('');if(![8,16,24,32].includes(+X.bits))X.bits=16;bs.value=X.bits;
  if(f==='flac')$('o-bits').hidden=true;
  $('o-note').textContent=f==='flac'?'FLAC кодируется в 16 бит.':f==='caf'&&+X.bits===8?'':''}
const bind=(id,k,num)=>{const e=$(id);e.value=X[k];e.onchange=()=>{X[k]=e.value;saveX();updInfo();updWarn()}};
function seg(id,key,vals){const c=$(id);c.innerHTML='';vals.forEach(([v,t,s])=>{const l=el('label',null,`<input type="radio" name="${id}" value="${v}" ${String(X[key])===String(v)?'checked':''}><span>${t}<small>${s||''}</small></span>`);l.querySelector('input').onchange=()=>{X[key]=v;saveX();updInfo();updWarn()};c.appendChild(l)})}
/* ---------- «Улучшение звука» ---------- */
const FXUI=[
 {k:'dc',t:'Удалить постоянную составляющую (DC offset)',h:'Убирает смещение нуля, которое съедаёт запас по громкости.'},
 {k:'nr',t:'Шумоподавление',h:'Работает, если в записи есть паузы с одним шумом: по ним строится профиль шума.',p:[['nrAmt','Сила',0,1,.05]]},
 {k:'eq',t:'Эквалайзер (5 полос)',h:'60 Гц, 230 Гц, 910 Гц, 3,6 кГц, 14 кГц, до ±12 дБ.',bands:1},
 {k:'bass',t:'Усиление басов',p:[['bassDb','дБ',-12,12,1]]},{k:'treble',t:'Усиление верхов',p:[['trebleDb','дБ',-12,12,1]]},
 {k:'comp',t:'Компрессор динамики',p:[['compTh','Порог, дБ',-60,0,1],['compRatio','Степень',1,20,.5],['compAtt','Атака, мс',1,100,1],['compRel','Спад, мс',10,1000,10],['compMk','Усиление, дБ',0,18,.5]]},
 {k:'bal',t:'Стереобаланс',p:[['balVal','Лево ← → Право',-1,1,.05]]},
 {k:'lim',t:'Лимитер (защита от клиппинга)',h:'Не даёт пикам превысить потолок.',p:[['limCeil','Потолок, дБFS',-12,0,.5],['limRel','Спад, мс',10,500,10]]},
 {k:'fade',t:'Fade In / Fade Out',p:[['fadeIn','Вход, с',0,30,.5],['fadeOut','Выход, с',0,30,.5]]}];
function buildFx(){const b=$('fxbody');b.innerHTML='';
  const row=(k,t,h)=>{const r=el('div','fxr'),sw=el('label','sw','<input type="checkbox"><i></i>'),i=sw.querySelector('input');i.checked=!!FX[k];i.onchange=()=>{FX[k]=i.checked?1:0;saveFX()};r.append(el('div','fxt',`<b>${t}</b>${h?`<div class="hint">${h}</div>`:''}`),sw);return r};
  const num=(k,l,mn,mx,st)=>{const w=el('label','fxp',`${l}: <output></output><input type="range" min="${mn}" max="${mx}" step="${st}">`),r=w.querySelector('input'),o=w.querySelector('output');r.value=FX[k];o.textContent=FX[k];r.oninput=()=>{FX[k]=+r.value;o.textContent=r.value;saveFX()};return w};
  b.append(el('div','hint','Каждый эффект включается отдельно. Порядок обработки: DC → шум → эквалайзер → компрессор → громкость → баланс → лимитер → fade.'));
  for(const u of FXUI){const s=el('div','sec g');s.append(row(u.k,u.t,u.h));if(u.bands){const g=el('div','eqb');[60,230,910,3600,14000].forEach((f,i)=>{const w=el('label','fxp',`${f>=1000?f/1000+' кГц':f+' Гц'}: <output></output><input type="range" min="-12" max="12" step="1">`),r=w.querySelector('input'),o=w.querySelector('output');r.value=FX.bands[i];o.textContent=FX.bands[i];r.oninput=()=>{FX.bands[i]=+r.value;o.textContent=r.value;saveFX()};g.append(w)});s.append(g)}
    if(u.p)for(const p of u.p)s.append(num(...p));b.append(s)}
  const n=el('div','sec g');n.append(el('div','fxt','<b>Громкость (нормализация)</b><div class="hint">Выберите один способ. LUFS и ReplayGain измеряют воспринимаемую громкость по ITU-R BS.1770; пиковая нормализация считает только максимальный отсчёт.</div>'));
  const sel=el('select',null,'<option value="none">Выключено</option><option value="peak">Пиковая (Peak)</option><option value="lufs">LUFS (целевая громкость)</option><option value="rg">ReplayGain 2.0 (−18 LUFS)</option>');sel.value=FX.norm;sel.onchange=()=>{FX.norm=sel.value;saveFX()};n.append(sel);n.append(num('normPeak','Пик, дБFS',-12,0,.5));n.append(num('normLufs','Цель, LUFS',-30,-6,1));b.append(n)}
/* предпрослушивание: первые 30 секунд первого файла, A/B-переключение */
let PV={ctx:null,src:null,id:null,sr:0,A:null,mode:'A',t0:0,off:0};
async function pvPrepare(){const it=Q[0];if(!it)throw new Error('empty');if(PV.id===it.id&&PV.A)return;const d=await decodeFile(it,{},()=>{});const n=Math.min(d.chans[0].length,Math.round(30*d.sr));
  const A=d.chans.map(c=>c.slice(0,n));PV.id=it.id;PV.sr=d.sr;PV.A=A}
async function pvPlay(mode){try{$('pvst').textContent='Подготовка…';await pvPrepare()}catch(e){$('pvst').textContent=e.message==='empty'?'Сначала добавьте файл в очередь':'Не удалось прочитать файл';return}
  const off=PV.src&&PV.mode!==mode?Math.max(0,PV.ctx.currentTime-PV.t0+PV.off):0;pvStop();PV.mode=mode;
  let ch=PV.A.map(c=>Float32Array.from(c)),rep=[];if(mode==='B')rep=DSP.process(ch,PV.sr,FX,()=>{});
  PV.ctx=PV.ctx||new(window.AudioContext||window.webkitAudioContext)();const b=PV.ctx.createBuffer(ch.length,ch[0].length,PV.sr);ch.forEach((c,i)=>b.copyToChannel(c,i));
  const s=PV.ctx.createBufferSource();s.buffer=b;s.connect(PV.ctx.destination);PV.off=off;PV.t0=PV.ctx.currentTime;s.start(0,off);s.onended=()=>{if(PV.src===s){PV.src=null;$('pvst').textContent='Остановлено'}};PV.src=s;
  $('pvst').textContent=mode==='A'?'▶ Оригинал':'▶ Обработанное: '+(rep.join(', ')||'эффекты выключены')}
function pvStop(){if(PV.src){const s=PV.src;PV.src=null;try{s.onended=null;s.stop();s.disconnect()}catch(e){}}}
/* ---------- декодирование, обработка, запуск ---------- */
let workerOK=null,poolWorker=null;
function getPoolWorker(){
  if(poolWorker)return poolWorker;
  poolWorker=new Worker('js/worker.js');
  return poolWorker;
}
function resetPoolWorker(){
  if(poolWorker){try{poolWorker.terminate()}catch(e){}poolWorker=null}
}
async function checkWorker(){if(workerOK!==null)return workerOK;workerOK=await new Promise(r=>{try{const w=getPoolWorker(),t=setTimeout(()=>{resetPoolWorker();r(false)},1500);const onMsg=m=>{if(m.data&&m.data.type==='pong'){clearTimeout(t);w.removeEventListener('message',onMsg);r(true)}};w.addEventListener('message',onMsg);w.postMessage({type:'ping'})}catch(e){r(false)}});return workerOK}
async function decodeFile(it,c,st){
  const ab=await it.file.arrayBuffer(),sr0=it.probe.sr&&it.probe.sr>=8000&&it.probe.sr<=96000?it.probe.sr:undefined;
  if(it.dur&&it.dur*(sr0||48000)*(it.probe.ch||2)*4>1.3e9)throw new Error('toobig');
  let dec,dc=null;
  try{dc=getDecodeCtx(sr0);dec=await dc.ctx.decodeAudioData(ab.slice(0))}
  catch(e){if(dc&&dc.owned){try{dc.ctx.close()}catch(_){}}dc=null
    if(!FF.supported())throw new Error('badfile');st('FFmpeg: чтение формата…');
    let out;try{out=await FF.run(FF.decodeArgs(it.ext||'bin'),'in.'+(it.ext||'bin'),new Uint8Array(ab),'out.wav',p=>c.prog&&c.prog(p*.3),st)}
    catch(e2){throw new Error(NATIVE_IN.includes(it.ext)&&e2.message!=='cancel'?'badfile':e2.message)}
    dc=getDecodeCtx();dec=await dc.ctx.decodeAudioData(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength))}
  if(dc&&dc.owned){try{dc.ctx.close()}catch(_){}}
  return{chans:[...Array(dec.numberOfChannels)].map((_,c)=>dec.getChannelData(c).slice()),sr:dec.sampleRate,dur:dec.duration}}
async function reshape(d,o,f){let sr=+X.sr||d.sr;if(['ogg','opus','webm'].includes(f)&&hasNative)sr=48000;if(f==='mp3'&&![8000,11025,12000,16000,22050,24000,32000,44100,48000].includes(sr))sr=[48000,44100,32000,22050,16000].reduce((a,b)=>Math.abs(b-sr)<Math.abs(a-sr)?b:a);
  const ch=X.ch?+X.ch:Math.min(2,d.chans.length);if(sr===d.sr&&ch===d.chans.length)return{chans:d.chans.length>2&&!X.ch?d.chans.slice(0,2):d.chans,sr,dur:d.dur};
  const buf=new AudioBuffer({length:d.chans[0].length,numberOfChannels:d.chans.length,sampleRate:d.sr});d.chans.forEach((c,i)=>buf.copyToChannel(c,i));
  const off=new OfflineAudioContext(ch,Math.max(1,Math.ceil(d.dur*sr)),sr),s=off.createBufferSource();s.buffer=buf;s.connect(off.destination);s.start();const out=await off.startRendering();
  return{chans:[...Array(ch)].map((_,c)=>out.getChannelData(c).slice()),sr,dur:d.dur}}
async function runWorker(job,onp,c){const useW=await checkWorker();
  if(!useW){return runJob(job,m=>{if(c.cancel)throw new Error('cancel');onp(m)})}
  return new Promise((res,rej)=>{const w=getPoolWorker();c.onCancel=()=>{w.removeEventListener('message',onMsg);w.removeEventListener('error',onErr);resetPoolWorker();rej(new Error('cancel'))};
    const cleanup=()=>{w.removeEventListener('message',onMsg);w.removeEventListener('error',onErr);c.onCancel=null};
    const onMsg=m=>{const d=m.data;if(!d)return;if(d.type==='p')onp(d);else if(d.type==='done'){cleanup();res({blob:d.blob,report:d.report})}else if(d.type==='err'){cleanup();rej(new Error(d.msg))}};
    const onErr=()=>{cleanup();resetPoolWorker();rej(new Error('worker'))};
    w.addEventListener('message',onMsg);w.addEventListener('error',onErr);
    try{w.postMessage(job,job.chans.map(x=>x.buffer))}catch(err){cleanup();resetPoolWorker();runJob(job,m=>{if(c.cancel)throw new Error('cancel');onp(m)}).then(res,rej)}})}
async function convertItem(it,c){
  const f=it.target,F=FORMATS[f],o={...BASEOPT(),tags:X.meta==='keep'?it.tags:{}},st=t=>{it.el.querySelector('.st').textContent=t},setp=p=>{it.p=p;it.el.querySelector('.bar i').style.width=Math.round(p*100)+'%';tot()};
  c.prog=setp;st('чтение…');let d=await decodeFile(it,c,st);if(c.cancel)throw new Error('cancel');
  let r=await reshape(d,o,f);d=null;const anyFx=!!(FX.dc||FX.nr||FX.eq||FX.bass||FX.treble||FX.comp||FX.norm!=='none'||FX.bal||FX.lim||FX.fade);
  const out=await runWorker({chans:r.chans,sr:r.sr,fmt:f,o,fx:anyFx?{...FX}:null},m=>{st(m.label+'…');setp(.3+m.p*.6)},c);
  r.chans=null;r=null;
  let blob=out.blob;
  if(F.engine==='ffmpeg'||(['ogg','opus','webm'].includes(f)&&!hasNative)){st('FFmpeg: кодирование…');const ab=new Uint8Array(await blob.arrayBuffer()),res=await FF.run(FF.encodeArgs(f,{...o,ch:out.ch||2},out.sr||44100),'in.wav',ab,FF.outName(f),p=>setp(.6+p*.35),st);blob=new Blob([res],{type:F.mime})}
  if(c.cancel)throw new Error('cancel');
  const dur=await verify(blob,f,out.dur||it.dur);return{blob,report:out.report,dur,sr:out.sr||44100,ch:out.ch||2}}
/* проверка результата: файл должен открываться и иметь ту же длительность */
const DEC_OK=['mp3','ogg','opus','webm','flac','wav'];
async function verify(blob,f,expect){if(blob.size<64)throw new Error('empty');if(!DEC_OK.includes(f)||blob.size>1.2e8)return null;
  const dc=getDecodeCtx();
  try{const d=await dc.ctx.decodeAudioData(await blob.arrayBuffer());if(Math.abs(d.duration-expect)>.6)throw new Error('bad');return d.duration}
  catch(e){if(e.message==='bad')throw e;throw new Error('corrupt')}}
const ERR={cancel:'отменено',noenc:'нет кодека Opus: выберите другой формат',nomp3:'не загрузился кодировщик MP3: нужен интернет',noffnet:'FFmpeg не загрузился: нужен интернет',nowasm:'устройство не поддерживает WebAssembly',badfile:'файл не читается: он повреждён или формат не поддерживается браузером',toobig:'файл слишком большой для обработки в браузере (нужно больше 1,3 ГБ памяти)',corrupt:'результат не прошёл проверку (файл повреждён), конвертация не засчитана',empty:'получился пустой файл',ffmpeg:'FFmpeg не смог обработать файл',worker:'ошибка фонового обработчика'};
async function runAll(list){if(running)return;running=true;ctl={cancel:false,onCancel:null};$('go').disabled=true;$('cancel').hidden=false;$('prog').hidden=false;let okN=0,erN=0;
  for(let idx=0;idx<list.length;idx++){const it=list[idx];if(ctl.cancel){it.st='wait';it.el.querySelector('.st').textContent='отменено';continue}
    revoke(it);it.st='run';it.el.querySelector('.st').className='st';it.el.querySelector('.bar i').style.width='0';it.el.querySelector('.acts').innerHTML='';
    try{const r=await convertItem(it,ctl),F=FORMATS[it.target];it.res={blob:r.blob,name:baseName(it.file.name)+'.'+F.ext};it.url=URL.createObjectURL(r.blob);it.st='ok';okN++;
      const sv=Math.round((1-r.blob.size/it.file.size)*100),st=it.el.querySelector('.st');st.className='st ok';st.textContent='готово · '+fmtSize(r.blob.size)+(sv>0?` (−${sv}%)`:` (+${-sv}%)`);
      it.el.querySelector('.bar i').style.width='100%';const rate=r.dur?Math.round(r.blob.size*8/r.dur/1000):0;
      it.el.querySelector('.meta').textContent=[it.probe.fmt,fmtSize(it.file.size),'→',F.label,fmtSize(r.blob.size),fmtDur(r.dur||it.dur),rate?rate+' кбит/с':'',r.sr/1000+' кГц',r.ch===1?'моно':'стерео',r.dur?'проверен':'проверка не поддерживается браузером'].filter(Boolean).join(' · ')+(r.report.length?' · эффекты: '+r.report.join(', '):'');
      acts(it)}
    catch(e){const st=it.el.querySelector('.st');if(e.message==='cancel'){it.st='wait';st.className='st';st.textContent='отменено';it.el.querySelector('.bar i').style.width='0'}else{it.st='err';erN++;st.className='st err';st.textContent=ERR[e.message]||('ошибка: '+e.message)}}
    sync();tot()}
  running=false;ctl=null;$('cancel').hidden=true;$('go').disabled=!Q.length;sync();tot();
  toast(erN?`Готово: ${okN}, с ошибками: ${erN}`:`Готово: ${okN} ${okN===1?'файл':'файла(ов)'}`,erN)}
function acts(it){const a=it.el.querySelector('.acts'),F=FORMATS[it.target],can=new Audio().canPlayType(F.mime);a.innerHTML='';
  const dl=el('a','dl','Скачать');dl.href=it.url;dl.download=it.res.name;a.appendChild(dl);
  if(can){it.ourl=URL.createObjectURL(it.file);const p1=el('button','lnk','▶ Оригинал'),p2=el('button','lnk','▶ Результат'),ab=el('button','lnk','⇄ Сравнить');
    const stop=()=>{[it.a1,it.a2].forEach(x=>{if(x){x.pause();x.src=''}})};const play=(u,k)=>{stop();const x=new Audio(u);it[k]=x;x.play()};
    p1.onclick=()=>play(it.ourl,'a1');p2.onclick=()=>play(it.url,'a2');
    ab.onclick=()=>{if(!it.a1||it.a1.paused&&it.a2.paused){stop();it.a1=new Audio(it.ourl);it.a2=new Audio(it.url);it.a2.muted=true;it.a1.play();it.a2.play();ab.textContent='⇄ Слушаю: оригинал'}else{const m=it.a1.muted;it.a1.muted=!m;it.a2.muted=m;ab.textContent='⇄ Слушаю: '+(m?'оригинал':'результат')}};
    a.append(p1,p2,ab)}}
function tot(){const n=Q.length||1;let s=0;for(let i=0;i<Q.length;i++){const item=Q[i];s+=item.st==='ok'?1:item.st==='run'?item.p:0}s/=n;$('prog').firstElementChild.style.width=Math.round(s*100)+'%';$('progt').textContent=Math.round(s*100)+'%'}
/* ---------- ZIP (без сжатия: аудио уже сжато) ---------- */
function zip(entries){const te=new TextEncoder(),loc=[],cen=[];let off=0;
  for(let idx=0;idx<entries.length;idx++){const e=entries[idx],nm=te.encode(e.name),crc=crc32(e.data),sz=e.data.length,lh=new Uint8Array(30+nm.length),lv=new DataView(lh.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(12,0x21,true);lv.setUint32(14,crc,true);lv.setUint32(18,sz,true);lv.setUint32(22,sz,true);lv.setUint16(26,nm.length,true);lh.set(nm,30);
    const ch=new Uint8Array(46+nm.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(14,0x21,true);cv.setUint32(16,crc,true);cv.setUint32(20,sz,true);cv.setUint32(24,sz,true);cv.setUint16(28,nm.length,true);cv.setUint32(42,off,true);ch.set(nm,46);
    loc.push(lh,e.data);cen.push(ch);off+=lh.length+sz}
  const cd=cen.reduce((a,b)=>a+b.length,0),en=new Uint8Array(22),ev=new DataView(en.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.length,true);ev.setUint16(10,entries.length,true);ev.setUint32(12,cd,true);ev.setUint32(16,off,true);return new Blob([...loc,...cen,en],{type:'application/zip'})}
async function saveZip(){const used=new Set(),en=[];for(let i=0;i<Q.length;i++){const it=Q[i];if(it.st==='ok'&&it.res){let n=it.res.name.replace(/[\\/:*?"<>|]/g,'_'),k=2;const m=n.match(/^(.*?)(\.[^.]+)$/);while(used.has(n.toLowerCase()))n=m[1]+'-'+k++ +m[2];used.add(n.toLowerCase());en.push({name:n,data:new Uint8Array(await it.res.blob.arrayBuffer())})}}
  if(!en.length)return;const b=zip(en),u=URL.createObjectURL(b),a=el('a');a.href=u;a.download='audio-converted.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000)}
function toast(t,err){const x=$('toast');x.textContent=t;x.className='toast show'+(err?' err':'');clearTimeout(x._t);x._t=setTimeout(()=>x.className='toast',4200)}
/* ---------- инициализация ---------- */
function init(){
  const drop=$('drop');$('file').onchange=e=>{addFiles(e.target.files);e.target.value=''};
  ['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
  renderCats();renderFmt();$('fq').oninput=renderFmt;
  seg('kbpsSeg','kbps',[[64,'64','компакт.'],[96,'96','речь'],[128,'128','норма'],[160,'160',''],[192,'192','высокое'],[256,'256',''],[320,'320','макс.']]);
  seg('qSeg','quality',[['fast','Быстро',''],['std','Стандарт',''],['max','Максимум','']]);seg('vbrSeg','vbr',[[false,'CBR','постоянный'],[true,'VBR','переменный']]);seg('metaSeg','meta',[['keep','Сохранить',''],['strip','Удалить','']]);
  $('bitsSel').onchange=e=>{X.bits=+e.target.value;saveX();updInfo()};bind('srSel','sr');bind('chSel','ch');
  $('go').onclick=()=>runAll(Q.slice());
  $('cancel').onclick=()=>{if(ctl){ctl.cancel=true;if(ctl.onCancel)ctl.onCancel();FF.cancel()}};
  $('retry').onclick=()=>runAll(Q.filter(i=>i.st==='err'));$('clr').onclick=()=>{if(running)return;Q.slice().forEach(revoke);Q.length=0;$('list').innerHTML='';sync()};$('save').onclick=saveZip;
  $('fxopen').onclick=()=>{$('sheet').hidden=true;$('fxsheet').hidden=false;$('ov').hidden=false;$('ov').classList.remove('closing')};
  $('fxx').onclick=()=>{pvStop();$('x').click()};$('gear').addEventListener('click',()=>{$('fxsheet').hidden=true;$('sheet').hidden=false});
  $('pvA').onclick=()=>pvPlay('A');$('pvB').onclick=()=>pvPlay('B');$('pvS').onclick=()=>{pvStop();$('pvst').textContent='Остановлено'};$('fxreset').onclick=()=>{FX=JSON.parse(JSON.stringify(FXD));saveFX();buildFx()};
  buildFx();opts();updInfo();sync();
  if(!hasNative)$('warn').hidden=false;
  addEventListener('beforeunload',()=>{Q.forEach(revoke);if(sharedDecodeCtx){try{sharedDecodeCtx.close()}catch(_){}}resetPoolWorker()});
  window.__ac={Q,X,FX,addFiles,runAll,convertItem,saveZip,toast};
}
init();
})();
