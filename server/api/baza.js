/**
 * /api/baza — админка сайта «Кодацький Кош».
 *  — вход по паролю (секрет ADMIN_TOKEN вводит владелец: npx wrangler secret put ADMIN_TOKEN);
 *    после входа cookie adm на 30 дней (HttpOnly, Secure, SameSite=Strict); 8 неверных паролей за час с одного
 *    интернета — вход закрыт на час;
 *  — «Заявки»: все брони с сайта, смена статуса, заметка;
 *  — «Короткие ссылки»: /r/<код> со счётчиком кликов (для профиля Google, Instagram, QR-кодов);
 *  — ссылка на «Посетители» (/api/posetiteli).
 */
import { ktoVoshel } from "./_vhod.js";
import { ekran } from "./_html.js";
import { SHRIFTY } from "./_shrifty.js";
import { gotovoBroni, kievVremya, kodIP, STATUSY } from "./_broni.js";

const CHUZHIE = ["www.instagram.com", "www.booking.com", "maps.app.goo.gl", "g.page", "t.me", "wa.me"];
const NO = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY" };
const html = (s, status = 200, extra = {}) => new Response(s, { status, headers: { "Content-Type": "text/html; charset=utf-8", ...NO, ...extra } });
const nazad = (request, q = "") => new Response(null, { status: 303, headers: { Location: "/api/baza" + q, ...NO } });

async function tablicy(env) {
  await gotovoBroni(env);
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ssylki (kod TEXT PRIMARY KEY, adres TEXT NOT NULL, istochnik TEXT, kanal TEXT, opisanie TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kliki (id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT, kogda TEXT, strana TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS kliki_kod ON kliki (kod, kogda)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS vhod (kto TEXT, kogda TEXT)"),
  ]);
}

const STIL = `${SHRIFTY}
*{box-sizing:border-box}body{margin:0;background:#f5f2ea;color:#232230;font-family:var(--sans)}
.w{max-width:1180px;margin:0 auto;padding:24px 16px 60px}h1{margin:4px 0 6px}h2{margin:30px 0 10px;font-size:20px}
a{color:#8a5a1c}p.t{color:#6b6a80;font-size:14px;line-height:1.5}
.top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 4px}
.top a,.top button{padding:8px 14px;border-radius:999px;background:#fff;border:1px solid #e6e1d6;text-decoration:none;color:#232230;font:600 14px var(--sans);cursor:pointer}
.top a.on{background:#232230;color:#fff;border-color:#232230}
.skrol{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px;border:1px solid #e6e1d6;background:#fff}
table{border-collapse:collapse;font-size:14px;min-width:100%}th,td{padding:9px 10px;border-bottom:1px solid #eee7da;text-align:left;vertical-align:top}
th{background:#f1ece3;font-size:13px;white-space:nowrap}td small{display:block;color:#8b8a9e;font-size:12px}
.st{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
.st-нова{background:#fde7c8;color:#8a4b00}.st-підтверджена{background:#d8efdc;color:#1d6b2f}.st-виконана{background:#e4e4ec;color:#45445a}.st-скасована{background:#f6d9d9;color:#9b2c2c}
form.f{display:flex;gap:6px;flex-wrap:wrap;margin:0}select,input,textarea{font:14px var(--sans);padding:7px 9px;border:1px solid #d9d3c6;border-radius:8px;background:#fff}
button.b{padding:7px 12px;border:0;border-radius:8px;background:#232230;color:#fff;font:600 14px var(--sans);cursor:pointer}
.kart{background:#fff;border:1px solid #e6e1d6;border-radius:12px;padding:16px;max-width:560px}
.kart label{display:block;font-size:13px;color:#6b6a80;margin:8px 0 3px}.kart input{width:100%}
.err{color:#9b2c2c;font-weight:600}.ok{color:#1d6b2f;font-weight:600}
.pls{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}
.pl{background:#fff;border:1px solid #e6e1d6;border-radius:12px;padding:12px}.pl b{font-size:24px;display:block}.pl span{font-size:13px;color:#6b6a80}
@media(max-width:640px){.w{padding:16px 10px 50px}th,td{padding:8px 7px}
.kart-s{border:0;background:none;overflow:visible}
.kart-t,.kart-t tbody{display:block}.kart-t tr:first-child{display:none}.kart-t{border:0;background:none}
.kart-t tr.kb{display:block;background:#fff;border:1px solid #e6e1d6;border-radius:12px;margin:0 0 10px;padding:6px 4px}
.kart-t tr.kb td{display:flex;gap:10px;border:0;padding:5px 10px}.kart-t tr.kb td::before{content:attr(data-l);flex:0 0 92px;color:#8b8a9e;font-size:13px}
.kart-t tr.kb td small{display:inline;margin-left:6px}.kart-t tr.kb td form{flex:1}}`;

const stranica = (title, body) => `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${ekran(title)} — Кодацький Кош</title><style>${STIL}</style></head><body><div class="w">${body}</div></body></html>`;

function vhodStranica(oshibka) {
  return stranica("Вход", `<h1>Админка сайта</h1><p class="t">Кодацький Кош · заявки, ссылки, посетители</p>
<form class="kart" method="post" action="/api/baza"><input type="hidden" name="d" value="vhod">
<label>Пароль</label><input type="password" name="parol" autocomplete="current-password" required autofocus>
${oshibka ? `<p class="err">${ekran(oshibka)}</p>` : ""}<p><button class="b">Войти</button></p></form>`);
}

const ravno = (x, y) => {
  const a = new TextEncoder().encode(String(x)), b = new TextEncoder().encode(String(y));
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
};

async function vhod(request, env, forma) {
  const kto = await kodIP(request);
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM vhod WHERE kto = ?1 AND kogda >= ?2").bind(kto, kievVremya(-60)).first();
  if (n && n.n >= 8) return html(vhodStranica("Слишком много попыток. Попробуйте через час."), 429);
  if (!env.ADMIN_TOKEN || !ravno(forma.get("parol") || "", env.ADMIN_TOKEN)) {
    await env.DB.prepare("INSERT INTO vhod (kto, kogda) VALUES (?1, ?2)").bind(kto, kievVremya()).run();
    return html(vhodStranica(env.ADMIN_TOKEN ? "Неверный пароль." : "Пароль ещё не задан (секрет ADMIN_TOKEN)."), 401);
  }
  await env.DB.prepare("DELETE FROM vhod WHERE kogda < ?1").bind(kievVremya(-1440)).run();
  return new Response(null, { status: 303, headers: { Location: "/api/baza", ...NO,
    "Set-Cookie": `adm=${encodeURIComponent(env.ADMIN_TOKEN)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` } });
}

const dm = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}` : ekran(d || ""));

function bronStroki(rows) {
  return rows.map((r) => {
    const tel = String(r.telefon || "").replace(/[^\d+]/g, "");
    const daty = r.po ? `${dm(r.s)} → ${dm(r.po)}` : `${dm(r.s)}${r.vremya ? ", " + ekran(r.vremya) : ""}${r.chasov ? `<small>${ekran(r.chasov)} год.</small>` : ""}`;
    const opc = STATUSY.map((s) => `<option${s === r.status ? " selected" : ""}>${s}</option>`).join("");
    const dost = `${r.tg ? "Telegram ✓" : "Telegram —"} · ${r.pochta ? "почта ✓" : "почта —"}`;
    return `<tr class="kb"><td data-l="№">${r.id}<small>${ekran(r.sozdana)}</small></td><td data-l="Статус"><span class="st st-${ekran(r.status)}">${ekran(r.status)}</span></td>` +
      `<td data-l="Что">${ekran(r.chto || "будь-який номер")}<small>гостей: ${ekran(r.gostey || "—")}</small></td><td data-l="Даты">${daty}</td>` +
      `<td data-l="Гость"><b>${ekran(r.imya)}</b><small><a href="tel:${ekran(tel)}">${ekran(r.telefon)}</a></small></td>` +
      `<td data-l="Комментарий">${ekran(r.komment || "")}<small>${ekran(r.istochnik ? "откуда: " + r.istochnik : "")}</small><small>${dost}</small></td>` +
      `<td data-l=""><form class="f" method="post" action="/api/baza"><input type="hidden" name="d" value="status"><input type="hidden" name="id" value="${r.id}">` +
      `<select name="status">${opc}</select><input name="zametka" placeholder="заметка" value="${ekran(r.zametka || "")}" size="12">` +
      `<button class="b">OK</button></form></td></tr>`;
  }).join("");
}

async function glavnaya(request, env) {
  const url = new URL(request.url);
  const vse = url.searchParams.get("vse") === "1";
  const soobsh = url.searchParams.get("ok") ? `<p class="ok">${ekran(url.searchParams.get("ok"))}</p>` :
    url.searchParams.get("err") ? `<p class="err">${ekran(url.searchParams.get("err"))}</p>` : "";
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then((r) => r.results || []);
  const broni = await q(`SELECT * FROM broni ${vse ? "" : "WHERE status IN ('нова','підтверджена')"} ORDER BY id DESC LIMIT 300`);
  const cnt = Object.fromEntries((await q("SELECT status, COUNT(*) AS n FROM broni GROUP BY status")).map((r) => [r.status, r.n]));
  const za7 = (await q("SELECT COUNT(*) AS n FROM broni WHERE sozdana >= ?1", kievVremya(-7 * 1440)))[0].n;
  const ssylki = await q("SELECT s.*, (SELECT COUNT(*) FROM kliki k WHERE k.kod = s.kod AND k.kogda >= datetime('now','-30 days')) AS m30, " +
    "(SELECT COUNT(*) FROM kliki k WHERE k.kod = s.kod) AS vsego FROM ssylki s ORDER BY s.kod");
  const svoy = url.origin;
  const sStroki = ssylki.map((s) => `<tr><td><b>${ekran(s.kod)}</b><small>${ekran(svoy)}/r/${ekran(s.kod)}</small></td>` +
    `<td>${ekran(s.adres)}<small>${ekran([s.istochnik, s.kanal].filter(Boolean).join(" / "))}</small></td><td>${ekran(s.opisanie || "")}</td>` +
    `<td>${s.m30}</td><td>${s.vsego}</td><td><form class="f" method="post" action="/api/baza" onsubmit="return confirm('Удалить ссылку ${ekran(s.kod)}? Счётчик кликов останется в базе.')">` +
    `<input type="hidden" name="d" value="udalit"><input type="hidden" name="kod" value="${ekran(s.kod)}"><button class="b">Удалить</button></form></td></tr>`).join("");

  return html(stranica("Админка", `<h1>Кодацький Кош · админка</h1>${soobsh}
<div class="top"><a href="/api/baza"${vse ? "" : ' class="on"'}>Заявки в работе</a><a href="/api/baza?vse=1"${vse ? ' class="on"' : ""}>Все заявки</a>
<a href="/api/posetiteli">Посетители</a><a href="/" target="_blank">Сайт</a>
<form method="post" action="/api/baza" style="margin:0"><input type="hidden" name="d" value="vyhod"><button>Выйти</button></form></div>
<div class="pls"><div class="pl"><b>${cnt["нова"] || 0}</b><span>новых — позвонить</span></div><div class="pl"><b>${cnt["підтверджена"] || 0}</b><span>подтверждено</span></div>
<div class="pl"><b>${za7}</b><span>заявок за 7 дней</span></div></div>
<h2>Заявки</h2>
${broni.length ? `<div class="skrol kart-s"><table class="kart-t"><tr><th>№ / когда</th><th>Статус</th><th>Что</th><th>Даты</th><th>Гость</th><th>Комментарий</th><th>Действие</th></tr>${bronStroki(broni)}</table></div>`
    : `<p class="t">${vse ? "Заявок пока нет." : "Нет заявок в работе. Старые — во вкладке «Все заявки»."}</p>`}
<h2>Короткие ссылки</h2>
<p class="t">Ссылка вида ${ekran(svoy)}/r/google считает каждый переход человека (роботы не считаются) и добавляет метку источника — так в «Посетителях» видно, откуда пришли гости. Ставить в профиль Google, Instagram, Booking, QR-коды в номерах и на столах.</p>
${sStroki ? `<div class="skrol"><table><tr><th>Код</th><th>Куда ведёт</th><th>Описание</th><th>Кликов за 30 дн.</th><th>Всего</th><th></th></tr>${sStroki}</table></div>` : `<p class="t">Ссылок пока нет.</p>`}
<form class="kart" method="post" action="/api/baza" style="margin-top:12px"><input type="hidden" name="d" value="ssylka">
<label>Код (латиница, цифры, дефис), например google, insta, qr-nomer-3</label><input name="kod" required pattern="[a-z0-9-]{2,40}">
<label>Куда ведёт: страница сайта (например / или /#rooms) или https://… Instagram, Booking, Google Maps, Telegram, WhatsApp</label><input name="adres" required value="/">
<label>Источник (utm_source), например google, instagram, qr</label><input name="istochnik">
<label>Канал (utm_medium), например profile, bio, print</label><input name="kanal">
<label>Описание для себя</label><input name="opisanie">
<p><button class="b">Сохранить ссылку</button></p></form>`));
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return html(stranica("Нет базы", "<h1>База не подключена</h1>"), 503);
  await tablicy(env);
  if (!(await ktoVoshel(request, env))) return html(vhodStranica(""));
  return glavnaya(request, env);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return html(stranica("Нет базы", "<h1>База не подключена</h1>"), 503);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return html("Forbidden", 403);
  await tablicy(env);
  const forma = await request.formData();
  const d = forma.get("d");
  if (d === "vhod") return vhod(request, env, forma);
  if (!(await ktoVoshel(request, env))) return html(vhodStranica(""), 401);

  if (d === "vyhod") {
    return new Response(null, { status: 303, headers: { Location: "/api/baza", ...NO, "Set-Cookie": "adm=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" } });
  }
  if (d === "status") {
    const st = String(forma.get("status") || "");
    if (!STATUSY.includes(st)) return nazad(request, "?err=" + encodeURIComponent("Неизвестный статус"));
    await env.DB.prepare("UPDATE broni SET status = ?1, zametka = ?2 WHERE id = ?3")
      .bind(st, String(forma.get("zametka") || "").slice(0, 300), Number(forma.get("id")) || 0).run();
    return nazad(request, "?ok=" + encodeURIComponent(`Заявка №${Number(forma.get("id"))}: ${st}`));
  }
  if (d === "ssylka") {
    const kod = String(forma.get("kod") || "").toLowerCase().trim();
    let adres = String(forma.get("adres") || "").trim();
    if (!/^[a-z0-9-]{2,40}$/.test(kod)) return nazad(request, "?err=" + encodeURIComponent("Код: 2–40 знаков, латиница, цифры, дефис"));
    let ok = adres.startsWith("/") && !adres.startsWith("//");
    if (!ok) { try { const u = new URL(adres); ok = u.protocol === "https:" && CHUZHIE.includes(u.hostname); } catch (e) { ok = false; } }
    if (!ok) return nazad(request, "?err=" + encodeURIComponent("Адрес: страница сайта (начинается с /) или https:// на " + CHUZHIE.join(", ")));
    const cl = (k, n) => String(forma.get(k) || "").trim().slice(0, n);
    await env.DB.prepare("INSERT OR REPLACE INTO ssylki (kod, adres, istochnik, kanal, opisanie) VALUES (?1,?2,?3,?4,?5)")
      .bind(kod, adres.slice(0, 500), cl("istochnik", 30).toLowerCase(), cl("kanal", 30).toLowerCase(), cl("opisanie", 200)).run();
    return nazad(request, "?ok=" + encodeURIComponent("Ссылка /r/" + kod + " сохранена"));
  }
  if (d === "udalit") {
    await env.DB.prepare("DELETE FROM ssylki WHERE kod = ?1").bind(String(forma.get("kod") || "")).run();
    return nazad(request, "?ok=" + encodeURIComponent("Ссылка удалена"));
  }
  return nazad(request);
}
