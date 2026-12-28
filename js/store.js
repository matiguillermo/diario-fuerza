// Guardado en IndexedDB. Misma estructura del prototipo: perfil, rutina, y sesiones, comida y peso por fecha.
// Cada cambio se escribe de inmediato, sin espera, para no perder nada si el teléfono cierra la app.
const NAME = 'diario-fuerza', KINDS = ['sessions', 'food', 'body'], ALL = ['kv', ...KINDS];
const place = (kind, id) => KINDS.includes(kind) ? [kind, id] : ['kv', kind];
const copy = o => JSON.parse(JSON.stringify(o));

export class Store {
  constructor({ onStatus = () => {}, onRemote = () => {} } = {}) {
    this.onStatus = onStatus; this.db = null; this.busy = 0; this.failed = new Map(); this.latest = new Map();
    this.ch = typeof BroadcastChannel === 'function' ? new BroadcastChannel(NAME) : null;
    if (this.ch) this.ch.onmessage = () => onRemote();
  }
  open() {
    return new Promise((ok, no) => {
      const q = indexedDB.open(NAME, 1);
      q.onupgradeneeded = () => ALL.forEach(n => q.result.createObjectStore(n));
      q.onerror = () => no(q.error);
      q.onsuccess = () => { const db = this.db = q.result, off = () => { if (this.db === db) this.db = null; }; db.onclose = off; db.onversionchange = () => { db.close(); off(); }; ok(db); };
    });
  }
  /* iOS puede cortar la conexión en segundo plano: se reabre y se reintenta una vez. */
  async tx(mode, fn, again = true) {
    try {
      const db = this.db || await this.open();
      return await new Promise((ok, no) => {
        const t = db.transaction(ALL, mode), out = fn(n => t.objectStore(n));
        t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('Transacción cancelada'));
      });
    } catch (e) {
      if (again && e && e.name === 'InvalidStateError') { this.db = null; return this.tx(mode, fn, false); }
      throw e;
    }
  }
  async load() {
    const r = await this.tx('readonly', s => ({ kv: [s('kv').getAllKeys(), s('kv').getAll()], ...Object.fromEntries(KINDS.map(k => [k, [s(k).getAllKeys(), s(k).getAll()]])) }));
    const o = ([k, v]) => Object.fromEntries(k.result.map((x, i) => [x, v.result[i]])), kv = o(r.kv);
    return { profile: kv.profile || null, routine: kv.routine || null, meta: kv.meta || {}, prev: kv.prev || null, sessions: o(r.sessions), food: o(r.food), body: o(r.body) };
  }
  /* value null = borrar */
  async put(kind, id, value) {
    const [s, k] = place(kind, id), key = s + '/' + k, item = [s, k, value == null ? null : copy(value)], todo = new Map(this.failed).set(key, item);
    this.failed.delete(key); this.latest.set(key, item); // lo nuevo reemplaza a un intento fallido anterior
    return this.run(() => this.tx('readwrite', st => { for (const [a, b, v] of todo.values()) v == null ? st(a).delete(b) : st(a).put(v, b); }),
      () => todo.forEach((v, q) => { if (this.failed.get(q) === v) this.failed.delete(q); }), () => { if (this.latest.get(key) === item) this.failed.set(key, item); });
  }
  /* Reemplaza todo en una sola transacción: o entra completo o no cambia nada. `prev` queda para deshacer. */
  async replaceAll(data, prev) {
    const d = copy(data), p = prev ? copy(prev) : null;
    return this.run(() => this.tx('readwrite', st => {
      KINDS.forEach(k => { st(k).clear(); Object.entries(d[k]).forEach(([id, v]) => st(k).put(v, id)); });
      st('kv').put(d.profile, 'profile'); st('kv').put(d.routine, 'routine'); p ? st('kv').put(p, 'prev') : st('kv').delete('prev');
    }), () => this.failed.clear(), () => {});
  }
  async run(fn, good, bad) {
    this.busy++; this.onStatus('saving'); let ok = true;
    try { await fn(); good(); this.ch?.postMessage(1); } catch (e) { ok = false; bad(); console.error('Guardado', e); }
    this.busy--; if (!ok || this.failed.size) this.onStatus('error'); else if (!this.busy) this.onStatus('saved');
    return ok;
  }
}
/* Pide al navegador que no borre los datos cuando falte espacio. */
export async function persist() { try { return await navigator.storage.persisted() || await navigator.storage.persist(); } catch { return false; } }
