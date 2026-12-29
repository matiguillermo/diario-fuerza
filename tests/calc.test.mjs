import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import * as D from '../js/data.js';
const set = (kg, reps, o = {}) => ({ t: 'N', kg: String(kg), reps: String(reps), rpe: '', done: false, tr: '', trpe: '', ...o });
const ses = (date, dayId, name, sets, ex = 'X') => ({ date, dayId, name, notes: '', entries: [{ id: 'a', name: ex, rest: 90, note: '', sets }] });
const R = D.defaultRoutine(), plan = (s, d) => C.planFor(R, s, d);

test('1RM: carga externa y lastre con peso corporal', () => {
  assert.equal(C.best([set(90, 10)]).rm, 120);
  assert.equal(C.best([set('55', 1)], 80).rm, 55);
  assert.equal(C.best([set(40, 6)], 80).rm, 64); // (80+40)*1,2 - 80
  assert.equal(C.best([set(0, 12)]).rm, null);
  assert.equal(C.best([set('22,5', 1)]).rm, 22.5);
});
test('peso corporal vigente', () => {
  const b = { '2026-01-10': { kg: 80 }, '2026-02-10': { kg: 82 } };
  assert.deepEqual(['2026-01-01', '2026-01-31', '2026-03-01'].map(d => C.bwAt(b, d)), [80, 80, 82]);
  assert.equal(C.bwAt({}, '2026-01-01'), null);
});
test('detecta ejercicios lastrados y respeta la opción manual', () => {
  assert.ok(C.isBw({ name: 'Fondos lastrados' }) && C.isBw({ name: 'Chin-up' }));
  assert.ok(!C.isBw({ name: 'Fondos en máquina' }) && !C.isBw({ name: 'Remo con barra' }) && !C.isBw({ name: 'Dominadas', bw: false }));
});
test('el calentamiento no cuenta', () => {
  const s = ses('2026-01-05', 'd1', 'Pull', [set(20, 10, { t: 'C', done: true }), set(50, 5)]);
  assert.equal(C.work(s).length, 1); assert.equal(C.vol(s), 250); assert.equal(C.planned(s), 1);
  assert.equal(C.goalMet({ ...s, goal: { name: 'x', kg: '20', reps: '10' } }), false);
  assert.equal(C.goalMet({ ...s, goal: { name: 'x', kg: '50', reps: '5' } }), true);
});
test('serie anterior del mismo tipo', () => {
  const p = [set(20, 10, { t: 'C' }), set(50, 5, { t: 'T' }), set(40, 8, { t: 'B' })];
  const now = [set('', '', { t: 'T' }), set('', '', { t: 'B' }), set('', '', { t: 'B' }), set('', '', { t: 'C' })];
  assert.deepEqual(now.map((_, i) => C.prevSet(p, now, i).kg), ['50', '40', '40', '20']);
  assert.equal(C.prevSet([p[1]], now, 3), null);
});
test('mover sesiones: lunes push deja pull para el martes', () => {
  // 2026-01-05 es lunes
  assert.equal(plan({}, '2026-01-05').day.id, 'd1');
  const s = { '2026-01-05': ses('2026-01-05', 'd2', 'Push fuerza', [set(40, 4)]) };
  assert.equal(plan(s, '2026-01-06').day.id, 'd1'); assert.ok(plan(s, '2026-01-06').moved);
  assert.equal(plan(s, '2026-01-07').day.id, 'd3');
  assert.equal(plan(s, '2026-01-13').day.id, 'd2', 'la semana siguiente vuelve a lo normal');
});
test('un día perdido queda pendiente sin cambiar lo asignado', () => {
  const p = plan({}, '2026-01-06');
  assert.equal(p.day.id, 'd2'); assert.deepEqual(p.late.map(d => d.id), ['d1']);
  assert.equal(plan({}, '2026-01-10').day, null);
  const all = Object.fromEntries([1, 2, 3, 4, 5].map(i => ['2026-01-0' + (i + 4), ses('2026-01-0' + (i + 4), 'd' + i, 'x', [set(1, 1)])]));
  assert.ok(plan(all, '2026-01-10').complete);
});
test('una sesión sin series no cuenta como hecha', () => {
  assert.equal(plan({ '2026-01-05': ses('2026-01-05', 'd2', 'Push fuerza', [set('', '')]) }, '2026-01-06').day.id, 'd2');
});
test('respaldo: ida y vuelta sin pérdidas', () => {
  const data = { profile: { kcal: 2400, protein: 170, refs: { chin: { kg: 10, reps: 1 } } }, routine: R, sessions: { '2026-01-05': { ...ses('2026-01-05', 'd2', 'Push', [set('22,5', 4)]), goal: null } }, food: { '2026-01-05': { date: '2026-01-05', items: [{ id: 'q', meal: 'Once', name: 'Pan', kcal: 160, p: 6, c: 30, f: 2 }] } }, body: { '2026-01-05': { date: '2026-01-05', kg: 80 } } };
  const r = D.readBackup(JSON.stringify(D.makeBackup(data)));
  assert.equal(r.skipped, 0); assert.deepEqual(r.data, data);
});
test('respaldo: rechaza archivos ajenos y limpia lo inválido', () => {
  for (const x of ['hola', '[]', '{"a":1}', '{"version":99,"body":{}}']) assert.throws(() => D.readBackup(x));
  const r = D.readBackup(JSON.stringify({ sessions: { '2026-02-31': {}, '2026-02-01': { dayId: '"><b>', entries: [{ sets: [{ t: '<x>' }] }] } }, body: { '2026-02-01': { kg: 'x' } } }));
  assert.equal(r.skipped, 2); const s = r.data.sessions['2026-02-01'];
  assert.match(s.dayId, /^\w+$/); assert.equal(s.entries[0].sets[0].t, 'N');
});
test('combinar conserva lo del teléfono', () => {
  const m = D.mergeData({ profile: D.defaultProfile(), routine: R, sessions: {}, food: {}, body: { a: 1 } }, { profile: null, sessions: {}, food: {}, body: { a: 2, b: 3 } });
  assert.deepEqual(m.body, { a: 1, b: 3 });
});
test('CSV: coma decimal, comillas y fórmulas neutralizadas', () => {
  const s = ses('2026-01-05', 'd1', 'Pull', [set('22,5', 5)]); s.notes = '=1+1;"a"';
  assert.ok(D.setsCsv({ x: s }).includes('Normal;22,5;5;;"\'=1+1;""a"""'));
});
test('una serie "no la hice" no cuenta y el cierre sobrevive al respaldo', () => {
  const s = { ...ses('2026-01-05', 'd1', 'Pull', [set(50, 5, { done: true }), set('', '', { skip: true }), set(40, 8, { skip: true, done: true })]), ended: true, goal: null };
  assert.equal(C.work(s).length, 1); assert.equal(C.planned(s), 3); assert.equal(C.isTodo(s.entries[0].sets[1]), false);
  assert.deepEqual(D.readBackup(JSON.stringify({ sessions: { '2026-01-05': s } })).data.sessions['2026-01-05'], s);
});
