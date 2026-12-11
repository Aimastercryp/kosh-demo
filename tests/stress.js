(async () => {
  const N = 1000;
  const w = (t) => new Promise((r) => setTimeout(r, t));
  const st = document.createElement('style'); st.textContent = '*,*::before,*::after,dialog::backdrop{transition:none!important;animation:none!important}'; document.head.appendChild(st);
  const errs = []; addEventListener('error', (e) => errs.push(e.message));
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const viol = [], cnt = {};
  const acts = {
    openRoom: () => { const r = $$('.room__img').filter((x) => x.offsetParent); if (r.length) r[Math.random() * r.length | 0].click(); },
    thumb: () => { const t = $$('#roomModal[open] [data-k]'); if (t.length) t[Math.random() * t.length | 0].click(); },
    zoom: () => { const m = $('#roomModal[open] .rm__main'); if (m) m.click(); },
    lbNext: () => { if ($('#lightbox').open) $('.lb__next').click(); },
    lbPrev: () => { if ($('#lightbox').open) $('.lb__prev').click(); },
    bookFromRoom: () => { const b = $('#roomModal[open] [data-book]'); if (b) b.click(); },
    bookAny: () => { const b = $$('[data-book]').filter((x) => !x.closest('dialog')); b[Math.random() * b.length | 0].click(); },
    gallery: () => { const g = $$('[data-gallery]'); g[Math.random() * g.length | 0].click(); },
    filter: () => { const c = $$('.chip'); c[Math.random() * c.length | 0].click(); },
    burger: () => $('#burger').click(),
    close: () => { const o = $$('dialog[open]'); if (o.length) o[o.length - 1].close(); },
    closeBtn: () => { const o = $$('dialog[open]'); if (o.length) o[o.length - 1].querySelector('[data-close]').click(); },
    scroll: () => scrollTo(0, Math.random() * document.body.scrollHeight),
  };
  const keys = Object.keys(acts);
  for (let i = 0; i < N; i++) {
    const k = keys[Math.random() * keys.length | 0]; cnt[k] = (cnt[k] || 0) + 1;
    try { acts[k](); } catch (e) { viol.push(`${i} ${k} throw ${e.message}`); }
    await w(2);
    const open = $$('dialog[open]').map((d) => d.id);
    const lock = document.body.style.overflow === 'hidden';
    if (lock !== open.length > 0) viol.push(`${i} ${k} lock=${lock} open=${open}`);
    if (open.includes('roomModal') && open.includes('bookModal')) viol.push(`${i} ${k} room+book both open`);
    for (const d of $$('dialog[open]')) { const r = d.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1 || r.height < 100) viol.push(`${i} ${k} ${d.id} out of view ${r.top | 0}/${r.bottom | 0}`); }
    if (!$$('.room').some((r) => r.offsetParent)) viol.push(`${i} no rooms visible`);
    if (document.documentElement.scrollWidth > innerWidth + 1) viol.push(`${i} ${k} horizontal overflow`);
  }
  $$('dialog[open]').forEach((d) => d.close()); await w(20);
  return JSON.stringify({ vw: innerWidth, steps: N, violationsTotal: viol.length, violations: viol.slice(0, 8), jsErrors: errs.slice(0, 5), lockAfter: document.body.style.overflow || 'none', actions: cnt });
})()
