(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const layers = [...document.querySelectorAll('.cover,.about,.ribbon,.thesis,.journey,.invitation')];
  const visibleLayers = new Set();
  let pending = 0;

  // Положение считаем по неподвижным контейнерам. Все чтения до записи стилей.
  function paint() {
    pending = 0;
    const screen = window.innerHeight;
    const measures = [...visibleLayers].map(layer => [layer, layer.getBoundingClientRect()]);
    for (const [layer, { top, height }] of measures) {
      const arc = layer.matches('.ribbon');
      const center = top + height * (arc ? .32 : .5);
      const distance = arc ? screen * .52 : (screen + height) * .5;
      const progress = layer.matches('.cover')
        ? clamp(-top / Math.max(height * .66, 1))
        : clamp(.5 + (screen * .5 - center) / (2 * distance)) * 2 - 1;
      layer.style.setProperty('--depth', progress.toFixed(5));
      if (layer.matches('.journey')) {
        const drawn = clamp((screen * .81 - top - height * .21) / (height * .51 + screen * .18));
        layer.style.setProperty('--drawn', drawn.toFixed(5));
      }
    }
  }
  function queue() {
    if (!pending) pending = requestAnimationFrame(paint);
  }
  const inView = new IntersectionObserver(entries => {
    if (reduce.matches) return;
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visibleLayers.add(target);
      else visibleLayers.delete(target);
    }
    queue();
  }, {rootMargin:'15% 0px'});
  function syncMotion() {
    inView.disconnect();
    visibleLayers.clear();
    window.removeEventListener('scroll', queue);
    window.removeEventListener('resize', queue);
    cancelAnimationFrame(pending);
    pending = 0;
    for (const layer of layers) {
      layer.style.removeProperty('--depth');
      layer.style.removeProperty('--drawn');
      if (!reduce.matches) inView.observe(layer);
    }
    if (reduce.matches) return;
    window.addEventListener('scroll', queue, {passive:true});
    window.addEventListener('resize', queue);
  }
  reduce.addEventListener('change', syncMotion);
  syncMotion();


  // Рисунок держит место до загрузки первого кадра. Видимые сцены
  // идут по кругу, за границей окна сохраняют позицию до возвращения.
  const intro = document.querySelector('.welcome');
  const visible = new Set();
  const clips = new Map();

  function syncScene(scene) {
    let video = clips.get(scene);
    const still = reduce.matches || navigator.connection?.saveData;
    if (still || !visible.has(scene) || document.hidden || intro.open) {
      video?.pause();
      if (still) video?.classList.remove('is-playing');
      return;
    }
    if (!video) {
      video = document.createElement('video');
      video.defaultMuted = video.muted = true;
      video.loop = video.playsInline = true;
      video.disablePictureInPicture = true;
      video.setAttribute('aria-hidden', 'true');
      video.addEventListener('playing', () => {
        if (!video.paused && !reduce.matches) video.classList.add('is-playing');
      });
      video.addEventListener('error', () => video.classList.remove('is-playing'));
      video.src = 'assets/motion/' + scene.dataset.clip + '.mp4';
      scene.append(video);
      clips.set(scene, video);
    }
    if (video.paused && !video.error) {
      video.play().catch(error => {
        if (error.name !== 'AbortError') video.classList.remove('is-playing');
      });
    }
  }

  const scenes = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      syncScene(target);
    }
  });
  document.querySelectorAll('[data-clip]').forEach(scene => scenes.observe(scene));
  const refresh = () => visible.forEach(syncScene);
  intro.addEventListener('close', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  reduce.addEventListener('change', refresh);
  navigator.connection?.addEventListener('change', refresh);
})();
