/** js/radar.js — AI & Market Radar UI, rendered from js/radar-data.js. */
'use strict';
import { RADAR_META, RADAR_CATEGORIES, RADAR_ENTRIES } from './radar-data.js';
import { radarRelevance, loadProfile } from './intelligence.js';

function radarEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

export const RADAR_INDEX = [
  {group:'Radar',title:'AI & Market Radar',sub:'Models, agents, free credits, research and market themes',hay:'radar ai market news models agents free credits tokens offers trends',href:'radar.html'},
  {group:'Radar',title:'Free tokens & credits tracker',sub:'Official free-tier pages, verified dates, terms change',hay:'free tokens credits offers free tier quota verify',href:'radar.html#free-credits'},
  ...RADAR_ENTRIES.map(e=>({group:'Radar · '+e.category,title:e.title,sub:e.summary,
    hay:`${e.title} ${e.category} ${e.summary} ${e.tags.join(' ')}`.toLowerCase(),href:'radar.html#radar-feed'})),
];

function radarInterests(){
  const p=loadProfile();
  const fromProfile=Object.keys(p.interests||{});
  const fromSearch=(p.searches||[]).join(' ').toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2);
  return [...new Set([...fromProfile,...(p.skills||[]),...fromSearch,'ai','agents','free credits'])];
}
function radarCard(e,rel){
  return `<article class="radar-card glass" data-radar-card data-cat="${radarEsc(e.category)}">
    <div class="radar-meta"><span>${radarEsc(e.category)}</span><span>·</span><span>${radarEsc(e.date)}</span><span>·</span><span>${'●'.repeat(e.signal)}${'○'.repeat(5-e.signal)} signal</span>${e.evergreen?'<span>· evergreen watch</span>':''}${rel?`<span class="relevance-badge" data-relevance="${rel.score}">${rel.score}% for you</span>`:''}</div>
    <h3>${radarEsc(e.title)}</h3><p>${radarEsc(e.summary)}</p>
    <div class="chip-row">${e.tags.map(t=>`<span class="chip">${radarEsc(t)}</span>`).join('')}</div>
    ${rel?`<p class="why-this">Why this: ${radarEsc(rel.reasons.join(' · '))}</p>`:''}
    <p style="margin-top:.6rem"><a class="pv-link" href="${radarEsc(e.source.url)}" ${e.source.url.startsWith('http')?'target="_blank" rel="noopener"':''}>${radarEsc(e.source.name)} — official source ↗</a></p>
  </article>`;
}

function radarInitApp(){
  const host=document.getElementById('radarApp'); if(!host) return;
  const cats=['All',...RADAR_CATEGORIES];
  host.innerHTML=`
   <div class="builder-panel glass" style="margin-bottom:1rem;display:flex;gap:1rem;flex-wrap:wrap;align-items:center;justify-content:space-between">
     <div><b>Last updated ${radarEsc(RADAR_META.lastUpdated)}</b><div class="note">${radarEsc(RADAR_META.cadence)}</div></div>
     <span class="chip">${RADAR_ENTRIES.length} tracked signals</span>
   </div>
   <div class="radar-tools" role="search">
     <input id="radarSearch" type="search" placeholder="Search the radar — free credits, agents, chips, RAG…" aria-label="Search radar entries">
   </div>
   <div class="chip-row" id="radarFilters" role="group" aria-label="Filter radar by category" style="margin-bottom:1.2rem">
     ${cats.map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-radar-cat="${radarEsc(c)}">${radarEsc(c)}</button>`).join('')}
     <button type="button" class="chip" id="radarForYou" aria-pressed="false">✦ For you</button>
   </div>
   <p class="note" id="radarCount" aria-live="polite" style="margin-bottom:1rem"></p>
   <div class="radar-grid" id="radarFeed">${RADAR_ENTRIES.map(e=>radarCard(e)).join('')}</div>
   <p class="note" id="radarEmpty" hidden>No signals match — try “free”, “agent” or clear the filter.</p>`;
  let active='All', forYou=false;
  const feed=host.querySelector('#radarFeed'), count=host.querySelector('#radarCount'), empty=host.querySelector('#radarEmpty');
  function render(){
    const q=host.querySelector('#radarSearch').value.trim().toLowerCase();
    const terms=q.split(/\s+/).filter(Boolean);
    let list=RADAR_ENTRIES.filter(e=>(active==='All'||e.category===active)&&terms.every(t=>`${e.title} ${e.category} ${e.summary} ${e.tags.join(' ')}`.toLowerCase().includes(t)));
    const interests=radarInterests();
    const rels=new Map(list.map(e=>[e.title,radarRelevance(e,interests)]));
    if(forYou) list=[...list].sort((a,b)=>rels.get(b.title).score-rels.get(a.title).score);
    feed.innerHTML=list.map(e=>radarCard(e,forYou?rels.get(e.title):null)).join('');
    count.textContent=`${list.length} signal${list.length===1?'':'s'}${active!=='All'?' in '+active:''}${q?' matching “'+q+'”':''}${forYou?' · ranked for you (on-device)':''}`;
    empty.hidden=list.length>0;
  }
  host.querySelectorAll('[data-radar-cat]').forEach(btn=>btn.addEventListener('click',()=>{
    active=btn.dataset.radarCat;
    host.querySelectorAll('[data-radar-cat]').forEach(b=>b.classList.toggle('active',b===btn));
    render();
  }));
  host.querySelector('#radarForYou')?.addEventListener('click',e=>{
    forYou=!forYou;
    e.currentTarget.classList.toggle('active',forYou);
    e.currentTarget.setAttribute('aria-pressed',String(forYou));
    render();
  });
  host.querySelector('#radarSearch').addEventListener('input',render);
  render();
}

function radarInitCredits(){
  const host=document.getElementById('radarCredits'); if(!host) return;
  const list=RADAR_ENTRIES.filter(e=>e.category==='Free credits');
  host.innerHTML=`<div class="radar-grid">${list.map(e=>radarCard(e)).join('')}</div>
   <p class="note" style="margin-top:1rem">Policy: we never publish an amount here until it has been read on the provider's official page, with the verification date shown on the card. Free tiers, quotas and eligibility change often — always verify current terms before building on them.</p>`;
}

function radarInitHeat(){
  const host=document.getElementById('radarHeat'); if(!host) return;
  const rows=RADAR_CATEGORIES.map(cat=>{
    const items=RADAR_ENTRIES.filter(e=>e.category===cat);
    const heat=items.length?Math.round(items.reduce((a,e)=>a+e.signal,0)/items.length/5*100):0;
    return {cat,n:items.length,heat};
  }).sort((a,b)=>b.heat-a.heat);
  host.innerHTML=`<div class="builder-panel glass"><h3 style="margin-bottom:1rem">Signal heat by category</h3>
   ${rows.map(r=>`<div class="heat-row"><span>${radarEsc(r.cat)}</span><div class="meter"><i style="width:${r.heat}%"></i></div><span>${r.n} tracked</span></div>`).join('')}
   <p class="note" style="margin-top:.8rem">Editorial heat = how much builders should care this cycle, from tracked signal strength. Not a price, ranking or investment signal.</p></div>`;
}

function radarInitTimeline(){
  const host=document.getElementById('radarTimeline'); if(!host) return;
  const items=[...RADAR_ENTRIES].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
  host.innerHTML=`<div class="timeline">${items.map(e=>`<article><div class="radar-meta"><span>${radarEsc(e.date)}</span><span>·</span><span>${radarEsc(e.category)}</span></div><h3 style="margin:.3rem 0">${radarEsc(e.title)}</h3><p style="color:var(--text-2);font-size:.92rem">${radarEsc(e.summary)}</p></article>`).join('')}</div>
   <h3 style="margin:2rem 0 .8rem">Update log</h3>
   <div class="timeline">${RADAR_META.updateLog.map(u=>`<article><div class="radar-meta"><span>${radarEsc(u.date)}</span></div><p style="color:var(--text-2)">${radarEsc(u.note)}</p></article>`).join('')}</div>`;
}

export function initRadar(){
  try{ radarInitApp(); radarInitCredits(); radarInitHeat(); radarInitTimeline(); }
  catch(e){ /* radar must never break the site */ }
}
