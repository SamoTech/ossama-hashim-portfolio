(() => {
  const root = document.documentElement, ar = root.lang === 'ar', t = (a, b) => ar ? a : b, $ = (s, e = document) => e.querySelector(s), all = (s, e = document) => [...e.querySelectorAll(s)];
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const list = k => { try { const v = JSON.parse(store.get(k)); return Array.isArray(v) ? v : []; } catch { return []; } };

  const theme = $('[data-theme-toggle]');
  if (theme) {
    const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const label = () => { theme.textContent = dark() ? t('وضع فاتح', 'Light mode') : t('وضع غامق', 'Dark mode'); };
    theme.hidden = false; label();
    theme.addEventListener('click', () => { root.dataset.theme = dark() ? 'light' : 'dark'; store.set('theme', root.dataset.theme); label(); });
  }
  const size = $('button[data-text]');
  if (size) {
    size.hidden = false; size.setAttribute('aria-pressed', root.dataset.text === 'large');
    size.addEventListener('click', () => { const on = root.dataset.text !== 'large'; on ? root.dataset.text = 'large' : delete root.dataset.text; store.set('textSize', on ? 'large' : ''); size.setAttribute('aria-pressed', on); });
  }

  // Hero: the cover at true scale. 0.002252 in per page is KDP's white paper factor.
  const range = $('[data-demo-pages]');
  if (range) {
    const art = $('[data-wrap]'), spine = $('[data-spine]', art), front = $('[data-front]', art), trim = $('[data-trim]', art), shift = $('[data-shift]', art);
    const draw = () => {
      const pages = Number(range.value), s = pages * .002252, w = 12.25 + s;
      spine.setAttribute('width', s.toFixed(3)); front.setAttribute('transform', 'translate(' + (6.125 + s).toFixed(3) + ' 0)'); trim.setAttribute('width', (w - .25).toFixed(3)); shift.setAttribute('transform', 'translate(' + ((13.9 - w) / 2).toFixed(3) + ' 0)');
      $('[data-out=pages]').textContent = pages; $('[data-out=spine]').textContent = s.toFixed(3) + ' in'; $('[data-out=size]').textContent = w.toFixed(2) + ' × 9.25 in';
    };
    range.addEventListener('input', draw); draw();
  }

  const done = new Set(list('finished-lessons')), lessons = all('[data-lesson]');
  if (lessons.length) {
    let n = 0;
    for (const li of lessons) if (done.has(li.dataset.lesson)) { n++; const s = document.createElement('span'); s.className = 'finished'; s.textContent = t('انتهى', 'Finished'); li.append(s); }
    if (n) { const p = $('[data-progress]'); p.hidden = false; $('progress', p).value = n; $('[data-progress-text]').textContent = n + ' / ' + lessons.length + t(' درسًا', ' lessons finished'); }
  }
  const finish = $('[data-done]');
  if (finish) {
    const id = finish.dataset.done, label = () => { const on = done.has(id); finish.textContent = on ? t('تم إنهاء الدرس. تراجع؟', 'Finished. Undo?') : t('أنهيت هذا الدرس', 'Mark lesson as finished'); finish.classList.toggle('plain', on);
      const advance = $('[data-advance]');
      if (advance) advance.hidden = !on;
    };
    finish.hidden = false; label();
    finish.addEventListener('click', () => { done.has(id) ? done.delete(id) : done.add(id); store.set('finished-lessons', JSON.stringify([...done])); label(); });
  }

  for (const q of all('[data-question]')) q.addEventListener('click', e => {
    const b = e.target.closest('[data-option]'); if (!b) return;
    for (const o of all('[data-option]', q)) { o.disabled = true; if ('right' in o.dataset) o.classList.add('right'); }
    if (!('right' in b.dataset)) b.classList.add('wrong');
    const d = $('details', q); d.open = true; $('summary', d).textContent = 'right' in b.dataset ? t('إجابة صحيحة', 'That is right') : t('ليست هذه. الإجابة:', 'Not this one. The answer:'); $('summary', d).focus();
  });

  const bar = $('[data-reading]');
  if (bar) { const move = () => { const h = root.scrollHeight - innerHeight; bar.style.width = (h > 0 ? Math.min(100, scrollY / h * 100) : 0) + '%'; }; addEventListener('scroll', move, { passive: true }); move(); }
  const toc = $('.toc'); if (toc && !matchMedia('(max-width:60rem)').matches) toc.open = true;

  const form = $('[data-checklist]');
  if (form) {
    const boxes = all('[type=checkbox]', form), saved = new Set(list('publish-checklist')), p = $('[data-check-progress]');
    const draw = () => { const on = boxes.filter(b => b.checked); p.value = on.length; $('[data-check-text]').textContent = on.length + ' / ' + boxes.length; store.set('publish-checklist', JSON.stringify(on.map(b => b.name))); };
    for (const b of boxes) b.checked = saved.has(b.name);
    form.addEventListener('change', draw); form.addEventListener('reset', () => setTimeout(draw)); $('[data-print]').addEventListener('click', () => print()); draw();
  }
})();

(() => {
  const center = document.querySelector('#rejection-center');
  if (!center) return;
  const input = center.querySelector('#reason-query'), status = center.querySelector('[data-reason-count]');
  const ar = document.documentElement.lang === 'ar';
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}|ـ/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const entries = [...center.querySelectorAll('[data-reason]')].map(node => ({
    node, terms: node.dataset.reason.split('|').map(normalize),
  }));
  function update() {
    const term = normalize(input.value);
    const results = entries.filter(({terms}) => !term || terms.some(key => term.includes(key)));
    for (const item of entries) {
      item.node.hidden = !results.includes(item);
      item.node.open = !!term && !item.node.hidden && results.length <= 3;
    }
    status.textContent = results.length ? (ar ? 'موضوعات مطابقة ' : 'Matching topics ') + results.length :
      (ar ? 'لم نجد تطابقًا. جرّب عبارة أقصر أو اعرض الكل.' : 'No match. Try a shorter phrase or show all topics.');
  }
  input.addEventListener('input', update);
  center.querySelector('[data-reset-reason]').onclick = () => { input.value = ''; update(); input.focus(); };
  center.querySelector('[data-diagnose]').hidden = false;
  update();
})();

(() => {
  const status = document.querySelector('[data-share-status]'), native = document.querySelector('[data-share]'), copy = document.querySelector('[data-copy-link]');
  if (!status) return;
  const ar = document.documentElement.lang === 'ar', link = document.querySelector('link[rel=canonical]')?.href || location.href.split(/[?#]/)[0];
  if (navigator.share) { native.hidden = false; native.addEventListener('click', () => navigator.share({ title: document.title, url: link }).catch(() => {})); }
  if (navigator.clipboard) { copy.hidden = false; copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); status.textContent = ar ? 'نُسخ الرابط' : 'Link copied'; } catch { status.textContent = ar ? 'لم يسمح المتصفح بالنسخ' : 'The browser did not allow copying'; } }); }
})();
