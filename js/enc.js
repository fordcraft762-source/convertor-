/* enc: кодировщики и контейнеры (WAV/AIFF/CAF, FLAC, MP3, Ogg Opus, WebM Opus) */
const ENC=(()=>{
const sleep=()=>new Promise(r=>setTimeout(r));
const oggT=new Uint32Array(256);for(let i=0;i<256;i++){let r=i<<24;for(let k=0;k<8;k++)r=(r&0x80000000)?((r<<1)^0x04C11DB7):(r<<1);oggT[i]=r>>>0}
const crcOgg=b=>{let c=0;for(const x of b)c=((c<<8)^oggT[((c>>>24)^x)&255])>>>0;return c};
const crc8=b=>{let c=0;for(const x of b){c^=x;for(let i=0;i<8;i++)c=c&128?((c<<1)^7)&255:(c<<1)&255}return c};
const crc16=b=>{let c=0;for(const x of b){c^=x<<8;for(let i=0;i<8;i++)c=c&32768?((c<<1)^0x8005)&65535:(c<<1)&65535}return c};
class BW{constructor(){this.b=[];this.c=0;this.n=0}bit(x){this.c=(this.c<<1)|x;if(++this.n===8){this.b.push(this.c);this.c=0;this.n=0}}w(v,k){for(let i=k-1;i>=0;i--)this.bit((v>>>i)&1)}al(){while(this.n)this.bit(0);return this}}
const u8=n=>{if(n<128)return[n];const k=n<2048?2:n<65536?3:n<2097152?4:n<67108864?5:6,o=[];for(let i=k-1;i>0;i--){o.unshift(128|(n&63));n=Math.floor(n/64)}o.unshift(((255<<(8-k))&255)|n);return o};
const clip=x=>x>1?1:x<-1?-1:x;
/* ---- PCM-контейнеры: WAV (8/16/24/32f), AIFF (8/16/24/32), CAF (8/16/24/32f) ---- */
function pcm(chans,sr,bits,kind,tags){
  const ch=chans.length,n=chans[0].length,by=bits/8,len=n*ch*by,te=new TextEncoder(),BE=kind==='aiff';
  const body=new ArrayBuffer(len),v=new DataView(body);let o=0;
  for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const x=clip(chans[c][i]);
    if(bits===8){if(kind==='wav')v.setUint8(o,Math.round(x*127)+128);else v.setInt8(o,Math.round(x*127))}
    else if(bits===16)v.setInt16(o,Math.round(x<0?x*32768:x*32767),!BE);
    else if(bits===24){const q=Math.round(x<0?x*8388608:x*8388607);if(BE){v.setUint8(o,(q>>16)&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,q&255)}else{v.setUint8(o,q&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,(q>>16)&255)}}
    else if(kind==='aiff')v.setInt32(o,Math.round(x<0?x*2147483648:x*2147483647),false);
    else v.setFloat32(o,chans[c][i],kind!=='caf'?true:false)&&0;
    o+=by}
  if(kind==='wav'){const info=TAGS.wavInfo(tags||{}),h=new ArrayBuffer(44),d=new DataView(h),w=(p,t)=>{for(let i=0;i<4;i++)d.setUint8(p+i,t.charCodeAt(i))};
    w(0,'RIFF');d.setUint32(4,36+len+info.length+(len&1),true);w(8,'WAVE');w(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,bits===32?3:1,true);d.setUint16(22,ch,true);d.setUint32(24,sr,true);d.setUint32(28,sr*ch*by,true);d.setUint16(32,ch*by,true);d.setUint16(34,bits,true);w(36,'data');d.setUint32(40,len,true);
    return new Blob([h,body,new Uint8Array(len&1),info],{type:'audio/wav'})}
  if(kind==='aiff'){const h=new ArrayBuffer(54),d=new DataView(h),w=(p,t)=>{for(let i=0;i<4;i++)d.setUint8(p+i,t.charCodeAt(i))},e=Math.floor(Math.log2(sr));
    w(0,'FORM');d.setUint32(4,46+len+(len&1));w(8,'AIFF');w(12,'COMM');d.setUint32(16,18);d.setUint16(20,ch);d.setUint32(22,n);d.setUint16(26,bits);d.setUint16(28,16383+e);d.setBigUint64(30,BigInt(sr)<<BigInt(63-e));w(38,'SSND');d.setUint32(42,8+len);
    return new Blob([h,body,new Uint8Array(len&1)],{type:'audio/aiff'})}
  const h=new ArrayBuffer(8+12+32+12+4),d=new DataView(h),w=(p,t)=>{for(let i=0;i<4;i++)d.setUint8(p+i,t.charCodeAt(i))};
  w(0,'caff');d.setUint16(4,1);w(8,'desc');d.setBigUint64(12,32n);d.setFloat64(20,sr);w(28,'lpcm');d.setUint32(32,bits===32?3:2);d.setUint32(36,ch*by);d.setUint32(40,1);d.setUint32(44,ch);d.setUint32(48,bits);
  w(52,'data');d.setBigUint64(56,BigInt(len+4));d.setUint32(64,0);
  const le=new DataView(body);if(bits===32){/* float: переписать в little-endian */let q=0;for(let i=0;i<n;i++)for(let c=0;c<ch;c++){le.setFloat32(q,chans[c][i],true);q+=4}}
  return new Blob([h.slice(0,68),body],{type:'audio/x-caf'})}
/* ---- FLAC (16 бит, фиксированные предикторы, Rice) ---- */
async function flac(chans,sr,prog,tags){
  const ch=chans.length,n=chans[0].length,BS=4096,pc=chans.map(c=>{const a=new Int32Array(n);for(let i=0;i<n;i++){const x=clip(c[i]);a[i]=Math.round(x<0?x*32768:x*32767)}return a});
  const si=new Uint8Array(42),v=new DataView(si.buffer);si.set([0x66,0x4C,0x61,0x43,0,0,0,34]);v.setUint16(8,16);v.setUint16(10,BS);
  v.setBigUint64(18,(BigInt(sr)<<44n)|(BigInt(ch-1)<<41n)|(15n<<36n)|BigInt(n));
  const vc=TAGS.vorbis(tags||{},'audio-converter'),hd=Uint8Array.of(0x84,(vc.length>>16)&255,(vc.length>>8)&255,vc.length&255),out=[si,hd,vc];
  for(let s=0,fi=0;s<n;s+=BS,fi++){
    const len=Math.min(BS,n-s),h=new BW();h.w(0xFFF8,16);h.w(7,4);h.w(0,4);h.w(ch-1,4);h.w(4,3);h.w(0,1);u8(fi).forEach(b=>h.w(b,8));h.w(len-1,16);
    const hb=h.b.slice();hb.push(crc8(hb));const w=new BW();
    for(let c=0;c<ch;c++){
      const x=pc[c].subarray(s,s+len);let best=null;
      for(let k=0;k<=4&&k<len;k++){const r=new Int32Array(len-k);let sum=0;
        for(let i=k;i<len;i++){const e=k===0?x[i]:k===1?x[i]-x[i-1]:k===2?x[i]-2*x[i-1]+x[i-2]:k===3?x[i]-3*x[i-1]+3*x[i-2]-x[i-3]:x[i]-4*x[i-1]+6*x[i-2]-4*x[i-3]+x[i-4];r[i-k]=e;sum+=Math.abs(e)}
        if(!best||sum<best.sum)best={k,r,sum}}
      const U=Uint32Array.from(best.r,e=>((e<<1)^(e>>31))>>>0),p0=Math.max(0,Math.floor(Math.log2(best.sum/Math.max(1,U.length)+1)));
      let bp=-1,bb=Infinity;for(let p=Math.max(0,p0-1);p<=Math.min(14,p0+1);p++){let t=0;for(const u of U)t+=(u>>>p)+1+p;if(t<bb){bb=t;bp=p}}
      w.w(0,1);
      if(bp<0||bb+best.k*16+12>=16*len){w.w(1,6);w.w(0,1);for(let i=0;i<len;i++)w.w(x[i]&65535,16)}
      else{w.w(8+best.k,6);w.w(0,1);for(let i=0;i<best.k;i++)w.w(x[i]&65535,16);w.w(0,2);w.w(0,4);w.w(bp,4);for(const u of U){const q=u>>>bp;for(let j=0;j<q;j++)w.bit(0);w.bit(1);w.w(u&((1<<bp)-1),bp)}}}
    w.al();const fr=hb.concat(w.b),cc=crc16(fr);fr.push(cc>>8,cc&255);out.push(Uint8Array.from(fr));
    if(fi%30===0){prog(s/n);await sleep()}}
  prog(1);return new Blob(out,{type:'audio/flac'})}
/* ---- MP3 (lamejs подгружается из CDN) ---- */
async function mp3(chans,sr,kbps,prog,tags){
  if(typeof lamejs==='undefined'){try{importScripts('https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js')}catch(e){try{await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}catch(_){throw new Error('nomp3')}}}
  if(typeof lamejs==='undefined')throw new Error('nomp3');
  const ch=chans.length,n=chans[0].length,enc=new lamejs.Mp3Encoder(ch,sr,Math.min(320,kbps)),B=11520,out=[TAGS.id3w(tags||{})];
  const i16=chans.map(c=>{const a=new Int16Array(n);for(let i=0;i<n;i++){const x=clip(c[i]);a[i]=x<0?x*32768:x*32767}return a});
  for(let i=0,k=0;i<n;i+=B,k++){const d=ch>1?enc.encodeBuffer(i16[0].subarray(i,i+B),i16[1].subarray(i,i+B)):enc.encodeBuffer(i16[0].subarray(i,i+B));if(d.length)out.push(new Uint8Array(d));if(k%20===0){prog(i/n);await sleep()}}
  const f=enc.flush();if(f.length)out.push(new Uint8Array(f));prog(1);return new Blob(out,{type:'audio/mpeg'})}
/* ---- Opus (WebCodecs) + Ogg / WebM ---- */
async function opusPackets(chans,kbps,vbr,quality,prog){
  if(typeof AudioEncoder==='undefined')throw new Error('noenc');
  const ch=chans.length,total=chans[0].length,N=960,frames=Math.ceil(total/N),packets=[];let err=null;
  const cfg={codec:'opus',sampleRate:48000,numberOfChannels:ch,bitrate:Math.min(510,kbps)*1000,bitrateMode:vbr?'variable':'constant',opus:{complexity:quality==='max'?10:quality==='fast'?5:9}};
  try{const sup=await AudioEncoder.isConfigSupported(cfg);if(!sup.supported){delete cfg.bitrateMode;delete cfg.opus}}catch(e){delete cfg.bitrateMode;delete cfg.opus}
  const enc=new AudioEncoder({output:c=>{const u=new Uint8Array(c.byteLength);c.copyTo(u);packets.push(u)},error:e=>{err=e}});enc.configure(cfg);
  for(let f=0;f<frames;f++){const d=new Float32Array(N*ch);for(let c=0;c<ch;c++)d.set(chans[c].subarray(f*N,Math.min(total,(f+1)*N)),c*N);
    const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:N,numberOfChannels:ch,timestamp:f*20000,data:d});enc.encode(ad);ad.close();
    if(f%50===0){prog(f/frames);while(enc.encodeQueueSize>20&&!err)await new Promise(r=>setTimeout(r,5));if(err)break}}
  try{if(!err)await enc.flush()}catch(e){err=e}
  try{enc.close()}catch(e){}
  if(err)throw err;prog(1);return{packets,total,ch}}
function oggPage(type,gran,serial,seq,pkts){const segs=[];let len=0;for(const p of pkts){let n=p.length;len+=n;while(n>=255){segs.push(255);n-=255}segs.push(n)}
  const out=new Uint8Array(27+segs.length+len),v=new DataView(out.buffer);out.set([79,103,103,83,0,type]);v.setBigUint64(6,BigInt(gran),true);v.setUint32(14,serial,true);v.setUint32(18,seq,true);out[26]=segs.length;out.set(segs,27);
  let o=27+segs.length;for(const p of pkts){out.set(p,o);o+=p.length}v.setUint32(22,crcOgg(out),true);return out}
function oggMux(r,tags){const PRE=312,serial=(Math.random()*2**32)>>>0,te=new TextEncoder(),head=new Uint8Array(19),hv=new DataView(head.buffer);
  head.set(te.encode('OpusHead'));head[8]=1;head[9]=r.ch;hv.setUint16(10,PRE,true);hv.setUint32(12,48000,true);
  const tg=cat([te.encode('OpusTags'),TAGS.vorbis(tags||{},'audio-converter')]);let seq=0;const parts=[oggPage(2,0,serial,seq++,[head]),oggPage(0,0,serial,seq++,[tg])];
  for(let i=0;i<r.packets.length;i+=40){const ch=r.packets.slice(i,i+40),end=i+ch.length;parts.push(oggPage(end>=r.packets.length?4:0,Math.min(end*960,r.total+PRE),serial,seq++,ch))}
  return new Blob(parts,{type:'audio/ogg'})}
const ebmlLen=n=>{const b=new Uint8Array(8);b[0]=1;let v=BigInt(n);for(let i=7;i>=1;i--){b[i]=Number(v&255n);v>>=8n}return b};
const ebml=(id,d)=>{d=d instanceof Uint8Array?d:cat(d);return cat([Uint8Array.from(id),ebmlLen(d.length),d])};
const eu=(id,x)=>{const b=[];let v=BigInt(x);do{b.unshift(Number(v&255n));v>>=8n}while(v>0n);return ebml(id,Uint8Array.from(b))};
const ef=(id,x)=>{const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,x);return ebml(id,b)};
const es=(id,t)=>ebml(id,new TextEncoder().encode(t));
function webmMux(r){const head=new Uint8Array(19),hv=new DataView(head.buffer);head.set(new TextEncoder().encode('OpusHead'));head[8]=1;head[9]=r.ch;hv.setUint16(10,312,true);hv.setUint32(12,48000,true);
  const hdr=ebml([0x1A,0x45,0xDF,0xA3],[eu([0x42,0x86],1),eu([0x42,0xF7],1),eu([0x42,0xF2],4),eu([0x42,0xF3],8),es([0x42,0x82],'webm'),eu([0x42,0x87],4),eu([0x42,0x85],2)]);
  const info=ebml([0x15,0x49,0xA9,0x66],[eu([0x2A,0xD7,0xB1],1000000),es([0x4D,0x80],'audio-converter'),es([0x57,0x41],'audio-converter'),ef([0x44,0x89],r.total/48)]);
  const trk=ebml([0x16,0x54,0xAE,0x6B],[ebml([0xAE],[eu([0xD7],1),eu([0x73,0xC5],1),eu([0x83],2),eu([0x9C],0),es([0x86],'A_OPUS'),ebml([0x63,0xA2],head),eu([0x56,0xAA],6500000),eu([0x56,0xBB],80000000),ebml([0xE1],[ef([0xB5],48000),eu([0x9F],r.ch)])])]);
  const cl=[];for(let i=0;i<r.packets.length;i+=500){const bl=r.packets.slice(i,i+500).map((p,j)=>{const t=j*20;return ebml([0xA3],[Uint8Array.from([0x81,(t>>8)&255,t&255,0x80]),p])});cl.push(ebml([0x1F,0x43,0xB6,0x75],[eu([0xE7],i*20),...bl]))}
  return new Blob([cat([hdr,ebml([0x18,0x53,0x80,0x67],[info,trk,...cl])])],{type:'audio/webm'})}
return{pcm,flac,mp3,opusPackets,oggMux,webmMux}})();
