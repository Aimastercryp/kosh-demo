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
    openMenu: () => { const b = $$('[data-menu]').filter((x) => x.offsetParent); if (b.length) b[0].click(); else $('[data-menu]').click(); },
    menuChip: () => { const c = $$('#menuModal[open] .mchip'); if (c.length) c[Math.random() * c.length | 0].click(); },
    menuSearch: () => { const s = $('#menuModal[open] #menuSearch'); if (!s) return; const q = ['борщ', 'вареники', 'шашлик', 'zzz', '', 'чай', 'Пиво', '«пан', 'віскі', 'сир']; s.value = q[Math.random() * q.length | 0]; s.dispatchEvent(new Event('input')); },
    menuScroll: () => { const m = $('#menuModal[open]'); if (m) m.scrollTop = Math.random() * m.scrollHeight; },
    bookFromMenu: () => { const b = $('#menuModal[open] [data-book]'); if (b) b.click(); },
    bbarBook: () => { if ($('dialog[open]')) return; const b = $('#bbar'); const d = new Date(); d.setDate(d.getDate() + (Math.random() * 60 | 0)); b.from.value = d.toISOString().slice(0, 10); b.from.dispatchEvent(new Event('change')); if (Math.random() < .5) { d.setDate(d.getDate() + 1 + (Math.random() * 6 | 0)); b.to.value = d.toISOString().slice(0, 10); b.to.dispatchEvent(new Event('change')); } b.requestSubmit(); },
    bookWhat: () => { const s = $('#bookModal[open] #bookWhat'); if (!s) return; s.selectedIndex = Math.random() * s.options.length | 0; s.dispatchEvent(new Event('change')); },
  };
  const keys = Object.keys(acts);
  for (let i = 0; i < N; i++) {
    const k = keys[Math.random() * keys.length | 0]; cnt[k] = (cnt[k] || 0) + 1;
    try { acts[k](); } catch (e) { viol.push(`${i} ${k} throw ${e.message}`); }
    await w(2);
    const open = $$('dialog[open]').map((d) => d.id);
    const lock = document.body.style.overflow === 'hidden';
    if (lock !== open.length > 0) viol.push(`${i} ${k} lock=${lock} open=${open}`);
    if (open.filter((x) => ['roomModal', 'bookModal', 'menuModal'].includes(x)).length > 1) viol.push(`${i} ${k} several modals open: ${open}`);
    if ($('#menuModal').open) {
      const q = $('#menuSearch').value.trim();
      const vis = $$('.dish').filter((d) => !d.hidden && !d.closest('.mcat').hidden).length;
      if (!q && vis !== $$('.dish').length) viol.push(`${i} ${k} menu: empty search but ${vis} dishes`);
      if (!vis !== !$('.menu__none').hidden) viol.push(`${i} ${k} menu: "nothing found" mismatch (${vis})`);
      if (q && !$('#menuCats').hidden) viol.push(`${i} ${k} menu: chips visible while searching`);
    }
    if ($('#bookModal').open) {
      { const sum = $('#bookSum'), f = $('#bookForm');
        if (f.to.value && f.from.value && f.to.value <= f.from.value && !$('#toWrap').hidden) viol.push(`${i} ${k} book: checkout not after checkin`);
        if (!sum.hidden) { const n = Math.round((new Date(f.to.value) - new Date(f.from.value)) / 864e5); const m = sum.innerText.match(/^(\d+) /); if (!m || +m[1] !== n) viol.push(`${i} ${k} book: nights in summary ${m && m[1]} != ${n}`); } }
      const one = ['Лазня', 'Стіл у ресторані / банкет'].includes($('#bookWhat').value);
      if (one !== $('#toWrap').hidden || one === $('#bookForm [name=to]').required || one === $('#timeWrap').hidden || ($('#bookWhat').value === 'Лазня') === $('#hoursRow').hidden) viol.push(`${i} ${k} book: date fields wrong for ${$('#bookWhat').value}`);
    }
    for (const d of $$('dialog[open]')) { const r = d.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1 || r.height < 100) viol.push(`${i} ${k} ${d.id} out of view ${r.top | 0}/${r.bottom | 0}`); }
    if (!$$('.room').some((r) => r.offsetParent)) viol.push(`${i} no rooms visible`);
    if (document.documentElement.scrollWidth > innerWidth + 1) viol.push(`${i} ${k} horizontal overflow`);
  }
  $$('dialog[open]').forEach((d) => d.close()); await w(20);
  return JSON.stringify({ vw: innerWidth, steps: N, violationsTotal: viol.length, violations: viol.slice(0, 8), jsErrors: errs.slice(0, 5), lockAfter: document.body.style.overflow || 'none', actions: cnt });
})()
