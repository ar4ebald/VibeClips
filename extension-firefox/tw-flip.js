// Vibe Clips: кнопка «Отразить» в плеере Twitch — зеркалит видео по горизонтали.
// Выбор запоминается для каждого канала: открыли канал снова — видео сразу отражено.
(() => {
  'use strict';
  if (window.__vqTwFlip) return;
  window.__vqTwFlip = true;

  const STORE = 'twitchFlip'; // { канал: true } — каналы, где видео отражено
  // Первые части адреса, которые не являются именем канала.
  const NOT_CHANNEL = new Set(['videos', 'directory', 'search', 'settings', 'subscriptions', 'inventory', 'drops',
    'wallet', 'downloads', 'friends', 'messages', 'payments', 'following', 'turbo', 'prime', 'store', 'jobs', 'p', 'u']);
  const LOGIN = /^[a-z0-9_]{2,25}$/;

  let saved = {};
  let key; // канал текущей страницы (null — канала в адресе нет), undefined — ещё не смотрели
  let flipped = false;

  function channel() {
    const seg = location.pathname.split('/').filter(Boolean).map(s => s.toLowerCase());
    if ((seg[0] === 'popout' || seg[0] === 'moderator') && LOGIN.test(seg[1] || '')) return seg[1];
    if (seg[0] && LOGIN.test(seg[0]) && !NOT_CHANNEL.has(seg[0])) return seg[0];
    // Запись эфира (/videos/123): канала в адресе нет, берём ссылку с его имени над плеером.
    const href = document.querySelector('main h1')?.closest('a[href]')?.getAttribute('href') || '';
    const m = href.match(/^\/([A-Za-z0-9_]{2,25})$/);
    return m ? m[1].toLowerCase() : null;
  }

  // Флаг на <html>: элементы плеера Twitch перерисовывает React и стёр бы наш класс.
  function setFlip(on) {
    flipped = on;
    document.documentElement.toggleAttribute('data-vqc-flip', on);
    for (const b of document.querySelectorAll('.vqc-tw-btn')) paint(b);
  }
  function paint(b) {
    b.setAttribute('aria-pressed', String(flipped));
    b.title = flipped ? 'Вернуть как было (Vibe Clips)' : 'Отразить по горизонтали (Vibe Clips)';
  }

  function toggle() {
    setFlip(!flipped);
    if (!key) return; // канал неизвестен — отражаем только до перехода на другую страницу
    if (flipped) saved[key] = true; else delete saved[key];
    chrome.storage.local.set({ [STORE]: saved }).catch(() => {});
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function flipIcon() {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    for (const [d, attrs] of [
      ['M12 2v20', { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-dasharray': '2.5 2.5' }],
      ['M9.5 6v12H3z', { fill: 'currentColor' }],
      ['M14.5 6v12H21z', { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round' }],
    ]) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
      s.append(p);
    }
    return s;
  }

  function ensureButtons() {
    for (const group of document.querySelectorAll('[data-a-target="video-player"] .player-controls__right-control-group')) {
      if (group.querySelector('.vqc-tw-btn')) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vqc-tw-btn';
      b.setAttribute('aria-label', 'Отразить видео');
      b.append(flipIcon());
      b.addEventListener('click', toggle);
      paint(b);
      // Слева от шестерёнки, как ✂ на YouTube.
      let gear = group.querySelector('[data-a-target="player-settings-button"]');
      while (gear && gear.parentElement !== group) gear = gear.parentElement;
      group.insertBefore(b, gear || group.firstChild);
    }
  }

  // Twitch — одностраничное приложение: следим за сменой канала и за перерисовкой панели плеера.
  function tick() {
    const k = channel();
    if (k !== key) {
      key = k;
      setFlip(!!(k && saved[k]));
    }
    ensureButtons();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORE]) return;
    saved = changes[STORE].newValue || {};
    if (key && !!saved[key] !== flipped) setFlip(!!saved[key]); // переключили в другой вкладке
  });
  chrome.storage.local.get(STORE)
    .then(r => { saved = r[STORE] || {}; })
    .catch(() => {})
    .finally(() => { tick(); setInterval(tick, 1000); });
})();
