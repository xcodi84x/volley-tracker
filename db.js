/* Analisi salvate sul dispositivo (IndexedDB). "data": il file aperto, senza correzioni. "work": correzioni,
   ora di ciascuna, ultimo salvataggio per il Mac, allineamento di ogni video. Il video non si copia mai. */
const VTDB = (() => {
  let db = null;
  const open = () => db || (db = new Promise((ok, no) => {
    const q = indexedDB.open("volley-tracker", 1);
    q.onupgradeneeded = () => { q.result.createObjectStore("data", { keyPath: "match" }); q.result.createObjectStore("work", { keyPath: "match" }); };
    q.onsuccess = () => ok(q.result); q.onerror = () => { db = null; no(q.error); };
  }));
  const run = async (stores, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(stores, mode); let out; const r = fn(t); if (r) r.onsuccess = () => out = r.result;
      t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error("memoria del dispositivo non disponibile"));
    });
  };
  const get = (s, k) => run([s], "readonly", t => t.objectStore(s).get(k));
  const work = () => run(["work"], "readonly", t => t.objectStore("work").getAll());
  const putWork = w => run(["work"], "readwrite", t => t.objectStore("work").put(w));
  const remove = k => run(["data", "work"], "readwrite", t => { t.objectStore("data").delete(k); t.objectStore("work").delete(k); });
  // modifiche fatte qui e non ancora salvate per il Mac
  const unsent = w => Object.values(w.mine || {}).filter(t => t > (w.sent || 0)).length;

  /* Apre un file. Se la partita c'è già, le modifiche fatte qui restano quando sono più recenti di quelle del file. */
  async function add(B) {
    if (!B || B.format !== "volley-analisi" || !B.data || typeof B.data !== "object" || !Array.isArray(B.data.rallies) || !B.corr || !B.times || typeof B.match !== "string") throw new Error("non è un file di analisi di Volley Tracker");
    if (B.version > 1) throw new Error("il file è più nuovo dell'app: aprila una volta con internet per aggiornarla");
    const old = await get("work", B.match), oldD = old && await get("data", B.match);
    const w = { match: B.match, name: B.name, made: B.made, opened: Date.now(), video: B.video || {}, corr: B.corr, times: B.times, mine: {}, sent: 0, align: {}, last: null };
    let kept = 0;
    if (old) {
      const shape = D => JSON.stringify([D.signature, D.data.rallies.map(r => [r.n, r.actions.map(a => a.flight)])]);
      const same = shape(oldD) === shape(B), n = unsent(old);
      if (!same && n) throw new Error(`qui ci sono ${n} modifiche non ancora mandate al Mac e nel file gli scambi sono cambiati. Prima salva le modifiche per il Mac, poi riapri il file`);
      Object.assign(w, { align: old.align || {}, sent: old.sent || 0, last: old.last });
      if (same) for (const [k, t] of Object.entries(old.mine || {})) if (t > (B.times[k] || 0)) {
        if (k in old.corr) w.corr[k] = old.corr[k]; else delete w.corr[k];
        w.times[k] = t; w.mine[k] = t; kept++;
      }
    }
    const D = { match: B.match, signature: B.signature, made: B.made, data: B.data };
    await run(["data", "work"], "readwrite", t => { t.objectStore("data").put(D); t.objectStore("work").put(w); });
    return { w, kept };
  }
  const bundle = (D, w) => ({ format: "volley-analisi", version: 1, from: "ipad", match: w.match, name: w.name, made: Date.now(), signature: D.signature, video: w.video, data: D.data, corr: w.corr, times: w.times });
  return { get, work, putWork, remove, unsent, add, bundle };
})();
