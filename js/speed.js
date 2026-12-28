/* DatabaseVerse Speed Test — browser estimate vs nearest Cloudflare edge.
   Ping: timed tiny downloads. Download: parallel streamed fetches, bytes/time.
   Upload: XHR progress on generated payload. No IP is displayed or stored. */
const $=id=>document.getElementById(id);
const DOWN='https://speed.cloudflare.com/__down?bytes=';
const UP='https://speed.cloudflare.com/__up';
let running=false,last=null;
const autostart=['1','true','yes'].includes((new URLSearchParams(location.search).get('autostart')||'').toLowerCase());
const fmt=(n,d=1)=>n==null||!isFinite(n)?'—':Number(n).toFixed(d);
function gauge(mbps){const v=Math.max(0,Math.min(1000,mbps||0));const ang=-90+(Math.log10(v+1)/3)*180;$('spNeedle').style.transform=`rotate(${ang}deg)`;$('spBig').textContent=fmt(mbps,mbps<10?2:1);}
function phase(t,p){$('spPhase').textContent=t;$('spBar').style.width=(p||0)+'%';}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
async function pingTest(){const times=[];let colo='',city='';
 for(let i=0;i<8;i++){const t0=performance.now();try{const r=await fetch(DOWN+'1&r='+Math.random(),{cache:'no-store'});await r.arrayBuffer();times.push(performance.now()-t0);colo=r.headers.get('cf-meta-colo')||colo;city=r.headers.get('cf-meta-city')||city;}catch(e){}phase(`Measuring ping… ${i+1}/8`,5+i*2);}
 if(!times.length)throw new Error('ping failed');
 const ping=median(times);const jitter=times.length>1?times.slice(1).reduce((s,v,i)=>s+Math.abs(v-times[i]),0)/(times.length-1):0;
 return{ping,jitter,colo,city};}
async function downloadTest(){let bytes=0;const t0=performance.now();const ctrl=new AbortController();const deadline=setTimeout(()=>ctrl.abort(),9000);
 const worker=async()=>{while(performance.now()-t0<8500&&bytes<60e6){try{const r=await fetch(DOWN+'10000000&r='+Math.random(),{cache:'no-store',signal:ctrl.signal});const rd=r.body.getReader();while(true){const{done,value}=await rd.read();if(done)break;bytes+=value.length;const s=(performance.now()-t0)/1000;if(s>0.4)gauge(bytes*8/s/1e6);phase('Measuring download…',25+Math.min(35,s*4));if(performance.now()-t0>8500){ctrl.abort();break;}}}catch(e){break;}}};
 await Promise.all([worker(),worker(),worker(),worker()]);clearTimeout(deadline);
 const s=(performance.now()-t0)/1000;if(bytes<10000)throw new Error('download failed');return bytes*8/s/1e6;}
function uploadTest(){return new Promise(resolve=>{let loaded=0;const t0=performance.now();const payload=new Blob(['x'.repeat(8e6)],{type:'text/plain'});let done=0;const xhrs=[];
 const finish=()=>{const s=(performance.now()-t0)/1000;resolve(loaded>10000?loaded*8/s/1e6:null);};
 const timer=setTimeout(()=>{xhrs.forEach(x=>x.abort());finish();},9000);
 for(let i=0;i<2;i++){const x=new XMLHttpRequest();xhrs.push(x);let prev=0;x.open('POST',UP);x.upload.onprogress=e=>{loaded+=e.loaded-prev;prev=e.loaded;const s=(performance.now()-t0)/1000;if(s>0.4)gauge(loaded*8/s/1e6);phase('Measuring upload…',65+Math.min(30,s*3.5));};
  x.onload=x.onerror=x.onabort=()=>{if(++done===2){clearTimeout(timer);finish();}};x.send(payload);}});}
function verdict(d){return d>=100?'Excellent — 4K streaming, big downloads, everything flies 🚀':d>=50?'Great — smooth 4K, gaming and video calls':d>=25?'Good — HD streaming and calls are comfortable':d>=10?'Okay — HD video works, big downloads take a while':'Slow — check Wi-Fi signal, restart router, or move closer';}
function history(){try{return JSON.parse(localStorage.getItem('dv-speed-history')||'[]');}catch(e){return[];}}
function renderHistory(){const h=history();$('spHistory').innerHTML=h.length?'<table><tr><th>When</th><th>↓ Mbps</th><th>↑ Mbps</th><th>Ping</th></tr>'+h.map(r=>`<tr><td>${new Date(r.at).toLocaleString()}</td><td>${fmt(r.down)}</td><td>${fmt(r.up)}</td><td>${fmt(r.ping,0)} ms</td></tr>`).join('')+'</table>':'<p>No tests yet on this device.</p>';}
async function run(){if(running)return;running=true;$('spStart').disabled=true;$('spStart').textContent='⏳ Testing…';$('spVerdict').textContent='';const rp=$('spResultPanel');if(rp)rp.hidden=true;
 document.dispatchEvent(new CustomEvent('dv:speed',{detail:{event:'speedTestStarted'}}));
 try{const p=await pingTest();$('spPing').textContent=fmt(p.ping,0)+' ms';$('spJitter').textContent=fmt(p.jitter,0)+' ms';
  if(p.city||p.colo)$('spServer').textContent=`Nearest edge server: ${p.city||''} ${p.colo?'('+p.colo+')':''} — via Cloudflare's public speed endpoints. Your IP is not shown or stored.`;
  const down=await downloadTest();gauge(down);$('spDown').textContent=fmt(down)+' Mbps';
  const up=await uploadTest();$('spUp').textContent=up?fmt(up)+' Mbps':'— (blocked)';
  if(up)gauge(up);phase('Done ✓',100);$('spVerdict').textContent=verdict(down);
  last={at:Date.now(),down,up,ping:p.ping,jitter:p.jitter};
  showResultPanel();
  const h=[last,...history()].slice(0,10);localStorage.setItem('dv-speed-history',JSON.stringify(h));renderHistory();
  document.dispatchEvent(new CustomEvent('dv:speed',{detail:{event:'speedTestCompleted',down:Math.round(down),up:up?Math.round(up):null,ping:Math.round(p.ping)}}));
 }catch(e){phase('Test failed — check connection / ad-blocker, then retry.',0);}
 running=false;$('spStart').disabled=false;$('spStart').textContent='↻ Run again';}
function showResultPanel(){const rp=$('spResultPanel');if(!rp||!last)return;$('spResultSummary').textContent=`↓ ${fmt(last.down)} Mbps · ↑ ${fmt(last.up)} Mbps · Ping ${fmt(last.ping,0)} ms · Jitter ${fmt(last.jitter,0)} ms`;rp.hidden=false;rp.scrollIntoView({behavior:'smooth',block:'center'});}
function shareText(){return last?`My internet speed: ↓ ${fmt(last.down)} Mbps · ↑ ${fmt(last.up)} Mbps · ping ${fmt(last.ping,0)} ms — tested free on DatabaseVerse https://databaseverse.com/speed?autostart=1`:'Test your internet speed free: https://databaseverse.com/speed?autostart=1';}
document.addEventListener('DOMContentLoaded',()=>{renderHistory();gauge(0);
 $('spStart').addEventListener('click',run);
 $('spCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(shareText());$('spCopy').textContent='Copied ✓';}catch(e){}});
 $('spWhats').addEventListener('click',()=>window.open('https://wa.me/?text='+encodeURIComponent(shareText()),'_blank'));
 $('spShare').addEventListener('click',async()=>{if(navigator.share)try{await navigator.share({title:'My internet speed',text:shareText()});}catch(e){}else $('spCopy').click();});
 const rw=$('spResultWhats');if(rw)rw.addEventListener('click',()=>$('spWhats').click());
 const rc=$('spResultCopy');if(rc)rc.addEventListener('click',async()=>{await $('spCopy').click();rc.textContent='Copied ✓ — paste it in WhatsApp';});
 const rs=$('spResultShare');if(rs)rs.addEventListener('click',()=>$('spShare').click());
 if(autostart){document.body.classList.add('dv-speed-autostart');phase('Auto-starting your speed test…',2);$('spStart').textContent='⏳ Auto-starting…';setTimeout(()=>{const card=$('dv-speed');if(card)card.scrollIntoView({behavior:'smooth',block:'start'});run();},350);}
});
