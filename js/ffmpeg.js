const FF=(()=>{
let cancelled=false;
function supported(){return typeof WebAssembly!=='undefined'}
function cancel(){cancelled=true}
function decodeArgs(ext){return['-i','in.'+ext,'-f','wav','out.wav']}
function encodeArgs(fmt,o,sr){
  const map={flac:['-c:a','flac'],m4a:['-c:a','aac','-b:a',(o.kbps||192)+'k'],aac:['-c:a','aac','-b:a',(o.kbps||192)+'k'],aiff:['-c:a','pcm_s16be'],alac:['-c:a','alac'],caf:['-c:a','pcm_s16le'],ac3:['-c:a','ac3','-b:a',(o.kbps||192)+'k'],wma:['-c:a','wmav2','-b:a',(o.kbps||192)+'k'],amr:['-c:a','libopencore_amrnb','-ar','8000','-ac','1'],ogg:['-c:a','libvorbis','-b:a',(o.kbps||192)+'k'],opus:['-c:a','libopus','-b:a',(o.kbps||192)+'k'],webm:['-c:a','libopus','-b:a',(o.kbps||192)+'k']};
  return['-i','in.wav',...(map[fmt]||['-c:a','copy']),outName(fmt)];
}
function outName(fmt){return 'out.'+(FORMATS[fmt]?.ext||fmt)}
async function run(args,inName,data,outFile,onp,st){
  cancelled=false;
  if(!supported())throw new Error('nowasm');
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('noffnet');
  throw new Error('noffnet');
}
return{supported,cancel,decodeArgs,encodeArgs,outName,run};
})();
