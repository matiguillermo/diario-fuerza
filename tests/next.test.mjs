import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSet } from '../js/calc.js';
const E = (name, tr, trpe, done, n = 3, t = 'N') => ({ name, sets: Array.from({ length: n }, (_, i) => ({ t, tr, trpe, kg: '', reps: '', rpe: '', done: false, ...(done[i] ? { kg: String(done[i][0]), reps: String(done[i][1]), rpe: String(done[i][2] ?? ''), done: true } : {}) })) });
const banca = (kg, reps, rpe, ctx) => nextSet(E('Press banca', '8', '8', [[kg, reps, rpe]]), 1, ctx);

test('press banca 80 kg con meta 8 reps a RPE 8', () => {
  assert.deepEqual([[80, 8, 8], [80, 8, 7], [80, 8, 9], [80, 8, 10], [80, 6, 9], [80, 8, 6], [80, 10, 8]].map(a => { const g = banca(...a); return g.dir + ' ' + g.kg; }),
    ['keep 80', 'keep 80', 'down 77.5', 'down 75', 'down 72.5', 'up 82.5', 'up 82.5']);
});
test('cuida lo que sigue', () => {
  assert.match(banca(80, 8, 9, { next: 'Press inclinado' }).why, /Press inclinado/);
  assert.equal(banca(80, 8, 6, { later: 'Fondos' }).dir, 'keep'); assert.equal(banca(80, 8, 6, { met: true, goal: { kg: '80', reps: '8' } }).dir, 'keep');
});
test('propone el objetivo solo si sale sin pasarse', () => {
  assert.deepEqual([banca(80, 8, 7, { goal: { kg: '82,5', reps: '8' } })].map(g => [g.dir, g.kg]), [['up', 82.5]]);
  assert.equal(banca(80, 8, 8.5, { goal: { kg: '82,5', reps: '8' } }).kg <= 80, true); assert.equal(banca(80, 8, 7, { goal: { kg: '100', reps: '8' } }).kg, 80);
});
test('sin RPE lo pide y solo baja si faltaron reps', () => { const a = banca(80, 8), b = banca(80, 6); assert.ok(a.ask && b.ask); assert.deepEqual([a.dir, b.dir, b.kg], ['keep', 'down', 77.5]); });
test('del top set al back-off con peso corporal', () => {
  const e = E('Chin-up lastrado', '4-5', '9', [[20, 5, 9]], 1, 'T'); e.sets.push(...E('', '6-8', '8', [], 2, 'B').sets);
  assert.equal(nextSet(e, 1, { bw: 80 }).kg, 12.5); assert.equal(nextSet(e, 2, { bw: 80 }).kg, 12.5); assert.equal(nextSet(e, 1, { bw: null }), null);
});
test('técnica nunca sube; nada baja de cero ni sube con RPE sobre la meta', () => {
  for (const n of ['Muscle-up', 'Press banca', 'Fondos lastrados', 'Elevaciones laterales', 'Core colgado']) for (const tr of ['1', '4-5', '8-10', '12-20']) for (const kg of [0, 1, 7.5, 40, 100]) for (const reps of [1, 5, 8, 12, 25]) for (const rpe of [1, 5, 7, 8, 9, 9.5, 10]) for (const bw of [0, 80, null]) {
    const g = nextSet(E(n, tr, '8', [[kg, reps, rpe]]), 1, { bw });
    assert.ok(Number.isFinite(g.kg) && g.kg >= 0 && !/NaN|Infinity|undefined/.test(JSON.stringify(g)));
    if (g.dir === 'up') assert.ok(rpe <= 8 && g.kg > kg && n !== 'Muscle-up'); if (g.dir === 'down') assert.ok(g.kg < kg);
  }
});
test('ignora calentamiento y series sin hacer', () => {
  const e = E('Press banca', '8', '8', [[40, 8, 5]]); e.sets[0].t = 'C'; assert.equal(nextSet(e, 1), null); assert.equal(nextSet(E('Press banca', '8', '8', []), 1), null);
});
