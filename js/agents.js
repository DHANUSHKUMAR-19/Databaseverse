/** js/agents.js — Agentic AI Lab: build-your-agent blueprint generator. */
'use strict';
import { copyText, showToast } from './nav.js';
import { builderAdvice, renderAdvice, applyAdviceFix } from './intelligence.js';

function agentEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

export const AGENT_RECIPES = [
  { id:'research', name:'Research Agent', icon:'◎', color:'#60a5fa', goal:'Research a topic and produce a cited brief',
    desc:'Searches, reads sources, cross-checks claims and writes a brief with citations.',
    tools:['Web search','Browser / fetch','Notes file'], memory:'Working notes + source list', autonomy:'Supervised', guardrails:['Cite every claim','Human approves final brief'] },
  { id:'support', name:'Support Agent', icon:'⬡', color:'#2dd4bf', goal:'Resolve customer tickets from docs and account data',
    desc:'Retrieves help-centre answers, checks order status, drafts replies, escalates refunds.',
    tools:['Knowledge base (RAG)','CRM lookup','Ticket system'], memory:'Conversation + customer context', autonomy:'Guarded autonomy', guardrails:['Human approves refunds','Never invent policy'] },
  { id:'coding', name:'Coding Agent', icon:'⌘', color:'#22c55e', goal:'Fix a GitHub issue and open a tested PR',
    desc:'Reads the repo, plans a change, edits in a sandbox, runs tests, opens a pull request.',
    tools:['Repo read/write','Shell (sandbox)','Test runner','GitHub PR'], memory:'Repo map + task plan', autonomy:'Guarded autonomy', guardrails:['Sandbox only','Human reviews PR','No secrets access'] },
  { id:'data', name:'Data Agent', icon:'⬢', color:'#a78bfa', goal:'Answer business questions with SQL and charts',
    desc:'Explores schema, writes read-only SQL, validates results, explains the answer.',
    tools:['SQL (read-only)','Schema browser','Chart renderer'], memory:'Metric definitions', autonomy:'Supervised', guardrails:['Read-only DB role','Show SQL with answer'] },
  { id:'personal', name:'Personal Assistant', icon:'✦', color:'#f59e0b', goal:'Manage inbox, calendar and expenses',
    desc:'Triages email, schedules, logs expenses and prepares daily briefs — asking before sending anything.',
    tools:['Email','Calendar','Expense log','Reminders'], memory:'Preferences + long-term notes', autonomy:'Ask-first', guardrails:['Ask before sending','Ask before spending'] },
  { id:'ops', name:'Ops / SRE Agent', icon:'☁', color:'#f87171', goal:'Triage incidents and propose mitigations',
    desc:'Reads alerts/logs, correlates deploys, drafts incident timeline, suggests rollback.',
    tools:['Logs & metrics','Deploy history','Runbooks'], memory:'Incident timeline', autonomy:'Supervised', guardrails:['Human executes rollback','Read-only by default'] },
];

export const AGENT_INDEX = [
  {group:'Agentic AI',title:'Agentic AI Lab — build your agent',sub:'Design goal, tools, memory, autonomy and guardrails',hay:'agent agentic ai lab build blueprint tools memory autonomy guardrails',href:'agents.html'},
  {group:'Agentic AI',title:'Agent recipes',sub:'Research, support, coding, data, personal, ops agents',hay:'agent recipes research support coding data personal assistant ops sre',href:'agents.html#recipes'},
  {group:'Agentic AI',title:'Agent safety & evals checklist',sub:'Permissions, sandboxing, approvals, red-teaming',hay:'agent safety evals checklist guardrails sandbox approval red team',href:'agents.html#safety'},
  ...AGENT_RECIPES.map(r=>({group:'Agent recipes',title:r.name,sub:r.desc,hay:`${r.name} ${r.goal} ${r.desc}`.toLowerCase(),href:'agents.html#recipes'})),
];

const AGENT_TOOLS=['Web search','Browser / fetch','Knowledge base (RAG)','SQL (read-only)','Repo read/write','Shell (sandbox)','Email','Calendar','CRM lookup','Ticket system','Logs & metrics','Chart renderer','Notes file','GitHub PR','Expense log','Reminders','Test runner','Schema browser','Deploy history','Runbooks','Metric definitions'];
const AGENT_GUARDRAILS=['Human approves irreversible actions','Read-only by default','Sandbox only','Cite every claim','Show work / audit log','Budget cap per run','Never invent policy','No secrets access'];

function agentInitBuilder(){
  const host=document.getElementById('agentBuilder'); if(!host) return;
  host.innerHTML=`<div class="builder">
   <div class="builder-panel glass"><h3>Design your agent</h3>
    <div class="field"><label for="agentName">Agent name</label><input id="agentName" type="text" value="Atlas"></div>
    <div class="field"><label for="agentGoal">Goal</label><textarea id="agentGoal" rows="3">Research a topic and produce a cited brief</textarea></div>
    <div class="field"><label>Tools it may use</label><div class="check-grid" id="agentTools">${AGENT_TOOLS.map(t=>`<label><input type="checkbox" value="${agentEsc(t)}" ${['Web search','Browser / fetch','Notes file'].includes(t)?'checked':''}> ${agentEsc(t)}</label>`).join('')}</div></div>
    <div class="field"><label for="agentMemory">Memory</label><select id="agentMemory"><option>None — stateless</option><option selected>Working notes + source list</option><option>Conversation + customer context</option><option>Long-term preferences (user-approved)</option><option>Vector memory (RAG)</option></select></div>
    <div class="field"><label for="agentAutonomy">Autonomy level</label><select id="agentAutonomy"><option>Ask-first</option><option selected>Supervised</option><option>Guarded autonomy</option><option>Full autonomy (not recommended)</option></select></div>
    <div class="field"><label>Guardrails</label><div class="check-grid" id="agentGuards">${AGENT_GUARDRAILS.map((g,i)=>`<label><input type="checkbox" value="${agentEsc(g)}" ${i<3?'checked':''}> ${agentEsc(g)}</label>`).join('')}</div></div>
   </div>
   <div class="builder-panel glass"><h3>The agent loop</h3>
    <div class="flow" aria-label="Agent loop: plan, act, observe, reflect">
      <div class="flow-node"><b>◎ Plan</b><span>Break goal into steps</span></div>
      <div class="flow-node"><b>⚡ Act</b><span>Call a tool</span></div>
      <div class="flow-node"><b>◉ Observe</b><span>Read the result</span></div>
      <div class="flow-node"><b>↻ Reflect</b><span>Done? Retry? Ask?</span></div>
    </div>
    <div id="agentStage" aria-live="polite"></div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem">
      <button type="button" class="btn btn-amber" id="agentCopyMd">Copy blueprint (Markdown)</button>
      <button type="button" class="btn btn-ghost" id="agentCopyJson">Copy JSON</button>
    </div>
    <div id="agentAdvice"></div>
    <p class="note" style="margin-top:.8rem">Simulator only — this designs your agent, it does not run a live model or touch real accounts.</p>
   </div></div>`;
  const stage=host.querySelector('#agentStage');
  const checked=sel=>[...host.querySelectorAll(sel+' input:checked')].map(i=>i.value);
  function render(){
    const name=host.querySelector('#agentName').value.trim()||'Untitled agent';
    const goal=host.querySelector('#agentGoal').value.trim();
    const tools=checked('#agentTools'), guards=checked('#agentGuards');
    const memory=host.querySelector('#agentMemory').value, autonomy=host.querySelector('#agentAutonomy').value;
    const risky=tools.filter(t=>/Shell|Repo|Email|CRM|Ticket/.test(t)).length;
    const risk=Math.min(96,18+risky*11+(autonomy.startsWith('Full')?34:autonomy.startsWith('Guarded')?16:autonomy==='Supervised'?6:0)-guards.length*5);
    const readiness=Math.max(8,Math.min(98,42+tools.length*5+guards.length*6-(autonomy.startsWith('Full')?18:0)));
    const md=`# ${name} — Agent Blueprint\n\n## Goal\n${goal}\n\n## Loop\nPlan → Act (tool call) → Observe → Reflect. Repeat until goal met, budget exhausted, or human input needed.\n\n## Tools (least privilege)\n${tools.map(t=>'- '+t).join('\n')||'- (none selected — add at least one tool)'}\n\n## Memory\n${memory}\n\n## Autonomy\n${autonomy}\n\n## Guardrails\n${guards.map(g=>'- '+g).join('\n')||'- (none — add guardrails before shipping)'}\n\n## Evals before launch\n- Golden task set with expected outcomes\n- Tool-call accuracy + refusal/escalation tests\n- Cost & latency budget per run\n- Red-team: prompt injection via tool outputs\n- Human review of first 50 runs\n\n## System prompt sketch\nYou are ${name}. Goal: ${goal}. Plan before acting, use only listed tools, cite evidence, ask before irreversible actions, and stop when the goal is verifiably met.`;
    const json=JSON.stringify({name,goal,tools,memory,autonomy,guardrails:guards,loop:['plan','act','observe','reflect']},null,2);
    stage.innerHTML=`<div class="score-grid">
      <div class="score"><b>${tools.length}</b><span>Tools</span></div>
      <div class="score"><b>${guards.length}</b><span>Guardrails</span></div>
      <div class="score"><b>${readiness}/100</b><span>Launch readiness*</span></div>
      <div class="score"><b>${risk}/100</b><span>Risk score*</span></div></div>
     <div class="meter" style="margin-top:1rem"><i style="width:${readiness}%"></i></div>
     <p class="note" style="margin:.7rem 0 1rem">*Planning heuristics. ${risk>65?'⚠ High risk: reduce autonomy or add guardrails/sandboxing.':risk>40?'Moderate risk: keep a human in the loop for irreversible steps.':'Sensible shape: least-privilege tools with real guardrails.'}</p>
     <pre class="blueprint">${agentEsc(md)}</pre>`;
    renderAdvice(host.querySelector('#agentAdvice'),
      builderAdvice('agent',{tools,guards,autonomy,memory,goal}),
      fix=>applyAdviceFix(host,fix));
    stage.dataset.md=md; stage.dataset.json=json;
  }
  host.querySelectorAll('input,select,textarea').forEach(el=>el.addEventListener('input',render));
  host.querySelector('#agentCopyMd').addEventListener('click',e=>copyText(stage.dataset.md||'',e.currentTarget));
  host.querySelector('#agentCopyJson').addEventListener('click',e=>copyText(stage.dataset.json||'',e.currentTarget));
  host._loadRecipe=r=>{
    host.querySelector('#agentName').value=r.name.replace(' Agent','');
    host.querySelector('#agentGoal').value=r.goal;
    host.querySelectorAll('#agentTools input').forEach(i=>{i.checked=r.tools.includes(i.value);});
    host.querySelectorAll('#agentGuards input').forEach(i=>{i.checked=r.guardrails.some(g=>i.value.toLowerCase().includes(g.split(' ')[0].toLowerCase()))||i.value==='Show work / audit log';});
    const mem=[...host.querySelector('#agentMemory').options].find(o=>r.memory.toLowerCase().includes(o.text.split(' ')[0].toLowerCase()));
    if(mem) host.querySelector('#agentMemory').value=mem.text;
    host.querySelector('#agentAutonomy').value=r.autonomy;
    render(); host.scrollIntoView({behavior:'smooth',block:'start'}); showToast(r.name+' loaded into the builder');
  };
  render();
}

function agentInitRecipes(){
  const host=document.getElementById('agentRecipes'); if(!host) return;
  host.innerHTML=`<div class="bento">${AGENT_RECIPES.map(r=>`<article class="pv-card glass" style="--oc:${r.color}"><div class="pv-orb" aria-hidden="true">${r.icon}</div><h3>${agentEsc(r.name)}</h3><p>${agentEsc(r.desc)}</p><div class="chip-row">${r.tools.map(t=>`<span class="chip">${agentEsc(t)}</span>`).join('')}</div><p style="margin-top:.9rem"><button type="button" class="btn btn-ghost" data-recipe="${r.id}">Load in builder ↑</button></p></article>`).join('')}</div>`;
  host.querySelectorAll('[data-recipe]').forEach(btn=>btn.addEventListener('click',()=>{
    const r=AGENT_RECIPES.find(x=>x.id===btn.dataset.recipe);
    document.getElementById('agentBuilder')?._loadRecipe?.(r);
  }));
}

const AGENT_CHECKLIST=[
 'Least-privilege tools: every tool earns its place, scoped credentials per tool',
 'Sandbox for code/shell/file actions; no production secrets in reach',
 'Human approval before irreversible actions (send, spend, delete, deploy)',
 'Prompt-injection defence: treat tool/web output as untrusted data',
 'Golden eval set + regression tests on every prompt/model change',
 'Cost, step and time budgets per run with hard stops',
 'Full audit log: plan, tool calls, observations, final evidence',
 'Escalation path: the agent knows when to stop and ask',
 'Data policy: what memory is stored, where, and how users delete it',
 'Red-team session before launch — then monitor real failures weekly',
];
function agentInitChecklist(){
  const host=document.getElementById('agentChecklist'); if(!host) return;
  let saved=[]; try{ saved=JSON.parse(localStorage.getItem('dv-agent-checklist')||'[]'); }catch(e){}
  host.innerHTML=`<div class="builder-panel glass"><div class="check-grid">${AGENT_CHECKLIST.map((c,i)=>`<label><input type="checkbox" data-check="${i}" ${saved.includes(i)?'checked':''}> ${agentEsc(c)}</label>`).join('')}</div>
   <div class="meter" style="margin-top:1.1rem"><i id="agentCheckBar" style="width:0%"></i></div>
   <p class="note" id="agentCheckText" style="margin-top:.6rem" aria-live="polite"></p></div>`;
  function render(){
    const done=[...host.querySelectorAll('[data-check]:checked')].map(i=>+i.dataset.check);
    try{ localStorage.setItem('dv-agent-checklist',JSON.stringify(done)); }catch(e){}
    host.querySelector('#agentCheckBar').style.width=(done.length/AGENT_CHECKLIST.length*100)+'%';
    host.querySelector('#agentCheckText').textContent=`${done.length}/${AGENT_CHECKLIST.length} ready${done.length===AGENT_CHECKLIST.length?' — ship it (supervised first).':''}`;
  }
  host.querySelectorAll('[data-check]').forEach(c=>c.addEventListener('change',render)); render();
}

export function initAgents(){
  try{ agentInitBuilder(); agentInitRecipes(); agentInitChecklist(); }
  catch(e){ /* lab must never break the site */ }
}
