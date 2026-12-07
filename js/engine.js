/* engine: единый пайплайн «эффекты → кодирование», работает в Worker и (запасной вариант) в основном потоке */
const FORMATS={
 mp3:{ext:'mp3',label:'MP3',kind:'lossy',engine:'native',mime:'audio/mpeg'},
 ogg:{ext:'ogg',label:'OGG Opus',kind:'lossy',engine:'native',mime:'audio/ogg'},
 opus:{ext:'opus',label:'OPUS',kind:'lossy',engine:'native',mime:'audio/ogg'},
 webm:{ext:'webm',label:'WebM Opus',kind:'lossy',engine:'native',mime:'audio/webm'},
 flac:{ext:'flac',label:'FLAC',kind:'lossless',engine:'native',mime:'audio/flac'},
 wav:{ext:'wav',label:'WAV',kind:'pcm',engine:'native',mime:'audio/wav'},
 aiff:{ext:'aiff',label:'AIFF',kind:'pcm',engine:'native',mime:'audio/aiff'},
 caf:{ext:'caf',label:'CAF',kind:'pcm',engine:'native',mime:'audio/x-caf'},
 aac:{ext:'aac',label:'AAC',kind:'lossy',engine:'ffmpeg',mime:'audio/aac'},
 m4a:{ext:'m4a',label:'M4A (AAC)',kind:'lossy',engine:'ffmpeg',mime:'audio/mp4'},
 alac:{ext:'m4a',label:'ALAC',kind:'lossless',engine:'ffmpeg',mime:'audio/mp4'},
 ac3:{ext:'ac3',label:'AC3',kind:'lossy',engine:'ffmpeg',mime:'audio/ac3'},
 wma:{ext:'wma',label:'WMA',kind:'lossy',engine:'ffmpeg',mime:'audio/x-ms-wma'},
 amr:{ext:'amr',label:'AMR',kind:'lossy',engine:'none',note:'В сборке ffmpeg.wasm нет кодировщика AMR.'},
 ape:{ext:'ape',label:'APE',kind:'lossless',engine:'none',note:'Кодировщика APE нет ни в браузере, ни в ffmpeg.wasm (APE можно только читать).'},
 wv:{ext:'wv',label:'WavPack',kind:'lossless',engine:'none',note:'Кодировщика WavPack в ffmpeg.wasm нет (читать файлы .wv можно).'}};
/* job: {chans:[Float32Array], sr, fmt, o:{kbps,vbr,quality,bits,tags}, fx} → {blob, report} */
async function runJob(job,post){
  const{chans,sr,fmt,o,fx}=job,P=(t,p)=>post&&post({type:'p',label:t,p}),tags=o.tags||{};
  P('Обработка',0);const report=fx?DSP.process(chans,sr,fx,(t,p)=>P(t,p*.5)):[];
  const f=FORMATS[fmt],enc=(t,p)=>P('Кодирование',.5+p*.5);let blob;
  if(fmt==='wav'||fmt==='aiff'||fmt==='caf'){blob=ENC.pcm(chans,sr,o.bits||16,fmt,tags);enc(0,1)}
  else if(fmt==='flac')blob=await ENC.flac(chans,sr,p=>enc(0,p),tags);
  else if(fmt==='mp3')blob=await ENC.mp3(chans,sr,o.kbps,p=>enc(0,p),tags);
  else if(fmt==='ogg'||fmt==='opus'||fmt==='webm'){const r=await ENC.opusPackets(chans,o.kbps,o.vbr,o.quality,p=>enc(0,p));blob=fmt==='webm'?ENC.webmMux(r):ENC.oggMux(r,tags)}
  else{blob=ENC.pcm(chans,sr,32,'wav',tags);report.push('промежуточный WAV для FFmpeg')}
  return{blob,report}}
