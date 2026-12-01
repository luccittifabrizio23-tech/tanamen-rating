// Esegui con:  node tests/rating.test.js
const assert = require('node:assert/strict');
const R = require('../js/rating.js');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// 1) I pesi sommano a 1 e sono 70/20/10
near(R.CFG.W_VOTES + R.CFG.W_OFF + R.CFG.W_PERF, 1);
assert.deepEqual([R.CFG.W_VOTES, R.CFG.W_OFF, R.CFG.W_PERF], [0.7, 0.2, 0.1]);

// 2) Punteggio offensivo: base 6 senza gol/assist, punti decrescenti, tetto 10
near(R.offensiveScore(0, 0), 6);
near(R.offensiveScore(1, 0), 7.5);
near(R.offensiveScore(2, 1), 6 + 1.5 + 1.2 + 1.0);
near(R.offensiveScore(10, 10), 10);

// 3) Stagioni: settembre → agosto
assert.equal(R.seasonOf('2026-11-30'), 2026);
assert.equal(R.seasonOf('2026-05-11'), 2025);
assert.equal(R.seasonOf('2026-09-01'), 2026);
assert.equal(R.seasonLabel(2026), '2026/27');

// 4) Partita di prova: 4 giocatori, 2 vs 2
const match = {
  id: 'm1', status: 'chiusa', date: '2026-11-23', scoreA: 3, scoreB: 1, teamA: 'A', teamB: 'B',
  participants: [
    { playerId: 'att', team: 'A', goals: 2, assists: 1, voteAvg: 7.0, voteCount: 3 }, // attaccante
    { playerId: 'dif', team: 'A', goals: 0, assists: 0, voteAvg: 8.0, voteCount: 3 }, // difensore super
    { playerId: 'x',   team: 'B', goals: 1, assists: 0, voteAvg: 6.0, voteCount: 3 },
    { playerId: 'y',   team: 'B', goals: 0, assists: 0, voteAvg: 5.0, voteCount: 3 },
  ],
};
const { entries, mean } = R.computeMatch(match);
near(mean, 6.5);
const get = id => entries.find(e => e.playerId === id);

// rating = 0.7·voti + 0.2·off + 0.1·perf, ricalcolato a mano per il difensore
const dif = get('dif');
const perfDif = R.clamp(6 + 1.5 * (8 - 6.5) + 0.8 + 0.7, 0, 10);        // 9.75
near(dif.perf, perfDif);
near(dif.rating, R.round2(0.7 * 8 + 0.2 * 6 + 0.1 * perfDif));           // 7.775 → 7.78
// Equilibrio: il difensore (0 gol) con voti più alti supera l'attaccante con 2 gol + 1 assist
assert.ok(get('dif').rating > get('att').rating, 'un difensore con voti alti deve poter battere un attaccante');
assert.equal(get('dif').mvp, true);
assert.equal(entries.filter(e => e.mvp).length, 1);

// 5) Il bonus offensivo, a parità di tutto il resto, incide al massimo di +0.8
const mk = (g, a) => R.computeMatch({
  id: 'z', status: 'chiusa', scoreA: 1, scoreB: 1,
  participants: [
    { playerId: 'p', team: 'A', goals: g, assists: a, voteAvg: 7, voteCount: 3 },
    { playerId: 'q', team: 'B', goals: 0, assists: 0, voteAvg: 7, voteCount: 3 },
  ],
}).entries.find(e => e.playerId === 'p').rating;
const swing = mk(9, 9) - mk(0, 0);
assert.ok(swing <= 0.8 + 1e-9 && swing > 0.7, `swing offensivo ${swing}`);

// 6) Votazioni aperte: nessun rating
const open = R.computeMatch({ ...match, status: 'aperta' });
assert.ok(open.entries.every(e => e.rating === null && !e.mvp));

// 7) Chi non ha voti non ha rating e non rompe la media
const partial = R.computeMatch({ ...match, participants: [
  { playerId: 'a', team: 'A', goals: 0, assists: 0, voteAvg: null, voteCount: 0 },
  { playerId: 'b', team: 'B', goals: 0, assists: 0, voteAvg: 7, voteCount: 2 },
] });
assert.equal(partial.entries[0].rating, null);
assert.ok(partial.entries[1].rating > 0);

// 8) Riepilogo giocatore + classifiche su due partite
const m2 = { ...match, id: 'm2', date: '2026-11-30', scoreA: 0, scoreB: 2,
  participants: match.participants.map(p => ({ ...p, goals: 0, assists: 0, voteAvg: p.voteAvg + (p.playerId === 'y' ? 2 : 0) })) };
const rows = R.buildRows([match, m2]);
assert.equal(rows.length, 8);
const s = R.playerSummary('att', rows);
assert.equal(s.games, 2);
assert.equal(s.goals, 2);
assert.equal(s.assists, 1);
assert.equal(s.last5.length, 2);
assert.equal(s.history[0].date, '2026-11-30');   // più recente per primo
assert.ok(s.best.rating >= s.worst.rating);
assert.equal(s.provisional, true);               // < MIN_GAMES

const players = ['att', 'dif', 'x', 'y'].map(id => ({ id, name: id, active: true }));
const lb = R.leaderboards(players, rows);
assert.equal(lb.scorers[0].player.id, 'att');
assert.equal(lb.assisters[0].player.id, 'att');
assert.equal(lb.byRating[0].avgRating >= lb.byRating[1].avgRating, true);
assert.equal(lb.bestSingles[0].rating, Math.max(...rows.map(r => r.rating)));
assert.equal(R.teamTrend([match, m2]).length, 2);

console.log('✓ rating.test.js — tutti i controlli superati');
