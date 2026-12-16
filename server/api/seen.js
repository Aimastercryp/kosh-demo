/**
 * /api/seen — сигнал от настоящего браузера: страницу показали человеку (через 1,2 с) или её закрыли (сколько секунд
 * была на экране). Пишет счётчик посетителей, см. _posetiteli.js. Ответ всегда 204 — счётчик не мешает странице.
 * Тело — JSON: {p: адрес, r: откуда перешли, u: utm_source, w: 1 если браузером управляет программа,
 * x: 1 если у браузера нет языков или экрана} или {p, s: секунды на экране}.
 */
import { OBLAKA_ASN } from "./_robot.js";
import { gotovo, klyuchPosetitelya, denKiev, istochnik } from "./_posetiteli.js";

const UA_ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|headless|lighthouse|python|curl|wget|java\/|okhttp|axios|node-fetch|go-http|phantom|puppeteer|playwright|selenium|electron|scrapy|httpx|aiohttp|google|bingpreview|yandex|baidu|petal|bytespider|gptbot|claudebot|ccbot|semrush|ahrefs|dataforseo|ert-check|proverka/i;

const SVERH = 150;   // больше отметок с одного посетителя за день не пишем — защита базы от засорения

export async function onRequestPost({ request, env }) {
  const ok = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  try {
    if (!env.DB) return ok;
    // свои заходы (вошёл в админку — есть cookie adm) не считаем
    if (/(?:^|;\s*)adm=/.test(request.headers.get("Cookie") || "")) return ok;
    let d;
    try { d = JSON.parse((await request.text()).slice(0, 800)); } catch (e) { return ok; }
    if (!d || typeof d !== "object") return ok;
    let put = String(d.p || "").split("?")[0].split("#")[0].slice(0, 200).replace(/index\.html$/, "");
    if (!put.startsWith("/") || /^\/(api|kabinet|functions)(\/|$)/.test(put)) return ok;
    // 10.12.2026 (замечание чата Easy Recipe): отметку может слать робот напрямую, не открывая страницу.
    // Чужой сайт — отбрасываем; нет ни Origin, ни Sec-Fetch-Site (так шлют программы, браузеры — всегда
    // с ними) — пишем как робота; с одного посетителя не больше SVERH отметок в день.
    const hh = request.headers;
    const sfs = hh.get("Sec-Fetch-Site"), origin = hh.get("Origin");
    if (sfs && sfs !== "same-origin") return ok;
    if (origin && !/^https:\/\/(www\.)?koshkodak\.com$/.test(origin)) return ok;
    const neSoStranicy = !sfs && !origin;
    await gotovo(env);
    const v = await klyuchPosetitelya(env, request);
    const den = denKiev();
    const uzhe = await env.DB.prepare("SELECT COUNT(*) AS n FROM posetiteli WHERE v = ?1 AND den = ?2").bind(v, den).first();
    const n = Number(uzhe && uzhe.n || 0);
    if (n >= SVERH) return ok;

    // 15.12.2026: человек что-то сделал на странице (прокрутил, нажал, 15 с на экране) — «живой»
    if (d.z !== undefined) {
      await env.DB.prepare("UPDATE posetiteli SET ziv = 1 WHERE id = (SELECT id FROM posetiteli " +
        "WHERE v = ?1 AND den = ?2 AND put = ?3 ORDER BY id DESC LIMIT 1)").bind(v, den, put).run();
      return ok;
    }

    if (d.s !== undefined) {
      const sec = Math.max(0, Math.min(3600, parseInt(d.s, 10) || 0));
      await env.DB.prepare("UPDATE posetiteli SET sec = MAX(COALESCE(sec, 0), ?1) WHERE id = (SELECT id FROM posetiteli " +
        "WHERE v = ?2 AND den = ?3 AND put = ?4 ORDER BY id DESC LIMIT 1)").bind(sec, v, den, put).run();
      return ok;
    }

    const h = request.headers, ua = h.get("User-Agent") || "", cf = request.cf || {};
    let bot = "";
    if (neSoStranicy) bot = "отметка не со страницы сайта";
    else if (n >= 60) bot = "больше 60 страниц за день";
    else if (d.w) bot = "браузером управляет программа";
    else if (OBLAKA_ASN.has(Number(cf.asn))) bot = "адрес дата-центра";
    else if (ua.length < 20 || !/^Mozilla\/5\.0 \(/.test(ua) || UA_ROBOT.test(ua)) bot = "робот по названию браузера";
    else if (/Chrome\//.test(ua) && !/Chrome\/\d+\.\d+\.\d+\.\d+/.test(ua)) bot = "робот по названию браузера";
    else if (!h.get("Accept-Language")) bot = "браузер без языка";
    else if (d.x) bot = "браузер без экрана";

    const land = /^[A-Z]{2}$/.test(String(cf.country || "")) ? String(cf.country) : "";
    const dev = /iPad|Tablet/i.test(ua) ? "t" : (/Mobi|iPhone|Android/i.test(ua) ? "m" : "d");
    const yaz = /^\/en(\/|$)/.test(put) ? "en" : (/^\/ru(\/|$)/.test(put) ? "ru" : "uk");
    const src = istochnik(d.u, d.r, new URL(request.url).hostname);
    await env.DB.prepare("INSERT INTO posetiteli (den, t, put, v, src, land, dev, yaz, bot) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)")
      .bind(den, new Date().toISOString(), put, v, src, land, dev, yaz, bot).run();
    // храним 400 дней; чистка примерно раз на пятьсот записей
    if (Math.random() < 0.002) {
      await env.DB.prepare("DELETE FROM posetiteli WHERE den < ?1").bind(denKiev(-400)).run();
    }
  } catch (e) { /* не записалось — страница всё равно работает */ }
  return ok;
}
