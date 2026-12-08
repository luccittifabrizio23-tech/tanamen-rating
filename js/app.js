/* ==========================================================================
   TANAMEN RATING — applicazione (viste, routing, azioni)
   Dipende da: config.js, rating.js, store.js, ui.js
   ========================================================================== */
(function () {
  'use strict';

  const U = window.UI, R = window.Rating, Store = window.TanamenStore, CONF = window.TANAMEN_CONFIG || {};
  const { $, $$, esc, f1, f2, plural, dShort, dNum, dLong, dMonth, ic, avatar, rcls, rpill, spark, gauge,
    chartHost, mountCharts, animateCounts, modal, confirmBox, promptBox, toast } = U;
  const DEMO = Store.mode === 'demo';
  function urlBase64ToUint8Array(base64String){const padding='='.repeat((4-base64String.length%4)%4);const base64=(base64String+padding).replace(/-/g,'+').replace(/_/g,'/');const raw=window.atob(base64);return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));}

  /* ---------- Stato ---------- */
  const S = {
    user: null, players: [], matches: [], allRows: [], rows: [], sMatches: [], lb: null, statsById: {},
    seasons: [], season: 'all', form: null, ballot: null, invites: {}, loadedAt: 0, thursdayStandings: [], traditori: [], proposals: [], proposalResponses: [], gazettaEditions: [], gazettaLoaded: false, gazettaDraft: null, gazettaEditingId: null, gazettaAuthors: [],
  };
  const pref = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignora */ } },
  };
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const WINTER_START = '2026-12-08';
  const WINTER_END = '2027-01-06';
  const winterCanToggle = () => todayStr() <= WINTER_END;
  function winterState() {
    if (!winterCanToggle()) return 'off';
    const saved = pref.get('tanamen_winter_theme');
    if (saved === 'theme' || saved === 'off') return saved;
    if (saved === 'snow') return 'theme'; // compatibilità con la vecchia modalità a tre stati
    return todayStr() >= WINTER_START ? 'theme' : 'off';
  }
  let condorFlybyTimer = null;
  function scheduleCondorFlyby() {
    if (condorFlybyTimer) return;
    const launch = () => {
      const img = document.createElement('img');
      img.className = 'condor-flyby';
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      img.src = (winterThemeActive() ? 'assets/condor-user-santa.png' : 'assets/condor-user-standard.png') + '?v=20261204-condor-fix';
      document.body.appendChild(img);
      img.addEventListener('animationend', () => img.remove(), { once: true });
      condorFlybyTimer = setTimeout(() => { condorFlybyTimer = null; scheduleCondorFlyby(); }, 12000 + Math.random() * 26000);
    };
    condorFlybyTimer = setTimeout(() => { condorFlybyTimer = null; launch(); }, 8000 + Math.random() * 18000);
  }
  const winterThemeActive = () => winterState() === 'theme';
  const winterSnowActive = () => winterState() === 'theme';
  function applyWinterEffects() {
    scheduleCondorFlyby();
    const state = winterState();
    document.body.classList.toggle('winter-theme', state === 'theme');
    document.body.classList.toggle('winter-snow-active', state === 'theme');
    let snow = document.getElementById('winter-snow');
    if (state === 'theme') {
      if (!snow) {
        snow = document.createElement('div');
        snow.id = 'winter-snow';
        snow.setAttribute('aria-hidden', 'true');
        const mobile = window.matchMedia && window.matchMedia('(max-width: 600px)').matches;
        const count = mobile ? 36 : 58;
        for (let i = 0; i < count; i++) {
          const flake = document.createElement('span');
          flake.className = 'winter-flake';
          const img = document.createElement('img');
          img.src = `assets/winter-flake-${Math.random() < .5 ? 'a' : 'b'}.webp`;
          img.alt = '';
          flake.appendChild(img);
          const size = 8 + Math.random() * (mobile ? 12 : 18);
          flake.style.cssText = `--x:${Math.random()*100}%;--size:${size}px;--duration:${8+Math.random()*7}s;--delay:${-Math.random()*15}s;--drift:${-45+Math.random()*90}px;--spin:${Math.round(-240+Math.random()*480)}deg;--alpha:${.24+Math.random()*.36}`;
          snow.appendChild(flake);
        }
        document.body.insertBefore(snow, document.body.firstChild);
      }
    } else if (snow) snow.remove();

    const logo = document.querySelector('.topbar .logo');
    if (logo) {
      let lights = logo.querySelector('.winter-lights');
      if (state === 'theme') {
        if (!lights) {
          lights = document.createElement('img');
          lights.className = 'winter-lights';
          lights.src = 'assets/winter-lights.png';
          lights.alt = '';
          lights.setAttribute('aria-hidden', 'true');
          logo.appendChild(lights);
        }
      } else if (lights) lights.remove();
      let winterLogo = logo.querySelector('.winter-logo');
      if (state === 'theme') {
        if (!winterLogo) {
          winterLogo = document.createElement('img');
          winterLogo.className = 'winter-logo';
          winterLogo.src = 'assets/tanamen-christmas-logo.png';
          winterLogo.alt = 'TANAMEN, edizione natalizia';
          logo.appendChild(winterLogo);
        }
      } else if (winterLogo) winterLogo.remove();
    }
    const toggle = document.getElementById('winter-toggle');
    if (toggle) {
      const label = state === 'theme' ? 'Disattiva modalità natalizia' : 'Attiva modalità natalizia';
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('aria-pressed', state === 'off' ? 'false' : 'true');
      toggle.textContent = '❄';
      toggle.classList.toggle('is-on', state !== 'off');
      toggle.hidden = !winterCanToggle();
    }
  }
  const P = id => S.players.find(p => p.id === id);
  const M = id => S.matches.find(m => m.id === id);
  const byDateDesc = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
  const isMainAdmin = () => !!(S.user && S.user.isAdmin);
  const isViceAdmin = () => !!(S.user && S.user.isViceAdmin);
  const isAdmin = () => isMainAdmin() || isViceAdmin();
  const canPublishGazetta = () => isAdmin() || S.gazettaAuthors.includes(myId());
  const myId = () => (S.user && S.user.playerId) || null;
  const mvpRow = mid => S.allRows.find(r => r.matchId === mid && r.mvp);
  const seasonText = () => S.season === 'all' ? 'Tutte le stagioni' : 'Stagione ' + R.seasonLabel(S.season);
  const playerEmoji = name => ({ condor: '🦅', jon: '🦀', supino: '🐙', tapiro: '🧢', mike: '⚡️', gatto: '😸' })[String(name || '').trim().toLowerCase()] || '';
  const ROLE_OPTIONS = ['Attaccante', 'Difensore', 'Centrocampista', 'Portiere'];
  const playerRoles = p => Array.isArray(p && p.roles) ? p.roles.filter(r => ROLE_OPTIONS.includes(r)).slice(0, 2) : [];
  let _i = 0;
  let thursdayMode = false;
  let thursdayPoll = null;
  let appPoll = null;
  let appPollBusy = false;
  let liveChannel = null;
  let liveRefreshBusy = false;
  let liveRefreshTimer = null;
  let thursdaySyncBusy = false;
  let lastThursdayMode = null;
  let thursdayDraft = null;
  let dashboardStandingTab = 'general';
  const rise = () => `style="--i:${_i++}"`;

  function applyThursdayMode() {
    if (lastThursdayMode !== !!thursdayMode) {
      document.body.classList.remove('theme-shift'); void document.body.offsetWidth; document.body.classList.add('theme-shift');
      window.setTimeout(() => document.body.classList.remove('theme-shift'), 850);
      lastThursdayMode = !!thursdayMode;
    }
    document.body.classList.toggle('thursday-mode', !!thursdayMode);
    const welcomeSubtitle = $('.welcome-subtitle');
    if (welcomeSubtitle) welcomeSubtitle.textContent = thursdayMode ? 'Buon giovedì!' : 'La tua squadra. I tuoi voti. Le tue statistiche.';
    const toggle = $('#thursday-toggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', thursdayMode ? 'true' : 'false');
      toggle.innerHTML = `${thursdayMode ? '⚡' : '🌙'}${thursdayMode ? 'Modalità infuocata attiva' : 'Attiva modalità infuocata'}`;
      toggle.classList.toggle('is-on', thursdayMode);
    }
  }
  async function syncThursdayMode() {
    if (thursdaySyncBusy) return;
    thursdaySyncBusy = true;
    try {
      const next = !!(await Store.getThursdayMode());
      let changed = next !== thursdayMode;
      if (changed) { thursdayMode = next; applyThursdayMode(); }
      if (next) {
        try {
          const standings = await Store.getThursdayStandings();
          if (JSON.stringify(standings) !== JSON.stringify(S.thursdayStandings)) {
            S.thursdayStandings = standings; thursdayDraft = null; changed = true;
          }
        } catch (_) { /* La migrazione della classifica può non essere ancora stata eseguita. */ }
      }
      if (changed && S.user) route();
    }
    catch (e) { /* Il tema resta invariato se la tabella non è stata ancora configurata. */ }
    finally { thursdaySyncBusy = false; }
  }
  function startThursdaySync() {
    if (thursdayPoll) clearInterval(thursdayPoll);
    syncThursdayMode();
    thursdayPoll = setInterval(() => {
      if (document.visibilityState === 'visible' && S.user) syncThursdayMode();
    }, 12000);
  }

  async function refreshSharedData(source = 'realtime') {
    if (!S.user || liveRefreshBusy || (source === 'realtime' && appPollBusy)) return;
    const active = document.activeElement;
    if (source === 'realtime' && ((active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) || document.querySelector('.modal-backdrop, .modal'))) return;
    liveRefreshBusy = true;
    const signature = () => JSON.stringify([S.players, S.matches, S.proposals, S.proposalResponses,
      (S.proposals || []).map(p => p.status === 'open' && Date.now() >= new Date(p.expires_at || new Date(new Date(p.created_at || Date.now()).getTime() + 24 * 24 * 3600000)).getTime())]);
    const before = signature();
    try {
      await reload();
      try { await loadProposalData(); } catch (_) {}
      if (signature() !== before) {
        const scrollTop = window.scrollY;
        renderHeader();
        route();
        window.scrollTo(0, scrollTop);
      }
    } catch (err) {
      console.warn(`Aggiornamento ${source} non riuscito`, err);
    } finally { liveRefreshBusy = false; }
  }

  function startRealtimeSubscription() {
    if (!Store.sb || !S.user) return;
    if (liveChannel) { try { Store.sb.removeChannel(liveChannel); } catch (_) {} }
    const tables = ['matches','match_players','vote_ballots','votes','players','match_proposals','match_proposal_responses'];
    let channel = Store.sb.channel('tanamen-live-updates');
    for (const table of tables) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        if (liveRefreshTimer) clearTimeout(liveRefreshTimer);
        liveRefreshTimer = setTimeout(() => refreshSharedData('Realtime'), 250);
      });
    }
    liveChannel = channel.subscribe(status => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('Realtime Supabase non disponibile: resta attivo il controllo ogni 7 secondi.');
      }
    });
  }

  function startAppPolling() {
    if (appPoll) clearInterval(appPoll);
    appPoll = setInterval(async () => {
      if (document.visibilityState !== 'visible' || !S.user || appPollBusy) return;
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      if (document.querySelector('.modal-backdrop, .modal')) return;
      if (appPollBusy) return;
      appPollBusy = true;
      try { await refreshSharedData('periodico'); }
      finally { appPollBusy = false; }
    }, 7000);
  }

  function recompute() {
    S.allRows = R.buildRows(S.matches.filter(m => m.status !== 'bozza'));
    const cur = R.seasonOf(todayStr());
    S.seasons = [...new Set(S.matches.map(m => R.seasonOf(m.date)).concat(cur))].sort((a, b) => b - a);
    if (S.season !== 'all' && !S.seasons.includes(S.season)) S.season = 'all';
    const inS = d => S.season === 'all' || R.seasonOf(d) === S.season;
    S.rows = S.allRows.filter(r => inS(r.date));
    S.sMatches = S.matches.filter(m => inS(m.date));
    S.lb = R.leaderboards(S.players, S.rows);
    S.statsById = Object.fromEntries(S.lb.list.map(s => [s.player.id, s]));
  }

  async function reload() {
    const d = await Store.loadAll();
    S.players = d.players; S.matches = d.matches; S.loadedAt = Date.now();
    recompute();
  }

  async function run(fn, okMsg) {
    try { await fn(); await reload(); route(); if (okMsg) toast(okMsg); return true; }
    catch (e) { toast(e.message || 'Operazione non riuscita', 'err'); return false; }
  }

  /* ======================================================================
     Componenti di vista
     ====================================================================== */
  const section = (title, right = '') => `<div class="sec-h"><h2>${title}</h2>${right}</div>`;
  const more = (href, label = 'Vedi tutto') => `<a class="more" href="${href}">${label}${ic('chev', 14)}</a>`;
  const empty = (icon, text, sub = '') => `<div class="empty">${ic(icon, 30)}<p>${text}</p>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const notFound = msg => `<div class="card">${empty('shield', msg || 'Pagina non trovata')}<a class="btn ghost block" href="#/">Torna alla dashboard</a></div>`;

  function statusPill(m) {
    if (m.status === 'aperta') return '<span class="st st-open"><i></i>Votazioni aperte</span>';
    if (m.status === 'bozza') return '<span class="st st-draft">Bozza</span>';
    return `<span class="st st-closed">${ic('lock', 12)}Conclusa</span>`;
  }

  function lrow(s, rank) {
    const p = s.player, me = p.id === myId();
    return `<a class="lrow ${me ? 'me' : ''}" href="#/giocatore/${p.id}" ${rise()}>
      <span class="rank ${rank <= 3 ? 'r' + rank : ''}">${rank}</span>${avatar(p, 40)}
      <span class="lname"><b>${esc(p.name)}${me ? '<em>tu</em>' : ''}${U.badgeIcons(S.lb.badges[p.id])}</b>
        <small>${s.games} pres · ${s.goals} gol · ${s.assists} ass</small></span>
      <span class="lspark">${spark(s.last5)}</span>
      <span class="lval">${s.avgRating != null ? rpill(s.avgRating, 2) : '<span class="rpill r-none">–</span>'}${s.provisional && s.avgRating != null ? '<small>provv.</small>' : ''}</span></a>`;
  }

  function matchCard(m) {
    const mv = m.status === 'chiusa' ? mvpRow(m.id) : null, mp = mv && P(mv.playerId);
    let foot;
    if (mp) foot = `<span class="mc-mvp">${ic('trophy', 13)} MVP <b>${esc(mp.name)}</b> ${rpill(mv.rating, 1)}</span>`;
    else if (m.status === 'aperta') foot = `<span class="mc-f">${ic('vote', 14)} ${m.ballots.length}/${m.participants.length} hanno votato</span>`;
    else if (m.status === 'bozza') foot = '<span class="mc-f">Votazioni non ancora aperte</span>';
    else foot = '<span class="mc-f">Rating non disponibile</span>';
    const mine = m.participants.find(p => p.playerId === myId());
    const myE = mine && m.status === 'chiusa' ? R.computeMatch(m).entries.find(e => e.playerId === myId()) : null;
    return `<a class="card mcard" href="#/partita/${m.id}" ${rise()}>
      <div class="mc-top"><span class="mc-date">${dShort(m.date)} <small>${D_DOW(m.date)}</small></span>${statusPill(m)}</div>
      <div class="mc-score"><span class="t">${esc(m.teamA)}</span><b>${m.scoreA ?? '–'}</b><i>:</i><b>${m.scoreB ?? '–'}</b><span class="t r">${esc(m.teamB)}</span></div>
      <div class="mc-foot">${foot}${myE && myE.rating != null ? `<span class="mc-me">Tu ${rpill(myE.rating, 1)}</span>` : ''}</div></a>`;
  }
  const D_DOW = d => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');

  /* ======================================================================
     DASHBOARD
     ====================================================================== */
  function openBanners() {
    return S.matches.filter(m => m.status === 'aperta').sort(byDateDesc).map(m => {
      const mine = m.participants.some(p => p.playerId === myId()), voted = m.ballots.includes(myId());
      let msg, cta;
      if (mine && !voted) { msg = 'Tocca a te: vota i tuoi compagni'; cta = 'Vota ora'; }
      else if (mine) { msg = 'Voto inviato, grazie! Attendi gli altri'; cta = 'Dettagli'; }
      else { msg = 'Votazioni in corso'; cta = isAdmin() ? 'Gestisci' : 'Dettagli'; }
      return `<a class="card banner ${mine && !voted ? 'hot' : ''}" href="#/partita/${m.id}" ${rise()}>
        <span class="b-ic">${ic('vote', 22)}</span>
        <span class="b-tx"><b>${msg}</b><small>${dShort(m.date)} · ${m.ballots.length}/${m.participants.length} hanno votato</small></span>
        <span class="b-cta">${cta}${ic('chev', 14)}</span></a>`;
    }).join('');
  }

  function topCard(title, icon, arr, val, unit, tab) {
    const a = arr[0];
    if (!a || !val(a)) return `<div class="card top" ${rise()}><span class="top-l">${ic(icon, 15)}${title}</span><p class="muted-s">Ancora nessun dato</p></div>`;
    const rest = arr.slice(1, 3).filter(x => val(x) > 0).map((s, i) => `<li><span>${i + 2}°</span><em>${esc(s.player.name)}</em><b>${val(s)}</b></li>`).join('');
    return `<a class="card top" href="#/classifiche/${tab}" ${rise()}>
      <span class="top-l">${ic(icon, 15)}${title}</span>
      <div class="top-main">${avatar(a.player, 46, 'ring')}<div><b class="top-n">${esc(a.player.name)}</b>
        <span class="top-v"><strong data-count="${val(a)}">${val(a)}</strong> ${unit}</span></div></div>
      ${rest ? `<ul class="top-rest">${rest}</ul>` : ''}</a>`;
  }

  function renderThursdayDashboard() {
    const totals = new Map(S.players.map(p => [p.id, { goals: 0, assists: 0 }]));
    S.matches.filter(m => m.thursdayModeAtCreation && m.status !== 'bozza').forEach(m => (m.participants || []).forEach(p => {
      const t = totals.get(p.playerId); if (t) { t.goals += Number(p.goals) || 0; t.assists += Number(p.assists) || 0; }
    }));
    const byId = new Map(S.players.map(p => [p.id, p]));
    const saved = (S.thursdayStandings || []).filter(id => byId.has(id));
    const order = [...saved, ...S.players.map(p => p.id).filter(id => !saved.includes(id))];
    return order.slice(0, 8).map((id, i) => {
      const p = byId.get(id), t = totals.get(id) || { goals: 0, assists: 0 };
      return `<div class="thursday-home-row"><span class="rank ${i < 3 ? `r${i+1}` : ''}">${i+1}</span>${avatar(p, 32)}<b>${esc(p.name)}</b><small>⚽ ${t.goals} · ➶ ${t.assists}</small></div>`;
    }).join('') || empty('trophy', 'Nessun giocatore');
  }

  function viewHome() {
    _i = 0;
    const lb = S.lb, me = myId() ? S.statsById[myId()] : null;
    const real = S.sMatches.filter(m => m.status !== 'bozza');
    const closed = real.filter(m => m.status === 'chiusa').sort(byDateDesc);
    const last = closed[0];
    const rated = S.rows.filter(r => r.rating != null);
    const teamAvg = rated.length ? rated.reduce((s, r) => s + r.rating, 0) / rated.length : null;
    const goals = S.rows.reduce((s, r) => s + r.goals, 0);
    const assists = S.rows.reduce((s, r) => s + r.assists, 0);

    let h = openBanners();
    const welcomePlayer = P(myId());
    const welcomeName = welcomePlayer && welcomePlayer.name ? welcomePlayer.name : (S.user && S.user.email ? S.user.email.split('@')[0] : 'Tanamen');
  const welcomeEmoji = playerEmoji(welcomeName);
    h += `<div class="home-welcome" ${rise()}><span class="welcome-kicker">TANAMEN · ${seasonText()}</span><h2>Bentornato, <em class="welcome-name">${esc(welcomeName)}</em><span class="welcome-emoji" aria-hidden="true">${welcomeEmoji}</span></h2><p class="welcome-subtitle">${thursdayMode ? 'Buon giovedì!' : 'La tua squadra. I tuoi voti. Le tue statistiche.'}</p></div>`;
    h += `<section class="card hero" ${rise()}><div class="hero-bg" aria-hidden="true"></div>
      <div class="hero-l"><span class="eyebrow">${seasonText()}</span>
        <h1>Media rating<br>stagionale</h1>
        <div class="hero-mini"><span><b>${real.length}</b>partite</span><span><b>${goals}</b>gol</span><span><b>${assists}</b>assist</span></div></div>
      <div class="hero-g">${gauge(teamAvg, 124)}<span class="g-num">${teamAvg != null ? `<strong data-count="${teamAvg.toFixed(2)}" data-dec="2">${f2(teamAvg)}</strong>` : '<strong>–</strong>'}<small>su 10</small></span></div></section>`;

    if (me && me.games) {
      const rank = lb.byRating.findIndex(s => s.player.id === me.player.id) + 1;
      const d = me.formDelta;
      h += `<a class="card me-card" href="#/giocatore/${me.player.id}" ${rise()}>${avatar(me.player, 46, 'ring')}
        <span class="me-t"><small>Il tuo rendimento</small><b>${esc(me.player.name)}${rank && me.avgRating != null ? ` · #${rank}` : ''}</b></span>
        ${d != null ? `<span class="trend ${d >= 0 ? 'up' : 'down'}">${ic(d >= 0 ? 'up' : 'down', 14)}${f2(Math.abs(d))}</span>` : ''}
        ${me.avgRating != null ? rpill(me.avgRating, 2, true) : ''}</a>`;
    }

    if (last) {
      const mv = mvpRow(last.id), mp = mv && P(mv.playerId);
      h += `<section class="card last" ${rise()}>
        <div class="last-top"><span class="eyebrow">Ultima partita · ${dShort(last.date)}</span>${statusPill(last)}</div>
        <div class="scoreb"><div class="sb-t"><i class="tdot a"></i>${esc(last.teamA)}</div>
          <div class="sb-s"><b>${last.scoreA ?? '–'}</b><span>–</span><b>${last.scoreB ?? '–'}</b></div>
          <div class="sb-t r">${esc(last.teamB)}<i class="tdot b"></i></div></div>
        ${mp ? `<a class="mvp mvp-reveal" href="#/giocatore/${mp.id}">${avatar(mp, 52, 'ring')}
          <span class="mvp-n"><b>${esc(mp.name)} <span class="mvp-l">${ic('trophy', 13)} MVP</span></b><small>${mv.goals} gol · ${mv.assists} assist · voto ${f2(mv.voteAvg)}</small></span>${rpill(mv.rating, 2, true)}</a>` : ''}
        <a class="btn ghost block" href="#/partita/${last.id}">Dettagli partita${ic('chev', 14)}</a></section>`;
    } else {
      h += `<section class="card" ${rise()}>${empty('cal', 'Nessuna partita conclusa', isAdmin() ? 'Crea la prima partita dalla sezione Partite.' : 'Appena l\'amministratore chiude le votazioni vedrai qui l\'MVP.')}</section>`;
    }

    h += `<div class="grid2">${topCard('Capocannoniere', 'ball', lb.scorers, s => s.goals, 'gol', 'scorers')}${topCard('Assistman', 'assist', lb.assisters, s => s.assists, 'assist', 'assists')}</div>`;

    // Podio stagionale: primi tre rating con stile 2.0
    const podium = lb.byRating.filter(x => x.avgRating != null).slice(0, 3);
    if (podium.length) {
      h += section('Podio Tanamen', more('#/classifiche'));
      h += `<div class="podium">${podium.map((s, i) => `<a class="podium-item p${i+1}" href="#/giocatore/${s.player.id}">${i===0?'<span class="podium-crown">♛</span>':''}<span class="podium-rank">${i+1}</span>${avatar(s.player, 48, 'ring')}<b>${esc(s.player.name)}</b>${rpill(s.avgRating,2)}<small>${s.ratedGames} valutate</small></a>`).join('')}</div>`;
    }
    h += `<a class="card hall-link" href="#/hall"><span class="hall-icon">♜</span><span><b>Hall of Fame</b><small>Record, MVP e storia del Tanamen</small></span>${ic('chev',16)}</a>`;
    h += `<a class="card gazettanamen-link" href="#/gazzettanamen" aria-label="Apri Gazzettanamen">
      <span class="gazetta-paper-icon" aria-hidden="true">📰</span>
      <span class="gazetta-link-copy"><small>NUOVA SEZIONE</small><b>Gazzettanamen</b><span>Il giornale ufficiale del Tanamen</span></span>
      <span class="gazetta-link-tag">NUOVO</span>${ic('chev',16)}
    </a>`;
    h += `<a class="card tactics-home-link" href="#/tattiche"><span class="tactics-home-ball">♟</span><span class="tactics-home-copy"><small>MODALITÀ GIOVEDÌ</small><b>TATTICHE</b><span>Disegna la formazione e prova i ruoli</span></span><span class="tactics-new-tag">NUOVO</span>${ic('chev',16)}</a>`;
    const showingThursday = dashboardStandingTab === 'thursday';
    h += `<section class="dashboard-standings">
      <div class="dashboard-standing-switch" role="group" aria-label="Scegli classifica">
        <button type="button" class="standing-switch-btn ${!showingThursday ? 'is-active' : ''}" data-act="dashboard-standing" data-kind="general" aria-pressed="${!showingThursday}">Classifica generale</button>
        <button type="button" class="standing-switch-btn ${showingThursday ? 'is-active' : ''}" data-act="dashboard-standing" data-kind="thursday" aria-pressed="${showingThursday}">Classifica Giovedì</button>
      </div>
      <section class="standing-panel">${section(showingThursday ? 'Classifica Giovedì' : 'Classifica generale', more(showingThursday ? '#/classifiche/thursday' : '#/classifiche'))}<div class="card list">${showingThursday ? renderThursdayDashboard() : (lb.byRating.slice(0, 8).map((s, i) => lrow(s, i + 1)).join('') || empty('users', 'Nessun giocatore'))}</div></section>
    </section>`;

    const fm = lb.form.slice(0, 3);
    if (fm.length) {
      h += section('In forma', more('#/classifiche/form'));
      h += `<div class="formrow">${fm.map(s => `<a class="card fcard" href="#/giocatore/${s.player.id}" ${rise()}>${ic('flame', 16, 'fl')}${avatar(s.player, 40, 'ring')}<b>${esc(s.player.name)}</b>
        ${rpill(s.formAvg, 2)}<small class="${s.formDelta >= 0 ? 'up' : 'down'}">${s.formDelta >= 0 ? '▲' : '▼'} ${f2(Math.abs(s.formDelta))}</small></a>`).join('')}</div>`;
    }

    const trend = R.teamTrend(S.sMatches);
    h += section('Andamento della squadra');
    h += `<div class="card chart-card" ${rise()}>${trend.length >= 2
      ? chartHost('line', { values: trend.map(t => +t.avg.toFixed(2)), labels: trend.map(t => dNum(t.date)) })
      : empty('chart', 'Servono almeno 2 partite concluse')}<small class="cap">Rating medio di tutti i giocatori, partita per partita</small></div>`;
    return h;
  }

  /* ======================================================================
     PARTITE
     ====================================================================== */
  function viewMatches() {
    _i = 0;
    const list = S.sMatches.filter(m => m.status !== 'bozza' || isAdmin()).sort(byDateDesc);
    let h = `<div class="page-h"><h1>Partite</h1><div class="row-actions"><a class="btn ghost sm" href="#/proponi">⚽ Proponi partita</a>${isAdmin() ? `<a class="btn primary sm" href="#/partita/nuova">${ic('plus', 16)}Nuova</a>` : ''}</div></div>`;
    if (!list.length) return h + `<div class="card">${empty('cal', 'Nessuna partita in ' + (S.season === 'all' ? 'archivio' : 'questa stagione'), isAdmin() ? 'Premi «Nuova» per registrare la prima.' : '')}</div>`;
    let cur = '';
    for (const m of list) {
      const k = m.date.slice(0, 7);
      if (k !== cur) { cur = k; h += `<h3 class="month">${dMonth(m.date)}</h3>`; }
      h += matchCard(m);
    }
    return h;
  }

  function viewProposals() {
    const rows = S.proposals || [];
    const fmt = d => d ? new Date(d).toLocaleString('it-IT',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Data da definire';
    const cards = rows.map(pr => {
      const proposer = P(pr.proposer_id)?.name || 'Giocatore';
      const expired = pr.status === 'open' && new Date(pr.expires_at || new Date(new Date(pr.created_at || Date.now()).getTime()+24*24*60*60*1000)) <= new Date();
      const status = expired ? 'expired' : pr.status;
      const responses = (S.proposalResponses || []).filter(r => r.proposal_id === pr.id);
      const group = answer => responses.filter(r => r.answer === answer).map(r => esc(P(r.player_id)?.name || 'Giocatore'));
      const yesNames = group('yes'), noNames = group('no'), maybeNames = group('maybe');
      const canDelete = (status === 'open' || status === 'expired') && (pr.proposer_id === myId() || isAdmin());
      const expiryText = status === 'open' ? `<small class="proposal-expiry">Scade tra ${Math.max(0,Math.ceil((new Date(pr.expires_at || new Date(new Date(pr.created_at || Date.now()).getTime()+24*24*60*60*1000))-Date.now())/(24*3600000)))} giorni</small>` : '';
      const myResponse = responses.find(r => r.player_id === myId())?.answer;
      const names = (arr, emptyText) => arr.length ? arr.join(', ') : emptyText;
      return `<article class="card proposal-card"><div class="mc-top"><span class="mc-date">${fmt(pr.proposed_at)}</span><span class="pill ${status==='confirmed'?'closed':status==='cancelled'?'draft':status==='expired'?'draft':'open'}">${status==='confirmed'?'Confermata':status==='cancelled'?'Annullata':status==='expired'?'Scaduta':'In attesa'}</span></div><h3>${esc(pr.place || 'Campo da definire')}</h3><p class="muted-s">Proposta da ${esc(proposer)}${pr.notes ? ' · '+esc(pr.notes) : ''}</p>
        <div class="proposal-counts"><span>😁 ${yesNames.length} presenti</span><span>☹️ ${noNames.length} assenti</span><span>🤔 ${maybeNames.length} in forse</span>${expiryText}</div>
        <div class="proposal-roster"><p><b>Presenti:</b> ${names(yesNames,'Nessuno')}</p><p><b>Assenti:</b> ${names(noNames,'Nessuno')}</p><p><b>In forse:</b> ${names(maybeNames,'Nessuno')}</p></div>
        ${status==='open' && pr.proposer_id!==myId() ? `<div class="ab-row"><button class="btn sm ${myResponse==='yes'?'primary':'ghost'}" data-act="proposal-answer" data-id="${pr.id}" data-answer="yes">Ci sono</button><button class="btn sm ${myResponse==='no'?'primary':'ghost'}" data-act="proposal-answer" data-id="${pr.id}" data-answer="no">Non ci sono</button><button class="btn sm ${myResponse==='maybe'?'primary':'ghost'}" data-act="proposal-answer" data-id="${pr.id}" data-answer="maybe">Forse</button></div>`:''}
        ${status==='open' && isAdmin() ? `<button class="btn sm gold block" data-act="proposal-confirm" data-id="${pr.id}">Conferma e aggiungi al calendario</button>`:''}${canDelete ? `<button class="btn sm danger block" data-act="proposal-delete" data-id="${pr.id}">Elimina proposta</button>`:''}</article>`;
    }).join('');
    return `<div class="page-h"><h1>Proponi partita</h1><a class="btn ghost sm" href="#/partite">← Partite</a></div><section class="card proposal-form"><p class="muted-s">Proponi una data: la squadra può rispondere sì, no o forse. L’amministratore conferma la partita.</p><label>Data e ora<input id="proposal-date" type="datetime-local" required></label><label>Campo / luogo<input id="proposal-place" maxlength="120" placeholder="Dove giochiamo?"></label><label>Note<textarea id="proposal-notes" maxlength="500" rows="2" placeholder="Eventuali dettagli"></textarea></label><button class="btn primary block" data-act="proposal-create">Invia proposta</button></section><h2 class="section-title">Proposte della squadra</h2>${cards || `<div class="card">${empty('cal','Nessuna proposta ancora','Proponi una data per organizzare la prossima partita.')}</div>`}`;
  }

  async function loadProposalData() {
    if (DEMO || !Store.sb || !myId()) { S.proposals=[]; S.proposalResponses=[]; return; }
    const [p,r] = await Promise.all([Store.sb.from('match_proposals').select('*').order('created_at',{ascending:false}),Store.sb.from('match_proposal_responses').select('*')]);
    if (p.error) throw p.error; if (r.error) throw r.error;
    S.proposals=p.data||[]; S.proposalResponses=r.data||[];
  }

  async function notifyProposal(event, id) {
    try {
      const cfg=window.TANAMEN_CONFIG||{}; const token=await Store.getAccessToken();
      const response = await fetch(cfg.SUPABASE_URL+'/functions/v1/send-proposal-push',{method:'POST',headers:{apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({event,proposal_id:id})});
      if (!response.ok) console.warn('Invio push proposta non riuscito:', await response.text());
    } catch (_) { /* la proposta resta salvata anche se il push non parte */ }
  }

  function breakdown(e) {
    const c = e.contrib;
    return `<div class="brk"><div class="brk-bar" aria-hidden="true"><i class="k1" style="width:${(c.votes * 10).toFixed(1)}%"></i><i class="k2" style="width:${(c.off * 10).toFixed(1)}%"></i></div>
      <div class="brk-grid">
        <div><span class="kd k1"></span><small>Voto dei compagni</small><b>${f2(e.voteAvg)}</b><em>${f2(c.votes)}</em></div>
        <div><span class="kd k2"></span><small>Bonus gol/assist</small><b>${f2(e.off)}</b><em>+${f2(c.off)}</em></div>
      </div>
      <div class="brk-foot"><span>${e.voteCount} ${plural(e.voteCount, 'voto ricevuto', 'voti ricevuti')}</span><a href="#/giocatore/${e.playerId}">Profilo${ic('chev', 12)}</a></div></div>`;
  }

  function rosterRow(e, m) {
    const p = P(e.playerId); if (!p) return '';
    const has = e.rating != null;
    return `<div class="rrow ${e.mvp ? 'mvp' : ''} ${has ? 'tap' : ''}" ${has ? 'data-act="toggle-row"' : ''}>
      <div class="rr-main">${avatar(p, 38)}
        <span class="rr-n"><b>${esc(p.name)}${p.id === myId() ? '<em>tu</em>' : ''}</b>
          <small>${e.goals ? `<span>${ic('ball', 12)}${e.goals}</span>` : ''}${e.assists ? `<span>${ic('assist', 12)}${e.assists}</span>` : ''}${!e.goals && !e.assists ? '–' : ''}</small></span>
        ${e.mvp ? `<span class="mvp-tag">${ic('trophy', 12)}MVP</span>` : ''}
        ${has ? rpill(e.rating, 2) : (m.status === 'chiusa' ? '<span class="rpill r-none">n/d</span>' : '')}</div>
      ${has ? breakdown(e) : ''}</div>`;
  }

  function adminBar(m) {
    const b = (act, label, icon, cls = 'ghost') => `<button class="btn sm ${cls}" data-act="${act}" data-id="${m.id}">${ic(icon, 15)}${label}</button>`;
    const main = m.status === 'bozza' ? b('m-open', 'Apri votazioni', 'vote', 'primary')
      : m.status === 'aperta' ? b('m-close', 'Chiudi votazioni', 'lock', 'primary') : b('m-reopen', 'Riapri votazioni', 'vote');
    return `<div class="card adminbar" ${rise()}><span class="eyebrow">${ic('shield', 14)}Amministratore</span>
      <div class="ab-row">${main}${b('m-edit', 'Modifica', 'edit')}${b('m-del', 'Elimina', 'trash', 'danger-g')}</div></div>`;
  }

  function renderVote(m) {
    const b = S.ballot;
    const others = m.participants.filter(p => p.playerId !== myId()).map(p => P(p.playerId)).filter(Boolean);
    const done = Object.keys(b.votes).length;
    const rows = others.map(p => {
      const sel = b.votes[p.id];
      return `<div class="vrow"><div class="vr-p">${avatar(p, 34)}<b>${esc(p.name)}</b>${sel ? `<span class="vr-v ${rcls(sel)}">${sel}</span>` : '<span class="vr-v none">da votare</span>'}</div>
        <div class="vchips" role="radiogroup" aria-label="Voto per ${esc(p.name)}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n =>
          `<button type="button" class="vc ${sel === n ? 'on ' + rcls(n) : ''}" data-act="vote-pick" data-p="${p.id}" data-v="${n}" role="radio" aria-checked="${sel === n}" aria-label="${n}">${n}</button>`).join('')}</div></div>`;
    }).join('');
    return `<div class="vote-h">${ic('vote', 22)}<div><h3>Vota i tuoi compagni</h3><p>Assegna a ogni compagno un voto da 1 a 10 in base alla prestazione della partita. 1–4: sotto tono · 5–6: nella media · 7–8: ottima · 9–10: straordinaria.</p><p class="vote-rules">I voti sono anonimi: non puoi votare te stesso e non puoi modificarli dopo aver premuto <b>Invia voti</b>. L’amministratore vede chi ha votato, ma non i singoli voti prima della chiusura.</p></div></div>
      ${rows}<div class="vote-f"><span class="vote-c"><b>${done}</b>/${others.length} votati</span>
      <button class="btn primary" data-act="vote-submit" ${done < others.length ? 'disabled' : ''}>Invia voti</button></div>`;
  }

  function viewMatch(id) {
    _i = 0;
    const m = M(id);
    if (!m || (m.status === 'bozza' && !isAdmin())) return notFound('Partita non trovata');
    const { entries } = R.computeMatch(m);
    const mine = m.participants.some(p => p.playerId === myId());
    const voted = m.ballots.includes(myId());
    const tot = m.participants.length, n = m.ballots.length;

    let h = `<a class="back" href="#/partite">${ic('back', 16)}Partite</a>`;
    h += `<section class="card last" ${rise()}><div class="last-top"><span class="eyebrow">${dLong(m.date)}${m.place ? ' · ' + esc(m.place) : ''}</span>${statusPill(m)}</div>
      <div class="scoreb"><div class="sb-t"><i class="tdot a"></i>${esc(m.teamA)}</div>
        <div class="sb-s"><b>${m.scoreA ?? '–'}</b><span>–</span><b>${m.scoreB ?? '–'}</b></div>
        <div class="sb-t r">${esc(m.teamB)}<i class="tdot b"></i></div></div>
      ${m.notes ? `<p class="notes">${esc(m.notes)}</p>` : ''}</section>`;

    if (isAdmin()) h += adminBar(m);

    if (m.status === 'aperta') {
      const pct = tot ? Math.round(n / tot * 100) : 0;
      if (mine && !voted) {
        if (!S.ballot || S.ballot.matchId !== m.id) S.ballot = { matchId: m.id, votes: {} };
        h += `<section class="card vote" id="vote-root" ${rise()}>${renderVote(m)}</section>`;
      } else {
        h += `<section class="card vstate" ${rise()}>${mine ? ic('check', 22) : ic('lock', 22)}<div><b>${mine ? 'Hai già votato' : 'Votazioni in corso'}</b>
          <p>${mine ? 'Il tuo voto è stato registrato in forma anonima e non si può modificare.' : 'Possono votare solo i giocatori che hanno partecipato alla partita.'}</p></div></section>`;
      }
      h += `<section class="card prog-card" ${rise()}><div class="prog-h"><b>${n}/${tot}</b> hanno votato<span>${pct}%</span></div>
        <div class="prog"><i style="width:${pct}%"></i></div>
        <div class="vchips-who">${m.participants.map(p => { const pl = P(p.playerId); if (!pl) return ''; const v = m.ballots.includes(p.playerId); return `<span class="who ${v ? 'ok' : ''}">${ic(v ? 'check' : 'clock', 12)}${esc(pl.name)}</span>`; }).join('')}</div>
        <small class="cap">I rating compaiono quando l'amministratore chiude le votazioni.</small></section>`;
    } else if (m.status === 'bozza') {
      h += `<section class="card vstate" ${rise()}>${ic('eye', 22)}<div><b>Bozza visibile solo a te</b><p>Apri le votazioni quando vuoi: i giocatori presenti potranno votare.</p></div></section>`;
    }

    const sorter = (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.goals - a.goals || b.assists - a.assists;
    (m.teamB && m.teamB.trim() ? ['A', 'B'] : ['A']).forEach(t => {
      const es = entries.filter(e => e.team === t).sort(sorter);
      h += `<section class="card roster" ${rise()}><div class="ro-h"><i class="tdot ${t.toLowerCase()}"></i><h3>${esc(t === 'A' ? m.teamA : m.teamB)}</h3>
        <span>${es.reduce((s, e) => s + e.goals, 0)} gol segnati</span></div>
        ${es.map(e => rosterRow(e, m)).join('') || '<p class="muted-s pad">Nessun giocatore</p>'}</section>`;
    });
    if (m.status === 'chiusa') h += '<p class="hint-c">Tocca un giocatore per vedere come è stato calcolato il suo rating.</p>';
    return h;
  }

  /* ======================================================================
     FORM PARTITA (solo admin)
     ====================================================================== */
  function initForm(id) {
    const m = id ? M(id) : null;
    const roster = {};
    S.players.forEach(p => {
      const part = m && m.participants.find(x => x.playerId === p.id);
      roster[p.id] = { team: part ? part.team : null, goals: part ? part.goals : 0, assists: part ? part.assists : 0, cleanSheet: !!(part && part.cleanSheet) };
    });
    S.form = {
      id: m ? m.id : null, date: m ? m.date : todayStr(), place: m ? m.place : '',
      teamA: m ? m.teamA : 'TANAMEN', teamB: m ? m.teamB : '',
      scoreA: m && m.scoreA != null ? m.scoreA : 0, scoreB: m && m.scoreB != null ? m.scoreB : 0,
      notes: m ? m.notes : '', openNow: true, roster, locked: !!(m && m.ballots.length),
    };
  }

  const stepper = (k, v, pid = '') => `<span class="stepper"><button type="button" data-act="step" data-k="${k}" data-d="-1" ${pid ? `data-pid="${pid}"` : ''} aria-label="Diminuisci">${ic('minus', 14)}</button><b>${v}</b><button type="button" data-act="step" data-k="${k}" data-d="1" ${pid ? `data-pid="${pid}"` : ''} aria-label="Aumenta">${ic('plus', 14)}</button></span>`;

  function formBody() {
    const f = S.form;
    const pl = S.players.filter(p => p.active || (f.roster[p.id] && f.roster[p.id].team));
    const sumG = t => pl.reduce((s, p) => s + (f.roster[p.id].team === t ? f.roster[p.id].goals : 0), 0);
    const gA = sumG('A'), gB = sumG('B');
    const present = pl.filter(p => f.roster[p.id].team).length;
    const frow = p => {
      const r = f.roster[p.id];
      return `<div class="frow ${r.team ? 'on' : ''}"><div class="fr-p">${avatar(p, 34)}<b>${esc(p.name)}</b></div>
        <div class="seg3" role="group" aria-label="Presenza di ${esc(p.name)}">
          <button type="button" class="${!r.team ? 'on' : ''}" data-act="f-team" data-pid="${p.id}" data-t="" ${f.locked ? 'disabled' : ''}>Assente</button>
          <button type="button" class="${r.team === 'A' ? 'on a' : ''}" data-act="f-team" data-pid="${p.id}" data-t="A" ${f.locked ? 'disabled' : ''}>${f.teamB.trim() ? 'A' : 'Presente'}</button>
          ${f.teamB.trim() ? `<button type="button" class="${r.team === 'B' ? 'on b' : ''}" data-act="f-team" data-pid="${p.id}" data-t="B" ${f.locked ? 'disabled' : ''}>B</button>` : ''}</div>
        ${r.team ? `<div class="fr-s"><span class="lbl">${ic('ball', 15)}Gol${stepper('goals', r.goals, p.id)}</span><span class="lbl">${ic('assist', 15)}Assist${stepper('assists', r.assists, p.id)}</span><label class="clean-sheet-check" title="Clean Sheet"><input type="checkbox" data-act="f-clean-sheet" data-pid="${p.id}" ${r.cleanSheet ? 'checked' : ''}><span aria-hidden="true">🧤</span><b>Clean Sheet</b></label></div>` : ''}</div>`;
    };
    return `<div class="card form"><div class="two">
        <label class="fld"><span>Data</span><input type="date" data-bind="date" value="${esc(f.date)}"></label>
        <label class="fld"><span>Campo (facoltativo)</span><input type="text" data-bind="place" value="${esc(f.place)}" maxlength="40" placeholder="Es. Campo da calcetto"></label></div>
      <div class="two"><label class="fld"><span>Squadra A</span><input type="text" data-bind="teamA" value="${esc(f.teamA)}" maxlength="24"></label>
        <label class="fld"><span>Avversario <small>(facoltativo)</small></span><input type="text" data-bind="teamB" value="${esc(f.teamB)}" maxlength="24" placeholder="Lascia vuoto"></label></div></div>
      <div class="card form"><h3 class="h3">Risultato</h3>
        <div class="score-edit"><div class="se"><small>${esc(f.teamA || 'Squadra A')}</small>${stepper('scoreA', f.scoreA)}</div><i>–</i>
          ${f.teamB.trim() ? `<div class="se"><small>${esc(f.teamB)}</small>${stepper('scoreB', f.scoreB)}</div>` : `<div class="se"><small>Partita interna</small><span class="muted-s">Nessun risultato avversario</span></div>`}</div>
        <div class="hint">${f.teamB.trim() ? `Gol individuali: A <b>${gA}</b> · B <b>${gB}</b>` : `Gol individuali TANAMEN: <b>${gA}</b>`} ${gA !== f.scoreA || gB !== f.scoreB ? '<button type="button" class="link" data-act="f-usesum">Usa questi</button>' : '<span class="ok">✓ coincidono</span>'}</div></div>
      <div class="card form"><div class="h3-row"><h3 class="h3">Presenze e statistiche</h3><span class="muted-s">${present} presenti</span></div>
        <p class="note">${f.locked ? 'Ci sono già voti registrati: la lista dei presenti è bloccata, ma puoi correggere gol e assist.' : 'Segna chi ha giocato e per quale squadra, poi inserisci gol e assist.'}</p>
        ${f.locked ? '' : `<button type="button" class="btn ghost sm" data-act="f-fill">${f.teamB.trim() ? 'Tutti presenti (squadre alternate)' : 'Segna tutti presenti'}</button>`}
        ${pl.map(frow).join('')}</div>
      <div class="card form"><label class="fld"><span>Note (facoltative)</span><textarea data-bind="notes" rows="2" maxlength="200" placeholder="Es. partita decisa ai rigori">${esc(f.notes)}</textarea></label>
        ${f.id ? '' : `<label class="check"><input type="checkbox" data-bind-check="openNow" ${f.openNow ? 'checked' : ''}><span>Apri subito le votazioni <small>(altrimenti resta una bozza visibile solo a te)</small></span></label>`}</div>
      <div class="savebar"><button type="button" class="btn ghost" data-act="f-cancel">Annulla</button><button type="button" class="btn primary" data-act="f-save">${f.id ? 'Salva modifiche' : 'Crea partita'}</button></div>`;
  }
  const renderForm = () => { const r = $('#form-root'); if (r) r.innerHTML = formBody(); };

  function viewForm() {
    return `<a class="back" href="${S.form.id ? '#/partita/' + S.form.id : '#/partite'}">${ic('back', 16)}Indietro</a>
      <div class="page-h"><h1>${S.form.id ? 'Modifica partita' : 'Nuova partita'}</h1></div><div id="form-root">${formBody()}</div>`;
  }

  async function saveForm() {
    const f = S.form;
    const parts = Object.entries(f.roster).filter(([, r]) => r.team).map(([pid, r]) => ({ playerId: pid, team: r.team, goals: r.goals, assists: r.assists, cleanSheet: !!r.cleanSheet }));
    if (!f.date) return toast('Inserisci la data', 'err');
    if (!parts.some(p => p.team === 'A')) return toast('Seleziona almeno un giocatore presente', 'err');
    if (f.teamB.trim() && !parts.some(p => p.team === 'B')) return toast('Servono giocatori nella squadra B', 'err');
    const btn = $('[data-act="f-save"]'); if (btn) btn.disabled = true;
    try {
      const id = await Store.saveMatch({
        id: f.id, thursdayModeAtCreation: f.id ? undefined : !!thursdayMode, date: f.date, place: f.place.trim(), teamA: f.teamA.trim() || 'TANAMEN', teamB: f.teamB.trim(),
        scoreA: f.teamB.trim() ? f.scoreA : null, scoreB: f.teamB.trim() ? f.scoreB : null, notes: f.notes.trim(), status: f.id ? undefined : (f.openNow ? 'aperta' : 'bozza'), participants: parts,
      });
      await reload();
      toast(f.id ? 'Partita aggiornata' : 'Partita creata');
      S.form = null;
      location.hash = '#/partita/' + (id || f.id);
    } catch (e) { toast(e.message || 'Salvataggio non riuscito', 'err'); if (btn) btn.disabled = false; }
  }

  /* ======================================================================
     CLASSIFICHE
     ====================================================================== */
  const LB_TABS = [['rating', 'Rating'], ['scorers', 'Marcatori'], ['assists', 'Assist'], ['clean-sheet', 'Clean Sheet'], ['mvp', 'MVP'], ['best', 'Top partita'], ['form', 'Forma'], ['traitors', 'Traditori']];
  const visibleLbTabs = () => thursdayMode ? [...LB_TABS, ['thursday', 'Giovedì']] : LB_TABS;

  function rk(rank, p, sub, bar, value, href, extra = '') {
    return `<a class="rk" href="${href}" ${rise()}><span class="rank ${rank <= 3 ? 'r' + rank : ''}">${rank}</span>${avatar(p, 38)}
      <span class="rk-m"><b>${esc(p.name)}${p.id === myId() ? '<em>tu</em>' : ''}</b><small>${sub}</small><span class="rk-bar"><i style="width:${Math.max(4, Math.min(100, bar)).toFixed(0)}%"></i></span></span>${extra}<span class="rk-v">${value}</span></a>`;
  }

  function thursdayPlayerTotals(playerId) {
    const totals = { goals: 0, assists: 0 };
    S.matches.filter(m => m.thursdayModeAtCreation && m.status !== 'bozza').forEach(m => (m.participants || []).forEach(p => {
      if (p.playerId === playerId) { totals.goals += Number(p.goals) || 0; totals.assists += Number(p.assists) || 0; }
    }));
    return totals;
  }

  function viewThursdayLb() {
    const byId = new Map(S.players.map(p => [p.id, p]));
    const fallback = S.lb.byRating.map(s => s.player.id);
    const order = (thursdayDraft || S.thursdayStandings || []).filter(id => byId.has(id));
    const fullOrder = [...order, ...fallback.filter(id => !order.includes(id))];
    const rows = fullOrder.map((id, i) => {
      const p = byId.get(id);
      return `<div class="thursday-rank-row">
        <span class="rank ${i < 3 ? `r${i + 1}` : ''}">${i + 1}</span>${avatar(p, 40)}
        <span class="thursday-rank-name"><b>${esc(p.name)}</b><small>${p.jerseyNumber != null ? `#${p.jerseyNumber} · ` : ''}${thursdayPlayerTotals(p.id).goals} gol · ${thursdayPlayerTotals(p.id).assists} assist</small></span>
        ${isMainAdmin() ? `<span class="thursday-rank-tools"><button class="icon-btn" data-act="thursday-move" data-index="${i}" data-dir="-1" aria-label="Sposta ${esc(p.name)} su" ${i === 0 ? 'disabled' : ''}>↑</button><button class="icon-btn" data-act="thursday-move" data-index="${i}" data-dir="1" aria-label="Sposta ${esc(p.name)} giù" ${i === fullOrder.length - 1 ? 'disabled' : ''}>↓</button></span>` : ''}
      </div>`;
    }).join('');
    return `<div class="page-h"><h1>Classifiche</h1></div>
      <div class="tabs" role="tablist">${visibleLbTabs().map(([k,l]) => `<a role="tab" aria-selected="${k === 'thursday'}" class="${k === 'thursday' ? 'on' : ''}" href="#/classifiche/${k}">${l}</a>`).join('')}</div>
      <div class="lb-h"><h2>Classifica del Giovedì</h2><p>Classifica speciale della modalità Giovedì. Tutti possono consultarla; solo l’amministratore può modificarne l’ordine.</p></div>
      <div class="card list thursday-rank-list">${rows || empty('trophy','Nessun giocatore disponibile')}
      ${isMainAdmin() ? `<div class="thursday-rank-footer"><small>Usa le frecce per riordinare, poi salva.</small><button class="btn primary" data-act="thursday-save">Salva classifica</button></div>` : ''}</div>`;
  }

  function viewLb(tab) {
    _i = 0;
    if (!visibleLbTabs().some(t => t[0] === tab)) tab = 'rating';
    const lb = S.lb;
    let title, desc, body = '';
    if (tab === 'thursday') return viewThursdayLb();
    if (tab === 'traitors') return viewTraditoriLb();
    if (tab === 'rating') {
      title = 'Rating medio'; desc = `Media dei rating di tutte le partite · ${seasonText()}. «provv.» = meno di ${R.CFG.MIN_GAMES} partite valutate.`;
      const it = lb.byRating.filter(s => s.avgRating != null);
      body = it.map((s, i) => rk(i + 1, s.player, `${s.ratedGames} ${plural(s.ratedGames, 'partita valutata', 'partite valutate')}${s.provisional ? ' · provvisorio' : ''}`, (s.avgRating - 4) / 6 * 100, rpill(s.avgRating, 2), '#/giocatore/' + s.player.id)).join('');
    } else if (tab === 'scorers' || tab === 'assists') {
      const sc = tab === 'scorers', arr = sc ? lb.scorers : lb.assisters, k = sc ? 'goals' : 'assists', pg = sc ? 'goalsPerGame' : 'assistsPerGame';
      title = sc ? 'Capocannoniere' : 'Assistman'; desc = sc ? 'Chi ha segnato di più.' : 'Chi ha servito più assist.';
      const it = arr.filter(s => s[k] > 0), mx = it.length ? it[0][k] : 1;
      body = it.map((s, i) => rk(i + 1, s.player, `${s.games} ${plural(s.games, 'presenza', 'presenze')} · ${f2(s[pg])} a partita`, s[k] / mx * 100, `<b class="big">${s[k]}</b>`, '#/giocatore/' + s.player.id)).join('');
    } else if (tab === 'clean-sheet') {
      title = 'Clean Sheet'; desc = 'Partite in cui il giocatore ha mantenuto la porta inviolata.';
      const it = lb.cleanSheets.filter(s => s.cleanSheets > 0), mx = it.length ? it[0].cleanSheets : 1;
      body = it.map((s, i) => rk(i + 1, s.player, `${s.cleanSheets} ${plural(s.cleanSheets, 'Clean Sheet', 'Clean Sheet')}`, s.cleanSheets / mx * 100, `<b class="big">${s.cleanSheets}</b>`, '#/giocatore/' + s.player.id)).join('');
    } else if (tab === 'mvp') {
      title = 'MVP'; desc = 'Quante volte un giocatore è stato il migliore in campo.';
      const it = lb.mvps.filter(s => s.mvps > 0), mx = it.length ? it[0].mvps : 1;
      body = it.map((s, i) => rk(i + 1, s.player, `${s.ratedGames} ${plural(s.ratedGames, 'partita valutata', 'partite valutate')}`, s.mvps / mx * 100, `<b class="big">${s.mvps}</b>`, '#/giocatore/' + s.player.id)).join('');
    } else if (tab === 'best') {
      title = 'Miglior rating in una partita'; desc = 'Le dieci prestazioni più alte.';
      body = lb.bestSingles.map((r, i) => rk(i + 1, r.player, `${dShort(r.date)} · ${esc(r.teamName)} ${r.gf ?? '–'}-${r.ga ?? '–'} ${esc(r.oppName)}`, (r.rating - 4) / 6 * 100, rpill(r.rating, 2), '#/partita/' + r.matchId)).join('');
    } else {
      title = 'Forma recente'; desc = `Media delle ultime ${R.CFG.FORM_WINDOW} partite valutate, con la differenza rispetto alla media di stagione.`;
      body = lb.form.map((s, i) => rk(i + 1, s.player, `Ultime ${s.last5.length} · media ${f2(s.avgRating)}`, (s.formAvg - 4) / 6 * 100,
        `${rpill(s.formAvg, 2)}<small class="dl ${s.formDelta >= 0 ? 'up' : 'down'}">${s.formDelta >= 0 ? '▲' : '▼'} ${f2(Math.abs(s.formDelta))}</small>`, '#/giocatore/' + s.player.id, `<span class="lspark">${spark(s.last5)}</span>`)).join('');
    }
    return `<div class="page-h"><h1>Classifiche</h1></div>
      <div class="tabs" role="tablist">${visibleLbTabs().map(([k, l]) => `<a role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" href="#/classifiche/${k}">${l}</a>`).join('')}</div>
      <div class="lb-h"><h2>${title}</h2><p>${desc}</p></div>
      <div class="card list rk-list">${body || empty('chart', 'Nessun dato per ' + seasonText().toLowerCase(), 'Compare quando ci sono partite con votazioni chiuse.')}</div>`;
  }

  /* ======================================================================
     GIOCATORI
     ====================================================================== */
  function viewTraditoriLb() {
    const ids = S.traditori || [];
    const people = ids.map(id => P(id)).filter(Boolean);
    const choices = S.players.filter(p => p.active && !ids.includes(p.id));
    const tabs = visibleLbTabs().map(([k,l]) => '<a role="tab" aria-selected="' + (k === 'traitors') + '" class="' + (k === 'traitors' ? 'on' : '') + '" href="#/classifiche/' + k + '">' + l + '</a>').join('');
    const rows = people.map((p,i) => '<div class="lrow"><b class="rank">' + (i+1) + '</b><span class="lrow-name">' + esc(p.name) + '</span>' + (isMainAdmin() ? '<button class="btn ghost" data-act="traditori-remove" data-player="' + p.id + '">Rimuovi</button>' : '') + '</div>').join('');
    const add = isMainAdmin() ? '<div class="card"><select id="traditori-player-select" class="input"><option value="">Scegli un giocatore</option>' + choices.map(p => '<option value="' + p.id + '">' + esc(p.name) + '</option>').join('') + '</select><button class="btn primary" data-act="traditori-add">Aggiungi</button></div>' : '';
    return '<div class="page-h"><h1>Classifiche</h1></div><div class="tabs" role="tablist">' + tabs + '</div><div class="lb-h"><h2>Traditori</h2><p>Elenco goliardico della squadra, senza effetti sulle statistiche.</p></div>' + add + '<div class="card list rk-list">' + (rows || empty('users','Nessun traditore aggiunto')) + '</div>';
  }

  function viewPlayers() {
    _i = 0;
    return `<div class="page-h"><h1>Giocatori</h1><span class="muted-s">${seasonText()}</span></div>
      <div class="pgrid">${S.lb.byRating.map((s, idx) => {
        const p = s.player;
        const isCaptain = String(p.name || '').trim().toLowerCase() === 'tapiro';
        const isFounder = !!p.isAdmin && String(p.name || '').trim().toLowerCase() === 'condor';
        return `<a class="card pcard ${p.id === myId() ? 'me' : ''} ${isCaptain ? 'captain-card' : ''} ${isFounder ? 'founder-card' : ''}" href="#/giocatore/${p.id}" ${rise()}>
          <span class="pcard-rank">${idx === 0 ? '✦' : `#${idx + 1}`}</span>
          <span class="pcard-avatar-wrap">${avatar(p, 68, isFounder ? 'ring founder-avatar' : 'ring')}</span>
          <b class="pcard-name">${p.jerseyNumber != null ? `<span class="jersey-number">#${p.jerseyNumber}</span> ` : ''}${esc(p.name)}${playerEmoji(p.name) ? ` <span class="pcard-player-emoji" aria-label="Emoji giocatore">${playerEmoji(p.name)}</span>` : ''}</b>
          ${isFounder ? '<span class="founder-badge">✦ FONDATORE · ADMIN</span>' : ''}
          ${isCaptain ? '<span class="pc-captain">🧢 CAPITANO</span>' : ''}
          <span class="pc-b">${U.badgeIcons(S.lb.badges[p.id]) || '&nbsp;'}</span>
          ${s.avgRating != null ? rpill(s.avgRating, 2, true) : '<span class="rpill big r-none">–</span>'}
          <small><span>${s.games} pres</span><i>·</i><span>${s.goals} gol</span><i>·</i><span>${s.assists} ass</span></small>
        </a>`;
      }).join('')}</div>`;
  }

  function viewPlayer(id) {
    _i = 0;
    const s = S.statsById[id], p = P(id);
    if (!p) return notFound('Giocatore non trovato');
    const st = s || R.playerSummary(id, []);
    const rank = S.lb.byRating.findIndex(x => x.player.id === id) + 1;
    const isFounder = !!p.isAdmin && String(p.name || '').trim().toLowerCase() === 'condor';
    const hist = st.history || [];
    const chrono = hist.slice().reverse();
    const ratedChrono = chrono.filter(r => r.rating != null);
    const tile = (l, v, sub = '') => `<div class="tile" ${rise()}><span>${l}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

    let h = `<a class="back" href="#/giocatori">${ic('back', 16)}Giocatori</a>
      <section class="card phead" ${rise()}><div class="ph-bg" aria-hidden="true"></div>${avatar(p, 84, 'ring')}
        <div class="ph-t"><h1>${p.jerseyNumber != null ? `<span class="jersey-number">#${p.jerseyNumber}</span> ` : ''}${esc(p.name)}${p.id === myId() ? '<em>tu</em>' : ''}</h1>
          <span class="muted-s">${seasonText()}${rank && st.avgRating != null ? ` · #${rank} in classifica` : ''}</span>
          <div class="chips">${isFounder ? '<span class="founder-badge">✦ FONDATORE · ADMIN</span>' : ''}${U.badgeChips(S.lb.badges[p.id])}${!p.active ? '<span class="chip">Non attivo</span>' : ''}</div>
          <div class="player-role-line">${playerRoles(p).length ? playerRoles(p).map(r => `<span class="role-chip">${esc(r)}</span>`).join('') : '<span class="role-empty">Ruoli non impostati</span>'}</div>
          ${id === myId() ? `<div class="role-profile" data-player-id="${p.id}"><div class="role-profile-head"><b>I miei ruoli</b><button type="button" class="role-edit-button" data-act="role-edit">Cambia ruoli</button></div><div class="role-profile-options" hidden>${ROLE_OPTIONS.map(role => { const on = playerRoles(p).includes(role); return `<button type="button" class="role-option ${on ? 'is-selected' : ''}" data-act="role-toggle" data-id="${p.id}" data-role="${role}" aria-pressed="${on}">${esc(role)}<span aria-hidden="true">${on ? '✓' : '+'}</span></button>`; }).join('')}</div><div class="role-profile-actions" hidden><small class="role-profile-help">Seleziona fino a due ruoli, poi conferma.</small><button type="button" class="role-save-button" data-act="role-save" data-id="${p.id}">Conferma ruoli</button></div></div>` : ''}</div>
        ${st.avgRating != null ? `<div class="ph-r">${rpill(st.avgRating, 2, true)}<small>media</small></div>` : ''}</section>
      <a class="btn ghost block compare-cta" href="#/confronto/${p.id}">⚔️ Confronta con un compagno</a>`;

    h += `<div class="tiles">${tile('Presenze', `<span data-count="${st.games}">${st.games}</span>`, `${st.wins}V · ${st.draws}N · ${st.losses}P`)}
      ${tile('Gol', `<span data-count="${st.goals}">${st.goals}</span>`, `${f2(st.goalsPerGame)} a partita`)}
      ${tile('Assist', `<span data-count="${st.assists}">${st.assists}</span>`, `${f2(st.assistsPerGame)} a partita`)}
      ${tile('Clean Sheet', `<span data-count="${st.cleanSheets}">${st.cleanSheets}</span>`, 'porte inviolate')}
      ${tile('Rating medio', st.avgRating != null ? f2(st.avgRating) : '–', st.provisional && st.avgRating != null ? 'provvisorio' : st.avgVote != null ? 'voti medi ' + f2(st.avgVote) : '')}
      ${tile('MVP', `<span data-count="${st.mvps}">${st.mvps}</span>`, 'conquistati')}
      ${tile('Forma', st.formAvg != null ? f2(st.formAvg) : '–', st.formDelta != null ? `<span class="${st.formDelta >= 0 ? 'up' : 'down'}">${st.formDelta >= 0 ? '▲' : '▼'} ${f2(Math.abs(st.formDelta))}</span>` : '')}</div>`;

    // ultimi 5 rating
    const l5 = ratedChrono.slice(-5);
    h += section('Ultimi 5 rating') + `<div class="card l5" ${rise()}>${Array.from({ length: 5 }, (_, i) => {
      const r = l5[i - (5 - l5.length)];
      if (!r) return '<div class="l5c ph"><span class="l5b"></span><small>–</small></div>';
      return `<a class="l5c" href="#/partita/${r.matchId}">${rpill(r.rating, 1)}<span class="l5b ${rcls(r.rating)}" style="--h:${Math.round((r.rating - 3) / 7 * 100)}%"></span><small>${dNum(r.date)}</small></a>`;
    }).join('')}</div>`;

    // miglior / peggior
    h += `<div class="grid2">${[['Miglior rating', st.best, 'star'], ['Peggior rating', st.worst, 'down']].map(([t, r, icn]) => r
      ? `<a class="card bw" href="#/partita/${r.matchId}" ${rise()}><span class="top-l">${ic(icn, 15)}${t}</span>${rpill(r.rating, 2, true)}<small>${dShort(r.date)} · ${esc(r.teamName)} ${r.gf ?? '–'}-${r.ga ?? '–'} ${esc(r.oppName)}</small></a>`
      : `<div class="card bw" ${rise()}><span class="top-l">${ic(icn, 15)}${t}</span><p class="muted-s">–</p></div>`).join('')}</div>`;

    h += section('Andamento rating') + `<div class="card chart-card" ${rise()}>${ratedChrono.length >= 2
      ? chartHost('line', { values: ratedChrono.map(r => r.rating), labels: ratedChrono.map(r => dNum(r.date)), avg: st.avgRating }) + '<small class="cap">Rating partita per partita</small>'
      : empty('chart', 'Servono almeno 2 partite valutate')}</div>`;

    if (chrono.length >= 2) {
      h += section('Gol e assist') + `<div class="card chart-card" ${rise()}>${chartHost('bars', { labels: chrono.map(r => dNum(r.date)), a: chrono.map(r => r.goals), b: chrono.map(r => r.assists) })}
        <div class="legend"><span><i class="lg a"></i>Gol</span><span><i class="lg b"></i>Assist</span></div></div>`;
    }

    h += section('Storico partite') + `<div class="card list hist">${hist.map(r => `<a class="hrow" href="#/partita/${r.matchId}" ${rise()}>
      <span class="res ${r.result || 'n'}">${r.result === 'W' ? 'V' : r.result === 'L' ? 'P' : r.result === 'D' ? 'N' : '–'}</span>
      <span class="h-m"><b>${dShort(r.date)}</b><small>${esc(r.teamName)} ${r.gf ?? '–'}-${r.ga ?? '–'} ${esc(r.oppName)}</small></span>
      <span class="h-s">${r.goals ? `<span>${ic('ball', 13)}${r.goals}</span>` : ''}${r.assists ? `<span>${ic('assist', 13)}${r.assists}</span>` : ''}</span>
      ${r.mvp ? `<span class="mvp-tag">${ic('trophy', 12)}</span>` : ''}
      ${r.rating != null ? rpill(r.rating, 2) : '<span class="rpill r-none">…</span>'}</a>`).join('') || empty('cal', 'Nessuna partita in questa stagione')}</div>`;
    return h;
  }

  function viewComparison(id, otherId) {
    const a = P(id), b = P(otherId);
    if (!a) return notFound('Giocatore non trovato');
    const choices = S.players.filter(p => p.id !== a.id);
    if (!b) return `<a class="back" href="#/giocatori">${ic('back',16)}Giocatori</a><div class="page-h"><h1>Confronto giocatori</h1></div><div class="card compare-picker"><h2>Con chi vuoi confrontare ${esc(a.name)}?</h2><div class="compare-pick-grid">${choices.map(p=>`<a class="compare-pick" href="#/confronto/${a.id}/${p.id}">${avatar(p,44)}<b>${esc(p.name)}</b>${p.jerseyNumber!=null?`<small>#${p.jerseyNumber}</small>`:''}</a>`).join('')}</div></div>`;
    const sa = S.statsById[a.id] || R.playerSummary(a.id, []), sb = S.statsById[b.id] || R.playerSummary(b.id, []);
    const metrics = [['Rating medio',sa.avgRating,sb.avgRating],['Presenze',sa.games,sb.games],['Gol',sa.goals,sb.goals],['Assist',sa.assists,sb.assists],['MVP',sa.mvps,sb.mvps],['Forma',sa.formAvg,sb.formAvg]];
    return `<a class="back" href="#/confronto/${a.id}">${ic('back',16)}Cambia confronto</a><div class="page-h"><h1>Faccia a faccia</h1></div><div class="card compare-head"><div>${avatar(a,64,'ring')}<b>${esc(a.name)}</b><small>${a.jerseyNumber!=null?'#'+a.jerseyNumber:'Numero non assegnato'}</small></div><span class="compare-vs">VS</span><div>${avatar(b,64,'ring')}<b>${esc(b.name)}</b><small>${b.jerseyNumber!=null?'#'+b.jerseyNumber:'Numero non assegnato'}</small></div></div><div class="card compare-stats">${metrics.map(([label,x,y])=>{const nx=Number(x)||0,ny=Number(y)||0;return `<div class="compare-stat"><span>${label}</span><b class="${nx>ny?'compare-lead':''}">${x==null?'—':f2(x)}</b><div class="compare-bars"><i style="--v:${Math.max(3,Math.min(100,nx/(Math.max(nx,ny,1))*100))}%"></i><i style="--v:${Math.max(3,Math.min(100,ny/(Math.max(nx,ny,1))*100))}%"></i></div><b class="${ny>nx?'compare-lead':''}">${y==null?'—':f2(y)}</b></div>`}).join('')}</div><a class="btn ghost block" href="#/confronto/${b.id}/${a.id}">Inverti giocatori</a>`;
  }

  function viewPalloneDoro() {
    return `<div class="page-h"><h1>Pallone d’Oro</h1></div>
      <section class="pallone-epic" aria-label="Pallone d’Oro in preparazione">
        <div class="pallone-epic-aura" aria-hidden="true"></div>
        <svg class="pallone-epic-trophy" viewBox="0 0 220 190" role="img" aria-label="Pallone da calcio dorato su piedistallo">
          <defs><radialGradient id="ballGold" cx="30%" cy="24%" r="75%"><stop offset="0" stop-color="#fff5b4"/><stop offset=".34" stop-color="#f8d66d"/><stop offset=".7" stop-color="#b77b1c"/><stop offset="1" stop-color="#5b350b"/></radialGradient><linearGradient id="baseGold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0a0"/><stop offset=".45" stop-color="#b77c22"/><stop offset="1" stop-color="#4a2d0b"/></linearGradient></defs>
          <g fill="none" stroke="#d7a842" stroke-width="3" stroke-linecap="round"><path d="M25 122C4 103 8 68 31 52M32 130C13 119 15 91 35 76M195 122c21-19 17-54-6-70M188 130c19-11 17-39-3-54"/><path d="M27 109l-12-8m18-9L20 83m18-1L27 67m166 42 12-8m-18-9 13-9m-18-1 11-15"/></g>
          <circle cx="110" cy="73" r="55" fill="url(#ballGold)" stroke="#ffe59a" stroke-width="2"/>
          <g fill="#7b4b10" stroke="#f9df84" stroke-width="2" stroke-linejoin="round"><polygon points="110,48 127,60 121,80 99,80 93,60"/><path d="M110 18l17 6 8 17-8 19M93 60 77 51 71 33M121 80l12 17-12 18-21 0-12-18 11-17M127 60l19-7 15 11-4 23-24 10M93 60 74 53 57 64l4 23 27 10M99 80l-11 17-18 4-10-14 1-23M110 115v13m-33-11-8 16m74-16 8 16"/></g>
          <path d="M76 128h68l10 14H66z" fill="url(#baseGold)" stroke="#f6d77b" stroke-width="2"/><path d="M60 145h100l12 15H48z" fill="url(#baseGold)" stroke="#f6d77b" stroke-width="2"/><ellipse cx="110" cy="162" rx="72" ry="9" fill="#6c4614" stroke="#e9c363" stroke-width="2"/><path d="M74 162h72" stroke="#fff0a0" stroke-width="2" opacity=".8"/>
        </svg>
        <div class="pallone-epic-kicker">TANAMEN · PREMIO INDIVIDUALE</div>
        <h2>PALLONE<br><span>D’ORO</span></h2>
        <div class="pallone-epic-rule"><i></i><b>✦</b><i></i></div>
        <p class="pallone-epic-status"><span class="pallone-epic-pulse"></span> WORKING IN PROGRESS</p>
        <p class="pallone-epic-copy">La corsa al premio più ambito del Tanamen sta per cominciare.</p>
        <div class="pallone-epic-foot">IL PROSSIMO GRANDE NOME SARÀ SCRITTO QUI</div>
      </section>`;
  }

  const GAZETTA_KEY = 'tanamen_gazzettanamen_editions_v1';
  function gazettaRead() {
    try { return JSON.parse(localStorage.getItem(GAZETTA_KEY) || '[]'); } catch (_) { return []; }
  }
  function gazettaWrite(items) { localStorage.setItem(GAZETTA_KEY, JSON.stringify(items)); }
  function viewGazzettanamen() {
    const editions = S.gazettaEditions || [];
    const current = S.gazettaDraft || editions.find(x=>x.id===S.gazettaEditingId) || editions[0] || { title:'', kicker:'ULTIMA EDIZIONE', body:'', playerId:'', imageUrl:'', date:'' };
    const chosen = S.players.find(p => p.id === current.playerId);
    const image = current.imageUrl && (current.imageUrl.startsWith('http://') || current.imageUrl.startsWith('https://') || current.imageUrl.startsWith('data:image/')) ? `<img class="gazetta-photo" src="${esc(current.imageUrl)}" alt="Foto di copertina">` : `<div class="gazetta-cover-art" aria-hidden="true"><span>⚽</span><i>90’</i></div>`;
    const editor = canPublishGazetta() ? `
      <section class="card gazetta-editor">
        <div class="gazetta-editor-head"><div><small>REDAZIONE</small><h2>Scrivi l’edizione</h2></div><span>EDITOR</span></div>
        <label>Titolo<input id="gazetta-title" maxlength="140" value="${esc(current.title)}" placeholder="Titolo dell’articolo"></label>
        <label>Occhiello<input id="gazetta-kicker" maxlength="70" value="${esc(current.kicker)}" placeholder="Es. ULTIMA EDIZIONE"></label>
        <label>Testo dell’articolo<textarea id="gazetta-body" rows="5" maxlength="5000" placeholder="Scrivi qui il pezzo...">${esc(current.body)}</textarea></label>
        <label>Giocatore in primo piano<select id="gazetta-player"><option value="">Nessuno</option>${S.players.filter(p=>p.active).map(p=>`<option value="${esc(p.id)}" ${p.id===current.playerId?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label>Link immagine (facoltativo)<input id="gazetta-image" type="url" value="${esc(current.imageUrl && !current.imageUrl.startsWith('data:') ? current.imageUrl : '')}" placeholder="https://..."></label><input id="gazetta-image-current" type="hidden" value="${esc(current.imageUrl || '')}"><label>Oppure carica una foto<input id="gazetta-image-file" type="file" accept="image/*"></label>
        <p class="muted-s">Le edizioni e le foto sono condivise con la squadra. Immagini fino a 8 MB.</p>
        <div class="gazetta-editor-actions"><button class="btn primary" data-act="gazetta-save">Salva edizione</button><button class="btn ghost" data-act="gazetta-new">Nuova edizione</button>${editions.length ? '<button class="btn danger-g" data-act="gazetta-delete">Elimina</button>' : ''}</div>
      </section>` : '';
    return `
      <div class="page-h gazetta-page-head"><a class="gazetta-back" href="#/">‹ Dashboard</a><span class="eyebrow">EDIZIONE SPECIALE</span></div>
      <article class="gazetta-front">
        <div class="gazetta-overline">TANAMEN · RATING · REDAZIONE</div>
        <div class="gazetta-mast">Gazzetta<span>namen</span></div>
        <div class="gazetta-strap">IL GIORNALE UFFICIALE DEL TANAMEN</div>
        <div class="gazetta-edition">EDIZIONE · ${esc(current.date || 'OGGI')}</div>
        <div class="gazetta-kicker">${esc(current.kicker || 'ULTIMA EDIZIONE')}</div>
        <h1 class="gazetta-headline">${esc(current.title || 'SENZA TITOLO').replace(/\\n/g,'<br>')}</h1>
        ${chosen ? `<p class="gazetta-featured">PROTAGONISTA · ${esc(chosen.name)}</p>` : ''}
        <div class="gazetta-rule"></div>
        <p class="gazetta-intro">${esc(current.body || 'L’articolo non è ancora stato scritto.')}</p>
        ${image}
        <div class="gazetta-preview-note">Gazzettanamen · Il giornale ufficiale del Tanamen</div>
      </article>
      ${editor}
      ${editions.length > 1 ? `<div class="gazetta-archive-head"><h2>EDIZIONI PRECEDENTI</h2><span>ARCHIVIO</span></div><div class="card list gazetta-archive-list">${editions.slice(1).map((ed,i)=>`<button class="gazetta-archive-row" data-act="gazetta-open" data-index="${i+1}"><b>${esc(ed.title)}</b><small>${esc(ed.date || '')}</small></button>`).join('')}</div>` : ''}
    `;
  }

  function viewHall() {
    _i = 0; const lb = S.lb;
    const cards = [
      ['♛','MVP stagionali',lb.mvps.filter(x=>x.mvps>0).slice(0,3).map((x,i)=>`${i+1}. ${esc(x.player.name)} · ${x.mvps}`).join('<br>') || 'Ancora nessun MVP'],
      ['⚽','Capocannonieri',lb.scorers.filter(x=>x.goals>0).slice(0,3).map((x,i)=>`${i+1}. ${esc(x.player.name)} · ${x.goals}`).join('<br>') || 'Ancora nessun gol'],
      ['➶','Assistman',lb.assisters.filter(x=>x.assists>0).slice(0,3).map((x,i)=>`${i+1}. ${esc(x.player.name)} · ${x.assists}`).join('<br>') || 'Ancora nessun assist'],
      ['★','Rating più alto',lb.bestSingles.slice(0,3).map((x,i)=>`${i+1}. ${esc(x.player.name)} · ${f2(x.rating)}`).join('<br>') || 'Ancora nessuna prestazione']
    ];
    return `<div class="page-h"><h1>Hall of Fame</h1></div><p class="muted-s">I record della stagione selezionata: ${seasonText()}</p><div class="hall-grid">${cards.map(c=>`<div class="card hall-card"><span>${c[0]}</span><h3>${c[1]}</h3><div>${c[2]}</div></div>`).join('')}</div><a class="btn ghost block" href="#/stagioni">Archivio stagioni</a>`;
  }
  function viewSeasons() {
    const years=[...new Set(S.matches.filter(m=>m.status!=='bozza').map(m=>R.seasonOf(m.date)))].sort((a,b)=>b-a);
    return `<div class="page-h"><h1>Stagioni</h1></div><div class="card season-card"><b>Stagione attuale</b><h2>${R.seasonLabel(R.seasonOf(todayStr()))}</h2><p>${S.matches.filter(m=>m.status==='chiusa'&&R.seasonOf(m.date)===R.seasonOf(todayStr())).length} partite concluse</p></div><div class="card list">${years.map(y=>{const ms=S.matches.filter(m=>m.status==='chiusa'&&R.seasonOf(m.date)===y);const rows=ms.flatMap(m=>R.computeMatch(m).entries).filter(e=>e.rating!=null);const avg=rows.length?rows.reduce((a,e)=>a+e.rating,0)/rows.length:null;return `<a class="season-row" href="#/classifiche" data-season-info="${y}"><b>${R.seasonLabel(y)}</b><span>${ms.length} partite</span><strong>${avg==null?'–':f2(avg)}</strong></a>`}).join('')||empty('cal','Nessuna stagione registrata')}</div>`;
  }

  /* ======================================================================
     AMMINISTRAZIONE
     ====================================================================== */
  function viewAdmin() {
    _i = 0;
    if (!isAdmin()) return notFound('Sezione riservata all\'amministratore');
    const C = R.CFG;
    let h = `<div class="page-h"><h1>Amministratore</h1></div>`;
    if (isMainAdmin()) h += `<section class="card thursday-admin" ${rise()}><div class="thursday-admin-copy"><span class="thursday-mini">TANAMEN POWER MODE</span><h2>Modalità Giovedì</h2><p>Attivala quando vuoi: il tema infuocato si sincronizza con tutta la squadra.</p></div><button id="thursday-toggle" class="btn ${thursdayMode ? 'primary' : 'ghost'} thursday-toggle ${thursdayMode ? 'is-on' : ''}" data-act="thursday-toggle" aria-pressed="${thursdayMode ? 'true' : 'false'}">${ic(thursdayMode ? 'zap' : 'moon',17)}${thursdayMode ? 'Modalità infuocata attiva' : 'Attiva modalità infuocata'}</button></section>`;
    if (DEMO) {
      h += `<div class="card note-card" ${rise()}>${ic('eye', 20)}<div><b>Modalità demo</b><p>I dati sono di esempio e vivono solo su questo dispositivo. Per condividerli con la squadra collega il database (vedi README).</p>
        <div class="ab-row"><button class="btn ghost sm" data-act="demo-reset">Ripristina dati di esempio</button><button class="btn danger-g sm" data-act="demo-clear">Svuota partite</button></div></div></div>`;
    }

    h += section('Partite') + `<div class="card list" ${rise()}>${S.matches.slice().sort(byDateDesc).slice(0, 12).map(m => `
      <div class="arow"><a class="ar-m" href="#/partita/${m.id}"><b>${dShort(m.date)} · ${esc(m.teamA)} ${m.scoreA ?? '–'}-${m.scoreB ?? '–'} ${esc(m.teamB)}</b>${statusPill(m)}</a>
        <span class="ar-a">${m.status === 'bozza' ? `<button class="btn sm primary" data-act="m-open" data-id="${m.id}">Apri</button>` : m.status === 'aperta' ? `<button class="btn sm primary" data-act="m-close" data-id="${m.id}">Chiudi</button>` : `<button class="btn sm ghost" data-act="m-reopen" data-id="${m.id}">Riapri</button>`}
        <button class="btn sm ghost icon" data-act="m-edit" data-id="${m.id}" aria-label="Modifica">${ic('edit', 15)}</button></span></div>`).join('') || empty('cal', 'Nessuna partita')}</div>
      <a class="btn primary block" href="#/partita/nuova">${ic('plus', 16)}Nuova partita</a>`;

    if (isMainAdmin()) {
    h += section('Autori Gazzettanamen') + `<div class="card vice-admin-card"><p class="muted-s">Scegli chi può scrivere e pubblicare articoli nella Gazzettanamen. Tu mantieni sempre l’accesso.</p><div class="list">${S.players.filter(p=>p.active).map(p=>{const enabled=S.gazettaAuthors.includes(p.id);return `<div class="arow"><b>${esc(p.name)}</b><button class="btn sm ${enabled?'danger-g':'primary'}" data-act="gazetta-author-toggle" data-id="${p.id}" data-enabled="${enabled?'1':'0'}">${enabled?'Revoca autore':'Autorizza'}</button></div>`;}).join('') || empty('users','Nessun giocatore attivo')}</div></div>`;
    h += section('Vice Admin') + `<div class="card vice-admin-card"><p class="muted-s">Puoi nominare un solo Vice Admin. Può gestire partite e votazioni, ma non giocatori, permessi o impostazioni.</p><div class="vice-admin-current"><b>${esc((S.players.find(p => p.isViceAdmin) || {}).name || 'Nessuno nominato')}</b><button class="btn sm ${S.players.some(p => p.isViceAdmin) ? 'danger-g' : 'primary'}" data-act="vice-admin-set">${S.players.some(p => p.isViceAdmin) ? 'Revoca / cambia' : 'Nomina Vice Admin'}</button></div></div>`;
    h += section('Giocatori') + `<div class="card list" ${rise()}>${S.players.map(p => {
      const inv = S.invites[p.id];
      return `<div class="prow"><div class="pr-t">${avatar(p, 38)}<span class="pr-n"><b>${esc(p.name)}</b>
          <small>${p.isAdmin ? 'Amministratore' : p.isViceAdmin ? 'Vice Admin' : 'Giocatore'}${p.active ? '' : ' · non attivo'}${DEMO ? '' : p.claimed ? ' · account collegato' : ' · non ancora registrato'}</small></span></div>
        ${!DEMO && !p.claimed && inv ? `<div class="invite"><small>Codice invito</small><code>${esc(inv)}</code><button class="btn sm ghost icon" data-act="p-copy" data-code="${esc(inv)}" aria-label="Copia">${ic('copy', 15)}</button><button class="btn sm ghost" data-act="p-regen" data-id="${p.id}">Nuovo</button></div>` : ''}
        <div class="pr-a"><button class="btn sm ghost" data-act="p-number" data-id="${p.id}">Maglia ${p.jerseyNumber == null ? '—' : '#' + p.jerseyNumber}</button><button class="btn sm ghost" data-act="p-rename" data-id="${p.id}">Rinomina</button>
          <button class="btn sm ghost" data-act="p-active" data-id="${p.id}">${p.active ? 'Rimuovi dalla squadra' : 'Riaggiungi alla squadra'}</button>
          <button class="btn sm ghost" data-act="p-admin" data-id="${p.id}">${p.isAdmin ? 'Togli admin' : 'Rendi admin'}</button>
          ${!DEMO && p.claimed ? `<button class="btn sm danger-g" data-act="p-unlink" data-id="${p.id}">Scollega</button>` : ''}</div></div>`;
    }).join('')}</div>
      <button class="btn ghost block" data-act="p-add">${ic('plus', 16)}Aggiungi giocatore</button>`;
    }

    h += section('Come si calcola il rating') + `<div class="card formula" ${rise()}>
      <div class="fm-row"><i class="kd k1"></i><div><b>Voto dei compagni</b><p>È la media dei voti da 1 a 10 ricevuti dai compagni. Questo è il voto di partenza.</p></div></div>
      <div class="fm-row"><i class="kd k2"></i><div><b>Bonus gol e assist</b><p>Ogni gol vale +0,40 e ogni assist +0,20. Il bonus totale è limitato a +0,80 a partita.</p></div></div>
      <small class="cap">Il voto finale è la media dei voti dei compagni più il bonus gol/assist, con un massimo di 10. Nessun bonus se non si segnano gol e non si fanno assist.</small></div>`;
    return h;
  }

  /* ======================================================================
     Gate: accesso
     ====================================================================== */
  const gate = () => $('#gate');
  function showGate(html) { $('#shell').hidden = true; gate().hidden = false; gate().innerHTML = `<div class="gate-in"><div class="g-logo">${logo()}</div>${html}</div>`; }
  const logo = () => `<span class="logo wordmark" aria-label="TANAMEN"><span class="tanamen-word" aria-hidden="true"><span class="word-tan">TAN</span><span class="word-amen">AMEN</span></span></span>`;

  async function gateDemo() {
    const players = await Store.listLoginPlayers();
    showGate(`<h1>Chi sei?</h1><p class="g-sub">Modalità demo: scegli un giocatore per entrare. <b>Condor</b> è l'amministratore, gli altri possono votare.</p>
      <div class="pick">${players.map(p => `<button class="pk" data-act="demo-pick" data-id="${p.id}">${avatar(p, 56, 'ring')}<b>${esc(p.name)}</b>${p.isAdmin ? '<small>admin</small>' : ''}</button>`).join('')}</div>
      <p class="g-foot">I dati sono di esempio e restano su questo dispositivo.</p>`);
  }

  function gateAuth(mode = 'in', msg = '') {
    const up = mode === 'up';
    showGate(`<h1>${up ? 'Crea il tuo account' : 'Accedi'}</h1><p class="g-sub">${up ? 'Dopo la registrazione ti servirà il codice invito che ti dà l\'amministratore.' : 'Entra con la tua email e la tua password.'}</p>
      <form class="gform" data-form="auth" data-mode="${mode}" novalidate>
        <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required></label>
        <p class="g-err" id="g-err" role="alert">${esc(msg)}</p>
        <button class="btn primary block" type="submit">${up ? 'Registrati' : 'Accedi'}</button></form>
      <button class="link center" data-act="g-switch" data-mode="${up ? 'in' : 'up'}">${up ? 'Hai già un account? Accedi' : 'Prima volta qui? Registrati'}</button>`);
  }

  function gateClaim(msg = '') {
    showGate(`<h1>Collega il tuo giocatore</h1><p class="g-sub">Inserisci il codice invito che ti ha dato l'amministratore: serve a collegare il tuo account al tuo nome in squadra.</p>
      <form class="gform" data-form="claim" novalidate><label class="fld"><span>Codice invito</span><input name="code" type="text" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="XXXX-XXXX" required></label>
        <p class="g-err" id="g-err" role="alert">${esc(msg)}</p><button class="btn primary block" type="submit">Collega</button></form>
      <button class="link center" data-act="logout">Esci</button>`);
  }

  /* ======================================================================
     Routing e shell
     ====================================================================== */
  function renderHeader() {
    const sel = $('#season');
    if (sel) sel.innerHTML = S.seasons.map(s => `<option value="${s}" ${S.season === s ? 'selected' : ''}>${R.seasonLabel(s)}</option>`).join('') + `<option value="all" ${S.season === 'all' ? 'selected' : ''}>Sempre</option>`;
    const me = P(myId());
    $('#user-btn').innerHTML = me ? avatar(me, 34, 'ring') : ic('user', 20);
    $('#demo-ribbon').hidden = !DEMO;
    const adm = isAdmin();
    const tab5 = $('#tab-last');
    tab5.href = adm ? '#/admin' : (myId() ? '#/giocatore/' + myId() : '#/giocatori');
    tab5.dataset.tab = adm ? 'admin' : 'me';
    tab5.innerHTML = `${ic(adm ? 'shield' : 'user', 22)}<span>${adm ? 'Admin' : 'Profilo'}</span>`;
  }


  /* ---------- Tattiche: editor e archivio ---------- */
  function getTactics() { try { return JSON.parse(pref.get('tanamen_tactics_archive') || '[]'); } catch (_) { return []; } }
  function saveTactics(items) { pref.set('tanamen_tactics_archive', JSON.stringify(items)); }
  function tacticUser() { return String(myId() || 'guest'); }
  function getTacticBoard(n) { try { return JSON.parse(pref.get('tanamen_tactic_board_'+n) || '{}'); } catch (_) { return {}; } }
  function tacticPlayerIds(board) { return Object.keys(board || {}).filter(id => id !== 'drawings'); }
  function saveTacticBoard(n, board) { pref.set('tanamen_tactic_board_'+n, JSON.stringify(board)); }
  function tacticRoleList(player) { return playerRoles(player); }
  function tacticJersey(p) { return String(p.jerseyNumber ?? p.jersey ?? p.number ?? '—'); }
  function viewTactics(id) {
    const items=getTactics(), item=id&&id!=='nuova'?items.find(x=>x.id===id):null;
    if(id==='nuova') {
      const n=Number(pref.get('tanamen_tactics_count'))===6?6:5, board=getTacticBoard(n);
      const roster=(S.players||[]).filter(p=>p.active!==false);
      const tokens=Object.entries(board).map(([pid,pos])=>{const p=P(pid);if(!p)return '';const roles=playerRoles(p), role=pos.role||roles[0]||'', out=!!role&&!roles.includes(role);return `<button type="button" class="tactic-token ${out?'out-role':''}" data-tactic-player="${esc(pid)}" style="--x:${Number(pos.x)||50}%;--y:${Number(pos.y)||50}%" aria-label="${esc(p.name)}"><b>${esc(tacticJersey(p))}</b><small>${esc(p.name)}</small><em>${esc(role||'Ruolo non assegnato')}</em></button>`;}).join('');
      const rosterHtml=roster.map(p=>{const pid=String(p.id),on=!!board[pid],roles=playerRoles(p),selected=board[pid]?.role||roles[0]||'';return `<div class="tactic-roster-player ${on?'is-on':''}"><button type="button" class="tactic-roster-drag" data-tactic-player="${esc(pid)}" aria-label="Trascina ${esc(p.name)} sul campo"><b>${esc(tacticJersey(p))}</b><span>${esc(p.name)}</span></button><select data-tactic-role-select="${esc(pid)}" aria-label="Ruolo in tattica per ${esc(p.name)}"><option value="">Ruolo…</option>${ROLE_OPTIONS.map(r=>`<option value="${esc(r)}" ${selected===r?'selected':''}>${esc(r)}</option>`).join('')}</select><button type="button" class="tactic-add-player" data-act="tactics-add" data-player="${esc(pid)}">${on?'Togli':'＋'}</button></div>`;}).join('');
      const title=pref.get('tanamen_tactics_draft_title')||'';
      return `<div class="tactics-screen tactic-editor"><a class="tactics-back" href="#/tattiche">← Annulla</a><header class="tactics-heading"><span class="tactics-icon">♟</span><div><h1>${esc(title)}</h1><p>Trascina i giocatori sul campo e assegna il ruolo</p></div></header>
        <div class="tactic-toolbar"><button type="button" data-act="tactics-count" data-count="5" class="${n===5?'is-active':''}">5vs5</button><button type="button" data-act="tactics-count" data-count="6" class="${n===6?'is-active':''}">6vs6</button><button type="button" data-act="tactics-clear">Svuota campo</button></div>
        <div class="tactic-formation-tools"><span>Formazione e schemi rapidi</span><button type="button" data-act="tactics-formation" data-formation="2-2">2-2</button><button type="button" data-act="tactics-formation" data-formation="1-2-1">1-2-1</button><button type="button" data-act="tactics-formation" data-formation="3-1">3-1</button><button type="button" data-act="tactics-formation" data-formation="calcio-inizio">Calcio d’inizio</button><button type="button" data-act="tactics-formation" data-formation="contropiede">Contropiede</button></div>
        <div id="tactic-pitch" class="tactic-pitch" aria-label="Lavagna tattica"><div class="tactic-pitch-lines"></div><svg class="tactic-draw-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="tactic-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill="currentColor"/></marker></defs>${(board.drawings||[]).map(d=>`<path class="tactic-draw-path ${esc(d.kind||'pass')}" d="M ${d.x1} ${d.y1} L ${d.x2} ${d.y2}" ${d.kind==='cover'?'':'marker-end="url(#tactic-arrow)"'}/>`).join('')}</svg><div class="tactic-player-layer">${tokens}</div><p class="pitch-hint" ${tacticPlayerIds(board).length?'hidden':''}>Aggiungi i giocatori dalla panchina</p></div><div class="tactic-draw-tools"><button type="button" data-act="tactics-draw-mode" data-mode="pass">➜ Passaggio</button><button type="button" data-act="tactics-draw-mode" data-mode="move">↝ Movimento</button><button type="button" data-act="tactics-draw-mode" data-mode="cover">— Copertura</button><button type="button" data-act="tactics-draw-undo">↶ Annulla segno</button><button type="button" data-act="tactics-draw-clear">Cancella segni</button></div>
        <section class="tactic-roster"><h3>Giocatori · ${tacticPlayerIds(board).length}/${n}</h3><div class="tactic-roster-list">${rosterHtml||'<p>Nessun giocatore disponibile</p>'}</div></section>
        <button type="button" class="tactics-propose tactic-save" data-act="tactics-save">Salva tattica</button></div>`;
    }
    if(id&&!item) return notFound('Tattica non trovata');
    if(item) {
      const selected=Array.isArray(item.players)?item.players:[], msgs=Array.isArray(item.messages)?item.messages:[];
      const tokens=selected.map((pid,i)=>{const p=P(pid);if(!p)return '';const pos=(item.board||{})[pid]||{x:18+(i%3)*32,y:20+Math.floor(i/3)*22};const roles=playerRoles(p),role=(pos.role||roles[0]||''),out=!!role&&!roles.includes(role);return `<span class="tactic-token ${out?'out-role':''}" style="--x:${Number(pos.x)||50}%;--y:${Number(pos.y)||50}%"><b>${esc(tacticJersey(p))}</b><small>${esc(p.name)}</small><em>${esc(role||'')}</em></span>`;}).join('');
      const user=tacticUser(), reaction=item.reactions&&item.reactions[user];
      const likes=Object.values(item.reactions||{}).filter(x=>x==='like').length, dislikes=Object.values(item.reactions||{}).filter(x=>x==='dislike').length;
      return `<div class="tactics-screen"><a class="tactics-back" href="#/tattiche">← Archivio tattiche</a><header class="tactics-heading"><span class="tactics-icon">♟</span><div><h1>${esc(item.title)}</h1><p>di ${esc(item.author)} · ${esc(item.format||item.formation)}</p></div></header>
        <section class="tactics-detail card"><div class="tactics-mini-pitch"><div class="tactic-pitch-lines"></div><svg class="tactic-draw-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="tactic-arrow-preview" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5 Z" fill="currentColor"/></marker></defs>${((item.board||{}).drawings||[]).map(d=>`<path class="tactic-draw-path ${esc(d.kind||'pass')}" d="M ${d.x1} ${d.y1} L ${d.x2} ${d.y2}" ${d.kind==='cover'?'':'marker-end="url(#tactic-arrow-preview)"'}/>`).join('')}</svg><div class="tactic-player-layer">${tokens||'<small>Formazione non ancora disegnata</small>'}</div></div>
        <div class="tactics-reactions"><button class="${reaction==='like'?'is-active':''}" data-act="tactics-react" data-id="${esc(item.id)}" data-kind="like">👍 ${likes}</button><button class="${reaction==='dislike'?'is-active':''}" data-act="tactics-react" data-id="${esc(item.id)}" data-kind="dislike">👎 ${dislikes}</button></div>
        <h3>Chat della tattica</h3><div class="tactics-chat">${msgs.map(m=>`<p><b>${esc(m.author)}:</b> ${esc(m.text)}</p>`).join('')||'<p class="muted-s">Ancora nessun messaggio. Avvia la discussione.</p>'}</div><button class="btn primary block" data-act="tactics-chat" data-id="${esc(item.id)}">Scrivi in chat</button></section></div>`;
    }
    const cards=items.slice().reverse().map(t=>{const rs=Object.values(t.reactions||{});return `<article class="tactics-archive-card"><a class="tactics-card-open" href="#/tattiche/${encodeURIComponent(t.id)}"><span class="tactics-thumb">⚽<small>${esc(t.format||t.formation)}</small></span><span class="tactics-card-copy"><b>${esc(t.title)}</b><small>di ${esc(t.author)} · ${esc(t.when)}</small></span><span class="tactics-card-stats"><i>👍 ${rs.filter(x=>x==='like').length}</i><i>👎 ${rs.filter(x=>x==='dislike').length}</i><i>▤ ${(t.messages||[]).length}</i></span><span class="tactics-chevron">›</span></a><button type="button" class="tactics-delete" data-act="tactics-delete" data-id="${esc(t.id)}" aria-label="Elimina ${esc(t.title)}">🗑</button></article>`;}).join('');
    return `<div class="tactics-screen"><a class="tactics-back" href="#/">← Home</a><header class="tactics-heading"><span class="tactics-icon">▤</span><div><h1>Tattiche</h1><p>Idee di gioco proposte dalla squadra</p></div></header>
      <button class="tactics-propose" data-act="tactics-propose"><span>＋</span> Proponi Tattica</button><section class="tactics-archive"><div class="tactics-archive-head"><h2><span class="tactics-folder">▰</span> Archivio Tattiche</h2><span>${items.length} proposte</span></div>${cards||'<p class="tactics-empty">Nessuna tattica ancora. Proponi la prima!</p>'}</section><p class="tactics-note">Anteprima locale: contenuti salvati solo su questo browser.</p></div>`;
  }

  function route() {
    if (!S.user || S.user.needsClaim) return;
    const seg = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const [a, b, c] = seg;
    let html, tab = 'home';
    if (!a) html = viewHome();
    else if (a === 'partite') { tab = 'matches'; html = viewMatches(); }
    else if (a === 'proponi') { tab = 'matches'; html = viewProposals(); }
    else if (a === 'partita') {
      tab = 'matches';
      if (b === 'nuova' || c === 'modifica') {
        if (!isAdmin()) html = notFound('Sezione riservata all\'amministratore');
        else {
          const id = b === 'nuova' ? null : b;
          if (id && !M(id)) html = notFound('Partita non trovata');
          else { if (!S.form || S.form.id !== id || S.form._fresh !== location.hash) { initForm(id); S.form._fresh = location.hash; } html = viewForm(); }
        }
      } else html = viewMatch(b);
    } else if (a === 'classifiche') { tab = 'lb'; html = viewLb(b); }
    else if (a === 'giocatori') { tab = 'players'; html = viewPlayers(); }
    else if (a === 'giocatore') { tab = b === myId() && !isAdmin() ? 'me' : 'players'; html = viewPlayer(b); }
    else if (a === 'confronto') { tab = 'players'; html = viewComparison(b, c); }
    else if (a === 'hall') { tab = 'lb'; html = viewHall(); }
    else if (a === 'tattiche') { tab = 'home'; html = viewTactics(b); }
    else if (a === 'gazzettanamen') { tab = 'home'; html = viewGazzettanamen(); if (!S.gazettaLoaded && !S.gazettaLoading) { S.gazettaLoading=true; Store.getGazettaEditions().then(items=>{S.gazettaEditions=items;S.gazettaLoaded=true;S.gazettaEditingId=items[0]?.id||null;}).catch(e=>toast('Gazzettanamen: '+e.message,'err')).finally(()=>{S.gazettaLoading=false;if(location.hash==='#/gazzettanamen'){route._keep=true;route();}}); } }
    else if (a === 'pallone-doro') { tab = 'pallone'; html = viewPalloneDoro(); }
    else if (a === 'stagioni') { tab = 'lb'; html = viewSeasons(); }
    else if (a === 'admin') { tab = 'admin'; html = viewAdmin(); }
    else html = notFound();

    const v = $('#view');
    v.innerHTML = html;
    v.classList.remove('view-in'); void v.offsetWidth; v.classList.add('view-in');
    $$('.tabbar a').forEach(el => el.classList.toggle('on', el.dataset.tab === tab));
    mountCharts(v); animateCounts(v);
    applyWinterEffects();
    if (!route._keep) window.scrollTo(0, 0);
    route._keep = false;
  }

  function showRatingInfoOnce() {
    if (pref.get('tanamen_rating_info_seen') === '1') return;
    const finish = () => pref.set('tanamen_rating_info_seen', '1');
    const intro = modal({
      title: 'Nuovo aggiornamento',
      html: `<div class="rating-intro"><div class="rating-condor-wrap"><img class="rating-condor" src="assets/condor-user-standard.png" alt="Condor, mascotte TANAMEN"><span class="rating-speech">NUOVO AGGIORNAMENTO!</span></div><p>Scopri come funziona il nuovo rating.</p></div>`,
      actions: [{ label: 'Scopri il rating', cls: 'primary', onClick: api => { api.close(); showRatingDetails(); } }],
      sheet: true,
    });
    intro.onDismiss = finish;
  }

  function showRatingDetails() {
    const details = modal({
      title: 'Nuovo sistema di rating',
      html: `<div class="rating-info-copy">
        <p>Il rating di ogni giocatore parte dalla <strong>media dei voti ricevuti dai compagni</strong>. A questa media si aggiungono dei bonus in base alle statistiche della partita.</p>
        <ul><li><strong>Ogni gol:</strong> +0,25</li><li><strong>Ogni assist:</strong> +0,15</li><li><strong>Clean sheet:</strong> +0,20</li></ul>
        <p>I bonus si sommano, ma non possono superare <strong>+1,20</strong> in totale. Il rating finale non può comunque essere superiore a <strong>10</strong>.</p>
        <div class="rating-example"><strong>Esempio</strong><p>Media voti 7,40. Con 2 gol (+0,50), 1 assist (+0,15) e un clean sheet (+0,20):</p><b>7,40 + 0,50 + 0,15 + 0,20 = 8,25</b><small>Il rating finale è 8,25.</small></div>
        <p>I bonus premiano le statistiche della partita, mentre la media dei voti resta la base del rating.</p>
      </div>`,
      actions: [{ label: 'Ho capito', cls: 'primary', onClick: api => { api.close(); try { finish(); } catch (e) { console.warn('Preferenza rating non salvata', e); } } }],
      sheet: true,
    });
    details.onDismiss = () => pref.set('tanamen_rating_info_seen', '1');
  }



  function showGazettaPopupIfNew() {
    const edition = (S.gazettaEditions || [])[0];
    const seenKey = 'tanamen_gazetta_popup_seen_v2';
    const forcePopup = new URLSearchParams(location.search).has('gazetta-popup');
    if (forcePopup) history.replaceState(null, '', location.pathname + location.hash);
    if (!edition || !edition.id || (!forcePopup && pref.get(seenKey) === String(edition.id))) return;
    const markSeen = () => pref.set(seenKey, String(edition.id));
    const title = esc(edition.title || 'È arrivata la nuova Gazzettanamen!');
    const intro = esc((edition.body || 'Le notizie, le perle e il dietro le quinte del giovedì.').slice(0, 170));
    const date = esc(edition.date || 'NUOVA EDIZIONE');
    const popup = modal({
      title: 'Novità · La nuova Gazzettanamen è qui!',
      html: `<div class="gazetta-launch">
        <div class="gazetta-launch-paper">
          <div class="gazetta-launch-stamp">✦ NOVITÀ ✦</div>
          <div class="gazetta-launch-mast">
            <div class="gazetta-launch-brand"><span>IL GIORNALE UFFICIALE DEL TANAMEN</span><strong>GAZZETTA<span>NAMEN</span></strong><small>EDIZIONE SPECIALE · ${date}</small></div>
          </div>
          <div class="gazetta-launch-ribbon">LA NUOVA GAZZETTANAMEN È QUI!</div>
          <div class="gazetta-launch-story">
            <div class="gazetta-launch-story-copy">
              <h2>${title}</h2><p>${intro}</p>
            </div>
            <img class="gazetta-launch-photo" src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCACHAFoDASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAABAUAAgMGAf/EADMQAAICAQIFAwIFAwQDAAAAAAECAxEABCEFEjFBURMiYTJxFCNCkbEzUoEGYqHBkuHw/8QAFwEBAQEBAAAAAAAAAAAAAAAAAQACA//EABsRAQEBAQADAQAAAAAAAAAAAAABEQISITFB/9oADAMBAAIRAxEAPwBLJp5I+oOZiya/nOy1mkikhPtCmx0H/WcyIQZhYqzlUEK0OmUrfph0sYAOCMBZrAqVntk+c9CFiABZOFw6VYWVpVEl9FrbJYBrJY74+MUWohK/hVroCKBGJtRpJtMamiZfk9DhLpvOMrHycgPMQBQvLcgK0OuWijPMNxY64hkwrvlMKkQXXMCSNsqISRfKck7mf+n/AJzneS5h986PUbQnEMKn11JHfFBpo6OBOoDHbHc62CSNsUSLbmu5wUX9AxAsts1dMjPN7WUe3xh0z6dOHhkanPt26kecW+uq7L9rJ64NNo9Xqi3Jyqig+MLjmaVF00y8ySdz2+cX+sz9GxjwvTGdlkKmlPXzhTC6fTyQT+mwoiryjsAzfSAc6Hj2kXUaJpKqSMWCBnKxR87qp74svSVA+u66V2zz1P8Ac2Xji/Moitj1+2W9IeMQ7OQ2hv74Bp1UTBh5OGysOQ+cVR8Q08WrEbNdH6huMCK1hi6bA4mkjbmLCuvnHGp/NS1pga3wJY4wrF6G52yCvCdCkkzGblkVATynpgnF0B1AMaqB0oDGXC5ESZ03/MFA1mHEo19dD0ptwMGp8ThnCY2AeU/PLj6FFiQKihQB0GL01SxrXMNheZTax1sqDQ35jlJahmu1KxwP7gCRt85zUDM/qOAtKL/ycevw2WbRB3IaeucX0B8Ygcy6dyrQCNh1BxDVXRFZmAZ7AAGQ6xAaCbYKzyXVL5yvqSeR+2MZynvGdU0TpGrmM1zX2PasSANIeZgGPW16jNdbqW1moFqQQaVcP0uihVVSSiw9xNG8zbIfisEB1ECVM6xxm2vqTfbGMWnjZDJKeWM9BW5+cIMmmWONANiNgR1F5RpS5Ykb5S6Yw1jQ6bRv6AC8y7kdfgYi1OoaSQEDZVC3fWu+MOMufThi/ua8BUCbUhQBWwUed83JotMuFLBNBzge8bNe+FaaNdXq+VRcMRt2/uPYfbAtYY4KSIlZK95qqHjHfC9P+G0Sg7M/ubK38WCPxEF8vqJfi8z1Gji1KFJUDDtfbLgKr7KOawTQ3z0PR3+cCRa3gxiDSRUwAoKeoGLfRhGxvbOuY856dsTScFRpGYSsASTVdMkQQyck6ubsHqMf6X0ZX5onJerNDcZz8Cu0lInN8DOg4Xp/wo9Rj+YfHbOffPkLzq08E/5bMwarAK/95tpV9UNXQGs81U7KnMDat38Hxk4c9rXTmJx55yKTCvjxH4xEH6U/k3izTH8yyL84bxmTn4lL5Wh/xgakC679c3pH6GP8TrY4zZtrY/AzqZZeRPbXNVgHOd4DSyyzEbItD7nHDpzRyc/1Oov4BvbBBTxRIyyEEsOVmbyTucIjnaVgGrejWeegqi9jup6eBWYSOy6iMKd+W8j6M1Gxrc96zzkODxqWFizJ4vp8nNPRfuhJ83iCKJlT6FUX3UdcJjnoeBgSo8ERHqI4Rb2vfKLq/UPIsbD5rpmcOi5pGPLEm9nphOj9hhB73f8AnAGMyTqVjUkV1Hxh7H01BO3Kt4j6Q6txJq52625/nM6XfDdPwqaUB3ZUDb1uTh0fB9OouQu33NYXqHKvwOA/gmloUzk4yc7P39owaFk08IgiaMIOils1BLXYqxQ3w8ocTnYkACxWxzGSKJH9eWSqFbmh/wC8C1nFUhJh0yiR16t2GKX1MuobnlkJPz2y91bIby8SEsgi063e3MR/GFB9VQ3b9zijh0hjn9RFDso2sXjoa+av6Mv+Ac1ICpomYyguAApFjoKwVBBGzE6k2f7VOGRibmDmMle9dx3wJ9ARNKodFVD+o9QdxlYpcEwywzaxQssjFmBojbbC9fKYtPJIrEMtVX7YHw/SmPUcxZDSWKPS884xL7UiB3J5j/8AfvkAza3UvuZ5P/LMmdmFly33Jyi0SAcjUGrtlh1K5v1UfBzQSTqgQMxUGxvnscJmiLAiwao5mylDT2DiHgjkBLHb75pEIiw9QMRdHlzIOTsd80QqFIAC9tzkHV8O08UUNRkLfu26HDeRf9uIeE6oLAyn9JsH4w78Unc5ECsmliFKZOlijeVf0Z4jKbU/S1/HT+cEWOXSnnmT2URvmumXniCORymma+/jN9c44cdXr9EQx+nGnTmYfxiXWSCbVOy/TdDOpGmgmYoWI51sFW3FjFep/wBOSIT6EnMPk75z13Jg1MDQNdsjtfUYXJwrVRD+iW+2+DSQSRk8yMK8jH0srbh5JLqPvhEq316YLw9gurAPRgQcaui10yUKJoz9VD5OY9BjN4BWxFeMHaE2OaiBkGukPpwe8jmcggH74Q2t9x+jrgWpsKGArt9sE28f85IemqcKBzn37NYuheUhmKzmyWXsOm2TJl3bfrlJJ8Gx6x2ngkjBUBAhN/JrH0ce6yGaR9tgTt+2TJmI3w1YAJzNQUYv1Gu0q7cpfbuNsmTF0hTqtZDKpCaeNb7hReCkOi2JGv75MmZ2tyIsk9bNYHnLrK/6gt5MmG1ZGckgkiKctHzg3ov8ZMmdJWLH/9k=" alt="Il Professor Condor" loading="lazy">
          </div>
          <div class="gazetta-launch-rubrics">
            <div><i>▤</i><b>Le pagelle</b><small>I voti della serata</small></div>
            <div><i>☻</i><b>Le paperate</b><small>Gli errori memorabili</small></div>
            <div><i>🏆</i><b>La miglior giocata</b><small>Il momento da applausi</small></div>
          </div>
        </div>
        <p class="gazetta-launch-caption">Le notizie, le perle e i retroscena del giovedì.</p>
      </div>`,
      actions: [
        { label: 'Dopo', cls: 'ghost', onClick: api => { markSeen(); api.close(); } },
        { label: 'Vai alla Gazzettanamen', cls: 'primary', onClick: api => { markSeen(); api.close(); location.hash = '#/gazzettanamen'; } },
      ],
    });
    popup.el.querySelector('.modal')?.classList.add('gazetta-launch-modal');
    popup.onDismiss = markSeen;
  }

  async function sendGazettaPush(title) {
    try {
      const cfg = window.TANAMEN_CONFIG || {};
      const token = await Store.getAccessToken();
      const response = await fetch(cfg.SUPABASE_URL + '/functions/v1/send-push', {
        method: 'POST',
        headers: { apikey: cfg.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '📰 Nuova Gazzettanamen', body: title || 'È uscita una nuova edizione!', url: './#/gazzettanamen' }),
      });
      if (!response.ok) console.warn('Notifica Gazzettanamen non inviata:', await response.text());
    } catch (err) { console.warn('Invio notifica Gazzettanamen non riuscito:', err); }
  }

  async function showApp() {
    $('#gate').hidden = true; $('#shell').hidden = false;
    $('#view').innerHTML = '<div class="skel"><i></i><i></i><i></i></div>';
    try { await reload(); try { await loadProposalData(); } catch (proposalErr) { console.warn('Proposte non caricate', proposalErr); S.proposals=[]; S.proposalResponses=[]; } try { S.thursdayStandings = await Store.getThursdayStandings(); } catch (_) { S.thursdayStandings = []; } try { S.traditori = await Store.getTraditori(); } catch (_) { S.traditori = []; } } catch (e) { $('#view').innerHTML = `<div class="card">${empty('shield', 'Impossibile caricare i dati', esc(e.message))}<button class="btn primary block" data-act="refresh">Riprova</button></div>`; renderHeader(); return; }
    if (isAdmin() && !DEMO) { try { S.invites = await Store.getInvites(); } catch (e) { S.invites = {}; } }
    if (!DEMO) { try { S.gazettaAuthors=await Store.getGazettaAuthors(); } catch(e) { S.gazettaAuthors=[]; } }
    if (!S.gazettaLoaded && !DEMO) { try { S.gazettaEditions=await Store.getGazettaEditions(); S.gazettaLoaded=true; S.gazettaEditingId=S.gazettaEditions[0]?.id||null; } catch(e) { console.warn('Gazzettanamen non caricata',e); } }
    startThursdaySync();
    startRealtimeSubscription();
    startAppPolling();
    if (S.season === 'all' && !S.firstLoad) {
      const saved = pref.get('tanamen_season');
      const cur = R.seasonOf(todayStr());
      S.season = saved ? (saved === 'all' ? 'all' : +saved) : (S.seasons.includes(cur) && S.matches.some(m => R.seasonOf(m.date) === cur) ? cur : 'all');
      S.firstLoad = true; recompute();
    }
    renderHeader(); route();
    showRatingInfoOnce();
    showGazettaPopupIfNew();
  }

  async function boot() {
    try { S.user = await Store.init(); }
    catch (e) { showGate(`<h1>Qualcosa non va</h1><p class="g-sub">${esc(e.message)}</p><button class="btn primary block" onclick="location.reload()">Riprova</button>`); return; }
    if (!S.user) return DEMO ? gateDemo() : gateAuth('in');
    if (S.user.needsClaim) return gateClaim();
    await showApp();
  }

  /* ======================================================================
     Azioni (delegazione eventi)
     ====================================================================== */
  let accountMenuModal = null;
  const ACT = {
    'tactics-propose': async () => {
      const title=await promptBox('Nuova tattica','Dai un nome alla tattica',''); if(!title||!title.trim())return;
      pref.set('tanamen_tactics_draft_title',title.trim());
      pref.set('tanamen_tactics_count','5'); saveTacticBoard(5,{});
      location.hash='#/tattiche/nuova'; route();
    },
    'tactics-save': async () => {
      const title=pref.get('tanamen_tactics_draft_title')||'';
      const n=Number(pref.get('tanamen_tactics_count'))===6?6:5, board=getTacticBoard(n), players=Object.keys(board);
      if(!title.trim())return toast('Inserisci il nome della tattica.','err');
      if(players.length!==n)return toast('Aggiungi tutti i '+n+' giocatori prima di salvare.','err');
      const items=getTactics(); items.push({id:'t'+Date.now(),title:title.trim(),format:n+'vs'+n,formation:n+'vs'+n,author:(P(myId())||{}).name||'Giocatore',when:new Date().toLocaleDateString('it-IT'),players,board,reactions:{},messages:[]});
      saveTactics(items); pref.set('tanamen_tactics_draft_title',''); saveTacticBoard(n,{}); location.hash='#/tattiche'; route();
    },
    'tactics-delete': async el => {
      const t=getTactics().find(x=>x.id===el.dataset.id); if(!t)return;
      if(!confirm('Eliminare la tattica «'+t.title+'» dall’archivio?'))return;
      saveTactics(getTactics().filter(x=>x.id!==t.id)); route();
    },
    'tactics-react': el => { const items=getTactics(), t=items.find(x=>x.id===el.dataset.id); if(!t)return; t.reactions=t.reactions||{}; const user=tacticUser(), kind=el.dataset.kind; t.reactions[user]=t.reactions[user]===kind?'':kind; saveTactics(items); route(); },
    'tactics-chat': async el => { const text=await promptBox('Chat tattica','Scrivi un messaggio',''); if(!text||!text.trim())return; const items=getTactics(), t=items.find(x=>x.id===el.dataset.id); if(!t)return; t.messages=t.messages||[]; t.messages.push({author:(P(myId())||{}).name||'Giocatore',text:text.trim()}); saveTactics(items); route(); },
    'tactics-draw-mode': el => { pref.set('tanamen_tactic_draw_mode',el.dataset.mode||''); route._keep=true; route(); },
    'tactics-draw-undo': () => { const n=Number(pref.get('tanamen_tactics_count'))===6?6:5,b=getTacticBoard(n); b.drawings=(b.drawings||[]).slice(0,-1); saveTacticBoard(n,b); route._keep=true; route(); },
    'tactics-draw-clear': () => { const n=Number(pref.get('tanamen_tactics_count'))===6?6:5,b=getTacticBoard(n); b.drawings=[]; saveTacticBoard(n,b); route._keep=true; route(); },
    'tactics-formation': el => {
      const n=Number(pref.get('tanamen_tactics_count'))===6?6:5, board=getTacticBoard(n), ids=Object.keys(board), kind=el.dataset.formation;
      const shapes={'2-2':[[50,89],[27,66],[73,66],[27,34],[73,34],[50,17]],'1-2-1':[[50,89],[50,67],[25,48],[75,48],[50,28],[50,14]],'3-1':[[50,89],[18,62],[50,62],[82,62],[50,30],[50,14]],'calcio-inizio':[[50,89],[50,51],[26,51],[74,51],[50,32],[50,14]],'contropiede':[[50,89],[22,66],[78,66],[37,32],[63,32],[50,14]]};
      (shapes[kind]||shapes['2-2']).slice(0,n).forEach(([x,y],i)=>{if(board[ids[i]]){board[ids[i]].x=x;board[ids[i]].y=y;}});
      saveTacticBoard(n,board); route._keep=true; route();
    },
    'tactics-count': el => {
      const oldN=Number(pref.get('tanamen_tactics_count'))===6?6:5, n=Number(el.dataset.count)===6?6:5;
      if(oldN!==n){const oldBoard=getTacticBoard(oldN);pref.set('tanamen_tactic_board_'+n,JSON.stringify(Object.fromEntries(Object.entries(oldBoard).filter(([id])=>id!=='drawings').slice(0,n))));pref.set('tanamen_tactic_board_'+oldN,'{}');}
      pref.set('tanamen_tactics_count',String(n));route._keep=true;route();
    },
    'tactics-add': el => {
      const n=Number(pref.get('tanamen_tactics_count'))===6?6:5,board=getTacticBoard(n),id=el.dataset.player;
      if(board[id])delete board[id];
      else {const occupied=tacticPlayerIds(board).length;if(occupied>=n)return toast('Il campo è pieno. Rimuovi prima un giocatore.','err');const p=P(id),roles=playerRoles(p);const slots=n===6?[[50,88],[25,67],[75,67],[25,42],[75,42],[50,22]]:[[50,88],[30,65],[70,65],[35,35],[65,35]];const [x,y]=slots[occupied]||[50,50];board[id]={x,y,role:roles[0]||''};}
      saveTacticBoard(n,board);route._keep=true;route();
    },
    'tactics-clear': () => {const n=Number(pref.get('tanamen_tactics_count'))===6?6:5;saveTacticBoard(n,{});route._keep=true;route();},
    refresh: async () => { await showApp(); },
    'toggle-winter': () => {
      if (!winterCanToggle()) return toast('Il tema invernale non è più attivabile dopo il 6 gennaio.', 'err');
      const next = winterState() === 'theme' ? 'off' : 'theme';
      pref.set('tanamen_winter_theme', next);
      applyWinterEffects();
      toast(next === 'theme' ? 'Modalità natalizia attivata' : 'Modalità natalizia disattivata');
    },
    'thursday-move': el => {
      if (!isMainAdmin()) return toast('Solo l’amministratore principale può modificare questa classifica.', 'err');
      const order = (thursdayDraft || S.thursdayStandings || S.lb.byRating.map(s => s.player.id)).slice();
      const i = Number(el.dataset.index), j = i + Number(el.dataset.dir);
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      thursdayDraft = order; route._keep = true; route();
    },
    'thursday-save': async () => {
      if (!isMainAdmin()) return toast('Solo l’amministratore principale può modificare questa classifica.', 'err');
      try {
        const order = (thursdayDraft || S.thursdayStandings || S.lb.byRating.map(s => s.player.id)).slice();
        await Store.setThursdayStandings(order);
        S.thursdayStandings = order; thursdayDraft = null; route._keep = true; route();
        toast('Classifica del Giovedì salvata');
      } catch (e) { toast(e.message || 'Impossibile salvare la classifica', 'err'); }
    },
    'traditori-add': async () => { if (!isMainAdmin()) return toast('Solo Condor può modificare questa lista.', 'err'); const id = document.querySelector('#traditori-player-select')?.value; if (!id) return toast('Scegli un giocatore.', 'err'); try { await Store.setTraditore(id, true); S.traditori = await Store.getTraditori(); route(); toast('Aggiunto ai Traditori'); } catch (e) { toast(e.message || 'Errore', 'err'); } },
    'traditori-remove': async el => { if (!isMainAdmin()) return toast('Solo Condor può modificare questa lista.', 'err'); try { await Store.setTraditore(el.dataset.player, false); S.traditori = await Store.getTraditori(); route(); toast('Rimosso dai Traditori'); } catch (e) { toast(e.message || 'Errore', 'err'); } },
    'dashboard-standing': el => { dashboardStandingTab = el.dataset.kind === 'thursday' ? 'thursday' : 'general'; route._keep = true; route(); },
    'thursday-toggle': async el => {
      if (!isAdmin()) return toast('Solo l’amministratore può cambiare la modalità.', 'err');
      el.disabled = true;
      try {
        thursdayMode = await Store.setThursdayMode(!thursdayMode);
        applyThursdayMode();
        route();
        toast(thursdayMode ? 'Modalità Giovedì attivata per tutti ⚡' : 'Modalità Giovedì disattivata');
      } catch (e) { toast(e.message || 'Impossibile aggiornare la modalità', 'err'); }
      finally { el.disabled = false; }
    },
    'proposal-create': async () => {
      if (DEMO || !Store.sb) return toast('Le proposte richiedono il database condiviso.', 'err');
      const dt=$('#proposal-date')?.value, place=$('#proposal-place')?.value||'', notes=$('#proposal-notes')?.value||'';
      if (!dt) return toast('Scegli data e ora.', 'err');
      try {
        const {data,error}=await Store.sb.rpc('create_match_proposal',{p_proposed_at:new Date(dt).toISOString(),p_place:place,p_notes:notes});
        if(error) throw error; await notifyProposal('proposal_created',data); await loadProposalData(); route(); toast('Proposta inviata alla squadra ⚽');
      } catch(err) { toast(err.message||'Impossibile inviare la proposta','err'); }
    },
    'proposal-answer': async el => {
      try {
        const {error}=await Store.sb.rpc('respond_match_proposal',{p_proposal:el.dataset.id,p_answer:el.dataset.answer}); if(error) throw error;
        await notifyProposal('response',el.dataset.id); await loadProposalData(); route(); toast('Risposta registrata');
      } catch(err) { toast(err.message||'Impossibile registrare la risposta','err'); }
    },
    'proposal-confirm': async el => {
      if (!isAdmin()) return toast('Solo l’amministratore può confermare.', 'err');
      if (!(await confirmBox('Confermare la partita?', 'La proposta diventerà una partita in calendario, con i giocatori che hanno risposto “Ci sono”.', 'Conferma'))) return;
      try {
        const {data,error}=await Store.sb.rpc('admin_confirm_match_proposal',{p_proposal:el.dataset.id}); if(error) throw error;
        await notifyProposal('confirmed',el.dataset.id); await showApp(); location.hash='#/partita/'+data; toast('Partita aggiunta al calendario');
      } catch(err) { toast(err.message||'Impossibile confermare','err'); }
    },
    'proposal-delete': async el => {
      const proposal = (S.proposals || []).find(p => p.id === el.dataset.id);
      if (!proposal || !(proposal.proposer_id === myId() || isAdmin())) return toast('Può eliminarla solo chi l’ha proposta o un admin.', 'err');
      if (!(await confirmBox('Eliminare la proposta?', 'La proposta verrà rimossa anche dalla lista degli altri giocatori.', 'Elimina', true))) return;
      try {
        const { error } = await Store.sb.rpc('delete_match_proposal', { p_proposal: el.dataset.id });
        if (error) throw error;
        await notifyProposal('deleted', el.dataset.id);
        await loadProposalData(); route(); toast('Proposta eliminata');
      } catch (err) { toast(err.message || 'Impossibile eliminare la proposta', 'err'); }
    },
    menu: () => {
      const me = P(myId());
      const m = modal({
        title: me ? me.name : 'Account', sheet: true,
        html: `<div class="menu">${S.user.email ? `<p class="muted-s">${esc(S.user.email)}</p>` : ''}
          ${me ? `<a class="mi" href="#/giocatore/${me.id}" data-x>${ic('user', 18)}Il mio profilo</a><button class="mi" data-act="avatar-pick"><span class="menu-action-icon" aria-hidden="true">📸</span>${me.avatar_url ? 'Cambia foto profilo' : 'Carica foto profilo'}</button><button class="mi" data-act="avatar-remove" ${me.avatar_url ? '' : 'disabled'}><span class="menu-action-icon" aria-hidden="true">❌</span>Rimuovi foto</button><input id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>` : ''}
          <button class="mi" data-act="push-enable" data-x><span class="menu-action-icon" aria-hidden="true">🔈</span>Attiva notifiche</button><button class="mi" data-act="push-test" data-x><span class="menu-action-icon" aria-hidden="true">⚒️</span>Test notifiche</button><button class="mi" data-act="refresh" data-x>${ic('refresh', 18)}Aggiorna dati</button>
          <button class="mi" data-act="logout" data-x>${ic('logout', 18)}${DEMO ? 'Cambia utente' : 'Esci'}</button></div>`,
      });
      accountMenuModal = m;
      m.el.addEventListener('click', e => {
        const item = e.target.closest('.mi');
        // Keep the modal and its file input alive while the native file picker is open.
        if (item && item.dataset.act !== 'avatar-pick') setTimeout(() => m.close(), 0);
      });
    },
    'avatar-pick': () => { if (DEMO) { toast('La foto profilo richiede un account collegato.', 'err'); return; } $('#avatar-file')?.click(); },
    'avatar-remove': async () => {
      try {
        if (!P(myId()) || !Store.sb || !S.user?.id) throw new Error('Account non disponibile');
        const { error } = await Store.sb.rpc('remove_my_avatar');
        if (error) throw error;
        await showApp();
        toast('Foto profilo rimossa');
      } catch (err) {
        toast(err.message || 'Impossibile rimuovere la foto', 'err');
      }
    },
    'push-enable': async () => {
      try {
        if (DEMO || !Store.getAccessToken) throw new Error('Le notifiche push richiedono un account collegato al database condiviso.');
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Questo browser non supporta le notifiche push.');
        const key = CONF.VAPID_PUBLIC_KEY || '';
        if (!key) throw new Error('Le notifiche sono predisposte, ma manca la chiave VAPID pubblica. Consultare PUSH-SETUP.md.');
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('Permesso notifiche non concesso.');
        const reg = await navigator.serviceWorker.register('./service-worker.js');
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
        const cfg = window.TANAMEN_CONFIG || {};
        if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) throw new Error('Configurazione Supabase mancante.');
        const response = await fetch(cfg.SUPABASE_URL + '/rest/v1/push_subscriptions', { method:'POST', headers:{'apikey':cfg.SUPABASE_ANON_KEY,'Authorization':'Bearer '+(await Store.getAccessToken()),'Content-Type':'application/json','Prefer':'resolution=merge-duplicates'}, body:JSON.stringify({user_id:S.user.id,subscription:sub.toJSON(),endpoint:sub.endpoint}) });
        if (!response.ok) throw new Error('Subscription non salvata. Verifica tabella e policy SQL.');
        toast('Notifiche attivate su questo dispositivo');
      } catch(err) { toast(err.message || 'Impossibile attivare notifiche', 'err'); }
    },'push-test': async () => {
try {
const cfg = window.TANAMEN_CONFIG || {};
const token = await Store.getAccessToken();
const response = await fetch(cfg.SUPABASE_URL + '/functions/v1/send-push', {
method: 'POST',
headers: {
'apikey': cfg.SUPABASE_ANON_KEY,
'Authorization': 'Bearer ' + token,
'Content-Type': 'application/json'
},
body: JSON.stringify({
title: 'TANAMEN ⚽',
body: 'Notifica di prova! Le push funzionano.'
})
});
const result = await response.json();
if (!response.ok) throw new Error(result.error || 'Errore invio');
toast('Invio completato: ' + result.sent);
} catch (err) {
toast(err.message || 'Errore notifiche', 'err');
}
},
    logout: async () => { await Store.signOut(); S.user = null; S.form = null; S.ballot = null; location.hash = ''; DEMO ? gateDemo() : gateAuth('in'); },
    'demo-pick': async el => { S.user = await Store.demoLogin(el.dataset.id); location.hash = ''; await showApp(); },
    'demo-reset': async () => { if (await confirmBox('Ripristinare i dati di esempio?', 'Le modifiche fatte in demo andranno perse.', 'Ripristina', true)) { S.user = await Store.resetDemo(); await run(async () => { }, 'Dati di esempio ripristinati'); renderHeader(); } },
    'demo-clear': async () => { if (await confirmBox('Svuotare tutte le partite?', 'Restano i giocatori. Utile per iniziare da zero in demo.', 'Svuota', true)) await run(() => Store.clearMatches(), 'Partite eliminate'); },
    'gazetta-author-toggle': async el => {
      if(!isMainAdmin()) return toast('Solo l’amministratore principale può gestire gli autori.','err');
      const playerId=el.dataset.id, enabled=el.dataset.enabled!=='1';
      try { await Store.setGazettaAuthor(playerId,enabled); S.gazettaAuthors=await Store.getGazettaAuthors(); route._keep=true; route(); toast(enabled?'Autore autorizzato':'Autore revocato'); }
      catch(e){toast(e.message||'Impossibile aggiornare i permessi','err');}
    },
    'gazetta-save': async () => {
      if(!canPublishGazetta()) return toast('Non sei autorizzato a pubblicare nella Gazzettanamen.','err');
      const isNewEdition = !S.gazettaEditingId;
      const title=$('#gazetta-title')?.value.trim(),body=$('#gazetta-body')?.value.trim();
      if(!title||!body)return toast('Inserisci titolo e testo dell’articolo.','err');
      let imageUrl=$('#gazetta-image')?.value.trim()||S.gazettaEditions.find(x=>x.id===S.gazettaEditingId)?.imageUrl||'';
      const file=$('#gazetta-image-file')?.files?.[0];
      try {
        if(file) imageUrl=await Store.uploadGazettaImage(file);
        if(imageUrl&&!/^https?:\/\//i.test(imageUrl))return toast('Inserisci un link immagine valido o carica una foto.','err');
        const id=await Store.saveGazettaEdition({id:S.gazettaEditingId,title,kicker:$('#gazetta-kicker')?.value.trim()||'ULTIMA EDIZIONE',body,playerId:$('#gazetta-player')?.value||'',imageUrl});
        S.gazettaEditions=await Store.getGazettaEditions();S.gazettaLoaded=true;S.gazettaEditingId=id;S.gazettaDraft=null;
        if (isNewEdition) { await sendGazettaPush(title); }
        route._keep=true;route();toast('Edizione pubblicata e condivisa con la squadra');
      } catch(e){toast(e.message||'Errore nel salvataggio','err');}
    },
    'gazetta-new': () => {if(!canPublishGazetta())return;S.gazettaDraft={title:'',kicker:'NUOVA EDIZIONE',body:'',playerId:'',imageUrl:'',date:new Date().toISOString().slice(0,10)};S.gazettaEditingId=null;route._keep=true;route();},
    'gazetta-delete': async () => {
      const current=S.gazettaEditions.find(x=>x.id===S.gazettaEditingId);if(!current||!canPublishGazetta())return;
      if(await confirmBox('Eliminare l’edizione?','Verrà rimossa dal giornale per tutti i giocatori.','Elimina',true)){
        try{await Store.deleteGazettaEdition(current.id);S.gazettaEditions=await Store.getGazettaEditions();S.gazettaEditingId=S.gazettaEditions[0]?.id||null;S.gazettaDraft=null;route._keep=true;route();toast('Edizione eliminata');}catch(e){toast(e.message,'err');}
      }
    },
    'gazetta-open': el => {S.gazettaDraft=null;S.gazettaEditingId=el.dataset.id;route._keep=true;route();},
    'g-switch': el => gateAuth(el.dataset.mode),
    'toggle-row': el => el.classList.toggle('open'),

    'vote-pick': el => {
      const b = S.ballot; if (!b) return;
      const picked = +el.dataset.v;
      b.votes[el.dataset.p] = picked;
      const m = M(b.matchId); const root = $('#vote-root');
      if (m && root) {
        root.innerHTML = renderVote(m);
        // I voti alti ricevono un piccolo momento celebrativo; quelli bassi restano sobri.
        if (picked >= 8) {
          const selected = Array.from(root.querySelectorAll('.vc.on')).find(btn => btn.dataset.p === el.dataset.p);
          if (selected) {
            selected.classList.add('vote-celebrate');
            if (picked === 10) selected.classList.add('vote-perfect');
          }
        }
      }
    },
    'vote-submit': async el => {
      const b = S.ballot, m = b && M(b.matchId); if (!m) return;
      const ok = await confirmBox('Inviare i voti?', 'Non potrai più modificarli. I tuoi voti restano anonimi.', 'Invia voti');
      if (!ok) return;
      el.disabled = true;
      const list = Object.entries(b.votes).map(([playerId, score]) => ({ playerId, score }));
      route._keep = true;
      if (await run(() => Store.submitVotes(m.id, list), 'Voti inviati, grazie!')) S.ballot = null; else el.disabled = false;
    },

    'm-open': el => run(() => Store.setStatus(el.dataset.id, 'aperta'), 'Votazioni aperte'),
    'm-close': async el => {
      const m = M(el.dataset.id);
      if (await confirmBox('Chiudere le votazioni?', `Hanno votato ${m.ballots.length} su ${m.participants.length}. Verranno calcolati i rating e nessuno potrà più votare.`, 'Chiudi e calcola')) {
        route._keep = true; run(() => Store.setStatus(m.id, 'chiusa'), 'Votazioni chiuse: rating calcolati');
      }
    },
    'm-reopen': async el => {
      if (await confirmBox('Riaprire le votazioni?', 'I rating di questa partita spariranno finché non richiudi le votazioni. I voti già dati restano.', 'Riapri')) run(() => Store.setStatus(el.dataset.id, 'aperta'), 'Votazioni riaperte');
    },
    'm-edit': el => { S.form = null; location.hash = '#/partita/' + el.dataset.id + '/modifica'; },
    'm-del': async el => {
      const m = M(el.dataset.id);
      if (await confirmBox('Eliminare la partita?', `${esc(m.teamA)} ${m.scoreA ?? '–'}-${m.scoreB ?? '–'} ${esc(m.teamB)} del ${dShort(m.date)}: verranno cancellati anche voti e statistiche. Non si può annullare.`, 'Elimina', true)) {
        location.hash = '#/partite'; run(() => Store.deleteMatch(m.id), 'Partita eliminata');
      }
    },

    step: el => {
      const f = S.form, d = +el.dataset.d, k = el.dataset.k, o = el.dataset.pid ? f.roster[el.dataset.pid] : f;
      o[k] = Math.max(0, Math.min(k.startsWith('score') ? 99 : 20, (+o[k] || 0) + d));
      renderForm();
    },
    'f-team': el => { const r = S.form.roster[el.dataset.pid]; r.team = el.dataset.t || null; if (!r.team) { r.goals = 0; r.assists = 0; r.cleanSheet = false; } renderForm(); },
    'f-clean-sheet': el => { const r = S.form.roster[el.dataset.pid]; if (r) r.cleanSheet = !!el.checked; },
    'f-fill': () => { let i = 0; S.players.filter(p => p.active).forEach(p => { S.form.roster[p.id].team = S.form.teamB.trim() ? (i++ % 2 ? 'B' : 'A') : 'A'; }); renderForm(); },
    'f-usesum': () => {
      const f = S.form; let a = 0, b = 0;
      Object.values(f.roster).forEach(r => { if (r.team === 'A') a += r.goals; if (r.team === 'B') b += r.goals; });
      f.scoreA = a; f.scoreB = b; renderForm();
    },
    'f-save': () => saveForm(),
    'f-cancel': () => { const id = S.form && S.form.id; S.form = null; location.hash = id ? '#/partita/' + id : '#/partite'; },

    'role-edit': el => {
      const box = el.closest('.role-profile');
      if (!box) return;
      const options = box.querySelector('.role-profile-options');
      const actions = box.querySelector('.role-profile-actions');
      const opening = options.hidden;
      options.hidden = !opening;
      actions.hidden = !opening;
      el.textContent = opening ? 'Annulla' : 'Cambia ruoli';
      el.setAttribute('aria-expanded', opening ? 'true' : 'false');
      if (opening) {
        const p = P(box.dataset.playerId);
        const selected = new Set(playerRoles(p));
        box.querySelectorAll('.role-option').forEach(btn => {
          const on = selected.has(btn.dataset.role);
          btn.classList.toggle('is-selected', on);
          btn.setAttribute('aria-pressed', String(on));
          btn.querySelector('span').textContent = on ? '✓' : '+';
        });
      }
    },
    'role-toggle': el => {
      const box = el.closest('.role-profile');
      if (!box || box.querySelector('.role-profile-options').hidden) return;
      const selected = [...box.querySelectorAll('.role-option.is-selected')];
      const role = el.dataset.role;
      if (!ROLE_OPTIONS.includes(role)) return;
      const already = el.classList.contains('is-selected');
      if (!already && selected.length >= 2) { toast('Puoi scegliere al massimo due ruoli', 'err'); return; }
      el.classList.toggle('is-selected', !already);
      el.setAttribute('aria-pressed', String(!already));
      el.querySelector('span').textContent = already ? '+' : '✓';
    },
    'role-save': async el => {
      const box = el.closest('.role-profile');
      const p = P(el.dataset.id);
      if (!box || !p || p.id !== myId()) return;
      const roles = [...box.querySelectorAll('.role-option.is-selected')].map(btn => btn.dataset.role);
      route._keep = true;
      await run(() => Store.updateMyRoles(roles), 'Ruoli aggiornati');
    },
    'vice-admin-set': async () => {
      if (!isMainAdmin()) return toast('Solo l’Admin principale può nominare o revocare il Vice Admin.', 'err');
      const current = S.players.find(p => p.isViceAdmin);
      const options = S.players.filter(p => p.active && !p.isAdmin).map(p => `${p.id}|${p.name}`).join('\n');
      const choice = await promptBox('Nomina Vice Admin', `Inserisci il nome esatto di un giocatore attivo per nominarlo. Lascia vuoto per revocare${current ? ` (attuale: ${current.name})` : ''}.\n\n${S.players.filter(p=>p.active&&!p.isAdmin).map(p=>p.name).join(', ')}`, current ? current.name : '', 'Conferma');
      if (choice === null) return;
      const name = choice.trim();
      const target = name ? S.players.find(p => p.active && !p.isAdmin && p.name.toLowerCase() === name.toLowerCase()) : null;
      if (name && !target) return toast('Nome non trovato tra i giocatori attivi.', 'err');
      if (target && target.id === current?.id) return toast('È già il Vice Admin.', 'err');
      if (!(await confirmBox(target ? 'Confermare Vice Admin?' : 'Revocare il Vice Admin?', target ? `${target.name} potrà gestire partite e votazioni, ma non giocatori o permessi.` : 'Il Vice Admin attuale perderà i permessi.', 'Conferma'))) return;
      try { await Store.setViceAdmin(target ? target.id : null); await reload(); route._keep = true; route(); toast(target ? `${target.name} nominato Vice Admin` : 'Vice Admin revocato'); }
      catch (e) { toast(e.message || 'Impossibile aggiornare il Vice Admin', 'err'); }
    },
    'p-add': async () => { const n = await promptBox('Nuovo giocatore', 'Nome', '', 'Aggiungi'); if (n) { route._keep = true; await run(() => Store.createPlayer(n), 'Giocatore aggiunto'); if (!DEMO) S.invites = await Store.getInvites(); route(); } },
    'p-rename': async el => { const p = P(el.dataset.id); const n = await promptBox('Rinomina giocatore', 'Nome', p.name); if (n) { route._keep = true; run(() => Store.updatePlayer(p.id, { name: n }), 'Nome aggiornato'); } },
    'p-number': async el => { const p = P(el.dataset.id); const raw = await promptBox('Numero di maglia', 'Inserisci 0–99 oppure lascia vuoto per rimuoverlo', p.jerseyNumber == null ? '' : String(p.jerseyNumber), 'Salva'); if (raw === null) return; const n = raw.trim() === '' ? null : Number(raw); if (n !== null && (!Number.isInteger(n) || n < 0 || n > 99)) { toast('Inserisci un numero da 0 a 99', 'err'); return; } route._keep = true; run(() => Store.updatePlayer(p.id, { jerseyNumber: n }), 'Numero di maglia aggiornato'); },
    'p-active': async el => { const p = P(el.dataset.id); if (!p) return; const removing = !!p.active; if (removing && !(await confirmBox('Rimuovere dalla squadra?', `${esc(p.name)} non comparirà più tra i giocatori attivi e non sarà selezionabile nelle nuove partite. Le sue partite e statistiche storiche restano salvate; potrai riaggiungerlo in seguito.`, 'Rimuovi'))) return; route._keep = true; run(() => Store.updatePlayer(p.id, { active: !p.active }), removing ? 'Giocatore rimosso dalla squadra' : 'Giocatore riaggiunto alla squadra'); },
    'p-admin': async el => {
      const p = P(el.dataset.id);
      if (await confirmBox(p.isAdmin ? 'Togliere i permessi admin?' : 'Rendere amministratore?', `${esc(p.name)} ${p.isAdmin ? 'non potrà più gestire partite e giocatori.' : 'potrà creare partite, chiudere le votazioni e gestire i giocatori.'}`, 'Conferma')) {
        route._keep = true; await run(() => Store.updatePlayer(p.id, { isAdmin: !p.isAdmin }), 'Permessi aggiornati');
        if (p.id === myId()) { const d = P(myId()); S.user.isAdmin = !!(d && d.isAdmin); renderHeader(); route(); }
      }
    },
    'p-copy': async el => { try { await navigator.clipboard.writeText(el.dataset.code); toast('Codice copiato'); } catch (e) { toast(el.dataset.code); } },
    'p-regen': async el => { try { await Store.regenInvite(el.dataset.id); S.invites = await Store.getInvites(); route._keep = true; route(); toast('Nuovo codice generato'); } catch (e) { toast(e.message, 'err'); } },
    'p-unlink': async el => {
      const p = P(el.dataset.id);
      if (await confirmBox('Scollegare l\'account?', `${esc(p.name)} dovrà usare un nuovo codice invito per ricollegarsi. Statistiche e voti restano.`, 'Scollega', true)) {
        try { await Store.unlinkPlayer(p.id); S.invites = await Store.getInvites(); await reload(); route._keep = true; route(); toast('Account scollegato'); } catch (e) { toast(e.message, 'err'); }
      }
    },
  };

  // Micro-animazioni e feedback touch: decorative, brevi e senza bloccare i controlli.
  function tanBurst(el, gold = false) {
    if (!el || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const r = el.getBoundingClientRect();
    const fx = document.createElement('span');
    fx.className = `tan-burst${gold ? ' gold' : ''}`;
    fx.setAttribute('aria-hidden', 'true');
    fx.textContent = gold ? '✦ ✧ ✦' : '✦ ✧';
    fx.style.left = `${r.left + r.width / 2}px`;
    fx.style.top = `${r.top + r.height / 2}px`;
    document.body.appendChild(fx);
    window.setTimeout(() => fx.remove(), 900);
  }

  function spawnNavBall(nav) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = nav.getBoundingClientRect();
    const ball = document.createElement('span');
    ball.className = 'nav-ball-pop';
    ball.setAttribute('aria-hidden', 'true');
    ball.textContent = '⚽';
    ball.style.left = `${r.left + r.width / 2}px`;
    ball.style.top = `${r.top + r.height / 2}px`;
    document.body.appendChild(ball);
    window.setTimeout(() => ball.remove(), 760);
  }

  document.addEventListener('click', e => {
    const nav = e.target.closest('.tabbar a[data-tab]');
    if (nav) {
      nav.classList.remove('tap-pop'); void nav.offsetWidth; nav.classList.add('tap-pop');
      if (nav.dataset.tab === 'matches') spawnNavBall(nav);
      else if (nav.dataset.tab === 'players') { /* original player glyph animates in place */ }
      else if (nav.dataset.tab === 'lb') tanBurst(nav, true);
      else tanBurst(nav, false);
      window.setTimeout(() => nav.classList.remove('tap-pop'), 650);
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.dataset.act === 'vote-pick' && Number(el.dataset.v) >= 8) tanBurst(el, Number(el.dataset.v) === 10);
    if (el.dataset.act === 'step' && el.dataset.k === 'goals' && Number(el.dataset.d) > 0) tanBurst(el);
    const fn = ACT[el.dataset.act];
    if (fn) { if (el.tagName === 'A') e.preventDefault(); fn(el, e); }
  });

  let tacticDrawStart = null;
  document.addEventListener('pointerdown', e => {
    const pitch=e.target.closest('#tactic-pitch'); const mode=pref.get('tanamen_tactic_draw_mode');
    if(!pitch||!mode||e.target.closest('[data-tactic-player]')) return;
    const r=pitch.getBoundingClientRect(); tacticDrawStart={mode,x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};
    e.preventDefault();
  });
  document.addEventListener('pointerup', e => {
    if(!tacticDrawStart)return; const start=tacticDrawStart;tacticDrawStart=null;
    const pitch=document.getElementById('tactic-pitch'); if(!pitch)return; const r=pitch.getBoundingClientRect();
    const end={x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};
    if(Math.hypot(end.x-start.x,end.y-start.y)<3)return;
    const n=Number(pref.get('tanamen_tactics_count'))===6?6:5,b=getTacticBoard(n);b.drawings=b.drawings||[];
    b.drawings.push({kind:start.mode,x1:+start.x.toFixed(1),y1:+start.y.toFixed(1),x2:+end.x.toFixed(1),y2:+end.y.toFixed(1)});
    saveTacticBoard(n,b);route._keep=true;route();
  });
  let tacticDrag = null;
  document.addEventListener('pointerdown', e => { const token=e.target.closest('[data-tactic-player]'); if(token) tacticDrag={id:token.dataset.tacticPlayer}; });
  document.addEventListener('pointerup', e => {
    if(!tacticDrag) return;
    const drag=tacticDrag; tacticDrag=null;
    const pitch=document.getElementById('tactic-pitch'); if(!pitch) return;
    const rect=pitch.getBoundingClientRect(); if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) return;
    const n=Number(pref.get('tanamen_tactics_count'))===6?6:5, board=getTacticBoard(n);
    if(!board[drag.id]&&tacticPlayerIds(board).length>=n)return toast('Il campo è pieno. Rimuovi prima un giocatore.','err');
    const p=P(drag.id), roles=playerRoles(p);
    board[drag.id]=board[drag.id]||{role:roles[0]||''};
    board[drag.id].x=Math.max(4,Math.min(96,((e.clientX-rect.left)/rect.width)*100));
    board[drag.id].y=Math.max(4,Math.min(96,((e.clientY-rect.top)/rect.height)*100));
    saveTacticBoard(n,board); route._keep=true; route();
  });
  document.addEventListener('change', e => {
    if(e.target.matches('[data-tactic-role-select]')) {
      const n=Number(pref.get('tanamen_tactics_count'))===6?6:5, id=e.target.dataset.tacticRoleSelect;
      const board=getTacticBoard(n); if(!board[id])return toast('Aggiungi prima il giocatore al campo.','err');
      board[id].role=e.target.value; saveTacticBoard(n,board); route._keep=true; route();
    }
  });

  document.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.bind;
    if (k && S.form) S.form[k] = e.target.value;
  });
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'avatar-file' && t.files?.[0]) {
      const file = t.files[0];
      // The change event proves the user has selected a file; it is now safe to close the menu.
      accountMenuModal?.close();
      accountMenuModal = null;
      try {
        if (file.size > 2 * 1024 * 1024) throw new Error('La foto deve pesare al massimo 2 MB.');
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Usa un’immagine JPG, PNG o WebP.');
        if (!P(myId()) || !Store.sb || !S.user?.id) throw new Error('Account non disponibile.');

        toast('Caricamento foto…');
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        // Ogni immagine ha un percorso nuovo: non serve upsert e basta la policy INSERT del proprietario.
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const path = `${S.user.id}/profile-${stamp}.${ext}`;
        const { error: upErr } = await Store.sb.storage.from('avatars').upload(path, file, {
          upsert: false,
          contentType: file.type,
          cacheControl: '3600'
        });
        if (upErr) throw upErr;

        const { data } = Store.sb.storage.from('avatars').getPublicUrl(path);
        const { error: rpcErr } = await Store.sb.rpc('set_my_avatar', { p_avatar_url: data.publicUrl });
        if (rpcErr) throw rpcErr;

        await showApp();
        toast('Foto profilo aggiornata');
      } catch (err) {
        console.error('TANAMEN avatar upload:', err);
        const message = err.message || 'Impossibile caricare la foto';
        toast(message, 'err');
      } finally {
        t.value = '';
      }
      return;
    }
    if (t.id === 'season') {
      S.season = t.value === 'all' ? 'all' : +t.value; pref.set('tanamen_season', String(S.season));
      recompute(); route._keep = true; route(); return;
    }
    if (t.dataset && t.dataset.bindCheck && S.form) S.form[t.dataset.bindCheck] = t.checked;
    if (t.dataset && t.dataset.bind && S.form && (t.dataset.bind === 'teamA' || t.dataset.bind === 'teamB')) renderForm();
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault();
    const err = $('#g-err'), btn = $('button[type=submit]', f); btn.disabled = true;
    try {
      const fd = new FormData(f);
      if (f.dataset.form === 'auth') {
        const email = String(fd.get('email') || '').trim(), pw = String(fd.get('password') || '');
        if (!email || !pw) throw new Error('Inserisci email e password');
        const res = f.dataset.mode === 'up' ? await Store.signUp(email, pw) : await Store.signIn(email, pw);
        if (res && res.confirmEmail) return gateAuth('in', 'Registrazione fatta! Controlla la posta e conferma l\'email, poi accedi.');
        S.user = res;
      } else {
        const code = String(fd.get('code') || '').trim();
        if (!code) throw new Error('Inserisci il codice invito');
        S.user = await Store.claimPlayer(code);
      }
      if (S.user.needsClaim) return gateClaim();
      location.hash = ''; await showApp();
    } catch (ex) { if (err) err.textContent = ex.message; btn.disabled = false; }
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('focus', () => { if (!DEMO && S.user && !S.user.needsClaim && Date.now() - S.loadedAt > 60000) reload().then(() => { route._keep = true; if (!$('#vote-root') && !$('#form-root')) route(); }).catch(() => { }); });

  boot();
})();
