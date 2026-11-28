// app.js — la pagina di ThuleFiles: MANDARE (senza link) e RICEVERE (link con #v1.…). Il trasferimento e' condividi.js.
// Dentro Thule la stessa pagina gira in WebView2 (window.chrome.webview): le richieste diventano anche notifiche di Thule.
"use strict";
(function () {
  const C = window.ThuleCondividi, $ = id => document.getElementById(id);
  const thule = window.chrome && window.chrome.webview;
  if (thule) document.documentElement.classList.add("in-thule");
  const avvisaThule = (ev, dati) => { try { if (thule) thule.postMessage(Object.assign({ ev }, dati || {})); } catch (e) {} };

  // ---------------- attrezzi
  const ICONE = {
    "file-import": '<path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M5 13v-8a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2h-5.5m-9.5 -2h7m-3 -3l3 3l-3 3" />',
    "alert-triangle": '<path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" /><path d="M12 16h.01" />',
    "check": '<path d="M5 12l5 5l10 -10" />', "x": '<path d="M18 6l-12 12" /><path d="M6 6l12 12" />',
    "copy": '<path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" /><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />'
  };
  const svg = nome => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONE[nome] || "") + "</svg>";
  document.querySelectorAll("[data-ico]").forEach(e => { e.innerHTML = svg(e.dataset.ico); });
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo != null) e.textContent = testo; return e; };
  const virgola = n => String(n).replace(".", ",");
  const misura = b => b < 1048576 ? virgola((b / 1024).toFixed(1)) + " KB" : b < 1073741824 ? virgola((b / 1048576).toFixed(1)) + " MB" : virgola((b / 1073741824).toFixed(2)) + " GB";
  const velocita = b => b >= 1048576 ? virgola((b / 1048576).toFixed(1)) + " MB/s" : Math.round(b / 1024) + " KB/s";
  const ora = () => new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const browser = ua => {
    if (!ua) return "browser sconosciuto";
    const b = ua.includes("Edg/") ? "Edge" : ua.includes("OPR/") ? "Opera" : ua.includes("Firefox/") ? "Firefox" : ua.includes("Chrome/") ? "Chrome" : ua.includes("Safari/") ? "Safari" : "un browser";
    const s = ua.includes("Windows") ? "Windows" : ua.includes("Android") ? "Android" : (ua.includes("iPhone") || ua.includes("iPad")) ? "iOS" : ua.includes("Mac OS") ? "macOS" : ua.includes("Linux") ? "Linux" : "";
    return b + (s ? " su " + s : "");
  };
  // l'IP si mostra accorciato (IPv4 93.45.•••.•••, IPv6 solo il primo blocco); intero solo al clic
  const ipNudo = s => { const m = /^([0-9a-fA-F:.]+)/.exec(s || ""); return m && /[.:]/.test(m[1]) ? m[1] : null; };
  const ipCorto = s => {
    const ip = ipNudo(s); if (!ip) return s || "sconosciuto";
    if (ip.includes(":")) return ip.split(":")[0] + ":…";
    const q = ip.split("."); return q.length === 4 ? q[0] + "." + q[1] + ".•••.•••" : ip;
  };
  const scadeTra = t => {
    if (!isFinite(t)) return "non scade";
    const s = Math.max(0, (t - Date.now()) / 1000);
    return s < 3600 ? "scade tra " + Math.max(1, Math.round(s / 60)) + " min" : s < 172800 ? "scade tra " + Math.round(s / 3600) + " h" : "scade tra " + Math.round(s / 86400) + " giorni";
  };
  // il paese: dal database offline di DB-IP, caricato alla prima richiesta (paesi.js); senza database, niente paese
  const Paesi = { trova: () => null, carica: () => {} };
  function bandiera(codice) {
    const c = el("span", "chip-paese", codice); c.title = codice; return c;
  }
  // segmenti di Iris: la pillola scorre sotto la voce scelta (--n voci, --i la scelta)
  function segmenti(id) {
    const s = $(id), voci = Array.from(s.querySelectorAll("button"));
    const metti = b => { voci.forEach(v => v.setAttribute("aria-pressed", v === b ? "true" : "false")); s.style.setProperty("--i", voci.indexOf(b)); };
    s.style.setProperty("--n", voci.length); metti(voci.find(v => v.getAttribute("aria-pressed") === "true") || voci[0]);
    s.addEventListener("click", e => { const b = e.target.closest("button"); if (b && !s.classList.contains("fermo")) metti(b); });
    return () => Number(voci.find(v => v.getAttribute("aria-pressed") === "true").dataset.v);
  }

  // ================= RICEVERE
  function stato(tipo, testo, gesto) {
    $("stato").hidden = false; $("stato").className = "stato " + tipo;
    const segno = $("statoSegno"); segno.textContent = "";
    if (tipo === "attesa") segno.appendChild(el("span", "giro")); else if (tipo === "ok") segno.innerHTML = svg("check"); else if (tipo === "errore") segno.innerHTML = svg("x");
    $("statoTesto").textContent = testo;
    const g = $("statoGesto"); g.hidden = !gesto; if (gesto) { g.textContent = gesto.testo; g.onclick = gesto.fai; }
  }
  async function ricevi(link) {
    $("ricevi").hidden = false;
    history.replaceState(null, "", location.pathname);      // il segreto esce dall'indirizzo (cronologia, schermo condiviso)
    try { C.leggiLink(link); } catch (e) { stato("errore", "Il link non è valido."); $("chiedi").disabled = true; return; }
    // chi ha Thule puo' ricevere li': il link passa a Thule (thule://ricevi#v1.…), che apre ThuleFiles; si scarica solo premendo il tasto
    if (!thule) { $("conThule").hidden = false; $("conThule").onclick = () => { location.href = "thule://ricevi" + link.slice(link.indexOf("#v1.")); }; }
    const parti = async () => {
      const nome = $("nome").value.trim();
      if (!nome) { stato("errore", "Scrivi il tuo nome: chi manda decide se accettare."); $("nome").focus(); return; }
      $("chiedi").disabled = true; $("nome").disabled = true; $("conThule").hidden = true; $("avanzamento").hidden = true;
      let t0 = 0, b0 = 0, pezzo = 65536;
      const esito = await C.Ricevente({
        link, nome,
        stato: (t, tipo) => stato("attesa", tipo === "attesa" ? "Aspetto che chi manda accetti…" : t.startsWith("Scarico") ? t : "Mi collego…"),
        manifesto: m => new Promise(ok => {
          pezzo = m.pezzo || pezzo;
          $("fileInArrivo").hidden = false; $("nomeFile").textContent = m.nome; $("nomeFile").title = m.nome; $("pesoFile").textContent = misura(m.misura);
          $("shaAttesoRiga").hidden = false; $("shaAtteso").textContent = m.sha256;
          stato("ok", "Accettato.");
          const b = $("chiedi"); b.textContent = "Scegli dove salvarlo"; b.disabled = false;
          b.onclick = async () => { b.disabled = true; try { ok(await apriScrittore(m)); b.hidden = true; $("avanzamento").hidden = false; t0 = Date.now(); } catch (e) { b.disabled = false; if (e && e.name !== "AbortError") stato("errore", "Salvataggio non disponibile: " + e.message); } };
        }),
        avanzamento: (fatti, tot, m) => {
          const byte = Math.min(m.misura, fatti * pezzo), pc = fatti * 100 / tot, s = (Date.now() - t0) / 1000;
          $("barraRicevi").style.width = pc.toFixed(1) + "%"; $("percentuale").textContent = Math.floor(pc) + " %";
          if (s > 0.5) $("velocitaRicevi").textContent = velocita((byte - b0) / s);
          stato("attesa", "Scarico…");
        }
      });
      $("chiedi").hidden = true;
      if (esito.ok) { stato("ok", "Ricevuto e verificato: l'impronta SHA-256 coincide."); return; }
      const riprova = { testo: "Riprova", fai: () => location.reload() };
      const errori = {
        rifiutato: ["Ha rifiutato la richiesta."], scaduto: ["Il link è scaduto · Chiedine uno nuovo."], revocato: ["Il link è stato revocato."],
        esaurito: ["Il file è già stato scaricato il numero massimo di volte."], manomesso: ["Il file non coincide con l'impronta: l'ho scartato."],
        "non-raggiungibile": ["Il PC di chi manda non risponde: forse ha chiuso la pagina.", riprova], interrotto: ["Chi manda ha interrotto lo scaricamento.", riprova],
        segreto: ["Il link non è giusto."], annullato: ["Annullato.", riprova] };
      const e = errori[esito.perche] || ["Non riuscito: " + esito.perche, riprova];
      stato("errore", e[0], e[1]);
    };
    $("chiedi").addEventListener("click", function avvia() { $("chiedi").removeEventListener("click", avvia); parti(); });
  }

  // dove scrivere il file ricevuto, senza tenerlo in memoria: 1) scrittura diretta su disco (Chromium), 2) il nostro service worker
  // che fa da flusso di scaricamento, 3) solo per file piccoli, in memoria
  async function apriScrittore(m) {
    if (window.showSaveFilePicker) {
      const h = await window.showSaveFilePicker({ suggestedName: m.nome });
      const w = await h.createWritable();
      return { scrivi: u => w.write(u), chiudi: () => w.close(), annulla: () => w.abort() };
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      const canale = new MessageChannel(), id = C.b64(C.casuale(12));
      await new Promise(ok => { canale.port1.onmessage = e => { if (e.data === "pronto") ok(); }; navigator.serviceWorker.controller.postMessage({ tipo: "nuovo", id, nome: m.nome, misura: m.misura }, [canale.port2]); });
      const f = document.createElement("iframe"); f.hidden = true; f.src = "scarica/" + id; document.body.appendChild(f);
      return { scrivi: async u => canale.port1.postMessage(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), chiudi: async () => canale.port1.postMessage("fine"), annulla: async () => canale.port1.postMessage("annulla") };
    }
    if (m.misura > 500 * 1048576) throw new Error("questo browser non sa salvare file così grandi: prova con Chrome o Edge");
    const pezzi = [];
    return { scrivi: async u => pezzi.push(u.slice()), chiudi: async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(pezzi)); a.download = m.nome; a.click(); }, annulla: async () => { pezzi.length = 0; } };
  }

  // ================= MANDARE
  function manda() {
    $("manda").hidden = false;
    const durata = segmenti("durata"), massimo = segmenti("massimo");
    let file = null, attiva = null;
    const scegli = f => {
      file = f; $("rilascio").hidden = !!f; $("scelto").hidden = !f; $("crea").disabled = !f;
      if (f) { $("nomeScelto").textContent = f.name; $("nomeScelto").title = f.name; $("pesoScelto").textContent = misura(f.size); }
    };
    $("file").addEventListener("change", e => scegli(e.target.files[0] || null));
    $("togli").addEventListener("click", () => { $("file").value = ""; scegli(null); });
    document.addEventListener("dragover", e => { e.preventDefault(); if (!attiva) document.body.classList.add("trascina"); });
    document.addEventListener("dragleave", e => { if (!e.relatedTarget) document.body.classList.remove("trascina"); });
    document.addEventListener("drop", e => { e.preventDefault(); document.body.classList.remove("trascina"); if (!attiva && e.dataTransfer.files[0]) scegli(e.dataTransfer.files[0]); });
    // un link ricevuto, incollato qui (dentro Thule non c'e' la barra degli indirizzi): si apre in modo ricevi
    $("apriLink").addEventListener("click", () => {
      const t = $("linkIncollato").value.trim(), i = t.indexOf("#v1.");
      try { C.leggiLink(i >= 0 ? t.slice(i) : t); } catch (e) { $("linkIncollato").value = ""; $("linkIncollato").placeholder = "Non è un link di ThuleFiles"; return; }
      $("manda").hidden = true; ricevi(i >= 0 ? t.slice(i) : "#" + t);
    });
    const registro = t => { $("registro").prepend(el("li", "", ora() + "  " + t)); };

    $("crea").addEventListener("click", async () => {
      if (!file || attiva) return;
      $("crea").disabled = true; $("togli").disabled = true; $("durata").classList.add("fermo"); $("massimo").classList.add("fermo");
      let inCorso = 0;     // scaricamenti partiti e non finiti: chiudere la pagina li interromperebbe
      // «Mai»: va bene perché ogni scaricamento chiede comunque Accetta, e la revoca resta sempre
      const st = { scade: durata() > 0 ? Date.now() + durata() * 1000 : Infinity, max: massimo(), scaricati: 0, revocata: false };
      const sha = new C.Sha256(), P = 8 * 1048576;
      for (let a = 0; a < file.size; a += P) { sha.aggiungi(new Uint8Array(await file.slice(a, a + P).arrayBuffer())); $("crea").textContent = "Impronta " + Math.round(a * 100 / file.size) + " %"; }
      const h = sha.fine(), id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32));
      // il link porta sempre alla pagina pubblica: dentro Thule la pagina gira su https://thule.condividi/, che esiste solo li'
      const link = C.faiLink(location.origin === "https://thule.condividi" ? "https://dakrigh.github.io/thulefiles/" : location.origin + location.pathname, id, segreto);
      $("prepara").hidden = true; $("incolla").hidden = true; $("condivisione").hidden = false; $("pannello").hidden = false;
      $("link").value = link; $("shaManda").textContent = h.slice(0, 16) + "…" + h.slice(-16); $("shaManda").title = h + " · clic: copia";
      // il link e' pronto e negli appunti: dal browser (se lo permette) e, dentro Thule, anche da Thule (che lo tiene solo in memoria)
      try { await navigator.clipboard.writeText(link); } catch (e) {}
      avvisaThule("link", { link });
      registro("condiviso " + file.name + " (" + misura(file.size) + ")");
      const lampo = () => { $("copiaTesto").textContent = "✓ Copiato"; setTimeout(() => { $("copiaTesto").textContent = "Copia"; }, 700); };
      $("copia").onclick = async () => { try { await navigator.clipboard.writeText(link); } catch (e) {} avvisaThule("link", { link }); lampo(); };
      $("shaManda").onclick = async () => { try { await navigator.clipboard.writeText(h); } catch (e) {} };

      const valida = () => st.revocata ? "revocato" : Date.now() > st.scade ? "scaduto" : (st.max > 0 && st.scaricati >= st.max) ? "esaurito" : null;
      const persone = new Map();
      const persona = d => { let p = persone.get(d.req); if (!p) { p = { req: d.req, nome: d.nome, browser: browser(d.browser), ip: d.ip, stato: "attesa", byte: 0, velocita: 0, misura: file.size }; persone.set(d.req, p); } return p; };
      const aggiornaStato = () => {
        avvisaThule("attive", { n: (!valida() || inCorso > 0) ? 1 : 0 });
        $("contoTotale").textContent = st.scaricati + " / " + (st.max > 0 ? st.max : "∞");
        $("barraTotale").style.width = (st.max > 0 ? Math.min(100, st.scaricati * 100 / st.max) : 0) + "%";
        const no = valida(); $("scadenza").textContent = no ? "Link non più attivo: " + ({ revocato: "revocato", scaduto: "scaduto", esaurito: "scaricato il numero massimo di volte" }[no]) : scadeTra(st.scade);
      };
      // una persona: due linee da 56 px; sopra bandiera, nome e browser; sotto IP accorciato e paese; a destra lo stato e i gesti
      function riga(p) {
        const r = el("div", "persona"), sopra = el("div", "sopra"), sotto = el("div", "sotto"), destra = el("div", "destra");
        const paese = Paesi.trova(ipNudo(p.ip));
        if (paese) sopra.appendChild(bandiera(paese.codice));
        sopra.append(el("strong", "", p.nome), el("span", "tenue", p.browser));
        const ip = ipNudo(p.ip) ? el("button", "", ipCorto(p.ip)) : el("span", "", p.ip || "IP sconosciuto"); ip.type = "button"; ip.title = ipNudo(p.ip) ? "clic: mostra tutto" : "";
        if (ipNudo(p.ip)) ip.onclick = () => { ip.textContent = ip.textContent === ipCorto(p.ip) ? ipNudo(p.ip) : ipCorto(p.ip); };
        sotto.appendChild(ip); if (paese) sotto.appendChild(document.createTextNode(" · " + paese.nome));
        if (p.stato === "scarica" || p.stato === "accettato") {
          const pc = p.misura ? Math.min(100, p.byte * 100 / p.misura) : 0;
          p.elPc = el("span", "num", Math.floor(pc) + " %"); p.elVel = el("span", "tenue piccolo", velocita(p.velocita)); destra.append(p.elPc, p.elVel);
          const x = el("button", "tasto piccolo", "Interrompi"); x.type = "button"; x.onclick = () => { p.interrotto = true; if (attiva) attiva.interrompi(p.req); x.disabled = true; };
          destra.appendChild(x);
          const b = el("div", "barra"), f = el("div"); f.style.width = pc.toFixed(1) + "%"; b.appendChild(f); r.appendChild(b); p.elBarra = f;
        } else if (p.stato === "attesa") {
          const no = el("button", "tasto piccolo", "Rifiuta"), si = el("button", "tasto principale piccolo", "Accetta"); no.type = si.type = "button";
          no.onclick = () => p.decidi && p.decidi(false); si.onclick = () => p.decidi && p.decidi(true); destra.append(no, si);
        } else if (p.stato === "scaricato") { const ok = el("span", "ok piccolo", "✓ scaricato"); destra.appendChild(ok); }
        else destra.appendChild(el("span", "tenue piccolo", { rifiutato: "rifiutato", interrotto: "interrotto", errore: "non riuscito" }[p.stato] || ""));
        r.append(sopra, destra, sotto);
        return r;
      }
      function disegna() {
        // si ricostruisce solo quando cambia chi c'e' o il suo stato (un clic su un tasto non va mai perso); il resto si aggiorna sul posto
        const firma = Array.from(persone.values()).map(p => p.req + ":" + p.stato).join("|");
        if (firma === disegna.firma) { aggiornaRighe(); return; } disegna.firma = firma;
        const box = $("sezioni"); box.textContent = "";
        const tutti = Array.from(persone.values());
        for (const [titolo, stati] of [["In attesa", ["attesa"]], ["Adesso", ["scarica", "accettato"]], ["Scaricato", ["scaricato"]], ["Rifiutati", ["rifiutato", "interrotto", "errore"]]]) {
          const qui = tutti.filter(p => stati.includes(p.stato)); if (!qui.length) continue;
          const s = el("div", "sezione"), t = el("div", "titolo-sezione", titolo); t.appendChild(el("span", "num", String(qui.length)));
          s.appendChild(t); qui.forEach(p => s.appendChild(riga(p))); box.appendChild(s);
        }
      }
      function aggiornaRighe() {
        for (const p of persone.values()) if (p.elPc && p.stato === "scarica") { const pc = p.misura ? Math.min(100, p.byte * 100 / p.misura) : 0; p.elPc.textContent = Math.floor(pc) + " %"; p.elVel.textContent = velocita(p.velocita); p.elBarra.style.width = pc.toFixed(1) + "%"; }
      }
      setInterval(() => { aggiornaStato(); aggiornaRighe(); }, 1000);
      aggiornaStato();
      try {
        attiva = await C.Mittente({
          id, segreto, nome: file.name, misura: file.size, sha256: h,
          leggi: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()),
          valida,
          chiedi: d => new Promise(ok => {
            Paesi.carica();
            const p = persona(d); p.stato = "attesa";
            p.decidi = v => { if (p.stato !== "attesa") return; clearTimeout(p.timer); p.decidi = null;
              if (v) { st.scaricati++; p.stato = "accettato"; } else p.stato = "rifiutato";
              registro((v ? "accettata" : "rifiutata") + " la richiesta di «" + d.nome + "» (" + ipCorto(d.ip) + ")"); aggiornaStato(); disegna(); ok(v); };
            p.timer = setTimeout(() => p.decidi && p.decidi(false), 5 * 60 * 1000);
            disegna();
            avvisaThule("richiesta", { nome: d.nome, ip: ipCorto(d.ip), file: file.name });
          }),
          evento: (tipo, d) => {
            const p = d.req ? persone.get(d.req) : null;
            if (tipo === "inizio") { inCorso++; if (p) { p.stato = "scarica"; p.byte = 0; p.misura = d.misura; } }
            else if (tipo === "avanzamento" && p) { const t = Date.now(); if (!p.tInizio) p.tInizio = t; else p.velocita = d.byte * 1000 / Math.max(1, t - p.tInizio); p.byte = d.byte; }   // media dall'inizio: all'avvio si riempie solo il buffer
            else if (tipo === "finito") { if (inCorso > 0) inCorso--; if (p) p.stato = d.ok ? "scaricato" : "errore"; if (!d.ok && st.scaricati > 0) st.scaricati--; registro((d.ok ? "scaricato e verificato da «" : "scaricamento non verificato da «") + d.nome + "»"); avvisaThule("finito", { nome: d.nome, ok: d.ok }); }
            // uno scaricamento non finito (interrotto o fallito) non conta: il posto torna libero
            else if (tipo === "errore") { if (p && (p.stato === "scarica" || p.stato === "accettato")) { if (p.stato === "scarica" && inCorso > 0) inCorso--; p.stato = p.interrotto ? "interrotto" : "errore"; if (st.scaricati > 0) st.scaricati--; } registro(p && p.interrotto ? "interrotto lo scaricamento di «" + p.nome + "»" : "errore: " + d.testo); }
            else if (tipo === "negata") { if (p && p.stato === "attesa") p.stato = "rifiutato"; registro("negata a «" + d.nome + "»: " + d.perche); }
            if (tipo !== "avanzamento") aggiornaStato();
            disegna();
          }
        });
      } catch (e) { $("scadenza").textContent = "Non riesco a mettermi in ascolto: " + e.message; }
      // revoca: conferma col pieno rosso; chi sta scaricando si ferma subito
      $("revoca").onclick = () => { const d = $("conferma"); if (d.showModal) d.showModal(); else if (confirm("Revocare il link?")) revoca(); };
      $("confermaNo").onclick = () => $("conferma").close();
      $("confermaSi").onclick = () => { $("conferma").close(); revoca(); };
      const revoca = () => { st.revocata = true; if (attiva) attiva.chiudi(); registro("revocato"); aggiornaStato(); $("revoca").disabled = true; };
      window.addEventListener("beforeunload", e => { if (!valida() || inCorso > 0) { e.preventDefault(); e.returnValue = ""; } });
    });
  }

  if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
  // dentro Thule: «Apri con Thule» (thule://ricevi) arriva come messaggio dal ponte, gia' controllato da Thule; qui si ricontrolla
  if (thule) thule.addEventListener("message", ev => {
    const m = ev.data || {};
    if (m.cmd !== "ricevi" || typeof m.link !== "string") return;
    const i = m.link.indexOf("#v1."); if (i < 0) return;
    try { C.leggiLink(m.link.slice(i)); } catch (e) { return; }
    // se qui si sta gia' condividendo, la parte di chi manda resta visibile: ricevere si aggiunge sotto
    if ($("condivisione").hidden) $("manda").hidden = true;
    ricevi(m.link.slice(i));
  });
  if (location.hash.startsWith("#v1.")) ricevi(location.hash); else manda();
  avvisaThule("pronta", {});
})();
