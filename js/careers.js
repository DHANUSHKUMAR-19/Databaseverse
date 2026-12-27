/** js/careers.js — Careers & Jobs Hub UI from js/jobs-data.js (bot-updated). */
'use strict';
import { JOBS_META, JOB_CATEGORIES, JOBS } from './jobs-data.js';
import { showToast } from './nav.js';
import { jobMatch, skillGaps, loadProfile, recordSignal } from './intelligence.js';

function jobEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

export const CAREERS_INDEX=[
  {group:'Careers',title:'Careers & Jobs Hub',sub:'Latest backend, data, AI and DevOps openings',hay:'careers jobs hub openings hiring backend data ai devops remote india',href:'careers.html'},
  {group:'Careers',title:'Saved jobs',sub:'Your bookmarked openings',hay:'saved bookmarked jobs shortlist',href:'careers.html#jobs'},
  {group:'Careers',title:'Resume & interview checklist',sub:'Get application-ready',hay:'resume checklist interview prep career roadmap',href:'careers.html#career-kit'},
  ...JOBS.slice(0,20).map(j=>({group:'Jobs · '+j.category,title:`${j.title} — ${j.company}`,sub:`${j.location} · ${j.level} · via ${j.source}`,
    hay:`${j.title} ${j.company} ${j.location} ${j.category} ${j.tags.join(' ')}`.toLowerCase(),href:'careers.html#jobs'})),
];

const PATH_FOR={Backend:'Backend Engineer',Data:'Data Engineer','AI/ML':'AI Engineer',DevOps:'Backend Engineer','Full-stack':'Backend Engineer',Database:'Backend Engineer'};

const SKILL_CHIPS=['Python','JavaScript','TypeScript','Java','Go','SQL','PostgreSQL','React','Node.js','AWS','Docker','Kubernetes','Machine Learning','AI','Data Engineering','Backend','DevOps','System Design'];
function jobCard(j,saved,match){
  return `<article class="radar-card glass" data-job-card data-company="${jobEsc(j.company)}" data-title="${jobEsc(j.title)}" data-location="${jobEsc(j.location)}" data-category="${jobEsc(j.category)}" data-level="${jobEsc(j.level)}">
    <div class="radar-meta"><span>${jobEsc(j.category)}</span><span>·</span><span>${jobEsc(j.level)}</span><span>·</span><span>${jobEsc(j.workType)}</span><span>·</span><span>Posted ${jobEsc(j.posted)}</span></div>
    <h3>${jobEsc(j.title)}</h3>
    <p><b style="color:var(--text)">${jobEsc(j.company)}</b> · ${jobEsc(j.location)}</p>
    <div class="chip-row">${j.tags.map(t=>`<span class="chip">${jobEsc(t)}</span>`).join('')}${match&&match.score!==null?`<span class="match-badge${match.score>=60?'':match.score>=35?' match-mid':' match-low'}" data-match-score="${match.score}">${match.score}% match</span>`:''}</div>
    ${match&&match.score!==null?`<p class="match-reasons">${jobEsc(match.reasons[0]||'')}${match.missing.length?` · Grow into: ${jobEsc(match.missing.slice(0,3).join(', '))}`:''}</p>`:''}
    <p class="note">Matches the <a class="pv-link" href="${j.category==='Data'?'data-engineering.html#de-path':'worlds.html#learning-paths'}">${jobEsc(PATH_FOR[j.category]||'Backend Engineer')} path</a> · via ${jobEsc(j.source)}</p>
    <div style="display:flex;gap:.55rem;flex-wrap:wrap;margin-top:.4rem">
      <a class="btn btn-amber" href="${jobEsc(j.applyUrl)}" target="_blank" rel="noopener">View &amp; apply ↗</a>
      <button type="button" class="btn btn-ghost" data-save-job="${jobEsc(j.id)}" aria-pressed="${saved.includes(j.id)}">${saved.includes(j.id)?'★ Saved':'☆ Save'}</button>
    </div></article>`;
}

function careersInitJobs(){
  const host=document.getElementById('jobsApp'); if(!host) return;
  let saved=[]; try{ saved=JSON.parse(localStorage.getItem('dv-saved-jobs')||'[]'); }catch(e){}
  const companies=[...new Set(JOBS.map(j=>j.company))].sort();
  host.innerHTML=`
   <div class="builder-panel glass" style="margin-bottom:1rem;display:flex;gap:1rem;flex-wrap:wrap;align-items:center;justify-content:space-between">
     <div><b>${JOBS.length} openings · Last updated ${jobEsc(JOBS_META.lastUpdated)}</b>
     <div class="note">Auto-refreshed daily by the Verse update bot from ${jobEsc((JOBS_META.sources||[]).join(' · '))}. ${jobEsc(JOBS_META.note||'')}</div></div>
     <span class="chip" id="savedCount">${saved.length} saved</span>
   </div>
   <div class="builder-panel glass skill-picker" id="skillPicker">
     <h3>✦ Your skills — get match scores</h3>
     <p class="note">Pick what you know; every opening gets a match % with reasons, and we’ll surface the skills employers here want most. Stored only in your browser.</p>
     <div class="chip-row" role="group" aria-label="Select your skills">
       ${SKILL_CHIPS.map(sk=>`<button type="button" class="chip" data-skill-chip="${jobEsc(sk)}" aria-pressed="false">${jobEsc(sk)}</button>`).join('')}
     </div>
     <div class="skill-gaps" id="skillGaps" aria-live="polite"></div>
   </div>
   <div class="radar-tools" role="search">
     <input id="jobSearch" type="search" placeholder="Search roles, companies, skills — try “python”, “AI”, “India”…" aria-label="Search jobs">
     <select id="jobSort" aria-label="Sort jobs" style="padding:.8rem 1rem;border-radius:999px;background:rgba(0,0,0,.28);color:var(--text);border:1px solid var(--glass-border)">
       <option value="newest">Newest first</option><option value="company">Company A–Z</option><option value="saved">Saved first</option><option value="match">Best match</option>
     </select>
   </div>
   <div class="chip-row" id="jobCats" role="group" aria-label="Filter by category" style="margin-bottom:.7rem">
     ${['All',...JOB_CATEGORIES].map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-job-cat="${jobEsc(c)}">${jobEsc(c)}</button>`).join('')}
   </div>
   <div class="chip-row" id="jobLevels" role="group" aria-label="Filter by level" style="margin-bottom:1.1rem">
     ${['All levels','Entry','Mid','Senior','Senior+'].map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-job-level="${jobEsc(c)}">${jobEsc(c)}</button>`).join('')}
     <button type="button" class="chip" id="jobSavedOnly" aria-pressed="false">★ Saved only</button>
   </div>
   <p class="note" id="jobCount" aria-live="polite" style="margin-bottom:1rem"></p>
   <div class="radar-grid" id="jobFeed"></div>
   <p class="note" id="jobEmpty" hidden>No openings match — clear a filter or check the official boards linked below. New listings arrive with the daily bot refresh.</p>`;
  let cat='All', level='All levels', savedOnly=false;
  let skills=[...(loadProfile().skills||[])];
  const syncSkillChips=()=>host.querySelectorAll('[data-skill-chip]').forEach(c=>{
    const on=skills.includes(c.dataset.skillChip);
    c.classList.toggle('active',on); c.setAttribute('aria-pressed',String(on));
  });
  const feed=host.querySelector('#jobFeed');
  function render(){
    const q=host.querySelector('#jobSearch').value.trim().toLowerCase();
    const terms=q.split(/\s+/).filter(Boolean);
    let list=JOBS.filter(j=>(cat==='All'||j.category===cat)&&(level==='All levels'||j.level===level)&&(!savedOnly||saved.includes(j.id))
      &&terms.every(t=>`${j.title} ${j.company} ${j.location} ${j.category} ${j.tags.join(' ')}`.toLowerCase().includes(t)));
    const sort=host.querySelector('#jobSort').value;
    const matches=new Map(list.map(j=>[j.id,jobMatch(j,skills)]));
    list=[...list].sort((a,b)=>sort==='company'?a.company.localeCompare(b.company)
      :sort==='saved'?(saved.includes(b.id)-saved.includes(a.id))||b.posted.localeCompare(a.posted)
      :sort==='match'?((matches.get(b.id)?.score??-1)-(matches.get(a.id)?.score??-1))||b.posted.localeCompare(a.posted)
      :b.posted.localeCompare(a.posted));
    feed.innerHTML=list.map(j=>jobCard(j,saved,matches.get(j.id))).join('');
    const gapsEl=host.querySelector('#skillGaps');
    if(gapsEl){
      if(skills.length){
        const gaps=skillGaps(JOBS,skills);
        gapsEl.innerHTML=gaps.length
          ? `<b>Skill gaps to close:</b> ${gaps.map(g=>`${jobEsc(g.skill)} (${g.count} opening${g.count===1?'':'s'})`).join(' · ')} — <a class="pv-link" href="worlds.html#learning-paths">learning paths →</a>`
          : 'You cover the skills these listings ask for. Apply boldly.';
      } else gapsEl.innerHTML='';
    }
    host.querySelector('#jobCount').textContent=`${list.length} opening${list.length===1?'':'s'}${cat!=='All'?' in '+cat:''} · ${companies.length} companies tracked`;
    host.querySelector('#jobEmpty').hidden=list.length>0;
    host.querySelector('#savedCount').textContent=`${saved.length} saved`;
    feed.querySelectorAll('[data-save-job]').forEach(btn=>btn.addEventListener('click',()=>{
      const id=btn.dataset.saveJob;
      saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];
      try{ localStorage.setItem('dv-saved-jobs',JSON.stringify(saved)); }catch(e){}
      showToast(saved.includes(id)?'Saved to your shortlist':'Removed from shortlist');
      render();
    }));
  }
  host.querySelectorAll('[data-job-cat]').forEach(b=>b.addEventListener('click',()=>{cat=b.dataset.jobCat;host.querySelectorAll('[data-job-cat]').forEach(x=>x.classList.toggle('active',x===b));render();}));
  host.querySelectorAll('[data-job-level]').forEach(b=>b.addEventListener('click',()=>{level=b.dataset.jobLevel;host.querySelectorAll('[data-job-level]').forEach(x=>x.classList.toggle('active',x===b));render();}));
  host.querySelector('#jobSavedOnly').addEventListener('click',e=>{savedOnly=!savedOnly;e.currentTarget.classList.toggle('active',savedOnly);e.currentTarget.setAttribute('aria-pressed',String(savedOnly));render();});
  host.querySelectorAll('[data-skill-chip]').forEach(chip=>chip.addEventListener('click',()=>{
    const sk=chip.dataset.skillChip;
    skills=skills.includes(sk)?skills.filter(x=>x!==sk):[...skills,sk];
    try{ recordSignal('skill',sk); }catch(e){}
    syncSkillChips();
    if(skills.length) host.querySelector('#jobSort').value='match';
    render();
  }));
  syncSkillChips();
  host.querySelector('#jobSearch').addEventListener('input',render);
  host.querySelector('#jobSort').addEventListener('change',render);
  render();
}

const CAREER_KIT=[
 'Resume: one page, impact bullets with numbers, links to live work',
 'GitHub pinned repos with READMEs, screenshots and setup steps',
 'One flagship project deployed live (like your own DatabaseVerse)',
 'SQL fluency: joins, window functions, indexes — drill in the Playground',
 'System design: practise 5 classic designs out loud, trade-offs first',
 'AI literacy: RAG, agents, evals — build one small agent end-to-end',
 'Apply in batches, track every application, follow up once politely',
 'Interview loop: mock, review mistakes, add them to your notes',
];
function careersInitKit(){
  const host=document.getElementById('careerKit'); if(!host) return;
  let saved=[]; try{ saved=JSON.parse(localStorage.getItem('dv-career-kit')||'[]'); }catch(e){}
  host.innerHTML=`<div class="builder-panel glass"><div class="check-grid">${CAREER_KIT.map((c,i)=>`<label><input type="checkbox" data-kit="${i}" ${saved.includes(i)?'checked':''}> ${jobEsc(c)}</label>`).join('')}</div>
   <div class="meter" style="margin-top:1.1rem"><i id="kitBar" style="width:0%"></i></div>
   <p class="note" id="kitText" style="margin-top:.6rem" aria-live="polite"></p></div>`;
  function render(){
    const done=[...host.querySelectorAll('[data-kit]:checked')].map(i=>+i.dataset.kit);
    try{ localStorage.setItem('dv-career-kit',JSON.stringify(done)); }catch(e){}
    host.querySelector('#kitBar').style.width=(done.length/CAREER_KIT.length*100)+'%';
    host.querySelector('#kitText').textContent=`${done.length}/${CAREER_KIT.length} application-ready${done.length===CAREER_KIT.length?' — go get the offer.':''}`;
  }
  host.querySelectorAll('[data-kit]').forEach(c=>c.addEventListener('change',render)); render();
}

export function initCareers(){
  try{ careersInitJobs(); careersInitKit(); }catch(e){ /* careers must never break the site */ }
}
