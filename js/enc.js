const ENC=(()=>{
function wavBlob(chans,sr,bits){
  const chCnt=chans.length,len=chans[0].length,bytesPerSample=bits===32?4:Math.max(1,bits/8),dataLen=len*chCnt*bytesPerSample;
  const buf=new ArrayBuffer(44+dataLen),dv=new DataView(buf);
  const wStr=(off,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(off+i,s.charCodeAt(i))};
  wStr(0,'RIFF');dv.setUint32(4,36+dataLen,true);wStr(8,'WAVE');wStr(12,'fmt ');
  dv.setUint32(16,16,true);dv.setUint16(20,bits===32?3:1,true);dv.setUint16(22,chCnt,true);
  dv.setUint32(24,sr,true);dv.setUint32(28,sr*chCnt*bytesPerSample,true);
  dv.setUint16(32,chCnt*bytesPerSample,true);dv.setUint16(34,bits,true);
  wStr(36,'data');dv.setUint32(40,dataLen,true);
  let p=44;
  for(let i=0;i<len;i++){
    for(let c=0;c<chCnt;c++){
      const s=Math.max(-1,Math.min(1,chans[c][i]));
      if(bits===8){dv.setUint8(p,Math.round((s+1)*127.5));p+=1}
      else if(bits===16){dv.setInt16(p,s<0?s*32768:s*32767,true);p+=2}
      else if(bits===24){const v=Math.round(s<0?s*8388608:s*8388607);dv.setUint8(p,v&255);dv.setUint8(p+1,(v>>8)&255);dv.setUint8(p+2,(v>>16)&255);p+=3}
      else{dv.setFloat32(p,s,true);p+=4}
    }
  }
  return new Blob([buf],{type:'audio/wav'});
}
function encode(chans,sr,fmt,o){
  if(fmt==='wav')return wavBlob(chans,sr,+o.bits||16);
  if(fmt==='mp3'){
    if(typeof lamejs==='undefined')throw new Error('nomp3');
    const chCnt=chans.length,enc=new lamejs.Mp3Encoder(chCnt,sr,+o.kbps||192);
    const L=chans[0],R=chCnt>1?chans[1]:L,blk=1152,parts=[];
    const f2i=arr=>{const out=new Int16Array(arr.length);for(let i=0;i<arr.length;i++){const v=Math.max(-1,Math.min(1,arr[i]));out[i]=v<0?v*32768:v*32767}return out};
    const l16=f2i(L),r16=f2i(R);
    for(let i=0;i<l16.length;i+=blk){
      const buf=chCnt>1?enc.encodeBuffer(l16.subarray(i,i+blk),r16.subarray(i,i+blk)):enc.encodeBuffer(l16.subarray(i,i+blk));
      if(buf.length)parts.push(new Uint8Array(buf));
    }
    const end=enc.flush();if(end.length)parts.push(new Uint8Array(end));
    return new Blob(parts,{type:'audio/mpeg'});
  }
  return wavBlob(chans,sr,16);
}
return{encode};
})();
