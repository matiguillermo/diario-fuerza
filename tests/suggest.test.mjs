import test from 'node:test';
import assert from 'node:assert/strict';
import { suggest, suggestAll, stepOf } from '../js/calc.js';
const st = (kg, reps, rpe, tr = '8-10', trpe = '8', t = 'N') => ({ t, kg: String(kg), reps: String(reps), rpe: String(rpe ?? ''), done: true, tr, trpe });
const ex = (name, n = 3, tr = '8-10', trpe = '8', t = 'N') => ({ name, sets: Array.from({ length: n }, () => ({ t, kg: '', reps: '', rpe: '', tr, trpe })) });
const run = (e, sessions, bw = 0, date = '2026-01-12') => suggest(e, e.sets[0], sessions.map((sets, i) => ({ date: ['2026-01-05', '2025-12-29'][i], sets })), date, bw);
const R = ex('Remo con barra');

test('sube al completar el tope dentro del RPE', () => { const g = run(R, [[st(60, 10, 8), st(60, 10, 8), st(60, 10, 8)]]); assert.deepEqual([g.dir, g.kg, g.fill], ['up', 62.5, '8']); });
test('sube el doble si sobró mucho', () => assert.equal(run(R, [[st(60, 10, 6), st(60, 10, 6), st(60, 10, 6)]]).kg, 65));
test('sin RPE también sube, un solo salto', () => assert.equal(run(R, [[st(60, 10), st(60, 10), st(60, 10)]]).kg, 62.5));
test('mantiene y pide una rep más', () => { const g = run(R, [[st(60, 10, 8), st(60, 9, 8), st(60, 8, 8)]]); assert.deepEqual([g.dir, g.kg, g.reps, g.fill], ['keep', 60, '9', '8']); });
test('mantiene si el RPE superó la meta', () => assert.equal(run(R, [[st(60, 10, 9), st(60, 10, 9), st(60, 10, 9)]]).dir, 'keep'));
test('mantiene si faltaron series', () => assert.equal(run(R, [[st(60, 10, 8)]]).dir, 'keep'));
test('fallar una vez mantiene; con RPE alto o dos veces, baja', () => {
  const f = r => [st(60, 6, r), st(60, 6, r), st(60, 6, r)];
  assert.equal(run(R, [f(8)]).dir, 'keep'); assert.deepEqual([run(R, [f(9)]).dir, run(R, [f(9)]).kg], ['down', 57.5]); assert.equal(run(R, [f(8), f(8)]).dir, 'down');
});
test('lastrado: baja según el peso total y parte desde peso corporal', () => {
  const c = ex('Chin-up lastrado', 1, '4-5', '9', 'T'), s = (k, r, p) => [[st(k, r, p, '4-5', '9', 'T')]];
  assert.equal(run(c, s(20, 5, 9), 80).kg, 22.5); assert.equal(run(c, s(20, 3, 10), 80).kg, 15); assert.equal(run(c, s(0, 5, 9), 80).kg, 2.5); assert.equal(run(c, s(2.5, 3, 10), 80).kg, 0);
});
test('el muscle-up y lo explosivo nunca suben', () => {
  for (const n of ['Muscle-up', 'Muscle-up lento', 'Dominada explosiva pecho a la barra']) for (const rpe of [4, 7, 8, 10, null]) for (const kg of [0, 5]) for (const reps of [1, 3, 9]) {
    const g = run(ex(n, 1, '1', '7'), [[st(kg, reps, rpe, '1', '7')]], 80); assert.notEqual(g.dir, 'up'); assert.ok(g.kg <= kg && g.reps === '1');
  }
});
test('después de una pausa baja', () => { const s = [[st(100, 10, 8), st(100, 10, 8), st(100, 10, 8)]]; assert.equal(run(R, s, 0, '2026-01-30').kg, 95); assert.equal(run(R, s, 0, '2026-03-30').kg, 90); });
test('sin historial, con otra meta o en calentamiento no opina', () => {
  assert.equal(run(R, []), null); assert.equal(run(R, [[st(60, 5, 8, '5')]]), null); assert.equal(run(ex('Remo', 1, '8-10', '8', 'C'), [[st(60, 10, 8, '8-10', '8', 'C')]]), null);
});
test('sin carga ni lastre pide más dificultad', () => { const g = run(ex('Core colgado', 1, '12', '9'), [[st('', 12, 8, '12', '9')]]); assert.deepEqual([g.dir, g.kg], ['keep', 0]); });
test('top set y back-off por separado; salto configurable', () => {
  const e = { name: 'Sentadilla', sets: [...ex('', 1, '5', '8', 'T').sets, ...ex('', 2, '8', '8', 'B').sets] };
  const a = suggestAll(e, [{ date: '2026-01-05', sets: [st(80, 5, 8, '5', '8', 'T'), st(65, 7, 8, '8', '8', 'B'), st(65, 8, 8, '8', '8', 'B')] }], '2026-01-12', 0);
  assert.deepEqual(a.list.map(g => [g.t, g.dir, g.kg]), [['T', 'up', 82.5], ['B', 'keep', 65]]);
  assert.equal(stepOf({ name: 'x', step: '1,25' }), 1.25); assert.equal(stepOf({ name: 'Elevaciones laterales' }), 1);
});
