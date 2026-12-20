/** js/labs.js — JOIN visualizer + cache simulator for architecture.html. */
'use strict';

function labEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

export const LAB_INDEX=[
  {group:'Concept Labs',title:'JOIN Visualizer',sub:'Inner, left, right and full joins, row by row',hay:'join visualizer inner left right full sql tables',href:'architecture.html#join-lab'},
  {group:'Concept Labs',title:'Cache Simulator',sub:'Hit rate, TTL and stampedes you can feel',hay:'cache simulator hit miss ttl stampede redis',href:'architecture.html#cache-lab'},
];

const JOIN_USERS=[[1,'Asha'],[2,'Ben'],[3,'Chin'],[4,'Dana']];
const JOIN_ORDERS=[[101,1,'Keyboard'],[102,1,'Mouse'],[103,3,'Monitor'],[104,9,'Ghost order']];
function labInitJoin(){
  const host=document.getElementById('joinLab'); if(!host) return;
  host.innerHTML=`<div class="chip-row" role="group" aria-label="Join type" style="margin-bottom:1rem">
    ${['INNER','LEFT','RIGHT','FULL'].map((t,i)=>`<button type="button" class="chip${i===0?' active':''}" data-join="${t}">${t} JOIN</button>`).join('')}</div>
   <div id="joinStage" aria-live="polite"></div>`;
  const stage=host.querySelector('#joinStage');
  function render(type){
    const rows=[];
    JOIN_USERS.forEach(([id,name])=>{
      const mine=JOIN_ORDERS.filter(o=>o[1]===id);
      if(mine.length) mine.forEach(o=>rows.push([name,o[0],o[2],true]));
      else if(type==='LEFT'||type==='FULL') rows.push([name,'—','(no orders)',false]);
    });
    if(type==='RIGHT'||type==='FULL') JOIN_ORDERS.filter(o=>!JOIN_USERS.some(u=>u[0]===o[1])).forEach(o=>rows.push(['(no user)',o[0],o[2],false]));
    stage.innerHTML=`<div class="bento">
      <div class="half"><h3 style="margin-bottom:.6rem">users</h3><table class="lab-table"><tr><th>id</th><th>name</th></tr>${JOIN_USERS.map(u=>`<tr><td>${u[0]}</td><td>${u[1]}</td></tr>`).join('')}</table></div>
      <div class="half"><h3 style="margin-bottom:.6rem">orders</h3><table class="lab-table"><tr><th>id</th><th>user_id</th><th>item</th></tr>${JOIN_ORDERS.map(o=>`<tr><td>${o[0]}</td><td>${o[1]}</td><td>${o[2]}</td></tr>`).join('')}</table></div>
      <div class="full"><h3 style="margin:.6rem 0">Result — ${type} JOIN (${rows.length} rows)</h3>
      <table class="lab-table"><tr><th>user</th><th>order</th><th>item</th></tr>${rows.map(r=>`<tr class="${r[3]?'hit':'miss'}"><td>${labEsc(r[0])}</td><td>${r[1]}</td><td>${labEsc(r[2])}</td></tr>`).join('')}</table>
      <p class="note" style="margin-top:.7rem">${{INNER:'Only matched pairs survive — Ben, Dana and the ghost order vanish.',LEFT:'Every user survives; unmatched orders side becomes NULL.',RIGHT:'Every order survives — including the ghost order with no user.',FULL:'Everything survives; NULLs fill both gaps.'}[type]}</p></div></div>`;
  }
  host.querySelectorAll('[data-join]').forEach(btn=>btn.addEventListener('click',()=>{
    host.querySelectorAll('[data-join]').forEach(b=>b.classList.toggle('active',b===btn));
    render(btn.dataset.join);
  }));
  render('INNER');
}

function labInitCache(){
  const host=document.getElementById('cacheLab'); if(!host) return;
  host.innerHTML=`<div class="builder"><div class="builder-panel glass"><h3>Traffic controls</h3>
   <div class="field"><label for="cacheKeys">Hot keys · <span id="cacheKeysVal">5</span></label><input id="cacheKeys" type="range" min="1" max="50" value="5"></div>
   <div class="field"><label for="cacheTtl">TTL seconds · <span id="cacheTtlVal">30</span></label><input id="cacheTtl" type="range" min="1" max="300" value="30"></div>
   <div class="field"><label for="cacheReq">Requests · <span id="cacheReqVal">1000</span></label><input id="cacheReq" type="range" min="100" max="10000" step="100" value="1000"></div>
   <button type="button" class="btn btn-amber" id="cacheRun">Simulate traffic</button>
   <p class="note" style="margin-top:.8rem">Zipf-ish traffic: a few keys get most requests, like real products.</p></div>
   <div class="builder-panel glass"><h3>Result</h3><div id="cacheStage" aria-live="polite"></div></div></div>`;
  const stage=host.querySelector('#cacheStage');
  function run(){
    const keys=+host.querySelector('#cacheKeys').value, ttl=+host.querySelector('#cacheTtl').value, req=+host.querySelector('#cacheReq').value;
    host.querySelector('#cacheKeysVal').textContent=keys; host.querySelector('#cacheTtlVal').textContent=ttl; host.querySelector('#cacheReqVal').textContent=req;
    const cache=new Map(); let hits=0,misses=0; const windowSec=120;
    for(let i=0;i<req;i++){
      const t=i/req*windowSec;
      const k=Math.min(keys-1,Math.floor(Math.pow(Math.random(),2.2)*keys));
      if(cache.has(k)&&t-cache.get(k)<ttl) hits++;
      else { misses++; cache.set(k,t); }
    }
    const rate=Math.round(hits/req*100);
    stage.innerHTML=`<div class="score-grid"><div class="score"><b>${rate}%</b><span>Cache hit rate</span></div>
     <div class="score"><b>${misses}</b><span>Origin / DB hits</span></div>
     <div class="score"><b>${hits}</b><span>Served from cache</span></div></div>
     <div class="meter" style="margin-top:1rem"><i style="width:${rate}%"></i></div>
     <p class="note" style="margin-top:.8rem">${rate>=90?'Excellent — the database barely notices this traffic. Watch stampedes when hot keys expire together; jitter TTLs.':rate>=70?'Good. Longer TTL or fewer hot keys pushes this higher — at the cost of staleness.':'Weak — too many keys or TTL too short. Cache the hot path, not everything.'}</p>`;
  }
  host.querySelectorAll('input').forEach(el=>el.addEventListener('input',run));
  host.querySelector('#cacheRun').addEventListener('click',run);
  run();
}

export function initLabs(){
  try{ labInitJoin(); labInitCache(); }catch(e){ /* labs must never break the site */ }
}
