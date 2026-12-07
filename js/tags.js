const TAGS=(()=>{
const K=['title','artist','album','date','track','genre','comment'];
function clean(t){const o={};if(!t)return o;for(const k of K){if(t[k]&&String(t[k]).trim())o[k]=String(t[k]).trim()}return o}
function read(bytes){
  const out={};
  if(bytes.length>10&&bytes[0]===0x49&&bytes[1]===0x44&&bytes[2]===0x33){
    const dec=new TextDecoder('utf-8',{fatal:false});
    const txt=dec.decode(bytes.subarray(10,Math.min(bytes.length,4096)));
    const mTitle=txt.match(/TIT2[^\x00-\x1f]*([\x20-\x7e\u0400-\u04ff]+)/);
    const mArtist=txt.match(/TPE1[^\x00-\x1f]*([\x20-\x7e\u0400-\u04ff]+)/);
    if(mTitle)out.title=mTitle[1].trim();
    if(mArtist)out.artist=mArtist[1].trim();
  }
  return out;
}
return{K,clean,read};
})();
