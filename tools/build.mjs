// Збірка сайту перед публікацією: node tools/build.mjs [адреса-сайту]
// 1) вписує меню ресторану готовим HTML у index.html (Google та ІІ читають текст без скриптів);
// 2) вписує розмітку schema.org (готель, номери, ресторан з меню, питання-відповіді);
// 3) оновлює llms.txt, robots.txt, sitemap.xml.
// Дані беруться з menu-data.js та app.js (ROOMS) — вручну нічого не дублюємо.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = (process.argv[2] || "https://www.koshkodak.com").replace(/\/$/, "");
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

// ---- дані ----
const ctx = { window: {} }; vm.runInNewContext(rd("menu-data.js"), ctx);
const MENU = ctx.window.MENU;
const appSrc = rd("app.js");
const roomsAt = appSrc.indexOf("const ROOMS = [");
const ROOMS = vm.runInNewContext(appSrc.slice(appSrc.indexOf("[", roomsAt), appSrc.indexOf("];", roomsAt) + 1));
const COMMON = vm.runInNewContext(appSrc.slice(appSrc.indexOf("[", appSrc.indexOf("const COMMON")), appSrc.indexOf("];", appSrc.indexOf("const COMMON")) + 1));

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = (t) => t.toLowerCase().replace(/[«»'ʼ’"]/g, "").replace(/ё/g, "е");

// ---- меню готовим HTML (той самий шаблон, що й в app.js) ----
const chips = MENU.map((c) => `<button class="mchip" data-cat="${c.id}">${esc(c.title)}</button>`).join("");
const body = MENU.map((c) => `<section class="mcat" id="m-${c.id}"><h3>${esc(c.title)}</h3>${c.note ? `<p class="mcat__note">${esc(c.note)}</p>` : ""}<ul>${
  c.items.map(([n, w, p, d, fl]) => `<li class="dish" data-q="${esc(norm(n + " " + (d || "")))}"><div class="dish__t"><b>${esc(n)}${fl === "v" ? ' <span class="dish__veg" title="Без м\'яса та риби">🌿</span>' : ""}</b>${d ? `<span>${esc(d)}</span>` : ""}</div><div class="dish__p"><b>${esc(p)}&nbsp;₴</b><span>${esc(w)}</span></div></li>`).join("")
}</ul></section>`).join("\n") + `\n<p class="menu__none" hidden>Нічого не знайдено. Спробуйте інше слово або зателефонуйте нам.</p>`;

// ---- schema.org ----
const ADDRESS = { "@type": "PostalAddress", streetAddress: "пров. Калиновий, 14-А", addressLocality: "смт Старі Кодаки", addressRegion: "Дніпропетровська область", postalCode: "52072", addressCountry: "UA" };
const GEO = { "@type": "GeoCoordinates", latitude: 48.376081, longitude: 35.145658 };
const TEL = ["+380675638866", "+380663319612"];
let html = rd("index.html");
const faq = [...html.matchAll(/<details[^>]*><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)]
  .map(([, q, a]) => ({ "@type": "Question", name: q.replace(/<[^>]+>/g, ""), acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } }));
const firstPrice = (p) => +String(p).split("/")[0].trim();

const ld = [
  {
    "@context": "https://schema.org", "@type": "Hotel", "@id": SITE + "/#hotel",
    name: "Кодацький Кош", alternateName: "Козацьке подвір'я «Кодацький Кош»",
    description: "Готель, ресторан української кухні та лазня в Старих Кодаках на березі Дніпра, 3 км від аеропорту Дніпра. 8 номерів, котедж з басейном.",
    url: SITE + "/", image: SITE + "/assets/hero.jpg", telephone: TEL[0], email: "kodkosh@gmail.com",
    address: ADDRESS, geo: GEO, checkinTime: "14:00", checkoutTime: "12:00",
    priceRange: `від ${Math.min(...ROOMS.map((r) => r.price))} ₴ за ніч`, currenciesAccepted: "UAH",
    paymentAccepted: "Готівка, Visa, Mastercard, Maestro, American Express", numberOfRooms: ROOMS.length,
    amenityFeature: ["Безкоштовна парковка", "Wi-Fi", "Кондиціонер", "Басейн", "Лазня", "Ресторан", "Власний генератор", "Безкоштовні велосипеди"]
      .map((n) => ({ "@type": "LocationFeatureSpecification", name: n, value: true })),
    containsPlace: ROOMS.map((r) => ({
      "@type": "HotelRoom", name: `№${r.no} «${r.name}» — ${r.type}`,
      floorSize: { "@type": "QuantitativeValue", value: r.area, unitCode: "MTK" }, bed: r.bed,
      amenityFeature: [...r.extra, ...COMMON].map((n) => ({ "@type": "LocationFeatureSpecification", name: n, value: true })),
    })),
    makesOffer: ROOMS.map((r) => ({
      "@type": "Offer", name: `№${r.no} «${r.name}»`,
      priceSpecification: { "@type": "UnitPriceSpecification", price: r.price, priceCurrency: "UAH", unitText: "ніч", ...(r.from ? { minPrice: r.price } : {}) },
    })),
  },
  {
    "@context": "https://schema.org", "@type": "Restaurant", "@id": SITE + "/#restaurant",
    name: "Ресторан «Кодацький Кош»", servesCuisine: "Українська кухня", url: SITE + "/#restaurant",
    telephone: TEL[0], address: ADDRESS, geo: GEO, image: SITE + "/assets/restaurant.jpg", acceptsReservations: true,
    hasMenu: { "@type": "Menu", name: "Меню ресторану", hasMenuSection: MENU.map((c) => ({
      "@type": "MenuSection", name: c.title,
      hasMenuItem: c.items.map(([n, w, p, d, fl]) => ({
        "@type": "MenuItem", name: n.replace(/[«»]/g, ""), ...(d ? { description: d } : {}),
        offers: { "@type": "Offer", price: firstPrice(p), priceCurrency: "UAH" },
        ...(fl === "v" ? { suitableForDiet: "https://schema.org/VegetarianDiet" } : {}),
      })),
    })) },
  },
  ...(faq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq }] : []),
];

// ---- вписуємо в index.html між мітками ----
const put = (src, tag, content) => {
  const re = new RegExp(`(<!--${tag}-->)[\\s\\S]*?(<!--/${tag}-->)`);
  if (!re.test(src)) throw new Error("немає мітки " + tag);
  return src.replace(re, `$1${content}$2`);
};
html = put(html, "LD", `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n`);
html = put(html, "MENUCATS", chips);
html = put(html, "MENUBODY", "\n" + body + "\n");
wr("index.html", html);

// ---- llms.txt, robots.txt, sitemap.xml ----
const minRoom = Math.min(...ROOMS.map((r) => r.price));
wr("llms.txt", `# Кодацький Кош

> Козацьке подвір'я «Кодацький Кош» — готель, ресторан української кухні та лазня в смт Старі Кодаки (Дніпровський р-н, Дніпропетровська обл.), на березі Дніпра, 3 км від аеропорту Дніпра. 8 номерів від ${minRoom} грн за ніч, котедж з басейном, ресторан з банкетними залами, лазня.

## Основне
- Номери: ${ROOMS.map((r) => `№${r.no} «${r.name}» (${r.type}, ${r.area} м², ${r.from ? "від " : ""}${r.price} грн/ніч)`).join("; ")}
- Заїзд з 14:00, виїзд до 12:00. Безкоштовна парковка, Wi-Fi, кондиціонер, власний генератор.
- Ресторан: українська кухня, ${MENU.reduce((a, c) => a + c.items.length, 0)} страв у меню, банкети, весілля, корпоративи.
- Лазня: банна година від 650 грн.

## Сторінки
- [Головна](${SITE}/): номери, котедж, ресторан, лазня, відгуки, контакти
- [Номери та ціни](${SITE}/#rooms)
- [Ресторан і меню](${SITE}/#restaurant)
- [Лазня](${SITE}/#bath)
- [Правила бронювання](${SITE}/#rules)
- [Контакти та як доїхати](${SITE}/#contacts)

## Контакти
- Телефон: +38 067 563 88 66, +38 066 331 96 12
- Пошта: kodkosh@gmail.com
- Адреса: смт Старі Кодаки, пров. Калиновий, 14-А, 52072
`);
wr("robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /indexnow-\nDisallow: /tools/\nDisallow: /tests/\n\nSitemap: ${SITE}/sitemap.xml\n`);
const lastmod = new Date(fs.statSync(path.join(ROOT, "menu-data.js")).mtimeMs > fs.statSync(path.join(ROOT, "app.js")).mtimeMs
  ? fs.statSync(path.join(ROOT, "menu-data.js")).mtime : fs.statSync(path.join(ROOT, "app.js")).mtime).toISOString().slice(0, 10);
wr("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc><lastmod>${lastmod}</lastmod></url>\n</urlset>\n`);

console.log(`Готово: ${SITE} · номерів ${ROOMS.length} · страв ${MENU.reduce((a, c) => a + c.items.length, 0)} · питань ${faq.length}`);
