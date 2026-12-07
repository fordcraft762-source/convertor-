importScripts('dsp.js','enc.js','engine.js');
self.onmessage=e=>{
  const d=e.data;
  if(!d)return;
  if(d.type==='ping'){self.postMessage({type:'pong'});return}
  try{
    runJob(d,msg=>{if(msg.type==='p')self.postMessage(msg);else if(msg.type==='done')self.postMessage({type:'done',blob:msg.blob,report:msg.report,dur:msg.dur})});
  }catch(err){
    self.postMessage({type:'err',msg:err&&err.message?err.message:'worker'});
  }
};
