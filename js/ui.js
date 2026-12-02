/* ==========================================================================
   TANAMEN RATING — componenti UI riutilizzabili (icone, avatar, grafici SVG,
   modali, toast). Nessuna libreria esterna.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Formati (italiano) ---------- */
  const f1 = n => n == null || isNaN(n) ? '–' : n.toFixed(1).replace('.', ',');
  const f2 = n => n == null || isNaN(n) ? '–' : n.toFixed(2).replace('.', ',');
  const plural = (n, one, many) => n === 1 ? one : many;
  const D = d => new Date(d + 'T12:00:00');
  const dShort = d => D(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '');
  const dNum = d => D(d).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const dLong = d => cap(D(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  const dMonth = d => cap(D(d).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }));

  /* ---------- Icone (stile linea) ---------- */
  const I = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 14v4M8.5 20h7"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.8.8 3 2.6 3 4.7"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 3.8 2.8-1.5 4.4H9.7l-1.5-4.4z"/><path d="M12 7.5V3.2M15.8 10.3l4-1.3M14.3 14.7l2.5 3.5M9.7 14.7l-2.5 3.5M8.2 10.3l-4-1.3"/>',
    assist: '<path d="M4 18c3-9 9-11 16-10"/><path d="m16 4 4 4-4 4"/>',
    star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/>',
    crown: '<path d="M3.5 8.5 7.5 13 12 6l4.5 7 4-4.5-1.5 10H5z"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4 0 2 1 2.5 1.7 2.5C11 9.5 10.5 6 12 3z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="m9 5 7 7-7 7"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    vote: '<rect x="4" y="12" width="16" height="8" rx="2"/><path d="m8 12 1.5-8h5L16 12M10 16h4"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.2 2.8 7.4 7 9 4.2-1.6 7-4.8 7-9V6z"/><path d="m9 12 2.2 2.2L15 10.5"/>',
    logout: '<path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9M15 8l4 4-4 4M19 12H9"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    up: '<path d="m5 15 7-7 7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    user: '<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="m7.5 14 3.5-4 3 2.5 4.5-6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  };
  const ic = (n, s = 20, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;

  /* ---------- Avatar ---------- */
  const GRADS = [['#8b5cf6', '#5b21b6'], ['#6366f1', '#3730a3'], ['#d946ef', '#86198f'], ['#38bdf8', '#6d28d9'],
    ['#2dd4bf', '#6366f1'], ['#fb7185', '#7e22ce'], ['#a78bfa', '#db2777'], ['#60a5fa', '#8b5cf6']];
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const avatar = (p, size = 44, cls = '') => {
    const g = GRADS[hash(p.name) % GRADS.length];
    const content = p.avatar_url
      ? `<img src="${esc(p.avatar_url)}" alt="" class="av-photo">`
      : esc(p.name.slice(0, 2).toUpperCase());

    return `<span class="av ${cls}" style="--g1:${g[0]};--g2:${g[1]};--s:${size}px" aria-hidden="true">${content}</span>`;
  };

  /* ---------- Rating: colori e pillole ---------- */
  const rcls = r => r == null ? 'r-none' : r >= 8 ? 'r-top' : r >= 7 ? 'r-good' : r >= 6 ? 'r-mid' : 'r-low';
  const rpill = (r, dec = 1, big = false) => `<span class="rpill ${rcls(r)} ${big ? 'big' : ''}">${dec === 2 ? f2(r) : f1(r)}</span>`;

  const BADGES = {
    leader: ['crown', 'Leader rating'], scorer: ['ball', 'Capocannoniere'], assist: ['assist', 'Assistman'],
    mvp: ['trophy', 'Re degli MVP'], form: ['flame', 'In forma'],
  };
  const badgeIcons = (keys = []) => keys.map(k => `<span class="bdg b-${k}" title="${BADGES[k][1]}">${ic(BADGES[k][0], 13)}</span>`).join('');
  const badgeChips = (keys = []) => keys.map(k => `<span class="chip b-${k}">${ic(BADGES[k][0], 14)}${BADGES[k][1]}</span>`).join('');

  /* ---------- Mini grafici statici ---------- */
  function spark(vals, w = 64, h = 24) {
    if (!vals || !vals.length) return '<span class="spark-empty"></span>';
    const lo = Math.min(...vals) - 0.4, hi = Math.max(...vals) + 0.4, span = hi - lo || 1;
    const pts = vals.map((v, i) => [vals.length === 1 ? w / 2 : 3 + (w - 6) * i / (vals.length - 1), 3 + (h - 6) * (1 - (v - lo) / span)]);
    const last = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
      ${pts.length > 1 ? `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" pathLength="1"/>` : ''}
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6"/></svg>`;
  }

  function gauge(v, size = 112) {
    const r = 46, c = 2 * Math.PI * r, pct = v == null ? 0 : Math.min(1, v / 10);
    return `<svg class="gauge" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
      <defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b4fe"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
      <circle class="g-bg" cx="60" cy="60" r="${r}"/>
      <circle class="g-fg" cx="60" cy="60" r="${r}" transform="rotate(-90 60 60)" style="stroke-dasharray:${c.toFixed(2)};stroke-dashoffset:${(c * (1 - pct)).toFixed(2)}"/></svg>`;
  }

  /* ---------- Grafici misurati (si ridisegnano alla larghezza reale) ---------- */
  const chartHost = (type, cfg, cls = '') => `<div class="chart ${cls}" data-chart="${esc(JSON.stringify({ type, ...cfg }))}"></div>`;
  let gid = 0;

  function lineSvg(W, { values, labels, avg }) {
    const H = 178, pad = { l: 30, r: 16, t: 20, b: 26 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, uid = ++gid;
    const all = values.concat(avg != null ? [avg] : []);
    let min = Math.max(0, Math.floor(Math.min(...all) - 0.4)), max = Math.min(10, Math.ceil(Math.max(...all) + 0.4));
    if (max - min < 3) { max = Math.min(10, min + 3); min = max - 3; }
    const X = i => pad.l + (values.length === 1 ? iw / 2 : iw * i / (values.length - 1));
    const Y = v => pad.t + ih * (1 - (v - min) / (max - min));
    const step = max - min > 5 ? 2 : 1;
    let grid = '';
    for (let t = Math.ceil(min / step) * step; t <= max; t += step)
      grid += `<line class="c-grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="c-axis" x="${pad.l - 8}" y="${(Y(t) + 3.5).toFixed(1)}" text-anchor="end">${t}</text>`;
    const pts = values.map((v, i) => [X(i), Y(v)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = pts.length > 1 ? `${line} L${pts[pts.length - 1][0].toFixed(1)} ${pad.t + ih} L${pts[0][0].toFixed(1)} ${pad.t + ih} Z` : '';
    const every = Math.ceil(values.length / 6);
    let xl = '';
    labels.forEach((l, i) => { if (i % every === 0 || i === labels.length - 1) xl += `<text class="c-axis" x="${X(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(l)}</text>`; });
    const showVals = values.length <= 9;
    const dots = pts.map((p, i) => `<circle class="c-dot ${i === pts.length - 1 ? 'last' : ''}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.4}"/>` +
      (showVals ? `<text class="c-val" x="${p[0].toFixed(1)}" y="${(p[1] - 10).toFixed(1)}" text-anchor="middle">${f1(values[i])}</text>` : '')).join('');
    const avgLine = avg != null ? `<line class="c-avg" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(avg).toFixed(1)}" y2="${Y(avg).toFixed(1)}"/><text class="c-avgt" x="${W - pad.r}" y="${(Y(avg) - 5).toFixed(1)}" text-anchor="end">media ${f2(avg)}</text>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Andamento del rating">
      <defs><linearGradient id="la${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b5cf6" stop-opacity=".38"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></linearGradient></defs>
      ${grid}${area ? `<path class="c-area" d="${area}" fill="url(#la${uid})"/>` : ''}${avgLine}
      ${pts.length > 1 ? `<path class="c-line" d="${line}" pathLength="1"/>` : ''}${dots}${xl}</svg>`;
  }

  function barsSvg(W, { labels, a, b }) {
    const H = 158, pad = { l: 26, r: 8, t: 16, b: 26 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, n = labels.length;
    const maxV = Math.max(2, ...a, ...b), step = Math.ceil(maxV / 4);
    const top = Math.ceil(maxV / step) * step;
    const Y = v => pad.t + ih * (1 - v / top);
    let grid = '';
    for (let t = 0; t <= top; t += step)
      grid += `<line class="c-grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="c-axis" x="${pad.l - 8}" y="${(Y(t) + 3.5).toFixed(1)}" text-anchor="end">${t}</text>`;
    const gw = iw / n, bw = Math.max(3, Math.min(14, gw * 0.3));
    const every = Math.ceil(n / 7);
    let bars = '', xl = '';
    for (let i = 0; i < n; i++) {
      const cx = pad.l + gw * i + gw / 2;
      [[a[i], cx - bw - 1, 'c-bar-a'], [b[i], cx + 1, 'c-bar-b']].forEach(([v, x, k]) => {
        const h = ih * v / top;
        if (v > 0) bars += `<rect class="${k}" x="${x.toFixed(1)}" y="${(pad.t + ih - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2.5" style="--d:${i * 40}ms"/>` +
          (n <= 12 ? `<text class="c-val" x="${(x + bw / 2).toFixed(1)}" y="${(pad.t + ih - h - 4).toFixed(1)}" text-anchor="middle">${v}</text>` : '');
      });
      if (i % every === 0 || i === n - 1) xl += `<text class="c-axis" x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(labels[i])}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Gol e assist per partita">${grid}${bars}${xl}</svg>`;
  }

  function mountCharts(root = document) {
    $$('.chart[data-chart]', root).forEach(el => {
      const W = Math.floor(el.clientWidth);
      if (!W || el.dataset.w == W) return;
      let cfg; try { cfg = JSON.parse(el.dataset.chart); } catch (e) { return; }
      el.innerHTML = cfg.type === 'bars' ? barsSvg(W, cfg) : lineSvg(W, cfg);
      el.dataset.w = W;
    });
  }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => mountCharts(), 150); });

  /* ---------- Animazione numeri ---------- */
  function animateCounts(root = document) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('[data-count]', root).forEach(el => {
      const to = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0;
      if (!isFinite(to)) return;
      const t0 = performance.now(), dur = 850;
      const tick = t => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (to * e).toFixed(dec).replace('.', ',');
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- Modali e toast ---------- */
  function modal({ title, html, actions = [], sheet = false }) {
    const root = $('#modal-root');
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal ${sheet ? 'sheet' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Chiudi">${ic('x', 18)}</button></div>
      <div class="modal-b">${html || ''}</div>
      ${actions.length ? '<div class="modal-f"></div>' : ''}</div>`;
    const api = {
      el: back,
      close() { document.removeEventListener('keydown', onKey); back.classList.add('out'); setTimeout(() => back.remove(), 180); },
    };
    const onKey = e => { if (e.key === 'Escape') { api.close(); api.onDismiss && api.onDismiss(); } };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-x]')) { api.close(); api.onDismiss && api.onDismiss(); } });
    const foot = $('.modal-f', back);
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.cls || 'ghost'); b.textContent = a.label;
      b.addEventListener('click', () => a.onClick(api, b));
      foot.appendChild(b);
    });
    root.appendChild(back);
    const first = $('input,textarea,select,button.primary,button.danger', back); first && setTimeout(() => first.focus(), 60);
    return api;
  }

  const confirmBox = (title, text, okLabel = 'Conferma', danger = false) => new Promise(res => {
    const m = modal({
      title, html: `<p class="modal-p">${text}</p>`,
      actions: [
        { label: 'Annulla', cls: 'ghost', onClick: a => { a.close(); res(false); } },
        { label: okLabel, cls: danger ? 'danger' : 'primary', onClick: a => { a.close(); res(true); } },
      ],
    });
    m.onDismiss = () => res(false);
  });

  const promptBox = (title, label, value = '', okLabel = 'Salva') => new Promise(res => {
    const m = modal({
      title, html: `<label class="fld"><span>${esc(label)}</span><input id="pb-in" type="text" value="${esc(value)}" maxlength="40" autocomplete="off"></label>`,
      actions: [
        { label: 'Annulla', cls: 'ghost', onClick: a => { a.close(); res(null); } },
        { label: okLabel, cls: 'primary', onClick: a => { const v = $('#pb-in', a.el).value.trim(); a.close(); res(v || null); } },
      ],
    });
    m.onDismiss = () => res(null);
    $('#pb-in', m.el).addEventListener('keydown', e => { if (e.key === 'Enter') $('.btn.primary', m.el).click(); });
  });

  function toast(msg, kind = 'ok') {
    const root = $('#toast-root'); if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.setAttribute('role', 'status');
    t.innerHTML = `${ic(kind === 'err' ? 'x' : 'check', 16)}<span>${esc(msg)}</span>`;
    root.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, kind === 'err' ? 4500 : 2800);
  }

  window.UI = {
    $, $$, esc, f1, f2, plural, dShort, dNum, dLong, dMonth, ic, avatar, rcls, rpill, BADGES, badgeIcons, badgeChips,
    spark, gauge, chartHost, mountCharts, animateCounts, modal, confirmBox, promptBox, toast,
  };
})();
