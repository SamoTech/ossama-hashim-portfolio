(function bankSearch() {
  const byId = id => document.getElementById(id);
  const q = byId('country-search'), market = byId('bank-market'), count = byId('country-count');
  const rows = [...document.querySelectorAll('[data-country]')];
  const ar = document.documentElement.lang === 'ar';
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{M}|ـ/gu, '').trim();
  const terms = rows.map(r => normalize(r.dataset.search));
  let automatic;
  function filter() {
    const term = normalize(q.value);
    const exact = rows.find(r => r.dataset.country.toLowerCase() === term);
    const matches = rows.filter((r,i) => exact ? r === exact : !term || terms[i].includes(term));
    if (automatic && !matches.includes(automatic)) automatic.open = false;
    const visible = new Set(matches);
    for (const row of rows) row.hidden = !visible.has(row);
    if (matches.length === 1) { automatic = matches[0]; automatic.open = true; }
    const suffix = market.value ? ' · Amazon.' + market.value : '';
    count.textContent = matches.length ? (ar ? 'عدد النتائج ' : 'Results ') + matches.length + suffix
      : ar ? 'لم نجد البلد. جرّب رمز البلد من حرفين أو امسح الاختيارات.' : 'No bank location found. Try a two-letter country code or reset the filters.';
  }
  function selectMarket() {
    for (const row of document.querySelectorAll('[data-market]')) row.hidden = !!market.value && row.dataset.market !== market.value;
    filter();
  }
  q.addEventListener('input', filter);
  market.addEventListener('change', selectMarket);
  byId('bank-reset').onclick = () => {
    q.value = market.value = '';
    for (const row of rows) row.open = false;
    selectMarket();
    q.focus();
  };
  byId('market-controls').hidden = false;
  selectMarket();
})();