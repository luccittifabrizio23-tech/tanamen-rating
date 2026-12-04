/* ==========================================================================
   TANAMEN RATING — motore di calcolo (logica pura, nessuna dipendenza dal DOM)

   Rating di una partita (scala 0–10), per ogni giocatore:

       rating = 70% · media voti dei compagni
              + 20% · punteggio offensivo   (gol + assist)
              + 10% · punteggio prestazione (rendimento relativo + risultato)

   Come resta equilibrato (non favorisce solo gli attaccanti):
   - Entrambi i bonus partono da BASE = 6 ("la sufficienza"): chi non segna e non
     fa assist ha 6 nel punteggio offensivo, quindi nessuna penalità.
   - Gol e assist valgono con punti decrescenti (1° gol 1.5, 2° 1.2, 3° 0.9, poi 0.6).
     L'effetto massimo del bonus offensivo sul rating finale è +0.8.
   - La prestazione (10%) premia tutti: voto sopra la media della partita,
     vittoria di squadra e miglior voto dei compagni. Un difensore con voti alti
     può battere un attaccante con voti mediocri.
   Il rating si calcola solo a votazioni chiuse. Funziona in browser (window.Rating)
   e in Node (tests/rating.test.js).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rating = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CFG = {
    W_VOTES: 0.70,
    W_OFF: 0.20,
    W_PERF: 0.10,
    BASE: 6.0,
    GOAL_PTS: [1.5, 1.2, 0.9, 0.6],     // punti marginali: 1°, 2°, 3°, poi 4°+ gol
    ASSIST_PTS: [1.0, 0.8, 0.6, 0.4],   // idem per gli assist
    RESULT_PTS: { W: 0.8, D: 0, L: -0.8 },
    REL_FACTOR: 1.5,                    // punti per ogni punto di voto sopra/sotto la media partita
    TOP_VOTE_BONUS: 0.7,                // miglior voto medio della partita
    MIN_GAMES: 3,                       // sotto questa soglia il rating è "provvisorio"
    FORM_WINDOW: 5,                     // partite considerate per la forma recente
  };

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const round2 = x => Math.round(x * 100) / 100;
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);

  /* ---------- Stagioni (settembre → agosto) ---------- */
  function seasonOf(dateStr) {
    const y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7);
    return m >= 9 ? y : y - 1;
  }
  const seasonLabel = s => `${s}/${String(s + 1).slice(2)}`;

  /* ---------- Componenti del rating ---------- */
  function stepPoints(n, table) {
    let t = 0;
    for (let i = 0; i < (n || 0); i++) t += table[Math.min(i, table.length - 1)];
    return t;
  }

  function offensiveScore(goals, assists) {
    return clamp(CFG.BASE + stepPoints(goals, CFG.GOAL_PTS) + stepPoints(assists, CFG.ASSIST_PTS), 0, 10);
  }

  function resultFor(match, team) {
    const a = match.scoreA, b = match.scoreB;
    if (a == null || b == null) return null;
    const mine = team === 'A' ? a : b, opp = team === 'A' ? b : a;
    return mine > opp ? 'W' : mine < opp ? 'L' : 'D';
  }

  /* ---------- Calcolo di una partita ----------
     match: { id, status, scoreA, scoreB, participants:[{playerId, team, goals, assists, voteAvg, voteCount}] }
     voteAvg arriva già calcolato (dal database alla chiusura delle votazioni). */
  function computeMatch(match) {
    const closed = match.status === 'chiusa';
    const parts = match.participants || [];
    const voted = closed ? parts.filter(p => p.voteAvg != null) : [];
    const mean = voted.length ? sum(voted, p => p.voteAvg) / voted.length : null;
    const top = voted.length ? Math.max(...voted.map(p => p.voteAvg)) : null;

    const entries = parts.map(p => {
      const result = resultFor(match, p.team);
      const off = offensiveScore(p.goals, p.assists);
      let perf = null, rating = null, contrib = null;
      if (closed && p.voteAvg != null) {
        perf = clamp(
          CFG.BASE
          + CFG.REL_FACTOR * (p.voteAvg - mean)
          + (result ? CFG.RESULT_PTS[result] : 0)
          + (p.voteAvg === top ? CFG.TOP_VOTE_BONUS : 0),
          0, 10);
        contrib = { votes: CFG.W_VOTES * p.voteAvg, off: CFG.W_OFF * off, perf: CFG.W_PERF * perf };
        rating = round2(clamp(contrib.votes + contrib.off + contrib.perf, 0, 10));
      }
      return {
        playerId: p.playerId, team: p.team,
        goals: p.goals || 0, assists: p.assists || 0, cleanSheet: !!p.cleanSheet,
        voteAvg: p.voteAvg ?? null, voteCount: p.voteCount || 0,
        off, perf, contrib, rating, result, mvp: false,
      };
    });

    // MVP: rating più alto; a parità voto medio, poi gol+assist, poi id (deterministico)
    const ranked = entries.filter(e => e.rating != null).sort((a, b) =>
      b.rating - a.rating || b.voteAvg - a.voteAvg ||
      (b.goals + b.assists) - (a.goals + a.assists) ||
      String(a.playerId).localeCompare(String(b.playerId)));
    if (ranked.length) ranked[0].mvp = true;

    return { matchId: match.id, entries, mean };
  }

  /* Una riga per (partita, giocatore), ordinata per data */
  function buildRows(matches) {
    const rows = [];
    for (const m of matches) {
      for (const e of computeMatch(m).entries) {
        const A = e.team === 'A';
        rows.push({
          ...e, matchId: m.id, date: m.date, season: seasonOf(m.date), status: m.status,
          teamName: A ? m.teamA : m.teamB, oppName: A ? m.teamB : m.teamA,
          gf: A ? m.scoreA : m.scoreB, ga: A ? m.scoreB : m.scoreA,
        });
      }
    }
    rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.matchId).localeCompare(String(b.matchId)));
    return rows;
  }

  /* ---------- Statistiche individuali (rows già filtrate per stagione) ---------- */
  function playerSummary(playerId, rows) {
    const mine = rows.filter(r => r.playerId === playerId);
    const rated = mine.filter(r => r.rating != null);
    const avg = rated.length ? sum(rated, r => r.rating) / rated.length : null;
    const last = rated.slice(-CFG.FORM_WINDOW);
    const formAvg = last.length ? sum(last, r => r.rating) / last.length : null;
    let best = null, worst = null;
    for (const r of rated) {
      if (!best || r.rating > best.rating) best = r;
      if (!worst || r.rating < worst.rating) worst = r;
    }
    const goals = sum(mine, r => r.goals), assists = sum(mine, r => r.assists);
    const votedRows = rated.filter(r => r.voteAvg != null);
    return {
      playerId,
      games: mine.length, ratedGames: rated.length,
      goals, assists, cleanSheets: sum(mine, r => r.cleanSheet ? 1 : 0),
      goalsPerGame: mine.length ? goals / mine.length : 0,
      assistsPerGame: mine.length ? assists / mine.length : 0,
      avgRating: avg,
      avgVote: votedRows.length ? sum(votedRows, r => r.voteAvg) / votedRows.length : null,
      mvps: mine.filter(r => r.mvp).length,
      last5: last.map(r => r.rating),
      formAvg, formDelta: avg != null && formAvg != null ? formAvg - avg : null,
      best, worst,
      wins: mine.filter(r => r.result === 'W').length,
      draws: mine.filter(r => r.result === 'D').length,
      losses: mine.filter(r => r.result === 'L').length,
      history: mine.slice().reverse(),
      provisional: rated.length < CFG.MIN_GAMES,
    };
  }

  /* ---------- Classifiche e badge ---------- */
  function leaderboards(players, rows) {
    const present = new Set(rows.map(r => r.playerId));
    const list = players.filter(p => p.active || present.has(p.id))
      .map(p => ({ player: p, ...playerSummary(p.id, rows) }));
    const nm = (a, b) => a.player.name.localeCompare(b.player.name);

    const byRating = list.slice().sort((a, b) =>
      (b.avgRating ?? -1) - (a.avgRating ?? -1) || b.ratedGames - a.ratedGames || nm(a, b));
    const scorers = list.slice().sort((a, b) =>
      b.goals - a.goals || b.goalsPerGame - a.goalsPerGame || b.assists - a.assists || nm(a, b));
    const cleanSheets = list.slice().sort((a, b) => b.cleanSheets - a.cleanSheets || nm(a, b));
    const assisters = list.slice().sort((a, b) =>
      b.assists - a.assists || b.assistsPerGame - a.assistsPerGame || b.goals - a.goals || nm(a, b));
    const mvps = list.slice().sort((a, b) =>
      b.mvps - a.mvps || (b.avgRating ?? -1) - (a.avgRating ?? -1) || nm(a, b));
    const form = list.filter(s => s.formAvg != null).sort((a, b) =>
      b.formAvg - a.formAvg || b.ratedGames - a.ratedGames || nm(a, b));
    const byId = Object.fromEntries(players.map(p => [p.id, p]));
    const bestSingles = rows.filter(r => r.rating != null && byId[r.playerId])
      .map(r => ({ ...r, player: byId[r.playerId] }))
      .sort((a, b) => b.rating - a.rating || b.voteAvg - a.voteAvg || (a.date < b.date ? 1 : -1))
      .slice(0, 10);

    const badges = {};
    const add = (id, k) => { (badges[id] = badges[id] || []).push(k); };
    const give = (arr, val, ok, key) => {
      if (!arr.length || !ok(arr[0])) return;
      arr.filter(s => val(s) === val(arr[0])).forEach(s => add(s.player.id, key));
    };
    const qualified = byRating.filter(s => !s.provisional && s.avgRating != null);
    give(qualified, s => s.avgRating, () => true, 'leader');
    give(scorers, s => s.goals, s => s.goals > 0, 'scorer');
    give(assisters, s => s.assists, s => s.assists > 0, 'assist');
    give(mvps, s => s.mvps, s => s.mvps > 0, 'mvp');
    give(form.filter(s => s.ratedGames >= 3), s => s.formAvg, () => true, 'form');

    return { list, byRating, scorers, assisters, cleanSheets, mvps, form, bestSingles, badges };
  }

  /* Andamento della squadra: rating medio e gol per partita conclusa */
  function teamTrend(matches) {
    return matches.filter(m => m.status === 'chiusa').slice()
      .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
      .map(m => {
        const es = computeMatch(m).entries;
        const rated = es.filter(e => e.rating != null);
        return {
          matchId: m.id, date: m.date,
          avg: rated.length ? sum(rated, e => e.rating) / rated.length : null,
          goals: sum(es, e => e.goals),
        };
      }).filter(t => t.avg != null);
  }

  return {
    CFG, clamp, round2, seasonOf, seasonLabel,
    offensiveScore, resultFor, computeMatch, buildRows,
    playerSummary, leaderboards, teamTrend,
  };
});
