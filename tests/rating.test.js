// Esegui con: node tests/rating.test.js
const assert = require('node:assert/strict');
const R = require('../js/rating.js');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// Bonus diretti: +0,40 per gol, +0,20 per assist, massimo +0,80.
near(R.offensiveScore(0, 0), 0);
near(R.offensiveScore(1, 0), 0.4);
near(R.offensiveScore(0, 1), 0.2);
near(R.offensiveScore(1, 1), 0.6);
near(R.offensiveScore(2, 0), 0.8);
near(R.offensiveScore(9, 9), 0.8);

// Stagioni: settembre → agosto
assert.equal(R.seasonOf('2026-11-30'), 2026);
assert.equal(R.seasonOf('2026-05-11'), 2025);
assert.equal(R.seasonOf('2026-09-01'), 2026);
assert.equal(R.seasonLabel(2026), '2026/27');

// Rating = media voti + bonus, con tetto 10; nessun calcolo prestazione.
const match = {
  id: 'm1', status: 'chiusa', date: '2026-11-23', scoreA: 3, scoreB: 1, teamA: 'A', teamB: 'B',
  participants: [
    { playerId: 'att', team: 'A', goals: 2, assists: 1, voteAvg: 7.0, voteCount: 3 },
    { playerId: 'dif', team: 'A', goals: 0, assists: 0, voteAvg: 8.0, voteCount: 3 },
    { playerId: 'x', team: 'B', goals: 1, assists: 0, voteAvg: 6.0, voteCount: 3 },
    { playerId: 'y', team: 'B', goals: 0, assists: 0, voteAvg: 5.0, voteCount: 3 },
  ],
};
const { entries, mean } = R.computeMatch(match);
near(mean, 6.5);
const get = id => entries.find(e => e.playerId === id);
near(get('att').rating, 7.8);
near(get('dif').rating, 8);
assert.equal(get('dif').perf, null);
assert.equal(get('dif').mvp, true);
assert.equal(entries.filter(e => e.mvp).length, 1);

// Rating non supera 10; bonus complessivo non supera +0,80.
const capped = R.computeMatch({ ...match, participants: [
  { playerId: 'p', team: 'A', goals: 9, assists: 9, voteAvg: 9.5, voteCount: 2 },
] }).entries[0];
near(capped.off, 0.8);
near(capped.rating, 10);

// Votazioni aperte: nessun rating.
const open = R.computeMatch({ ...match, status: 'aperta' });
assert.ok(open.entries.every(e => e.rating === null && !e.mvp));

// Chi non ha voti non ha rating e non altera la media.
const partial = R.computeMatch({ ...match, participants: [
  { playerId: 'a', team: 'A', goals: 0, assists: 0, voteAvg: null, voteCount: 0 },
  { playerId: 'b', team: 'B', goals: 0, assists: 0, voteAvg: 7, voteCount: 2 },
] });
assert.equal(partial.entries[0].rating, null);
near(partial.entries[1].rating, 7);

// Riepilogo giocatore + classifiche su due partite.
const m2 = { ...match, id: 'm2', date: '2026-11-30', scoreA: 0, scoreB: 2,
  participants: match.participants.map(p => ({ ...p, goals: 0, assists: 0, voteAvg: p.voteAvg + (p.playerId === 'y' ? 2 : 0) })) };
const rows = R.buildRows([match, m2]);
assert.equal(rows.length, 8);
const s = R.playerSummary('att', rows);
assert.equal(s.games, 2);
assert.equal(s.goals, 2);
assert.equal(s.assists, 1);
assert.equal(s.last5.length, 2);
assert.equal(s.history[0].date, '2026-11-30');
assert.ok(s.best.rating >= s.worst.rating);
assert.equal(s.provisional, true);

const players = ['att', 'dif', 'x', 'y'].map(id => ({ id, name: id, active: true }));
const lb = R.leaderboards(players, rows);
assert.equal(lb.scorers[0].player.id, 'att');
assert.equal(lb.assisters[0].player.id, 'att');
assert.equal(lb.byRating[0].avgRating >= lb.byRating[1].avgRating, true);
assert.equal(lb.bestSingles[0].rating, Math.max(...rows.map(r => r.rating)));
assert.equal(R.teamTrend([match, m2]).length, 2);

console.log('✓ rating.test.js — tutti i controlli superati');
