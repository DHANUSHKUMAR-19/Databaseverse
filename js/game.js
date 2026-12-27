/* Pick the Right Database — DatabaseVerse game (leaderboard local only) */
"use strict";
/* ============================================================
   Pick the Right Database — DatabaseVerse mini-game
   24 scenarios · 3 levels · timed · streaks · shields
   Leaderboard persists in localStorage (this device only).
   ============================================================ */

var LEVELS = {
  1: { name: "Foundations", time: 20, color: "var(--green)",
       blurb: "Match the shape of the data to the shape of the store." },
  2: { name: "Architect", time: 16, color: "var(--amber)",
       blurb: "Access patterns and scale now decide. The clock tightens." },
  3: { name: "Nebula Boss", time: 13, color: "var(--pink)",
       blurb: "Two answers look right. Only one survives the trade-off." }
};
var MODES = {
  sprint:   { label: "Sprint",   perLevel: [4, 3, 3] },
  quest:    { label: "Quest",    perLevel: [5, 5, 5] },
  marathon: { label: "Marathon", perLevel: [8, 8, 8] }
};

/* a = index of correct option (options are shuffled per run) */
var QUESTIONS = [
  /* ---------------- LEVEL 1 · FOUNDATIONS ---------------- */
  { l:1, cat:"Fintech",
    q:"A payments app moves money between accounts. A transfer must debit one account and credit the other — both happen, or neither does, even if the server crashes mid-way.",
    chips:["ACID transactions","strong consistency","relational joins"],
    opts:[["PostgreSQL","Relational · full ACID"],["MongoDB","Document store"],["Redis","In-memory key-value"],["Cassandra","Wide-column · eventual consistency"]],
    a:0,
    why:"PostgreSQL gives you real multi-row ACID transactions, constraints and foreign keys, so a transfer is atomic and money can never vanish between debit and credit.",
    trap:"Cassandra and Redis are fast, but neither guarantees atomic multi-account updates — exactly the guarantee money movement cannot live without." },
  { l:1, cat:"Gaming",
    q:"A game needs live leaderboards that update thousands of times a second, plus player sessions that expire automatically after 30 minutes of inactivity.",
    chips:["sorted sets","TTL expiry","sub-millisecond reads"],
    opts:[["Redis","In-memory · sorted sets + TTL"],["PostgreSQL","Relational · disk-based"],["Elasticsearch","Search engine"],["SQLite","Embedded file database"]],
    a:0,
    why:"Redis sorted sets keep leaderboard rankings ordered in memory, and key TTLs expire sessions for free. Both jobs are sub-millisecond because nothing touches disk on the hot path.",
    trap:"PostgreSQL can do it with indexes and a cleanup job, but you would be fighting the tool — Redis was literally built for this shape of problem." },
  { l:1, cat:"E-commerce",
    q:"A marketplace catalog where every product category has different attributes: shoes have sizes, laptops have RAM and CPU, books have ISBNs. The schema changes every week.",
    chips:["flexible schema","nested documents","fast iteration"],
    opts:[["MongoDB","Document store · flexible schema"],["MySQL","Relational · fixed schema"],["Neo4j","Graph database"],["ClickHouse","Columnar analytics"]],
    a:0,
    why:"Each product is one self-contained document, so a shoe and a laptop can carry completely different fields with no migrations and no 40-column table full of NULLs.",
    trap:"MySQL forces one rigid schema — you would end up with an entity-attribute-value mess or a migration every time marketing invents a new attribute." },
  { l:1, cat:"Social",
    q:"A social app must answer “friends of friends who also follow this creator” and “shortest connection path between two users” across 50 million relationships.",
    chips:["multi-hop traversal","relationships first","path finding"],
    opts:[["Neo4j","Graph · native traversal"],["PostgreSQL","Relational · joins"],["MongoDB","Document store"],["Redis","In-memory key-value"]],
    a:0,
    why:"In a graph database, relationships are stored as first-class pointers, so hopping friend-to-friend is a fast walk instead of an exploding chain of self-joins.",
    trap:"PostgreSQL recursive CTEs work for 2 hops, then join fan-out makes deeper traversals painfully slow at this scale." },
  { l:1, cat:"Search",
    q:"Shoppers type “iphne 15 pro mx” and still expect the right phone first, with relevance ranking, facets and filters across 20 million products.",
    chips:["typo tolerance","relevance ranking","faceted filters"],
    opts:[["OpenSearch","Full-text search engine"],["PostgreSQL","Relational · LIKE queries"],["Cassandra","Wide-column store"],["SQLite","Embedded file database"]],
    a:0,
    why:"OpenSearch builds an inverted index with fuzzy matching, stemming and BM25 relevance scoring — typo-tolerant search is its entire reason to exist.",
    trap:"SQL LIKE '%iphne%' matches nothing and cannot rank relevance. Full-text search bolted onto a relational store wilts at 20 million documents." },
  { l:1, cat:"IoT",
    q:"200,000 factory sensors emit a temperature reading every second. You mostly query “average per minute over the last 6 hours” and old raw data can be downsampled.",
    chips:["time-series ingest","downsampling","retention policies"],
    opts:[["InfluxDB","Time-series database"],["MySQL","Relational"],["MongoDB","Document store"],["Neo4j","Graph database"]],
    a:0,
    why:"Time-series databases compress timestamped measurements aggressively, ingest at extreme rates, and downsample/expire old data automatically — all native features here.",
    trap:"A general-purpose store will drown in rows: 200k writes a second is 17 billion rows a day, with none of the compression or retention tooling built in." },
  { l:1, cat:"Analytics",
    q:"A product dashboard aggregates billions of clickstream events: “unique users per country per hour, last 90 days” must return in under a second.",
    chips:["OLAP aggregation","billions of rows","columnar scans"],
    opts:[["ClickHouse","Columnar OLAP engine"],["PostgreSQL","Relational OLTP"],["Redis","In-memory key-value"],["SQLite","Embedded file database"]],
    a:0,
    why:"ClickHouse stores data by column and scans only the columns a query needs, with vectorised execution — aggregating billions of rows in well under a second is its party trick.",
    trap:"PostgreSQL is row-oriented OLTP: the same aggregation reads every column of every row and turns your dashboard into a loading spinner." },
  { l:1, cat:"Mobile",
    q:"A notes app must work fully offline on the phone, ship inside the app binary, need zero server setup, and store a few thousand notes per user.",
    chips:["embedded","offline-first","zero ops"],
    opts:[["SQLite","Embedded · single file"],["PostgreSQL","Client-server relational"],["Cassandra","Distributed wide-column"],["Elasticsearch","Search cluster"]],
    a:0,
    why:"SQLite is a library, not a server: the whole database is one file inside the app, with real SQL and transactions and literally nothing to operate.",
    trap:"Running a client-server or clustered database inside a phone app is operational madness for a few thousand rows." },

  /* ---------------- LEVEL 2 · ARCHITECT ---------------- */
  { l:2, cat:"Messaging",
    q:"A chat platform stores message history partitioned by conversation, writes from data centres on three continents, and can tolerate a message appearing a second late — but never a write outage.",
    chips:["multi-region writes","partition by key","availability over consistency"],
    opts:[["Cassandra","Wide-column · multi-DC"],["PostgreSQL","Relational · single primary"],["Neo4j","Graph database"],["SQLite","Embedded file database"]],
    a:0,
    why:"Cassandra is built for exactly this: leaderless multi-region writes, partition-key access, and tunable consistency that favours availability. Chat history never needs joins.",
    trap:"A single-primary relational database becomes a cross-continent bottleneck and a single point of write failure." },
  { l:2, cat:"Serverless",
    q:"A serverless AWS app has perfectly known access patterns (get user by ID, list orders by user), spiky traffic from zero to 100k requests/sec, and needs single-digit-millisecond latency with zero servers to manage.",
    chips:["known access patterns","key-value","auto-scaling"],
    opts:[["DynamoDB","Managed key-value · AWS"],["PostgreSQL","Relational · provisioned"],["MongoDB","Document store"],["ClickHouse","Columnar analytics"]],
    a:0,
    why:"DynamoDB is purpose-built for key-based access at any scale with predictable latency, and on-demand mode absorbs spikes without capacity planning.",
    trap:"A provisioned relational instance either melts during the spike or sits over-provisioned and expensive the rest of the month." },
  { l:2, cat:"Data Warehouse",
    q:"Analysts run heavy BI joins over a star schema of sales data. Finance's month-end queries must not slow down the CEO's dashboard, and storage should grow independently of compute.",
    chips:["star schema joins","workload isolation","separate compute/storage"],
    opts:[["Snowflake","Cloud data warehouse"],["MySQL","Relational OLTP"],["Redis","In-memory key-value"],["Cassandra","Wide-column store"]],
    a:0,
    why:"Snowflake separates storage from compute, so each team gets its own warehouse cluster over the same data — heavy queries never queue behind each other.",
    trap:"One shared OLTP instance means month-end finance and the CEO fight over the same CPU, and analytical joins crawl on a row store." },
  { l:2, cat:"Geospatial",
    q:"A delivery platform matches orders to riders inside complex delivery-zone polygons, computes distances, and must book the rider transactionally so two orders never claim the same rider.",
    chips:["polygon containment","distance queries","transactions"],
    opts:[["PostgreSQL + PostGIS","Relational · spatial extension"],["MongoDB","Document · basic geo"],["Redis","In-memory · GEO commands"],["Elasticsearch","Search · geo filters"]],
    a:0,
    why:"PostGIS adds true spatial types and indexes (polygons, intersections, distances) inside PostgreSQL, so the geo match and the transactional booking happen in one atomic system.",
    trap:"Redis GEO finds nearby points but knows nothing of polygons or transactions — you would rebuild consistency by hand across two systems." },
  { l:2, cat:"AI / Vectors",
    q:"A semantic search feature embeds 80 million documents and must find the nearest neighbours to a query vector, filtered by tenant and language, in under 100ms.",
    chips:["ANN vector search","metadata filters","80M embeddings"],
    opts:[["Qdrant","Vector database"],["MySQL","Relational"],["Cassandra","Wide-column store"],["Neo4j","Graph database"]],
    a:0,
    why:"Qdrant indexes embeddings with HNSW for approximate nearest-neighbour search and applies payload filters during the search — the exact workload vector databases exist for.",
    trap:"A relational store without a vector index would brute-force distance against 80 million rows per query. That is not a search, it is a denial-of-service on yourself." },
  { l:2, cat:"Streaming",
    q:"Order events must be replayable: when a new fraud service launches next month, it needs to re-read the last 30 days of events in order, without slowing down existing consumers.",
    chips:["replayable log","ordered events","many consumers"],
    opts:[["Kafka","Distributed event log"],["RabbitMQ","Message queue"],["Redis","In-memory key-value"],["PostgreSQL","Relational"]],
    a:0,
    why:"Kafka is a durable, ordered, replayable log: consumers track their own offsets, so a brand-new service can rewind 30 days while others keep reading live.",
    trap:"A classic queue deletes messages once consumed. Replay is impossible — the events your new service needs are already gone." },
  { l:2, cat:"IoT + SQL",
    q:"You already run PostgreSQL. Now device telemetry arrives as time-series, but reports must JOIN it with device metadata, customers and billing tables in plain SQL.",
    chips:["time-series + joins","existing Postgres","SQL everywhere"],
    opts:[["TimescaleDB","Postgres time-series extension"],["InfluxDB","Standalone time-series"],["DynamoDB","Managed key-value"],["MongoDB","Document store"]],
    a:0,
    why:"TimescaleDB turns PostgreSQL tables into hypertables with time-series compression and retention, while keeping full SQL joins against your existing relational data.",
    trap:"A separate time-series silo forces you to export and re-join data in application code for every report." },
  { l:2, cat:"Offline Sync",
    q:"Field technicians use a tablet app in areas with no signal for days. Records edited offline on two devices must sync and reconcile conflicts when connectivity returns.",
    chips:["offline-first","multi-device sync","conflict handling"],
    opts:[["CouchDB + PouchDB","Document · replication built-in"],["SQLite","Embedded · no sync"],["ClickHouse","Columnar analytics"],["Neo4j","Graph database"]],
    a:0,
    why:"CouchDB's replication protocol with revision trees was designed for exactly this: PouchDB syncs offline edits and surfaces conflicts deterministically instead of silently losing data.",
    trap:"SQLite stores data beautifully on one device but has no sync or conflict model — you would be inventing a replication protocol yourself." },

  /* ---------------- LEVEL 3 · NEBULA BOSS ---------------- */
  { l:3, cat:"Global Payments",
    q:"A payments platform needs active-active writes in the US, EU and India, with strong consistency: a balance read anywhere must never show money that was already spent elsewhere.",
    chips:["active-active","strong consistency","global scale"],
    opts:[["CockroachDB","Distributed SQL · serializable"],["Cassandra","Wide-column · eventual"],["MongoDB","Document · sharded"],["Redis","In-memory key-value"]],
    a:0,
    why:"CockroachDB (like Spanner) runs distributed consensus so transactions stay serializable across regions — SQL semantics with global active-active writes, at the cost of cross-region latency.",
    trap:"Cassandra's eventual consistency can show a stale balance in another region. For chat that is fine; for money it is a double-spend." },
  { l:3, cat:"AI / Vectors",
    q:"Your SaaS already runs PostgreSQL with user data. You are adding semantic search over 2 million support tickets, always filtered by customer account, and the team is three people.",
    chips:["already on Postgres","2M vectors","small team"],
    opts:[["pgvector","Vector search inside Postgres"],["Qdrant","Dedicated vector database"],["ClickHouse","Columnar analytics"],["DynamoDB","Managed key-value"]],
    a:0,
    why:"At 2 million vectors, pgvector keeps embeddings beside the account data they must be filtered by, in transactions, with zero new infrastructure for a tiny team to run.",
    trap:"Qdrant is excellent — at 80 million vectors. Here it buys a second system to operate, back up and keep in sync, for performance you do not yet need." },
  { l:3, cat:"Media",
    q:"Users upload 4K videos totalling 500 TB. Videos must stream globally with low latency, while titles, owners and permissions stay queryable.",
    chips:["500 TB blobs","global streaming","metadata queries"],
    opts:[["S3 + CDN, metadata in PostgreSQL","Object storage + relational"],["PostgreSQL BLOBs","Bytes inside the database"],["Cassandra","Wide-column store"],["Elasticsearch","Search engine"]],
    a:0,
    why:"Object storage is built for huge immutable blobs, a CDN streams them from the edge, and PostgreSQL keeps the small, queryable metadata. Each layer does the job it is best at.",
    trap:"Stuffing 500 TB of video into database BLOBs bloats backups, buffer pools and replication until the database — and your budget — collapse." },
  { l:3, cat:"Observability",
    q:"You ingest 10 TB of logs a day. Queries are aggregations like “error rate by service, region and version over 30 days” — almost never free-text search. Storage cost matters.",
    chips:["high-cardinality aggregation","10 TB/day","cost-sensitive"],
    opts:[["ClickHouse","Columnar · heavy compression"],["OpenSearch","Full-text search engine"],["MongoDB","Document store"],["Neo4j","Graph database"]],
    a:0,
    why:"Columnar compression shrinks logs 10–20×, and aggregation over billions of rows is ClickHouse's home turf. You pay for analytics, not for a text index you barely use.",
    trap:"OpenSearch is superb at searching log text, but its inverted index makes 10 TB/day brutally expensive when your real queries are aggregations." },
  { l:3, cat:"Job Queue",
    q:"Placing an order must enqueue a fulfilment job atomically — never an order without its job, never a job without its order. Throughput is a modest 200 jobs/sec.",
    chips:["atomic with order","200 jobs/sec","no lost jobs"],
    opts:[["PostgreSQL SKIP LOCKED","Queue inside the transaction"],["Kafka","Distributed event log"],["Redis lists","In-memory queue"],["Cassandra","Wide-column store"]],
    a:0,
    why:"Inserting the job in the same transaction as the order makes the pair atomic, and SELECT … FOR UPDATE SKIP LOCKED turns the table into a safe concurrent queue at this scale.",
    trap:"Publishing to Kafka after commit creates a dual-write gap: crash between the two and the order exists with no job. You would need an outbox pattern to fix what Postgres gives free." },
  { l:3, cat:"HTAP",
    q:"A MySQL-based commerce platform outgrew one node. It needs horizontal write scaling plus real-time analytics on the same fresh data — no nightly ETL, no replica lag in reports.",
    chips:["MySQL compatible","HTAP","fresh analytics"],
    opts:[["TiDB","Distributed SQL · HTAP"],["MySQL + read replicas","Vertical scale + replicas"],["Snowflake","Warehouse · batch loads"],["Redis","In-memory cache"]],
    a:0,
    why:"TiDB speaks MySQL protocol, scales writes horizontally, and its columnar replica serves analytics on the same live data — OLTP and OLAP without an ETL pipeline.",
    trap:"Read replicas lag behind the primary, so “real-time” reports quietly show yesterday's truth; a warehouse adds batch delay on top." },
  { l:3, cat:"Fraud",
    q:"Fraud analysts hunt rings: accounts sharing devices, cards and addresses, 4–6 hops apart. Queries are exploratory and the pattern shapes change weekly.",
    chips:["multi-hop patterns","shared attributes","exploratory queries"],
    opts:[["Neo4j","Graph · pattern matching"],["PostgreSQL","Relational · recursive CTEs"],["ClickHouse","Columnar analytics"],["DynamoDB","Managed key-value"]],
    a:0,
    why:"Fraud rings are graph patterns. Cypher lets analysts describe “account–device–account–card–account” directly and traverse it fast, reshaping the pattern as fraudsters adapt.",
    trap:"Recursive CTEs can express one fixed pattern, painfully — every new ring shape becomes a fresh SQL expedition with exploding intermediate joins." },
  { l:3, cat:"Data Science",
    q:"An analyst on a laptop must query 60 GB of Parquet files with complex SQL aggregations, join them, and iterate fast — with no server, no cluster and no cloud bill.",
    chips:["Parquet files","embedded OLAP","single laptop"],
    opts:[["DuckDB","Embedded analytical engine"],["SQLite","Embedded · row store"],["Apache Spark","Distributed cluster"],["PostgreSQL","Client-server relational"]],
    a:0,
    why:"DuckDB is an embedded columnar engine that queries Parquet in place with vectorised execution — warehouse-class analytics inside a single process on a laptop.",
    trap:"SQLite is row-oriented and would crawl over 60 GB of analytical scans; Spark solves a distribution problem this analyst does not have." }
];

/* ---------------- state ---------------- */
var state = null;
var timerId = null;
var soundOn = false;
var audioCtx = null;
var overlayAction = null;
var savedThisRun = false;
var lastMode = "quest";
var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function $(id){ return document.getElementById(id); }
function shuffle(arr){
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--){
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function toast(msg){
  var t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(function(){ t.classList.remove("show"); }, 2600);
}
function beep(freq, dur, type){
  if (!soundOn) return;
  try{
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  }catch(e){ /* sound is optional */ }
}

/* ---------------- leaderboard storage ---------------- */
var BOARD_KEY = "databaseverse_game_leaderboard_v1";
var META_KEY = "databaseverse_game_meta_v1";
function loadBoard(){
  try{
    var raw = localStorage.getItem(BOARD_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  }catch(e){ return []; }
}
function saveBoard(arr){
  try{ localStorage.setItem(BOARD_KEY, JSON.stringify(arr.slice(0, 10))); }catch(e){}
}
function loadMeta(){
  try{ return JSON.parse(localStorage.getItem(META_KEY)) || { runs: 0 }; }
  catch(e){ return { runs: 0 }; }
}
function saveMeta(m){
  try{ localStorage.setItem(META_KEY, JSON.stringify(m)); }catch(e){}
}
function esc(s){
  return String(s).replace(/[&<>"']/g, function(c){
    return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
  });
}
function boardHTML(board){
  if (!board.length){
    return '<div class="empty">No runs yet. Your first score will claim the top of this board.</div>';
  }
  var medals = ["🥇","🥈","🥉"];
  var rows = board.map(function(e, i){
    var d = new Date(e.date);
    var when = isNaN(d) ? "" : d.toLocaleDateString("en-IN", { day:"numeric", month:"short" });
    return "<tr><td class='rank-medal'>" + (medals[i] || ("#" + (i + 1))) + "</td>" +
      "<td><b>" + esc(e.name) + "</b></td>" +
      "<td class='score'>" + e.score.toLocaleString("en-IN") + "</td>" +
      "<td>" + e.accuracy + "%</td>" +
      "<td>" + esc(e.mode) + "</td>" +
      "<td style='color:var(--faint)'>" + when + "</td></tr>";
  }).join("");
  return "<table><thead><tr><th></th><th>Player</th><th>Score</th><th>Accuracy</th><th>Mode</th><th>Date</th></tr></thead><tbody>" + rows + "</tbody></table>";
}
function renderStartBoard(){
  var board = loadBoard();
  $("board-body").innerHTML = boardHTML(board);
  $("best-score").textContent = board.length ? Math.max.apply(null, board.map(function(e){ return e.score; })).toLocaleString("en-IN") : "—";
  $("best-acc").textContent = board.length ? Math.max.apply(null, board.map(function(e){ return e.accuracy; })) + "%" : "—";
  $("runs-count").textContent = loadMeta().runs || 0;
}

/* ---------------- game flow ---------------- */
function buildRun(mode){
  var counts = MODES[mode].perLevel, picked = [];
  [1, 2, 3].forEach(function(lv, i){
    var pool = shuffle(QUESTIONS.filter(function(q){ return q.l === lv; }));
    picked = picked.concat(pool.slice(0, counts[i]));
  });
  return picked.map(function(q){
    var correctText = q.opts[q.a][0];
    var opts = shuffle(q.opts);
    var correctIdx = opts.findIndex(function(o){ return o[0] === correctText; });
    return { l:q.l, cat:q.cat, q:q.q, chips:q.chips, opts:opts, a:correctIdx,
             why:q.why, trap:q.trap, correctName:correctText };
  });
}

function startGame(mode){
  lastMode = mode;
  try{ document.dispatchEvent(new CustomEvent("dv:game",{detail:{event:"gameStarted",mode:mode}})); }catch(e){}
  savedThisRun = false;
  state = {
    mode: mode, questions: buildRun(mode), idx: 0,
    score: 0, streak: 0, bestStreak: 0, shields: 3,
    correct: 0, answered: 0, totalTimeUsed: 0,
    answers: [], levelBonusGiven: { 1: true },
    paused: false, locked: false, timeLeft: 0, timeTotal: 0, startedAt: 0
  };
  $("screen-start").classList.add("hidden");
  $("screen-result").classList.add("hidden");
  $("screen-game").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  renderQuestion();
}

function currentQ(){ return state.questions[state.idx]; }

function renderQuestion(){
  var q = currentQ();
  state.locked = false;
  state.paused = false;
  $("pause-btn").textContent = "⏸ Pause";
  state.timeTotal = LEVELS[q.l].time;
  state.timeLeft = state.timeTotal;
  state.startedAt = Date.now();

  $("q-cat").textContent = q.cat;
  var lvlTag = $("q-level");
  lvlTag.textContent = "Level " + q.l + " · " + LEVELS[q.l].name;
  lvlTag.className = "tag lvl" + q.l;
  $("q-num").textContent = "Q " + (state.idx + 1) + " / " + state.questions.length;
  $("q-text").textContent = q.q;
  $("q-chips").innerHTML = q.chips.map(function(c){
    return '<span class="chip">' + esc(c) + "</span>";
  }).join("");

  var keys = ["1", "2", "3", "4"];
  $("q-options").innerHTML = q.opts.map(function(o, i){
    return '<button class="opt" data-i="' + i + '">' +
      '<span class="key">' + keys[i] + "</span>" +
      "<span><span class='o-name'>" + esc(o[0]) + "</span>" +
      "<span class='o-type' style='display:block'>" + esc(o[1]) + "</span></span></button>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".opt"), function(btn){
    btn.addEventListener("click", function(){ answer(parseInt(btn.dataset.i, 10)); });
  });

  $("feedback").className = "feedback";
  updateHUD();
  updateTimerUI();
  startTimer();
}

function updateHUD(){
  $("hud-score").textContent = state.score.toLocaleString("en-IN");
  var st = $("hud-streak");
  st.textContent = state.streak >= 2 ? "🔥 " + state.streak : (state.streak === 1 ? "1" : "—");
  st.classList.toggle("hot", state.streak >= 3);
  var shields = "";
  for (var i = 0; i < 3; i++) shields += i < state.shields ? "🛡️" : "💔";
  $("hud-shields").textContent = shields;
  var lv = currentQ() ? currentQ().l : 1;
  $("hud-level").innerHTML = lv + " <small>" + LEVELS[lv].name + "</small>";
  $("progress-fill").style.width = (state.answered / state.questions.length * 100) + "%";
}

function startTimer(){
  stopTimer();
  var last = Date.now();
  timerId = setInterval(function(){
    var now = Date.now();
    var dt = (now - last) / 1000;
    last = now;
    if (state.paused || state.locked) return;
    state.timeLeft -= dt;
    if (state.timeLeft <= 5.05 && state.timeLeft > 0){
      var whole = Math.ceil(state.timeLeft);
      if (whole !== state._lastTick){ state._lastTick = whole; beep(880, 0.07, "square"); }
    }
    if (state.timeLeft <= 0){
      state.timeLeft = 0;
      updateTimerUI();
      answer(-1);
      return;
    }
    updateTimerUI();
  }, 100);
}
function stopTimer(){ if (timerId){ clearInterval(timerId); timerId = null; } }
function updateTimerUI(){
  var secs = Math.ceil(state.timeLeft);
  var num = $("timer-num");
  num.textContent = secs + "s";
  num.classList.toggle("low", state.timeLeft <= 5 && !state.locked);
  var fill = $("timer-fill");
  fill.style.width = Math.max(0, state.timeLeft / state.timeTotal * 100) + "%";
  fill.classList.toggle("low", state.timeLeft <= 5);
}

function answer(picked){
  if (!state || state.locked || state.paused) return;
  state.locked = true;
  stopTimer();
  var q = currentQ();
  var timedOut = picked === -1;
  var isCorrect = picked === q.a;
  var timeUsed = state.timeTotal - state.timeLeft;
  state.totalTimeUsed += Math.min(timeUsed, state.timeTotal);
  state.answered++;

  var points = 0, breakdown = "";
  if (isCorrect){
    var timeBonus = Math.round(50 * Math.max(0, state.timeLeft) / state.timeTotal);
    var streakBonus = Math.min(state.streak * 10, 50);
    points = 100 + timeBonus + streakBonus;
    breakdown = "+100 correct · +" + timeBonus + " speed" +
      (streakBonus ? " · +" + streakBonus + " streak" : "") + " = +" + points;
    state.score += points;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.correct++;
    beep(660, 0.12); setTimeout(function(){ beep(990, 0.16); }, 110);
  } else {
    state.streak = 0;
    state.shields = Math.max(0, state.shields - 1);
    beep(220, 0.25, "sawtooth");
  }

  state.answers.push({
    q: q, pickedName: timedOut ? "No answer (time out)" : q.opts[picked][0],
    correct: isCorrect, timedOut: timedOut
  });

  Array.prototype.forEach.call(document.querySelectorAll(".opt"), function(btn){
    var i = parseInt(btn.dataset.i, 10);
    btn.disabled = true;
    if (i === q.a) btn.classList.add("correct");
    else if (i === picked) btn.classList.add("wrong");
    else btn.classList.add("dim");
  });

  var fb = $("feedback");
  fb.className = "feedback show " + (isCorrect ? "good" : "bad");
  $("fb-verdict").textContent = isCorrect
    ? (state.streak >= 3 ? "🔥 " + state.streak + " in a row!" : "✓ Correct — " + q.correctName)
    : (timedOut ? "⏰ Time's up — it was " + q.correctName : "✕ Not quite — it was " + q.correctName);
  $("fb-points").textContent = isCorrect ? breakdown : "Shield broken · " + state.shields + " left";
  $("fb-points").style.display = "";
  $("fb-why").textContent = q.why;
  $("fb-trap").innerHTML = "<b>Why not the tempting one?</b> " + esc(q.trap);

  var isLast = state.idx >= state.questions.length - 1;
  $("next-btn").textContent = state.shields <= 0
    ? "Shields gone — see results →"
    : (isLast ? "Finish run →" : "Next scenario →");
  updateHUD();
  $("next-btn").focus({ preventScroll: true });
  fb.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
}

function nextStep(){
  if (state.shields <= 0 || state.idx >= state.questions.length - 1){
    finishRun();
    return;
  }
  var prevLevel = currentQ().l;
  state.idx++;
  var q = currentQ();
  if (q.l > prevLevel && !state.levelBonusGiven[q.l]){
    state.levelBonusGiven[q.l] = true;
    state.score += 150;
    var healed = state.shields < 3;
    if (healed) state.shields++;
    beep(523, 0.14); setTimeout(function(){ beep(784, 0.14); }, 130);
    setTimeout(function(){ beep(1046, 0.22); }, 260);
    burst(70);
    showOverlay(
      "Level up",
      "Level " + q.l + " · " + LEVELS[q.l].name,
      LEVELS[q.l].blurb + " You now get " + LEVELS[q.l].time + " seconds per scenario.",
      "+150 level bonus" + (healed ? " · +1 shield restored" : " · shields full"),
      "Enter Level " + q.l + " →",
      function(){ renderQuestion(); }
    );
    updateHUD();
  } else {
    renderQuestion();
  }
  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
}

function showOverlay(kicker, title, text, bonus, btnLabel, action){
  $("ov-kicker").textContent = kicker;
  $("ov-title").textContent = title;
  $("ov-text").textContent = text;
  $("ov-bonus").textContent = bonus || "";
  $("ov-btn").textContent = btnLabel;
  overlayAction = action;
  $("overlay").classList.remove("hidden");
  $("ov-btn").focus({ preventScroll: true });
}
function hideOverlay(){
  $("overlay").classList.add("hidden");
  $("overlay").onclick = null;
  var act = overlayAction; overlayAction = null;
  if (act) act();
}

function rankFor(accuracy, finishedAll){
  if (accuracy >= 90 && finishedAll) return "Nebula Architect";
  if (accuracy >= 75) return "Senior Data Architect";
  if (accuracy >= 60) return "Database Engineer";
  if (accuracy >= 40) return "Query Cadet";
  return "Rising Query Cadet";
}

function finishRun(){
  stopTimer();
  try{ document.dispatchEvent(new CustomEvent("dv:game",{detail:{event:"gameCompleted",mode:state.mode,score:state.score,correct:state.correct,answered:state.answered,bestStreak:state.bestStreak}})); }catch(e){}
  var total = state.answered;
  var accuracy = total ? Math.round(state.correct / total * 100) : 0;
  var finishedAll = total >= state.questions.length;
  var meta = loadMeta(); meta.runs = (meta.runs || 0) + 1; saveMeta(meta);

  var board = loadBoard();
  var prevBest = board.length ? Math.max.apply(null, board.map(function(e){ return e.score; })) : 0;
  var isBest = state.score > prevBest && state.score > 0;

  $("screen-game").classList.add("hidden");
  $("screen-result").classList.remove("hidden");
  $("result-kicker").textContent = finishedAll
    ? MODES[state.mode].label + " run complete"
    : "Run ended — shields depleted at question " + total + " of " + state.questions.length;
  $("result-rank").textContent = rankFor(accuracy, finishedAll);
  $("new-best").classList.toggle("hidden", !isBest);
  $("stat-acc").textContent = accuracy + "%";
  $("stat-correct").textContent = state.correct + "/" + total;
  $("stat-streak").textContent = state.bestStreak;
  $("stat-time").textContent = total ? (state.totalTimeUsed / total).toFixed(1) + "s" : "—";

  /* animated count-up */
  var target = state.score, el = $("result-score");
  if (reducedMotion){ el.textContent = target.toLocaleString("en-IN"); }
  else{
    var t0 = Date.now();
    (function tick(){
      var p = Math.min(1, (Date.now() - t0) / 900);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString("en-IN");
      if (p < 1) requestAnimationFrame(tick);
    })();
  }

  /* level breakdown */
  $("level-bars").innerHTML = [1, 2, 3].map(function(lv){
    var inLevel = state.answers.filter(function(a){ return a.q.l === lv; });
    var right = inLevel.filter(function(a){ return a.correct; }).length;
    var pct = inLevel.length ? Math.round(right / inLevel.length * 100) : 0;
    return '<div class="bar-row"><span>L' + lv + " · " + LEVELS[lv].name + "</span>" +
      '<span class="bar-track"><span class="bar-fill" style="display:block;width:' + pct +
      "%;background:" + LEVELS[lv].color + '"></span></span>' +
      '<span class="bar-num">' + (inLevel.length ? right + "/" + inLevel.length + " · " + pct + "%" : "—") + "</span></div>";
  }).join("");

  /* mistakes review */
  var misses = state.answers.filter(function(a){ return !a.correct; });
  $("mistakes").innerHTML = misses.length
    ? misses.map(function(m){
        return '<div class="mistake"><p class="m-q">' + esc(m.q.q) + "</p>" +
          '<p class="m-a">You picked <span class="yours"><b>' + esc(m.pickedName) + "</b></span> · " +
          "Correct: <b>" + esc(m.q.correctName) + "</b><br>" + esc(m.q.why) + "</p></div>";
      }).join("")
    : '<p class="perfect">Flawless run — zero misses. The verse has nothing left to teach you today. 🏆</p>';

  $("save-btn").disabled = false;
  $("save-btn").textContent = "Save score";
  $("saved-note").style.display = "none";
  $("result-board").innerHTML = boardHTML(board);

  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  if (accuracy >= 60) burst(140);
  beep(523, 0.15); setTimeout(function(){ beep(659, 0.15); }, 140);
  setTimeout(function(){ beep(784, 0.25); }, 280);
}

function saveScore(){
  if (savedThisRun || !state) return;
  var name = $("player-name").value.trim() || "Anonymous";
  var accuracy = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  var board = loadBoard();
  board.push({
    name: name, score: state.score, accuracy: accuracy,
    mode: MODES[state.mode].label, date: new Date().toISOString()
  });
  board.sort(function(a, b){ return b.score - a.score; });
  board = board.slice(0, 10);
  saveBoard(board);
  savedThisRun = true;
  $("save-btn").disabled = true;
  $("save-btn").textContent = "Saved ✓";
  $("saved-note").style.display = "block";
  $("result-board").innerHTML = boardHTML(board);
  toast("Score saved to your leaderboard 🏆");
}

function copyResult(){
  if (!state) return;
  var accuracy = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  var text = "🪐 Pick the Right Database — DatabaseVerse\n" +
    "Rank: " + rankFor(accuracy, state.answered >= state.questions.length) + "\n" +
    "Score: " + state.score.toLocaleString("en-IN") + " pts · " + MODES[state.mode].label +
    " · " + state.correct + "/" + state.answered + " correct (" + accuracy + "%)" +
    " · best streak " + state.bestStreak + "\n" +
    "Can you pick the right database under pressure? databaseverse.com/game";
  function done(){ toast("Result copied — paste it anywhere 📋"); }
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, function(){ fallback(); });
  } else fallback();
  function fallback(){
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); done(); }
    catch(e){ toast("Copy not available here"); }
    document.body.removeChild(ta);
  }
}

/* ---------------- confetti + starfield ---------------- */
var confettiParts = [], confettiRunning = false;
function burst(n){
  if (reducedMotion) return;
  var c = $("confetti");
  c.width = innerWidth; c.height = innerHeight;
  var colors = ["#22d3ee", "#8b5cf6", "#ec4899", "#fbbf24", "#34d399"];
  for (var i = 0; i < n; i++){
    confettiParts.push({
      x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.5,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3,
      s: Math.random() * 7 + 4, r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      col: colors[i % colors.length], life: 1
    });
  }
  if (!confettiRunning){ confettiRunning = true; requestAnimationFrame(confettiTick); }
}
function confettiTick(){
  var c = $("confetti"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  confettiParts = confettiParts.filter(function(p){ return p.life > 0 && p.y < c.height + 30; });
  confettiParts.forEach(function(p){
    p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.r += p.vr; p.life -= 0.008;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col;
    ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.62);
    ctx.restore();
  });
  if (confettiParts.length) requestAnimationFrame(confettiTick);
  else { confettiRunning = false; ctx.clearRect(0, 0, c.width, c.height); }
}

(function starfield(){
  var c = $("stars"), ctx = c.getContext("2d"), stars = [];
  function resize(){
    c.width = innerWidth; c.height = innerHeight;
    stars = [];
    var n = Math.min(220, Math.floor(innerWidth * innerHeight / 9000));
    for (var i = 0; i < n; i++){
      stars.push({ x: Math.random() * c.width, y: Math.random() * c.height,
        r: Math.random() * 1.4 + 0.3, p: Math.random() * Math.PI * 2,
        s: 0.008 + Math.random() * 0.02 });
    }
  }
  resize();
  addEventListener("resize", resize);
  (function draw(){
    ctx.clearRect(0, 0, c.width, c.height);
    stars.forEach(function(st){
      st.p += st.s;
      ctx.globalAlpha = reducedMotion ? 0.7 : 0.35 + 0.55 * Math.abs(Math.sin(st.p));
      ctx.fillStyle = "#cdd6ff";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!reducedMotion) requestAnimationFrame(draw);
  })();
})();

/* ---------------- wiring ---------------- */
Array.prototype.forEach.call(document.querySelectorAll(".mode"), function(btn){
  btn.addEventListener("click", function(){ startGame(btn.dataset.mode); });
});
$("next-btn").addEventListener("click", nextStep);
$("ov-btn").addEventListener("click", hideOverlay);
$("save-btn").addEventListener("click", saveScore);
$("copy-btn").addEventListener("click", copyResult);
var shareBtn = $("share-btn");
if (shareBtn) shareBtn.addEventListener("click", function(){
  if (!state) return;
  var accuracy = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  var text = "I scored " + state.score.toLocaleString("en-IN") + " pts (" + accuracy + "% correct) on Pick the Right Database. Can you beat me?";
  if (navigator.share) navigator.share({ title: "Pick the Right Database", text: text, url: "https://databaseverse.com/game" }).catch(function(){});
  else copyResult();
});
$("again-btn").addEventListener("click", function(){ startGame(lastMode); });
$("home-btn").addEventListener("click", function(){
  $("screen-result").classList.add("hidden");
  $("screen-start").classList.remove("hidden");
  renderStartBoard();
  window.scrollTo({ top: 0 });
});
$("quit-btn").addEventListener("click", function(){
  if (!state) return;
  var wasPaused = state.paused;
  state.paused = true;
  showOverlay("Quit run?", "Abandon this orbit?",
    "Your current score of " + state.score.toLocaleString("en-IN") +
    " pts will not be saved to the leaderboard.",
    "", "Yes, quit", function(){
      stopTimer(); state = null;
      $("screen-game").classList.add("hidden");
      $("screen-start").classList.remove("hidden");
      renderStartBoard();
      window.scrollTo({ top: 0 });
    });
  /* overlay button is the confirm; add an escape via clicking backdrop */
  $("overlay").onclick = function(e){
    if (e.target === $("overlay")){
      $("overlay").classList.add("hidden");
      overlayAction = null;
      if (state) state.paused = wasPaused;
      $("overlay").onclick = null;
    }
  };
});
$("pause-btn").addEventListener("click", function(){
  if (!state || state.locked) return;
  state.paused = true;
  showOverlay("Paused", "⏸ Taking a breather",
    "The clock is frozen. Your streak, shields and score are exactly where you left them.",
    "", "Resume →", function(){ if (state) state.paused = false; });
});
$("sound-btn").addEventListener("click", function(){
  soundOn = !soundOn;
  this.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
  if (soundOn) beep(880, 0.1);
});
var clearArmed = false;
$("clear-board").addEventListener("click", function(){
  if (!loadBoard().length){ toast("Leaderboard is already empty"); return; }
  if (!clearArmed){
    clearArmed = true;
    this.textContent = "Tap again to confirm";
    var btn = this;
    setTimeout(function(){ clearArmed = false; btn.textContent = "Clear scores"; }, 3000);
    return;
  }
  clearArmed = false;
  this.textContent = "Clear scores";
  saveBoard([]);
  renderStartBoard();
  toast("Leaderboard cleared");
});
document.addEventListener("keydown", function(e){
  if ($("screen-game").classList.contains("hidden")) return;
  if (!$("overlay").classList.contains("hidden")){
    if (e.key === "Enter"){ e.preventDefault(); hideOverlay(); }
    return;
  }
  if (state && !state.locked && ["1", "2", "3", "4"].indexOf(e.key) !== -1){
    answer(parseInt(e.key, 10) - 1);
  } else if (state && state.locked && e.key === "Enter" &&
             document.activeElement !== $("next-btn")){
    e.preventDefault(); nextStep();
  }
});

renderStartBoard();
