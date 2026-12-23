const welcome = document.querySelector('.welcome');
const welcomeKey = 'oplya.welcome.dismissed';
let dismissed = history.state?.welcomeDismissed;

try {
  dismissed ||= sessionStorage.getItem(welcomeKey) === '1';
} catch {
  // Если хранилище недоступно, учитываем состояние текущей записи истории.
}

if (!dismissed) {
  welcome.addEventListener('close', () => {
    document.querySelector('main').focus({ preventScroll: true });
    try {
      sessionStorage.setItem(welcomeKey, '1');
    } catch {
      const markDismissed = () => history.replaceState({ ...history.state, welcomeDismissed: true }, '');
      markDismissed();
      window.addEventListener('hashchange', markDismissed);
    }
  }, { once: true });
  // В окне один интерактивный элемент. Tab в обе стороны остаётся на нём.
  welcome.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.preventDefault();
      welcome.querySelector('button').focus();
    }
  });
  welcome.showModal();
}

const downloadDialog = document.getElementById('download');
for (const trigger of document.querySelectorAll('[data-download]')) {
  trigger.addEventListener('click', () => downloadDialog.showModal());
}
downloadDialog.querySelector('a').addEventListener('click', () => downloadDialog.close());

// В браузерах без группировки details оставляем открытым один ответ.
const questions = document.querySelectorAll('.dialogue details');
for (const item of questions) {
  item.addEventListener('toggle', () => {
    if (item.open) {
      for (const other of questions) if (other !== item) other.open = false;
    }
  });
}

for (const card of document.querySelectorAll('.activity')) {
  const front = card.querySelector('.activity-front');
  const back = card.querySelector('.activity-back');
  const open = front.querySelector('button');
  const close = back.querySelector('button');

  function flip(showSteps) {
    card.classList.toggle('is-open', showSteps);
    open.setAttribute('aria-expanded', String(showSteps));
    front.inert = showSteps;
    back.inert = !showSteps;
    (showSteps ? close : open).focus({ preventScroll: true });
  }

  open.addEventListener('click', () => flip(true));
  close.addEventListener('click', () => flip(false));
}

// В ряду три оригинальные карточки. На время движения за краями появляются
// копии соседей, чтобы при переходе через первую карточку не было разрыва.
(() => {
  const row = document.querySelector('.activities');
  const cards = [...row.querySelectorAll('.activity')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = i => (i + cards.length) % cards.length;
  let active = 0;
  let step = 0;
  let gesture;
  let suppressClick = false;
  let pending = 0;
  let timer;
  let wheelEnd;

  function arrange() {
    cards.forEach((card, i) => {
      if (step) card.style.setProperty('--slot', wrap(i - active + 1) - 1);
      else card.style.removeProperty('--slot');
      card.inert = !!step && i !== active;
    });
  }

  function extend() {
    for (const slot of [-2, 2]) {
      const copy = cards[wrap(active + slot)].cloneNode(true);
      copy.dataset.mirror = '';
      copy.inert = true;
      copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      copy.querySelectorAll('[aria-controls]').forEach(n => n.removeAttribute('aria-controls'));
      copy.style.setProperty('--slot', slot);
      row.append(copy);
    }
  }

  function settle() {
    clearTimeout(timer);
    const moveFocus = pending && cards[active].contains(document.activeElement);
    active = wrap(active + pending);
    pending = 0;
    row.classList.remove('is-dragging', 'is-settling');
    row.style.removeProperty('--drag');
    row.querySelectorAll('[data-mirror]').forEach(copy => copy.remove());
    arrange();
    if (moveFocus) cards[active].querySelector(':scope > div:not([inert]) button').focus({preventScroll:true});
  }

  function move(direction) {
    if (!step) return;
    if (row.classList.contains('is-settling')) settle();
    pending = direction;
    if (reduced.matches) return settle();
    if (!row.classList.contains('is-dragging')) extend();
    row.classList.remove('is-dragging');
    // Сначала размещаем оба края, затем сдвигаем весь ряд на один шаг.
    void row.offsetWidth;
    row.classList.add('is-settling');
    row.style.setProperty('--drag', -direction * step + 'px');
    timer = setTimeout(settle, 330);
  }

  function measure() {
    const css = getComputedStyle(row);
    const enabled = !!css.getPropertyValue('--card-width');
    const width = enabled ? cards[0].getBoundingClientRect().width + parseFloat(css.columnGap) : 0;
    if (step === width) return;
    gesture = null;
    step = width;
    row.classList.toggle('is-carousel', enabled);
    if (enabled) {
      row.setAttribute('aria-roledescription', 'карусель');
      row.setAttribute('aria-live', 'polite');
      const focused = cards.findIndex(c => c.contains(document.activeElement));
      if (focused !== -1) active = focused;
    } else {
      row.removeAttribute('aria-roledescription');
      row.removeAttribute('aria-live');
    }
    settle();
  }

  row.querySelector('.previous').addEventListener('click', () => move(-1));
  row.querySelector('.next').addEventListener('click', () => move(1));
  row.addEventListener('keydown', e => {
    if (!step || e.altKey || e.ctrlKey || e.metaKey || gesture) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    move(e.key === 'ArrowLeft' ? -1 : 1);
  });

  // Нативный скролл страницы и масштабирование остаются у браузера.
  row.addEventListener('pointerdown', e => {
    if (!step || !e.isPrimary || e.button !== 0) return;
    if (row.classList.contains('is-settling')) settle();
    suppressClick = false;
    gesture = { id:e.pointerId, x:e.clientX, y:e.clientY };
  });
  row.addEventListener('pointermove', e => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x;
    const dy = e.clientY - gesture.y;
    if (!gesture.dragging) {
      if (Math.hypot(dx, dy) < 8) return;
      suppressClick = true;
      if (Math.abs(dx) <= Math.abs(dy)) {
        gesture = null;
        return;
      }
      gesture.dragging = true;
      row.setPointerCapture(e.pointerId);
      if (!reduced.matches) extend();
      row.classList.add('is-dragging');
    }
    if (!reduced.matches) row.style.setProperty('--drag', Math.max(-step, Math.min(dx, step)) + 'px');
  });
  function release(e) {
    // При передаче касания с дочерней кнопки ряд сам получает захват.
    if (e.type === 'lostpointercapture' && e.target !== row) return;
    if (gesture?.id !== e.pointerId) return;
    const { x, y, dragging } = gesture;
    gesture = null;
    const dx = e.clientX - x;
    const horizontal = Math.abs(dx) > Math.abs(e.clientY - y);
    const commit = e.type === 'pointerup' && horizontal && Math.abs(dx) >= Math.min(48, step * .12);
    if (dragging || commit) {
      suppressClick = true;
      move(commit ? -Math.sign(dx) : 0);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) row.addEventListener(type, release);
  row.addEventListener('click', e => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  // Один жест трекпада, включая инерцию, перелистывает одну карточку.
  row.addEventListener('wheel', e => {
    if (!step || e.ctrlKey || gesture || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!wheelEnd && Math.abs(e.deltaX) >= 2) move(Math.sign(e.deltaX));
    else if (!wheelEnd) return;
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => { wheelEnd = null; }, 160);
  }, {passive:false});

  new ResizeObserver(measure).observe(row);
  measure();
})();

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-navigation');
const outsideMenu = document.querySelectorAll('.hero,main > :not(.cover),.landing > footer');

function setMenu(open) {
  if (menuButton.getAttribute('aria-expanded') === String(open)) return;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  for (const section of outsideMenu) section.inert = open;
  if (open) {
    menuButton.closest('header').scrollTop = 0;
    menuButton.focus({preventScroll:true});
  }
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (menuButton.getAttribute('aria-expanded') !== 'true') return;
  if (event.key === 'Escape') {
    setMenu(false);
    menuButton.focus();
  }
  if (event.key === 'Tab') {
    const last = navigation.querySelector('a:last-of-type');
    if (event.shiftKey && document.activeElement === menuButton) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      menuButton.focus();
    }
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('.masthead')) setMenu(false);
});
window.matchMedia('(width < 45rem)').addEventListener('change', () => setMenu(false));

// Для клавиатуры включаем фокус только в прокручиваемых рядах.
const rowObserver = new ResizeObserver(entries => {
  for (const { target: row } of entries) {
    if (row.scrollWidth > row.clientWidth + 1 && getComputedStyle(row).overflowX === 'auto') row.tabIndex = 0;
    else row.removeAttribute('tabindex');
  }
});
for (const row of document.querySelectorAll('.fan.card-row')) rowObserver.observe(row);

// В узком подвале открывается один раздел. Без JS оба списка остаются видимыми.
const footerGroups = document.querySelector('.footer-groups');
const footerButtons = footerGroups.querySelectorAll('button[aria-controls]');
function expandFooter(current) {
  for (const button of footerButtons) {
    button.setAttribute('aria-expanded', String(button === current));
  }
}
for (const button of footerButtons) {
  button.addEventListener('click', () => {
    expandFooter(button.getAttribute('aria-expanded') === 'true' ? null : button);
  });
}
footerGroups.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = footerGroups.querySelector('button[aria-expanded="true"]');
  if (open && open.offsetWidth) {
    expandFooter(null);
    open.focus();
  }
});
footerGroups.addEventListener('click', event => {
  if (event.target.closest('a')) expandFooter(null);
});
footerGroups.classList.add('is-ready');

// У стопки один настоящий фокусируемый элемент на всю площадь листа.
(() => {
  const deck = document.querySelector('.reviews');
  const cards = [...deck.querySelectorAll('.review')];
  const button = deck.querySelector('.review-next');
  const status = deck.querySelector('.review-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let gesture;
  let suppressClick = false;
  let busy = false;
  let animations = [];

  // Влево открываем следующий отзыв, вправо возвращаем предыдущий.
  const adjacent = direction => (index - direction + cards.length) % cards.length;

  async function turn(direction = -1, drag = '') {
    if (busy || gesture) return;
    busy = true;
    const front = cards[index];
    const nextIndex = adjacent(direction);
    const next = cards[nextIndex];
    next.classList.add('is-next');
    try {
      if (reduced.matches || !front.animate) return;
      const timing = { duration:drag ? 440 : 620, fill:'both' };
      const frame = (x, y, angle, scale) =>
        'translate3d(' + direction * x + '%, ' + y + '%, 0) rotate(' + direction * angle + 'deg) scale(' + scale + ')';
      // В крайней точке лист проходит за стопкой и возвращается под неё.
      animations = [
        front.animate([
          {transform:drag || frame(0,0,0,1), zIndex:3, easing:'cubic-bezier(.37,0,.76,.45)'},
          ...drag ? [] : [{transform:frame(43,-9,8,1.02), zIndex:3, offset:.23, easing:'cubic-bezier(.24,.54,.51,1)'}],
          {transform:frame(106,-2,13,.94), zIndex:3, offset:.48},
          {transform:frame(106,-2,13,.94), zIndex:0, offset:.481, easing:'cubic-bezier(.43,0,.44,.86)'},
          {transform:frame(24,6,-5,.9), zIndex:0, offset:.8, easing:'ease-out'},
          {transform:frame(0,0,0,.91), zIndex:0}
        ], timing),
        next.animate([
          {transform:drag ? frame(0,0,0,1) : frame(0,1,-4,.94), easing:'ease-in-out'},
          {transform:frame(-2,-1,1.3,1.008), offset:.59, easing:'ease-out'},
          {transform:frame(0,0,0,1)}
        ], timing),
        ...[...front.querySelectorAll('.review-title,.review-body')].map(part =>
          part.animate([{opacity:1,offset:.45},{opacity:0,offset:.48},{opacity:0,offset:1}], timing))
      ];
      await Promise.allSettled(animations.map(animation => animation.finished));
    } finally {
      front.classList.remove('is-top');
      front.setAttribute('aria-hidden', 'true');
      next.classList.replace('is-next', 'is-top');
      next.removeAttribute('aria-hidden');
      index = nextIndex;
      animations.forEach(animation => animation.cancel());
      animations = [];
      const author = next.querySelector('figcaption');
      status.textContent = 'Отзыв ' + (index + 1) + ' из ' + cards.length +
        '. ' + author.querySelector('strong').textContent + ', ' + author.querySelector('span').textContent +
        '. ' + next.querySelector('.review-title').textContent;
      busy = false;
    }
  }

  function finishGesture(cancel = false) {
    if (!gesture) return;
    const { dx, dy, preview, width } = gesture;
    gesture = null;
    const front = cards[index];
    const drag = front.style.transform;
    front.style.transform = '';
    preview?.classList.remove('is-next');
    if (cancel) suppressClick = true;
    if (!cancel && Math.abs(dx) >= Math.min(50, width * .11) && Math.abs(dx) > Math.abs(dy) * 1.25) {
      turn(Math.sign(dx), drag);
    } else if (drag && !reduced.matches) {
      front.animate([{ transform:drag }, { transform:'none' }], { duration:150, easing:'ease-out' });
    }
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return finishGesture(true);
    if (event.button !== 0) return;
    suppressClick = busy;
    if (busy) return;
    gesture = { x:event.clientX, y:event.clientY, id:event.pointerId, dx:0, dy:0, width:button.offsetWidth };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = gesture.dx = event.clientX - gesture.x;
    const dy = gesture.dy = event.clientY - gesture.y;
    if (Math.hypot(dx, dy) < 10 && !suppressClick) return;
    suppressClick = true;
    if (Math.abs(dy) >= Math.abs(dx)) return finishGesture(true);
    if (reduced.matches || !cards[index].animate) return;
    const next = cards[adjacent(Math.sign(dx))];
    if (next !== gesture.preview) {
      gesture.preview?.classList.remove('is-next');
      gesture.preview = next;
      next.classList.add('is-next');
    }
    const offset = Math.max(-1, Math.min(1, dx / gesture.width));
    cards[index].style.transform = 'translateX(' + offset * 100 + '%) rotate(' + offset * 8 + 'deg)';
  });
  button.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    gesture.dx = event.clientX - gesture.x;
    gesture.dy = event.clientY - gesture.y;
    suppressClick ||= Math.hypot(gesture.dx, gesture.dy) >= 10;
    finishGesture();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      if (gesture?.id === event.pointerId) finishGesture(true);
    });
  }
  button.addEventListener('click', event => {
    if (!event.detail || !suppressClick) turn();
  });
  button.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.repeat && ['Enter',' ','ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? 1 : -1);
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) animations.forEach(animation => animation.finish());
  });
  cards[0].classList.add('is-top');
  for (const other of cards.slice(1)) other.setAttribute('aria-hidden', 'true');
  deck.classList.add('is-deck');
  button.hidden = false;
})();
