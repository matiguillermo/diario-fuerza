// Plantilla, formato de respaldo y exportación CSV. Aquí no va ningún dato personal: el repositorio puede ser público.
import { addDays, uid, clone, norm, num, isPerf, goalSnap } from './calc.js';

export const rep = (n, t, r, p) => Array.from({ length: n }, () => ({ t, reps: r, rpe: p }));
export const X = (name, sets, rest, note) => ({ id: uid(), name, rest, note: note || '', sets });
export const defaultProfile = () => ({ kcal: null, protein: 170, refs: {} });

export function defaultRoutine() {
  const days = [
    { wd: 1, name: 'Pull fuerza', exercises: [
      X('Muscle-up', rep(4, 'N', '1', '7'), 150, 'Peso corporal y lejos del fallo.'),
      X('Chin-up lastrado', [{ t: 'T', reps: '4-5', rpe: '9' }, ...rep(2, 'B', '6-8', '8')], 180, 'Sube 2,5 kg cuando saques el techo del rango en todas las series.'),
      X('Remo con barra', rep(3, 'N', '8-10', '8'), 120), X('Jalón al pecho', rep(3, 'N', '10-12', '8'), 90),
      X('Curl barra Z', rep(3, 'N', '8-10', '8'), 90), X('Curl martillo', rep(3, 'N', '12', '8'), 60), X('Pájaros en máquina o face pull', rep(3, 'N', '12-15', '9'), 60)] },
    { wd: 2, name: 'Push fuerza', exercises: [
      X('Fondos lastrados', [{ t: 'T', reps: '4', rpe: '8-9' }, ...rep(2, 'B', '6', '8')], 180, 'Fondos primero, con el cuerpo fresco. Inclínate un poco hacia delante.'),
      X('Press banca', rep(3, 'N', '8', '8'), 150), X('Press inclinado en máquina', rep(3, 'N', '8-10', '8'), 120),
      X('Pec deck o polea cruzada', rep(3, 'N', '12-15', '9'), 90), X('Tríceps sobre la cabeza', rep(2, 'N', '10-12', '9'), 90), X('Elevaciones laterales en polea', rep(3, 'N', '12-20', '9'), 60)] },
    { wd: 3, name: 'Piernas A', exercises: [
      X('Sentadilla', [{ t: 'T', reps: '5', rpe: '8' }, ...rep(2, 'B', '8', '8')], 180), X('Peso muerto rumano', rep(3, 'N', '8-10', '8'), 120),
      X('Zancadas o búlgara', rep(3, 'N', '10', '8'), 90), X('Elevaciones de talón', rep(3, 'N', '15', '9'), 60), X('Core colgado', rep(3, 'N', '12', '9'), 60)] },
    { wd: 4, name: 'Muscle-up y hombros', exercises: [
      X('Muscle-up lento', rep(3, 'N', '1', '7'), 150, 'Lento y lejos del fallo.'), X('Dominada explosiva pecho a la barra', rep(4, 'N', '3', '8'), 120),
      X('Press militar o HSPU', rep(3, 'N', '8', '8'), 120), X('Elevaciones laterales', rep(3, 'N', '12-20', '9'), 60),
      X('Tríceps en polea', rep(3, 'N', '12', '9'), 60), X('Pájaros en máquina', rep(2, 'N', '12-15', '9'), 60), X('Front lever tuck (segundos)', rep(4, 'N', '5-8', '8'), 90)] },
    { wd: 5, name: 'Piernas B', exercises: [
      X('Prensa de piernas', rep(3, 'N', '10-12', '8'), 120), X('Curl femoral', rep(3, 'N', '12', '9'), 90),
      X('Elevaciones de talón', rep(3, 'N', '15', '9'), 60), X('Core en polea', rep(3, 'N', '12-15', '9'), 60)] }];
  // ids fijos: una sesión guardada sigue unida a su día aunque la rutina nunca se haya editado
  days.forEach((d, i) => { d.id = 'd' + (i + 1); d.goal = null; d.exercises.forEach((x, j) => x.id = d.id + 'e' + (j + 1)); });
  return { v: 2, days };
}
/* Al restablecer la plantilla se conservan los objetivos de las sesiones y ejercicios que coinciden. */
export function carryGoals(from, to) {
  to.days.forEach(d => { const g = goalSnap(from.days.find(o => norm(o.name) === norm(d.name))), x = g && d.exercises.find(x => norm(x.name) === norm(g.name)); if (x) d.goal = { ex: x.id, kg: g.kg, reps: g.reps }; });
  return to;
}

/* Marcas de referencia. Los valores viven en el perfil (`profile.refs`), no en el código. */
export const REFS = [
  { k: 'fondos', l: 'Fondos lastrados', re: /fondo/, bw: true }, { k: 'chin', l: 'Chin-up lastrado', re: /chin/, bw: true }, { k: 'muscle', l: 'Muscle-up lastrado', re: /muscle/, bw: true },
  { k: 'banca', l: 'Press banca', re: /banca/ }, { k: 'sentadilla', l: 'Sentadilla', re: /sentadilla/ }, { k: 'militar', l: 'Press militar', re: /militar/ }];
export const refMatch = (r, name) => { const n = norm(name); return r.re.test(n) && !/inclin|maquina|bulgar/.test(n); };

export const FOODS = [['Huevo (1)', 70, 6, .5, 5], ['Pechuga de pollo cocida (150 g)', 250, 46, 0, 5.5], ['Carne magra cocida (150 g)', 280, 40, 0, 13], ['Arroz cocido (1 taza)', 205, 4, 45, .5], ['Papas cocidas (200 g)', 170, 4, 38, .2], ['Lentejas cocidas (1 taza)', 230, 18, 40, 1], ['Pan (2 rebanadas)', 160, 6, 30, 2], ['Avena (40 g)', 150, 5, 27, 3], ['Yogurt griego (170 g)', 100, 17, 6, 1], ['Leche entera (250 ml)', 150, 8, 12, 8], ['Atún en agua (1 lata)', 100, 22, 0, 1], ['Plátano (1)', 105, 1, 27, .4], ['Palta (½)', 120, 1.5, 6, 11]];
export const MEALS = ['Desayuno', 'Almuerzo', 'Once', 'Cena', 'Snack'];

/* ---------- respaldo ---------- */
export const BACKUP_V = 1;
export const makeBackup = (data, now = new Date()) => ({ app: 'diario-fuerza', version: BACKUP_V, exportado: now.toISOString(), ...clone(data) });

const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
const arr = v => Array.isArray(v) ? v : [];
const str = v => v == null ? '' : String(v).slice(0, 4000);
const id = v => /^[\w-]{1,60}$/.test(String(v ?? '')) ? String(v) : uid();
const type = v => ['N', 'T', 'B', 'C'].includes(v) ? v : 'N';
const isDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k) && addDays(k, 0) === k;
const bwFlag = x => ({ ...(typeof x.bw === 'boolean' ? { bw: x.bw } : {}), ...(num(x.step) > 0 ? { step: num(x.step) } : {}) });

const readEx = x => ({ id: id(x.id), name: str(x.name) || 'Ejercicio', rest: num(x.rest) || 90, note: str(x.note), ...bwFlag(x), sets: arr(x.sets).filter(obj).map(s => ({ t: type(s.t), reps: str(s.reps), rpe: str(s.rpe) })) });
function readDay(d) {
  const exercises = arr(d.exercises).filter(obj).map(readEx), g = obj(d.goal), wd = d.wd === null || d.wd === '' ? null : num(d.wd);
  return { id: id(d.id), wd: Number.isInteger(wd) && wd >= 0 && wd <= 6 ? wd : null, name: str(d.name) || 'Sesión', goal: g && exercises.some(x => x.id === g.ex) ? { ex: g.ex, kg: str(g.kg), reps: str(g.reps) } : null, exercises };
}
function readSession(s, date) {
  const out = { date, dayId: s.dayId == null ? null : id(s.dayId), name: str(s.name) || 'Sesión', notes: str(s.notes),
    entries: arr(s.entries).filter(obj).map(e => ({ id: id(e.id), name: str(e.name) || 'Ejercicio', rest: num(e.rest) || 90, note: str(e.note), ...bwFlag(e),
      sets: arr(e.sets).filter(obj).map(x => ({ t: type(x.t), kg: str(x.kg), reps: str(x.reps), rpe: str(x.rpe), done: !!x.done, tr: str(x.tr), trpe: str(x.trpe), ...(x.skip === true ? { skip: true } : {}), ...(obj(x.auto) ? { auto: { kg: str(x.auto.kg), reps: str(x.auto.reps) } } : {}) })) })) };
  if (s.ended === true) out.ended = true;
  if (s.goal !== undefined) { const g = obj(s.goal); out.goal = g ? { name: str(g.name), kg: str(g.kg), reps: str(g.reps) } : null; }
  return out;
}
const readFood = (f, date) => ({ date, items: arr(f.items).filter(obj).map(x => ({ id: id(x.id), meal: MEALS.includes(x.meal) ? x.meal : 'Snack', name: str(x.name) || 'Sin nombre', kcal: num(x.kcal), p: num(x.p), c: num(x.c), f: num(x.f) })) });
const readBody = (b, date) => { const kg = num(b.kg); return kg > 0 ? { date, kg } : null; };
function readRefs(r) {
  const out = {};
  for (const { k } of REFS) { const x = obj(obj(r)?.[k]); if (x && num(x.kg) > 0) out[k] = { kg: num(x.kg), reps: num(x.reps) }; }
  return out;
}

/* Lee un respaldo de esta app (o los datos del prototipo) y devuelve solo campos conocidos.
   Lanza un error con texto para la persona si el archivo no sirve. `skipped` cuenta registros ilegibles. */
export function readBackup(text) {
  let j; try { j = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (!obj(j) || !['profile', 'routine', 'sessions', 'food', 'body'].some(k => obj(j[k]))) throw new Error('El archivo no parece un respaldo de Diario de fuerza.');
  if (j.version > BACKUP_V) throw new Error('El respaldo es de una versión más nueva de la app. Actualiza la app y vuelve a intentar.');
  let skipped = 0;
  const byDate = (o, f) => { const out = {}; for (const [k, v] of Object.entries(obj(o) || {})) { const r = isDate(k) && obj(v) ? f(v, k) : null; if (r) out[k] = r; else skipped++; } return out; };
  const p = obj(j.profile), r = obj(j.routine);
  const data = {
    profile: p ? { kcal: num(p.kcal), protein: num(p.protein), refs: readRefs(p.refs) } : null,
    routine: r && Array.isArray(r.days) ? { v: num(r.v) || 2, days: r.days.filter(obj).map(readDay) } : null,
    sessions: byDate(j.sessions, readSession), food: byDate(j.food, readFood), body: byDate(j.body, readBody) };
  return { data, skipped }; // `skipped` se lee al final, cuando ya se contó todo
}
/* Combinar: agrega solo las fechas que faltan. Lo que ya está en el teléfono manda. */
export const mergeData = (cur, inc) => ({ profile: { ...cur.profile, refs: { ...inc.profile?.refs, ...cur.profile.refs } }, routine: cur.routine,
  sessions: { ...inc.sessions, ...cur.sessions }, food: { ...inc.food, ...cur.food }, body: { ...inc.body, ...cur.body } });
export const replaceData = inc => ({ ...inc, profile: inc.profile || defaultProfile(), routine: inc.routine || defaultRoutine() });

/* ---------- CSV: punto y coma y coma decimal, como lo espera Excel en español ---------- */
const cell = v => {
  if (typeof v === 'number') return String(v).replace('.', ',');
  let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita que una nota se ejecute como fórmula
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = rows => '\uFEFF' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
const byDate = o => Object.keys(o).sort().map(k => o[k]);
const TYPE = { N: 'Normal', T: 'Top set', B: 'Back-off', C: 'Calentamiento' };
export const setsCsv = sessions => csv([['Fecha', 'Sesión', 'Ejercicio', 'Serie', 'Tipo', 'Kg', 'Reps', 'RPE', 'Notas de la sesión'],
  ...byDate(sessions).flatMap(s => s.entries.flatMap(e => e.sets.map((x, i) => [x, i]).filter(([x]) => isPerf(x)).map(([x, i]) => [s.date, s.name, e.name, i + 1, TYPE[x.t], num(x.kg) ?? '', num(x.reps) ?? '', num(x.rpe) ?? '', s.notes])))]);
export const foodCsv = food => csv([['Fecha', 'Comida', 'Alimento', 'Kcal', 'Proteína g', 'Carbohidratos g', 'Grasas g'], ...byDate(food).flatMap(d => d.items.map(x => [d.date, x.meal, x.name, x.kcal ?? '', x.p ?? '', x.c ?? '', x.f ?? '']))]);
