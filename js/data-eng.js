/* data-eng.js — Data Engineering hub interactive:
   pipeline chooser (batch vs streaming vs lakehouse) + learning
   path with XP persisted locally. Deterministic, on-device. */
'use strict';

export const DE_PATH = [
  ['Analytical SQL', 'Window functions, CTEs, aggregation — run them live in the Playground.', 'playground.html', 40],
  ['Columnar thinking', 'Parquet + DuckDB: why column stores crush row stores for analytics.', 'database/duckdb.html', 40],
  ['ETL vs ELT & dbt', 'Land raw, transform in the warehouse with tested, versioned models.', 'data-engineering.html#etl-elt', 60],
  ['Orchestration', 'Airflow/Dagster: schedules, retries, backfills, idempotent tasks.', 'data-engineering.html#orchestration', 60],
  ['Streaming ingestion', 'Kafka → Flink/Spark Structured Streaming, exactly-once, late data.', 'data-engineering.html#streaming', 80],
  ['Lakehouse formats', 'Iceberg/Delta/Hudi: ACID tables on object storage.', 'data-engineering.html#lakehouse', 60],
  ['Quality & lineage', 'Contracts, freshness checks, tests, and tracing a number to its source.', 'data-engineering.html#quality', 60],
  ['CDC & reverse ETL', 'Debezium change streams in; Hightouch/Census activation back to product tools.', 'data-engineering.html#more-topics', 60],
  ['Spark internals & cost', 'Partitions, shuffle, skew — and the warehouse bill you can actually control.', 'data-engineering.html#more-topics', 80],
  ['Cloud DE & real-time OLAP', 'AWS/GCP/Azure stacks; ClickHouse/Druid/Pinot for sub-second dashboards.', 'data-engineering.html#more-topics', 60],
  ['Semantic layer & feature stores', 'One metric definition everywhere; offline/online features without training-serving skew.', 'data-engineering.html#more-topics', 60],
  ['Interview drill', 'Design a pipeline live: ingestion, storage, serving, failure modes.', 'data-engineering.html#interview', 80],
];

export function recommendPipeline({ freshness, volume, sources } = {}) {
  const stream = freshness === 'seconds' || freshness === 'minutes';
  const huge = volume === 'huge';
  const many = sources === 'many';
  if (stream) return {
    mode: 'Streaming-first',
    stack: 'Kafka (ingest) → Flink or Spark Structured Streaming (process) → Iceberg/Delta lakehouse + Redis/DuckDB serving',
    why: 'Freshness in seconds/minutes means events, not batches. Kafka decouples producers, a stream processor handles windows and late data, and the lakehouse keeps a replayable history.',
    watch: 'Exactly-once is a property of the whole chain (idempotent sinks, checkpointing), not a checkbox. Budget for schema registry + dead-letter handling from day one.',
  };
  if (huge || many) return {
    mode: 'ELT into a lakehouse',
    stack: 'Airbyte/Fivetran or Kafka Connect (land raw) → object storage + Iceberg/Delta → dbt models → warehouse/BI serving',
    why: 'At scale with many sources, land raw first and transform where compute is elastic. ELT keeps reprocessing cheap when logic changes — and it always changes.',
    watch: 'Partition and cluster deliberately; unpartitioned lake tables turn every query into a full scan and a surprise bill.',
  };
  return {
    mode: 'Batch ELT, keep it simple',
    stack: 'Scheduled extracts → PostgreSQL/Snowflake/BigQuery → dbt models → dashboard, orchestrated by Airflow or Dagster',
    why: 'Hourly/daily freshness with modest volume does not need streaming complexity. A boring, idempotent batch pipeline you can backfill beats a clever one you cannot debug.',
    watch: 'Make every load idempotent (merge on natural key or delete-then-insert per partition) so re-runs never double-count.',
  };
}

const escDe = s => String(s).replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initDataEng() {
  const host = document.getElementById('deChooser');
  if (host) {
    const state = { freshness: 'hours', volume: 'medium', sources: 'few' };
    const groups = [
      ['freshness', 'How fresh must data be?', [['seconds', 'Seconds'], ['minutes', 'Minutes'], ['hours', 'Hourly'], ['daily', 'Daily']]],
      ['volume', 'Daily volume?', [['small', 'Under 1 GB'], ['medium', '1–100 GB'], ['huge', '100 GB+']]],
      ['sources', 'How many sources?', [['few', 'A few systems'], ['many', 'Dozens of sources']]],
    ];
    const render = () => {
      const r = recommendPipeline(state);
      host.innerHTML = groups.map(([key, label, opts]) => `
        <p><b>${label}</b></p>
        <div class="chip-row" role="group" aria-label="${label}">
          ${opts.map(([v, t]) => `<button type="button" class="chip" data-de="${key}:${v}"
            aria-pressed="${state[key] === v}">${t}</button>`).join('')}
        </div>`).join('') + `
        <div class="de-verdict" aria-live="polite">
          <p class="section-label">Recommended architecture</p>
          <h3>${escDe(r.mode)}</h3>
          <div class="de-flow">${r.stack.split('→').map(s =>
            `<div class="de-node"><b>${escDe(s.trim())}</b></div>`).join('<span class="de-arrow" aria-hidden="true">→</span>')}</div>
          <p>${escDe(r.why)}</p>
          <p style="margin-top:.6rem"><b>Watch out:</b> ${escDe(r.watch)}</p>
          <p style="margin-top:.8rem"><a class="pv-link" href="architecture.html">Design the full stack →</a>
          · <a class="pv-link" href="careers.html">Data roles hiring now →</a></p>
        </div>`;
      host.querySelectorAll('[data-de]').forEach(btn => btn.addEventListener('click', () => {
        const [k, v] = btn.dataset.de.split(':');
        state[k] = v; render();
      }));
    };
    render();
  }
  const path = document.getElementById('dePath');
  if (path) {
    let done = [];
    try { done = JSON.parse(localStorage.getItem('dv-de-path') || '[]'); } catch { done = []; }
    const paint = () => {
      const xp = DE_PATH.reduce((sum, s, i) => sum + (done.includes(i) ? s[3] : 0), 0);
      const total = DE_PATH.reduce((sum, s) => sum + s[3], 0);
      path.innerHTML = `
        <p class="de-xp" data-de-xp>${xp} / ${total} XP · ${done.length} of ${DE_PATH.length} steps done</p>
        <ul class="de-path" style="margin-top:1rem">${DE_PATH.map(([t, d, href, pts], i) => `
          <li><input type="checkbox" id="de-step-${i}" data-de-step="${i}" ${done.includes(i) ? 'checked' : ''}>
            <label for="de-step-${i}"><b>${escDe(t)} <span class="de-xp">+${pts} XP</span></b>
            <span>${escDe(d)} <a class="pv-link" href="${escDe(href)}">Open →</a></span></label></li>`).join('')}
        </ul>`;
      path.querySelectorAll('[data-de-step]').forEach(cb => cb.addEventListener('change', () => {
        const i = Number(cb.dataset.deStep);
        done = cb.checked ? [...new Set([...done, i])] : done.filter(x => x !== i);
        try { localStorage.setItem('dv-de-path', JSON.stringify(done)); } catch { /* private mode */ }
        paint();
      }));
    };
    paint();
  }
}
