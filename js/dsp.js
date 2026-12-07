/* dsp: обработка звука на Float32Array (работает и в Worker, и в основном потоке) */
const DSP=(()=>{
const db2g=d=>Math.pow(10,d/20),g2db=g=>20*Math.log10(g);
function bq(type,f,sr,g,Q){const A=Math.pow(10,g/40),w=2*Math.PI*f/sr,cs=Math.cos(w),al=Math.sin(w)/(2*(Q||.707)),t=2*Math.sqrt(A)*al;let b0,b1,b2,a0,a1,a2;
  if(type==='peak'){b0=1+al*A;b1=-2*cs;b2=1-al*A;a0=1+al/A;a1=-2*cs;a2=1-al/A}
  else if(type==='low'){b0=A*((A+1)-(A-1)*cs+t);b1=2*A*((A-1)-(A+1)*cs);b2=A*((A+1)-(A-1)*cs-t);a0=(A+1)+(A-1)*cs+t;a1=-2*((A-1)+(A+1)*cs);a2=(A+1)+(A-1)*cs-t}
  else{b0=A*((A+1)+(A-1)*cs+t);b1=-2*A*((A-1)+(A+1)*cs);b2=A*((A+1)+(A-1)*cs-t);a0=(A+1)-(A-1)*cs+t;a1=2*((A-1)-(A+1)*cs);a2=(A+1)-(A-1)*cs-t}
  return[b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]}
function runBq(x,c){let z1=0,z2=0;const[b0,b1,b2,a1,a2]=c,n=x.length;for(let i=0;i<n;i++){const v=x[i],y=b0*v+z1;z1=b1*v-a1*y+z2;z2=b2*v-a2*y;x[i]=y}}
/* LUFS по ITU-R BS.1770-4 (коэффициенты как в libebur128) с двойным гейтингом */
function kCoef(sr){let f0=1681.974450955533,G=3.999843853973347,Q=.7071752369554196,K=Math.tan(Math.PI*f0/sr);const Vh=Math.pow(10,G/20),Vb=Math.pow(Vh,.4996667741545416),a0=1+K/Q+K*K;
  const s=[(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0,2*(K*K-1)/a0,(1-K/Q+K*K)/a0];
  f0=38.13547087602444;Q=.5003270373238773;K=Math.tan(Math.PI*f0/sr);const d=1+K/Q+K*K;return[s,[1,-2,1,2*(K*K-1)/d,(1-K/Q+K*K)/d]]}
function loudness(chans,sr){
  const[c1,c2]=kCoef(sr),N=chans[0].length,B=Math.round(.4*sr),S=Math.round(.1*sr);
  if(N<B)return -Infinity;
  const blocks=Math.floor((N-B)/S)+1;
  const E=new Float64Array(blocks);
  for(let c=0;c<chans.length;c++){
    const y=Float32Array.from(chans[c]);runBq(y,c1);runBq(y,c2);
    for(let b=0;b<blocks;b++){const st=b*S,en=st+B;let a=0;for(let i=st;i<en;i++)a+=y[i]*y[i];E[b]+=a/B}
  }
  const L=e=>-.691+10*Math.log10(e);
  let absSum=0,absCnt=0;
  for(let b=0;b<blocks;b++){if(L(E[b])>-70){absSum+=E[b];absCnt++}}
  if(!absCnt)return -Infinity;
  const rel=L(absSum/absCnt)-10;
  let finSum=0,finCnt=0;
  for(let b=0;b<blocks;b++){if(L(E[b])>-70&&L(E[b])>rel){finSum+=E[b];finCnt++}}
  return finCnt?L(finSum/finCnt):-Infinity}
const peakOf=ch=>{let p=0;for(let c=0;c<ch.length;c++){const x=ch[c],n=x.length;for(let i=0;i<n;i++){const a=Math.abs(x[i]);if(a>p)p=a}}return p};
const gainAll=(ch,g)=>{for(let c=0;c<ch.length;c++){const x=ch[c],n=x.length;for(let i=0;i<n;i++)x[i]*=g}};
function dcRemove(ch){for(let c=0;c<ch.length;c++){const x=ch[c],n=x.length;let m=0;for(let i=0;i<n;i++)m+=x[i];m/=n;for(let i=0;i<n;i++)x[i]-=m}}
function eq(ch,sr,o){const F=[];
  [60,230,910,3600,14000].forEach((f,i)=>{const g=o.bands?.[i]||0;if(g&&f<sr/2*.9)F.push(bq('peak',f,sr,g,1))});
  if(o.bass)F.push(bq('low',120,sr,o.bass,.707));if(o.treble&&6000<sr/2*.9)F.push(bq('high',6000,sr,o.treble,.707));
  for(let c=0;c<ch.length;c++)for(let f=0;f<F.length;f++)runBq(ch[c],F[f])}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,wr=Math.cos(a),wi=Math.sin(a),half=l>>1;for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let j=0;j<half;j++){const u=i+j,v=u+half,tr=re[v]*cr-im[v]*ci,ti=re[v]*ci+im[v]*cr;re[v]=re[u]-tr;im[v]=im[u]-ti;re[u]+=tr;im[u]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
/* шумоподавление: спектральное вычитание с корректным WOLA COLA-нормированием */
function denoise(ch,amount){const N=2048,H=512,half=N>>1,win=new Float32Array(N);
  let wSum=0;for(let i=0;i<N;i++){const w=.5-.5*Math.cos(2*Math.PI*i/N);win[i]=w;wSum+=w*w}
  const colaScale=wSum/H,alpha=1+2.5*amount,floor=.08;
  const re=new Float64Array(N),im=new Float64Array(N);
  for(let c=0;c<ch.length;c++){const x=ch[c],n=x.length,fr=Math.max(1,Math.ceil((n+N)/H)),out=new Float32Array(n),en=new Float64Array(fr),spec=new Array(fr);
    for(let f=0;f<fr;f++){const s=f*H-N+H;re.fill(0);im.fill(0);for(let i=0;i<N;i++){const k=s+i;re[i]=k>=0&&k<n?x[k]*win[i]:0}fft(re,im);const mg=new Float32Array(half+1);let e=0;for(let b=0;b<=half;b++){const m=Math.hypot(re[b],im[b]);mg[b]=m;e+=m*m}en[f]=e;spec[f]=mg}
    const idx=Array.from({length:fr},(_,i)=>i).sort((a,b)=>en[a]-en[b]).slice(0,Math.max(3,Math.floor(fr*.1))),noise=new Float32Array(half+1);
    for(let k=0;k<idx.length;k++){const sp=spec[idx[k]];for(let b=0;b<=half;b++)noise[b]+=sp[b]/idx.length}
    for(let f=0;f<fr;f++){const s=f*H-N+H;re.fill(0);im.fill(0);for(let i=0;i<N;i++){const k=s+i;re[i]=k>=0&&k<n?x[k]*win[i]:0}fft(re,im);
      for(let b=0;b<=half;b++){const m=Math.hypot(re[b],im[b]),g=m>1e-12?Math.max(floor,(m-alpha*noise[b])/m):1;re[b]*=g;im[b]*=g;if(b>0&&b<half){re[N-b]*=g;im[N-b]*=g}}
      for(let i=0;i<N;i++)im[i]=-im[i];fft(re,im);for(let i=0;i<N;i++){const k=s+i;if(k>=0&&k<n)out[k]+=re[i]/N*win[i]}}
    const norm=1/colaScale;
    for(let i=0;i<n;i++)x[i]=out[i]*norm}}
function compress(ch,sr,th,ratio,att,rel,makeup){const n=ch[0].length,ca=Math.exp(-1/(att*sr/1000)),cr=Math.exp(-1/(rel*sr/1000)),chCnt=ch.length;let env=0;
  for(let i=0;i<n;i++){let x=0;for(let c=0;c<chCnt;c++){const a=Math.abs(ch[c][i]);if(a>x)x=a}env=x>env?ca*env+(1-ca)*x:cr*env+(1-cr)*x;const d=g2db(env+1e-9)-th,g=db2g((d>0?-d*(1-1/ratio):0)+makeup);for(let c=0;c<chCnt;c++)ch[c][i]*=g}}
function limit(ch,sr,ceilDb,relMs){const n=ch[0].length,ce=db2g(ceilDb),L=Math.max(2,Math.round(.005*sr)),g=new Float32Array(n),chCnt=ch.length;
  for(let i=0;i<n;i++){let x=0;for(let c=0;c<chCnt;c++){const a=Math.abs(ch[c][i]);if(a>x)x=a}g[i]=x>ce?ce/x:1}
  const m=new Float32Array(n),q=new Int32Array(n);let head=0,tail=0;
  for(let i=n-1;i>=0;i--){while(tail>head&&g[q[tail-1]]>=g[i])tail--;q[tail++]=i;while(tail>head&&q[head]>i+L)head++;m[i]=g[q[head]]}
  let s=0;const sm=new Float32Array(n),rc=1-Math.exp(-1/(relMs*sr/1000)),halfL=Math.floor(L/2);let r=1;
  for(let i=0;i<n+L;i++){if(i<n)s+=m[i];if(i>=L)s-=m[i-L];const k=i-halfL;if(k>=0&&k<n){sm[k]=s/Math.min(L,i+1)}}
  for(let i=0;i<n;i++){const v=sm[i];r=v<r?v:r+(1-r)*rc;const gg=Math.min(r,g[i]);for(let c=0;c<chCnt;c++)ch[c][i]*=gg}
  const p=peakOf(ch);if(p>ce)gainAll(ch,ce/p)}
function fade(ch,sr,inS,outS){const n=ch[0].length,a=Math.min(n,Math.round(inS*sr)),b=Math.min(n,Math.round(outS*sr));for(let c=0;c<ch.length;c++){const x=ch[c];for(let i=0;i<a;i++)x[i]*=i/a;for(let i=0;i<b;i++)x[n-1-i]*=i/b}}
function balance(ch,b){if(ch.length<2||!b)return;const gl=b>0?1-b:1,gr=b<0?1+b:1,n=ch[0].length,l=ch[0],r=ch[1];for(let i=0;i<n;i++){l[i]*=gl;r[i]*=gr}}
/* цепочка: вызывается и для экспорта, и для предпрослушивания. Возвращает отчёт о применённом */
function process(ch,sr,fx,prog){const rep=[],P=(t,p)=>prog&&prog(t,p);
  if(fx.dc){P('DC',.05);dcRemove(ch);rep.push('убрана постоянная составляющая')}
  if(fx.nr){P('Шумоподавление',.1);denoise(ch,fx.nrAmt??.5);rep.push('шумоподавление')}
  if(fx.eq||fx.bass||fx.treble){P('Эквалайзер',.5);eq(ch,sr,{bands:fx.eq?fx.bands:null,bass:fx.bass?fx.bassDb:0,treble:fx.treble?fx.trebleDb:0});rep.push('эквалайзер')}
  if(fx.comp){P('Компрессор',.6);compress(ch,sr,fx.compTh,fx.compRatio,fx.compAtt,fx.compRel,fx.compMk);rep.push('компрессор')}
  if(fx.norm==='peak'){const p=peakOf(ch);if(p>0){gainAll(ch,db2g(fx.normPeak)/p);rep.push('нормализация пика до '+fx.normPeak+' дБFS')}}
  else if(fx.norm==='lufs'||fx.norm==='rg'){P('Громкость',.7);const t=fx.norm==='rg'?-18:fx.normLufs,l=loudness(ch,sr);if(isFinite(l)){gainAll(ch,db2g(t-l));rep.push((fx.norm==='rg'?'ReplayGain −18 LUFS':'LUFS '+t)+' (было '+l.toFixed(1)+')')}}
  if(fx.bal){balance(ch,fx.balVal);rep.push('баланс')}
  if(fx.lim){P('Лимитер',.85);limit(ch,sr,fx.limCeil,fx.limRel||80);rep.push('лимитер '+fx.limCeil+' дБFS')}
  if(fx.fade){fade(ch,sr,fx.fadeIn,fx.fadeOut);rep.push('fade')}
  return rep}
return{process,loudness,peakOf,db2g,g2db}})();
