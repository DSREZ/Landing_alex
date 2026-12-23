// Сцены в преимуществах. Координаты суставов — в квадрате 600 × 600,
// с теми же пропорциями и полями, что у исходных картинок object-fit: contain.
(() => {
  const canHover = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const arc = Math.PI * 2;
  const wave = (seconds, cycle) => (1 - Math.cos(seconds * arc / cycle)) / 2;

  function stage(image) {
    const canvas = document.createElement('canvas');
    const size = Math.max(600, Math.min(1200, Math.round(image.width * devicePixelRatio * 1.25)));
    const scale = size / 600;
    canvas.width = canvas.height = size;
    const out = canvas.getContext('2d');
    if (!out) return null;
    out.scale(scale, scale);
    const original = canvas.cloneNode();
    const source = original.getContext('2d');
    const fit = size / Math.max(image.naturalWidth, image.naturalHeight);
    const w = image.naturalWidth * fit, h = image.naturalHeight * fit;
    source.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);

    // Подвижные детали отделяем один раз при наведении. Статичные остаются на фоне.
    const still = canvas.cloneNode();
    const base = still.getContext('2d');
    base.drawImage(original, 0, 0);
    base.scale(scale, scale);
    function part(contour, x, y, pivotX, pivotY) {
      const path = new Path2D(contour);
      const layer = document.createElement('canvas');
      layer.width = Math.ceil(x * scale);
      layer.height = Math.ceil(y * scale);
      const ctx = layer.getContext('2d');
      ctx.scale(scale, scale);
      ctx.clip(path);
      ctx.drawImage(original, 0, 0, 600, 600);
      return (degrees = 0, dx = 0, dy = 0, opacity = 1) => {
        out.save();
        out.translate(pivotX + dx, pivotY + dy);
        out.rotate(degrees * arc / 360);
        out.globalAlpha = opacity;
        out.drawImage(layer, -pivotX, -pivotY, layer.width / scale, layer.height / scale);
        out.restore();
      };
    }
    function remove(contour) {
      base.save();
      base.clip(new Path2D(contour));
      base.clearRect(0, 0, 600, 600);
      base.restore();
    }
    // Продлеваем фактуру бумаги и ткани под сгибами рукавов.
    function patch(contour, dx, dy) {
      base.save();
      base.clip(new Path2D(contour));
      base.drawImage(original, dx, dy, 600, 600);
      base.restore();
    }

    const sheet = image.closest('.fan-sheet');
    const setup = Object.entries(scenes).find(([name]) => sheet.classList.contains(name));
    if (!setup) return null;
    const paint = setup[1]({part, remove, patch});
    return {canvas, frame(t) {
      out.clearRect(0, 0, 600, 600);
      out.drawImage(still, 0, 0, 600, 600);
      paint(t);
    }};
  }

  const scenes = {
    'fan-sketch'({part, remove, patch}) {
      const head = part('M152 64 H330 V219 H220 L210 191 L200 182 L197 174 L161 147Z', 330, 220, 210, 197);
      const steam = part('M405 177 H457 V224 L425 227 L404 225Z', 460, 231, 428, 227);
      const arm = part('M171 277 Q206 256 244 270 L270 261 Q269 246 277 252 L290 262 Q305 265 306 280 L299 283 L313 301 L310 304 L295 290 Q290 305 262 306 L244 309 L205 315 L174 312Z', 316, 316, 177, 292);
      remove('M159 63 H332 V221 H231 L218 195 L203 183 L186 154 L161 147Z');
      remove('M400 176 H460 V225 L424 227 L401 226Z');
      patch('M236 266 L268 260 L268 249 L280 249 L289 260 L300 266 L307 274 L237 275Z', 31, 3);
      patch('M210 286 H257 L253 311 H205Z', 37, 0);
      patch('M258 275 H307 L314 297 L310 305 H250Z', -64, -2);
      return t => {
        const line = wave(t, 1.65), stroke = Math.sin(arc * t / .55);
        head(5 * wave(t, 3.3));
        steam(8 * Math.sin(t * 3), 0, -10 * wave(t, 2.6), 1 - .47 * wave(t, 2.6));
        arm(-2.4 * line + .65 * stroke, 23 * line + 2.5 * stroke, 2.5 * line);
      };
    },

    'fan-cat'({part, remove}) {
      const body = part('M160 257 L174 226 Q218 218 244 194 C300 145 354 151 420 192 Q481 192 508 251 L460 226 L380 253 L290 262 L176 288Z', 520, 320, 168, 294);
      const ear = part('M97 251 Q107 220 127 204 Q134 196 145 204 Q168 220 172 259 L133 250Z', 179, 270, 134, 248);
      const tail = part('M213 463 L222 435 C237 394 287 402 323 420 Q396 424 479 355 L488 379 L465 458 L411 496 H212Z', 491, 500, 462, 420);
      remove('M108 225 L129 197 L144 197 L155 214 L145 225Z');
      remove('M211 443 L242 423 L300 426 L382 424 L462 383 L462 473 L334 491 L215 490Z');
      return t => {
        const breath = wave(t, 3.6), flick = wave(t, 2.4);
        body(-1.95 * breath);
        ear(7 * Math.pow(wave(t, 2.4), 6));
        tail(3.8 * flick);
      };
    },

    'fan-rest'({part, remove, patch}) {
      const head = part('M100 23 H296 V154 L229 159 L218 172 L176 159 L134 170 L110 149Z', 302, 178, 207, 166);
      const cup = part('M213 236 L222 206 Q237 193 252 197 L256 184 L276 181 Q274 164 290 153 L294 94 L343 94 L341 164 L292 179 L307 185 L308 199 L321 200 L334 233 L317 243 L311 250 L289 249 L287 243 L259 241 Q244 259 213 236Z', 346, 268, 252, 268);
      const foot = part('M257 515 L312 482 L334 508 L370 519 L366 580 H245Z', 376, 586, 288, 496);
      remove('M101 22 H297 V155 L229 158 L216 163 L166 157 H107Z');
      remove('M269 184 L280 163 L291 94 H351 V208 L324 237 L317 235 L283 228 L270 215 H242 L240 196Z');
      patch('M218 232 L260 229 L258 250 L246 250 L219 243Z', 0, -11);
      patch('M285 236 L316 229 L317 246 L292 249Z', -1, -11);
      remove('M266 514 L309 489 L339 512 L365 525 V584 H255Z');
      return t => {
        const lift = wave(t, 3.4);
        head(4.8 * lift);
        cup(-1 * lift, -4 * lift, -9 * lift);
        foot(7 * wave(t, 1.7));
      };
    },

    'fan-drawing'({part, remove}) {
      const head = part('M192 0 H402 V102 L323 105 L314 116 L283 115 L251 103 L236 114 L221 109 L205 96 L192 94Z', 410, 126, 280, 112);
      const heel = part('M253 376 L313 353 L363 328 L460 307 V446 H287 L285 420 L264 412Z', 469, 450, 272, 394);
      remove('M194 0 H407 V102 L311 104 L294 108 L267 104 L249 103 L236 111 L219 106 L196 89Z');
      remove('M287 381 L312 360 L354 329 L465 304 V446 H289Z');
      return t => {
        const show = wave(t, 2.8);
        head(-5 * show);
        heel(-13 * Math.pow(wave(t, 2.8), 1.25));
      };
    }
  };

  let active = null, animation = 0;
  function stop() {
    if (!active) return;
    cancelAnimationFrame(animation);
    active.querySelector('canvas')?.remove();
    active.classList.remove('is-hovered');
    active = null;
  }
  function start(event) {
    if (!canHover.matches || event.pointerType === 'touch' || event.buttons) return;
    const sheet = event.currentTarget;
    if (sheet === active) return;
    stop();
    active = sheet;
    sheet.classList.add('is-hovered');
    const image = sheet.querySelector('.fan-scene img');
    if (reduce.matches || !image.complete || !image.naturalWidth) return;
    const animationStage = stage(image);
    if (!animationStage) return;
    const begin = performance.now();
    image.before(animationStage.canvas);
    function run(now) {
      animationStage.frame((now - begin) / 1000);
      animation = requestAnimationFrame(run);
    }
    run(begin);
  }
  for (const sheet of document.querySelectorAll('.fan-sheet')) {
    sheet.addEventListener('pointerenter', start);
    sheet.addEventListener('pointerleave', () => {if (active === sheet) stop()});
    sheet.addEventListener('pointercancel', stop);
  }
  document.addEventListener('visibilitychange', stop);
  window.addEventListener('blur', stop);
  window.addEventListener('pagehide', stop);
  canHover.addEventListener('change', stop);
  reduce.addEventListener('change', stop);
})();
