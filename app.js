// ===== Дані номерів (ціни та площі з поточного сайту) =====
const COMMON = ["Кондиціонер", "Wi‑Fi", "Супутникове та кабельне ТБ", "Москітна сітка", "Звукоізоляція", "Постільна білизна", "Халат, рушники, капці", "Фен", "Косметичні засоби", "Безкоштовна парковка"];
const ROOMS = [
  { no: 1, type: "Стандарт", name: "Хорунжий", area: 25, view: "сад", price: 2850, from: false, bed: "двоспальне ліжко", tags: [], extra: ["Міні-бар", "Обідній стіл", "Душ"], img: ["r1-a", "r1-b"] },
  { no: 2, type: "Делюкс з балконом", name: "Воєвода", area: 25, view: "річку", price: 3200, from: true, bed: "двоспальне ліжко", tags: ["river", "balcony"], extra: ["Балкон", "Міні-бар", "Душ"], img: ["r2-a"] },
  { no: 3, type: "Стандарт з балконом", name: "Курінь", area: 20, view: "сад", price: 2850, from: false, bed: "двоспальне ліжко", tags: ["balcony"], extra: ["Балкон з обідньою зоною", "Міні-бар", "Робочий стіл", "Душ"], img: ["r3-a", "r3-b"] },
  { no: 4, type: "Стандарт", name: "Сотник", area: 23, view: "сад", price: 2850, from: true, bed: "велике двоспальне ліжко", tags: [], extra: ["Душ"], img: ["r4-a", "r4-b"] },
  { no: 5, type: "Люкс з джакузі", name: "Гетьман", area: 42, view: "річку", price: 3950, from: false, bed: "велике двоспальне ліжко", tags: ["river", "lux"], extra: ["Гідромасажна ванна", "Міні-бар", "Обідній стіл"], img: ["r5-a", "r5-b", "r5-c", "r5-d", "r5-e"], badge: "Найкращий вид" },
  { no: 6, type: "Делюкс", name: "Обозний", area: 25, view: "річку", price: 3200, from: true, bed: "велике двоспальне ліжко", tags: ["river"], extra: ["Ванна кімната", "Телевізор з пласким екраном", "Міні-бар"], img: ["r6-a", "r6-b"] },
  { no: 7, type: "Напівлюкс з терасою", name: "Кошовий", area: 50, view: "річку", price: 3550, from: true, bed: "велике двоспальне ліжко", tags: ["river", "balcony", "lux"], extra: ["Власна тераса", "Вітальня", "Обідня зона на вулиці", "Робочий стіл", "Міні-бар"], img: ["river-terrace", "r7-b", "r7-c"], badge: "Тераса 50 м²" },
  { no: 8, type: "Делюкс", name: "Писар", area: 25, view: "річку", price: 3200, from: true, bed: "двоспальне ліжко", tags: ["river"], extra: ["Міні-бар", "Душ"], img: ["r8-a", "r8-b"] },
];
const GALLERIES = {
  cottage: ["pool-1", "c-1", "c-2", "c-3", "c-4", "c-5", "c-6", "c-7", "pool-2", "pool-3"],
  bath: ["bath-hay", "bath-pool", "bath-1", "bath-3", "bath-2", "bath-samovar"],
};
const src = (n) => `assets/${n}.webp`;
const fmt = (n) => n.toLocaleString("uk-UA").replace(/ /g, " ");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ===== Картки номерів =====
const grid = $("#roomsGrid");
grid.innerHTML = ROOMS.map((r, i) => `
  <article class="room reveal" data-tags="${r.tags.join(" ")}">
    <div class="room__img" data-room="${i}" role="button" tabindex="0" aria-label="Детальніше: ${r.type} «${r.name}»">
      <img src="${src(r.img[0])}" alt="${r.type} «${r.name}»" loading="lazy">
      ${r.badge ? `<span class="room__tag">${r.badge}</span>` : ""}
      ${r.img.length > 1 ? `<span class="room__photos">${r.img.length} фото</span>` : ""}
    </div>
    <div class="room__body">
      <span class="room__no">№${r.no} · ${r.type}</span>
      <h3>«${r.name}»</h3>
      <div class="room__meta"><span>${r.area} м²</span><span>2 гостя</span><span>вид на ${r.view}</span></div>
      <div class="room__foot">
        <div class="price">${r.from ? "від " : ""}${fmt(r.price)} ₴<small>за добу</small><span class="room__stay" data-stay="${i}" hidden></span></div>
        <div class="room__btns">
          <button class="icon-btn" data-room="${i}">Деталі</button>
          <button class="btn btn--gold btn--sm" data-book="№${r.no} «${r.name}»">Бронь</button>
        </div>
      </div>
    </div>
  </article>`).join("");

// Фільтр
$$(".chip").forEach((c) => c.addEventListener("click", () => {
  $$(".chip").forEach((x) => x.classList.toggle("is-active", x === c));
  const f = c.dataset.filter;
  $$(".room").forEach((r) => r.classList.toggle("is-hidden", f !== "all" && !r.dataset.tags.includes(f)));
}));

// ===== Модалка номера =====
const roomModal = $("#roomModal");
function openRoom(i) {
  const r = ROOMS[i];
  if (bookModal.open) bookModal.close();
  if (menuModal.open) menuModal.close();
  $("#roomBody").innerHTML = `
    <div class="rm">
      <div class="rm__gal">
        <img class="rm__main" src="${src(r.img[0])}" alt="${r.type} «${r.name}»" data-gal-room="${i}" data-i="0">
        ${r.img.length > 1 ? `<div class="rm__thumbs">${r.img.map((n, k) => `<img src="${src(n)}" data-k="${k}" class="${k ? "" : "is-on"}" alt="">`).join("")}</div>` : ""}
      </div>
      <div class="rm__info">
        <p class="eyebrow">Номер №${r.no}</p>
        <h2>${r.type} «${r.name}»</h2>
        <p class="muted">Двомісний, ${r.bed}</p>
        <div class="rm__badges"><span>${r.area} м²</span><span>Вид на ${r.view}</span><span>до 2 гостей</span></div>
        <h4>Особливості</h4>
        <ul class="rm__list">${r.extra.map((x) => `<li>${x}</li>`).join("")}</ul>
        <h4>У номері</h4>
        <ul class="rm__list">${COMMON.map((x) => `<li>${x}</li>`).join("")}</ul>
        <div class="rm__foot">
          <div class="price">${r.from ? "від " : ""}${fmt(r.price)} ₴<small>за добу</small></div>
          <button class="btn btn--gold" data-book="№${r.no} «${r.name}»">Забронювати</button>
        </div>
      </div>
    </div>`;
  roomModal.showModal();
  roomModal.scrollTop = 0;
}
roomModal.addEventListener("click", (e) => {
  const t = e.target.closest("[data-k]");
  if (t) {
    const main = $(".rm__main", roomModal);
    main.src = t.src; main.dataset.i = t.dataset.k;
    $$("[data-k]", roomModal).forEach((x) => x.classList.toggle("is-on", x === t));
  }
});

// ===== Лайтбокс =====
const lb = $("#lightbox"), lbImg = $("#lbImg");
let lbList = [], lbI = 0;
function openLB(list, i = 0) { lbList = list; lbI = +i; showLB(); lb.showModal(); }
function showLB() { lbImg.src = src(lbList[lbI]); $("#lbCount").textContent = `${lbI + 1} / ${lbList.length}`; }
function stepLB(d) { lbI = (lbI + d + lbList.length) % lbList.length; showLB(); }
$(".lb__prev").onclick = () => stepLB(-1);
$(".lb__next").onclick = () => stepLB(1);
lb.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") stepLB(-1); if (e.key === "ArrowRight") stepLB(1); });
let tx = 0;
lb.addEventListener("touchstart", (e) => (tx = e.touches[0].clientX), { passive: true });
lb.addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) stepLB(d < 0 ? 1 : -1); });
lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });

// ===== Бронювання =====
const bookModal = $("#bookModal"), form = $("#bookForm"), what = $("#bookWhat");
const OPTIONS = [...ROOMS.map((r) => `№${r.no} «${r.name}»`), "Котедж з басейном", "Лазня", "Стіл у ресторані / банкет"];
what.innerHTML = `<option value="">Будь-який вільний номер</option>` + OPTIONS.map((o) => `<option>${o}</option>`).join("");
const today = new Date().toISOString().slice(0, 10);
form.from.min = today; form.to.min = today;
form.from.addEventListener("change", () => {
  form.to.min = form.from.value;
  if (!form.to.value || form.to.value <= form.from.value) {
    const d = new Date(form.from.value); d.setDate(d.getDate() + 1); form.to.value = d.toISOString().slice(0, 10);
  }
});
// Для столу в ресторані чи лазні потрібна лише дата, без виїзду
const ONE_DAY = ["Лазня", "Стіл у ресторані / банкет"];
function syncBookFields() {
  const one = ONE_DAY.includes(what.value);
  $("#lblFrom").textContent = one ? "Дата" : "Заїзд";
  $("#toWrap").hidden = one;
  form.to.required = !one;
  $("#timeWrap").hidden = !one;
  $("#hoursRow").hidden = what.value !== "Лазня";
}
what.addEventListener("change", syncBookFields);
function openBook(item) {
  if (roomModal.open) roomModal.close();
  if (menuModal.open) menuModal.close();
  what.value = item && OPTIONS.includes(item) ? item : "";
  if (typeof stay !== "undefined" && stay.from) {
    form.from.value = stay.from; form.to.min = stay.from;
    if (stay.to) form.to.value = stay.to;
    form.guests.value = stay.guests;
  }
  syncBookFields();
  if (typeof syncSum === "function") syncSum();
  bookModal.showModal();
}

// Куди надходять заявки. На Cloudflare (koshkodak.com і тестова адреса *.workers.dev) — /api/book:
// заявка зберігається в базі (адмінка /api/baza) і йде в Telegram та на пошту (див. server/api/book.js).
// На інших адресах (демо на GitHub) сервера немає — відкривається лист.
const BOOKING_ENDPOINT = /(^|\.)koshkodak\.com$|\.workers\.dev$/.test(location.hostname)
  || location.host === "localhost:8787" /* локальна перевірка: wrangler dev */ ? "/api/book" : "";
// Звідки прийшов гість (мітка utm_source або сайт-джерело) — запам'ятовуємо на перший захід, додаємо до заявки
const SRC = (() => {
  try {
    let s = sessionStorage.getItem("src");
    if (s === null) {
      const u = new URLSearchParams(location.search).get("utm_source");
      let r = ""; try { r = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch (e) {}
      s = u || (r && r !== location.hostname.replace(/^www\./, "") ? r : "");
      sessionStorage.setItem("src", s);
    }
    return s;
  } catch (e) { return ""; }
})();
const ADMIN_EMAIL = "kodkosh@gmail.com";

const bookText = (f) => {
  const one = ONE_DAY.includes(f.what);
  return [
    `Що: ${f.what || "будь-який номер"}`,
    one ? `Дата: ${f.from}${f.time ? ", о " + f.time : ""}` : `Заїзд: ${f.from}\nВиїзд: ${f.to}`,
    ...(f.what === "Лазня" ? [`Годин у лазні: ${f.hours}`] : []),
    `Гостей: ${f.guests}`,
    `Ім'я: ${f.name}`,
    `Телефон: ${f.phone}`,
    `Коментар: ${f.comment || "—"}`,
  ].join("\n");
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function bookDone(f, sent) {
  form.innerHTML = `<div class="book__ok"><b>Дякуємо, ${esc(f.name)}!</b><p class="muted">${
    sent ? "Заявку отримано. Адміністратор зателефонує вам найближчим часом для підтвердження."
         : "Заявку сформовано — надішліть лист, і адміністратор зв'яжеться з вами. Швидше — зателефонувати:"
  }</p><a class="btn btn--gold btn--block" style="margin-top:20px" href="tel:+380675638866">+38 067 563 88 66</a></div>`;
}
function sendMail(f) {
  location.href = `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent("Бронювання: " + (f.what || "номер") + ", " + f.from)}&body=${encodeURIComponent("Заявка на бронювання\n\n" + bookText(f))}`;
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  if (!BOOKING_ENDPOINT) { sendMail(f); return bookDone(f, false); }
  const btn = $("#bookSend"), err = $("#bookErr");
  btn.disabled = true; btn.textContent = "Надсилаємо…"; err.hidden = true;
  try {
    const r = await fetch(BOOKING_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, src: SRC }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || r.status);
    bookDone(f, true);
  } catch (x) {
    btn.disabled = false; btn.textContent = "Надіслати заявку";
    err.hidden = false;
    if (x.message === "phone") { err.textContent = "Перевірте номер телефону: потрібно щонайменше 9 цифр."; return; }
    err.innerHTML = `Не вдалося надіслати. Зателефонуйте <a href="tel:+380675638866">+38 067 563 88 66</a> або <a href="#" id="bookMail">надішліть листом</a>.`;
    $("#bookMail").onclick = (ev) => { ev.preventDefault(); sendMail(f); };
  }
});


// ===== Дати проживання: панель на головному екрані, вартість у картках і у формі =====
// Як у великих готельних сайтів: гість одразу обирає дати, бачить суму за весь час, а не лише ціну за ніч.
const DAY = 864e5;
const isoPlus = (iso, d) => { const t = new Date(iso + "T12:00:00"); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
const nightsOf = (a, b) => (a && b ? Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / DAY) : 0);
const nightsWord = (n) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "ніч" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "ночі" : "ночей"; };
const MIN_PRICE = Math.min(...ROOMS.map((r) => r.price));
const roomOf = (val) => ROOMS.find((r) => val === `№${r.no} «${r.name}»`);
const stay = { from: "", to: "", guests: "2" };

const bbar = $("#bbar");
bbar.from.min = today; bbar.to.min = isoPlus(today, 1);
function syncStay() {
  const n = nightsOf(stay.from, stay.to);
  $$("[data-stay]").forEach((el) => {
    const r = ROOMS[el.dataset.stay];
    el.hidden = !(n > 0);
    if (n > 0) el.textContent = `${n} ${nightsWord(n)}: ${r.from ? "від " : ""}${fmt(r.price * n)} ₴`;
  });
  $("#bbarInfo").textContent = n > 0
    ? `${n} ${nightsWord(n)} · номер від ${fmt(MIN_PRICE * n)} ₴ за весь час`
    : "Оберіть дати — покажемо вартість за весь час проживання";
}
bbar.from.addEventListener("change", () => {
  stay.from = bbar.from.value;
  bbar.to.min = stay.from ? isoPlus(stay.from, 1) : isoPlus(today, 1);
  if (stay.from && (!bbar.to.value || bbar.to.value <= stay.from)) bbar.to.value = isoPlus(stay.from, 1);
  stay.to = bbar.to.value; syncStay();
});
bbar.to.addEventListener("change", () => { stay.to = bbar.to.value; syncStay(); });
bbar.guests.addEventListener("change", () => (stay.guests = bbar.guests.value));
bbar.addEventListener("submit", (e) => {
  e.preventDefault();
  openBook("");
});

// Підсумок у формі: ночі × ціна (орієнтовно; остаточну ціну підтверджує адміністратор)
function syncSum() {
  const box = $("#bookSum");
  const r = roomOf(what.value);
  const n = ONE_DAY.includes(what.value) ? 0 : nightsOf(form.from.value, form.to.value);
  const price = r ? r.price : what.value === "" ? MIN_PRICE : 0;
  if (!(n > 0 && price)) { box.hidden = true; return; }
  const vid = !r || r.from ? "від " : "";
  box.hidden = false;
  box.innerHTML = `<div><span>${n} ${nightsWord(n)} × ${vid}${fmt(price)} ₴</span><b>${vid}${fmt(price * n)} ₴</b></div>` +
    `<small>Орієнтовна вартість проживання. Остаточну ціну підтвердить адміністратор.</small>`;
}
["change", "input"].forEach((ev) => { form.from.addEventListener(ev, syncSum); form.to.addEventListener(ev, syncSum); });
what.addEventListener("change", syncSum);

// Нижня панель на телефоні: з'являється після першого екрана, ховається біля контактів
const mbar = $("#mbar"), hero = $(".hero"), contacts = $("#contacts");
$(".mbar__p b").textContent = `від ${fmt(MIN_PRICE)} ₴`;
function syncMbar() {
  const show = scrollY > hero.offsetHeight * 0.6 && contacts.getBoundingClientRect().top > innerHeight - 40;
  mbar.classList.toggle("is-on", show);
  mbar.setAttribute("aria-hidden", String(!show));
  $$("a,button", mbar).forEach((b) => (b.tabIndex = show ? 0 : -1));
}
addEventListener("scroll", syncMbar, { passive: true });
addEventListener("resize", syncMbar);
syncMbar();

// ===== Меню ресторану =====
const menuModal = $("#menuModal"), menuBody = $("#menuBody"), menuCats = $("#menuCats"), menuSearch = $("#menuSearch");
const menuHead = $(".menu__head");
const MENU = window.MENU || [];
const norm = (t) => t.toLowerCase().replace(/[«»'ʼ’"]/g, "").replace(/ё/g, "е");
const price = (p) => `${p}&nbsp;₴`;
// Меню вже вписане в сторінку збіркою (tools/build.mjs); тут — лише запасний варіант
if (!menuBody.querySelector(".mcat")) {
menuCats.innerHTML = MENU.map((c) => `<button class="mchip" data-cat="${c.id}">${c.title}</button>`).join("");
menuBody.innerHTML = MENU.map((c) => `<section class="mcat" id="m-${c.id}"><h3>${c.title}</h3>${c.note ? `<p class="mcat__note">${c.note}</p>` : ""}<ul>${
  c.items.map(([n, w, p, d, fl]) => `<li class="dish" data-q="${esc(norm(n + " " + (d || "")))}"><div class="dish__t"><b>${n}${fl === "v" ? ' <span class="dish__veg" title="Без м\'яса та риби">🌿</span>' : ""}</b>${d ? `<span>${d}</span>` : ""}</div><div class="dish__p"><b>${price(p)}</b><span>${w}</span></div></li>`).join("")
}</ul></section>`).join("") + `<p class="menu__none" hidden>Нічого не знайдено. Спробуйте інше слово або зателефонуйте нам.</p>`;
}

const setActiveCat = (id) => $$(".mchip", menuCats).forEach((b) => {
  const on = b.dataset.cat === id;
  b.classList.toggle("is-active", on);
  if (on && menuCats.scrollWidth > menuCats.clientWidth) menuCats.scrollTo({ left: b.offsetLeft - 16, behavior: "smooth" });
});
let lastCat = "", jumping = false, jumpT;
menuCats.addEventListener("click", (e) => {
  const b = e.target.closest(".mchip"); if (!b) return;
  const sec = $("#m-" + b.dataset.cat);
  lastCat = b.dataset.cat; setActiveCat(lastCat);
  jumping = true; clearTimeout(jumpT); jumpT = setTimeout(() => (jumping = false), 1200);
  menuModal.scrollTo({ top: sec.offsetTop - menuHead.offsetHeight - 8, behavior: "smooth" });
});
menuModal.addEventListener("scroll", () => {
  // під час плавного переходу до розділу чипи не перемикаємо, доки прокрутка не зупиниться
  if (jumping) { clearTimeout(jumpT); jumpT = setTimeout(() => (jumping = false), 150); return; }
  const y = menuModal.scrollTop + menuHead.offsetHeight + 24;
  let cur = MENU[0]?.id;
  $$(".mcat", menuBody).forEach((s) => { if (!s.hidden && s.offsetTop <= y) cur = s.id.slice(2); });
  if (cur !== lastCat) { lastCat = cur; setActiveCat(cur); }
}, { passive: true });
function filterMenu() {
  const q = norm(menuSearch.value.trim());
  let any = false;
  $$(".mcat", menuBody).forEach((s) => {
    let n = 0;
    $$(".dish", s).forEach((d) => { const ok = !q || d.dataset.q.includes(q); d.hidden = !ok; n += ok; });
    s.hidden = !n; any = any || n > 0;
  });
  $(".menu__none", menuBody).hidden = any;
  menuCats.hidden = !!q;
  menuModal.scrollTop = 0;
}
menuSearch.addEventListener("input", filterMenu);
function openMenu() {
  if (roomModal.open) roomModal.close();
  if (bookModal.open) bookModal.close();
  if (menuSearch.value) { menuSearch.value = ""; filterMenu(); }
  menuModal.showModal();
  menuModal.scrollTop = 0; lastCat = MENU[0]?.id; setActiveCat(lastCat);
  menuSearch.blur();
}

// ===== Делеговані кліки =====
document.addEventListener("click", (e) => {
  const book = e.target.closest("[data-book]");
  if (book) { e.preventDefault(); openBook(book.dataset.book); closeNav(); return; }
  if (e.target.closest("[data-menu]")) { e.preventDefault(); openMenu(); closeNav(); return; }
  const room = e.target.closest("[data-room]");
  if (room) return openRoom(+room.dataset.room);
  const g = e.target.closest("[data-gallery]");
  if (g) return openLB(GALLERIES[g.dataset.gallery], g.dataset.i);
  const gr = e.target.closest("[data-gal-room]");
  if (gr) return openLB(ROOMS[gr.dataset.galRoom].img, gr.dataset.i);
  if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
});
document.addEventListener("keydown", (e) => {
  const r = e.target.closest?.(".room__img");
  if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openRoom(+r.dataset.room); }
});
$$("dialog.modal").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
// Блокування прокрутки сторінки, поки відкрите будь-яке вікно
const syncLock = () => { document.body.style.overflow = $$("dialog[open]").length ? "hidden" : ""; };
const lockObs = new MutationObserver(syncLock);
$$("dialog").forEach((d) => { lockObs.observe(d, { attributes: true, attributeFilter: ["open"] }); d.addEventListener("close", syncLock); });

// ===== Меню та шапка =====
const burger = $("#burger"), nav = $("#nav"), topbar = $(".topbar");
function closeNav() { nav.classList.remove("is-open"); burger.setAttribute("aria-expanded", "false"); }
burger.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  burger.setAttribute("aria-expanded", open);
  topbar.classList.add("is-solid");
});
$$(".nav a").forEach((a) => a.addEventListener("click", closeNav));
const onScroll = () => topbar.classList.toggle("is-solid", scrollY > 40 || nav.classList.contains("is-open"));
addEventListener("scroll", onScroll, { passive: true }); onScroll();

// ===== Поява при прокрутці =====
$$(".section h2, .about__media, .quick__item, .fac__item, .bath__price, .cottage__gallery, .mosaic").forEach((el) => el.classList.add("reveal"));
const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
$$(".reveal").forEach((el) => io.observe(el));
