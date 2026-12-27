#!/usr/bin/env node
/**
 * build-internships.mjs — renders crawlable static internship cards +
 * JobPosting structured data from data/internships.json into
 * internships.html, the home-page top picks in index.html, and the
 * Jobs structured data in careers.html (from js/jobs-data.js).
 *
 * Why static: search engines and no-JS visitors must see real listings,
 * not an empty container. JS only filters the rendered cards.
 * Listings past their applyBy date are hidden here and pruned from the
 * data file by the daily update bot. Never invents stipends/deadlines:
 * baseSalary is emitted only where stipendMin/stipendMax are stated,
 * validThrough only where applyBy is a real known deadline.
 *
 * Usage: node scripts/build-internships.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://databaseverse.com';

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function loadInternships(today = new Date().toISOString().slice(0, 10)) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/internships.json'), 'utf8'));
  const listings = (raw.listings || []).filter(l => !l.applyBy || l.applyBy >= today);
  return { meta: raw.meta || {}, listings, expired: (raw.listings || []).length - listings.length };
}

const cityAnchor = c => `internships-${c.toLowerCase()}`;

export function internshipCard(l) {
  const meta = [l.location, l.workType, `Starts: ${l.startLabel}`, l.duration]
    .filter(Boolean).map(esc).join(' · ');
  const stipend = l.stipend ? `<p class="intern-stipend"><b>Stipend:</b> ${esc(l.stipend)}</p>` : '';
  const skills = (l.skills || []).map(s => `<span>${esc(s)}</span>`).join('');
  const track = [
    `data-company="${esc(l.company)}"`, `data-role="${esc(l.role)}"`,
    l.stipendMin ? `data-stipend-min="${l.stipendMin}"` : '',
    l.stipendMax ? `data-stipend-max="${l.stipendMax}"` : '',
    l.applyBy ? `data-apply-by="${esc(l.applyBy)}"` : '',
  ].filter(Boolean).join(' ');
  return `       <article class="pv-card glass intern-card" data-city="${esc(l.city)}" data-start="${esc(l.start)}" ${track} data-search="${esc(`${l.company} ${l.role} ${(l.skills || []).join(' ')}`.toLowerCase())}">
         <p class="intern-kicker">${esc(l.city)} · ${esc(l.startLabel)}</p>
         <h3>${esc(l.company)} — ${esc(l.role)}</h3>
         <p class="intern-meta">${meta}</p>
         ${stipend}
         <p><b>Who can apply:</b> ${esc(l.eligibility)}</p>
         <p class="intern-deadline"><b>${esc(l.applyByLabel)}</b></p>
         <p class="intern-skills">${skills}</p>
         <p class="intern-apply"><a class="btn btn-amber" href="${esc(l.applyUrl)}" target="_blank" rel="noopener">Apply now ↗</a> <span class="intern-source">Source: ${esc(l.source)}</span></p>
       </article>`;
}

export function internshipSections(listings) {
  const cities = ['Bengaluru', 'Chennai', 'Pune', 'Remote'];
  return cities.map(city => {
    const items = listings.filter(l => l.city === city);
    if (!items.length) return '';
    const heading = city === 'Remote'
      ? 'Remote internships in India — January & February 2027'
      : `${city} internships starting January & February 2027`;
    return `  <section class="pv-section intern-city" id="${cityAnchor(city)}" aria-label="${esc(heading)}"><div class="pv-wrap">
    <div class="pv-head"><span class="section-label">${esc(city)} · ${items.length} open</span><h2>${esc(heading)}</h2></div>
    <div class="bento intern-grid">
${items.map(internshipCard).join('\n')}
    </div>
  </div></section>`;
  }).filter(Boolean).join('\n');
}

function jobPosting(l, checked) {
  const posting = {
    '@type': 'JobPosting',
    title: `${l.role} at ${l.company}`,
    description: `${l.company} is hiring a ${l.role} in ${l.location}. Duration: ${l.duration}. Start: ${l.startLabel}. Eligibility: ${l.eligibility}. Skills: ${(l.skills || []).join(', ')}. Apply on the official posting: ${l.applyUrl}`,
    datePosted: checked,
    employmentType: 'INTERN',
    hiringOrganization: { '@type': 'Organization', name: l.company },
    url: `${SITE}/internships#${cityAnchor(l.city)}`,
    directApply: false,
  };
  if (l.applyBy) posting.validThrough = `${l.applyBy}T23:59:59+05:30`;
  if (l.city === 'Remote') {
    posting.jobLocationType = 'TELECOMMUTE';
    posting.applicantLocationRequirements = { '@type': 'Country', name: 'India' };
  } else {
    posting.jobLocation = {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: l.city, addressCountry: 'IN' },
    };
  }
  if (l.stipendMin && l.stipendMax) {
    posting.baseSalary = {
      '@type': 'MonetaryAmount', currency: 'INR',
      value: { '@type': 'QuantitativeValue', minValue: l.stipendMin, maxValue: l.stipendMax, unitText: 'MONTH' },
    };
  }
  return posting;
}

export function internshipsJsonLd(listings, checked) {
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DatabaseVerse', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Internships 2027', item: `${SITE}/internships` },
      ],
    },
    {
      '@type': 'ItemList',
      name: 'Open internships starting January and February 2027',
      numberOfItems: listings.length,
      itemListElement: listings.map((l, i) => ({
        '@type': 'ListItem', position: i + 1, item: jobPosting(l, checked),
      })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        ['Which internships are open for students starting in January or February 2027?',
          `DatabaseVerse lists ${listings.length} checked-open internships starting January/February 2027 across Bengaluru, Chennai, Pune and remote India, including Amazon, Airbus, Express Analytics, TISH Labs and HyperQuark. Each listing links to the official application page.`],
        ['Do I have to pay to apply for these internships?',
          'No. Applying is free. A real internship never charges registration, training or certificate fees — if anyone asks you to pay, walk away and verify on the company official careers page.'],
        ['Where can I find remote internships in India for 2027?',
          'The Remote section lists remote India internships such as Express Analytics Agentic AI intern, TISH Labs Data Engineering Trainee and HyperQuark Generative AI Engineer Intern, with stipends and apply-by dates where the listing states them.'],
      ].map(([q, a]) => ({
        '@type': 'Question', name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ];
  return `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n</script>`;
}

export function homeTopPicks(listings) {
  const picks = listings.filter(l => l.featured).slice(0, 4);
  return picks.map(l => `        <a class="intern-pick glass" href="internships.html#${cityAnchor(l.city)}">
          <small>${esc(l.city)} · ${esc(l.startLabel)}</small>
          <b>${esc(l.company)}</b>
          <span>${esc(l.role)}${l.stipend ? ` · ${esc(l.stipend)}` : ''}</span>
          <span class="go">View &amp; apply →</span>
        </a>`).join('\n');
}

export async function careersJsonLd() {
  const mod = await import(pathToFileURL(path.join(ROOT, 'js/jobs-data.js')).href + `?t=${Date.now()}`);
  const jobs = mod.JOBS || [];
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DatabaseVerse', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Careers & Jobs', item: `${SITE}/careers` },
      ],
    },
    {
      '@type': 'ItemList',
      name: 'Latest backend, data, AI and DevOps job openings',
      numberOfItems: jobs.length,
      itemListElement: jobs.map((j, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'JobPosting',
          title: j.title,
          description: `${j.company} is hiring a ${j.title} (${j.category}, ${j.level}). Location: ${j.location}. Tags: ${(j.tags || []).join(', ')}. Source: ${j.source}. Apply on the official posting: ${j.applyUrl}`,
          datePosted: j.posted,
          hiringOrganization: { '@type': 'Organization', name: j.company },
          jobLocationType: 'TELECOMMUTE',
          url: `${SITE}/careers#jobs`,
          directApply: false,
        },
      })),
    },
  ];
  return `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n</script>`;
}

function inject(rel, marker, content) {
  const abs = path.join(ROOT, rel);
  const html = fs.readFileSync(abs, 'utf8');
  const re = new RegExp(`(<!-- ${marker}:START -->)[\\s\\S]*?(<!-- ${marker}:END -->)`);
  if (!re.test(html)) throw new Error(`${rel}: marker ${marker} not found`);
  fs.writeFileSync(abs, html.replace(re, `$1\n${content}\n$2`));
}

export async function buildInternships() {
  const { meta, listings, expired } = loadInternships();
  const checked = meta.checked || new Date().toISOString().slice(0, 10);
  inject('internships.html', 'INTERNSHIPS', internshipSections(listings));
  inject('internships.html', 'INTERNSHIPS-JSONLD', internshipsJsonLd(listings, checked));
  inject('index.html', 'INTERNSHIP-PICKS', homeTopPicks(listings));
  inject('careers.html', 'JOBS-JSONLD', await careersJsonLd());
  return { count: listings.length, expired };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { count, expired } = await buildInternships();
  console.log(`build-internships: rendered ${count} open listings (${expired} expired hidden)`);
}
