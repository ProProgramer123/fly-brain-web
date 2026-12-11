// The fly brain point cloud from the Fly Brain homepage: real soma positions, firing in cascades.
// Shared look between the website and the app.
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce');
const D="C4MCEwU9DNOrFyLNDyLMCdNWD0aUB3RiFSK1FeVbFETdBrOsDIZeDQK0C0XaFfTVDDDbFMMtFOK8EBWmC7KUD2oyB0RVD2CjEpNlDNU0CbKeEGesFJYKEnnNDJZ7CdMNFFVsETImBwOMCiSyC1M9CAMTELjFFrPECQTuHAKMF4NqFmT1BoOzE0WlCuL0B5UGEfLEDudaCDJNCTJzCpStDlDkE2XGDED8F0MSBOW1HKVzCwYdF-HsDqHmBqfEF1OyE3KdFoK7EPZdDzdUDZgOFEX8DTLCD-IdEoKzCEUlFjRcBwIOC9LMCJHqHUMlF1JbCFK9CxNUD-DmB3LUFoRiCAR1F3ObCXKdHTTMBJHeGfZkDcDyD6cNGfdLCDY9CZLcGmWmEEbUFUVCEZIdFvTLATMVCoL0G2K-FUK0FXUSF1GtFFWzE2dNBqY8CwSmFZHUA8LKBxK9BTeLFuPdFHMcCVEeCZX0GgUKDqaVFjRTBjNtAYXMB3deAfNcE4TaCDLlB3K7CuNFGZIkFZUuFYTEDCcqERilHVNzF3KFD7EcBDZ-B1LkBpSaAOYtEgUbGPYVB6VEFrE2BgUcB6RaC1YlDgVDFXZdFjLMEhKWCLKkC8OiGNalEdqDChK1FtJcFSZuE5VcG4bCFxJdEYMrGQcdFzLEB3OWBGc8HONyDjclCtTrFiUlFmI0EnX-CYUkFgSKGYZFE3c7CTUVFqJkCRUWFTXEHVMyCOWdBRXbBWUVCzUEBiVGCQZ8AITaElC1AoYDCaStCYWMGhImF-H0GJTqEAGNCTETCDR9CYOMGBW-ELIEFMT6FTYdAUPrCVNlBoU8E2UuGAXME7SiBWUdEJcDCUW9AdWsEGYeDkI8GPH6FLWlFWXbHVOFGdd8ALVeD3LEFHHKCXZNCSXrBpHFEvKkGkVuByKEEZiaB7GdA4W7B2PFDZcEF5JmEbUkBELKHRUtDdHrHMY1FvI8CAJ2E8WsGuc6B0JtBbJDCBUtCeVEC2X-BqIEBjVaG_I1CpWzDIM9AmcsBDeuHLLsEAFyFkStCJDjBXX9G-KEHNUeHNSsBpNaC5Y1BXajG7RdEwlMC4W2AUWsHRPyF9YdEVgzCoNNGJbkDvdOBJUEHVUaCGadAudTElcNDSk8GgN2CSZkBdI6AeZtGJZDClDdHKY0BsTWHQMsB_SaE3LVDnGDBSI9B9J0DoHmCvKkFWYiHHOtAaQ7ByKVAsdcB4HeGJJUBNfKByF9FBLTBxPFCFIMGKVmFKCsCiHaGCV9CkHjFpF1FqScByT2G7bcHMSaHVWlCuVrFSZtA-a8AmcmDOI0ANP6DMHdB1LbCSaFBsZEB1UmAmZEB6KqBgU1FkIjHXVlBZJ8FzF2ASXcCLLCAwJ9DTFzCVT1A-WcAiZGA_c0B9EKBWT1GWWzBNelBYKkDHJ-BuIMBzVSDPEVGxIrCsENAcakGSd2B4JMB5Z6BlRtBnWDA0ZtDdIsHLNuBpI0F3LqHDaNCeTzBIcNAdZECSVWBjcsF8TiF-MFFPDLBvGNBRVcCAImE4UMAcMiBOZFBwbTDkbNBZYkB4Q-CoScG_ZyBkgNBoG7BUG1GOaEGoauCUC8B7HCEEStA0LzHQQlHSO0FyHWBwTkA4eKBGHFCPXLHJL1AzNECqVeA5RcCtD6BUUVF9IDA6PVDHXkEfHuAbR0DoDSFfWtG6Q7CKWFEKHUE9SmBnTUCNXKBmNVF5HjF0EVAvbMBwcGAGSMCKYyHWOtDTNLBoGVB5IUBtLmAQP0AsbiB8KVBZabBLfFGsZMEpJGAQO0A4H6BJelAwXjGrH1AQSkBSHGFgL8BXf6AwI1BCHjBYM1GbM0HBOmAwVsF1JyA0cNGkczBHU9BFTsEEKGCdC8BbZiFIL9BqHrAOU9AZbEAYVOBJe0EgjiAcUFAgZjClXlByW8AUTOFwJcBRHSA1JFA7d7BkKFAubMGPSmF6bMAeVKApb9BiPTBfI9BHfcCrU2F0a0EyGiDnF9DDDjBzb1Dsn0BhYmAdKkFyU6GUHdB-ITFIMVCoDsBWLGBsIkArbCDXb1FWLDBXH9A9UMBKHmHPOkHRS6BcQNGmdbD6FdBdZ8ArU2FhUsAVVSE-FlBRObBMH9GJOMB1TuBdaMF4UiG6a1CnW7BbS9GXWEBfcuDADEBqdaF0PVGhOzBhJ1DlnECQUmFSVMAxdCBZU1AQWDDGSNGAGMGZTeAQSEBpI6ArcdHLUbBZOlDGXMBsSmBAPcDmMSA-eVApcTB4OtEXhUAKSuAKVcALRqASUNBSXTBDXNBnW8GGHuHKRUFpIiFwJ1BdHrAuS1BDfEEdTuBqT8HZUKAsRNFEXzBSKdBXYEAWT-BHesBCPiA_PNAYY7DJFVBrIkBbMOE_BkAWSKHVRNE0I7BjZVAJScGRK-Ayc0CfX6GrWVCrHLA7RFFVLkCkXmBFTEEqFKBkINGlVjFQNNFDKMAoQeHMRcExTyArTtFXWrBSMdBlHUHGP2GUK0CiFSGaHlGQSrA3UdFgVUBVf2AKQ0G0WqEYDFBPK7GGZFCnLUCUZeFbE8AcXiBvSNBJU7A6cdBDPUBgKmBsPsAhN6AZWlBjdLBOVVEWDMA_dmBcbMBrK6BfIFDrlrF6F1GQVEFjH-F8IUHXT6GOXFBOVrAjadBiOsDXN-BbUEFfVqFKi9CxUzCpV1AyTcASVmBXWMBiTKBHPFAVVTB5JVAkZUB1TeFeF0FVKKGJL1ARTTCbZFC9IEBmZWGBIsHJNaBVL1HPMbBvUFGwQsCiEWG-PECuG6DnPdBPWDFkF1G1a8B8b-C_IkBTS6FhXtBST7BVHVDnJsBscWGQLcBkMKHSOFAMRzF8GlGPYsAeYWBkfkBpIyAPUdBfTLEgJVBtI0FgV2GkR8BNYCBUUdArVTBeU1BLNsBVXGC1FsGdIKELnNGxcDBlPdBaT0B2RmBEHsGUVKHXT1G-KDGAVVBAQUEJmWAVUkAhTyHWUlBYUjBYbtBZZEAeZGBlXkBIOiBdYVFtUzFQUtBbJ0BWbOCzE8F4UyBITdBjfjAORdBNNEB2Y-GSU8BfW6GVKlGNVrFsIFCfFMFfS2BPf8GoJaBqfNC4IbBkUlAmKEC7LGGRUUGdLaGNU9DsCjGeWlBaG8ByU2A6PkF6ZiBPKdB8ZDChDFA1TMCBTWF9XkBggCBwQVGeRDGdctBdPEAOPeBKOME-VaGYO1GbbDBee9G0JUAgR2BrYUE4KyGVGFGcd7BpRlHMWkB7YeAsO8BpS6B6UNBENDBbIdDfm8GgdGB1akBfZ6BLO9ByZzG-KtGsLUBbduCoX0CZYKDIE1B9ajBbZlB1WMGPOGBtI8FyV6GUP9Boe7Bba1BDU8EWGuBBVEDSISA3MlBYcrFLVVFpHEFpXuBnSkAqQKA1V9GUObF2YdGLVkF4FmHGW0HILiGGcFFHVLBvddCmWUBdf2FiYEEwEKGAW1B4VLF4ItBXTkFZEGAeXkGAUKCMZ9FdW7BPRtGUdEBfHeAna0FuIKC2DNBrVTGdM9D2EMB0QeGfM8BXQKGBTNFEFDEQTdB-QsA8R2Bqc8ASVSFLMlF9RTE_JdGISUGRP-EOjsAURKAvVtDsErGhVdBBSkDQFmAVWUERDKGMOFBZOjGsNVBkQEGoH2D6G8AcYKAqL9BXQjBoblBfP0FvJeGTHsFrX6DSnFBkPzF-b9FxXUFYaGHHMsDjG6FZaNGMbDCCbFElA0BqF2BFH0FvLyG7UVATOrBkKVFzTcAYWOASPMBdQSCRVVBNWLHVR1FoTkBnMGBqXEGbWKGJKFAcVrAnKlBhaUGBOWHEMcAdN6FyXdAXPrF8P9B9TcGlTmFcZ8EPEaFvX9ERDLF_OlHLV8CHTOBOIUDnCCCeK1BUKLF-OdC5IcBZNGF0REBRJSA-UdAkaDCRZ1B9WkBMUOCEXEHNPCCTTtBmNDA7OtFjasFwY-HOOMBNUaBbKVAgMrA3adGJHsAhaeC6EcDOD6HQMtG9ZjCJaVAQPkBnKmBaJ8EHIaAhZtG3VrBQLtGGQMAYO-BOJkCfYqBHOVHOOjA1cdCBbUEmTeBjLcBCeKHAL1GMXrBfY9FnXcBpI-BbL0BuKiCfDFBkPDBjM1A3NMGvauHAK8C7VyDgClF7LrF-OdF_aMCJa-B2UcFTViHJOtGOODEaBdFrSMCFV2CZY0GeTiGGcFC6LTF1c1EKJcATO2CMX0BeWqESCVGAeDETENFpa0GILuDfFcFHKaEHZVGJXrETIlAVU8BiJWB-W8EqH6AKVdF3T7BoJVCNbUHGPOGfPUF7NqASPVB3XjCpH1F-QkHLPeHFZkC2WKGBHlD5FzEqEtF7XsERBOBnd0F7NyDwJNAaVjGBJ1EQL0GuO-D6FkBRUyHNWFBpJTFSZ1DUJ8HAZWBnacFgaqDNJVBYQLF5J9GJOEEGD2DGEkDxEKATTtGCObGEH9GVJMEMEuGoY0BiXyGMTNG1KbGHZ1G0OUFiNOFSZkFDYSGNRdGCHrDYFNFGXkEOJmF8OsHMNyGGKFFaXTDvDNF6UMF5I-C_LsFnUyFuVlD7ZTDELFFwWUFOJ-BUakGxYCF-JdGIabDJHFGHU0GLTWGHYkAURKDrE9EaXLG9L1FiWMBASmDCD8EGESDTB9F5MjELiVFNNkEYfWFpKEESMCFWZVFhI7F9MNDZaMEnCWB8KsF4JCDvcFGcQLHRPlFNKsFDW-B8P0DHQyD3E9DDNDDwHlGGMUGubuGDPsF_JaFgTVGCGbFyLdGaM8HBVuEQHMFiMyHNXtGIMbETI1FJQcHNX-GxXkE9WiD0DlCzNjDPalFGUUECF2ExYEHPTaFWZtF1WjEpP1E-IMFlRmFmIsFuMKEuVFFbWTE0VdC5W8CGUOFXDMFIRiEoHdGAM7DHCtHHXsG-Z-F6L0HTS6FuLVGCajEmXFFvT0B-JWHaUMGiZqGjYlFZWjEYOdEwKkDXFeF-Z8GZd6GFIdEfNDGQa9GXeEGmcWHPPEHKQyDTK9F_ZTEYNlHDY0F7HuHJPcCgQKGKQ1FuIDFwHlGAJ0GeLOFtIUHLMyF5H1GNK7CuKVF7NcG1cGHAOUGNSKEpVtGkL7CnMVFyKMGudGGRMUGSWCAbUtGqSrHLL1GHXEGpMeAkZ0DmGaFtUlGBILHMX1GWXcF-YOGHR0EnKyEAD9GUO7AUVNGEIcF-XGB9bsHAY6FsatGdVjF5SFFxTkGwY2FqTsF9JyDONFGjNTG5U9GdX0GiJeB9XUDfJKD-HdHVUrCtKFGBZMGOImF7IMFxV6EtCFGDITDxblFSYEHAQ2DmEcFIYCEdHVEndrEImlC8c0Dnn-EbgME2dKE3ktDXnzEmblDBcUDqaODadsDxgqDrY1DTarDVnFDIb8DohOEanMD-mSDje1CwiLD8mtEaacEBf2ErckD2niD5mFEJZTD4lNDKf8DvnWC_cMEZf6DZgtD2l7DehtEhosEJZuDOm0ElkKEGn9EjirEtc9D4hcC9e-Egb8DtZCC7d1DnnLDiaVEvpsDLoeEwlcEsoqD4kNDToLENoFDqmcEwkODlpMEpnSE1eVFCjzDYbND6ncDygeElm0E3dCC5nFDTgrDeZtDdc8EShuDQk8D1Z6EjkVDtorD7jFDHm8EAgGErocD0hyErfdDvnjDpm1DoYED_luDin0EeiyDznNE2krEBh9DXjsDzleFHicDXbiD0dtEQpLEsjFEHaUEyguDfZ8DFkqDJmFDakLEbbVEnmsDveODrjkEpjaDZclEwlTE1nVDynED5amEQhcDWaSEHhVFDlLEpmFEEmEDgoWEYlUEWbCDfnlEIn7C-cVC7msDqj2D-mEDqaKDymVEopjECk9ElbkEGg-CvO8FElKEMbVDCoDDVmFDwZ8EBe-DngUD4k6";
const AL='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',LU={};
for(let i=0;i<64;i++)LU[AL[i]]=i;
const N=Math.floor(D.length/4),K=5;
const X=new Float32Array(N),Y=new Float32Array(N),Z=new Float32Array(N),O=new Float32Array(N);
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
for(let i=0;i<N;i++){
  const v=(LU[D[4*i]]<<18)|(LU[D[4*i+1]]<<12)|(LU[D[4*i+2]]<<6)|LU[D[4*i+3]];
  X[i]=((v>>12)-240)/235;Y[i]=(((v>>3)&511)-170)/235;O[i]=(v&7)/7;
  const e=Math.max(.04,1-X[i]*X[i]-(Y[i]/.72)**2);
  Z[i]=(rnd()*2-1)*Math.sqrt(e)*.5;
}
// k nearest neighbours: the "synapses" a spike can jump across
const NB=new Int16Array(N*K).fill(-1);
for(let i=0;i<N;i++){
  const bd=[],bj=[];
  for(let j=0;j<N;j++){
    if(j===i)continue;
    const dx=X[i]-X[j],dy=Y[i]-Y[j],dz=(Z[i]-Z[j])*.6,d=dx*dx+dy*dy+dz*dz;
    if(d>.012||(bd.length===K&&d>=bd[K-1]))continue;
    let p=bd.length;while(p>0&&bd[p-1]>d)p--;
    bd.splice(p,0,d);bj.splice(p,0,j);if(bd.length>K){bd.pop();bj.pop()}
  }
  for(let k=0;k<bj.length;k++)NB[i*K+k]=bj[k];
}
const REG={
  all:()=>true,
  sees:i=>Math.abs(X[i])>.5,
  thinks:i=>Math.abs(X[i])<.48&&Y[i]<.2,
  moves:i=>Math.abs(X[i])<.36&&Y[i]>.02
};
const sprite=(core,edge)=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,core);r.addColorStop(.25,edge);r.addColorStop(1,'rgba(127,240,207,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return c};
const DOT=sprite('rgba(200,255,238,1)','rgba(127,240,207,.75)'),GLOW=sprite('rgba(255,255,255,1)','rgba(127,240,207,.55)');
let pmx=0,pmy=0;
addEventListener('pointermove',e=>{pmx=e.clientX/innerWidth-.5;pmy=e.clientY/innerHeight-.5},{passive:true});
const ease=t=>1-Math.pow(1-t,4);

function makeBrain(cv,opt){
  const ctx=cv.getContext('2d');
  let W=0,H=0,mode='all',raf=0,last=0,t0=0,mx=0,my=0,ev=[],links=[];
  const act=new Float32Array(N),ref=new Float32Array(N),dim=new Float32Array(N).fill(1),tgt=new Float32Array(N).fill(1);
  const px=new Float32Array(N),py=new Float32Array(N),pf=new Float32Array(N);
  const SX=new Float32Array(N),SY=new Float32Array(N),SZ=new Float32Array(N);
  for(let i=0;i<N;i++){const a=Math.random()*6.283,b=Math.acos(Math.random()*2-1),r=1.6+Math.random()*1.4;SX[i]=r*Math.sin(b)*Math.cos(a);SY[i]=r*Math.cos(b);SZ[i]=r*Math.sin(b)*Math.sin(a)}
  const size=()=>{const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=Math.max(1,Math.round(W*d));cv.height=Math.max(1,Math.round(H*d));ctx.setTransform(d,0,0,d,0,0);if(RM)draw(performance.now())};
  function fire(i,now,from){
    if(ref[i]>now)return;
    act[i]=1;ref[i]=now+520;
    if(from>=0)links.push(from,i,now);
    for(let k=0;k<K;k++){const j=NB[i*K+k];if(j<0)break;if(ev.length<1500&&Math.random()<.25*(.35+.65*tgt[j]))ev.push(now+30+Math.random()*70,j,i)}
  }
  function pick(){for(let t=0;t<10;t++){const i=Math.random()*N|0;if(tgt[i]>.5)return i}return Math.random()*N|0}
  function draw(now){
    if(!t0)t0=now;
    const dt=Math.min(50,now-(last||now));last=now;
    const intro=RM||!opt.intro?1:ease(Math.min(1,(now-t0)/2600));
    let n=(mode==='all'?9:13)*dt/1000*(intro>.85?1:0);
    while(n>0){if(Math.random()<n)fire(pick(),now,-1);n-=1}
    if(ev.length){const due=[],keep=[];for(let q=0;q<ev.length;q+=3)(ev[q]<=now?due:keep).push(ev[q],ev[q+1],ev[q+2]);ev=keep;for(let q=0;q<due.length;q+=3)fire(due[q+1],now,due[q+2])}
    const dec=Math.exp(-dt/240);
    mx+=(pmx-mx)*.04;my+=(pmy-my)*.04;
    const ry=Math.sin(now*.00021)*.42+mx*.6+(1-intro)*2.4,rx=-.1+my*.3+(1-intro)*.6;
    const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx);
    const sc=Math.min(W/2.3,H/1.62)*(opt.zoom||1),ox=W/2,oy=H/2;
    ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,W,H);
    for(let i=0;i<N;i++){
      let x=X[i],y=Y[i],z=Z[i];
      if(intro<1){x=SX[i]+(x-SX[i])*intro;y=SY[i]+(y-SY[i])*intro;z=SZ[i]+(z-SZ[i])*intro}
      const x1=x*cy-z*sy,z1=x*sy+z*cy,y1=y*cx-z1*sx,z2=y*sx+z1*cx,f=2.8/(2.8+z2);
      px[i]=ox+x1*sc*f;py[i]=oy+y1*sc*f;pf[i]=f;
      act[i]*=dec;dim[i]+=(tgt[i]-dim[i])*.06;
    }
    const s=Math.max(2.2,sc*.011);
    for(let i=0;i<N;i++){
      const f=pf[i];ctx.globalAlpha=Math.min(1,(.3+.6*O[i])*(.18+.82*dim[i])*(.5+.6*(f-.75))*Math.min(1,intro*1.6));
      const r=s*f;ctx.drawImage(DOT,px[i]-r,py[i]-r,r*2,r*2);
    }
    ctx.globalCompositeOperation='lighter';
    const keep=[];ctx.lineWidth=1;
    for(let q=0;q<links.length;q+=3){
      const age=now-links[q+2];if(age>320)continue;keep.push(links[q],links[q+1],links[q+2]);
      const a=links[q],b=links[q+1];ctx.globalAlpha=(1-age/320)*.55*(.3+.7*dim[b]);ctx.strokeStyle='#7ff0cf';
      ctx.beginPath();ctx.moveTo(px[a],py[a]);ctx.lineTo(px[b],py[b]);ctx.stroke();
    }
    links=keep;
    for(let i=0;i<N;i++){
      const a=act[i];if(a<.04)continue;
      const r=(3+s*5.5*a)*pf[i];ctx.globalAlpha=a*(.35+.65*dim[i]);ctx.drawImage(GLOW,px[i]-r,py[i]-r,r*2,r*2);
      if(mode==='moves'&&tgt[i]>.5&&a>.25){ctx.globalAlpha=a*.5;ctx.strokeStyle='#d9fff4';ctx.beginPath();ctx.moveTo(px[i],py[i]);ctx.lineTo(px[i],py[i]+a*s*26);ctx.stroke()}
    }
    ctx.globalAlpha=1;
  }
  const loop=now=>{raf=requestAnimationFrame(loop);draw(now)};
  const vio=new IntersectionObserver(es=>{const v=es[es.length-1].isIntersecting;if(RM)return;if(v&&!raf){last=0;raf=requestAnimationFrame(loop)}else if(!v&&raf){cancelAnimationFrame(raf);raf=0}});
  const ro=new ResizeObserver(size);ro.observe(cv);vio.observe(cv);
  return{setMode(m){mode=m;const f=REG[m]||REG.all;for(let i=0;i<N;i++)tgt[i]=f(i)?1:.1;const now=performance.now();for(let k=0;k<(RM?40:7);k++)fire(pick(),now,-1);if(RM)draw(now)}};
}


export { makeBrain };
