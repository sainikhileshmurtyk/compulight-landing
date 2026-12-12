/* Screen tracking and the two live drawings. No libraries. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  // Reveal each screen as it arrives and mark it in the pager.
  const pager_links = document.querySelectorAll('.pager a');
  const screen_observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      target.classList.toggle('current', isIntersecting);
      if (!isIntersecting) continue;
      target.classList.add('seen');
      pager_links.forEach(link => {
        if (link.hash === `#${target.id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.panel').forEach(panel => screen_observer.observe(panel));

  const reduce_motion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Milliseconds between frames: 30 a second on phones to spare the battery, 60 elsewhere (even on faster screens).
  const frame_gap_ms = matchMedia('(pointer: coarse)').matches ? 30 : 15;
  const aqua = '76,233,213';
  const orange = '255,180,107';
  const rgba = (colour, alpha) => `rgba(${colour},${alpha})`;
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function draw_box(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Today's chips: a few pieces of data make round trips between memory and processor.
  function draw_electric(ctx, w, h, t, cache) {
    const memory_width = w * .17, core_size = Math.min(w * .3, h * .72);
    const left = 2 + memory_width, right = w - 2 - core_size;
    const top = (h - core_size) / 2;

    if (!cache.heat) {
      cache.heat = ctx.createRadialGradient((left + right) / 2, h / 2, 0, (left + right) / 2, h / 2, (right - left) * .7);
      cache.heat.addColorStop(0, rgba(orange, .18));
      cache.heat.addColorStop(1, rgba(orange, 0));
    }
    ctx.globalAlpha = .72 + .28 * Math.sin(t * 2.2);
    ctx.fillStyle = cache.heat;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    draw_box(ctx, 2, top, memory_width, core_size, 8, '#152630', 'rgba(172,190,198,.7)');
    const rows = 6, row_height = (core_size - 16) / rows;
    const reading = Math.floor(t * 1.3) % rows;
    for (let i = 0; i < rows; i++) {
      draw_box(ctx, 10, top + 8 + i * row_height + 2, memory_width - 16, row_height - 4, 2, rgba(orange, i === reading ? .85 : .2));
    }

    draw_box(ctx, right, top, core_size, core_size, 10, '#152630', 'rgba(172,190,198,.7)');
    const cell = (core_size - 24) / 3;
    const working = Math.floor(t * 1.7) % 9;
    for (let i = 0; i < 9; i++) {
      draw_box(ctx, right + 10 + (i % 3) * (cell + 2), top + 10 + Math.floor(i / 3) * (cell + 2), cell, cell, 3, rgba(orange, i === working ? .85 : .14));
    }

    for (let lane = 0; lane < 3; lane++) {
      const y = top + core_size * (.22 + lane * .28);
      ctx.strokeStyle = rgba(orange, .18);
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
      trail.addColorStop(0, rgba(orange, .8));
      trail.addColorStop(1, rgba(orange, 0));
      ctx.fillStyle = trail;
      ctx.fillRect(Math.max(left, Math.min(x + 4, x + 4 + tail * 46)), y - 2, Math.min(46, out ? x - left + 4 : right - x - 4), 4);
      draw_box(ctx, x, y - 5, 10, 10, 3, '#ffd2a3');
    }
  }

  // Compulight: many streams of light cross the chip together and mix inside it.
  function draw_light(ctx, w, h, t, cache, pointer) {
    const stream_count = Math.max(11, Math.min(21, Math.round(h / 11))) | 1;
    const chip_left = w * .3, chip_right = w * .7;
    const edge = i => 8 + i * (h - 16) / (stream_count - 1);
    const port = i => h / 2 + (edge(i) - h / 2) * .7;
    const exit_of = i => (i * 8 + 3) % stream_count;
    const stream_y = (i, x) => {
      let y = x < chip_left ? mix(edge(i), port(i), ease(x / chip_left))
        : x < chip_right ? mix(port(i), port(exit_of(i)), ease((x - chip_left) / (chip_right - chip_left)))
        : mix(port(exit_of(i)), edge(exit_of(i)), ease((x - chip_right) / (w - chip_right)));
      if (pointer) {
        const near = Math.exp(-(((x - pointer.x) / 55) ** 2) - ((y - pointer.y) / 45) ** 2);
        y += (pointer.y - y) * near * .65;
      }
      return y;
    };
    // Adds one stretch of stream i to a path, so many stretches can be painted in one go.
    const add_stretch = (path, i, from, to) => {
      path.moveTo(from, stream_y(i, from));
      for (let x = from + 7; x < to; x += 7) path.lineTo(x, stream_y(i, x));
      path.lineTo(to, stream_y(i, to));
    };
    const chip_top = port(0) - 12, chip_height = port(stream_count - 1) - port(0) + 24;

    // The chip body and the faint rails only move when the pointer does, so draw them once and reuse them.
    const draw_chip_and_rails = target => {
      draw_box(target, chip_left, chip_top, chip_right - chip_left, chip_height, 14, '#152630');
      const rails = new Path2D();
      for (let i = 0; i < stream_count; i++) add_stretch(rails, i, 0, w);
      target.globalCompositeOperation = 'lighter';
      target.strokeStyle = rgba(aqua, .17);
      target.lineWidth = 1;
      target.stroke(rails);
      target.globalCompositeOperation = 'source-over';
    };
    if (pointer) {
      draw_chip_and_rails(ctx);
    } else {
      if (!cache.layer) {
        cache.layer = document.createElement('canvas');
        cache.layer.width = ctx.canvas.width;
        cache.layer.height = ctx.canvas.height;
        const layer = cache.layer.getContext('2d');
        layer.setTransform(ctx.getTransform());
        draw_chip_and_rails(layer);
      }
      ctx.drawImage(cache.layer, 0, 0, w, h);
    }

    const glow = new Path2D(), core = new Path2D();
    const length = w * .13;
    for (let wave = 0; wave < 3; wave++) {
      for (let i = 0; i < stream_count; i++) {
        const head = ((t * .42 + wave / 3 + Math.sin(i * 1.7) * .025) % 1) * (w + length);
        const from = Math.max(0, head - length), to = Math.min(w, head);
        if (to <= from) continue;
        add_stretch(glow, i, from, to);
        add_stretch(core, i, Math.max(from, to - length * .6), to);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(aqua, .14);
    ctx.lineWidth = 7;
    ctx.stroke(glow);
    ctx.strokeStyle = rgba(aqua, .85);
    ctx.lineWidth = 1.8;
    ctx.stroke(core);
    ctx.globalCompositeOperation = 'source-over';
    draw_box(ctx, chip_left, chip_top, chip_right - chip_left, chip_height, 14, rgba(aqua, .05), 'rgba(172,190,198,.8)');
  }

  document.querySelectorAll('canvas[data-flow]').forEach(canvas => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const paint = canvas.dataset.flow === 'light' ? draw_light : draw_electric;
    let w = 0, h = 0, frame = 0, last_draw = 0, visible = false, pointer = null, cache = {};

    const draw = seconds => {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      paint(ctx, w, h, seconds, cache, pointer);
    };
    const tick = now => {
      if (now - last_draw > frame_gap_ms) {
        draw(now / 1000);
        last_draw = now;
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

    if (reduce_motion) return;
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
