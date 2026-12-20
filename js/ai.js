/** js/ai.js — AI Verse interactives: galaxy, RAG builder, token lab, prompts, model explorer. */
'use strict';
import { copyText, showToast } from './nav.js';
import { builderAdvice, renderAdvice, applyAdviceFix } from './intelligence.js';

function aiEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

export const AI_TOPICS = [
  ['LLMs & Reasoning','Core','How large language models predict, reason with tools, and where they still fail. Start here before any framework.','#60a5fa','Transformers · Context windows · Tool use'],
  ['RAG Pipelines','Build','Retrieval-augmented generation: chunk, embed, retrieve, re-rank, generate — grounded answers from your own data.','#f59e0b','Chunking · Hybrid search · Citations'],
  ['Embeddings & Vector DBs','Build','Turn text, images and code into vectors and search by meaning. The data layer of AI products.','#2dd4bf','HNSW · Cosine similarity · pgvector'],
  ['AI Agents','Agents','Systems that plan, call tools, observe results and iterate toward a goal — with guardrails.','#a78bfa','Planning · Memory · Evals'],
  ['Fine-tuning & Distillation','Core','Teach a model your format, tone or domain — or distil a big model into a fast small one.','#f472b6','LoRA · SFT · Datasets'],
  ['Evals & Observability','Build','Measure quality like an engineer: golden sets, LLM judges, traces, cost and latency budgets.','#38bdf8','Golden sets · Tracing · Regression'],
  ['Multimodal AI','Frontier','Vision, audio and video understanding and generation in one model. Documents, screenshots, voice.','#fb923c','Vision · Speech · Video'],
  ['Coding Agents','Agents','Agents that read repos, edit code, run tests and open PRs. Review discipline matters more than magic.','#22c55e','Repo context · Sandboxes · Tests'],
  ['Voice AI','Frontier','Real-time speech-to-speech with interruption handling, tools and low latency budgets.','#f87171','Streaming ASR · TTS · Turn-taking'],
  ['On-device AI','Frontier','Small models on phones/laptops: privacy, offline, zero marginal cost — and tight memory budgets.','#eab308','Quantisation · SLMs · Privacy'],
  ['Prompt Engineering','Core','Instructions, examples, structure and constraints. Still the cheapest quality lever you own.','#94a3b8','Few-shot · Structured output · Guardrails'],
  ['AI Safety & Guardrails','Agents','Permissions, sandboxing, human approval, red-teaming and audit logs for autonomous systems.','#ef4444','Least privilege · Approvals · Red team'],
];

export const AI_INDEX = [
  {group:'AI Verse',title:'AI Verse — explore AI topics',sub:'LLMs, RAG, embeddings, agents, evals, multimodal',hay:'ai verse llm rag embeddings agents evals multimodal fine-tuning',href:'ai.html'},
  {group:'AI Verse',title:'RAG Pipeline Builder',sub:'Design chunk → embed → retrieve → generate',hay:'rag builder pipeline chunk embed vector rerank retrieval',href:'ai.html#rag-builder'},
  {group:'AI Verse',title:'Token & Cost Estimator',sub:'Estimate tokens, context fit and monthly cost',hay:'token cost estimator context window pricing calculator',href:'ai.html#token-lab'},
  {group:'AI Verse',title:'Prompt Pattern Lab',sub:'Copyable prompt templates that work',hay:'prompt templates engineering patterns few shot structured',href:'ai.html#prompt-lab'},
  ...AI_TOPICS.map(([t,c,d])=>({group:'AI topics',title:t,sub:d,hay:`${t} ${c} ${d}`.toLowerCase(),href:'ai.html#ai-galaxy'})),
];

function aiInitGalaxy(){
  const host=document.getElementById('aiGalaxy'); if(!host) return;
  const cats=['All','Core','Build','Agents','Frontier'];
  host.innerHTML=`<div class="chip-row" role="group" aria-label="Filter AI topics" style="justify-content:center;margin-bottom:1.2rem">${cats.map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-ai-cat="${c}">${c}</button>`).join('')}</div>
  <div class="bento">${AI_TOPICS.map(([t,c,d,col,tags])=>`<article class="pv-card glass" data-ai-topic="${c}" style="--oc:${col}"><div class="pv-orb" aria-hidden="true">✦</div><div class="radar-meta" style="margin-top:.8rem"><span>${c}</span></div><h3>${aiEsc(t)}</h3><p>${aiEsc(d)}</p><div class="chip-row">${tags.split(' · ').map(x=>`<span class="chip">${aiEsc(x)}</span>`).join('')}</div></article>`).join('')}</div>`;
  host.querySelectorAll('[data-ai-cat]').forEach(btn=>btn.addEventListener('click',()=>{
    host.querySelectorAll('[data-ai-cat]').forEach(b=>b.classList.toggle('active',b===btn));
    host.querySelectorAll('[data-ai-topic]').forEach(card=>{card.style.display=(btn.dataset.aiCat==='All'||card.dataset.aiTopic===btn.dataset.aiCat)?'':'none';});
  }));
}

const RAG_STORES={'PostgreSQL + pgvector':'One database for app data + vectors. Best default until retrieval scale proves otherwise.','Qdrant':'Dedicated vector engine, strong filtering and hybrid search.','Pinecone':'Managed serverless vector search, minimal ops.','Weaviate':'Vector + keyword hybrid with rich modules.','Redis':'Vectors beside cache/sessions for very low latency.'};
function aiInitRag(){
  const host=document.getElementById('ragBuilder'); if(!host) return;
  host.innerHTML=`<div class="builder">
   <div class="builder-panel glass"><h3>Design your pipeline</h3>
    <div class="field"><label for="ragSource">Knowledge source</label><select id="ragSource"><option>Product docs</option><option>Support tickets</option><option>Codebase</option><option>PDF library</option><option>Live database</option></select></div>
    <div class="field"><label for="ragChunk">Chunk size · <span id="ragChunkVal">600</span> tokens</label><input id="ragChunk" type="range" min="150" max="2000" step="50" value="600"></div>
    <div class="field"><label for="ragStore">Vector store</label><select id="ragStore">${Object.keys(RAG_STORES).map(s=>`<option>${s}</option>`).join('')}</select></div>
    <div class="field"><label for="ragK">Chunks retrieved (top-k) · <span id="ragKVal">6</span></label><input id="ragK" type="range" min="1" max="20" value="6"></div>
    <div class="check-grid">
      <label><input type="checkbox" id="ragHybrid" checked> Hybrid search (keyword + vector)</label>
      <label><input type="checkbox" id="ragRerank" checked> Re-ranker before generation</label>
      <label><input type="checkbox" id="ragCite" checked> Require citations in answers</label>
    </div>
   </div>
   <div class="builder-panel glass"><h3>Your RAG pipeline</h3><div id="ragStage" aria-live="polite"></div>
    <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem"><button type="button" class="btn btn-amber" id="ragCopy">Copy blueprint</button><a class="btn btn-ghost" href="agents.html">Add an agent on top →</a></div>
    <div id="ragAdvice"></div>
   </div></div>`;
  const stage=host.querySelector('#ragStage');
  function render(){
    const source=host.querySelector('#ragSource').value, chunk=+host.querySelector('#ragChunk').value,
      store=host.querySelector('#ragStore').value, k=+host.querySelector('#ragK').value,
      hybrid=host.querySelector('#ragHybrid').checked, rerank=host.querySelector('#ragRerank').checked, cite=host.querySelector('#ragCite').checked;
    host.querySelector('#ragChunkVal').textContent=chunk; host.querySelector('#ragKVal').textContent=k;
    const quality=Math.min(98,58+(hybrid?12:0)+(rerank?14:0)+(cite?6:0)+(chunk>=400&&chunk<=900?8:2));
    const latency=Math.round(180+k*22+(rerank?160:0)+(hybrid?60:0));
    const ctx=k*chunk;
    const nodes=[['Source',source],['Chunk',chunk+' tok · overlap'],['Embed','Embedding model'],['Store',store],['Retrieve','top-'+k+(hybrid?' · hybrid':'')],...(rerank?[['Re-rank','Cross-encoder']]:[]),['Generate',cite?'Answer + citations':'Answer']];
    stage.innerHTML=`<div class="flow">${nodes.map(([t,s])=>`<div class="flow-node"><b>${aiEsc(t)}</b><span>${aiEsc(s)}</span></div>`).join('')}</div>
     <p>${aiEsc(RAG_STORES[store])}</p>
     <div class="score-grid"><div class="score"><b>${quality}/100</b><span>Retrieval quality*</span></div>
     <div class="score"><b>~${latency}ms</b><span>Added latency*</span></div>
     <div class="score"><b>${ctx.toLocaleString()}</b><span>Context tokens</span></div></div>
     <div class="meter" style="margin-top:1rem"><i style="width:${quality}%"></i></div>
     <p class="note" style="margin-top:.7rem">*Illustrative planning estimates to compare designs — measure with your own eval set before shipping.</p>`;
    renderAdvice(host.querySelector('#ragAdvice'),
      builderAdvice('rag',{chunk,k,hybrid,rerank,cite,source}),
      fix=>applyAdviceFix(host,fix));
    stage.dataset.blueprint=`RAG blueprint\nSource: ${source}\nChunking: ${chunk} tokens with overlap\nVector store: ${store}\nRetrieval: top-${k}${hybrid?', hybrid keyword+vector':''}${rerank?', re-ranked':''}\nGeneration: grounded answer${cite?' with citations':''}\nContext budget: ~${ctx} tokens\nEval: golden question set + retrieval hit-rate + answer faithfulness`;
  }
  host.querySelectorAll('select,input').forEach(el=>el.addEventListener('input',render));
  host.querySelector('#ragCopy').addEventListener('click',e=>copyText(stage.dataset.blueprint||'',e.currentTarget));
  render();
}

function aiInitToken(){
  const host=document.getElementById('tokenLab'); if(!host) return;
  host.innerHTML=`<div class="builder"><div class="builder-panel glass"><h3>Your workload</h3>
   <div class="field"><label for="tokIn">Input tokens / request</label><input id="tokIn" type="number" min="0" value="2500"></div>
   <div class="field"><label for="tokOut">Output tokens / request</label><input id="tokOut" type="number" min="0" value="600"></div>
   <div class="field"><label for="tokReq">Requests / day</label><input id="tokReq" type="number" min="0" value="10000"></div>
   <div class="field"><label for="tokCtx">Context window</label><select id="tokCtx"><option value="8000">8K</option><option value="32000">32K</option><option value="128000" selected>128K</option><option value="1000000">1M</option></select></div>
   <div class="field"><label for="tokPin">Input price $ / 1M tokens (editable)</label><input id="tokPin" type="number" min="0" step="0.01" value="1.00"></div>
   <div class="field"><label for="tokPout">Output price $ / 1M tokens (editable)</label><input id="tokPout" type="number" min="0" step="0.01" value="4.00"></div>
   <p class="note">Prices are illustrative placeholders — paste the current official price for your chosen model. Output tokens usually cost more than input.</p></div>
   <div class="builder-panel glass"><h3>Estimate</h3><div id="tokStage" aria-live="polite"></div></div></div>`;
  const stage=host.querySelector('#tokStage');
  const num=id=>Math.max(0,+host.querySelector(id).value||0);
  function render(){
    const i=num('#tokIn'),o=num('#tokOut'),r=num('#tokReq'),ctx=num('#tokCtx'),pin=num('#tokPin'),pout=num('#tokPout');
    const daily=(i*pin+o*pout)/1e6*r, monthly=daily*30, fit=ctx?Math.min(100,(i+o)/ctx*100):0;
    const words=Math.round((i+o)*0.75);
    stage.innerHTML=`<div class="score-grid">
      <div class="score"><b>$${daily.toFixed(2)}</b><span>Per day</span></div>
      <div class="score"><b>$${monthly.toLocaleString(undefined,{maximumFractionDigits:0})}</b><span>Per month</span></div>
      <div class="score"><b>${((i+o)*r/1e6).toFixed(1)}M</b><span>Tokens / day</span></div>
      <div class="score"><b>~${words.toLocaleString()}</b><span>Words / request</span></div></div>
     <p style="margin-top:1.1rem">Context fit: <b>${fit.toFixed(1)}%</b> of a ${(ctx/1000).toLocaleString()}K window per request.</p>
     <div class="meter"><i style="width:${fit}%"></i></div>
     <p class="note" style="margin-top:.8rem">${fit>85?'⚠ Tight — trim retrieved context, summarise history, or pick a larger window.':fit>50?'Healthy, with room for system prompt + tools + history.':'Comfortable. You could retrieve more context or use a cheaper smaller-window model.'}</p>
     <p class="note">Rule of thumb: 1 token ≈ ¾ of an English word. Caching repeated prompt prefixes can cut input cost sharply where supported.</p>`;
  }
  host.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',render)); render();
}

const PROMPTS={
 'Grounded answer (RAG)':g=>`Answer using ONLY the context below. If the answer is not in the context, say "I don't know from the provided sources."\nCite sources as [1], [2].\n\nContext:\n{retrieved_chunks}\n\nQuestion: ${g}`,
 'Structured extraction':g=>`Extract the fields as JSON matching this schema exactly. Use null for missing values. No prose.\nSchema: {"name":string,"date":string,"amount":number,"confidence":number}\n\nText:\n${g}`,
 'Code review':g=>`Review this code for correctness, security and performance — in that order.\nFor each issue: severity, line, why it matters, minimal fix.\nEnd with the one change you would make first.\n\n${g}`,
 'Plan then act (agent)':g=>`Goal: ${g}\n1) Restate the goal and constraints.\n2) List a short plan with the tool you will use at each step.\n3) Execute step by step, checking results after each tool call.\n4) Stop and ask before any irreversible action.\n5) Finish with evidence: what changed, how you verified it.`,
 'Explain like a senior':g=>`Explain ${g} to a working engineer.\nStructure: one-sentence intuition → how it works → a concrete example → trade-offs → when NOT to use it → one interview-grade follow-up question.`,
};
function aiInitPrompts(){
  const host=document.getElementById('promptLab'); if(!host) return;
  host.innerHTML=`<div class="builder"><div class="builder-panel glass"><h3>Pick a pattern</h3>
   <div class="field"><label for="promptKind">Pattern</label><select id="promptKind">${Object.keys(PROMPTS).map(k=>`<option>${k}</option>`).join('')}</select></div>
   <div class="field"><label for="promptGoal">Your goal / input</label><textarea id="promptGoal" rows="4">Why is my PostgreSQL query slow on a 10M-row table?</textarea></div>
   <button type="button" class="btn btn-amber" id="promptCopy">Copy prompt</button></div>
   <div class="builder-panel glass"><h3>Generated prompt</h3><pre class="blueprint" id="promptOut" aria-live="polite"></pre></div></div>`;
  const out=host.querySelector('#promptOut');
  function render(){out.textContent=PROMPTS[host.querySelector('#promptKind').value](host.querySelector('#promptGoal').value.trim()||'{your input}');}
  host.querySelectorAll('select,textarea').forEach(el=>el.addEventListener('input',render));
  host.querySelector('#promptCopy').addEventListener('click',e=>copyText(out.textContent,e.currentTarget));
  render();
}

const MODEL_TYPES=[
 ['Frontier reasoning','Hardest problems, agents, deep research','Highest','Slower','Planning, complex code, analysis'],
 ['Fast small model','Chat, classification, extraction at scale','Low','Very fast','High-volume product features'],
 ['Open weights','Self-host, fine-tune, data control','Infra cost','You control','Privacy, customisation, offline'],
 ['Multimodal','Images, documents, audio, video','Medium','Medium','Doc AI, vision QA, voice'],
 ['Embedding model','Search, RAG, clustering, dedupe','Very low','Very fast','Retrieval layer'],
 ['Re-ranker','Precision boost after retrieval','Low','Fast','Top-k quality'],
 ['Code specialist','Completion, repo edits, reviews','Medium','Fast','Dev tools, coding agents'],
 ['On-device SLM','Private, offline, zero marginal cost','Free at runtime','Instant','Mobile, edge, privacy'],
];
function aiInitModels(){
  const host=document.getElementById('modelExplorer'); if(!host) return;
  host.innerHTML=`<div class="chip-row" style="justify-content:center;margin-bottom:1.2rem" role="group" aria-label="Filter model types">${['All','Low cost','Fast','Agents'].map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-model-filter="${c}">${c}</button>`).join('')}</div>
  <div class="bento">${MODEL_TYPES.map(([t,d,cost,speed,best])=>`<article class="pv-card glass" data-model-card data-cost="${cost}" data-speed="${speed}" data-best="${best}"><h3>${t}</h3><p>${d}</p><div class="chip-row"><span class="chip">Cost: ${cost}</span><span class="chip">Speed: ${speed}</span></div><p style="margin-top:.8rem"><b style="color:var(--text)">Best for:</b> ${best}</p></article>`).join('')}</div>
  <p class="note" style="text-align:center;margin-top:1rem">Model names and prices change monthly — track current releases in the <a class="pv-link" href="radar.html">AI &amp; Market Radar</a> and verify on official pricing pages.</p>`;
  host.querySelectorAll('[data-model-filter]').forEach(btn=>btn.addEventListener('click',()=>{
    host.querySelectorAll('[data-model-filter]').forEach(b=>b.classList.toggle('active',b===btn));
    const f=btn.dataset.modelFilter;
    host.querySelectorAll('[data-model-card]').forEach(card=>{
      const show=f==='All'||(f==='Low cost'&&/Low|Very low|Free/.test(card.dataset.cost))||(f==='Fast'&&/Fast|Very fast|Instant/.test(card.dataset.speed))||(f==='Agents'&&/agent|Planning|code/i.test(card.dataset.best));
      card.style.display=show?'':'none';
    });
  }));
}

export function initAi(){
  try{ aiInitGalaxy(); aiInitRag(); aiInitToken(); aiInitPrompts(); aiInitModels(); }
  catch(e){ /* AI page must never break the site */ }
}
