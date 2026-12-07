function runJob(job,onp){
  const ch=job.chans,sr=job.sr,fx=job.fx;
  let report=[];
  if(fx){report=DSP.process(ch,sr,fx,(label,p)=>onp({type:'p',label,p}))}
  onp({type:'p',label:'кодирование',p:0.9});
  const blob=ENC.encode(ch,sr,job.fmt,job.o||{});
  const dur=ch[0]?ch[0].length/sr:0;
  onp({type:'done',blob,report,dur});
}
