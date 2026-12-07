/* ffmpeg: ленивая загрузка ffmpeg.wasm (из CDN, один раз) для форматов, которых нет в браузере */
const FF=(()=>{
let ff=null,loading=null;const CDN='https://cdn.jsdelivr.net/npm/';
const load=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('noffnet'));document.head.appendChild(s)});
const supported=()=>typeof WebAssembly==='object';
async function ensure(st){
  if(ff)return ff;if(!supported())throw new Error('nowasm');
  if(!loading)loading=(async()=>{st&&st('Загрузка FFmpeg (около 30 МБ, один раз)…');
    if(!window.FFmpegWASM){await load(CDN+'@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js');await load(CDN+'@ffmpeg/util@0.12.1/dist/umd/index.js')}
    const{FFmpeg}=FFmpegWASM,{toBlobURL}=FFmpegUtil,core=CDN+'@ffmpeg/core@0.12.6/dist/umd/',f=new FFmpeg();
    await f.load({classWorkerURL:await toBlobURL(CDN+'@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js','text/javascript'),coreURL:await toBlobURL(core+'ffmpeg-core.js','text/javascript'),wasmURL:await toBlobURL(core+'ffmpeg-core.wasm','application/wasm')});
    ff=f;return f})().catch(e=>{loading=null;throw new Error('noffnet')});
  return loading}
async function run(args,inName,data,outName,prog,st){
  const f=await ensure(st),h=({progress})=>prog&&prog(Math.min(1,Math.max(0,progress)));f.on('progress',h);
  try{await f.writeFile(inName,data);const code=await f.exec(args);if(code!==0)throw new Error('ffmpeg');return await f.readFile(outName)}
  finally{f.off('progress',h);try{await f.deleteFile(inName)}catch(e){}try{await f.deleteFile(outName)}catch(e){}}}
const decodeArgs=ext=>['-i','in.'+ext,'-vn','-c:a','pcm_f32le','out.wav'];
/* параметры кодирования: те же, что проверены на настоящем ffmpeg */
function encodeArgs(fmt,o,sr){
  const k=(o.kbps||192)+'k',a=['-i','in.wav','-vn'];
  if(sr)a.push('-ar',String(sr));
  if(o.ch)a.push('-ac',String(o.ch));
  if(fmt==='aac')a.push('-c:a','aac','-b:a',k,'-f','adts','out.aac');
  else if(fmt==='m4a')a.push('-c:a','aac','-b:a',k,'-movflags','+faststart','out.m4a');
  else if(fmt==='alac')a.push('-c:a','alac','-movflags','+faststart','out.m4a');
  else if(fmt==='ac3')a.push('-c:a','ac3','-b:a',k,'out.ac3');
  else if(fmt==='wma')a.push('-c:a','wmav2','-b:a',k,'out.wma');
  else if(fmt==='ogg'||fmt==='opus')a.push('-c:a','libopus','-b:a',k,'-vbr',o.vbr?'on':'off','out.'+(fmt==='ogg'?'ogg':'opus'));
  else if(fmt==='webm')a.push('-c:a','libopus','-b:a',k,'-vbr',o.vbr?'on':'off','-f','webm','out.webm');
  else throw new Error('noenc');
  return a}
const outName=fmt=>({aac:'out.aac',m4a:'out.m4a',alac:'out.m4a',ac3:'out.ac3',wma:'out.wma',ogg:'out.ogg',opus:'out.opus',webm:'out.webm'})[fmt];
const cancel=()=>{try{ff&&ff.terminate()}catch(e){}ff=null;loading=null};
return{supported,ensure,run,decodeArgs,encodeArgs,outName,cancel}})();
