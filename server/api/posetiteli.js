/**
 * /api/posetiteli — «Посетители» в базе: сколько людей на сайте на самом деле, без роботов (Дарья 10.12.2026).
 * Данные пишет /api/seen (см. _posetiteli.js). Период ?d=7|30|90, по умолчанию 30. Посчитанное держится 10 минут
 * (бесплатный лимит чтений базы), ?svezhee=1 — пересчитать сразу.
 * Роботы при показе отсеиваются ещё двумя правилами (как на Easy Recipe, 17.11.2026):
 *  — быстрее, чем можно читать: 3+ страницы в среднем чаще раза в 1,5 с или 2 страницы за 1 с;
 *  — один-единственный заход «напрямую» из Сингапура, Гонконга или Китая.
 */
import { ktoVoshel } from "./_vhod.js";
import { ekran } from "./_html.js";
import { SHRIFTY } from "./_shrifty.js";
import { gotovo, denKiev, ISTOCHNIKI } from "./_posetiteli.js";

const STRANY = { UA: "Украина", US: "США", GB: "Великобритания", CA: "Канада", AU: "Австралия", DE: "Германия", PL: "Польша",
  IL: "Израиль", KZ: "Казахстан", MD: "Молдова", CZ: "Чехия", ES: "Испания", IT: "Италия", FR: "Франция", NL: "Нидерланды",
  PT: "Португалия", RO: "Румыния", LT: "Литва", LV: "Латвия", EE: "Эстония", GE: "Грузия", AM: "Армения", TR: "Турция",
  IN: "Индия", PH: "Филиппины", SG: "Сингапур", HK: "Гонконг", CN: "Китай", "": "не известна" };
const UST = { m: "телефон", d: "компьютер", t: "планшет" };
const YAZ = { ru: "русский", uk: "украинский", en: "английский" };

function med(a) {
  a = a.slice().sort((x, y) => x - y);
  const n = a.length;
  return n ? (n % 2 ? a[(n - 1) / 2] : Math.round((a[n / 2 - 1] + a[n / 2]) / 2)) : 0;
}
const sek = (x) => (x >= 60 ? Math.floor(x / 60) + " мин " + (x % 60) + " с" : x + " с");
const ru = (d) => d.slice(8, 10) + "." + d.slice(5, 7);
// «Живые» считаются с этого дня (Дарья 15.12.2026); раньше — прочерк, а не ноль
const ZIV_S = "2000-01-01"; // у Миши «живые» считаются с первого дня

async function poschitat(env, D) {
  const ot = denKiev(-(D - 1));
  const vse = async (sql, ...a) => { try { return (await env.DB.prepare(sql).bind(...a).all()).results || []; } catch (e) { return []; } };
  const stroki = await vse("SELECT den, t, put, v, src, land, dev, yaz, bot, sec, ziv FROM posetiteli WHERE den >= ?1 ORDER BY t", ot);
  // впервые на сайте — для «вернулись» (только люди; индекс (v, den))
  const pervyy = new Map((await vse("SELECT v, MIN(den) AS d FROM posetiteli WHERE bot = '' GROUP BY v")).map((r) => [r.v, r.d]));
  const nachalo = (await vse("SELECT MIN(den) AS d FROM posetiteli"))[0];
  // Заявки на бронь и источник заявки — из таблицы broni (раздел «Админка» документа)
  const podp = await vse("SELECT substr(sozdana,1,10) AS d, COUNT(*) AS n FROM broni WHERE substr(sozdana,1,10) >= ?1 GROUP BY 1", ot);
  const podpIst = await vse("SELECT COALESCE(istochnik,'') AS k, COUNT(*) AS n FROM broni WHERE substr(sozdana,1,10) >= ?1 GROUP BY 1 ORDER BY n DESC LIMIT 15", ot);
  const opl = await vse("SELECT substr(kogda,1,10) AS d, COUNT(*) AS n, COALESCE(SUM(summa),0) AS s FROM oplaty " +
    "WHERE substr(kogda,1,10) >= ?1 AND COALESCE(vozvrat,0) = 0 GROUP BY 1", ot);

  // кто робот: причина из записи или правило по поведению
  const poV = new Map();
  for (const r of stroki) { if (!poV.has(r.v)) poV.set(r.v, []); poV.get(r.v).push(r); }
  const robot = new Map();
  for (const [v, a] of poV) {
    const s = a.find((x) => x.bot);
    if (s) { robot.set(v, s.bot); continue; }
    const n = a.length, dt = (Date.parse(a[n - 1].t) - Date.parse(a[0].t)) / 1000;
    if ((n >= 3 && dt < (n - 1) * 1.5) || (n === 2 && dt < 1)) robot.set(v, "открывает страницы быстрее, чем можно читать");
    else if (n === 1 && !a[0].src && ["SG", "HK", "CN"].includes(a[0].land)) robot.set(v, "один заход напрямую из Азии");
  }

  const dni = {}, ist = {}, str = {}, ust = {}, yaz = {}, stran = {}, prich = {};
  const den = (d) => (dni[d] = dni[d] || { lyudi: new Set(), ziv: new Set(), vern: new Set(), prosm: 0, ru: new Set(), uk: new Set(), en: new Set(), tel: new Set(), bot: new Set() });
  const plus = (o, k, v) => { (o[k] = o[k] || new Set()).add(v); };
  let prosm = 0; const lyudi = new Set(), ziv = new Set(), vern = new Set(), boty = new Set(), vseSek = [];
  for (const [v, a] of poV) {
    if (robot.has(v)) { boty.add(v); prich[robot.get(v)] = (prich[robot.get(v)] || 0) + 1; for (const r of a) den(r.den).bot.add(v); continue; }
    lyudi.add(v);
    const vhod = a.find((x) => x.src !== "*") || a[0];
    plus(ist, vhod.src === "*" ? "" : vhod.src, v);
    plus(stran, a[0].land, v); plus(ust, a[0].dev, v);
    for (const r of a) {
      const x = den(r.den);
      x.lyudi.add(v); x.prosm++; prosm++; x[r.yaz] && x[r.yaz].add(v); plus(yaz, r.yaz, v);
      if (r.ziv) { x.ziv.add(v); ziv.add(v); }
      if (r.dev === "m") x.tel.add(v);
      if (pervyy.get(v) && pervyy.get(v) < r.den) { x.vern.add(v); vern.add(v); }
      const s = str[r.put] = str[r.put] || { lyudi: new Set(), prosm: 0, sek: [] };
      s.lyudi.add(v); s.prosm++;
      if (r.sec !== null && r.sec !== undefined) { s.sek.push(Number(r.sec)); vseSek.push(Number(r.sec)); }
    }
  }
  const sp = (o) => Object.entries(o).map(([k, s]) => ({ k, n: s.size })).sort((a, b) => b.n - a.n);
  const podpD = Object.fromEntries(podp.map((r) => [r.d, r.n]));
  const oplD = Object.fromEntries(opl.map((r) => [r.d, r]));
  const spisokDney = [];
  for (let i = 0; i < D; i++) {
    const d = denKiev(-i), x = dni[d];
    spisokDney.push({ d, lyudi: x ? x.lyudi.size : 0, ziv: x ? x.ziv.size : 0, vern: x ? x.vern.size : 0, prosm: x ? x.prosm : 0,
      ru: x ? x.ru.size : 0, uk: x ? x.uk.size : 0, en: x ? x.en.size : 0, tel: x ? x.tel.size : 0, bot: x ? x.bot.size : 0,
      podp: podpD[d] || 0, opl: oplD[d] ? oplD[d].n : 0, s: oplD[d] ? oplD[d].s : 0 });
  }
  return {
    D, nachalo: nachalo && nachalo.d || "", lyudi: lyudi.size, ziv: ziv.size, vern: vern.size, prosm, boty: boty.size,
    podp: podp.reduce((s, r) => s + r.n, 0), opl: opl.reduce((s, r) => s + r.n, 0),
    sekMed: med(vseSek), sekKor: vseSek.length ? Math.round(100 * vseSek.filter((x) => x < 10).length / vseSek.length) : null,
    dni: spisokDney, ist: sp(ist), stran: sp(stran).slice(0, 15), ust: sp(ust), yaz: sp(yaz),
    prich: Object.entries(prich).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n),
    podpIst,
    str: Object.entries(str).map(([k, s]) => ({ k, lyudi: s.lyudi.size, prosm: s.prosm, med: s.sek.length ? med(s.sek) : null,
      kor: s.sek.length ? Math.round(100 * s.sek.filter((x) => x < 10).length / s.sek.length) : null }))
      .sort((a, b) => b.lyudi - a.lyudi).slice(0, 40),
    kogda: new Date().toISOString().slice(0, 16).replace("T", " "),
  };
}

async function dannye(env, D, svezhee) {
  const k = "kesh-" + D;
  if (!svezhee) {
    const r = await env.DB.prepare("SELECT v FROM posetiteli_nastr WHERE k = ?1 AND kogda >= datetime('now','-10 minutes')").bind(k).first();
    if (r && r.v) { try { return JSON.parse(r.v); } catch (e) { /* пересчитаем */ } }
  }
  const d = await poschitat(env, D);
  await env.DB.prepare("INSERT OR REPLACE INTO posetiteli_nastr (k, v, kogda) VALUES (?1, ?2, datetime('now'))").bind(k, JSON.stringify(d)).run();
  return d;
}

const plitka = (n, l) => `<div class="pl"><div class="n">${n}</div><div class="l">${l}</div></div>`;
const tabl = (zag, telo, pusto) => telo ? `<div class="skrol"><table class="dt"><tr>${zag.map((z, i) => `<th${i ? "" : ' class="lv"'}>${z}</th>`).join("")}</tr>${telo}</table></div>` : `<p class="t">${pusto}</p>`;
const chislo = (x) => String(Math.round(Number(x || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function stranica(d) {
  const maks = Math.max(1, ...d.dni.map((x) => x.lyudi));
  const dniStroki = d.dni.map((x) => {
    const net = !d.nachalo || x.d < d.nachalo;
    const c = (n) => (net ? '<span class="sv">—</span>' : String(n));
    // много отсеянных за день — шёл робот, Google Analytics этот день завышает
    const b = net ? c(0) : (x.bot > Math.max(30, 2 * x.lyudi) ? `<b class="rb">робот: ${x.bot}</b>` : String(x.bot));
    return `<tr><td class="lv">${ru(x.d)}${x.d === denKiev() ? " · сегодня" : ""}</td><td><b>${c(x.lyudi)}</b></td>` +
      `<td>${net || x.d < ZIV_S ? '<span class="sv">—</span>' : x.ziv}</td>` +
      `<td class="bar">${net ? "" : `<span style="width:${Math.round(100 * x.lyudi / maks)}%"></span>`}</td>` +
      `<td>${c(x.vern)}</td><td>${c(x.prosm)}</td><td>${c(x.uk)}</td><td>${c(x.ru)}</td><td>${c(x.en)}</td><td>${c(x.tel)}</td>` +
      `<td>${x.podp}</td><td>${x.opl}${x.opl ? `<small>${chislo(x.s)} грн</small>` : ""}</td><td>${b}</td></tr>`;
  }).join("");
  const spisok = (a, slovar, zag) => tabl([zag, "Людей"], a.map((r) => `<tr><td class="lv">${ekran(slovar[r.k] !== undefined ? slovar[r.k] : r.k)}</td><td>${r.n}</td></tr>`).join(""), "Пока пусто.");
  const strStroki = d.str.map((r) => `<tr><td class="lv"><a href="${ekran(r.k)}" target="_blank" rel="noopener">${ekran(r.k)}</a></td>` +
    `<td>${r.lyudi}</td><td>${r.prosm}</td><td>${r.med === null ? "—" : sek(r.med)}</td><td>${r.kor === null ? "—" : r.kor + "%"}</td></tr>`).join("");
  const per = [7, 30, 90].map((n) => `<a href="/api/posetiteli?d=${n}"${n === d.D ? ' class="on"' : ""}>${n} дней</a>`).join("");
  const nach = d.nachalo ? ru(d.nachalo) + "." + d.nachalo.slice(0, 4) : "сегодня";
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Посетители — база</title><style>${SHRIFTY}
body{margin:0;background:#f5f2ea;color:#232230;font-family:var(--sans)}
.w{max-width:1180px;margin:0 auto;padding:30px 18px 60px}
h1,h2{font-family:var(--display)}h1{margin:6px 0 4px}h2{margin-top:34px;font-size:21px}
a{color:#6D3364}p.t{color:#6b6a80;font-size:14px;line-height:1.55}
.per{display:flex;gap:8px;margin:16px 0;flex-wrap:wrap}.per a{padding:8px 16px;border-radius:999px;background:#fff;border:1px solid #e6e1d6;text-decoration:none;color:#232230;font-weight:600;font-size:14px}
.per a.on{background:#232230;color:#fff;border-color:#232230}
.pls{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin:14px 0}
.pl{background:#fff;border:1px solid #e6e1d6;border-radius:12px;padding:14px}.pl .n{font-size:26px;font-weight:800;font-family:var(--display)}.pl .l{font-size:13px;color:#6b6a80;margin-top:4px}
.pl.rbt .n{color:#B0603C}
.skrol{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px;border:1px solid #e6e1d6;background:#fff;margin:8px 0}
table.dt{border-collapse:collapse;font-size:14px;min-width:100%}
.dt th,.dt td{padding:8px 10px;border-bottom:1px solid #eee7da;text-align:right;white-space:nowrap}
.dt th{background:#f1ece3;font-weight:700;font-size:13px}.dt small{display:block;font-size:11px;color:#8b8a9e}
.dt .lv{text-align:left;position:sticky;left:0;background:#fff;z-index:1;white-space:normal;min-width:120px}.dt th.lv{background:#f1ece3}
.bar{min-width:110px}.bar span{display:block;height:9px;border-radius:5px;background:#6D3364}
.sv{color:#b5b8b0}.rb{color:#B0603C}
.dva{display:grid;grid-template-columns:1fr 1fr;gap:16px}.dva>div{min-width:0}
@media(max-width:520px){.pls{grid-template-columns:1fr 1fr}.pl{padding:12px}.pl .n{font-size:22px}}@media(max-width:760px){.dva{grid-template-columns:1fr}.w{padding:20px 12px 50px}}
</style></head><body><div class="w">
<p><a href="/api/baza">← База</a></p>
<h1>Посетители</h1>
<p class="t">Только люди: роботы отсеяны. Считается с ${nach}. Посчитано ${ekran(d.kogda)} UTC, держится 10 минут. <a href="/api/posetiteli?d=${d.D}&svezhee=1">Пересчитать сейчас</a></p>
<div class="per">${per}</div>
<div class="pls">${plitka(chislo(d.lyudi), "людей за " + d.D + " дней")}${plitka(chislo(d.ziv), "живых: что-то делали на странице (с 15.12)")}${plitka(chislo(d.vern), "вернулись (были раньше)")}${plitka(chislo(d.prosm), "просмотров страниц")}
${plitka(d.sekMed ? sek(d.sekMed) : "—", "середина времени на странице")}${plitka(d.sekKor === null ? "—" : d.sekKor + "%", "ушли быстрее 10 секунд")}
${plitka(chislo(d.podp), "заявок на бронь")}${plitka(chislo(d.opl), "оплат")}
<div class="pl rbt"><div class="n">${chislo(d.boty)}</div><div class="l">роботов с браузером отсеяно</div></div></div>
<p class="t">Роботы с браузером — это те, кто может попасть и в Google Analytics. Но Google часть известных роботов отсекает сам, поэтому «люди + отсеянные» = <b>${chislo(d.lyudi + d.boty)}</b> — только примерная верхняя оценка того, что он покажет, а не точная сверка. Насколько Google завышает, видно, только если несколько дней сравнивать эту страницу с ним за одни и те же даты.</p>

<h2>По дням</h2>
${tabl(["День", "Люди", "Живые", "", "Вернулись", "Просмотры", "UK", "RU", "EN", "С телефона", "Заявки", "Оплаты", "Отсеяно"], dniStroki, "")}

<div class="dva"><div><h2>Откуда пришли</h2>${spisok(d.ist, ISTOCHNIKI, "Источник")}</div>
<div><h2>Какой язык читают</h2>${spisok(d.yaz, YAZ, "Язык сайта")}<h2>Устройство</h2>${spisok(d.ust, UST, "Устройство")}</div></div>

<h2>Страницы</h2>
${tabl(["Страница", "Людей", "Просмотров", "Середина времени", "Быстрее 10 с"], strStroki, "Пока пусто: данные появятся после первых посетителей.")}

<div class="dva"><div><h2>Страны</h2>${spisok(d.stran, STRANY, "Страна")}</div>
<div><h2>Откуда заявки</h2>${tabl(["Источник заявки", "Заявок"], d.podpIst.map((r) => `<tr><td class="lv">${ekran(r.k || "не указано")}</td><td>${r.n}</td></tr>`).join(""), "За период заявок нет.")}
<h2>Почему отсеяны</h2>${tabl(["Причина", "Посетителей"], d.prich.map((r) => `<tr><td class="lv">${ekran(r.k)}</td><td>${r.n}</td></tr>`).join(""), "Роботов пока не было.")}</div></div>

<p class="t">Как считается. На каждой странице сайта стоит маленький скрипт: через 1,2 секунды показа он сообщает сайту, что страницу видит человек, а при уходе — сколько секунд она была на экране. «Живые» (с 15.12.2026) — люди, которые за визит что-то сделали на странице: прокрутили, нажали, коснулись экрана, нажали клавишу — или страница была на экране 15 секунд. Робот, который только открыл страницу, сюда не попадает; человек, который прочитал первый экран и закрыл быстрее 15 секунд, — тоже, поэтому правда где-то между «Люди» и «Живые». Роботы без браузера (большинство) этот скрипт не запускают и в счёт не попадают вовсе. Роботы с браузером отсеиваются по признакам: отметка пришла не со страницы сайта (робот шлёт её напрямую), больше 60 страниц за день, браузером управляет программа, адрес дата-центра (Amazon, Google Cloud, Hetzner…), название браузера робота, браузер без языка или без экрана, страницы открываются быстрее, чем можно читать, один заход «напрямую» из Сингапура, Гонконга или Китая. Адрес IP не хранится: человек узнаётся по коду, из которого адрес не восстановить, поэтому «вернулись» — тот же человек с того же интернета в том же браузере. Дни — по Киеву. «Заявки» и «Оплаты» — из таблиц broni и oplaty (без возвратов). Отметки с чужих сайтов отбрасываются, с одного посетителя больше 150 в день не пишется — так робот не засорит базу.</p>
</div></body></html>`;
}

export async function onRequestGet({ request, env }) {
  if (!(await ktoVoshel(request, env))) return Response.redirect(new URL("/api/baza", request.url), 302);
  if (!env.DB) return new Response("База недоступна", { status: 503 });
  const url = new URL(request.url);
  const dq = parseInt(url.searchParams.get("d"), 10);
  const D = [7, 30, 90].includes(dq) ? dq : 30;
  await gotovo(env);
  let d;
  try { d = await dannye(env, D, !!url.searchParams.get("svezhee")); }
  catch (e) { return new Response("Не посчиталось: " + String(e && e.message || e), { status: 500 }); }
  return new Response(stranica(d), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
