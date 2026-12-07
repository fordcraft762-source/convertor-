const PROBE=(()=>{
function run(bytes,ext){
  const u=(ext||'').toUpperCase();
  const info={fmt:u||'AUDIO',lossy:['MP3','OGG','OGA','OPUS','WEBM','M4A','AAC','WMA','AC3','AMR'].includes(u),sr:0,br:0,ch:0,bits:0};
  if(bytes.length>=12&&bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46){
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    info.fmt='WAV PCM';info.lossy=false;
    info.ch=dv.getUint16(22,true);info.sr=dv.getUint32(24,true);info.br=dv.getUint32(28,true)*8/1000;info.bits=dv.getUint16(34,true);
  }else if(bytes.length>=4&&bytes[0]===0x66&&bytes[1]===0x4c&&bytes[2]===0x61&&bytes[3]===0x43){
    info.fmt='FLAC';info.lossy=false;
    if(bytes.length>=26){
      const b20=bytes[20],b21=bytes[21],b22=bytes[22],b23=bytes[23];
      info.sr=(b20<<12)|(b21<<4)|(b22>>4);
      info.ch=((b22>>1)&7)+1;
      info.bits=((b22&1)<<4)|((b23>>4)&15)+1;
    }
  }
  return info;
}
function duration(file){
  return new Promise(res=>{
    try{
      const a=document.createElement('audio');
      const u=URL.createObjectURL(file);
      a.preload='metadata';
      a.onloadedmetadata=()=>{const d=isFinite(a.duration)?a.duration:0;URL.revokeObjectURL(u);res(d)};
      a.onerror=()=>{URL.revokeObjectURL(u);res(0)};
      a.src=u;
    }catch(e){res(0)}
  });
}
return{run,duration};
})();
