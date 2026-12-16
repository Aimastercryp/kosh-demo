/**
 * Свой счётчик посетителей (Дарья 10.12.2026: «Давай и посмотри как его к нам адаптировать и улучшить»).
 *
 * Взят с Easy Recipe (obertka.js viewCount / viewSeen, svodka_blok.js) и переделан под наш сайт:
 *  — запись делает только НАСТОЯЩИЙ браузер: скрипт на каждой странице (вставляет build.py) через 1,2 с
 *    показа шлёт /api/seen. Роботы без браузера (их большинство) в базу не пишутся вовсе — ни одной записи,
 *    ни одного запуска функции. На Easy Recipe писался каждый запрос, и роботы давали десятки тысяч записей в день.
 *  — работает и на английских страницах: они отдаются без функций (_routes.json), серверный счётчик их не видел бы.
 *  — роботы, которые запускают браузер (их и считает Google Analytics), записываются с причиной в поле bot —
 *    поэтому «отсеяно» = ровно то, чем Google Analytics завышает цифры.
 *  — день по Киеву, язык страницы (ru / uk / en), время на странице.
 * IP не хранится: v — 16 знаков SHA-256 от (постоянная соль + IP + браузер без номеров версий).
 */
let GOTOVO = false, SOL = null;

export async function gotovo(env) {
  if (GOTOVO) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS posetiteli (id INTEGER PRIMARY KEY AUTOINCREMENT, den TEXT, t TEXT, " +
      "put TEXT, v TEXT, src TEXT, land TEXT, dev TEXT, yaz TEXT, bot TEXT, sec INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS posetiteli_den ON posetiteli (den)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS posetiteli_v ON posetiteli (v, den)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS posetiteli_nastr (k TEXT PRIMARY KEY, v TEXT, kogda TEXT)"),
  ]);
  // 15.12.2026: «живой» — что-то сделал на странице (колонку добавляем один раз; если уже есть — ошибка, не страшно)
  try { await env.DB.prepare("ALTER TABLE posetiteli ADD COLUMN ziv INTEGER").run(); } catch (e) { /* уже есть */ }
  GOTOVO = true;
}

/** Дата по Киеву «ГГГГ-ММ-ДД»; sdvig — сколько дней прибавить (может быть отрицательным). */
export function denKiev(sdvig) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(Date.now() + (sdvig || 0) * 864e5));
}

async function sol(env) {
  if (SOL) return SOL;
  const svezh = Array.from(crypto.getRandomValues(new Uint8Array(24)))
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("INSERT OR IGNORE INTO posetiteli_nastr (k, v) VALUES ('sol', ?1)").bind(svezh).run();
  const r = await env.DB.prepare("SELECT v FROM posetiteli_nastr WHERE k = 'sol'").first();
  SOL = String((r && r.v) || svezh);
  return SOL;
}

/** Код посетителя: тот же человек в том же браузере узнаётся и в другие дни («вернулись»). */
export async function klyuchPosetitelya(env, request) {
  const s = await sol(env);
  const ua = (request.headers.get("User-Agent") || "").replace(/[\d._]+/g, "");
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s + "|" + ip + "|" + ua));
  return Array.from(new Uint8Array(h)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Откуда пришли: метка utm_source, иначе сайт, с которого перешли; «*» — переход внутри сайта. */
export function istochnik(utm, ref, svoyHost) {
  const u = String(utm || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 30);
  if (u) return u;
  let h = "";
  try { h = new URL(ref).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; }
  if (!h) return "";
  if (h === String(svoyHost || "").replace(/^www\./, "") || /(^|\.)koshkodak\.com$/.test(h)) return "*";
  if (/(^|\.)google\.[a-z.]+$/.test(h) || /googlequicksearch|googleusercontent/.test(h)) return "google";
  if (/(^|\.)bing\.com$/.test(h)) return "bing";
  if (/(^|\.)yandex\./.test(h)) return "yandex";
  if (/(^|\.)duckduckgo\.com$/.test(h)) return "duckduckgo";
  if (/(^|\.)(chatgpt\.com|openai\.com)$/.test(h)) return "chatgpt";
  if (/(^|\.)perplexity\.ai$/.test(h)) return "perplexity";
  if (/(^|\.)(gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$/.test(h)) return "ii";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) return "youtube";
  if (/(^|\.)(t\.me|telegram\.org|web\.telegram\.org)$/.test(h)) return "telegram";
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|l\.facebook\.com)$/.test(h)) return "facebook";
  if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
  if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(h)) return "linkedin";
  if (/(^|\.)(reddit\.com)$/.test(h)) return "reddit";
  if (/(^|\.)bsky\.app$/.test(h)) return "bluesky";
  if (/(^|\.)pinterest\./.test(h)) return "pinterest";
  if (/(^|\.)(booking\.com)$/.test(h)) return "booking";
  if (/(^|\.)(hutshub\.com|hutshub\.ua)$/.test(h)) return "hutshub";
  if (/(^|\.)(tiktok\.com)$/.test(h)) return "tiktok";
  if (/(^|\.)(top20\.ua)$/.test(h)) return "top20";
  if (/^(mail\.|outlook\.)|gmail|ukr\.net|i\.ua$/.test(h)) return "email";
  return h.slice(0, 60);
}

export const ISTOCHNIKI = {
  "": "напрямую (закладка, письмо в приложении, мессенджер)", "*": "внутри сайта", google: "Google", bing: "Bing",
  yandex: "Яндекс", duckduckgo: "DuckDuckGo", chatgpt: "ChatGPT", perplexity: "Perplexity", ii: "другой ИИ (Gemini, Copilot, Claude)",
  youtube: "YouTube", telegram: "Telegram", facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn",
  reddit: "Reddit", bluesky: "Bluesky", pinterest: "Pinterest", booking: "Booking", hutshub: "hutshub", tiktok: "TikTok", top20: "top20.ua", email: "почта",
};
