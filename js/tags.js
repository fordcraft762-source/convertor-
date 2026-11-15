/* tags: чтение и запись метаданных (ID3v2, Vorbis/Opus comments, FLAC, WAV LIST INFO) */
const TAGS=(()=>{
const K=['title','artist','album','date','track','genre','comment'];
const dec=(u,enc)=>{if(enc===1||enc===2){let be=enc===2,s=0;if(enc===1&&u.length>=2){if(u[0]===0xFF&&u[1]===0xFE)s=2;else if(u[0]===0xFE&&u[1]===0xFF){s=2;be=true}}return new TextDecoder(be?'utf-16be':'utf-16le').decode(u.subarray(s)).replace(/\0.*$/s,'')}return new TextDecoder(enc===3?'utf-8':'windows-1252').decode(u).replace(/\0.*$/s,'')};
function id3(u){if(u.length<10||u[0]!==73||u[1]!==68||u[2]!==51)return null;const v=u[3],sz=(u[6]<<21)|(u[7]<<14)|(u[8]<<7)|u[9],t={};let p=10;const M={TIT2:'title',TPE1:'artist',TALB:'album',TYER:'date',TDRC:'date',TRCK:'track',TCON:'genre',COMM:'comment'};
  while(p+10<=Math.min(u.length,10+sz)){const id=String.fromCharCode(...u.subarray(p,p+4));if(!/^[A-Z0-9]{4}$/.test(id))break;const fs=v===4?((u[p+4]<<21)|(u[p+5]<<14)|(u[p+6]<<7)|u[p+7]):((u[p+4]*16777216)+(u[p+5]<<16)+(u[p+6]<<8)+u[p+7]);const d=u.subarray(p+10,p+10+fs);p+=10+fs;
    if(M[id]&&d.length>1){let s;if(id==='COMM'){const e=d[0];let q=4;const z=e===1||e===2?2:1;while(q<d.length&&!(z===1?d[q]===0:(d[q]===0&&d[q+1]===0)))q+=z;s=dec(d.subarray(q+z),e)}else s=dec(d.subarray(1),d[0]);if(s)t[M[id]]=s}}return t}
const rd32=(u,o)=>(u[o]|(u[o+1]<<8)|(u[o+2]<<16)|(u[o+3]<<24))>>>0;
function vc(u,o,t){const td=new TextDecoder();let p=o+4+rd32(u,o);const n=rd32(u,p);p+=4;const M={TITLE:'title',ARTIST:'artist',ALBUM:'album',DATE:'date',TRACKNUMBER:'track',GENRE:'genre',COMMENT:'comment'};for(let i=0;i<n&&p+4<=u.length;i++){const l=rd32(u,p);p+=4;const s=td.decode(u.subarray(p,p+l));p+=l;const e=s.indexOf('=');if(e>0){const k=M[s.slice(0,e).toUpperCase()];if(k)t[k]=s.slice(e+1)}}return t}
function flac(u){if(String.fromCharCode(...u.subarray(0,4))!=='fLaC')return null;let p=4;while(p+4<=u.length){const h=u[p],ty=h&127,l=(u[p+1]<<16)|(u[p+2]<<8)|u[p+3];if(ty===4)return vc(u,p+4,{});p+=4+l;if(h&128)break}return{}}
function ogg(u){const s=String.fromCharCode(...u.subarray(0,Math.min(u.length,65536)));let i=s.indexOf('OpusTags');if(i>=0)return vc(u,i+8,{});i=s.indexOf('\x03vorbis');if(i>=0)return vc(u,i+7,{});return{}}
function wav(u){if(String.fromCharCode(...u.subarray(0,4))!=='RIFF')return null;let p=12;const t={},M={INAM:'title',IART:'artist',IPRD:'album',ICRD:'date',ITRK:'track',IGNR:'genre',ICMT:'comment'};while(p+8<=u.length){const id=String.fromCharCode(...u.subarray(p,p+4)),l=rd32(u,p+4);if(id==='LIST'&&String.fromCharCode(...u.subarray(p+8,p+12))==='INFO'){let q=p+12;while(q+8<=p+8+l){const sid=String.fromCharCode(...u.subarray(q,q+4)),sl=rd32(u,q+4);if(M[sid])t[M[sid]]=new TextDecoder().decode(u.subarray(q+8,q+8+sl)).replace(/\0.*$/s,'');q+=8+sl+(sl&1)}}p+=8+l+(l&1)}return t}
function read(u){try{return id3(u)||flac(u)||(u[0]===79&&u[1]===103?ogg(u):null)||wav(u)||{}}catch(e){return{}}}
const clean=t=>{const o={};if(t)for(const k of K)if(t[k])o[k]=String(t[k]);return o};
/* запись */
const te=new TextEncoder(),le32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255];
function vorbis(t,vendor){const v=te.encode(vendor||'audio-converter'),M={title:'TITLE',artist:'ARTIST',album:'ALBUM',date:'DATE',track:'TRACKNUMBER',genre:'GENRE',comment:'COMMENT'},c=[];for(const k of K)if(t[k])c.push(te.encode(M[k]+'='+t[k]));
  return cat([Uint8Array.from(le32(v.length)),v,Uint8Array.from(le32(c.length)),...c.map(x=>cat([Uint8Array.from(le32(x.length)),x]))])}
function id3w(t){const M={title:'TIT2',artist:'TPE1',album:'TALB',date:'TYER',track:'TRCK',genre:'TCON'},fr=[];
  const u16=s=>{const b=new Uint8Array(2+s.length*2);b[0]=255;b[1]=254;for(let i=0;i<s.length;i++){b[2+i*2]=s.charCodeAt(i)&255;b[3+i*2]=s.charCodeAt(i)>>8}return b};
  for(const k in M)if(t[k]){const d=cat([Uint8Array.of(1),u16(t[k])]);fr.push(cat([te.encode(M[k]),Uint8Array.from([d.length>>>24,(d.length>>16)&255,(d.length>>8)&255,d.length&255,0,0]),d]))}
  if(t.comment){const d=cat([Uint8Array.of(1,101,110,103),Uint8Array.of(255,254,0,0),u16(t.comment)]);fr.push(cat([te.encode('COMM'),Uint8Array.from([d.length>>>24,(d.length>>16)&255,(d.length>>8)&255,d.length&255,0,0]),d]))}
  if(!fr.length)return new Uint8Array(0);const b=cat(fr),n=b.length;return cat([Uint8Array.of(73,68,51,3,0,0,(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127),b])}
function wavInfo(t){const M={title:'INAM',artist:'IART',album:'IPRD',date:'ICRD',track:'ITRK',genre:'IGNR',comment:'ICMT'},p=[];for(const k in M)if(t[k]){const d=te.encode(t[k]+'\0'),pad=d.length&1?1:0;p.push(cat([te.encode(M[k]),Uint8Array.from(le32(d.length)),d,new Uint8Array(pad)]))}
  if(!p.length)return new Uint8Array(0);const b=cat([te.encode('INFO'),...p]);return cat([te.encode('LIST'),Uint8Array.from(le32(b.length)),b])}
return{read,clean,vorbis,id3w,wavInfo,K}})();
