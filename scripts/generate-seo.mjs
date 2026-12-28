#!/usr/bin/env node
/**
 * scripts/generate-seo.mjs — DatabaseVerse SEO surface generator.
 *
 * Zero dependencies. Reads the single source of truth (js/db-data.js) plus the
 * curated editorial data below, and writes committed static HTML:
 *   database/<slug>.html          ×23  (+ database/index.html)
 *   compare/<a>-vs-<b>.html       ×12  (+ compare/index.html)  — curated pairs only
 *   best-database-for/<slug>.html ×8   (+ best-database-for/index.html)
 *   cheatsheets/<slug>.html       ×4   (+ cheatsheets/index.html)
 *   sitemap.xml                        — main pages + every generated page
 *
 * Curated, not thin: every page carries a human-written verdict. We do NOT
 * generate all 253 pairs — see STRATEGY.md §2 (scaled-content policy).
 * Idempotent: same input → byte-identical output. Run after data changes:
 *   node scripts/generate-seo.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_META, CATEGORIES } from '../js/db-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://databaseverse.com';
const VERIFIED = '20 December 2026'; // last editorial verification of this data

export const SLUGS = {
  MySQL: 'mysql', PostgreSQL: 'postgresql', 'SQL Server': 'sql-server',
  Oracle: 'oracle', MariaDB: 'mariadb', SQLite: 'sqlite', MongoDB: 'mongodb',
  Redis: 'redis', 'Apache Cassandra': 'cassandra', 'Amazon DynamoDB': 'dynamodb',
  'Firebase Firestore': 'firebase-firestore', Couchbase: 'couchbase',
  Neo4j: 'neo4j', ArangoDB: 'arangodb', TigerGraph: 'tigergraph',
  Pinecone: 'pinecone', Weaviate: 'weaviate', Qdrant: 'qdrant',
  InfluxDB: 'influxdb', TimescaleDB: 'timescaledb', CockroachDB: 'cockroachdb',
  PlanetScale: 'planetscale', DuckDB: 'duckdb',
};
const slugOf = name => SLUGS[name];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── Curated editorial layer: what / when / avoid / verdict per database ── */
const EDITORIAL = {
  MySQL: {
    what: 'The world’s most deployed open-source relational database. Decades of hosting, tooling and hiring knowledge make it the safe, boring choice for classic web workloads — which is often exactly what you want.',
    use: ['WordPress-style CMS and shared-hosting products', 'E-commerce and CRUD web apps with well-understood schemas', 'Teams whose stack and hiring pool already speak MySQL'],
    avoid: ['Heavy analytics or complex reporting queries', 'Workloads needing advanced SQL (window-heavy, JSONB-style document queries)'],
    verdict: 'Choose MySQL when ecosystem and hosting ubiquity matter more than SQL power. For a greenfield product with no legacy constraint, PostgreSQL is usually the stronger default.',
  },
  PostgreSQL: {
    what: 'The consensus default for new products: the most feature-rich open-source SQL database, with ACID transactions, JSONB documents, full-text search and pgvector embeddings in one system.',
    use: ['SaaS, APIs, fintech and anything transactional', 'Apps that need relational + JSON + search without three databases', 'AI/RAG products that want vectors next to source data (pgvector)'],
    avoid: ['Extreme write throughput across many regions from day one', 'Tiny embedded/local storage (that is SQLite’s job)'],
    verdict: 'If you have no specific reason to choose something else, choose PostgreSQL. It is the database you are least likely to regret.',
  },
  'SQL Server': {
    what: 'Microsoft’s enterprise relational database, deeply integrated with Azure and the .NET/BI ecosystem. Excellent tooling and analytics services — at commercial-licence prices.',
    use: ['.NET shops and Azure-first architectures', 'Enterprise BI, ERP and reporting estates', 'Organisations already licensed under Microsoft agreements'],
    avoid: ['Cost-sensitive startups with no Microsoft estate', 'Portability-first architectures that must run anywhere'],
    verdict: 'Choose SQL Server when your organisation already lives in Microsoft’s world. Otherwise the licence cost buys you nothing PostgreSQL lacks.',
  },
  Oracle: {
    what: 'The battle-tested enterprise heavyweight: RAC clustering, decades of banking/government deployments, and pricing to match. Power you pay for whether you use it or not.',
    use: ['Banking, government and large ERP systems with Oracle estates', 'Workloads with contractual or regulatory Oracle requirements'],
    avoid: ['Almost every greenfield product', 'Any team that cannot absorb licence audits and lock-in'],
    verdict: 'Oracle is a decision organisations inherit, rarely one they should newly make. New systems should start on PostgreSQL.',
  },
  MariaDB: {
    what: 'The community fork of MySQL, drop-in compatible for most workloads, with faster storage engines and a more open governance story.',
    use: ['MySQL replacement where licensing/governance matters', 'Shared hosting and classic LAMP-style products'],
    avoid: ['Teams needing MySQL’s exact ecosystem gravity', 'Analytics-heavy or advanced-SQL workloads'],
    verdict: 'A sound MySQL alternative; not a reason to choose the MySQL family if PostgreSQL fits your workload better.',
  },
  SQLite: {
    what: 'A complete SQL database in a single file, embedded in your process. Zero configuration, public domain, and the most deployed database on Earth (every phone ships it).',
    use: ['Mobile/desktop apps and local-first storage', 'Tests, prototypes and single-server products with modest write load', 'Edge and embedded devices'],
    avoid: ['Many concurrent writers or multi-server deployments', 'Network-accessed shared databases at scale'],
    verdict: 'For local data, nothing beats SQLite. The moment many writers or servers appear, graduate to PostgreSQL — the SQL mostly carries over.',
  },
  MongoDB: {
    what: 'The leading document database: flexible JSON-like documents, a rich aggregation pipeline, and Atlas as a polished managed cloud. Schema flexibility is the feature — and the footgun.',
    use: ['Catalogues, content and IoT data with genuinely varying shape', 'Rapid prototyping where the schema is still being discovered', 'Read-heavy document workloads that shard by a natural key'],
    avoid: ['Financial records and multi-entity transactions as the core model', 'Heavily relational data you will join constantly'],
    verdict: 'Choose MongoDB when your data is truly document-shaped. If you are modelling relations and reaching for $lookup everywhere, PostgreSQL (with JSONB) will hurt less.',
  },
  Redis: {
    what: 'An in-memory data-structure store: strings, hashes, lists, sets and sorted sets at sub-millisecond latency. The default cache, session store and leaderboard engine.',
    use: ['Caching, sessions, rate limiting and queues', 'Leaderboards, presence and pub/sub fan-out', 'Hot-read acceleration in front of a primary database'],
    avoid: ['Primary storage for data that must survive and outgrow RAM', 'Complex querying or relational integrity'],
    verdict: 'Almost every serious stack ends up with Redis beside its primary database. It complements PostgreSQL/MySQL; it rarely replaces them.',
  },
  'Apache Cassandra': {
    what: 'A masterless, linearly scalable wide-column store built for write-heavy, multi-region workloads where availability beats consistency. You model tables around queries, not entities.',
    use: ['IoT, logs and time-ordered event streams at extreme write rates', 'Multi-datacentre active-active with no single point of failure'],
    avoid: ['Anything needing joins, ad-hoc queries or strong consistency', 'Small teams — operational and modelling complexity is real'],
    verdict: 'Cassandra earns its complexity only at genuine extreme scale. Below that, PostgreSQL or DynamoDB will serve you with far less pain.',
  },
  'Amazon DynamoDB': {
    what: 'AWS’s serverless key-value/document store: single-digit-millisecond latency at any scale, zero servers to run, and pricing/modeling rules you must learn before they bill you.',
    use: ['Serverless AWS architectures with known access patterns', 'Gaming, mobile backends and spiky traffic', 'Teams that want zero database operations'],
    avoid: ['Ad-hoc querying, joins or analytics on the same store', 'Anything that must run outside AWS'],
    verdict: 'Superb inside AWS when access patterns are known upfront. The lock-in and modelling discipline are the price of zero ops.',
  },
  'Firebase Firestore': {
    what: 'Google’s realtime document database: clients subscribe and stay in sync, offline support is built in, and mobile SDKs make it the fastest path to a live app.',
    use: ['Mobile apps, realtime collaboration and chat', 'MVPs that need auth + sync + hosting in one platform', 'Offline-first client experiences'],
    avoid: ['Complex queries, joins or relational reporting', 'Cost-sensitive high-volume server workloads (per-operation pricing)'],
    verdict: 'For realtime client apps, Firestore is hard to beat for speed-to-ship. Model access patterns carefully — query flexibility is the trade.',
  },
  Couchbase: {
    what: 'A distributed document database with SQL++ (N1QL) querying, built-in caching and mobile sync — an enterprise-flavoured alternative in the document space.',
    use: ['Mobile-first and edge architectures needing sync', 'Enterprises wanting document flexibility with SQL-like queries'],
    avoid: ['Small teams wanting the simplest possible setup', 'Workloads already served well by MongoDB/PostgreSQL ecosystems'],
    verdict: 'Capable but niche: choose it for its mobile/edge sync story, not as a default document store.',
  },
  Neo4j: {
    what: 'The leading graph database: nodes and relationships as first-class citizens, queried with Cypher. Friend-of-friend and path questions that strangle SQL become trivial traversals.',
    use: ['Social graphs, recommendations and knowledge graphs', 'Fraud detection and identity/relationship analysis'],
    avoid: ['Flat, tabular, report-shaped data', 'Being your only database for a conventional CRUD app'],
    verdict: 'When relationships *are* the data, Neo4j is the right specialist. Pair it with a relational primary rather than forcing everything into the graph.',
  },
  ArangoDB: {
    what: 'A multi-model database — graph, document and key-value in one engine with one query language (AQL). Fewer systems to run, smaller community to lean on.',
    use: ['Knowledge graphs that also need document storage', 'Teams consolidating graph + document into one system'],
    avoid: ['Workloads needing best-in-class depth in any single model', 'Hiring pools that have never heard of it'],
    verdict: 'An elegant consolidation play. Choose it deliberately; the ecosystem gravity still sits with Neo4j + PostgreSQL.',
  },
  TigerGraph: {
    what: 'A distributed graph platform built for deep-link analytics at very large scale — multi-hop traversals over billions of edges, with a steeper learning curve (GSQL).',
    use: ['Fraud and risk analytics over huge graphs', 'Enterprise deep-traversal workloads'],
    avoid: ['Conventional app backends', 'Small teams without graph specialists'],
    verdict: 'Enterprise graph analytics specialist. Most products should start with Neo4j or PostgreSQL and only graduate here with evidence.',
  },
  Pinecone: {
    what: 'The fully managed vector database that defined the category: blazing approximate-nearest-neighbour search for embeddings, zero infrastructure, proprietary pricing at scale.',
    use: ['Production RAG and semantic search without operating anything', 'Teams optimising for time-to-market over unit cost'],
    avoid: ['Cost-sensitive large corpora where self-hosting wins', 'Workloads small enough for pgvector inside PostgreSQL'],
    verdict: 'The fastest path to production vector search. Revisit unit economics as the corpus grows — Qdrant and pgvector are the usual exits.',
  },
  Weaviate: {
    what: 'An open-source, AI-native vector database with hybrid search (BM25 + vectors) built in. Self-hostable or managed, resource-hungry but genuinely capable.',
    use: ['Hybrid keyword + semantic search', 'Open-source-first AI stacks that may self-host'],
    avoid: ['Tiny deployments where pgvector suffices', 'Teams unwilling to feed it RAM/CPU'],
    verdict: 'Choose Weaviate when hybrid search is a product requirement, not a nice-to-have.',
  },
  Qdrant: {
    what: 'A Rust-native vector search engine: fast, rich payload filtering, Apache-2.0 open source with a managed cloud. The performance-and-control pick in the vector space.',
    use: ['Production vector search with serious filtering needs', 'Self-hosting with predictable performance'],
    avoid: ['Teams wanting the most managed, hands-off experience', 'Small corpora already served by pgvector'],
    verdict: 'For teams that will operate (or pay to operate) vector search seriously, Qdrant is the engineer’s favourite. Pinecone wins on zero-ops.',
  },
  InfluxDB: {
    what: 'A purpose-built time-series database: millions of timestamped writes per second, downsampling and retention policies for metrics and telemetry.',
    use: ['Infrastructure metrics, IoT telemetry and monitoring', 'High-ingest timestamped data with range queries'],
    avoid: ['Relational data or joins against business entities', 'General-purpose application storage'],
    verdict: 'Excellent at exactly one job. If your time-series data must join with relational data, TimescaleDB keeps it all in PostgreSQL.',
  },
  TimescaleDB: {
    what: 'Time-series as a PostgreSQL extension: hypertables, compression and continuous aggregates, with full SQL and joins against your relational data.',
    use: ['Time-series + relational hybrid workloads', 'PostgreSQL shops adding metrics/telemetry'],
    avoid: ['Extreme ingest beyond a well-tuned PostgreSQL cluster', 'Non-PostgreSQL estates'],
    verdict: 'The pragmatic time-series default for PostgreSQL teams: one database, one backup, full SQL.',
  },
  CockroachDB: {
    what: 'A distributed SQL database with PostgreSQL-compatible wire protocol: ACID transactions across regions, survivability by design, latency as the honest cost.',
    use: ['Global fintech and multi-region transactional systems', 'Survivability requirements a single primary cannot meet'],
    avoid: ['Single-region products (plain PostgreSQL is faster and simpler)', 'Latency-critical workloads intolerant of consensus round-trips'],
    verdict: 'Choose CockroachDB when geography and survivability are requirements, not aspirations. Otherwise PostgreSQL wins on simplicity.',
  },
  PlanetScale: {
    what: 'Serverless MySQL with schema branching and non-blocking deploys, built on Vitess. A developer-experience play on the MySQL family — note the historical lack of foreign keys.',
    use: ['Serverless MySQL at scale with branch-based workflows', 'Teams valuing schema-change safety'],
    avoid: ['Workloads depending on foreign-key enforcement', 'PostgreSQL-feature-dependent designs'],
    verdict: 'The nicest way to run MySQL at scale. The MySQL-vs-PostgreSQL question still comes first.',
  },
  DuckDB: {
    what: 'An in-process columnar OLAP engine: analytical SQL over Parquet/CSV/JSON at startling speed, embedded like SQLite but built for scans and aggregations.',
    use: ['Analytics, BI and data-science workloads', 'In-browser/in-app reporting over local datasets', 'ETL and ad-hoc analysis without a warehouse'],
    avoid: ['Transactional app backends (OLTP)', 'Concurrent multi-writer serving'],
    verdict: 'The analytics companion every stack deserves: PostgreSQL for transactions, DuckDB for questions. Try it live in the playground.',
  },
};

/* ── 12 curated, decision-real comparison pairs ── */
const PAIRS = [
  { a: 'PostgreSQL', b: 'MySQL',
    verdict: 'For a new product, PostgreSQL is the stronger default: richer SQL, JSONB, and an extension ecosystem (pgvector, TimescaleDB) MySQL cannot match. MySQL wins on hosting ubiquity and existing-team familiarity.',
    chooseA: ['Greenfield SaaS/APIs/fintech', 'Advanced SQL, JSONB or vector search in one database', 'Analytics alongside transactions'],
    chooseB: ['WordPress/CMS and shared-hosting ecosystems', 'Team and hiring pool already MySQL-native', 'Simple CRUD at very large read scale'],
    tradeoff: 'PostgreSQL asks for more memory and tuning attention; MySQL asks you to live without modern SQL features.',
    migration: 'MySQL → PostgreSQL is a well-trodden path (pgloader); budget time for type and SQL-dialect differences, not data movement.' },
  { a: 'PostgreSQL', b: 'MongoDB',
    verdict: 'If your data has relationships and integrity rules, PostgreSQL — with JSONB for the flexible parts. MongoDB earns its place when documents are genuinely self-contained and schema varies by record.',
    chooseA: ['Relational data, transactions, reporting', 'Flexible fields inside a structured core (JSONB)', 'One database for app + analytics + search'],
    chooseB: ['Catalogues/content/IoT with varying document shape', 'Schema still being discovered', 'Document-shaped reads at shard scale'],
    tradeoff: 'MongoDB trades integrity and joins for schema freedom; PostgreSQL trades some write-sharding ease for correctness.',
    migration: 'MongoDB → PostgreSQL usually means modelling the relations you were simulating with $lookup; JSONB lets you migrate incrementally.' },
  { a: 'MySQL', b: 'MongoDB',
    verdict: 'The classic web-era choice: MySQL for structured, transactional data with a giant ecosystem; MongoDB for document-shaped, fast-changing data. Neither is the modern default — PostgreSQL often beats both — but between these two, data shape decides.',
    chooseA: ['E-commerce, CMS and transactional web apps', 'Reporting and joins matter'],
    chooseB: ['Flexible catalogues and content', 'Rapid schema iteration'],
    tradeoff: 'MySQL enforces structure you may not want yet; MongoDB defers structure you will eventually need.',
    migration: 'Moving either way is a remodel, not a dump-and-load: decide your entities and integrity rules first.' },
  { a: 'PostgreSQL', b: 'SQLite',
    verdict: 'Not rivals — stages. SQLite for embedded/local/single-server; PostgreSQL when many writers, servers or users share the data. Start where you are; the SQL largely carries over.',
    chooseA: ['Multi-user, multi-server products', 'Concurrent writes and rich features'],
    chooseB: ['Mobile/desktop/local-first apps', 'Tests, prototypes, single-file simplicity'],
    tradeoff: 'SQLite gives zero ops and takes away concurrency; PostgreSQL gives scale and asks for operations.',
    migration: 'SQLite → PostgreSQL is one of the gentlest graduations in databases; keep SQL portable and it stays that way.' },
  { a: 'MongoDB', b: 'Amazon DynamoDB',
    verdict: 'MongoDB (Atlas) is the portable document database with rich querying; DynamoDB is the zero-ops AWS-native store with rigid access-pattern discipline. Cloud commitment decides.',
    chooseA: ['Rich queries and aggregation', 'Portability across clouds/on-prem', 'Document modelling freedom'],
    chooseB: ['All-in AWS serverless', 'Known access patterns, spiky scale', 'Zero database operations'],
    tradeoff: 'DynamoDB trades query flexibility and portability for operational silence; MongoDB trades some scale economics for freedom.',
    migration: 'DynamoDB → MongoDB means re-modelling keys into documents; MongoDB → DynamoDB means designing access patterns first, tables second.' },
  { a: 'Pinecone', b: 'Qdrant',
    verdict: 'Pinecone for zero-ops speed to production; Qdrant for performance, filtering depth and open-source control. Many teams start on Pinecone and re-evaluate unit cost at corpus scale.',
    chooseA: ['Fastest managed path to RAG in production', 'Small team, no infra appetite'],
    chooseB: ['Rich payload filtering and hybrid workloads', 'Self-hosting / cost control at scale', 'Rust-grade performance predictability'],
    tradeoff: 'Pinecone is proprietary and priced per scale; Qdrant asks you to operate (or pay for) a real system.',
    migration: 'Embeddings are portable — re-indexing is the migration. Keep source text and metadata outside the vector store and switching stays cheap.' },
  { a: 'Pinecone', b: 'Weaviate',
    verdict: 'Pinecone is the managed specialist; Weaviate is the open-source hybrid-search engine (BM25 + vectors). If keyword+semantic hybrid is a requirement, Weaviate; if zero-ops is, Pinecone.',
    chooseA: ['Managed simplicity', 'Pure semantic search at scale'],
    chooseB: ['Hybrid BM25 + vector search', 'Open-source / self-host control'],
    tradeoff: 'Weaviate is resource-hungry to run well; Pinecone is a bill that grows with your corpus.',
    migration: 'As with all vector stores: keep embeddings regenerable from source data and migration is a re-index, not a rescue.' },
  { a: 'Apache Cassandra', b: 'Amazon DynamoDB',
    verdict: 'Both are write-scale, availability-first stores. DynamoDB if you are on AWS and want zero ops; Cassandra if you need multi-cloud/on-prem control and can staff its complexity.',
    chooseA: ['Multi-datacentre, multi-cloud or on-prem', 'Extreme write throughput with full control'],
    chooseB: ['AWS-native serverless', 'No database operations team'],
    tradeoff: 'Cassandra’s freedom costs operational expertise; DynamoDB’s silence costs lock-in and per-request pricing discipline.',
    migration: 'Both demand query-first modelling, so the mental model transfers; the data movement is the easy part.' },
  { a: 'CockroachDB', b: 'PostgreSQL',
    verdict: 'PostgreSQL for the 95% single-region case: faster, simpler, cheaper. CockroachDB when multi-region ACID and survivability are hard requirements — and you accept consensus latency.',
    chooseA: ['Global users with regional data residency', 'Survive region loss without failover drama'],
    chooseB: ['Single-region products', 'Lowest latency and operational simplicity'],
    tradeoff: 'Distribution is never free: CockroachDB pays in latency and cost for guarantees most products do not need yet.',
    migration: 'PostgreSQL-compatible wire protocol softens the move; test transaction retry behaviour under contention before committing.' },
  { a: 'DuckDB', b: 'PostgreSQL',
    verdict: 'Complements, not competitors: PostgreSQL runs your product (OLTP), DuckDB answers analytical questions over copies/exports (OLAP) at columnar speed, in-process.',
    chooseA: ['Dashboards, BI, ad-hoc analysis', 'Parquet/CSV-native exploration', 'In-browser analytics'],
    chooseB: ['Application transactions and integrity', 'Concurrent users and writes'],
    tradeoff: 'DuckDB cannot be your system of record; PostgreSQL should not be your analytics engine at scan scale.',
    migration: 'No migration — a pipeline: export/replicate from PostgreSQL, analyse in DuckDB. Many teams run both from day one.' },
  { a: 'InfluxDB', b: 'TimescaleDB',
    verdict: 'InfluxDB for pure, extreme-ingest telemetry; TimescaleDB when time-series data must live with relational data in PostgreSQL — which is most product teams.',
    chooseA: ['Metrics/IoT at millions of writes/sec', 'Purpose-built retention/downsampling'],
    chooseB: ['Joins between telemetry and business data', 'One database to operate (PostgreSQL)'],
    tradeoff: 'InfluxDB is a second system with its own query language; TimescaleDB inherits PostgreSQL’s ceiling and ecosystem.',
    migration: 'TimescaleDB → InfluxDB is an ingest-pipeline change; the reverse means re-homing telemetry into hypertables.' },
  { a: 'Firebase Firestore', b: 'MongoDB',
    verdict: 'Firestore for realtime client sync and fastest mobile MVPs; MongoDB for server-side document workloads with rich querying and portability. Where your clients live decides.',
    chooseA: ['Mobile/realtime collaboration with offline sync', 'Auth + database + hosting in one platform'],
    chooseB: ['Rich aggregation and query flexibility', 'Cloud portability and server-side control'],
    tradeoff: 'Firestore’s per-operation pricing and query limits bite at server scale; MongoDB makes you build the realtime layer yourself.',
    migration: 'Firestore → MongoDB usually happens when server-side querying outgrows client sync; keep a server-side data model documented from the start.' },
];

/* ── 8 best-database-for stacks ── */
const BEST_FOR = [
  { slug: 'saas', label: 'a SaaS product', primary: 'PostgreSQL', stack: 'PostgreSQL + Redis (cache/sessions) + pgvector or Qdrant when AI features arrive',
    why: ['Multi-tenant relational data with integrity rules is PostgreSQL’s home turf', 'JSONB absorbs per-tenant customisation without schema chaos', 'Hosted everywhere (Supabase, Neon, RDS) with painless scaling paths'],
    alternatives: ['MySQL if your team/ecosystem is MySQL-native', 'CockroachDB only when multi-region ACID is a stated requirement'],
    avoid: 'MongoDB as the system of record for billing/tenancy; document flexibility is not worth integrity risk there.' },
  { slug: 'e-commerce', label: 'e-commerce', primary: 'PostgreSQL', stack: 'PostgreSQL (orders/inventory) + Redis (sessions, carts, rate limits) + search index as catalogue grows',
    why: ['Orders, payments and inventory demand ACID transactions', 'Catalogue flexibility fits JSONB attributes inside a relational core', 'Reporting (revenue, cohorts) is native SQL'],
    alternatives: ['MySQL — the classic commerce stack, vast plugin ecosystem', 'MongoDB for the catalogue only, never for orders/payments'],
    avoid: 'Eventually-consistent stores for money movement; a lost update is a refund and a headline.' },
  { slug: 'realtime-chat', label: 'realtime chat', primary: 'Firebase Firestore', stack: 'Firestore (sync/offline) + Redis pub/sub (presence, typing, fan-out) + PostgreSQL for accounts/billing',
    why: ['Clients subscribe and stay in sync with offline support built in', 'Fastest path from zero to a live chat MVP', 'Presence and fan-out are exactly Redis pub/sub’s job'],
    alternatives: ['PostgreSQL + WebSockets + Redis when you need full server control', 'Cassandra for message history at extreme scale'],
    avoid: 'Polling a relational database for messages; it melts exactly when you succeed.' },
  { slug: 'ai-rag-app', label: 'an AI / RAG app', primary: 'PostgreSQL', stack: 'PostgreSQL + pgvector (embeddings beside source data) → Qdrant/Pinecone at vector scale + Redis (cache/queues)',
    why: ['Vectors beside source rows means one backup, one security model, real joins', 'Most corpora are far below pgvector’s ceiling', 'Dedicated vector stores remain a cheap re-index away'],
    alternatives: ['Pinecone for zero-ops managed vector search', 'Qdrant/Weaviate for filtering depth or hybrid BM25+vector search'],
    avoid: 'Buying a dedicated vector database before you have users; validate retrieval quality first.' },
  { slug: 'analytics', label: 'analytics', primary: 'DuckDB', stack: 'PostgreSQL (system of record) + DuckDB (columnar analysis) + TimescaleDB if metrics are time-series',
    why: ['Columnar scans answer dashboard questions orders of magnitude faster', 'Parquet/CSV-native, in-process, zero infrastructure', 'Keeps analytical load off your transactional database'],
    alternatives: ['TimescaleDB for time-series + relational in one PostgreSQL', 'A cloud warehouse when data/team outgrow a single node'],
    avoid: 'Running heavy GROUP BYs against your production OLTP database at peak traffic.' },
  { slug: 'mobile-app', label: 'a mobile app', primary: 'Firebase Firestore', stack: 'Firestore (realtime + offline sync) + SQLite on-device (local cache) + PostgreSQL server-side as you grow',
    why: ['Offline-first sync is the hardest mobile problem and Firestore ships it', 'Auth, storage and hosting in one platform speeds MVPs', 'SQLite is already on every phone for local state'],
    alternatives: ['Couchbase for mobile/edge sync with SQL++ querying', 'Supabase (PostgreSQL) when relational modelling matters more than sync'],
    avoid: 'Cassandra-class systems with no mobile SDK story; your client is the product.' },
  { slug: 'fintech', label: 'fintech', primary: 'PostgreSQL', stack: 'PostgreSQL (ledger, ACID) + Redis (idempotency keys, rate limits) + CockroachDB only for multi-region mandates',
    why: ['Ledgers need serialisable transactions and audit trails', 'Constraints and foreign keys are compliance features, not overhead', 'Mature backup/PITR and hosting with regulated options'],
    alternatives: ['CockroachDB for global distributed ACID', 'Oracle where an existing banking estate mandates it'],
    avoid: 'Eventual consistency anywhere near balances. Ever.' },
  { slug: 'blog-cms', label: 'a blog / CMS', primary: 'PostgreSQL', stack: 'PostgreSQL (content + JSONB blocks) + Redis (page cache) — or SQLite for a single-server personal site',
    why: ['Articles, authors, tags and comments are relational with flexible bodies', 'Full-text search is built into PostgreSQL', 'SQLite makes a personal blog a single file you can back up by copying'],
    alternatives: ['MySQL if you are in the WordPress ecosystem', 'MongoDB for deeply nested, varying content blocks'],
    avoid: 'Over-engineering: a blog does not need a distributed database.' },
];

/* ── Cheat sheets: [title, code, note] blocks ── */
const SHEETS = [
  { slug: 'sql', name: 'SQL', play: '../playground.html', playLabel: 'Run these live in the Playground',
    intro: 'The SQL you will actually write: filtering, joins, aggregation, window functions and the patterns interviews love. Every snippet runs against the playground’s sample schema.',
    blocks: [
      ['Filter & sort', "SELECT name, salary\nFROM employees\nWHERE dept = 'Engineering' AND salary > 80000\nORDER BY salary DESC\nLIMIT 10;", 'WHERE filters rows before grouping; LIMIT after ORDER BY is “top N”.'],
      ['Joins', "SELECT e.name, d.name AS dept\nFROM employees e\nJOIN departments d ON d.id = e.dept_id;\n\n-- LEFT JOIN keeps unmatched employees (dept = NULL)", 'INNER = matches only. LEFT = all left rows. That distinction is half of all join bugs.'],
      ['Group & aggregate', "SELECT dept, COUNT(*) AS headcount,\n       AVG(salary) AS avg_salary\nFROM employees\nGROUP BY dept\nHAVING COUNT(*) > 5;", 'WHERE filters rows, HAVING filters groups.'],
      ['Window functions', "SELECT name, dept, salary,\n  RANK() OVER (PARTITION BY dept\n               ORDER BY salary DESC) AS rnk\nFROM employees;", 'Top earner per department: wrap in a subquery and filter rnk = 1. The #1 interview pattern.'],
      ['CTEs & subqueries', "WITH top_depts AS (\n  SELECT dept FROM employees\n  GROUP BY dept HAVING AVG(salary) > 90000\n)\nSELECT * FROM employees\nWHERE dept IN (SELECT dept FROM top_depts);", 'Name intermediate results; readability is a feature.'],
      ['Insert / update / delete', "INSERT INTO employees (name, dept, salary)\nVALUES ('Asha Rao', 'Engineering', 95000);\n\nUPDATE employees SET salary = salary * 1.1\nWHERE dept = 'Engineering';\n\nDELETE FROM employees WHERE id = 42;", 'Always run the WHERE as a SELECT first. Always.'],
      ['Indexes', "CREATE INDEX idx_emp_dept_salary\n  ON employees (dept, salary DESC);\n\nEXPLAIN ANALYZE SELECT ...;", 'Composite index order matters: equality columns first, range/sort last.'],
      ['Transactions', "BEGIN;\nUPDATE accounts SET balance = balance - 500 WHERE id = 1;\nUPDATE accounts SET balance = balance + 500 WHERE id = 2;\nCOMMIT;  -- or ROLLBACK;", 'ACID in action: both updates happen, or neither does.'],
    ] },
  { slug: 'postgresql', name: 'PostgreSQL', play: '../playground.html', playLabel: 'Practise SQL live (SQLite engine, same core SQL)',
    intro: 'PostgreSQL power features beyond standard SQL: JSONB, upserts, arrays, full-text search and the psql commands you need daily.',
    blocks: [
      ['JSONB', "SELECT data->>'name' AS name\nFROM events\nWHERE data @> '{\"type\":\"signup\"}';\n\nCREATE INDEX ON events USING GIN (data);", '@> is containment; GIN makes it fast.'],
      ['Upsert', "INSERT INTO users (email, name)\nVALUES ('a@x.com', 'Asha')\nON CONFLICT (email)\nDO UPDATE SET name = EXCLUDED.name;", 'Idempotent writes without a race-prone SELECT first.'],
      ['Arrays & ANY', "SELECT * FROM posts\nWHERE 'postgres' = ANY(tags);\n\nSELECT unnest(tags) AS tag, COUNT(*)\nFROM posts GROUP BY tag;", 'Arrays for small, bounded lists; junction tables for real relations.'],
      ['Full-text search', "SELECT title FROM articles\nWHERE to_tsvector('english', body)\n      @@ plainto_tsquery('database indexing');", 'Good enough to delay a dedicated search engine for a long time.'],
      ['Window + FILTER', "SELECT dept,\n  COUNT(*) FILTER (WHERE salary > 100000) AS high_earners,\n  COUNT(*) AS total\nFROM employees GROUP BY dept;", 'FILTER is conditional aggregation without CASE noise.'],
      ['psql essentials', "\\dt            -- list tables\n\\d employees   -- describe table\n\\timing        -- show query time\n\\x             -- expanded output", 'The four commands that cover 90% of terminal time.'],
      ['Explain plans', "EXPLAIN (ANALYZE, BUFFERS)\nSELECT ...;\n\n-- Seq Scan on big table + filter\n--   = missing index, usually", 'Read plans bottom-up; look for row-estimate vs actual blowouts.'],
      ['Useful types', "id UUID DEFAULT gen_random_uuid(),\ncreated_at TIMESTAMPTZ DEFAULT now(),\nprice NUMERIC(12,2),  -- never float for money\nmeta JSONB DEFAULT '{}'", 'TIMESTAMPTZ and NUMERIC prevent entire bug categories.'],
    ] },
  { slug: 'mongodb', name: 'MongoDB', play: '../playground.html?engine=mongo', playLabel: 'Run MongoDB queries in the Playground',
    intro: 'MongoDB querying and aggregation: find, update operators, the pipeline stages that matter, and index discipline.',
    blocks: [
      ['Find', "db.users.find(\n  { role: 'engineer', salary: { $gt: 80000 } },\n  { name: 1, email: 1, _id: 0 }\n).sort({ salary: -1 }).limit(10)", 'Second argument is projection: 1 = include, 0 = exclude.'],
      ['Update operators', "db.users.updateOne(\n  { email: 'a@x.com' },\n  { $set: { role: 'senior' },\n    $inc: { logins: 1 },\n    $push: { tags: 'postgres' } },\n  { upsert: true }\n)", '$set/$inc/$push mutate fields; upsert creates when missing.'],
      ['Aggregation pipeline', "db.orders.aggregate([\n  { $match: { status: 'paid' } },\n  { $group: { _id: '$customer',\n              total: { $sum: '$amount' } } },\n  { $sort: { total: -1 } },\n  { $limit: 10 }\n])", 'Match early, group, sort, limit — the pipeline shape of most reports.'],
      ['$lookup (join)', "db.orders.aggregate([\n  { $lookup: { from: 'users',\n      localField: 'userId',\n      foreignField: '_id', as: 'user' } }\n])", 'If you $lookup constantly, reconsider the model — or the database.'],
      ['Indexes', "db.users.createIndex({ email: 1 }, { unique: true })\ndb.orders.createIndex({ customer: 1, createdAt: -1 })\ndb.users.find({...}).explain('executionStats')", 'ESR rule: Equality, Sort, Range — in that order.'],
      ['Insert & delete', "db.users.insertOne({ name: 'Asha', role: 'engineer' })\ndb.users.deleteMany({ lastLogin: { $lt: cutoff } })", 'Schema flexibility is not schema absence: validate at the app layer.'],
    ] },
  { slug: 'redis', name: 'Redis', play: '../playground.html?engine=redis', playLabel: 'Try 60+ Redis commands in the Playground',
    intro: 'Redis by data structure, plus the patterns (cache-aside, rate limiting, leaderboards) that justify its place in every stack.',
    blocks: [
      ['Strings & TTL', "SET session:abc 'user:42' EX 3600\nGET session:abc\nINCR page:views\nTTL session:abc", 'EX sets expiry in seconds. Sessions and counters live here.'],
      ['Hashes', "HSET user:1 name Asha role engineer\nHGETALL user:1\nHINCRBY user:1 logins 1", 'Objects without serialising JSON on every read.'],
      ['Lists & queues', "LPUSH jobs '{...}'\nBRPOP jobs 0        -- blocking pop\nLRANGE feed:1 0 9   -- latest 10", 'A respectable job queue before you need Kafka.'],
      ['Sets & sorted sets', "SADD online user:1 user:2\nSISMEMBER online user:1\nZADD leaderboard 9500 asha\nZREVRANGE leaderboard 0 9 WITHSCORES", 'Sorted sets = leaderboards, rate windows, priority queues.'],
      ['Cache-aside pattern', "1. GET product:42 → hit? return\n2. miss → read DB, SET product:42 ... EX 300\n3. on write → DEL product:42", 'Invalidate on write; jitter TTLs to avoid stampedes.'],
      ['Rate limiting', "INCR rl:user:42:2026-12-20-17\nEXPIRE rl:user:42:2026-12-20-17 3600\n-- reject when count > limit", 'Fixed-window in two commands; sliding window via sorted sets.'],
    ] },
];


/* Webpage affordance: sticky in-page TOC from h2s (ids added), so long
   generated pages read as articles, not slide decks. */
function withToc(body) {
  const items = [];
  const out = body.replace(/<h2>([^<]+)<\/h2>/g, (m, text) => {
    const id = 'sec-' + text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    items.push([id, text]);
    return `<h2 id="${id}">${text}</h2>`;
  });
  if (items.length < 3) return out;
  const toc = `  <nav class="gen-toc" aria-label="On this page"><span class="gen-toc-label">On this page</span>${items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>\n`;
  // Insert after lede/verdict if present, else after h1
  const anchor = out.indexOf('</div>', out.indexOf('gen-verdict'));
  if (out.includes('gen-verdict') && anchor > -1) return out.slice(0, anchor + 6) + '\n' + toc + out.slice(anchor + 6);
  const h1end = out.indexOf('</h1>');
  return h1end > -1 ? out.slice(0, h1end + 5) + '\n' + toc + out.slice(h1end + 5) : toc + out;
}

/* ── Shared shell for generated pages (simplified nav/footer, flagship CSS) ── */
function shell({ title, desc, canonical, crumb, body, jsonLd, extraHead = '', bodyScripts = `<script type="module">import { initNav } from '../js/nav.js'; import { initVerseAi } from '../js/verse-ai.js'; initNav(); initVerseAi();</script>` }) {
  return `<!DOCTYPE html>
<html lang="en" data-dv-theme="nebula">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:image" content="https://databaseverse.com/assets/og-preview.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:image" content="https://databaseverse.com/assets/og-preview.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700;800;900&family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../css/base.css?v=20261224d" />
  <link rel="stylesheet" href="../css/liquid.css" />
  <link rel="stylesheet" href="../css/superb.css" />
  <link rel="stylesheet" href="../css/flagship.css" />
  <link rel="stylesheet" href="../css/calm.css" />${extraHead}
  <link rel="stylesheet" href="../css/glass.css" />
  <link rel="stylesheet" href="../css/webpage.css" />
  <link rel="stylesheet" href="../css/verse-ai.css" />
  <link rel="stylesheet" href="../css/restore.css?v=20261224d" />
  <link rel="stylesheet" href="../css/verse3d.css?v=20261224e" />
  <link rel="stylesheet" href="../css/nebula.css?v=20261224f" />
  <link rel="stylesheet" href="../css/verse-os.css?v=20261224g" />
  <script>
    /* Adobe Tags — dev on localhost, prod on databaseverse.com
       To switch: update the hostname check below or swap src values */
    (function () {
      var isProd = /^(www\.)?databaseverse\.com$/.test(location.hostname);
      var s = document.createElement('script');
      s.async = true;
      s.src = isProd
        ? 'https://assets.adobedtm.com/01296dd00565/a42dd287d8cf/launch-054eefbb1b75.min.js'
        : 'https://assets.adobedtm.com/01296dd00565/a42dd287d8cf/launch-f305d0022692-development.min.js';
      document.head.appendChild(s);
    })();
  </script>
  <script src="../js/glass.js" defer></script>
  <meta name="theme-color" content="#150a38" />
${jsonLd ? `  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n` : ''}  <link rel="alternate" type="application/atom+xml" title="DatabaseVerse Internships & Jobs" href="https://databaseverse.com/feed.xml" />
</head>
<body class="dv-flash-on">
<a href="#main-content" class="skip-link">Skip to content</a>
<div class="dv-flash" role="region" aria-label="Internships and jobs announcement"><span class="dv-flash-dot" aria-hidden="true"></span><p class="dv-flash-msg"><strong>🎓 Internships Jan–Feb 2027 open</strong><span class="dv-flash-sub"> — Bengaluru · Chennai · Remote</span></p><span class="dv-flash-links"><a href="../internships.html">Apply →</a><a href="../careers.html">Jobs</a></span><button type="button" class="dv-flash-close" aria-label="Dismiss announcement">✕</button></div>
<nav class="site-nav" aria-label="Main navigation">
  <a class="nav-logo" href="../index.html"><span class="logo-icon">D</span><span class="logo-text-main">Database</span><span class="logo-text-dim">Verse</span></a>
  <ul class="nav-links" id="navLinks" role="list">
    <li class="nav-item" data-nav="databases">
      <a class="nav-top" href="../database/index.html">Databases</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Databases submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../database/index.html#verse-guide"><b>Verse Guide</b><span>Describe your app, get a ranked pick</span></a>
          <a href="../database/index.html#verse-map"><b>Verse Map</b><span>23 databases as planets in 7 systems</span></a>
          <a href="../database/index.html#databases"><b>Catalogue</b><span>Search and filter all 23</span></a>
          <a href="../best-database-for/index.html"><b>Best database for…</b><span>Recommended stacks by use case</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="compare">
      <a class="nav-top" href="../compare/index.html">Compare</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Compare submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../database/index.html#comparator"><b>Compare Arena</b><span>Any two databases, head-to-head</span></a>
          <a href="../compare/postgresql-vs-mysql.html"><b>PostgreSQL vs MySQL</b><span>The classic decision, verdict first</span></a>
          <a href="../compare/postgresql-vs-mongodb.html"><b>PostgreSQL vs MongoDB</b><span>SQL or documents?</span></a>
          <a href="../database/index.html#quiz"><b>60-second quiz</b><span>Four questions, one verdict</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="practice">
      <a class="nav-top" href="../playground.html">Practice</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Practice submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../playground.html"><b>Playground</b><span>Real SQL, MongoDB & Redis in-browser</span></a>
          <a href="../interview.html"><b>Interview Prep</b><span>DBMS topics, SQL patterns, 30-day plan</span></a>
          <a href="../cheatsheets/index.html"><b>Cheat Sheets</b><span>SQL, PostgreSQL, MongoDB, Redis — printable</span></a>
          <a href="../learn.html"><b>Missions</b><span>Flashcards, scored quiz, daily question</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="play">
      <a class="nav-top" href="../play.html">Play<span class="nav-new" aria-hidden="true"></span></a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Play submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../game.html"><b>🎮 Pick the Right Database</b><span>24 timed scenarios, shields &amp; streaks</span></a>
          <a href="../playground.html"><b>Playground</b><span>Real SQL, MongoDB &amp; Redis in-browser</span></a>
          <a href="../learn.html"><b>Missions</b><span>Flashcards, scored quiz, daily question</span></a>
          <a href="../database/index.html#quiz"><b>60-second quiz</b><span>Four questions, one verdict</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="ai">
      <a class="nav-top" href="../ai.html">AI</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="AI submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../agents.html#agent-builder"><b>Build Your Agent</b><span>Goal, tools, memory, guardrails — blueprint in minutes</span></a>
          <a href="../ai.html"><b>AI Verse</b><span>LLMs, RAG, embeddings, evals</span></a>
          <a href="../data-engineering.html"><b>Data Engineering</b><span>Pipelines, Kafka, lakehouses, dbt</span></a>
          <a href="../radar.html"><b>Radar</b><span>Fresh AI & market signals, daily</span></a>
          <a href="../radar.html#free-credits"><b>Free tokens & credits</b><span>Official free-tier tracker</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="jobs">
      <a class="nav-top" href="../careers.html">Jobs</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Jobs submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../careers.html"><b>Latest openings</b><span>Auto-updated, skill-matched</span></a>
          <a href="../interview.html"><b>Interview Prep</b><span>Get ready to apply</span></a>
          <a href="../data-engineering.html#de-path"><b>Data Engineer Path</b><span>Pipelines to lakehouse, with XP</span></a>
          <a href="../worlds.html#learning-paths"><b>Learning Paths</b><span>Backend, Data, AI, System Design</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="internships">
      <a class="nav-top" href="../internships.html">Internships</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Internships submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../internships.html"><b>Internships 2027</b><span>Jan–Feb starts, checked open</span></a>
          <a href="../internships.html#internships-bengaluru"><b>Bengaluru</b><span>Amazon, Airbus, Nasdaq, Labcorp</span></a>
          <a href="../internships.html#internships-chennai"><b>Chennai</b><span>AI/ML internships</span></a>
          <a href="../internships.html#internships-remote"><b>Remote India</b><span>Data &amp; AI, stipends listed</span></a>
      </div></div>
    </li>
    <li class="nav-item" data-nav="tools">
      <a class="nav-top" href="../tools.html">Tools</a><button type="button" class="nav-caret" aria-expanded="false" aria-haspopup="true" aria-label="Tools submenu"><span class="chev" aria-hidden="true">▾</span></button>
      <div class="subnav-wrap"><div class="subnav">
          <a href="../speed.html"><b>⚡ Internet Speed Test</b><span>Download, upload, ping — free</span></a>
          <a href="../tools.html"><b>Developer Tools</b><span>Schema, regex, JSONPath, indexes</span></a>
          <a href="../architecture.html"><b>Architecture Builder</b><span>Design a stack for your app</span></a>
          <a href="../architecture.html#concept-labs"><b>Concept Labs</b><span>CAP, B-tree, JOIN & cache simulators</span></a>
          <a href="../worlds.html"><b>Developer Worlds</b><span>System design, APIs, DevOps & more</span></a>
      </div></div>
    </li>
  </ul>
  <div class="nav-right">
    <span class="dv-theme-wrap"><button type="button" class="dv-theme-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Colour theme: Nebula Live. Activate to change theme." title="Theme: Nebula Live — click to change"><span class="dv-theme-dot" aria-hidden="true"></span><span class="dv-theme-name">Nebula Live</span><span aria-hidden="true">&#9662;</span></button></span>
    <a href="../playground.html" class="nav-pill">&#9654; Run Query</a>
    <button class="nav-toggle" id="navToggle" aria-label="Toggle menu" aria-expanded="false">&#9776;</button>
  </div>
</nav>
<main class="gen-wrap" id="main-content">
  <p class="gen-crumb">${crumb}</p>
${withToc(body)}
  <section class="gen-next" aria-label="Next steps"><h2>Next steps</h2><p>Ask <button type="button" data-verse-ai-open="guide" class="vai-prompt">Verse AI</button> for a recommendation for your workload, prove it in the <a href="../playground.html">Playground</a>, or compare finalists in the <a href="../compare/index.html">Compare hub</a>.</p></section>
  <p class="gen-meta">Last verified ${VERIFIED}. Methodology: DatabaseVerse recommendations are editorial judgements from documented capabilities, licence/hosting facts and workload fit — never pay-for-ranking. Some links may become affiliate links in future; rankings are never for sale. Verify pricing and limits with the vendor before committing.</p>
</main>
<footer class="site-footer" role="contentinfo">
  <div class="footer-copy" style="text-align:center;padding:2rem 1.25rem">
    <a href="../index.html">DatabaseVerse</a> — Choose. Practice. Ship. ·
    <a href="../database/index.html">All databases</a> · <a href="../compare/index.html">Comparisons</a> ·
    <a href="../best-database-for/index.html">Best database for…</a> ·
    <a href="../cheatsheets/index.html">Cheat sheets</a> · <a href="../interview.html">Interview prep</a> ·
    <a href="../data-engineering.html">Data Engineering</a> ·
    <a href="../agents.html#agent-builder">Build Your Agent</a> ·
    <a href="../careers.html">Jobs</a> · <a href="../internships.html">Internships</a> · <a href="../index.html#trending">Trending</a>
  </div>
</footer>
<script type="module" src="../js/datalayer.js"></script>${bodyScripts}
<script src="../js/verse3d.js?v=20261224e" defer></script>
</body>
</html>
`;
}

const faqLd = faqs => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faqs.map(([q, a]) => ({
    '@type': 'Question', name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
});
const faqHtml = faqs => `  <section class="gen-section gen-faq" aria-label="Frequently asked questions">
    <h2>Frequently asked questions</h2>
${faqs.map(([q, a]) => `    <details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
  </section>`;
const linkPills = links => `  <nav class="gen-links" aria-label="Related pages">${links
  .map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join('')}</nav>`;
const list = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
const pairSlug = p => `${slugOf(p.a)}-vs-${slugOf(p.b)}`;
const pairsFor = name => PAIRS.filter(p => p.a === name || p.b === name);

/* ── database/<slug>.html ── */
function databasePage(name) {
  const m = DB_META[name], e = EDITORIAL[name], slug = slugOf(name);
  const canonical = `${SITE}/database/${slug}`;
  const title = `${name} — when to use it, trade-offs & verdict | DatabaseVerse`;
  const desc = `${name} (${m.cat}): ${e.verdict} Licence ${m.license}, query ${m.query}, hosted via ${m.hosted}.`;
  const faqs = [
    [`What is ${name} best for?`, `${name} is best for ${m.useCase.toLowerCase()}. ${e.use[0]}.`],
    [`When should you avoid ${name}?`, e.avoid.join(' ')],
    [`Is ${name} open source?`, `Its licence is ${m.license}. Hosted options include ${m.hosted}.`],
    [`What is the main trade-off of ${name}?`, `${m.pros} — but ${m.cons.toLowerCase()}.`],
  ];
  const related = [
    ...pairsFor(name).map(p => [`${p.a} vs ${p.b}`, `../compare/${pairSlug(p)}.html`]),
    ['Compare in the Arena', `index.html?a=${encodeURIComponent(name)}#comparator`],
    ['Try queries live', '../playground.html'],
    ['All 23 databases', 'index.html'],
  ];
  const body = `  <span class="flag-eyebrow">${esc(m.cat)} database</span>
  <h1>${esc(name)}: <em>when to use it</em></h1>
  <p class="gen-lede">${esc(e.what)}</p>
  <div class="gen-verdict"><small>The verdict</small><p>${esc(e.verdict)}</p></div>
  <section class="gen-section" aria-label="At a glance">
    <h2>At a glance</h2>
    <div class="gen-table-wrap"><table class="gen-table"><tbody>
      <tr><th scope="row">Category</th><td>${esc(m.cat)}</td></tr>
      <tr><th scope="row">Best for</th><td>${esc(m.useCase)}</td></tr>
      <tr><th scope="row">Query language</th><td>${esc(m.query)}</td></tr>
      <tr><th scope="row">Scale</th><td>${esc(m.scale)}</td></tr>
      <tr><th scope="row">Licence</th><td>${esc(m.license)}</td></tr>
      <tr><th scope="row">Hosted options</th><td>${esc(m.hosted)}</td></tr>
      <tr><th scope="row">Strength</th><td>${esc(m.pros)}</td></tr>
      <tr><th scope="row">Watch out</th><td>${esc(m.cons)}</td></tr>
    </tbody></table></div>
  </section>
  <section class="gen-section" aria-label="When to use and when to avoid">
    <h2>When to use it — and when not to</h2>
    <div class="gen-cols">
      <div class="gen-card"><h3>Use ${esc(name)} when</h3>${list(e.use)}</div>
      <div class="gen-card"><h3>Avoid it when</h3>${list(e.avoid)}</div>
    </div>
  </section>
  <div class="gen-cta">
    <a class="btn btn-lg btn-amber" href="index.html#verse-guide">Ask the Verse Guide</a>
    <a class="btn btn-lg btn-ghost" href="../playground.html">Run a live query</a>
  </div>
${faqHtml(faqs)}
  <section class="gen-section" aria-label="Related decisions"><h2>Related decisions</h2>
${linkPills(related)}
  </section>`;
  return shell({
    title, desc, canonical, body, jsonLd: faqLd(faqs),
    crumb: `<a href="../index.html">DatabaseVerse</a> · <a href="index.html">Databases</a> · ${esc(name)}`,
  });
}

/* ── compare/<a>-vs-<b>.html ── */
function comparePage(p) {
  const A = DB_META[p.a], B = DB_META[p.b], slug = pairSlug(p);
  const canonical = `${SITE}/compare/${slug}`;
  const title = `${p.a} vs ${p.b} — verdict, trade-offs & when to choose each | DatabaseVerse`;
  const desc = `${p.a} vs ${p.b}: ${p.verdict}`;
  const rows = [
    ['Category', A.cat, B.cat], ['Best for', A.useCase, B.useCase],
    ['Query language', A.query, B.query], ['Scale', A.scale, B.scale],
    ['Licence', A.license, B.license], ['Hosted options', A.hosted, B.hosted],
    ['Strength', A.pros, B.pros], ['Watch out', A.cons, B.cons],
  ];
  const faqs = [
    [`${p.a} or ${p.b} — which should I choose?`, p.verdict],
    [`When is ${p.a} the better choice?`, p.chooseA.join('; ') + '.'],
    [`When is ${p.b} the better choice?`, p.chooseB.join('; ') + '.'],
    [`How hard is migrating between ${p.a} and ${p.b}?`, p.migration],
  ];
  const body = `  <span class="flag-eyebrow">Head-to-head</span>
  <h1>${esc(p.a)} vs ${esc(p.b)}</h1>
  <p class="gen-lede">Two real options, one decision. Verdict first, evidence below — then prove it in the browser.</p>
  <div class="gen-verdict"><small>The verdict</small><p>${esc(p.verdict)}</p></div>
  <section class="gen-section" aria-label="Side by side">
    <h2>Side by side</h2>
    <div class="gen-table-wrap"><table class="gen-table">
      <thead><tr><th scope="col">Dimension</th><th scope="col">${esc(p.a)}</th><th scope="col">${esc(p.b)}</th></tr></thead>
      <tbody>${rows.map(([d, x, y]) => `<tr><th scope="row">${esc(d)}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>
  <section class="gen-section" aria-label="When to choose each">
    <h2>Choose by workload</h2>
    <div class="gen-cols">
      <div class="gen-card"><h3>Choose ${esc(p.a)} when</h3>${list(p.chooseA)}</div>
      <div class="gen-card"><h3>Choose ${esc(p.b)} when</h3>${list(p.chooseB)}</div>
    </div>
    <p style="margin-top:1.2rem"><b>The core trade-off:</b> ${esc(p.tradeoff)}</p>
    <p><b>Migration note:</b> ${esc(p.migration)}</p>
  </section>
  <div class="gen-cta">
    <a class="btn btn-lg btn-amber" href="index.html?a=${encodeURIComponent(p.a)}&amp;b=${encodeURIComponent(p.b)}#comparator">Open in Compare Arena</a>
    <a class="btn btn-lg btn-ghost" href="../playground.html">Run a live query</a>
  </div>
${faqHtml(faqs)}
  <section class="gen-section" aria-label="Related decisions"><h2>Related decisions</h2>
${linkPills([
    [`${p.a} deep dive`, `../database/${slugOf(p.a)}.html`],
    [`${p.b} deep dive`, `../database/${slugOf(p.b)}.html`],
    ['All comparisons', 'index.html'],
    ['Ask the Verse Guide', 'index.html#verse-guide'],
  ])}
  </section>`;
  return shell({
    title, desc, canonical, body, jsonLd: faqLd(faqs),
    crumb: `<a href="../index.html">DatabaseVerse</a> · <a href="index.html">Compare</a> · ${esc(p.a)} vs ${esc(p.b)}`,
  });
}

/* ── best-database-for/<slug>.html ── */
function bestForPage(b) {
  const canonical = `${SITE}/best-database-for/${b.slug}`;
  const title = `Best database for ${b.label} — recommended stack & alternatives | DatabaseVerse`;
  const desc = `Best database for ${b.label}: ${b.stack}. ${b.why[0]}.`;
  const faqs = [
    [`What is the best database for ${b.label}?`, `Start with ${b.primary}. Recommended stack: ${b.stack}.`],
    [`What should I avoid for ${b.label}?`, b.avoid],
    [`What are the alternatives?`, b.alternatives.join(' ')],
  ];
  const body = `  <span class="flag-eyebrow">Best database for</span>
  <h1>Best database for <em>${esc(b.label)}</em></h1>
  <p class="gen-lede">A stack, not a single product: primary store, cache and search each doing the job they are best at.</p>
  <div class="gen-verdict"><small>Recommended stack</small><p>${esc(b.stack)}</p></div>
  <section class="gen-section" aria-label="Why this stack">
    <h2>Why this stack</h2>${list(b.why)}
    <p style="margin-top:1rem"><b>Avoid:</b> ${esc(b.avoid)}</p>
  </section>
  <section class="gen-section" aria-label="Alternatives">
    <h2>Alternatives worth considering</h2>${list(b.alternatives)}
  </section>
  <div class="gen-cta">
    <a class="btn btn-lg btn-amber" href="index.html#verse-guide">Describe your app to the Guide</a>
    <a class="btn btn-lg btn-ghost" href="../database/${slugOf(b.primary)}.html">${esc(b.primary)} deep dive</a>
  </div>
${faqHtml(faqs)}
  <section class="gen-section" aria-label="More use cases"><h2>More use cases</h2>
${linkPills(BEST_FOR.filter(x => x.slug !== b.slug)
    .map(x => [`Best for ${x.label}`, `${x.slug}.html`]))}
  </section>`;
  return shell({
    title, desc, canonical, body, jsonLd: faqLd(faqs),
    crumb: `<a href="../index.html">DatabaseVerse</a> · <a href="index.html">Best database for</a> · ${esc(b.label)}`,
  });
}

/* ── cheatsheets/<slug>.html ── */
function sheetPage(s) {
  const canonical = `${SITE}/cheatsheets/${s.slug}`;
  const title = `${s.name} cheat sheet — printable one-pager with runnable examples | DatabaseVerse`;
  const desc = `${s.intro} Free, printable, no signup.`;
  const body = `  <span class="flag-eyebrow">Cheat sheet · printable</span>
  <h1>${esc(s.name)} <em>cheat sheet</em></h1>
  <p class="gen-lede">${esc(s.intro)}</p>
  <div class="gen-cta">
    <a class="btn btn-lg btn-amber" href="${s.play}">${esc(s.playLabel)}</a>
    <button type="button" class="btn btn-lg btn-ghost sheet-print-btn" onclick="window.print()">Print / save as PDF</button>
  </div>
  <div class="sheet-grid">
${s.blocks.map(([t, code, note]) => `    <section class="sheet-block" aria-label="${esc(t)}"><h2>${esc(t)}</h2><pre>${esc(code)}</pre><p>${esc(note)}</p></section>`).join('\n')}
  </div>
  <section class="gen-section" aria-label="More cheat sheets"><h2>More cheat sheets</h2>
${linkPills(SHEETS.filter(x => x.slug !== s.slug).map(x => [`${x.name} cheat sheet`, `${x.slug}.html`])
    .concat([['Interview prep hub', '../interview.html'], ['All cheat sheets', 'index.html']]))}
  </section>`;
  return shell({
    title, desc, canonical, body,
    jsonLd: { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc },
    crumb: `<a href="../index.html">DatabaseVerse</a> · <a href="index.html">Cheat sheets</a> · ${esc(s.name)}`,
  });
}


/* Interactive depth for the Databases hub — moved off the homepage in the
   declutter pass so the front door stays calm. */
const DB_HUB_HEAD = `
  <link rel="stylesheet" href="../css/home.css" />
  <link rel="stylesheet" href="../css/engage.css" />
  <link rel="stylesheet" href="../css/pages.css" />
  <link rel="stylesheet" href="../css/intelligence.css" />`;
const DB_HUB_EXTRA = `
  <section class="gen-section" id="verse-guide" aria-label="Verse Guide">
    <h2>Ask the Verse Guide</h2>
    <p class="gen-lede">Describe what you are building in plain English. The Guide ranks all 23 databases with reasoning, trade-offs and a suggested stack — on-device logic, nothing leaves your browser.</p>
    <div id="verseGuide"></div>
  </section>
  <section class="gen-section verse-map-section" id="verse-map" aria-label="Verse Map">
    <h2>The Verse Map</h2>
    <p class="gen-lede">Seven systems, twenty-three worlds. Select a planet to inspect it, then compare it or try its query live.</p>
    <div class="galaxy-filters" id="galaxyFilters" role="group" aria-label="Filter Verse Map by system"></div>
    <div class="galaxy-layout">
      <div class="galaxy-stage" id="galaxyStage"><div class="live-fallback"><b>23 databases · 7 systems</b><span>SQL · NoSQL · Graph · Vector · Time-Series · NewSQL · Embedded — PostgreSQL, MySQL, MongoDB, Redis, Pinecone, Neo4j, Cassandra and 16 more worlds. The interactive map renders here; the full catalogue is below.</span></div></div>
      <aside class="galaxy-detail" id="galaxyDetail" aria-live="polite" aria-label="Selected database details"></aside>
    </div>
    <div class="galaxy-legend" id="galaxyLegend" aria-label="System legend"></div>
  </section>
  <section class="gen-section" id="databases" aria-label="Database catalogue">
    <h2>Catalogue</h2>
    <div class="search-wrap" role="search">
      <span class="search-count" id="searchCount" aria-live="polite"></span>
      <input type="search" id="searchInput" placeholder="Search databases, use cases, query languages…" aria-label="Search databases" style="padding-left:3rem" />
      <span class="search-icon" aria-hidden="true">&#9740;</span>
    </div>
    <div class="cat-pills" role="group" aria-label="Filter by category">
      <button class="cat-pill active" data-cat="All">All (23)</button>
      <button class="cat-pill" data-cat="SQL">SQL</button>
      <button class="cat-pill" data-cat="NoSQL">NoSQL</button>
      <button class="cat-pill" data-cat="Graph">Graph</button>
      <button class="cat-pill" data-cat="Vector">Vector</button>
      <button class="cat-pill" data-cat="Time-Series">Time-Series</button>
      <button class="cat-pill" data-cat="NewSQL">NewSQL</button>
      <button class="cat-pill" data-cat="Embedded">Embedded</button>
    </div>
    ${['sql:SQL:SQL — Relational','nosql:NoSQL:NoSQL — Non-Relational','graph:Graph:Graph','vector:Vector:Vector — AI-Native Search','timeseries:Time-Series:Time-Series','newsql:NewSQL:NewSQL — Distributed Relational','embedded:Embedded:Embedded & In-Process'].map(x=>{const[cls,cat,label]=x.split(':');return `<div class="cat-section" id="section-${cls}"><div class="cat-section-header"><div class="cat-section-bar ${cls}" aria-hidden="true"></div><h3 class="cat-section-name">${label}</h3><span class="cat-section-count" data-cat-count="${cat}"></span></div><div class="db-grid" id="grid-${cls}" role="list" aria-label="${cat} databases"></div></div>`}).join('\n    ')}
  </section>
  <section class="gen-section" id="comparator" aria-label="Compare Arena">
    <h2>Compare Arena</h2>
    <p class="gen-lede">Any two databases, nine dimensions, one shareable verdict.</p>
    <div class="compare-selects">
      <div class="cmp-select-wrap"><select id="compareA" aria-label="First database to compare"></select></div>
      <div class="vs-chip" aria-hidden="true">VS</div>
      <div class="cmp-select-wrap"><select id="compareB" aria-label="Second database to compare"></select></div>
    </div>
    <div id="compareResult" aria-live="polite"></div>
  </section>
  <section class="gen-section" id="quiz" aria-label="60-second quiz">
    <h2>Find your database in 60 seconds</h2>
    <p class="gen-lede">Four questions, one verdict you can share with your team.</p>
    <div id="quizBody" aria-live="polite"></div>
  </section>
  <section class="gen-section" aria-label="Use cases">
    <h2>Choose by mission</h2>
    <div class="uc-grid" id="usecaseGrid" aria-label="Use case recommendations"></div>
  </section>
  <section class="gen-section" id="methodology" aria-label="Methodology">
    <h2>Methodology</h2>
    <p>Recommendations are deterministic, on-device rules over documented capabilities — labelled as such, never dressed up as AI. Every verdict names its trade-off. Rankings are never for sale; sponsor slots are always labelled and some links may become affiliate links in future.</p>
    <p>Databases are half the story — pipelines move the data. Continue into <a href="../data-engineering.html">Data Engineering</a>: ETL/ELT, Kafka streaming, lakehouses and the pipeline chooser.</p>
  </section>`;
const DB_HUB_SCRIPTS = `
<div id="toast" role="status" aria-live="polite"><span class="toast-icon">&#10003;</span><span class="toast-msg"></span></div>
<script type="module">
  import { initNav } from '../js/nav.js';
  import { initGlobalSearch } from '../js/engage.js';
  import { initIntelligence } from '../js/intelligence.js';
  import { initVerseAi } from '../js/verse-ai.js';
  import { initCards, initSearch, initComparator, initQuiz, initUseCases, initGalaxy } from '../js/home.js';
  initNav(); initGlobalSearch(); initCards(); initSearch(); initComparator();
  initQuiz(); initUseCases(); initGalaxy(); initIntelligence(); initVerseAi();
</script>`;

/* ── Hub index pages ── */
function hubPage({ dir, title, desc, eyebrow, h1, lede, cards, canonicalPath, extra = '', extraHead = '', bodyScripts }) {
  const body = `  <span class="flag-eyebrow">${esc(eyebrow)}</span>
  <h1>${h1}</h1>
  <p class="gen-lede">${esc(lede)}</p>
  <div class="gen-index-grid" style="margin-top:2.2rem">
${cards.map(([k, t, s, h]) => `    <a class="gen-index-card" href="${h}"><small>${esc(k)}</small><b>${esc(t)}</b><span>${esc(s)}</span></a>`).join('\n')}
  </div>${extra}`;
  return shell({
    title, desc, canonical: `${SITE}/${canonicalPath}`, body,
    crumb: `<a href="../index.html">DatabaseVerse</a> · ${esc(eyebrow)}`, extraHead, bodyScripts,
  });
}

/* ── Emit everything + sitemap ── */
export function generate() {
  const written = [];
  const write = (rel, content) => {
    const abs = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    written.push(rel);
  };
  const names = Object.keys(DB_META);
  if (names.length !== 23) throw new Error(`expected 23 databases, got ${names.length}`);
  for (const n of names) {
    if (!EDITORIAL[n]) throw new Error(`missing editorial for ${n}`);
    write(`database/${slugOf(n)}.html`, databasePage(n));
  }
  write('database/index.html', hubPage({
    dir: 'database', canonicalPath: 'database/',
    title: 'Which Database Should You Use? All 23 Compared | DatabaseVerse',
    desc: 'Every DatabaseVerse database in one place: 23 systems across SQL, NoSQL, graph, vector, time-series, NewSQL and embedded — each with a verdict, trade-offs and live playground links.',
    eyebrow: 'Databases', h1: 'All 23 databases, <em>with verdicts</em>',
    lede: 'Grouped by the job they do. Open any database for when to use it, when to avoid it, and the honest trade-off.',
    cards: CATEGORIES.flatMap(cat => names.filter(n => DB_META[n].cat === cat)
      .map(n => [cat, n, DB_META[n].useCase, `${slugOf(n)}.html`])),
    extra: DB_HUB_EXTRA, extraHead: DB_HUB_HEAD, bodyScripts: DB_HUB_SCRIPTS,
  }));
  for (const p of PAIRS) write(`compare/${pairSlug(p)}.html`, comparePage(p));
  write('compare/index.html', hubPage({
    dir: 'compare', canonicalPath: 'compare/',
    title: 'Database comparisons — verdict-first head-to-heads | DatabaseVerse',
    desc: 'Curated database comparisons with a verdict first: PostgreSQL vs MySQL, PostgreSQL vs MongoDB, Pinecone vs Qdrant and more — choose-X-when, trade-offs and migration notes.',
    eyebrow: 'Compare', h1: 'Head-to-head, <em>verdict first</em>',
    lede: 'Twelve decision-real comparisons, curated by hand — not 253 generated pairs. Each one opens with the answer.',
    cards: PAIRS.map(p => ['Comparison', `${p.a} vs ${p.b}`, p.verdict.split('.')[0] + '.', `${pairSlug(p)}.html`]),
  }));
  for (const b of BEST_FOR) write(`best-database-for/${b.slug}.html`, bestForPage(b));
  write('best-database-for/index.html', hubPage({
    dir: 'best-database-for', canonicalPath: 'best-database-for/',
    title: 'Best database for your use case — recommended stacks | DatabaseVerse',
    desc: 'Best database for SaaS, e-commerce, realtime chat, AI/RAG, analytics, mobile, fintech and blogs — recommended primary + cache + search stacks with alternatives.',
    eyebrow: 'Best database for', h1: 'Best database for <em>what you are building</em>',
    lede: 'Stacks, not single products: the primary store, cache and search layer for eight common workloads.',
    cards: BEST_FOR.map(b => ['Use case', `Best for ${b.label}`, b.stack, `${b.slug}.html`]),
  }));
  for (const s of SHEETS) write(`cheatsheets/${s.slug}.html`, sheetPage(s));
  write('cheatsheets/index.html', hubPage({
    dir: 'cheatsheets', canonicalPath: 'cheatsheets/',
    title: 'Database cheat sheets — SQL, PostgreSQL, MongoDB, Redis | DatabaseVerse',
    desc: 'Free printable cheat sheets for SQL, PostgreSQL, MongoDB and Redis — the patterns you actually use, each linked to a runnable in-browser playground. No signup.',
    eyebrow: 'Cheat sheets', h1: 'Cheat sheets you can <em>actually run</em>',
    lede: 'One page each, printable, and every pattern links to a live playground. Free, no signup, no email gate.',
    cards: SHEETS.map(s => ['Cheat sheet', `${s.name} cheat sheet`, s.intro, `${s.slug}.html`]),
  }));

  /* Sitemap: main pages + generated, canonical clean URLs, sorted-stable */
  const main = [
    ['/', 'weekly', '1.0'], ['/interview', 'weekly', '0.9'], ['/learn', 'weekly', '0.9'],
    ['/ai', 'weekly', '0.9'], ['/agents', 'weekly', '0.9'], ['/radar', 'daily', '0.9'],
    ['/careers', 'daily', '0.9'], ['/internships', 'daily', '0.9'], ['/worlds', 'weekly', '0.8'],
    ['/data-engineering', 'weekly', '0.9'],
    ['/architecture', 'weekly', '0.8'], ['/playground', 'monthly', '0.8'],
    ['/tools', 'monthly', '0.8'], ['/game', 'weekly', '0.8'], ['/play', 'weekly', '0.8'], ['/city', 'weekly', '0.8'], ['/ride', 'weekly', '0.8'], ['/speed', 'weekly', '0.9'],
    ['/database/', 'weekly', '0.9'], ['/compare/', 'weekly', '0.9'],
    ['/best-database-for/', 'weekly', '0.9'], ['/cheatsheets/', 'weekly', '0.9'],
    ['/guides/', 'weekly', '0.9'], ['/guides/internships-jan-feb-2027-bengaluru', 'weekly', '0.8'],
    ['/guides/internships-jan-feb-2027-chennai-remote', 'weekly', '0.8'],
    ['/guides/data-engineering-internship-roadmap', 'weekly', '0.8'],
    ['/guides/apply-internships-safely-no-fee', 'weekly', '0.8'],
    ['/guides/sql-vs-nosql-2027', 'weekly', '0.8'],
  ];
  const gen = [
    ...names.map(n => [`/database/${slugOf(n)}`, 'monthly', '0.8']),
    ...PAIRS.map(p => [`/compare/${pairSlug(p)}`, 'monthly', '0.8']),
    ...BEST_FOR.map(b => [`/best-database-for/${b.slug}`, 'monthly', '0.8']),
    ...SHEETS.map(s => [`/cheatsheets/${s.slug}`, 'monthly', '0.8']),
  ];
  const urls = [...main, ...gen];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(([u, f, pr]) => `  <url><loc>${SITE}${u}</loc>${main.some(m => m[0] === u) ? '<lastmod>2026-12-24</lastmod>' : ''}<changefreq>${f}</changefreq><priority>${pr}</priority></url>`)
    .join('\n')}\n</urlset>\n`;
  write('sitemap.xml', sitemap);
  return { written, urlCount: urls.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { written, urlCount } = generate();
  console.log(`generate-seo: wrote ${written.length} files, sitemap lists ${urlCount} URLs`);
}
