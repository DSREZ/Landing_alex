// Считаем только опубликованный проект. Учитываем выбор из прежней версии лендинга.
(() => {
  if (location.hostname !== 'dsrez.github.io' || !location.pathname.startsWith('/Landing_alex/')) return;
  try {
    if (localStorage.getItem('landing_alex:analytics') === 'off') return;
  } catch {
    // Браузер может запрещать чтение localStorage.
  }

  const counter = 115214433;
  const src = `https://mc.yandex.ru/metrika/tag.js?id=${counter}`;
  if ([...document.scripts].some(script => script.src === src)) return;

  const ym = window.ym = window.ym || function () {
    (ym.a = ym.a || []).push(arguments);
  };
  ym.l = Date.now();
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = src;
  document.head.appendChild(tag);

  ym(counter, 'init', {
    ssr: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: location.href,
    accurateTrackBounce: true,
    trackLinks: true,
    params: { landing_version: 'oplya' }
  });

  // К моменту всплытия клика landing.js уже перевернул карточку.
  document.addEventListener('click', event => {
    const download = event.target.closest('button[data-download]');
    if (download) {
      // Это интерес к приложению. Файла для установки у концепта пока нет.
      window.ym(counter, 'reachGoal', 'download_click', { placement: download.dataset.download });
      return;
    }
    if (event.target.closest('.activity:not([data-mirror]) .activity-front button[aria-expanded="true"]')) {
      window.ym(counter, 'reachGoal', 'open_idea');
    }
  });
})();
