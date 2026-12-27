/**
 * tests/analytics.mjs — Adobe datalayer measurement-plan suite.
 * Boots real pages, loads js/datalayer.js against them, simulates clicks,
 * and asserts the payloads Adobe Tags will receive: applyClicked (north
 * star), page MAP sections, flash bar, listing filters, guide CTA,
 * newsletter status. No PII may appear in any payload.
 */
import { bootPage, imp, sleep } from './helpers.mjs';

const events = w => w.adobeDataLayer || [];
const find = (w, action) => events(w).find(e =>
  e.web?.databaseverse?.interactionDetails?.action === action);
const details = e => e.web.databaseverse.interactionDetails;

async function loadDatalayer(window, document) {
  globalThis.innerWidth = window.innerWidth;
  globalThis.innerHeight = window.innerHeight;
  globalThis.scrollY = 0;
  Object.defineProperty(globalThis, '_DBV', { get: () => window._DBV, configurable: true });
  globalThis.addEventListener = window.addEventListener.bind(window);
  globalThis.removeEventListener = window.removeEventListener.bind(window);
  await imp('datalayer.js');
  document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
}

export async function analyticsSuite(t) {
  await t.section('analytics-internships', async () => {
    const { window: w, document: d, $$ } = await bootPage('internships');
    await loadDatalayer(w, d);
    const page = events(w).find(e => e.event === 'pageloaded');
    t.eq(page?.web?.webPageDetails?.name, 'DBV:Internships', 'internships page MAP name');
    t.eq(page?.web?.webPageDetails?.siteSection, 'Internships', 'internships section not Other');
    t.ok(events(w).some(e => e.event === 'flashBarImpression'), 'flash bar impression fires once');
    t.ok($$('.intern-card[data-company]').length >= 14, 'intern cards carry tracking metadata');

    // Apply click on a stipended, deadline-dated listing (TISH Labs ₹40–60k)
    const tish = $$('.intern-card').find(c => c.dataset.company === 'TISH Labs');
    t.ok(!!tish, 'TISH Labs card present');
    tish.querySelector('.intern-apply a').click();
    const apply = find(w, 'applyClicked');
    t.ok(!!apply, 'applyClicked pushed');
    if (apply) {
      const det = details(apply);
      t.eq(apply.event, 'linkClicked', 'apply rides linkClicked');
      t.eq(apply.web.webInteraction.type, 'exit', 'apply is an exit click');
      t.eq(apply.web.webInteraction.region, 'internship-card', 'apply region');
      t.eq(det.listingType, 'internship', 'listingType internship');
      t.eq(det.company, 'TISH Labs', 'company metadata');
      t.eq(det.city, 'Remote', 'city metadata');
      t.eq(det.stipendBand, '50k-plus', 'stipend band from max ₹60k');
      t.eq(det.applyBy, '2027-01-31', 'deadline metadata');
      t.ok(Number.isInteger(det.deadlineDaysLeft) && det.deadlineDaysLeft > 0, 'deadlineDaysLeft computed');
      t.ok(det.position >= 1, 'position in list');
      t.eq(det.sourcePage, 'DBV:Internships', 'sourcePage');
    }
    const applies = events(w).filter(e => details(e)?.action === 'applyClicked');
    const genericExits = events(w).filter(e => e.event === 'linkClicked'
      && e.web.webInteraction.type === 'exit' && !details(e)?.action);
    t.eq(applies.length, 1, 'exactly one apply event (no double-count)');
    t.eq(genericExits.length, 0, 'apply link not also counted as generic outbound');

    // Undisclosed stipend band (Amazon)
    const amazon = $$('.intern-card').find(c => c.dataset.company === 'Amazon');
    amazon.querySelector('.intern-apply a').click();
    const all = events(w).filter(e => details(e)?.action === 'applyClicked');
    t.eq(details(all[1]).stipendBand, 'undisclosed', 'no stipend stated → undisclosed band');
    t.eq(details(all[1]).deadlineDaysLeft, null, 'no deadline stated → null days left');

    // Listing filter with result count
    d.querySelector('[data-filter-city="Chennai"]').click();
    await sleep(20);
    const filter = find(w, 'listingFilter');
    t.ok(!!filter, 'listingFilter pushed');
    if (filter) {
      t.eq(details(filter).dimension, 'city', 'filter dimension');
      t.eq(details(filter).value, 'Chennai', 'filter value');
      t.eq(details(filter).resultCount, 4, 'filter result count = visible Chennai cards');
    }

    // Flash bar click + dismiss
    d.querySelector('.dv-flash-links a').click();
    t.eq(details(find(w, 'flashBarClick'))?.target, 'internships', 'flash click target');
    d.querySelector('.dv-flash-close').click();
    t.ok(!!find(w, 'flashBarDismiss'), 'flash dismiss tracked');
  });

  await t.section('analytics-careers', async () => {
    const { window: w, document: d, $$ } = await bootPage('careers');
    await loadDatalayer(w, d);
    const page = events(w).find(e => e.event === 'pageloaded');
    t.eq(page?.web?.webPageDetails?.name, 'DBV:Careers', 'careers page MAP name');
    const card = $$('[data-job-card]')[0];
    t.ok(!!card?.dataset.company, 'job cards carry tracking metadata');
    card.querySelector('a[target="_blank"]').click();
    const apply = find(w, 'applyClicked');
    t.ok(!!apply, 'job applyClicked pushed');
    if (apply) {
      t.eq(details(apply).listingType, 'job', 'listingType job');
      t.eq(details(apply).company, card.dataset.company, 'job company metadata');
      t.eq(details(apply).role, card.dataset.title, 'job role metadata');
      t.eq(apply.web.webInteraction.region, 'job-card', 'job region');
    }
    d.querySelector('[data-job-cat="Data"]')?.click();
    await sleep(20);
    const filter = find(w, 'listingFilter');
    t.eq(details(filter)?.dimension, 'category', 'job category filter tracked');
  });

  await t.section('analytics-guides', async () => {
    const { window: w, document: d, $$ } = await bootPage('guides/internships-jan-feb-2027-bengaluru');
    await loadDatalayer(w, d);
    const page = events(w).find(e => e.event === 'pageloaded');
    t.eq(page?.web?.webPageDetails?.siteSection, 'Guides', 'guide section not Other');
    t.eq(page?.web?.webPageDetails?.name,
      'DBV:Guides:internships-jan-feb-2027-bengaluru', 'guide page name carries slug');
    const cta = $$('a[href]').find(a => /internships\.html/.test(a.getAttribute('href') || '')
      && !a.closest('.nav-links, .footer-nav, .dv-flash'));
    t.ok(!!cta, 'guide has listings CTA');
    cta?.click();
    t.eq(details(find(w, 'guideCtaClick'))?.target, 'internships', 'guide CTA tracked');
  });

  await t.section('analytics-newsletter-utm', async () => {
    const { window: w, document: d } = await bootPage('index', {
      url: 'http://localhost/index.html?utm_source=whatsapp&utm_medium=share&utm_campaign=internships-jan27',
    });
    await loadDatalayer(w, d);
    const page = events(w).find(e => e.event === 'pageloaded');
    t.eq(page?.web?.databaseverse?.campaignDetails?.source, 'whatsapp', 'UTM source captured');
    t.eq(page?.web?.databaseverse?.campaignDetails?.campaign, 'internships-jan27', 'UTM campaign captured');
    const form = d.querySelector('.newsletter-form');
    t.ok(!!form, 'newsletter form present');
    if (form) {
      const input = form.querySelector('input[type="email"]');
      input.value = 'not-an-email';
      form.querySelector('button').click();
      let signup = events(w).filter(e => details(e)?.action === 'newsletterSignup').pop();
      t.eq(details(signup)?.status, 'failure', 'invalid email → signup failure');
      input.value = 'student@example.com';
      form.querySelector('button').click();
      signup = events(w).filter(e => details(e)?.action === 'newsletterSignup').pop();
      t.eq(details(signup)?.status, 'success', 'valid email → signup success');
      t.eq(details(signup)?.emailDomain, 'example.com', 'domain only tracked');
      t.ok(!JSON.stringify(events(w)).includes('student@example.com'), 'raw email never in payloads');
    }
  });
}
