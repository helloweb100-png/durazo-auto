/* =========================================================
   DURAZO AUTO — «LA SEÑAL»
   JS puro, sin librerías. La página se ve completa aunque
   algo de aquí falle: cada módulo corre aislado (safe()).
   ========================================================= */
'use strict';

/* ---------- Constantes del negocio (única fuente) ---------- */
const WHATSAPP_NUMERO = "526321064325";
const TELEFONO_VISIBLE = "632 106 4325";
const DIRECCION = "Calle Elisa Salgado #723, Col. San Martín, Magdalena de Kino, Sonora, C.P. 84160";
const MAPS_URL = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(DIRECCION);

/* ---------- Utilidades ---------- */
const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = window.matchMedia('(pointer: fine)').matches;
const isDesk = () => window.innerWidth >= 900;
const safe = (name, fn) => { try { fn(); } catch (e) { console.warn('[durazo] ' + name, e); } };

/* ---------- WhatsApp ---------- */
const waURL = txt => "https://wa.me/" + WHATSAPP_NUMERO + "?text=" + encodeURIComponent(txt);
safe('whatsapp', () => {
  if (!WHATSAPP_NUMERO) { root.classList.add('nowa'); return; }
  $$('[data-wa]').forEach(a => {
    a.href = waURL(a.getAttribute('data-wa'));
    a.target = '_blank';
    a.rel = 'noopener';
  });
});
safe('maps', () => { const m = $('#mapsLink'); if (m) m.href = MAPS_URL; });

/* ---------- Cargador ---------- */
safe('loader', () => {
  const L = $('#loader');
  if (!L) { root.classList.add('ready'); return; }
  const pct = $('#ldPct');
  const dur = RM ? 450 : 1500, t0 = performance.now();
  (function tick() {
    const p = clamp((performance.now() - t0) / dur);
    if (pct) pct.textContent = String(Math.round(p * 100)).padStart(2, '0') + '%';
    if (p < 1) requestAnimationFrame(tick);
  })();
  const outAt = RM ? 450 : 1600;
  setTimeout(() => L.classList.add('out'), outAt);
  setTimeout(() => { root.classList.add('ready'); root.classList.remove('js-loading'); }, outAt + 150);
  setTimeout(() => L.remove(), outAt + 750);
});

/* ---------- Estado «abierto ahora» ---------- */
function actualizarEstado() {
  const fmt = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
  const parts = fmt.formatToParts(new Date());
  const get = t => (parts.find(p => p.type === t) || {}).value || '';
  const wd = get('weekday').normalize('NFD').replace(/[̀-ͯ.]/g, '').toLowerCase().slice(0, 3);
  const map = { dom: 0, lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6 };
  const d = map[wd];
  const h = (parseInt(get('hour'), 10) || 0) % 24, m = parseInt(get('minute'), 10) || 0;
  const t = h + m / 60;
  let open = false;
  if (d >= 1 && d <= 5) open = t >= 8 && t < 18;
  else if (d === 6) open = t >= 9 && t < 15;
  $$('[data-status]').forEach(p => {
    p.textContent = open ? '● Abierto ahora' : '● Fuera de horario · te respondemos al abrir';
    p.classList.toggle('open', open);
    p.classList.toggle('closed', !open);
  });
  $$('.hr__row').forEach(r => {
    const days = (r.getAttribute('data-days') || '').split(',').map(Number);
    r.classList.toggle('today', days.includes(d));
  });
}
safe('estado', () => { actualizarEstado(); setInterval(actualizarEstado, 60000); });

/* ---------- Menú móvil ---------- */
safe('menu', () => {
  const b = $('#burger'), m = $('#menu');
  if (!b || !m) return;
  const set = open => {
    root.classList.toggle('menu-open', open);
    root.classList.toggle('html-lock', open);
    b.setAttribute('aria-expanded', open);
    b.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    m.setAttribute('aria-hidden', !open);
  };
  b.addEventListener('click', () => set(!root.classList.contains('menu-open')));
  $$('a', m).forEach(a => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  window.addEventListener('resize', () => { if (isDesk()) set(false); });
});

/* ---------- Rail lateral ---------- */
const secs = $$('[data-sec]');
const railLinks = [];
safe('rail', () => {
  const rail = $('#rail');
  if (!rail) return;
  const total = String(secs.length).padStart(2, '0');
  secs.forEach((s, i) => {
    const a = document.createElement('a');
    a.href = '#' + (s.id || 'top');
    a.setAttribute('aria-label', s.dataset.name);
    a.innerHTML = '<span><em>' + String(i + 1).padStart(2, '0') + ' / ' + total + '</em>' + s.dataset.name + '</span><i></i>';
    rail.appendChild(a);
    railLinks.push(a);
  });
});

/* ---------- Revelados con IntersectionObserver + respaldo por geometría ---------- */
const pendientes = new Set($$('.rv'));
function revelar(el) {
  if (!pendientes.has(el)) return;
  pendientes.delete(el);
  el.classList.add('in');
  if (el.id === 'stats') contar();
}
let io = null;
safe('io', () => {
  if (!('IntersectionObserver' in window)) return;
  io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { revelar(e.target); io.unobserve(e.target); }
  }), { threshold: .12 });
  pendientes.forEach(el => io.observe(el));
});
function revelarPorGeometria() {
  const vh = window.innerHeight;
  pendientes.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.top < vh * .94) revelar(el);
  });
}

/* ---------- Contadores ---------- */
let contado = false;
function contar() {
  if (contado) return;
  contado = true;
  $$('[data-count]').forEach(b => {
    const fin = parseInt(b.getAttribute('data-count'), 10);
    if (RM) { b.textContent = fin; return; }
    const t0 = performance.now(), dur = 1600;
    (function f(now) {
      const p = clamp((now - t0) / dur);
      b.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  });
}

/* ---------- Manifiesto: palabras ---------- */
const mfWords = [];
safe('manifiesto', () => {
  const h = $('#mf-t');
  if (!h) return;
  const nodes = Array.from(h.childNodes);
  h.textContent = '';
  const frag = document.createDocumentFragment();
  nodes.forEach(n => {
    const isEm = n.nodeType === 1;
    const txt = n.textContent;
    const leading = /^\s/.test(txt);
    let first = true;
    txt.split(/(\s+)/).forEach(p => {
      if (!p || /^\s+$/.test(p)) return;
      if (first && !leading && mfWords.length && !isEm) {
        mfWords[mfWords.length - 1].textContent += p;
      } else {
        const s = document.createElement('span');
        s.className = 'mf__w' + (isEm ? ' r' : '');
        s.textContent = p;
        frag.appendChild(s);
        mfWords.push(s);
      }
      first = false;
    });
  });
  h.appendChild(frag);
});

/* ---------- Laboratorio: probetas ---------- */
const tubes = [];
safe('probetas', () => {
  const ns = 'http://www.w3.org/2000/svg';
  $$('#tubes .tube').forEach(t => {
    const x = parseFloat(t.dataset.x);
    const g = $('.ticks', t);
    for (let v = 0; v <= 100; v += 10) {
      const y = 220 - 2 * v;
      const major = v % 50 === 0;
      const l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', x + 52); l.setAttribute('x2', x + 52 - (major ? 14 : 8));
      l.setAttribute('y1', y); l.setAttribute('y2', y);
      g.appendChild(l);
    }
    tubes.push({ g: $('.liqg', t), fills: $$('.liq,.wave', t) });
  });
});
const NIV0 = [38, 66, 52, 71], NIV1 = 64;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const C0 = hex('#5B3F1B'), C1 = hex('#F2B84B');
function actualizarLab(p) {
  const e = ease(clamp(p / .85));
  const col = 'rgb(' + C0.map((c, i) => Math.round(lerp(c, C1[i], e))).join(',') + ')';
  tubes.forEach((t, i) => {
    const L = lerp(NIV0[i], NIV1, e);
    t.g.setAttribute('transform', 'translate(0,' + (220 - 2 * L).toFixed(1) + ')');
    t.fills.forEach(f => f.setAttribute('fill', col));
  });
  const idx = Math.min(4, Math.floor(p * 5));
  $$('.step').forEach((s, i) => s.classList.toggle('on', i <= idx));
  const stage = $('#labStage');
  if (stage) stage.classList.toggle('us', p < .4);
  const par = p > .8;
  $$('#labChips li').forEach(li => {
    li.classList.toggle('ok', par);
    li.querySelector('b').textContent = par ? 'descarga pareja' : 'descarga irregular';
  });
}

/* ---------- Scroll-scrub: un solo bucle rAF ---------- */
const scr = $$('[data-scrub]').map(el => ({ el, mode: el.dataset.scrub, last: -1 }));
let progP = 0;
function pDe(el, mode) {
  const r = el.getBoundingClientRect(), vh = window.innerHeight;
  if (mode === 'top') return clamp(-r.top / Math.max(1, r.height));
  if (mode === 'pin') return clamp(-r.top / Math.max(1, r.height - vh));
  if (mode === 'pass') return clamp((vh - r.top) / (vh + r.height));
  return clamp((vh * .55 - r.top) / Math.max(1, r.height)); // fill
}
const H = {
  manifiesto(p, el) {
    const n = mfWords.length;
    const span = isDesk() ? .6 : .35;
    mfWords.forEach((w, i) => {
      const ini = (i / n) * span;
      // piso alto: el texto siempre es legible, el scroll solo lo "enciende"
      const o = .8 + .2 * clamp((p - ini) / (span / n * 3));
      w.style.opacity = o.toFixed(3);
      if (w.classList.contains('r')) w.classList.toggle('lit', o > .97);
    });
    const path = $('#mfPulse');
    if (path) path.style.strokeDashoffset = (1 - clamp(p / .92)).toFixed(4);
    const c = $('#mfCta');
    if (c) c.classList.toggle('on', p > (isDesk() ? .55 : .45));
  },
  servicios(p, el) {
    const track = $('#svcTrack');
    if (!track) return;
    if (isDesk()) {
      const max = Math.max(0, track.scrollWidth - window.innerWidth);
      track.style.setProperty('--x', (-p * max).toFixed(1) + 'px');
      const c = $('#svcCount');
      if (c) c.textContent = String(Math.min(7, Math.round(p * 6) + 1)).padStart(2, '0') + ' / 07';
    } else {
      const cards = $$('.card', track);
      cards.forEach((card, i) => {
        const nx = cards[i + 1];
        if (!nx) { card.style.removeProperty('--s'); card.style.removeProperty('--b'); return; }
        const t = clamp(1 - (nx.getBoundingClientRect().top - (76 + (i + 1) * 14)) / card.offsetHeight);
        card.style.setProperty('--s', (1 - .04 * t).toFixed(3));
        card.style.setProperty('--b', (1 - .1 * t).toFixed(3));
      });
    }
  },
  labGrid(p) { actualizarLab(p); },
  taller(p, el) {
    const f = $('#expFrame');
    if (!f) return;
    const e = ease(clamp(p / .6));
    f.style.setProperty('--iy', (20 * (1 - e)).toFixed(2) + '%');
    f.style.setProperty('--ix', (28 * (1 - e)).toFixed(2) + '%');
    f.style.setProperty('--r', (28 * (1 - e)).toFixed(1) + 'px');
    f.style.setProperty('--sc', (1.35 - .35 * e).toFixed(3));
    const t = clamp((p - .1) / .4);
    const ti = $('#expTitle');
    if (ti) { ti.style.setProperty('--to', (1 - t).toFixed(3)); ti.style.setProperty('--ty', (-t * 70).toFixed(1) + 'px'); }
    el.classList.toggle('labels', p > .65);
    el.classList.toggle('veil', p > .85);
  },
  programacion(p) { progP = p; },
  procList(p, el) {
    const l = $('#procLine');
    if (l) l.style.strokeDashoffset = (1 - clamp(p)).toFixed(4);
  }
};
function actualizarProceso() {
  const vh = window.innerHeight;
  $$('.pi').forEach(pi => {
    const n = $('.pi__node', pi);
    if (!n) return;
    const r = n.getBoundingClientRect();
    pi.classList.toggle('on', r.top + r.height / 2 < vh * .62);
  });
}
function actualizarScrub() {
  scr.forEach(s => {
    const id = s.el.id;
    let p = RM ? (s.el.hasAttribute('data-rm0') ? 0 : 1) : pDe(s.el, s.mode);
    const v = +p.toFixed(4);
    if (v === s.last) return;
    s.last = v;
    s.el.style.setProperty('--p', v);
    const fn = H[id] || H[id === 'taller' ? 'taller' : ''];
    if (fn) fn(v, s.el);
  });
  actualizarProceso();
}

/* ---------- Header, progreso, rail, galería-parallax, footer ---------- */
const hdr = $('#hdr'), bar = $('#bar'), footBig = $('#footBig');
const navLinks = $$('.hdr__nav a');
const galItems = $$('.g');
function actualizarGlobal() {
  const vh = window.innerHeight, y = window.scrollY;
  if (hdr) hdr.classList.toggle('scrolled', y > 80);
  if (bar) bar.style.setProperty('--sp', clamp(y / Math.max(1, root.scrollHeight - vh)).toFixed(4));
  // sección activa
  let act = 0;
  secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= vh * .4) act = i; });
  railLinks.forEach((a, i) => a.classList.toggle('act', i === act));
  const id = secs[act] ? secs[act].id : '';
  navLinks.forEach(a => a.classList.toggle('act', a.getAttribute('href') === '#' + id));
  // parallax de la galería
  galItems.forEach(g => {
    const r = g.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) return;
    const c = clamp(((r.top + r.height / 2) - vh / 2) / vh, -1, 1);
    g.style.setProperty('--py', (-c * 8).toFixed(2) + '%');
  });
  // footer con relleno
  if (footBig) {
    let p;
    if (root.classList.contains('curtain')) {
      const m = $('main').getBoundingClientRect();
      p = clamp((vh - m.bottom) / Math.min(vh, $('#pie').offsetHeight || vh));
    } else {
      const r = $('#pie').getBoundingClientRect();
      p = clamp((vh - r.top) / Math.max(1, r.height));
    }
    footBig.style.setProperty('--fp', (RM ? 100 : clamp(p * 1.4) * 100).toFixed(1) + '%');
  }
}
let ticking = false;
function actualizar() {
  ticking = false;
  safe('scrub', actualizarScrub);
  safe('global', actualizarGlobal);
  safe('geo', revelarPorGeometria);
}
function pedir() { if (!ticking) { ticking = true; requestAnimationFrame(actualizar); } }
window.addEventListener('scroll', pedir, { passive: true });
window.addEventListener('resize', () => { scr.forEach(s => s.last = -1); curtain(); pedir(); });
window.addEventListener('load', () => { curtain(); scr.forEach(s => s.last = -1); pedir(); setTimeout(() => { revelarPorGeometria(); pendientes.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight) revelar(el); }); }, 2000); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { curtain(); pedir(); });

/* ---------- Footer cortina (solo ≥900 px) ---------- */
function curtain() {
  const foot = $('#pie');
  if (!foot) return;
  root.classList.remove('curtain');
  const h = foot.offsetHeight;
  const on = isDesk() && h < window.innerHeight * .98 && !RM;
  if (on) { root.style.setProperty('--fh', h + 'px'); root.classList.add('curtain'); }
}

/* =========================================================
   Lienzos animados (se pausan fuera de pantalla)
   ========================================================= */
function bucle(el, frame) {
  let vis = false, raf = 0, last = 0;
  const paso = ts => {
    raf = 0;
    if (!vis || document.hidden) return;
    const dt = Math.min(.05, (ts - last) / 1000 || .016);
    last = ts;
    frame(dt, ts / 1000);
    raf = requestAnimationFrame(paso);
  };
  const arrancar = () => { if (!raf && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(paso); } };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) arrancar(); }, { threshold: 0 }).observe(el);
  } else { vis = true; arrancar(); }
  document.addEventListener('visibilitychange', arrancar);
  return { frame };
}
function preparar(cv) {
  const ctx = cv.getContext('2d');
  const o = { cv, ctx, W: 0, H: 0, dpr: 1 };
  o.resize = () => {
    const r = cv.getBoundingClientRect();
    o.dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
    o.W = Math.max(1, Math.round(r.width)); o.H = Math.max(1, Math.round(r.height));
    cv.width = Math.round(o.W * o.dpr); cv.height = Math.round(o.H * o.dpr);
    ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    if (o.onResize) o.onResize();
  };
  o.resize();
  window.addEventListener('resize', o.resize);
  return o;
}

/* ---------- Hero: brasas + osciloscopio + tacómetro ---------- */
safe('hero', () => {
  const hero = $('#inicio'), cv = $('#signal');
  if (!hero || !cv) return;
  const c = preparar(cv), ctx = c.ctx;
  const cols = ['#FF3B30', '#FF8A5B', '#FFFFFF'];
  let embers = [], ys = new Float32Array(1), head = 0, tPrev = 0;
  const cyOf = () => c.H * .8, ampOf = () => Math.max(14, c.H * .075);
  const iniciar = () => {
    const n = c.W < 700 ? 36 : 70;
    embers = Array.from({ length: n }, () => ({
      x: Math.random() * c.W, y: Math.random() * c.H, s: 1 + Math.random() * 2,
      v: 20 + Math.random() * 50, a: 8 + Math.random() * 24, ph: Math.random() * 6.28,
      f: .5 + Math.random() * 1.5, col: cols[Math.floor(Math.random() * 3)]
    }));
    ys = new Float32Array(Math.ceil(c.W) + 2).fill(cyOf());
  };
  c.onResize = iniciar; iniciar();
  const señal = t => {
    const ph = t % 2.2;
    let v = 0;
    if (ph < .05) v = ph / .05;
    else if (ph < .1) v = 1 - ((ph - .05) / .05) * 1.9;
    else if (ph < 1.3) v = -.9 * Math.exp(-(ph - .1) * 4) * Math.cos((ph - .1) * 28);
    return v + (Math.random() - .5) * .07 + Math.sin(t * 9) * .03;
  };

  // Tacómetro
  const ns = 'http://www.w3.org/2000/svg';
  const ang = v => (-120 + v * 30) * Math.PI / 180;
  const pt = (r, v) => [100 + r * Math.sin(ang(v)), 100 - r * Math.cos(ang(v))];
  const ticks = $('#tachTicks'), red = $('#tachRed'), needle = $('#tachNeedle'), rpmEl = $('#tachRpm');
  if (ticks) {
    for (let v = 0; v <= 8; v += .5) {
      const major = Number.isInteger(v);
      const [x1, y1] = pt(88, v), [x2, y2] = pt(major ? 76 : 82, v);
      const l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
      l.setAttribute('stroke', v >= 6 ? '#FF3B30' : '#C9CED6'); l.setAttribute('stroke-width', major ? 2 : 1);
      ticks.appendChild(l);
      if (major) {
        const [tx, ty] = pt(64, v);
        const t = document.createElementNS(ns, 'text');
        t.setAttribute('x', tx); t.setAttribute('y', ty); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'middle');
        t.setAttribute('font-size', 11); t.setAttribute('font-family', 'JetBrains Mono, monospace'); t.setAttribute('fill', v >= 6 ? '#FF3B30' : '#C9CED6');
        t.textContent = v;
        ticks.appendChild(t);
      }
    }
  }
  if (red) {
    const [ax, ay] = pt(82, 6), [bx, by] = pt(82, 8);
    red.setAttribute('d', 'M' + ax + ' ' + ay + ' A82 82 0 0 1 ' + bx + ' ' + by);
  }
  let rpm = 850, mode = 'idle', nextRev = 3, riseEnd = 0, txtT = 0;
  const tach = (dt, t) => {
    let target;
    if (mode === 'idle') {
      target = 850 + Math.sin(t * 38) * 15 + Math.sin(t * 23) * 8;
      if (t > nextRev) { mode = 'rise'; riseEnd = t + 1; }
    } else if (mode === 'rise') {
      target = 5000 + ((Math.floor(nextRev * 10) % 18) * 100);
      if (t > riseEnd) mode = 'fall';
    } else {
      target = 850;
      if (rpm < 1000) { mode = 'idle'; nextRev = t + 4.5 + Math.random() * 2.5; }
    }
    const k = mode === 'rise' ? 3.2 : mode === 'fall' ? .9 : 12;
    rpm += (target - rpm) * Math.min(1, dt * k);
    if (needle) needle.setAttribute('transform', 'rotate(' + (-120 + rpm / 1000 * 30).toFixed(2) + ' 100 100)');
    if (rpmEl && t - txtT > .08) { txtT = t; rpmEl.textContent = String(Math.round(rpm / 10) * 10).padStart(4, '0') + ' RPM'; }
  };

  const dibujar = (dt, t) => {
    const W = c.W, Hh = c.H;
    ctx.clearRect(0, 0, W, Hh);
    // brasas
    ctx.globalCompositeOperation = 'lighter';
    embers.forEach(e => {
      e.y -= e.v * dt;
      if (e.y < -10) { e.y = Hh + 10; e.x = Math.random() * W; }
      const x = e.x + Math.sin(t * e.f + e.ph) * e.a;
      ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(t * 3 + e.ph));
      ctx.fillStyle = e.col;
      ctx.beginPath(); ctx.arc(x, e.y, e.s, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // osciloscopio
    const speed = 90, len = ys.length - 2;
    const nuevo = (t * speed) % len;
    let from = head, to = nuevo;
    if (to < from) to += len;
    for (let k = Math.floor(from) + 1; k <= Math.floor(to); k++) {
      const tk = t - (to - k) / speed;
      ys[k % len] = cyOf() - señal(tk) * ampOf();
    }
    head = nuevo;
    const hi = Math.floor(head);
    const trail = len * .85, chunks = 10;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = '#FF3B30'; ctx.shadowColor = '#E10600';
    for (let ch = 0; ch < chunks; ch++) {
      const j0 = ch * trail / chunks, j1 = (ch + 1) * trail / chunks + 2;
      ctx.globalAlpha = Math.pow(1 - ch / chunks, 1.6);
      ctx.lineWidth = 2; ctx.shadowBlur = ch < 4 ? 14 : 0;
      ctx.beginPath();
      let prev = -1, first = true;
      for (let j = j0; j <= j1; j += 2) {
        const idx = (((hi - Math.floor(j)) % len) + len) % len;
        if (first || idx > prev) ctx.moveTo(idx, ys[idx]); else ctx.lineTo(idx, ys[idx]);
        prev = idx; first = false;
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#FF3B30'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(hi, ys[hi % len], 3, 0, 6.283); ctx.fill();
    ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';
    tach(dt, t);
  };
  if (RM) { dibujar(.016, 1); for (let i = 0; i < 40; i++) dibujar(.05, 1 + i * .05); }
  else bucle(hero, dibujar);

  // foco del puntero
  if (FINE) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
      hero.classList.add('hot');
    });
    hero.addEventListener('pointerleave', () => hero.classList.remove('hot'));
  }
});

/* ---------- Malla 3D «mapa de combustible» ---------- */
safe('malla', () => {
  const cv = $('#mesh'), viz = $('#progViz'), card = $('#progCard');
  if (!cv || !viz) return;
  const c = preparar(cv), ctx = c.ctx;
  const NI = 30, NJ = 22;
  const pal = ['#6C737E', '#8A919C', '#C9CED6', '#FF8A5B', '#FF3B30', '#E10600'];
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  viz.addEventListener('pointermove', e => {
    const r = viz.getBoundingClientRect();
    tmx = ((e.clientX - r.left) / r.width - .5) * 2;
    tmy = ((e.clientY - r.top) / r.height - .5) * 2;
  });
  viz.addEventListener('pointerleave', () => { tmx = 0; tmy = 0; });
  const dibujar = (dt, t) => {
    const W = c.W, Hh = c.H;
    mx += (tmx - mx) * Math.min(1, dt * 4); my += (tmy - my) * Math.min(1, dt * 4);
    if (card) { card.style.setProperty('--ry', (-12 + mx * 8).toFixed(2) + 'deg'); card.style.setProperty('--rx', (4 - my * 6).toFixed(2) + 'deg'); }
    ctx.clearRect(0, 0, W, Hh);
    const sp = W / 34, amp = sp * 3.2, D = sp * 80;
    const rx = 58 * Math.PI / 180 + my * .06;
    const rz = t * .15 + mx * .5 + progP * .7 + .5;
    const cz = Math.cos(rz), sz = Math.sin(rz), cx_ = Math.cos(rx), sx_ = Math.sin(rx);
    const pts = [];
    for (let j = 0; j < NJ; j++) {
      const row = [];
      for (let i = 0; i < NI; i++) {
        const x = (i - (NI - 1) / 2) * sp, y = (j - (NJ - 1) / 2) * sp;
        const z = amp * (Math.sin(i * .35 + t) + Math.sin(j * .5 - t * 1.2) + Math.sin((i + j) * .25 + t * .7)) / 3;
        const xr = x * cz - y * sz, yr = x * sz + y * cz;
        const y2 = yr * cx_ - z * sx_, z2 = yr * sx_ + z * cx_;
        const k = D / (D + z2);
        row.push([W / 2 + xr * k, Hh * .52 + y2 * k * 1.0, clamp((z / amp + 1) / 2)]);
      }
      pts.push(row);
    }
    const buckets = pal.map(() => []);
    const seg = (a, b) => {
      const h = (a[2] + b[2]) / 2;
      buckets[Math.min(5, Math.floor(h * 6))].push(a[0], a[1], b[0], b[1]);
    };
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
      if (i < NI - 1) seg(pts[j][i], pts[j][i + 1]);
      if (j < NJ - 1) seg(pts[j][i], pts[j + 1][i]);
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.1;
    buckets.forEach((b, bi) => {
      if (!b.length) return;
      ctx.strokeStyle = pal[bi]; ctx.globalAlpha = bi < 3 ? .55 : .85;
      ctx.shadowColor = pal[bi]; ctx.shadowBlur = bi >= 3 ? 6 : 0;
      ctx.beginPath();
      for (let k = 0; k < b.length; k += 4) { ctx.moveTo(b[k], b[k + 1]); ctx.lineTo(b[k + 2], b[k + 3]); }
      ctx.stroke();
    });
    ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(154,161,171,.8)'; ctx.font = '500 10px JetBrains Mono, monospace'; ctx.textAlign = 'right';
    ctx.fillText('CARGA ↔ RPM', W - 14, Hh - 12);
  };
  if (RM) dibujar(.016, 2); else bucle(viz, dibujar);
});

/* ---------- Galería y lightbox ---------- */
safe('galeria', () => {
  const lb = $('#lb');
  if (!lb || !galItems.length) return;
  const img = $('#lbImg'), cap = $('#lbCap'), cnt = $('#lbCnt');
  let cur = 0;
  const mostrar = (i, dir) => {
    cur = (i + galItems.length) % galItems.length;
    const g = galItems[cur], im = $('img', g);
    img.classList.toggle('l', dir < 0);
    img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
    img.src = im.currentSrc || im.src; img.alt = im.alt;
    cap.textContent = $('.g__cap', g).textContent;
    cnt.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(galItems.length).padStart(2, '0');
  };
  const abrir = i => { mostrar(i, 1); if (lb.showModal) { if (!lb.open) lb.showModal(); } else lb.setAttribute('open', ''); };
  const cerrar = () => { if (lb.close) lb.close(); else lb.removeAttribute('open'); };
  galItems.forEach((g, i) => g.addEventListener('click', () => abrir(i)));
  $('#lbX').addEventListener('click', cerrar);
  $('#lbP').addEventListener('click', () => mostrar(cur - 1, -1));
  $('#lbN').addEventListener('click', () => mostrar(cur + 1, 1));
  lb.addEventListener('click', e => { if (e.target === lb) cerrar(); });
  document.addEventListener('keydown', e => {
    if (!lb.hasAttribute('open')) return;
    if (e.key === 'ArrowLeft') mostrar(cur - 1, -1);
    if (e.key === 'ArrowRight') mostrar(cur + 1, 1);
  });
  let sx = 0;
  lb.addEventListener('touchstart', e => { sx = e.changedTouches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) mostrar(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  }, { passive: true });
});

/* ---------- Formulario → WhatsApp ---------- */
safe('formulario', () => {
  const f = $('#form');
  if (!f) return;
  const nombre = $('#f-nombre'), veh = $('#f-veh'), msg = $('#f-msg'), chips = $('.chips', f);
  nombre.addEventListener('input', () => nombre.parentElement.classList.remove('bad'));
  $$('input[name=servicio]', f).forEach(r => r.addEventListener('change', () => chips.classList.remove('bad')));
  f.addEventListener('submit', e => {
    e.preventDefault();
    const serv = $('input[name=servicio]:checked', f);
    const okN = nombre.value.trim().length > 1;
    nombre.parentElement.classList.toggle('bad', !okN);
    chips.classList.toggle('bad', !serv);
    if (!okN) { nombre.focus(); return; }
    if (!serv) { $('input[name=servicio]', f).focus(); return; }
    if (!WHATSAPP_NUMERO) return;
    const texto = ('Hola, soy ' + nombre.value.trim() + '. Mi vehículo: ' + (veh.value.trim() || 'sin especificar') + '. Me interesa: ' + serv.value + '. ' + msg.value.trim()).trim();
    const w = window.open(waURL(texto), '_blank', 'noopener');
    if (!w) window.location.href = waURL(texto);
  });
});

/* ---------- Inclinación 3D y botones magnéticos (solo con puntero fino) ---------- */
safe('interaccion', () => {
  if (!FINE || RM) return;
  $$('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width - .5) * 2, ny = ((e.clientY - r.top) / r.height - .5) * 2;
      el.style.setProperty('--ry', (nx * 6).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-ny * 6).toFixed(2) + 'deg');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });
  $$('.btn--mag').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      const dx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1) * 8;
      const dy = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1) * 8;
      b.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
    });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });
  // cursor circular
  const cur = $('#cur');
  if (!cur) return;
  let tx = 0, ty = 0, x = 0, y = 0, on = false;
  window.addEventListener('pointermove', e => {
    tx = e.clientX; ty = e.clientY;
    if (!on) { on = true; x = tx; y = ty; cur.classList.add('on'); requestAnimationFrame(mover); }
    cur.classList.toggle('big', !!e.target.closest('a,button,summary,.g,label,[data-tilt]'));
  });
  document.addEventListener('pointerleave', () => { on = false; cur.classList.remove('on'); });
  function mover() {
    if (!on) return;
    x += (tx - x) * .2; y += (ty - y) * .2;
    cur.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    requestAnimationFrame(mover);
  }
});

/* ---------- Globo del WhatsApp flotante ---------- */
safe('globo', () => {
  const b = $('#waBubble'), x = $('#waClose');
  if (!b || !WHATSAPP_NUMERO) return;
  let cerrado = false;
  try { cerrado = sessionStorage.getItem('waCerrado') === '1'; } catch (e) { /* sin storage */ }
  if (cerrado) return;
  const t = setTimeout(() => b.classList.add('show'), 7000);
  x.addEventListener('click', () => {
    clearTimeout(t); b.classList.remove('show');
    try { sessionStorage.setItem('waCerrado', '1'); } catch (e) { /* sin storage */ }
  });
});

/* ---------- Arranque ---------- */
curtain();
actualizar();
setTimeout(revelarPorGeometria, 2000);
