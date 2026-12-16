/**
 * Кто кликнул — человек или робот. Общая проверка для коротких ссылок /r/… и меток ?tg=…
 */
/* Роботы, превью ссылок и сканеры — их клики не пишем (01.10.2026: почти каждая
 *  ссылки получали по 9–11 «переходов» из США, Германии, Нидерландов от роботов).
 *  Встроенный браузер Telegram — это человек: в нём «Telegram» стоит после Chrome/Safari,
 *  а у робота превью — «TelegramBot». */
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|scanner|monitor|headless|lighthouse|python|curl\/|wget|java\/|go-http|okhttp|axios|node-fetch|httpclient|facebookexternalhit|whatsapp|discord|slack|skypeuri|vkshare|semrush|ahrefs|mj12|dotbot|petal|bytespider|gptbot|claudebot|ccbot|yandex|baidu|google|bingpreview|amazonbot|applebot|perplexity|oai-search|chatgpt|meta-external|anthropic|duckduck|seznam|barkrowler|dataforseo|serpstat|screaming|imagesift|ia_archiver|archive\.org|censys|zgrab|masscan|nuclei|scrapy|phantom|puppeteer|playwright|selenium|httpx|aiohttp|libwww|feedfetcher|validator|uptime|pingdom|statuscake/i;

/* 12.10.2026: роботы с обычным браузерным User-Agent. Почти все переходы
 *  со ссылок английских статей были такими: 313 «кликов» за неделю
 *  при 55 посетителях из Google. Настоящий браузер, когда человек открывает
 *  ссылку, всегда сообщает язык (Accept-Language), а Chrome, Edge, Firefox и
 *  свежий Safari — ещё и «это переход на страницу» (Sec-Fetch-Mode: navigate).
 *  Робот, который притворяется Chrome, этих заголовков обычно не шлёт. */
/* 23.11.2026: облачные дата-центры — люди оттуда по ссылкам не ходят, ходят роботы
 *  с «браузерными» заголовками (132 перехода из Сингапура за 2 недели).
 *  VPN-провайдеров (M247, Datacamp) сюда НЕ добавлять: через них ходят живые люди. */
export const OBLAKA_ASN = new Set([16509, 14618, 8987, 8075, 8068, 396982, 15169, 19527, 45102, 37963, 132203, 45090,
  14061, 24940, 213230, 16276, 35540, 63949, 20473, 51167, 136907, 55990, 31898, 12876, 211252, 3214, 42708]);

/**
 * Сигнал о нажатии на прямую ссылку (navigator.sendBeacon, 15.12.2026).
 * Браузер шлёт его без перехода (Sec-Fetch-Mode: no-cors, Dest: empty),
 * поэтому eto_robot счёл бы его роботом. Здесь те же признаки робота,
 * но вместо «это открытие страницы» требуем «запрос с нашей же страницы».
 */
export function eto_robot_signal(request) {
  const h = request.headers;
  const asn = Number(request.cf && request.cf.asn);
  if (asn && OBLAKA_ASN.has(asn)) return true;
  const ua = h.get("User-Agent") || "";
  if (!ua || ua.length < 20 || ROBOT.test(ua)) return true;
  if (!h.get("Accept-Language")) return true;
  if (h.get("Sec-Fetch-Site") && h.get("Sec-Fetch-Site") !== "same-origin") return true;
  const otkuda = h.get("Origin") || h.get("Referer") || "";
  try {
    if (new URL(otkuda).host !== new URL(request.url).host) return true;
  } catch { return true; }
  return false;
}

export function eto_robot(request) {
  const h = request.headers;
  const asn = Number(request.cf && request.cf.asn);
  if (asn && OBLAKA_ASN.has(asn)) return true;
  const ua = h.get("User-Agent") || "";
  if (!ua || ua.length < 20) return true;
  const zachem = (h.get("Sec-Purpose") || h.get("Purpose") || "").toLowerCase();
  if (zachem.includes("prefetch") || zachem.includes("prerender")) return true;
  if (ROBOT.test(ua)) return true;
  if (!h.get("Accept-Language")) return true;
  const mode = h.get("Sec-Fetch-Mode");
  const dest = h.get("Sec-Fetch-Dest");
  if (mode && mode !== "navigate") return true;
  if (dest && dest !== "document" && dest !== "iframe") return true;
  if (!mode) {
    const chrome = /Chrome\/(\d+)/.exec(ua);
    const firefox = /Firefox\/(\d+)/.exec(ua);
    const safari = /Version\/(\d+)[.\d]* (Mobile\/\S+ )?Safari\//.exec(ua);
    if (chrome && +chrome[1] >= 80) return true;
    if (firefox && +firefox[1] >= 90) return true;
    if (safari && +safari[1] >= 17) return true;
  }
  return false;
}
