// Cálculos puros: sin DOM ni guardado. Se prueban con `npm test`.
export const pad = n => String(n).padStart(2, '0');
export const uid = () => Math.random().toString(36).slice(2, 9);
export const clone = o => JSON.parse(JSON.stringify(o));
export const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return keyOf(d); };
export const wdOf = k => new Date(k + 'T12:00:00').getDay();
export const weekStart = k => addDays(k, -((wdOf(k) + 6) % 7)); // lunes
export const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
export const fmt = (n, d = 1) => n == null ? '–' : (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('es-CL', { maximumFractionDigits: d });
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* ---------- series ---------- */
export const isPerf = s => !!s.done || (num(s.reps) || 0) > 0;
export const isWork = s => isPerf(s) && s.t !== 'C'; // el calentamiento no suma series, volumen, marcas ni objetivos
export const work = s => (s.entries || []).flatMap(e => e.sets.filter(isWork));
export const planned = s => (s.entries || []).reduce((a, e) => a + e.sets.filter(x => x.t !== 'C').length, 0);
export const vol = s => work(s).reduce((a, x) => a + Math.max(0, num(x.kg) || 0) * (num(x.reps) || 0), 0);

/* Serie equivalente de la última vez: la n-ésima del mismo tipo, o la última de ese tipo. */
export function prevSet(prev, sets, i) {
  if (!prev || !prev.length) return null;
  const t = sets[i].t, same = prev.filter(x => x.t === t);
  if (same.length) return same[sets.slice(0, i).filter(x => x.t === t).length] || same[same.length - 1];
  if (t === 'C') return null;
  const w = prev.filter(x => x.t !== 'C');
  return w[Math.min(sets.slice(0, i).filter(x => x.t !== 'C').length, w.length - 1)] || null;
}

/* ---------- 1RM (Epley) ---------- */
export const e1 = (kg, r) => r <= 1 ? kg : kg * (1 + r / 30);

/* ¿Los kilos son lastre sobre el peso corporal? Se puede fijar en Rutina; si no, se deduce del nombre. */
export function isBw(x) {
  if (typeof x.bw === 'boolean') return x.bw;
  const n = norm(x.name);
  return /fondo|chin.?up|pull.?up|dominada|muscle.?up/.test(n) && !/maquina|asistid|banda/.test(n);
}
/* Peso corporal vigente en una fecha: el último anotado hasta ese día o, si no hay, el primero posterior. */
export function bwAt(body, date) {
  const ks = Object.keys(body).sort();
  if (!ks.length) return null;
  return num(body[ks.filter(k => k <= date).pop() || ks[0]].kg);
}
/* Mejor serie. `base` = peso corporal que se suma a los kilos, 0 si es carga externa.
   `rm` es el 1RM estimado de los kilos anotados: en ejercicios lastrados, el lastre. */
export function best(sets, base = 0) {
  let b = null;
  for (const x of sets) {
    const kg = Math.max(0, num(x.kg) || 0), r = num(x.reps) || 0;
    if (r < 1) continue;
    const tot = kg + (base || 0), v = tot > 0 ? e1(tot, r) : r / 1000;
    if (!b || v > b.v) b = { v, kg, r, rm: tot > 0 ? v - (base || 0) : null };
  }
  return b;
}

/* ---------- objetivo diario ---------- */
export const goalSnap = d => { const g = d && d.goal, x = g && d.exercises.find(x => x.id === g.ex); return x ? { name: x.name, kg: g.kg, reps: g.reps } : null; };
export const goalNums = g => ({ kg: Math.max(0, num(g.kg) || 0), reps: Math.max(0, num(g.reps) || 0) });
export const goalMark = g => { const { kg, reps } = goalNums(g); return kg && reps ? fmt(kg, 2) + ' kg × ' + fmt(reps, 0) : kg ? fmt(kg, 2) + ' kg' : reps ? fmt(reps, 0) + (reps === 1 ? ' repetición' : ' repeticiones') : ''; };
export const goalTxt = g => g ? g.name + (goalMark(g) ? ' · ' + goalMark(g) : '') : '';
export const goalSets = s => { const n = norm(s.goal.name); return s.entries.filter(e => norm(e.name) === n).flatMap(e => e.sets.filter(isWork)); };
export function goalMet(s) {
  if (!s.goal) return false;
  const { kg, reps } = goalNums(s.goal);
  if (!kg && !reps) return false;
  return goalSets(s).some(x => (num(x.reps) || 0) >= (reps || 1) && (num(x.kg) || 0) >= kg);
}

/* ---------- semana ---------- */
export const dayOf = (routine, s) => s && s.dayId ? routine.days.find(d => d.id === s.dayId) || routine.days.find(d => norm(d.name) === norm(s.name)) || null : null;
/* Sesiones de la rutina ya entrenadas en la semana de `date`, sin contar ese día. */
export function doneInWeek(routine, sessions, date) {
  const a = weekStart(date), b = addDays(a, 6), out = new Set();
  for (const k of Object.keys(sessions)) if (k >= a && k <= b && k !== date && work(sessions[k]).length) { const d = dayOf(routine, sessions[k]); if (d) out.add(d.id); }
  return out;
}
/* Qué toca en `date`: la sesión de ese día de la semana y, si ya se hizo antes, la primera pendiente.
   Así, si el lunes se entrena push, el martes toca pull. En un día sin sesión asignada no propone nada. */
export function planFor(routine, sessions, date) {
  const done = doneInWeek(routine, sessions, date), o = d => (d.wd + 6) % 7;
  const week = routine.days.filter(d => d.wd != null).sort((a, b) => o(a) - o(b));
  const own = week.find(d => d.wd === wdOf(date)) || null, left = week.filter(d => !done.has(d.id));
  const day = own && done.has(own.id) ? left[0] || null : own;
  const today = (wdOf(date) + 6) % 7;
  return { day, moved: !!(day && day !== own), done, late: left.filter(d => d !== day && o(d) < today), complete: !!week.length && !left.length };
}
