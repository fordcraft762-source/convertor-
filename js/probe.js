/* probe: параметры исходного файла из заголовков (без полного декодирования) */
const PROBE=(()=>{
const s4=(u,o)=>String.fromCharCode(u[o],u[o+1],u[o+2],u[o+3]),r32=(u,o)=>(u[o]|(u[o+1]<<8)|(u[o+2]<<16)|(u[o+3]<<24))>>>0,r16=(u,o)=>u[o]|(u[o+1]<<8);
const MPR=[44100,48000,32000],MP1=[22050,24000,16000],BR1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],BR2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
function mp3(u){let p=0;if(s4(u,0).startsWith('ID3')){p=10+((u[6]<<21)|(u[7]<<14)|(u[8]<<7)|u[9])}
  for(let i=p;i<Math.min(u.length-4,p+65536);i++)if(u[i]===255&&(u[i+1]&224)===224){const ver=(u[i+1]>>3)&3,lay=(u[i+1]>>1)&3,bi=u[i+2]>>4,si=(u[i+2]>>2)&3;if(ver===1||lay!==1||bi===0||bi===15||si===3)continue;const v1=ver===3;return{fmt:'MP3',sr:(v1?MPR:MP1)[si]/(ver===0?2:1),ch:((u[i+3]>>6)&3)===3?1:2,br:(v1?BR1:BR2)[bi],lossy:1}}return null}
function wav(u){let p=12;while(p+8<=u.length){const id=s4(u,p),l=r32(u,p+4);if(id==='fmt '){const tag=r16(u,p+8);return{fmt:tag===3?'WAV (float)':'WAV',ch:r16(u,p+10),sr:r32(u,p+12),br:r32(u,p+16)*8/1000,bits:r16(u,p+22)}}p+=8+l+(l&1)}return null}
function flac(u){return{fmt:'FLAC',sr:(u[18]<<12)|(u[19]<<4)|(u[20]>>4),ch:((u[20]>>1)&7)+1,bits:(((u[20]&1)<<4)|(u[21]>>4))+1,total:((u[21]&15)*4294967296)+(u[22]*16777216)+(u[23]<<16)+(u[24]<<8)+u[25]}}
function ogg(u){const s=String.fromCharCode(...u.subarray(0,Math.min(u.length,4096))),i=s.indexOf('OpusHead');if(i>=0)return{fmt:'OGG Opus',ch:u[i+9],sr:48000,lossy:1};const j=s.indexOf('\x01vorbis');if(j>=0)return{fmt:'OGG Vorbis',ch:u[j+11],sr:r32(u,j+12),br:r32(u,j+20)/1000,lossy:1};return{fmt:'OGG'}}
function aiff(u){let p=12;while(p+8<=u.length){const id=s4(u,p),l=(u[p+4]<<24|u[p+5]<<16|u[p+6]<<8|u[p+7])>>>0;if(id==='COMM'){const e=((u[p+16]&127)<<8)|u[p+17],m=(u[p+18]*16777216+(u[p+19]<<16)+(u[p+20]<<8)+u[p+21]);return{fmt:'AIFF',ch:(u[p+8]<<8)|u[p+9],bits:(u[p+14]<<8)|u[p+15],sr:Math.round(m*Math.pow(2,e-16383-31))}}p+=8+l+(l&1)}return{fmt:'AIFF'}}
function run(u,ext){try{
  if(s4(u,0)==='RIFF'&&s4(u,8)==='WAVE')return wav(u)||{fmt:'WAV'};if(s4(u,0)==='fLaC')return flac(u);if(s4(u,0)==='OggS')return ogg(u);if(s4(u,0)==='FORM')return aiff(u);
  if(ext==='mp3'||s4(u,0).startsWith('ID3')||(u[0]===255&&(u[1]&224)===224))return mp3(u)||{fmt:'MP3'};
  if(u[0]===0x1A&&u[1]===0x45)return{fmt:'WebM/Matroska',lossy:1};if(s4(u,4)==='ftyp')return{fmt:ext==='aac'?'AAC':'M4A/MP4',lossy:1};return{fmt:ext.toUpperCase()||'?'}}catch(e){return{fmt:ext.toUpperCase()||'?'}}}
const duration=f=>new Promise(r=>{const a=new Audio(),url=URL.createObjectURL(f),done=v=>{URL.revokeObjectURL(url);r(v)};a.preload='metadata';a.onloadedmetadata=()=>done(isFinite(a.duration)?a.duration:0);a.onerror=()=>done(0);setTimeout(()=>done(0),4000);a.src=url});
return{run,duration}})();
