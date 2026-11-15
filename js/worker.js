importScripts('tags.js','dsp.js','enc.js','engine.js');
function cat(a){let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);let p=0;for(const x of a){o.set(x,p);p+=x.length}return o}
onmessage=async e=>{if(e.data&&e.data.type==='ping')return postMessage({type:'pong'});try{const r=await runJob(e.data,m=>postMessage(m));postMessage({type:'done',blob:r.blob,report:r.report})}catch(err){postMessage({type:'err',msg:err&&err.message||String(err)})}};
