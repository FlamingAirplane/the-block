/* Page behaviour: scroll walk, step-inside viewer, controls, fallbacks. */
(function () {
  'use strict';
  const sites = window.BLOCK_SITES, NEXT = window.BLOCK_NEXT;
  const STOPS = sites.length + 1; /* the seven shops, then the empty one */
  const $ = (s, el) => (el || document).querySelector(s);
  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'class') n.className = attrs[k];
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    n.append(...kids.filter(x => x !== null && x !== undefined));
    return n;
  };
  const params = new URLSearchParams(location.search);
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let still = reducedQuery.matches || params.has('still');
  const isPortrait = () => window.innerHeight > window.innerWidth;

  /* ---------- content ---------- */
  const stops = $('#stops'), dots = $('#dots'), grid = $('#grid'), hits = $('#hits');
  const sections = [], cards = [], hitButtons = [], dotLinks = [];
  /* icons: Lucide (ISC), see licenses/ */
  const ICONS = {
    'arrow-right': '<path d="M5 12h14" /><path d="m12 5 7 7-7 7" />',
    'external-link': '<path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />',
    'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1" /><rect width="7" height="7" x="14" y="3" rx="1" /><rect width="7" height="7" x="14" y="14" rx="1" /><rect width="7" height="7" x="3" y="14" rx="1" />',
    'play': '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />',
    'pause': '<rect x="14" y="3" width="5" height="18" rx="1" /><rect x="5" y="3" width="5" height="18" rx="1" />',
    'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /><path d="M16 9a5 5 0 0 1 0 6" /><path d="M19.364 18.364a9 9 0 0 0 0-12.728" />',
    'volume-x': '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z" /><path d="m16.5 14.5 5-5" /><path d="m16.5 9.5 5 5" />',
    'x': '<path d="M18 6 6 18" /><path d="m6 6 12 12" />',
    'chevron-left': '<path d="m15 18-6-6 6-6" />',
    'chevron-right': '<path d="m9 18 6-6-6-6" />',
    'monitor': '<rect width="20" height="14" x="2" y="3" rx="2" /><line x1="8" x2="16" y1="21" y2="21" /><line x1="12" x2="12" y1="17" y2="21" />',
    'smartphone': '<rect x="6" y="2" width="12" height="20" rx="2" ry="2" /><path d="M12 18h.01" />',
  };
  const icon = name => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ico'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.innerHTML = ICONS[name];
    return svg;
  };
  const label = (node, text, name) => node.replaceChildren(icon(name), document.createTextNode(text));

  sites.forEach((s, i) => {
    const card = el('article', { class: 'card', style: `--neon:${s.neon}` },
      el('p', { class: 'where' }, `${i + 1} of ${sites.length} · ${s.kind}`),
      el('h2', { id: `h-${s.id}` }, s.name),
      el('p', { class: 'place' }, s.place),
      el('p', { class: 'blurb' }, s.blurb),
      el('p', { class: 'concept' }, `Concept demo · ${s.size.toLowerCase()}`),
      el('img', { class: 'shot', 'data-d': `shots/${s.id}-d.webp`, 'data-p': `shots/${s.id}-p.webp`, alt: `Screenshot of the ${s.name} concept demo`, loading: 'lazy' }),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn primary', onclick: e => openViewer(i, e.currentTarget) }, 'Step inside', icon('arrow-right')),
        el('a', { class: 'btn', href: s.href, target: '_blank', rel: 'noopener' }, 'New tab', icon('external-link'), el('span', { class: 'sr' }, `: ${s.name}`))
      )
    );
    const sec = el('section', { class: 'stop', id: s.id, 'aria-labelledby': `h-${s.id}` }, el('div', { class: 'pin' }, card));
    stops.append(sec); sections.push(sec); cards.push(card);

    const hit = el('button', { type: 'button', class: 'hit', tabindex: '-1', 'aria-hidden': 'true', onclick: e => {
      if (e.detail && propAt(e.clientX, e.clientY) >= 0) return; /* the object under the finger wins */
      if (current === i + 1) openViewer(i, card.querySelector('button')); else goTo(i + 1);
    } }, el('span', {}, s.name));
    hit.addEventListener('pointerenter', () => hover = i);
    hit.addEventListener('mousedown', e => e.preventDefault()); /* hidden from screen readers, so never take focus */
    hit.addEventListener('pointerleave', () => hover = -1);
    hits.append(hit); hitButtons.push(hit);

    const dot = el('a', { href: `#${s.id}`, style: `--neon:${s.neon}`, onclick: e => { e.preventDefault(); goTo(i + 1); } }, el('span', {}, s.name));
    dots.append(dot); dotLinks.push(dot);

    grid.append(el('li', { style: `--neon:${s.neon}` },
      el('button', { type: 'button', class: 'thumb', 'aria-label': `Step inside ${s.name}`, onclick: e => openViewer(i, e.currentTarget) },
        el('img', { src: `shots/${s.id}-d.webp`, alt: '', loading: 'lazy' })),
      el('h3', {}, s.name),
      el('p', {}, `${s.kind} · ${s.place}`),
      el('p', { class: 'concept' }, `Concept demo · ${s.size.toLowerCase()}`),
      el('a', { href: s.href, target: '_blank', rel: 'noopener' }, 'Open in a new tab', el('span', { class: 'sr' }, `: ${s.name}`))
    ));

    /* no-3D first screen: all seven windows at once */
    $('#strip').append(el('li', { style: `--neon:${s.neon}` },
      el('button', { type: 'button', onclick: e => openViewer(i, e.currentTarget) },
        el('img', { 'data-d': `shots/${s.id}-d.webp`, 'data-p': `shots/${s.id}-p.webp`, alt: '' }),
        el('span', {}, s.sign === 'JAY’S' ? 'Jay’s' : s.sign === 'UNLIMITED AUTO' ? 'Unlimited Auto' : s.sign))));
  });

  /* the last stop: the empty shop */
  {
    const n = sites.length, sec = $('#next');
    sections.push(sec); cards.push($('.card', sec));
    const hit = el('button', { type: 'button', class: 'hit', tabindex: '-1', 'aria-hidden': 'true', onclick: e => {
      if (e.detail && propAt(e.clientX, e.clientY) >= 0) return;
      if (current === STOPS) $('#want').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); else goTo(STOPS);
    } }, el('span', {}, NEXT.name));
    hit.addEventListener('pointerenter', () => hover = n);
    hit.addEventListener('mousedown', e => e.preventDefault());
    hit.addEventListener('pointerleave', () => hover = -1);
    hits.append(hit); hitButtons.push(hit);
    const dot = el('a', { href: '#next', style: `--neon:${NEXT.neon}`, onclick: e => { e.preventDefault(); goTo(STOPS); } }, el('span', {}, NEXT.name));
    dots.append(dot); dotLinks.push(dot);
  }

  /* ---------- viewer ---------- */
  const viewer = $('#viewer'), frame = $('#frame'), stage = $('#stage'), vName = $('#v-name'), vNote = $('#v-note'), vTab = $('#v-tab'), ghost = $('#ghost');
  let vIndex = 0, vOpener = null;
  function setDevice(d) {
    stage.dataset.device = d;
    $('#v-desk').setAttribute('aria-pressed', String(d === 'desktop'));
    $('#v-phone').setAttribute('aria-pressed', String(d === 'phone'));
    fitFrame();
  }
  function fitFrame() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w) return;
    if (stage.dataset.device === 'phone') {
      const fw = 390, fh = Math.min(844, Math.max(560, h - 24)), k = Math.min(1, (h - 24) / fh, (w - 16) / fw);
      frame.style.cssText = `width:${fw}px;height:${fh}px;transform:translate(-50%,-50%) scale(${k})`;
    } else {
      const fw = isPortrait() ? Math.max(w, 390) : Math.max(1200, w), k = w / fw;
      frame.style.cssText = `width:${fw}px;height:${h / k}px;transform:translate(-50%,-50%) scale(${k})`;
    }
  }
  // the title can wrap after it is filled, which changes the stage height; refit so the DRAFT banner is never cut off
  if (window.ResizeObserver) new ResizeObserver(() => { if (viewer.open) fitFrame(); }).observe(stage);
  function load(i) {
    vIndex = (i + sites.length) % sites.length;
    const s = sites[vIndex];
    viewer.style.setProperty('--neon', s.neon);
    vName.textContent = s.name;
    vNote.textContent = isPortrait() ? 'Concept demo · not affiliated with the business' : 'Concept demo · not commissioned by or affiliated with the business';
    vTab.href = s.href;
    frame.classList.remove('ready');
    frame.title = `${s.name} concept demo`;
    frame.src = s.href;
  }
  frame.addEventListener('load', () => {
    frame.classList.add('ready'); ghost.hidden = true;
    try { frame.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); }); } catch (e) { /* opened from a folder: the Close button still works */ }
  });
  function openViewer(i, opener) {
    vOpener = opener || document.activeElement;
    if (!still && scene) {
      const r = rects[i];
      const ox = r ? (r.x + r.w / 2) / Math.max(1, size[0]) : 0.5;
      const oy = r ? 1 - (r.y + r.h / 2) / Math.max(1, size[1]) : 0.5;
      wavePos = [ox, oy]; waveT = 0; waveOn = true;
      spawnBurst(ox * (size[0] || window.innerWidth), (1 - oy) * (size[1] || window.innerHeight), i, 16);
    }
    viewer.showModal();
    document.documentElement.classList.add('viewing');
    setDevice(isPortrait() ? 'phone' : 'desktop');
    if (isPortrait()) stage.dataset.device = 'desktop', fitFrame(), $('#v-phone').setAttribute('aria-pressed', 'true'), $('#v-desk').setAttribute('aria-pressed', 'false');
    load(i);
    $('#v-close').focus();
    const rect = rects[i];
    if (!still && rect && rect.w > 40) {
      /* the window you clicked grows into the full screen */
      ghost.src = `shots/${sites[vIndex].id}-${isPortrait() ? 'p' : 'd'}.webp`;
      ghost.hidden = false;
      const to = stage.getBoundingClientRect();
      ghost.animate([
        { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px', borderRadius: '2px' },
        { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px', borderRadius: '0px' }
      ], { duration: 620, easing: 'cubic-bezier(.7,0,.15,1)', fill: 'both' });
      viewer.animate([{ backgroundColor: 'rgba(10,7,16,0)' }, { backgroundColor: 'rgba(10,7,16,1)' }], { duration: 500, fill: 'both' });
      $('.v-bar').animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], { duration: 500, delay: 260, fill: 'both', easing: 'ease-out' });
    } else ghost.hidden = true;
  }
  function closeViewer() { viewer.close(); }
  viewer.addEventListener('close', () => {
    frame.src = 'about:blank'; ghost.hidden = true;
    ghost.getAnimations().forEach(a => a.cancel());
    document.documentElement.classList.remove('viewing');
    if (vOpener && vOpener.focus) vOpener.focus({ preventScroll: true });
    dirty = true;
  });
  $('#v-close').addEventListener('click', closeViewer);
  $('#v-want').addEventListener('click', () => { vOpener = null; closeViewer(); goTo(STOPS); });
  $('#v-prev').addEventListener('click', () => load(vIndex - 1));
  $('#v-next').addEventListener('click', () => load(vIndex + 1));
  $('#v-desk').addEventListener('click', () => setDevice('desktop'));
  $('#v-phone').addEventListener('click', () => {
    if (isPortrait()) { stage.dataset.device = 'desktop'; fitFrame(); $('#v-phone').setAttribute('aria-pressed', 'true'); $('#v-desk').setAttribute('aria-pressed', 'false'); }
    else setDevice('phone');
  });
  if (isPortrait()) $('#v-desk').hidden = $('#v-phone').hidden = true;

  /* ---------- sound (off until asked) ---------- */
  let audio = null;
  const soundBtn = $('#sound');
  soundBtn.addEventListener('click', () => {
    const on = soundBtn.getAttribute('aria-pressed') !== 'true';
    soundBtn.setAttribute('aria-pressed', String(on));
    label(soundBtn, on ? 'Sound on' : 'Sound off', on ? 'volume-2' : 'volume-x');
    if (on && !audio) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * .86 + w * .14; d[i] = last * 1.6 + (Math.random() < .0006 ? w * .9 : 0); }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(hp).connect(gain).connect(ctx.destination); src.start();
      audio = { ctx, gain };
    }
    if (audio) {
      if (on) audio.ctx.resume();
      audio.gain.gain.linearRampToValueAtTime(on ? .22 : 0, audio.ctx.currentTime + .6);
    }
  });

  /* ---------- motion ---------- */
  const motionBtn = $('#motion'), noteBox = $('#note');
  let noteTimer = 0;
  function note(text) {
    clearTimeout(noteTimer);
    noteBox.textContent = text; noteBox.hidden = !text;
    if (text) noteTimer = setTimeout(() => { noteBox.hidden = true; }, 9000);
  }
  function setStill(v) {
    still = v;
    document.documentElement.classList.toggle('still', v);
    motionBtn.setAttribute('aria-pressed', String(v));
    label(motionBtn, v ? 'Motion off' : 'Motion on', v ? 'pause' : 'play');
    dirty = true;
  }
  const REDUCED_NOTE = 'Motion is off because your device asks for reduced motion.';
  motionBtn.addEventListener('click', () => { note(''); setStill(!still); });
  reducedQuery.addEventListener('change', e => { setStill(e.matches); note(e.matches ? REDUCED_NOTE : ''); });

  /* ---------- scroll ---------- */
  let current = 0, hover = -1, dirty = true, rects = [], tops = [], indexTop = 0;
  function measure() {
    tops = sections.map(s => s.offsetTop);
    indexTop = $('#all').offsetTop;
  }
  function goTo(n) {
    const y = n === 0 ? 0 : tops[n - 1] + 4;
    window.scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
    if (n) { const b = $('.primary', cards[n - 1]); b.focus({ preventScroll: true }); }
  }
  $('#start').addEventListener('click', () => goTo(1));

  /* s runs 0 (first screen) .. 7 (last shop) .. 8 (empty shop) .. 9 (step back for the index) */
  function walk() {
    const y = window.scrollY, vh = window.innerHeight;
    let s = 0;
    const scroll = [];
    for (let i = 0; i < STOPS; i++) {
      const t = tops[i], h = sections[i].offsetHeight;
      /* the first stop starts from the top of the page, later ones closer in */
      const span = i ? vh * .62 : vh * .92;
      const enter = Math.max(0, Math.min(1, (y - (t - span)) / span));
      if (enter > 0) s = i + enter;
      /* the window rests on the top of the page, peeks a little further down, then comes back */
      const peek = Math.max(0, Math.min(1, (y - t - vh * .45) / (vh * .5)));
      scroll[i] = .17 * Math.sin(Math.PI * peek);
    }
    const out = Math.max(0, Math.min(1, (y - (indexTop - vh * .95)) / (vh * .85)));
    if (out > 0) s = STOPS + out;
    return { s, scroll };
  }

  /* ---------- 3D ---------- */
  const canvas = $('#street');
  let scene = null;
  function fallback(reason) {
    document.documentElement.classList.add('nogl');
    document.documentElement.dataset.fallback = reason;
    scene = null;
    document.querySelectorAll('img.shot, #strip img').forEach(im => { im.src = isPortrait() ? im.dataset.p : im.dataset.d; });
  }
  try {
    if (params.has('nogl')) throw new Error('forced');
    scene = window.createBlockScene(canvas, sites.concat(NEXT));
    if (!scene) fallback('no-webgl2');
  } catch (e) {
    console.warn('3D street unavailable:', e.message);
    fallback(e.message === 'forced' ? 'forced' : 'error');
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback('context-lost'); });

  let mode = null, size = [0, 0], quality = 1, sCam = null, pointer = [0, 0], par = [0, 0], ptrCss = [0, 0], ptrPush = 0, scrollSpeed = 0, lastScrollY = window.scrollY;
  let propHover = -1, propRects = [], tapped = new Array(STOPS).fill(-99), hotCur = new Array(STOPS).fill(0), lastCam = null;
  const clock = () => performance.now() / 1000;
  /* what each object is, for the one-time hint */
  const THINGS = ['chair', 'chalkboard', 'sign', 'spray cans', 'tool chest', 'chair', 'chair', 'boxes'];
  let hintState = 0, hintTimer = 0;
  const hint = el('p', { id: 'tap-hint', 'aria-hidden': 'true' });
  hint.hidden = true; document.body.append(hint);
  const endHint = () => { hintState = 2; clearTimeout(hintTimer); hint.hidden = true; };
  let tilt = [0, 0], hasTilt = false;
  let waveOn = false, waveT = 0, wavePos = [0.5, 0.5];
  const stats = window.__block = { fps: 0, frames: 0, quality: 1, get current() { return current; } };

  /* ---------- window fog mask ---------- */
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = fogCanvas.height = 192;
  const fogCtx = fogCanvas.getContext('2d');
  let fogShop = -1, fogMaskDirty = false, fogLastUpload = 0;
  function resetFog(shopIdx) {
    fogShop = shopIdx;
    fogCtx.fillStyle = '#000';
    fogCtx.fillRect(0, 0, 192, 192);
    fogMaskDirty = true;
  }
  function wipeFogAt(nx, ny) {
    const x = nx * 192, y = ny * 192, r = 24;
    const g = fogCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    fogCtx.fillStyle = g;
    fogCtx.beginPath(); fogCtx.arc(x, y, r, 0, Math.PI * 2); fogCtx.fill();
    fogMaskDirty = true;
  }

  /* ---------- 2D shapes ---------- */
  const bursts = [], ambients = [];
  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  const shopPalettes = sites.concat(NEXT).map(s => [hexRgb(s.neon), hexRgb(s.awn[0]), hexRgb(s.awn[1])]);
  for (let i = 0; i < 24; i++) {
    ambients.push({
      x: Math.random(), y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012, vy: -0.006 - Math.random() * 0.014,
      sz: 3 + Math.random() * 4.5, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.4,
      kind: 4, ci: i % 3, layer: 0.35 + (i % 3) * 0.25, a: 0.16 + Math.random() * 0.22, ph: Math.random() * 6.28
    });
  }
  function spawnBurst(cx, cy, shopIdx, count) {
    if (still || !scene) return;
    const pal = shopPalettes[Math.max(0, Math.min(shopPalettes.length - 1, shopIdx))];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 240;
      bursts.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        sz: 7 + Math.random() * 13, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
        kind: 16 + (i % 8), c: pal[i % 3], life: 0, max: 0.65 + Math.random() * 0.45
      });
    }
  }

  function loadTextures(m) {
    const go = () => scene.loadShots(m, window.BLOCK_TEX[m], () => { canvas.classList.add('on'); dirty = true; });
    if (window.BLOCK_TEX && window.BLOCK_TEX[m]) return go();
    const tag = el('script', { src: `js/tex-${m}.js` });
    tag.onload = go;
    tag.onerror = () => fallback('textures-missing');
    document.head.append(tag);
  }
  const loaded = {};
  function resize() {
    measure();
    if (viewer.open) fitFrame();
    if (!scene) return;
    size = [canvas.clientWidth, canvas.clientHeight];
    const m = isPortrait() ? 'p' : 'd';
    if (m !== mode) {
      mode = m; scene.build(m);
      if (!loaded[m]) { loaded[m] = true; loadTextures(m); }
    }
    const dpr = Math.min(window.devicePixelRatio || 1, m === 'p' ? 1.75 : 1.25) * quality;
    scene.resize(size[0], size[1], dpr);
    dirty = true;
  }

  /* camera pose for each stop: level camera, the picture framed by shifting the lens, so walls stay upright */
  function poses() {
    const [W, H] = size, L = scene.layout, aspect = W / H, V = scene.V, list = [];

    /* first screen: looking down the street at an angle, the nearest window as the hero */
    {
      const sh = L.shops[0], win = sh.win, fov = L.phone ? 58 : 46;
      const ty = Math.tan(fov * Math.PI / 360), tx = ty * aspect, a = (L.phone ? 20 : 44) * Math.PI / 180;
      const f = V.norm(V.add(V.mul(sh.n, -Math.cos(a)), V.mul(sh.tx, -Math.sin(a)))), r = [-f[2], 0, f[0]];
      const C = sh.local(win.x + win.w / 2, win.y + win.h / 2, 0);
      let D, u, v;
      if (L.phone) {
        const copy = $('.hero-copy'), from = copy.offsetTop + copy.offsetHeight;
        const k = Math.max(36, Math.min((H - from - 36) / (L.height - win.y), .74 * W / win.w));
        D = H / (2 * ty * k); u = .1; v = 1 - 2 * (H - 34 - win.h * k / 2) / H;
      } else {
        D = Math.max(win.w * Math.cos(a) / (2 * .37 * tx), (L.height - win.y) / (2 * ty * .6));
        u = .48; v = -.3;
      }
      const camY = 2;
      const pos = [C[0] - D * (f[0] + u * tx * r[0]), camY, C[2] - D * (f[2] + u * tx * r[2])];
      list.push({ pos, target: [pos[0] + f[0] * D, camY, pos[2] + f[2] * D], fov, off: [0, v - (C[1] - camY) / (D * ty)] });
    }

    /* each shop head-on, as close as the free space beside the card allows */
    const fov = 38, ty = Math.tan(fov * Math.PI / 360);
    L.shops.forEach((sh, i) => {
      const card = cards[i], win = sh.win, need = L.height - win.y + .12;
      let k, cx, bottom, yaw = 0, hmax = 0;
      if (L.phone) {
        const y0 = 58, y1 = H - card.offsetHeight - (W > 600 ? 34 : 16), wide = .88 * W / win.w, camY = 2.4, Z = scene.heroZ;
        /* room under the window for the shop's object; if that would shrink the window too far, drop the object */
        const near = k => { const d = H / (2 * ty * k); return (d - Z) / d; };
        let room = Math.min(wide, Math.max(120, y1 - y0) / need), strip = 0;
        for (let n = 0; n < 5; n++) {
          strip = camY / near(room) - (camY - win.y); /* pavement under the object, in shop units */
          room = Math.min(wide, Math.max(80, y1 - y0) / (need + strip));
        }
        if (room * win.w >= Math.min(.6 * W, 360)) { /* tablets: a 360px window is still easy to read */
          k = room; strip *= k; hmax = camY - (camY - win.y + .17) * near(k); /* .17: below the sill as well as the glass */
          bottom = y1 - strip - Math.max(0, (y1 - y0 - need * k - strip) / 2);
        } else {
          k = Math.min(wide, Math.max(120, y1 - y0) / need);
          bottom = y1 - Math.max(0, (y1 - y0 - need * k) / 2);
        }
        cx = W / 2;
      } else {
        /* the whole storefront, a band of wet pavement under it, a slice of the next shop beside it */
        const left = card.offsetLeft + card.offsetWidth + 14, peek = Math.max(130, W * .12);
        const pave = Math.max(84, H * .16), head = Math.max(62, H * .085), span = sh.W - .25, tall = L.height + .1;
        k = Math.min((H - pave - head) / tall, (W - left - peek) / span);
        cx = left + Math.max(0, W - left - peek - span * k) / 2 + (win.w / 2 + .2) * k;
        bottom = H - pave - Math.max(0, H - pave - head - tall * k) / 2 - win.y * k;
        yaw = 10 * Math.PI / 180; /* a slight angle, so the front has depth */
      }
      const d = H / (2 * ty * k), camY = 2.4;
      const C = sh.local(win.x + win.w / 2, camY, .03);
      const pos = V.add(C, V.mul(V.add(V.mul(sh.n, Math.cos(yaw)), V.mul(sh.tx, Math.sin(yaw))), d));
      list.push({ pos, target: C, fov, off: [cx / W * 2 - 1, 1 - 2 * bottom / H - (win.y - camY) / (d * ty)], n: sh.n, hmax });
    });

    const last = list[list.length - 1];
    list.push({ pos: V.add(V.add(last.pos, V.mul(last.n, 9)), [0, 4, 0]), target: V.add(last.target, [0, 2, 0]), fov: 44, off: [0, 0] });
    return list;
  }

  function poseAt(s, list) {
    const V = scene.V, i = Math.min(list.length - 2, Math.floor(s)), f = scene.smooth((s - i - .04) / .92);
    const a = list[i], b = list[i + 1];
    const bump = Math.sin(Math.PI * f);
    const pos = V.lerp(a.pos, b.pos, f), target = V.lerp(a.target, b.target, f);
    if (i >= 1 && i < STOPS) { pos[2] += bump * 2.4; pos[1] += bump * .5; target[1] += bump * .5; }
    return { pos, target, fov: a.fov + (b.fov - a.fov) * f, off: [a.off[0] + (b.off[0] - a.off[0]) * f, a.off[1] + (b.off[1] - a.off[1]) * f] };
  }

  const AUTO_NOTE = 'Motion paused itself: this device draws the street slowly. The “Motion off” button turns it back on.';
  let last = performance.now(), acc = 0, count = 0, slow = 0, autoStill = false, ripN = 0, ripLast = 0, rainTime = 0;
  function frameLoop(now) {
    requestAnimationFrame(frameLoop);
    const raw = now - last, dt = Math.min(.25, raw / 1000), step = Math.min(.05, dt); last = now;
    const ease = rate => 1 - Math.exp(-dt * rate);
    const { s: want, scroll } = walk();
    const n = want > STOPS + .2 ? 0 : Math.min(STOPS, Math.floor(want + .35));
    if (n !== current) {
      current = n;
      dotLinks.forEach((d, i) => i === current - 1 ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
      if (scene && current >= 1 && current <= STOPS) resetFog(current - 1);
      else fogShop = -1;
      dirty = true;
    }
    cards.forEach((c, i) => { c.classList.toggle('lit', i === current - 1); sections[i].classList.toggle('lit', i === current - 1); });
    document.documentElement.classList.toggle('walking', want > .25);
    document.documentElement.classList.toggle('at-index', window.scrollY > indexTop - window.innerHeight * .5);
    if (!scene || (viewer.open && !waveOn)) return;
    /* once the index covers the screen there is nothing to see behind it */
    if (window.scrollY > indexTop + 40 && !waveOn) return;

    let target = want;
    if (still) {
      target = Math.round(want);
      if (sCam !== target) { sCam = target; scene.state.fade = .25; dirty = true; }
    } else {
      sCam = sCam === null ? want : sCam + (target - sCam) * ease(7);
      if (Math.abs(sCam - target) < .0005) sCam = target;
    }
    const st = scene.state;
    /* focus pull: neighbours soften only when you have arrived at a shop */
    const near = Math.round(sCam);
    st.focus = near - 1;
    st.dim = near >= 1 && near <= STOPS ? Math.max(0, Math.min(1, 1.15 - Math.abs(sCam - near) * 3.4)) : 0;
    st.shade = .66;
    /* on the first screen only the hero window is sharp */
    if (near === 0) { st.focus = 0; st.dim = .3 * Math.max(0, Math.min(1, 1.15 - sCam * 3.4)); st.shade = .8; }
    if (st.fade < 1) { st.fade = Math.min(1, st.fade + dt * 4); dirty = true; }

    let moving = false;
    for (let i = 0; i < STOPS; i++) {
      const g = (hover === i || propHover === i ? 1 : 0) + (current === i + 1 ? .45 : 0) + (i === 0 && sCam < .5 ? .5 : 0);
      const prev = st.glow[i] || 0, next = still ? g : prev + (g - prev) * ease(8);
      if (Math.abs(next - prev) > .002) moving = true;
      st.glow[i] = next;
      const sp = st.scroll[i] || 0, sn = still ? scroll[i] : sp + (scroll[i] - sp) * ease(9);
      if (Math.abs(sn - sp) > .0005) moving = true;
      st.scroll[i] = sn;

      const wantHot = (propHover === i || hover === i) ? 1 : 0;
      hotCur[i] = still ? wantHot : hotCur[i] + (wantHot - hotCur[i]) * ease(10);
      st.hot[i] = hotCur[i];
      const age = clock() - tapped[i];
      st.act[i] = !still && age < 2.6 ? age : -1;
      if (st.act[i] >= 0) moving = true;
    }
    if (fogMaskDirty && now - fogLastUpload > 32) {
      scene.uploadMask(fogCanvas);
      fogMaskDirty = false; fogLastUpload = now;
      dirty = true;
    }
    st.fogShop = still ? -1 : fogShop;
    st.fogK = still ? 0 : 0.8;
    st.fogIdle = still ? 0 : 0.3;
    st.clock = clock();
    if (waveOn) {
      waveT += dt * 2.2;
      if (waveT >= 1) { waveOn = false; st.wave.set([0, 0, 0, 0]); }
      else { st.wave.set([wavePos[0], wavePos[1], waveT, 1]); moving = true; }
    }
    if (still && !dirty && !moving && !st.dirty) return;

    if (!still) rainTime += step;
    st.time = rainTime; st.live = still ? 0 : rainTime; st.rain = still ? 0 : 1;
    const sy = window.scrollY;
    const rawVel = Math.min(1, Math.abs(sy - lastScrollY) / Math.max(12, dt * 1800));
    lastScrollY = sy;
    scrollSpeed = still ? 0 : scrollSpeed + (rawVel - scrollSpeed) * ease(9);
    st.speed = scrollSpeed;
    ptrPush = still ? 0 : Math.max(0, ptrPush - dt * 0.85);
    st.push = ptrPush;
    st.ptr = pointer;

    const list = poses();
    const pose = poseAt(sCam, list);
    /* phones show only the object of the shop you stand at, and only where it fits whole */
    for (let i = 0; i < STOPS; i++) {
      const phone = mode === 'p', room = list[i + 1].hmax || 0;
      st.heroMax[i] = room;
      const to = !phone || (room > 0 && current === i + 1 && Math.abs(sCam - i - 1) < .4) ? 1 : 0;
      const was = st.grow[i] === undefined ? to : st.grow[i];
      st.grow[i] = still ? to : was + (to - was) * ease(9);
      if (Math.abs(st.grow[i] - was) > .002) st.dirty = true;
    }
    if (!still) {
      /* breathing and a little look-around with the pointer or phone tilt */
      const tx = hasTilt ? Math.max(-1, Math.min(1, pointer[0] * .7 + tilt[0])) : pointer[0];
      const ty = hasTilt ? Math.max(-1, Math.min(1, pointer[1] * .7 + tilt[1])) : pointer[1];
      par[0] += (tx - par[0]) * ease(3);
      par[1] += (ty - par[1]) * ease(3);
      const amp = sCam < .5 ? .5 : .24;
      pose.pos = [pose.pos[0] + par[0] * amp + Math.sin(rainTime * .23) * amp * .25, pose.pos[1] + par[1] * amp * .3, pose.pos[2]];
      st.look = [par[0], par[1]];
    } else {
      st.look = [0, 0];
    }

    /* 2D shapes: ambient drift + click bursts */
    let scount = 0;
    if (!still && st.shapes) {
      const pal = shopPalettes[Math.max(0, Math.min(shopPalettes.length - 1, current > 0 ? current - 1 : 0))];
      const ambLimit = Math.min(ambients.length, Math.round(28 * quality));
      const w = size[0], h = size[1];
      const ar = current >= 1 && current <= STOPS ? rects[current - 1] : null;
      if (ar && ar.w > 20) st.hole.set([ar.x, ar.y, ar.x + ar.w, ar.y + ar.h]);
      else st.hole.set([-1, -1, -1, -1]);

      for (let i = 0; i < ambLimit && scount < st.shapeMax; i++) {
        const a = ambients[i];
        a.x = (a.x + (a.vx + Math.sin(rainTime * 1.3 + a.ph) * 0.008) * dt + 1) % 1;
        a.y = (a.y + (a.vy + Math.cos(rainTime * 0.9 + a.ph) * 0.005) * dt + 1) % 1;
        a.rot += a.vr * dt;
        const px = a.x * w - par[0] * 20 * a.layer;
        const py = a.y * h + par[1] * 14 * a.layer;
        const col = i % 2 === 0 ? [1.0, 0.86, 0.62] : pal[a.ci];
        const pulse = 0.65 + 0.35 * Math.sin(rainTime * 2.2 + a.ph);
        const off = scount * 9;
        st.shapes[off] = px; st.shapes[off + 1] = py; st.shapes[off + 2] = a.sz; st.shapes[off + 3] = a.rot;
        st.shapes[off + 4] = col[0]; st.shapes[off + 5] = col[1]; st.shapes[off + 6] = col[2]; st.shapes[off + 7] = a.a * pulse;
        st.shapes[off + 8] = a.kind;
        scount++;
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        if (b.life >= b.max) { bursts.splice(i, 1); continue; }
        b.vy += 190 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
        if (scount < st.shapeMax) {
          const p = b.life / b.max;
          const off = scount * 9;
          st.shapes[off] = b.x; st.shapes[off + 1] = b.y; st.shapes[off + 2] = b.sz * (1 - p * 0.35); st.shapes[off + 3] = b.rot;
          st.shapes[off + 4] = b.c[0]; st.shapes[off + 5] = b.c[1]; st.shapes[off + 6] = b.c[2]; st.shapes[off + 7] = (1 - p) * 0.9;
          st.shapes[off + 8] = b.kind;
          scount++;
        }
      }
    }
    st.shapeCount = scount;
    st.pose = pose;
    const cam = scene.render(st);
    lastCam = cam;
    dirty = false;
    stats.frames++;
    stats.load = st.load;

    /* click targets follow the windows and 3D props */
    for (let i = 0; i < STOPS; i++) {
      const r = scene.windowRect(cam, i, size[0], size[1]);
      rects[i] = r;
      propRects[i] = scene.propRect(cam, i, size[0], size[1]);
      const b = hitButtons[i].style;
      const usable = r && r.w > 24 && r.x < size[0] && r.x + r.w > 0 && (sCam < .3 || current === i + 1);
      b.display = usable ? 'block' : 'none';
      if (usable) { b.transform = `translate(${r.x}px,${r.y}px)`; b.width = r.w + 'px'; b.height = r.h + 'px'; }
    }

    const at = current >= 1 ? propRects[current - 1] : null;
    if (hintState < 2 && at && !still && window.matchMedia('(pointer: coarse)').matches && Math.abs(sCam - current) < .1) {
      if (!hintState) { hintState = 1; hint.textContent = `Tap the ${THINGS[current - 1]}`; hintTimer = setTimeout(endHint, 6000); }
      hint.hidden = false;
      hint.style.transform = `translate(${Math.round(Math.max(64, Math.min(size[0] - 64, at.x)))}px,${Math.round(at.y0 - 8)}px) translate(-50%,-100%)`;
    } else if (hintState === 1) hint.hidden = true;

    /* keep it smooth: lower the resolution if frames run long, and stop the motion if that is not enough */
    if (!still && !document.hidden && raw < 2500) {
      acc += raw; count++;
      if (count >= 45 || (acc > 2500 && count >= 3)) {
        const avg = acc / count;
        stats.fps = Math.round(1000 / avg);
        slow = avg > 24 ? slow + 1 : 0;
        if (slow >= 2) {
          /* hopelessly slow (no graphics hardware): go still at once, and draw the still picture sharp */
          if (avg > 200 && !autoStill && !params.has('keepmotion')) { autoStill = true; quality = 1; stats.quality = 1; resize(); setStill(true); note(AUTO_NOTE); }
          else if (quality > .56) { quality *= .8; stats.quality = +quality.toFixed(2); resize(); slow = 0; }
          else if (avg > 110 && slow >= 4 && !autoStill && !params.has('keepmotion')) { autoStill = true; setStill(true); note(AUTO_NOTE); }
          else if (avg <= 110) slow = 0;
        }
        acc = 0; count = 0;
      }
    }
  }

  /* only the object of the shop you are at (the first one on the first screen) can be touched */
  function propAt(x, y) {
    const i = current ? current - 1 : 0, r = propRects[i];
    if (!scene || still || !r) return -1;
    const px = Math.max(8, (48 - (r.x1 - r.x0)) / 2), py = Math.max(8, (48 - (r.y1 - r.y0)) / 2);
    return x >= r.x0 - px && x <= r.x1 + px && y >= r.y0 - py && y <= r.y1 + py ? i : -1;
  }
  /* cards, links and controls keep their own taps */
  const taken = t => { const c = t && t.closest && t.closest('a,button,input,.card,.top,#note,#viewer,#grid,#all,footer,#dots'); return !!c && !c.closest('#hits'); };
  const point = (i, hover) => { propHover = i; document.documentElement.classList.toggle('on-prop', hover && i >= 0); };
  function react(i, x, y) {
    tapped[i] = clock(); endHint();
    spawnBurst(x, y, i, 12);
    if (i === 3) for (let n = 0; n < 26; n++) { /* a puff of paint from the cans */
      bursts.push({ x: x + (Math.random() - .5) * 20, y: y - 10, vx: (Math.random() - .5) * 110, vy: -60 - Math.random() * 190, sz: 4 + Math.random() * 9, rot: 0, vr: 0,
        kind: 4, c: shopPalettes[i][n % 3], life: 0, max: .5 + Math.random() * .6 });
    }
  }

  let press = null;
  window.addEventListener('pointermove', e => {
    if (!scene || still) return;
    ptrCss = [e.clientX, e.clientY];
    pointer = [e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight * 2 - 1)];
    ptrPush = 1;
    point(taken(e.target) ? -1 : propAt(e.clientX, e.clientY), e.pointerType === 'mouse');
    if (fogShop >= 0 && rects[fogShop]) {
      const r = rects[fogShop];
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) {
        wipeFogAt((e.clientX - r.x) / r.w, (e.clientY - r.y) / r.h);
      }
    }
    if (e.timeStamp - ripLast < 100) return;
    const hit = scene.floorHit(pointer[0], pointer[1], size[0], size[1]);
    if (!hit) return;
    ripLast = e.timeStamp;
    scene.state.ripples.set([hit[0], hit[1], rainTime, 0.85], (ripN++ % 10) * 4);
  }, { passive: true });

  window.addEventListener('pointerdown', e => {
    if (!scene || still) return;
    ptrCss = [e.clientX, e.clientY];
    pointer = [e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight * 2 - 1)];
    ptrPush = 1;
    press = { x: e.clientX, y: e.clientY, at: e.timeStamp, top: window.scrollY, id: e.pointerId };
    if (fogShop >= 0 && rects[fogShop]) {
      const r = rects[fogShop];
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) {
        wipeFogAt((e.clientX - r.x) / r.w, (e.clientY - r.y) / r.h);
      }
    }
    const hit = scene.floorHit(pointer[0], pointer[1], size[0], size[1]);
    if (hit) scene.state.ripples.set([hit[0], hit[1], rainTime, 1.4], (ripN++ % 10) * 4);
  }, { passive: true });

  /* a reaction happens on a finished tap, not when a finger lands to scroll */
  window.addEventListener('pointerup', e => {
    const p = press; press = null;
    if (e.pointerType !== 'mouse') point(-1, false);
    if (!p || !scene || still || e.button > 0 || p.id !== e.pointerId || taken(e.target)) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10 || Math.abs(window.scrollY - p.top) > 4 || e.timeStamp - p.at > 700) return;
    const i = propAt(e.clientX, e.clientY);
    if (i >= 0) react(i, e.clientX, e.clientY);
    else {
      spawnBurst(e.clientX, e.clientY, current > 0 ? current - 1 : 0, 8);
      if (lastCam) scene.nudge(lastCam, e.clientX, e.clientY, size[0], size[1]);
    }
  }, { passive: true });
  window.addEventListener('pointercancel', () => { press = null; point(-1, false); }, { passive: true });

  window.addEventListener('deviceorientation', e => {
    if (still || e.gamma == null || e.beta == null) return;
    hasTilt = true;
    tilt = [Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))];
  }, { passive: true });

  /* magnetic pull on buttons and pills on hover-capable pointers */
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.btn, .pill').forEach(b => {
      b.addEventListener('pointermove', e => {
        if (still) return;
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        b.style.setProperty('--mx', (dx * 6).toFixed(1) + 'px');
        b.style.setProperty('--my', (dy * 5).toFixed(1) + 'px');
      }, { passive: true });
      b.addEventListener('pointerleave', () => {
        b.style.removeProperty('--mx'); b.style.removeProperty('--my');
      }, { passive: true });
    });
  }
  window.addEventListener('scroll', () => { dirty = true; }, { passive: true });
  window.addEventListener('resize', resize);

  setStill(still);
  label(soundBtn, 'Sound off', 'volume-x');
  label($('.pill[href="#all"]'), 'All 7', 'layout-grid');
  $('#start').append(icon('arrow-right'));
  for (const a of document.querySelectorAll('a.btn[href="#all"]')) a.prepend(icon('layout-grid'));
  $('#v-prev').replaceChildren(icon('chevron-left'));
  $('#v-next').replaceChildren(icon('chevron-right'));
  for (const [id, name] of [['#v-desk', 'monitor'], ['#v-phone', 'smartphone'], ['#v-tab', 'external-link'], ['#v-close', 'x']]) $(id).prepend(icon(name));
  if (reducedQuery.matches) note(REDUCED_NOTE);
  const fontList = sites.map(s => `${s.weight} 40px '${s.font}'`).concat(["700 20px 'Plus Jakarta Sans'", "900 40px 'Big Shoulders Display'"]);
  Promise.all(fontList.map(f => document.fonts.load(f).catch(() => null))).then(() => {
    resize();
    if (scene) scene.buildSigns();
    requestAnimationFrame(frameLoop);
    if (location.hash) { const i = sections.findIndex(s => '#' + s.id === location.hash); if (i >= 0) goTo(i + 1); }
  });
})();
