/* Screen tracking and the two live drawings. No libraries. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  // Reveal each screen as it arrives and mark it in the pager.
  const links = document.querySelectorAll('.pager a');
  const screens = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      target.classList.toggle('current', isIntersecting);
      if (!isIntersecting) continue;
      target.classList.add('seen');
      links.forEach(link => {
        if (link.hash === `#${target.id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.panel').forEach(panel => screens.observe(panel));

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Milliseconds between frames: 30 a second on phones to spare the battery, 60 elsewhere (even on faster screens).
  const gap = matchMedia('(pointer: coarse)').matches ? 30 : 15;
  const AQUA = '76,233,213';
  const ORANGE = '255,180,107';
  const rgba = (colour, alpha) => `rgba(${colour},${alpha})`;
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function box(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Today's chips: a few pieces of data make round trips between memory and processor.
  function electric(ctx, w, h, t, pointer, cache) {
    const memW = w * .17, coreS = Math.min(w * .3, h * .72);
    const left = 2 + memW, right = w - 2 - coreS;
    const top = (h - coreS) / 2;

    if (!cache.heat) {
      cache.heat = ctx.createRadialGradient((left + right) / 2, h / 2, 0, (left + right) / 2, h / 2, (right - left) * .7);
      cache.heat.addColorStop(0, rgba(ORANGE, .18));
      cache.heat.addColorStop(1, rgba(ORANGE, 0));
    }
    ctx.globalAlpha = .72 + .28 * Math.sin(t * 2.2);
    ctx.fillStyle = cache.heat;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    box(ctx, 2, top, memW, coreS, 8, '#152630', 'rgba(172,190,198,.7)');
    const rows = 6, rowH = (coreS - 16) / rows;
    const reading = Math.floor(t * 1.3) % rows;
    for (let i = 0; i < rows; i++) {
      box(ctx, 10, top + 8 + i * rowH + 2, memW - 16, rowH - 4, 2, rgba(ORANGE, i === reading ? .85 : .2));
    }

    box(ctx, right, top, coreS, coreS, 10, '#152630', 'rgba(172,190,198,.7)');
    const cell = (coreS - 24) / 3;
    const working = Math.floor(t * 1.7) % 9;
    for (let i = 0; i < 9; i++) {
      box(ctx, right + 10 + (i % 3) * (cell + 2), top + 10 + Math.floor(i / 3) * (cell + 2), cell, cell, 3, rgba(ORANGE, i === working ? .85 : .14));
    }

    for (let lane = 0; lane < 3; lane++) {
      const y = top + coreS * (.22 + lane * .28);
      ctx.strokeStyle = rgba(ORANGE, .18);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();

      // One piece per lane, going out and then coming back.
      const trip = (t * (.34 + lane * .05) + lane * .37) % 1;
      const out = trip < .5;
      const x = mix(left, right - 9, ease(out ? trip * 2 : 2 - trip * 2));
      const tail = out ? -1 : 1;
      const trail = ctx.createLinearGradient(x + 4, 0, x + 4 + tail * 46, 0);
      trail.addColorStop(0, rgba(ORANGE, .8));
      trail.addColorStop(1, rgba(ORANGE, 0));
      ctx.fillStyle = trail;
      ctx.fillRect(Math.max(left, Math.min(x + 4, x + 4 + tail * 46)), y - 2, Math.min(46, out ? x - left + 4 : right - x - 4), 4);
      box(ctx, x, y - 5, 10, 10, 3, '#ffd2a3');
    }
  }

  // Compulight: many streams of light cross the chip together and mix inside it.
  function light(ctx, w, h, t, pointer, cache) {
    const n = Math.max(11, Math.min(21, Math.round(h / 11))) | 1;
    const x0 = w * .3, x1 = w * .7;
    const edge = i => 8 + i * (h - 16) / (n - 1);
    const port = i => h / 2 + (edge(i) - h / 2) * .7;
    const to = i => (i * 8 + 3) % n;
    const yAt = (i, x) => {
      let y = x < x0 ? mix(edge(i), port(i), ease(x / x0))
        : x < x1 ? mix(port(i), port(to(i)), ease((x - x0) / (x1 - x0)))
        : mix(port(to(i)), edge(to(i)), ease((x - x1) / (w - x1)));
      if (pointer) {
        const near = Math.exp(-(((x - pointer.x) / 55) ** 2) - ((y - pointer.y) / 45) ** 2);
        y += (pointer.y - y) * near * .65;
      }
      return y;
    };
    // Adds one stretch of stream i to a path, so many stretches can be painted in one go.
    const add = (path, i, from, upto) => {
      path.moveTo(from, yAt(i, from));
      for (let x = from + 7; x < upto; x += 7) path.lineTo(x, yAt(i, x));
      path.lineTo(upto, yAt(i, upto));
    };
    const chipTop = port(0) - 12, chipH = port(n - 1) - port(0) + 24;

    // The chip body and the faint rails only move when the pointer does, so draw them once and reuse them.
    const still = target => {
      box(target, x0, chipTop, x1 - x0, chipH, 14, '#152630');
      const rails = new Path2D();
      for (let i = 0; i < n; i++) add(rails, i, 0, w);
      target.globalCompositeOperation = 'lighter';
      target.strokeStyle = rgba(AQUA, .17);
      target.lineWidth = 1;
      target.stroke(rails);
      target.globalCompositeOperation = 'source-over';
    };
    if (pointer) {
      still(ctx);
    } else {
      if (!cache.layer) {
        cache.layer = document.createElement('canvas');
        cache.layer.width = ctx.canvas.width;
        cache.layer.height = ctx.canvas.height;
        const layer = cache.layer.getContext('2d');
        layer.setTransform(ctx.getTransform());
        still(layer);
      }
      ctx.drawImage(cache.layer, 0, 0, w, h);
    }

    const glow = new Path2D(), core = new Path2D();
    const length = w * .13;
    for (let wave = 0; wave < 3; wave++) {
      for (let i = 0; i < n; i++) {
        const head = ((t * .42 + wave / 3 + Math.sin(i * 1.7) * .025) % 1) * (w + length);
        const from = Math.max(0, head - length), upto = Math.min(w, head);
        if (upto <= from) continue;
        add(glow, i, from, upto);
        add(core, i, Math.max(from, upto - length * .6), upto);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(AQUA, .14);
    ctx.lineWidth = 7;
    ctx.stroke(glow);
    ctx.strokeStyle = rgba(AQUA, .85);
    ctx.lineWidth = 1.8;
    ctx.stroke(core);
    ctx.globalCompositeOperation = 'source-over';
    box(ctx, x0, chipTop, x1 - x0, chipH, 14, rgba(AQUA, .05), 'rgba(172,190,198,.8)');
  }

  document.querySelectorAll('canvas[data-flow]').forEach(canvas => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const paint = canvas.dataset.flow === 'light' ? light : electric;
    let w = 0, h = 0, frame = 0, drawn = 0, visible = false, pointer = null, cache = {};

    const draw = seconds => {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      paint(ctx, w, h, seconds, pointer, cache);
    };
    const tick = now => {
      if (now - drawn > gap) {
        draw(now / 1000);
        drawn = now;
      }
      frame = visible ? requestAnimationFrame(tick) : 0;
    };

    new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      cache = {};
      draw(2.4);
    }).observe(canvas);

    if (still) return;
    // Animate only while on screen.
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    }).observe(canvas);
    // The light bends towards the visitor's pointer or finger.
    canvas.addEventListener('pointermove', event => {
      const bounds = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    });
    for (const type of ['pointerleave', 'pointercancel', 'pointerup']) {
      canvas.addEventListener(type, () => { pointer = null; });
    }
  });
})();
