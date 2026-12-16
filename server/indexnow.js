/**
 * Отправка страниц в поисковики через IndexNow (Bing — через него ищет ChatGPT, Яндекс, Seznam и др.).
 * Программа из папки «1 Отправка страниц в поиск», встроена в общее приложение сайта:
 *  — каждый день в 09:17 по Киеву (расписание в wrangler.toml) читает sitemap.xml и отправляет новые
 *    и исправленные адреса (по lastmod);
 *  — GET /indexnow-log — журнал за 60 дней;
 *  — POST /indexnow-push?k=<PUSH_KEY> {"urls":[…]} — срочно отправить до 50 адресов.
 * Отличия от исходника: файл-ключ лежит на сайте обычным файлом (ключ IndexNow по правилам публичный),
 * память — в той же базе D1 (таблица indexnow), а не в отдельном KV, карту сайта читаем из своих файлов.
 * Google сюда намеренно не входит (Indexing API — только для вакансий и трансляций); Google читает sitemap.xml.
 */
const SITE = 'https://www.koshkodak.com';
const SITEMAP = SITE + '/sitemap.xml';
const PER_DAY = 100;                          // сколько адресов за один запуск (IndexNow принимает до 10 000)


function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

/** Все адреса из карты сайта (и вложенных карт) с датой lastmod (ГГГГ-ММ-ДД или ''). */
export async function adresa(fetchFn = fetch) {
  const out = new Map();
  const ochered = [SITEMAP], bylo = new Set();
  while (ochered.length && bylo.size < 20) {
    const sm = ochered.shift();
    if (bylo.has(sm)) continue;
    bylo.add(sm);
    let t = '';
    try { t = await (await fetchFn(sm, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SiteIndexer/1.0)' } })).text(); } catch (e) { continue; }
    for (const m of t.matchAll(/<sitemap>[\s\S]*?<loc>([^<]+)<\/loc>[\s\S]*?<\/sitemap>/g)) ochered.push(m[1].trim());
    for (const b of t.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const loc = b[1].match(/<loc>([^<]+)<\/loc>/);
      const lm = b[1].match(/<lastmod>([^<]+)<\/lastmod>/);
      if (loc) {
        const u = loc[1].trim(), d = lm ? lm[1].trim().slice(0, 10) : '';
        if (!out.has(u) || d > out.get(u)) out.set(u, d);
      }
    }
  }
  return out;
}

/** Один запуск: новые адреса, потом исправленные (lastmod новее дня отправки). force — отправить эти сейчас. */
export async function run(env, force = null, fetchFn = fetch) {
  const done = JSON.parse((await env.IDX.get('done')) || '{}');
  let batch;
  if (force) batch = force;
  else {
    const vse = await adresa(fetchFn);
    const novye = [...vse.keys()].filter((u) => !done[u]);
    const pravlennye = [...vse.entries()].filter(([u, d]) => done[u] && d && d > done[u]).map(([u]) => u);
    batch = novye.concat(pravlennye).slice(0, PER_DAY);
  }
  const day = new Date().toISOString().slice(0, 10);
  const entry = { day, sent: batch.length, manual: !!force, status: null };
  if (batch.length && env.INDEXNOW_KEY) {
    try {
      const host = new URL(SITE).host;
      const r = await fetchFn('https://api.indexnow.org/indexnow', {
        method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key: env.INDEXNOW_KEY, keyLocation: `${SITE}/${env.INDEXNOW_KEY}.txt`, urlList: batch }),
      });
      entry.status = r.status; // 200 или 202 — принято; 422 — адрес не с этого сайта; 403 — ключ не найден
      if (r.status === 200 || r.status === 202) for (const u of batch) done[u] = day;
    } catch (e) { entry.status = 'ошибка: ' + e.message; }
  }
  entry.urls = batch;
  await env.IDX.put('done', JSON.stringify(done));
  const log = JSON.parse((await env.IDX.get('log')) || '[]');
  log.unshift(entry);
  await env.IDX.put('log', JSON.stringify(log.slice(0, 60)));
  return entry;
}

/** Память как у KV (get/put), но в базе D1 — одна база на весь сайт. */
function pamyat(env) {
  const gotovo = env.DB.prepare("CREATE TABLE IF NOT EXISTS indexnow (k TEXT PRIMARY KEY, v TEXT)").run();
  return {
    async get(k) { await gotovo; const r = await env.DB.prepare("SELECT v FROM indexnow WHERE k = ?1").bind(k).first(); return r ? r.v : null; },
    async put(k, v) { await gotovo; await env.DB.prepare("INSERT OR REPLACE INTO indexnow (k, v) VALUES (?1, ?2)").bind(k, v).run(); },
  };
}

/** Свои адреса (карта сайта) читаем прямо из файлов сайта, остальное — обычный интернет. */
function svoyFetch(env) {
  return (u, opt) => (String(u).startsWith(SITE + '/') ? env.ASSETS.fetch(new Request(u)) : fetch(u, opt));
}

export async function indexnowFetch(request, env) {
  const url = new URL(request.url);
  const e = { ...env, IDX: pamyat(env) };
  if (url.pathname === '/indexnow-log') return json(JSON.parse((await e.IDX.get('log')) || '[]'));
  if (url.pathname === '/indexnow-push') {
    if (request.method !== 'POST' || !env.PUSH_KEY || url.searchParams.get('k') !== env.PUSH_KEY) return new Response('Not found', { status: 404 });
    let b; try { b = await request.json(); } catch (x) { return json({ ok: false, error: 'json' }, 400); }
    const list = (b.urls || []).map(String).filter((u) => u.startsWith(SITE + '/') || u === SITE).slice(0, 50);
    if (!list.length) return json({ ok: false, error: 'urls' }, 400);
    return json({ ok: true, entry: await run(e, list, svoyFetch(env)) });
  }
  return new Response('Not found', { status: 404 });
}

export function indexnowScheduled(env) {
  return run({ ...env, IDX: pamyat(env) }, null, svoyFetch(env));
}
