/* Report sull'iPad: prende l'analisi dalla memoria del dispositivo, collega il video scelto a mano e lo
   allinea, salva le modifiche con la loro ora e prepara il file da riportare sul Mac. */
(async () => {
  const id = new URLSearchParams(location.search).get("id"), v = document.getElementById("v");
  const [D, w] = id ? await Promise.all([VTDB.get("data", id), VTDB.get("work", id)]) : [];
  if (!D || !w) { location.replace("./"); return; }
  const E = (t, a, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const btn = (t, fn, cls = "ab") => E("button", { className: cls, onclick: fn }, t);
  const sec = x => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2).replace(".", ",") + " s";
  let off = 0, file = null, want = 0, saveErr = false, chain = Promise.resolve();

  // ---------- tempo: il report ragiona nei secondi dell'analisi, il video può essere spostato di «off»
  const P = HTMLMediaElement.prototype, T = Object.getOwnPropertyDescriptor(P, "currentTime"), U = Object.getOwnPropertyDescriptor(P, "duration");
  const ready = () => v.readyState > 0;
  Object.defineProperty(v, "currentTime", { get: () => ready() ? T.get.call(v) - off : want, set: t => { want = t; if (ready()) T.set.call(v, Math.max(0, t + off)); } });
  Object.defineProperty(v, "duration", { get: () => ready() ? U.get.call(v) - off : NaN });
  v.addEventListener("loadedmetadata", () => { v.currentTime = want; });

  // ---------- salvataggio
  const store = () => { chain = chain.then(() => VTDB.putWork(w)).then(() => saveErr = false, () => { saveErr = true; }).then(refresh); return chain; };
  const n = () => VTDB.unsent(w);
  const TAB = window.VT_TABLET = {
    corr: structuredClone(w.corr),
    save(corr, keys) { const t = Date.now(); for (const k of keys) w.times[k] = w.mine[k] = t; w.corr = corr; if (keys.length) store(); },
    state: () => saveErr ? "NON salvato" : n() ? `${n()} da mandare` : "Salvato",
    panel(B) {
      const c = E("div", { className: "tcard" }, E("b", {}, "Su questo iPad"), E("div", { className: "lb" }, n() ? `${n()} ${n() === 1 ? "modifica" : "modifiche"} da portare sul Mac.` : w.last ? "Nessuna modifica nuova dopo l'ultimo file per il Mac." : "Ancora nessuna modifica."), btn("Salva per il Mac", send, "ab main"), btn(file ? "Video e allineamento" : "Collega video", () => file ? alignPanel() : pick()));
      B.append(c);
    },
  };
  const refresh = () => { document.body.classList.toggle("unsent", n() > 0); if (window.VT_READY) chrome(); };

  async function send() {
    const name = w.name.replace(/[\/:\\#]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) + " - iPad.volley.json", at = Date.now();
    const f = new File([JSON.stringify(VTDB.bundle(D, w))], name, { type: "application/json" });
    let done = false;
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); done = true; } catch (e) { if (e.name === "AbortError") return; }
    }
    if (!done) { const a = E("a", { href: URL.createObjectURL(f), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    w.sent = w.last = at; await store(); render();
    toast("File pronto. Se lo hai messo in pCloud, cartella «Volley Tracker», il Mac lo riprende da solo");
  }

  // ---------- video
  const inp = E("input", { type: "file", accept: "video/*,.mp4,.mov,.m4v", hidden: true }); document.body.append(inp);
  const pick = () => inp.click(), vkey = f => f.name + ":" + f.size;
  const gate = E("div", { id: "vgate" }); document.getElementById("stage").append(gate);
  function showGate(msg) {
    gate.replaceChildren(E("b", {}, msg || "Collega il video"), E("div", { className: "lb" }, w.video.file ? "Sul Mac era: " + w.video.file.replace(/#/g, " ") : "Scegli il video di questa partita."), btn("Scegli il video", pick, "ab main"), E("div", { className: "lb" }, "Prendilo dall'app File: da Foto l'iPad ne farebbe prima una copia. Puoi lavorare anche senza."), btn("Continua senza video", () => gate.hidden = true));
    gate.hidden = false;
  }
  let url = null;
  inp.onchange = () => { const f = inp.files[0]; inp.value = ""; if (!f) return;
    v.pause(); want = v.currentTime; if (url) URL.revokeObjectURL(url);
    file = f; off = w.align[vkey(f)] || 0; url = URL.createObjectURL(f); v.src = url; v.load(); gate.hidden = true;
  };
  v.addEventListener("error", () => { if (file) { file = null; showGate("Questo video non si apre sull'iPad"); } });
  v.addEventListener("loadedmetadata", () => {
    const d = U.get.call(v); studio();
    if (!(vkey(file) in w.align) && w.video.duration && Math.abs(d - w.video.duration) > 1) alignPanel(`Questo video dura ${fmt(d)}, quello analizzato ${fmt(w.video.duration)}: controlla che i tocchi cadano nel momento giusto.`);
  });
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const box = E("div", { id: "align", className: "fl", hidden: true }); document.getElementById("stage").append(box);
  let ref = null, warn = "";
  const closeAlign = () => { box.hidden = true; ref = null; warn = ""; document.body.classList.remove("aligning"); };
  const IL = { battuta: "La battuta", ricezione: "La ricezione", alzata: "L'alzata", attacco: "L'attacco", muro: "Il muro", difesa: "La difesa" };
  function setOff(x) { const t = T.get.call(v); off = Math.round(x * 1000) / 1000; w.align[vkey(file)] = off; store(); want = t - off; studio(); alignPanel(); }
  function alignPanel(msg) {
    if (msg !== undefined) warn = msg;
    const s = findSel(); if (box.hidden || !ref) ref = s && { t: s.a.t, name: cap(cur(s.r, s.a).label), r: s.r.members.join("+") };
    box.replaceChildren(E("div", { className: "ah" }, E("b", {}, "Allinea il video"), btn("Chiudi", () => closeAlign(), "ax")),
      ...(warn ? [E("div", { className: "warn" }, warn)] : []),
      E("div", { className: "lb" }, ref ? `1. Tocco di riferimento: ${ref.name}, scambio ${ref.r}. Se vuoi usarne un altro, toccalo nella linea del tempo.` : "1. Scegli un tocco nella linea del tempo, per esempio la prima battuta."),
      E("div", { className: "lb" }, "2. Porta il video al fotogramma in cui la palla viene colpita."),
      jump(),
      Object.assign(btn(`${(ref && IL[ref.name.toLowerCase()]) || "Il tocco"} è qui`, () => { setOff(T.get.call(v) - 0.5 / FPS - ref.t); toast("Allineato: tutti i tocchi si sono spostati insieme"); }, "ab main"), { disabled: !ref }),
      E("div", { className: "lb" }, off ? `Spostamento attuale: ${sec(off)}` : "Nessuno spostamento."), E("div", { className: "row2" }, btn("Azzera", () => setOff(0)), btn("Cambia video", pick)));
    box.hidden = false; document.body.classList.add("aligning");
  }
  function jump() {       // spostamenti lunghi: il video può partire minuti prima o dopo
    const r = E("div", { className: "aj" });
    for (const [t, d] of [["−1 min", -60], ["−10 s", -10], ["−1 s", -1], ["+1 s", 1], ["+10 s", 10], ["+1 min", 60]]) r.append(btn(t, () => { v.pause(); v.currentTime = v.currentTime + d; }));
    return r;
  }
  window.VT_PICKED = () => { if (!box.hidden) { ref = null; const s = findSel(); if (s) { ref = { t: s.a.t, name: cap(cur(s.r, s.a).label), r: s.r.members.join("+") }; alignPanel(); } } };

  // ---------- il report vero e proprio (lo stesso del Mac)
  document.body.classList.add("tablet"); document.title = w.name.replace(/#/g, " ");
  window.VT_DATA = D.data;
  document.body.append(E("script", { textContent: document.getElementById("report").textContent }));
  window.VT_READY = true;
  document.querySelector("#nav .home").href = "./";
  const save = btn("Salva per il Mac", send, "tsave"); document.getElementById("right").prepend(save);
  const vb = btn("Video", () => file ? (box.hidden ? alignPanel() : closeAlign()) : showGate(), ""); vb.title = "Collega o allinea il video"; document.getElementById("right").insertBefore(vb, document.getElementById("undo"));
  refresh(); showGate();
  addEventListener("orientationchange", () => setTimeout(() => { applyLayout(); timeline(); }, 250));
})().catch(e => { document.body.append(Object.assign(document.createElement("div"), { className: "toast", textContent: "Analisi non aperta: " + e.message })); });
