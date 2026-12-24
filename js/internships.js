/**
 * js/internships.js — filters the static, crawlable internship cards
 * rendered by scripts/build-internships.mjs. No listings live only in JS.
 */
'use strict';

export function initInternships() {
  const cards = [...document.querySelectorAll('.intern-card')];
  if (!cards.length) return;
  const cityChips = [...document.querySelectorAll('[data-filter-city]')];
  const startChips = [...document.querySelectorAll('[data-filter-start]')];
  const count = document.getElementById('internCount');
  let city = 'all';
  let start = 'all';

  // Deep links from nav/home: #internships-bengaluru etc. preselect the city.
  const fromHash = {
    '#internships-bengaluru': 'Bengaluru',
    '#internships-chennai': 'Chennai',
    '#internships-pune': 'Pune',
    '#internships-remote': 'Remote',
  }[location.hash];
  if (fromHash) city = fromHash;

  const apply = () => {
    let visible = 0;
    for (const card of cards) {
      const show = (city === 'all' || card.dataset.city === city)
        && (start === 'all' || card.dataset.start === start);
      card.hidden = !show;
      if (show) visible++;
    }
    document.querySelectorAll('.intern-city').forEach(section => {
      section.hidden = ![...section.querySelectorAll('.intern-card')].some(c => !c.hidden);
    });
    cityChips.forEach(chip => {
      const active = chip.dataset.filterCity === city;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    startChips.forEach(chip => {
      const active = chip.dataset.filterStart === start;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    if (count) {
      count.textContent = `${visible} open internship${visible === 1 ? '' : 's'} shown`
        + `${city !== 'all' ? ` in ${city}` : ''}`
        + `${start !== 'all' ? ` starting ${start === '2027-01' ? 'January' : 'February'} 2027` : ''}. Checked 24 Dec 2026.`;
    }
  };

  cityChips.forEach(chip => chip.addEventListener('click', () => { city = chip.dataset.filterCity; apply(); }));
  startChips.forEach(chip => chip.addEventListener('click', () => { start = chip.dataset.filterStart; apply(); }));
  apply();
}
