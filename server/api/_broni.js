/**
 * Заявки на бронь: таблица broni в базе D1 (её же читает счётчик посетителей — «Заявки» по дням и «Откуда заявки»).
 * Время — по Киеву, «ГГГГ-ММ-ДД ЧЧ:ММ», чтобы substr(sozdana,1,10) совпадал с днями счётчика.
 */
let GOTOVO = false;

export const STATUSY = ["нова", "підтверджена", "виконана", "скасована"];

export async function gotovoBroni(env) {
  if (GOTOVO) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS broni (id INTEGER PRIMARY KEY AUTOINCREMENT, sozdana TEXT, chto TEXT, " +
      "s TEXT, po TEXT, vremya TEXT, chasov TEXT, gostey TEXT, imya TEXT, telefon TEXT, komment TEXT, istochnik TEXT, " +
      "status TEXT DEFAULT 'нова', zametka TEXT, kto TEXT, tg INTEGER DEFAULT 0, pochta INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS broni_sozdana ON broni (sozdana)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS broni_telefon ON broni (telefon, sozdana)"),
  ]);
  GOTOVO = true;
}

/** Время по Киеву «ГГГГ-ММ-ДД ЧЧ:ММ»; sdvigMin — сколько минут прибавить. */
export function kievVremya(sdvigMin) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(Date.now() + (sdvigMin || 0) * 60000)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
}

/** Короткий код человека (12 знаков SHA-256 от IP) — для защиты от спама; сам IP не хранится. */
export async function kodIP(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kosh|" + ip));
  return Array.from(new Uint8Array(h)).slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
}
