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
export const isPerf = s => !s.skip && (!!s.done || (num(s.reps) || 0) > 0); // skip = "no la hice"
export const isTodo = s => !s.skip && !isPerf(s);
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

/* ---------- sugerencia de carga ---------- */
export const range = v => { const m = String(v ?? '').replace(/,/g, '.').match(/\d+(\.\d+)?/g); return m ? [+m[0], +(m[1] ?? m[0])] : null; };
/* Salto de carga en kg: el fijado en Rutina o uno razonable según el ejercicio. */
export function stepOf(x) {
  if (num(x.step) > 0) return num(x.step);
  const n = norm(x.name);
  return /prensa/.test(n) ? 5 : /lateral|pajaro|face pull|martillo/.test(n) ? 1 : 2.5;
}
/* Ejercicios de técnica o velocidad: nunca se sugiere subir ni sumar repeticiones. */
export const isTech = x => /muscle.?up|explosiv/.test(norm(x.name));
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const same = (sets, s) => sets.filter(x => isWork(x) && x.t === s.t && String(x.tr ?? '') === String(s.tr ?? ''));
const top = sets => { const kg = Math.max(0, ...sets.map(x => num(x.kg) || 0)), at = sets.filter(x => (num(x.kg) || 0) === kg), rp = at.map(x => num(x.rpe)).filter(x => x != null); return { kg, n: at.length, min: Math.min(...at.map(x => num(x.reps) || 0)), rpe: rp.length ? Math.max(...rp) : null, all: rp.length === at.length }; };

/* Qué usar hoy en las series iguales a `s` (mismo tipo y misma meta).
   `past`: registros anteriores del ejercicio, del más nuevo al más viejo: [{date, sets}]. `bw`: peso corporal si es lastrado, si no 0.
   Devuelve null si no hay con qué comparar, o {dir: up|keep|down, kg, reps, fill, why}. `fill` son las reps que se autocompletan. */
export function suggest(e, s, past, date, bw = 0) {
  const r = range(s.tr), prev = past[0] && same(past[0].sets, s);
  if (s.t === 'C' || !r || !prev || !prev.length) return null;
  const [lo, hi] = r, tgt = range(s.trpe)?.[1] ?? null, p = top(prev), step = stepOf(e), plan = e.sets.filter(x => x.t === s.t && x.tr === s.tr).length;
  if (!p.min) return null;
  const over = tgt != null && p.rpe != null ? p.rpe - tgt : 0, at = p.rpe != null ? ' a RPE ' + fmt(p.rpe) : '';
  const cut = f => Math.max(0, p.kg - Math.max(step, Math.round((p.kg + bw) * f / step) * step));
  const keep = (why, reps = String(s.tr)) => ({ dir: 'keep', kg: p.kg, reps, fill: String(p.min), why });
  const down = (f, why) => p.kg > 0 ? { dir: 'down', kg: cut(f), reps: String(s.tr), fill: String(lo), why } : null;

  const gap = daysBetween(past[0].date, date);
  if (gap >= 21) { const why = `Pasaron ${gap} días desde la última vez.`; return down(gap >= 42 ? .1 : .05, why) || keep(why + ' Retoma con calma.'); }
  if (isTech(e)) {
    if (over > 0) return down(.05, `Llegaste a RPE ${fmt(p.rpe)} y la meta es ${fmt(tgt)}.`) || keep(`Llegaste a RPE ${fmt(p.rpe)}. Usa una versión más fácil o negativas, lejos del fallo.`);
    return keep('Prioriza la técnica, lejos del fallo.');
  }
  if (p.min < lo) {
    const b = past[1] && same(past[1].sets, s), q = b && b.length ? top(b) : null;
    if (over >= 1) return down(.05, `Hiciste ${p.min} reps${at}, bajo la meta.`) || keep('Quedaste bajo la meta. Descansa más entre series.');
    if (q && q.min < lo && q.kg <= p.kg) return down(.05, 'Dos sesiones seguidas bajo la meta.') || keep('Dos sesiones seguidas bajo la meta. Usa una versión más fácil.');
    return keep(`Quedaste en ${p.min} reps${at}. Repite la carga.`);
  }
  if (over > 0) return keep(`Cumpliste las reps, pero${at}. Busca que cueste menos.`);
  const easy = p.all && tgt != null && over <= -2;
  if (p.min >= hi || easy) {
    if (p.n < plan) return keep(`Completa las ${plan} series con esta carga antes de subir.`);
    if (!p.kg && !isBw(e)) return p.min >= hi ? keep('Llegaste al tope de reps. Agrega carga o usa una versión más difícil.') : keep('Quedaron reps en reserva.', String(Math.min(hi, p.min + 1)));
    return { dir: 'up', kg: p.kg + (easy && p.min >= hi ? 2 : 1) * step, reps: String(s.tr), fill: String(lo), why: `Hiciste ${p.min} reps${at}.${p.rpe == null ? ' Anota el RPE para afinar.' : ''}` };
  }
  return keep(`Hiciste ${p.min} reps${at}. Suma una antes de subir la carga.`, String(p.min + 1));
}
/* Sugerencias de un ejercicio, una por grupo de series iguales, en orden. */
export function suggestAll(e, past, date, bw) {
  const seen = new Map();
  e.sets.forEach(s => { const k = s.t + '|' + (s.tr ?? ''); if (!seen.has(k)) { const g = suggest(e, s, past, date, bw); seen.set(k, g && { t: s.t, ...g }); } });
  return { of: s => seen.get(s.t + '|' + (s.tr ?? '')) || null, list: [...seen.values()].filter(Boolean) };
}

/* ---------- ajuste entre series ---------- */
const FATIGUE = .01; // capacidad que se pierde de una serie a la siguiente con el descanso completo
/* Qué usar en la serie `j` según la última serie de trabajo hecha antes (`i`).
   Estima las reps posibles en el RPE meta (Epley + reps en reserva) y busca caer dentro del rango sin pasarse.
   ctx: bw (peso corporal; null si es lastrado y no se sabe, 0 si es carga externa), goal {kg, reps} si el objetivo es de este ejercicio,
   met (ya cumplido), later (nombre del ejercicio del objetivo si viene después), next (nombre del ejercicio que sigue). */
export function nextSet(e, j, ctx = {}) {
  const s = e.sets[j]; let i = j - 1;
  while (i >= 0 && !isWork(e.sets[i])) i--;
  const d = e.sets[i], reps = d && num(d.reps);
  if (!d || s.t === 'C' || !(reps > 0)) return null;
  const { bw = 0, goal, met, later, next } = ctx, kg = Math.max(0, num(d.kg) || 0), rpe = num(d.rpe), step = stepOf(e);
  const [lo, hi] = range(s.tr) || [reps, reps], tgt = range(s.trpe)?.[1] ?? 8, same = d.t === s.t && String(d.tr ?? '') === String(s.tr ?? '');
  const care = next ? ` y llegas mejor a ${next}` : '', target = String(s.tr || lo), base = { from: i, to: j };
  const out = (dir, k, why, r = target, fill = String(lo)) => ({ ...base, dir, kg: Math.max(0, Math.round(k * 100) / 100), reps: r, fill, why });
  const keep = (why, r) => out('keep', kg, why, r, String(reps));

  if (rpe == null) {
    if (!same) return null;
    return { ...(reps < lo && kg > 0 && !isTech(e) ? out('down', kg - step, `Hiciste ${reps} reps, bajo la meta.`) : keep('')), ask: true };
  }
  const can = Math.min(10, Math.max(0, 10 - rpe)) + reps;                  // reps al fallo con esta carga
  const fit = can - FATIGUE * (30 + can) - (10 - tgt);                    // reps que saldrían ahora en el RPE meta
  if (isTech(e)) {
    if (rpe <= tgt) return keep('Técnica limpia, lejos del fallo.');
    return kg > 0 ? out('down', kg - step, `RPE ${fmt(rpe)} y la meta es ${fmt(tgt)}. Aléjate del fallo.`) : keep(`RPE ${fmt(rpe)} y la meta es ${fmt(tgt)}. Usa una versión más fácil o deja el ejercicio aquí.`);
  }
  const known = bw != null && kg + bw > 0, max = known ? (kg + bw) * (1 + can / 30) * (1 - FATIGUE) : 0;
  const load = r => max / (1 + (r + 10 - tgt) / 30) - bw, repsAt = k => 30 * (max / (k + bw) - 1) - (10 - tgt); // carga para r reps, y reps con k kilos

  if (!same) { // del top set al back-off
    if (!known) return null;
    const k = Math.max(0, Math.round(load((lo + hi) / 2) / step) * step);
    return out(k > kg ? 'up' : k < kg ? 'down' : 'keep', k, `Calculado desde tu serie de ${fmt(kg, 2)} kg × ${reps} a RPE ${fmt(rpe)}.`);
  }
  if (fit < lo - .6) {
    const why = rpe > tgt ? `RPE ${fmt(rpe)} y la meta es ${fmt(tgt)}. Así cumples las reps${care}.` : `Con esta carga no llegas a ${lo} reps. Así las cumples${care}.`;
    if (!kg) return keep(`Baja las reps${care}.`, String(Math.max(1, Math.floor(fit))));
    if (!known) return out('down', kg - step, why);
    const n = Math.max(1, Math.round((kg - load(lo)) / step)), cap = Math.max(1, Math.floor((kg + bw) * .1 / step));
    return out('down', kg - Math.min(n, cap) * step, why);
  }
  if (goal && !met && known) { // intenta el objetivo si sale sin pasarse del RPE
    const g = goalNums(goal);
    if (g.kg > kg && g.reps >= lo && g.reps <= hi && g.kg - kg <= Math.max(step, (kg + bw) * .05) && repsAt(g.kg) >= g.reps - .75) return out('up', g.kg, 'Con esta serie cumples tu objetivo de hoy.', String(g.reps), String(g.reps));
  }
  if (fit > hi + 1 && rpe <= tgt) {
    if (met) return keep(`Objetivo cumplido. Mantén${care}.`);
    if (later) return keep(`Te sobró, pero tu objetivo es ${later} y viene después. Guarda energía.`);
    if (!kg && !isBw(e)) return keep('Te sobró. Haz una versión más difícil o más lenta.');
    if (!known) return out('up', kg + step, 'Te quedaron reps de sobra.');
    const n = Math.max(1, Math.round((load(hi) - kg) / step)), cap = Math.max(1, Math.floor((kg + bw) * .05 / step)), k = kg + Math.min(n, cap) * step;
    if (repsAt(k) >= lo - .6) return out('up', k, 'Te quedaron reps de sobra.');
    return keep('Te sobró, pero el salto de carga es muy grande. Suma reps.');
  }
  return keep(rpe > tgt ? 'Vas justo, pero dentro de la meta.' : 'Vas en la meta.');
}
