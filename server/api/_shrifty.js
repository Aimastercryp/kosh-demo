/**
 * Шрифты для служебных страниц (админка, счётчик). На сайте «Кодацький Кош» своих файлов шрифтов нет —
 * берём системные, чтобы служебные страницы ничего не грузили снаружи.
 */
export const SHRIFTY = `:root{
  --sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;
  --display:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;
}
h1,h2,h3,h4,.display{font-family:var(--display)}
`;
