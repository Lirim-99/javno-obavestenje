// A night building drawn as loose facade panels on a 2D canvas.
// Scrolling builds it, but some panels never get fitted and hang around it.
// Then it is lit, switched off, and finally the facade drops. The pointer is a lamp.
// With reduced motion the page is plain text over one still frame.
(() => {
  const canvas = document.getElementById('stage'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  // Seeded random, so the building is the same on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const small = innerWidth < 761; // fewer panels on phones
  const COLS = small ? 8 : 10, SIDE = small ? 5 : 6, ROWS = small ? 12 : 14, PH = 1.15, TOP = ROWS * PH;
  const panels = [];
  const add = (x, y, z, face) => {
    const a = rnd() * Math.PI * 2, r = 9 + rnd() * 15;
    // Unfinished area: a ragged bite out of the upper right corner
    const right = face === Math.PI / 2 ? 1 : face ? 0 : clamp(x / (COLS / 2));
    const never = y / TOP + right * .55 + (rnd() - .5) * .3 > 1.22;
    panels.push({
      never,
      x, y, z, face, blank: rnd() < .1, tall: rnd() < .22,
      ex: Math.cos(a) * r * 1.25, ey: TOP / 2 + Math.sin(a) * r * .75, ez: -10 + rnd() * 22,
      rx: (rnd() - .5) * 5, ry: (rnd() - .5) * 5, s: rnd(), lamp: rnd(), warm: rnd()
    });
  };
  for (let r = 0; r < ROWS; r++) {
    const y = (r + .5) * PH;
    for (let c = 0; c < COLS; c++) add(c - COLS / 2 + .5, y, SIDE / 2, 0);
    for (let c = 0; c < SIDE; c++) {
      add(COLS / 2, y, c - SIDE / 2 + .5, Math.PI / 2);
      add(-COLS / 2, y, c - SIDE / 2 + .5, -Math.PI / 2);
    }
  }

  // Timeline. at: section index + share of that section scrolled.
  // open: panels scattered, fall: facade dropped, lit: share of windows on
  const keys = [
    {at: 0,    yaw: .25,  dist: 27, open: 1,  fall: 0, lit: .6, free: 1},
    {at: .5,   yaw: 0,    dist: 30, open: .8, fall: 0, lit: .5, free: 1},
    {at: 1.12, yaw: -.55, dist: 31, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 1.8,  yaw: -.4,  dist: 30, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 2.1,  yaw: -.2,  dist: 28, open: 0,  fall: 0, lit: 1, free: 1},
    {at: 2.2,  yaw: -.1,  dist: 27, open: 0,  fall: 0, lit: 1, free: 1},
    {at: 2.36, yaw: .1,   dist: 25, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 2.85, yaw: .4,   dist: 28, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 3.1,  yaw: .55,  dist: 29, open: 0,  fall: 0, lit: .55, free: 1},
    {at: 3.2,  yaw: .6,   dist: 28, open: 0,  fall: 0, lit: .55, free: 1},
    {at: 3.36, yaw: .7,   dist: 26, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 4.15, yaw: .5,   dist: 28, open: 0,  fall: 0, lit: 0, free: 1},
    {at: 4.65, yaw: .15,  dist: 27, open: 0,  fall: 1, lit: 0, free: 1},
    {at: 5,    yaw: 0,    dist: 25, open: 0,  fall: 1, lit: 0, free: 1}
  ];
  const blend = (a, b, t) => {
    const o = {};
    for (const k in a) o[k] = mix(a[k], b[k], t);
    return o;
  };
  const stateAt = at => {
    let i = 1;
    while (i < keys.length - 1 && keys[i].at < at) i++;
    const a = keys[i - 1], b = keys[i];
    return blend(a, b, smooth(clamp((at - a.at) / (b.at - a.at))));
  };

  let W, H, dpr;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
  };

  const draw = (s, time, tilt, lamp) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const F = H * 1.1, midY = H * mix(.64, .5, s.open), camY = TOP / 2;
    const cy = Math.cos(s.yaw + tilt), sy = Math.sin(s.yaw + tilt);
    const project = (x, y, z) => {
      const X = x * cy + z * sy, Z = s.dist - (z * cy - x * sy);
      return [W / 2 + F * X / Z, midY - F * (y - camY) / Z, Z];
    };

    if (s.lit > .02 && s.open < .9) {
      const g = ctx.createRadialGradient(W / 2, midY, 0, W / 2, midY, H * .75);
      g.addColorStop(0, `rgba(255,190,80,${.17 * s.lit * (1 - s.open)})`);
      g.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    if (lamp && lamp.on > .01) {
      const g = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, H * .38);
      g.addColorStop(0, `rgba(255,205,110,${.2 * lamp.on})`);
      g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // Bare structure, visible where panels are missing
    if (s.open < .5) {
      ctx.strokeStyle = `rgba(150,156,164,${.6 * (1 - s.open * 2)})`;
      ctx.lineWidth = 1.5; ctx.beginPath();
      const w = COLS / 2 - .15, d = SIDE / 2 - .15;
      const line = (a, b) => { const p = project(...a), q = project(...b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      for (let r = 0; r <= ROWS; r++) {
        const y = r * PH;
        line([-w, y, d], [w, y, d]); line([w, y, d], [w, y, -d]); line([w, y, -d], [-w, y, -d]); line([-w, y, -d], [-w, y, d]);
      }
      for (const x of [-w, -w / 3, w / 3, w]) for (const z of [-d, d]) line([x, 0, z], [x, TOP, z]);
      ctx.stroke();
    }

    const list = [];
    for (const p of panels) {
      const o = p.never ? mix(.62, 1, s.open) * smooth(clamp(s.open * 1.5 + s.free)) : smooth(clamp(s.open * 1.5 - p.s * .5));
      const f = clamp(s.fall * 1.7 - (1 - p.y / TOP) * .45 - p.s * .25);
      if (f >= 1) continue;
      const out = Math.sin(p.face), front = Math.cos(p.face), push = f * 3;
      const bob = o * Math.sin(time * .0005 + p.s * 20) * .5;
      const x = mix(p.x, p.ex, o) + out * push;
      const y = mix(p.y, p.ey, o) + bob - f * f * 30;
      const z = mix(p.z, p.ez, o) + front * push;
      const ry = p.face + p.ry * (o + f * .4) + o * time * .00012 * (p.s - .5);
      const rx = p.rx * (o + f * .6);
      // Panel axes: u across, v up
      const u = [Math.cos(ry), 0, -Math.sin(ry)];
      const v = [Math.sin(rx) * Math.sin(ry), Math.cos(rx), Math.sin(rx) * Math.cos(ry)];
      const c = project(x, y, z);
      if (c[2] < 1.5) continue;
      const quad = (a, b0, b1) => [[-a, b0], [a, b0], [a, b1], [-a, b1]].map(([m, n]) =>
        project(x + u[0] * m + v[0] * n, y + v[1] * n, z + u[2] * m + v[2] * n));
      const body = quad(.485, -PH * .487, PH * .487);
      if (body.some(q => q[2] < .8)) continue;
      const area = (body[1][0] - body[0][0]) * (body[2][1] - body[0][1]) - (body[1][1] - body[0][1]) * (body[2][0] - body[0][0]);
      const loose = o > .02 || f > .02;
      if (!loose && area > 0) continue; // facing away
      const facing = Math.abs((u[0] * cy + u[2] * sy));
      list.push({p, z: c[2], body, facing, win: p.blank ? null : quad(p.tall ? .34 : .29, p.tall ? -PH * .4 : -PH * .24, PH * .32)});
    }
    list.sort((a, b) => b.z - a.z);
    const path = q => { ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); };
    for (const {p, body, facing, win} of list) {
      const glow = lamp ? lamp.on * Math.pow(clamp(1 - Math.hypot(body[0][0] - lamp.x, body[0][1] - lamp.y) / (H * .34)), 1.5) : 0;
      const k = .55 + .45 * facing + p.warm * .06 + glow * .75;
      ctx.fillStyle = `rgb(${66 * k | 0},${70 * k | 0},${77 * k | 0})`;
      path(body); ctx.fill();
      if (!win) continue;
      const on = Math.max(p.never ? 0 : clamp((s.lit * 1.12 - p.lamp) * 9), glow * .42);
      ctx.fillStyle = `rgb(${mix(17, 255, on) | 0},${mix(20, 186 + p.warm * 34, on) | 0},${mix(24, 66 + p.warm * 50, on) | 0})`;
      path(win); ctx.fill();
    }
  };

  size();
  if (still) {
    const once = () => { size(); draw({yaw: .25, dist: 27, open: 1, fall: 0, lit: .25, free: 1}, 0, 0); };
    once(); addEventListener('resize', once);
    return;
  }

  // Always open from the top, also after a refresh
  history.scrollRestoration = 'manual';
  root.classList.add('motion');
  scrollTo(0, 0);
  const hero = document.querySelector('.hero'), end = document.querySelector('.end');
  const scenes = [...document.querySelectorAll('.scene')];
  const phrases = scenes.map(sc => {
    const big = sc.querySelector('.big'), words = big.textContent.split(' ');
    big.textContent = '';
    return words.map((w, i) => {
      const el = document.createElement('i');
      el.textContent = w;
      big.append(...(i ? [' ', el] : [el]));
      return el;
    });
  });

  let marks = [];
  const measure = () => {
    size();
    marks = [hero, ...scenes, end].map(el => el.getBoundingClientRect().top + scrollY);
  };
  measure();
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);

  let aim = 0, tilt = 0, last = 0;
  const lamp = {x: innerWidth / 2, y: innerHeight / 2, tx: 0, ty: 0, on: 0, want: 0};
  addEventListener('pointermove', e => { 
    if (e.pointerType !== 'mouse') return;
    aim = (e.clientX / innerWidth - .5) * .22;
    lamp.tx = e.clientX; lamp.ty = e.clientY; lamp.want = 1;
  });
  root.addEventListener('pointerleave', () => { lamp.want = 0; });

  // Opening: the lit facade fills the screen, then bursts apart around the title
  const wall = {yaw: 0, dist: 7.6, open: 0, fall: 0, lit: .62, free: 0};
  let began = null, cur = null;

  // The page plays by itself. Scrolling or touching pauses it; it carries on
  // after a short rest. At the end it holds for reading, then starts over.
  const SPEED = .58, REST = 2000, START = 1700, HOLD = 6000; // screens per second, then ms
  let ended = false, touching = false, pos = null, wait = START;
  const rest = () => { wait = Math.max(wait, REST); pos = null; };
  addEventListener('wheel', rest, {passive: true});
  addEventListener('touchstart', () => { touching = true; rest(); }, {passive: true});
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { touching = false; rest(); }, {passive: true});
  addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) rest(); });
  const advance = dt => {
    if (touching) return;
    const atEnd = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    if (atEnd && !ended) wait = HOLD;
    ended = atEnd;
    if (wait > 0) { wait -= dt; return; }
    if (atEnd) {
      scrollTo({top: 0, behavior: 'instant'});
      began = cur = pos = null; ended = false; wait = START;
      return;
    }
    if (pos === null) pos = scrollY;
    if (Math.abs(scrollY - pos) > 4) return rest(); // moved by the scrollbar
    pos += innerHeight * SPEED * Math.min(dt, 100) / 1000;
    scrollTo({top: pos, behavior: 'instant'});
  };

  const frame = now => {
    const dt = Math.min(now - last, 500);
    last = now;
    advance(dt);
    if (began === null) began = now;
    const y = scrollY;
    const ease = ms => 1 - Math.exp(-dt / ms); // same speed at any frame rate
    let i = marks.length - 2;
    while (i > 0 && marks[i] > y) i--;
    const at = i + clamp((y - marks[i]) / (marks[i + 1] - marks[i]));
    cur = cur === null ? at : Math.abs(at - cur) < .0005 ? at : mix(cur, at, ease(95));

    let s = stateAt(cur);
    const t = clamp((now - began - 350) / 1700);
    if (t < 1) s = blend(wall, s, 1 - Math.pow(1 - t, 3));
    tilt += (aim - tilt) * ease(260);
    lamp.x = mix(lamp.x, lamp.tx, ease(90)); lamp.y = mix(lamp.y, lamp.ty, ease(90));
    lamp.on = mix(lamp.on, lamp.want, ease(300));
    if (y < marks[marks.length - 1]) draw(s, now, tilt, lamp);

    phrases.forEach((words, n) => {
      const top = marks[n + 1], q = (y - top) / (marks[n + 2] - top - innerHeight);
      const from = n ? .42 : -.12;
      words.forEach((el, w) => {
        const k = clamp((q - from - w * .045) / .14), e = 1 - Math.pow(1 - k, 3);
        el.style.opacity = e;
        el.style.transform = k === 1 ? 'none' : `translateY(${(1 - e) * 90}%) rotate(${(1 - e) * 7}deg)`;
      });
    });
    requestAnimationFrame(frame);
  };
  draw(wall, 0, 0);
  requestAnimationFrame(frame);
})();
