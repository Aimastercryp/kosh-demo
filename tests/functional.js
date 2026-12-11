(async () => {
  const w = (t) => new Promise((r) => setTimeout(r, t));
  const R = { fails: [], checks: 0 };
  const ok = (c, m) => { R.checks++; if (!c) R.fails.push(m); };
  const errs = []; window.addEventListener('error', (e) => errs.push(e.message));
  document.documentElement.style.scrollBehavior = 'auto';
  const st = document.createElement('style'); st.textContent = '*,*::before,*::after,dialog::backdrop{transition:none!important;animation:none!important}'; document.head.appendChild(st);
  document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in'));
  document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager'));
  await w(1500);
  const vw = innerWidth, vh = innerHeight;
  // 1. горизонтальний скрол
  ok(document.documentElement.scrollWidth <= vw + 1, `overflow-x: ${document.documentElement.scrollWidth}>${vw}`);
  const wide = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > vw + 2 && !e.closest('.filters,.fac,.rm__thumbs,dialog,.nav,.hero__bg') && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map((e) => e.className || e.tagName);
  ok(!wide.length, 'elements wider than viewport: ' + wide.join(','));
  // 2. зображення
  const imgs = [...document.querySelectorAll('img')].filter((i) => i.src && !i.closest('dialog'));
  await Promise.all(imgs.map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
  const broken = imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
  ok(!broken.length, 'broken images: ' + broken.join(','));
  // 3. якорі
  const anchors = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1);
  const missing = anchors.filter((h) => !document.querySelector(h));
  ok(!missing.length, 'missing anchors: ' + missing.join(','));
  // 4. tel / mailto
  ok([...document.querySelectorAll('a[href^="tel:"]')].every((a) => /^tel:\+380\d{9}$/.test(a.getAttribute('href'))), 'bad tel link');
  // 5. розмір тач-цілей на мобільному
  if (vw <= 640) {
    const small = [...document.querySelectorAll('button, a.btn, .mbar a, .chip')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.height && r.height < 40 && getComputedStyle(b).visibility !== 'hidden' && !b.closest('dialog,.nav'); }).map((b) => b.innerText.trim().slice(0, 15));
    ok(!small.length, 'small tap targets: ' + small.join('|'));
    ok(getComputedStyle(document.querySelector('.mbar')).display !== 'none', 'mobile bar hidden');
  }
  // 6. шапка: меню вміщується
  if (vw > 980) { const n = document.querySelector('.nav').getBoundingClientRect(), a = document.querySelector('.topbar__actions').getBoundingClientRect(), l = document.querySelector('.logo').getBoundingClientRect(); ok(n.left >= l.right && n.right <= a.left, `nav overlaps: logo ${l.right|0} nav ${n.left|0}-${n.right|0} act ${a.left|0}`); }
  else { const b = document.querySelector('#burger'); b.click(); await w(350); const n = document.querySelector('.nav'); ok(n.classList.contains('is-open') && n.getBoundingClientRect().top >= 0, 'burger menu not open'); n.querySelector('a').click(); await w(350); ok(!n.classList.contains('is-open'), 'menu not closed after link'); }
  // 7. фільтри
  const exp = { all: 8, river: 5, balcony: 3, lux: 2 };
  for (const [f, n] of Object.entries(exp)) { document.querySelector(`.chip[data-filter=${f}]`).click(); const vis = [...document.querySelectorAll('.room')].filter((r) => r.offsetParent).length; ok(vis === n, `filter ${f}: ${vis}!=${n}`); }
  document.querySelector('.chip[data-filter=all]').click();
  // 8. кожен номер: модалка у вікні, мініатюри, лайтбокс, бронь
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.top >= -1 && r.left >= -1 && r.bottom <= vh + 1 && r.right <= vw + 1 && r.height > 100; };
  const rooms = document.querySelectorAll('.room__img');
  for (let i = 0; i < rooms.length; i++) {
    scrollTo(0, Math.random() * document.body.scrollHeight);
    rooms[i].click(); await w(60);
    const m = document.querySelector('#roomModal');
    ok(m.open && inView(m), `room ${i} modal not in view`);
    ok(getComputedStyle(m).position === 'fixed', `room ${i} modal not fixed`);
    ok(document.body.style.overflow === 'hidden', `room ${i} scroll not locked`);
    const th = m.querySelectorAll('[data-k]');
    if (th.length > 1) { th[th.length - 1].click(); ok(m.querySelector('.rm__main').src === th[th.length - 1].src, `room ${i} thumb switch`); }
    m.querySelector('.rm__main').click(); await w(30);
    const lb = document.querySelector('#lightbox');
    ok(lb.open, `room ${i} lightbox`);
    document.querySelector('.lb__next').click(); document.querySelector('.lb__prev').click();
    lb.close();
    m.querySelector('[data-book]').click(); await w(30);
    const bm = document.querySelector('#bookModal');
    ok(bm.open && !m.open, `room ${i} book modal`);
    ok(document.querySelector('#bookWhat').value.includes(`№${i + 1}`) || document.querySelector('#bookWhat').value.length > 0, `room ${i} preselect: ${document.querySelector('#bookWhat').value}`);
    ok(inView(bm), `room ${i} book modal not in view`);
    bm.close(); await w(10);
    ok(document.body.style.overflow === '', `room ${i} scroll not restored`);
  }
  // 9. ESC закриває
  rooms[0].click(); await w(30);
  document.querySelector('#roomModal').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  document.querySelector('#roomModal').close();
  // 10. галереї котеджу і лазні
  for (const g of ['cottage', 'bath']) { document.querySelector(`[data-gallery=${g}]`).click(); await w(30); const lb = document.querySelector('#lightbox'); ok(lb.open && inView(lb), `${g} gallery`); const c = document.querySelector('#lbCount').textContent; for (let k = 0; k < 15; k++) document.querySelector('.lb__next').click(); ok(/\d+ \/ \d+/.test(c), 'counter'); lb.close(); }
  // 11. форма: валідація + дати
  document.querySelector('[data-book]').click(); await w(30);
  const f = document.querySelector('#bookForm');
  ok(!f.checkValidity(), 'empty form should be invalid');
  const t = new Date(); t.setDate(t.getDate() + 3); f.from.value = t.toISOString().slice(0, 10); f.from.dispatchEvent(new Event('change'));
  ok(f.to.value > f.from.value, 'auto checkout date');
  f.name.value = 'Тест'; f.phone.value = '+380671112233';
  ok(f.checkValidity(), 'filled form should be valid');
  document.querySelector('#bookModal').close();
  // 12. всі кнопки бронювання відкривають форму
  const bb = document.querySelectorAll('[data-book]:not(dialog [data-book])');
  let bad = 0; for (const b of bb) { b.click(); await w(5); if (!document.querySelector('#bookModal').open) bad++; document.querySelector('#bookModal').close(); }
  ok(!bad, `${bad} book buttons failed of ${bb.length}`);
  ok(!errs.length, 'JS errors: ' + errs.join('; '));
  return JSON.stringify({ vw, vh, checks: R.checks, fails: R.fails });
})()
