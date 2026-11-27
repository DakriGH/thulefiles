// app.js — la pagina di ThuleFiles: MANDARE (senza link) e RICEVERE (link con #v1.…). Il trasferimento e' condividi.js.
// In Thule la stessa pagina gira in WebView2: se c'e' window.chrome.webview, le richieste diventano anche notifiche di Thule.
"use strict";
(function () {
  const C = window.ThuleCondividi, $ = id => document.getElementById(id);
  const thule = window.chrome && window.chrome.webview;
  const avvisaThule = (ev, dati) => { try { if (thule) thule.postMessage(Object.assign({ ev }, dati || {})); } catch (e) {} };
  const misura = b => b < 1048576 ? (b / 1024).toFixed(1).replace(".", ",") + " KB" : b < 1073741824 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : (b / 1073741824).toFixed(2).replace(".", ",") + " GB";
  const ora = () => new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const browser = ua => {
    if (!ua) return "sconosciuto";
    const b = ua.includes("Edg/") ? "Edge" : ua.includes("OPR/") ? "Opera" : ua.includes("Firefox/") ? "Firefox" : ua.includes("Chrome/") ? "Chrome" : ua.includes("Safari/") ? "Safari" : "un browser";
    const s = ua.includes("Windows") ? "Windows" : ua.includes("Android") ? "Android" : (ua.includes("iPhone") || ua.includes("iPad")) ? "iOS" : ua.includes("Mac OS") ? "macOS" : ua.includes("Linux") ? "Linux" : "";
    return b + (s ? " su " + s : "");
  };
  const quando = t => {
    const d = new Date(t), h = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? "oggi alle " + h : "il " + d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" }) + " alle " + h;
  };
  const testo = (el, t, classe) => { el.textContent = t; el.className = classe || ""; };
  function segmenti(id) { const s = $(id); s.addEventListener("click", e => { if (e.target.tagName !== "BUTTON") return; s.querySelectorAll("button").forEach(b => b.classList.toggle("scelto", b === e.target)); }); return () => Number(s.querySelector(".scelto").dataset.v); }

  // ================= RICEVERE
  async function ricevi(link) {
    $("ricevi").hidden = false;
    history.replaceState(null, "", location.pathname);      // il segreto esce dall'indirizzo (cronologia, schermo condiviso)
    try { C.leggiLink(link); } catch (e) { testo($("statoRicevi"), "Il link non è valido.", "errore"); $("chiedi").disabled = true; return; }
    $("chiedi").addEventListener("click", async () => {
      const nome = $("nome").value.trim();
      if (!nome) { testo($("statoRicevi"), "Scrivi il tuo nome: chi manda decide se accettare.", "attesa"); $("nome").focus(); return; }
      $("chiedi").disabled = true; $("nome").disabled = true;
      let scrittore = null, totale = 0;
      const esito = await C.Ricevente({
        link, nome,
        stato: (t, tipo) => testo($("statoRicevi"), t, tipo === "attesa" ? "attesa" : "tenue"),
        manifesto: m => new Promise(ok => {
          $("fileRicevuto").hidden = false; totale = m.misura;
          $("nomeFile").textContent = m.nome; $("misuraFile").textContent = misura(m.misura); $("shaAtteso").textContent = m.sha256;
          testo($("statoRicevi"), "Accettato. Scegli dove salvare il file.", "ok");
          $("salva").onclick = async () => { $("salva").disabled = true; try { scrittore = await apriScrittore(m); ok(scrittore); } catch (e) { $("salva").disabled = false; if (e && e.name !== "AbortError") testo($("statoRicevi"), "Salvataggio non disponibile: " + e.message, "errore"); } };
        }),
        avanzamento: (fatti, tot) => { $("avanzamento").style.width = (fatti * 100 / tot).toFixed(1) + "%"; }
      });
      const motivi = { rifiutato: "Chi manda ha rifiutato la richiesta.", scaduto: "Il link è scaduto.", revocato: "Chi manda ha revocato il link.", esaurito: "Il file è già stato scaricato il numero massimo di volte.",
        manomesso: "Il file è arrivato modificato: scaricamento fermato e scartato.", "non-raggiungibile": "Chi manda non è raggiungibile: la sua pagina (o Thule) dev'essere aperta, e il link giusto.",
        segreto: "Il link non è giusto.", annullato: "Annullato." };
      if (esito.ok) { testo($("esito"), "✓  Ricevuto e verificato: l'impronta SHA-256 coincide.", "ok"); testo($("statoRicevi"), "Fatto.", "ok"); }
      else { testo($("esito"), "", ""); testo($("statoRicevi"), motivi[esito.perche] || ("Non riuscito: " + esito.perche), "errore"); }
    });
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
    const scegli = f => { file = f; $("scelto").textContent = f ? f.name + " · " + misura(f.size) : "nessuno"; $("crea").disabled = !f; };
    $("file").addEventListener("change", e => scegli(e.target.files[0] || null));
    document.addEventListener("dragover", e => { e.preventDefault(); document.body.classList.add("trascina"); });
    document.addEventListener("dragleave", () => document.body.classList.remove("trascina"));
    document.addEventListener("drop", e => { e.preventDefault(); document.body.classList.remove("trascina"); if (!attiva && e.dataTransfer.files[0]) scegli(e.dataTransfer.files[0]); });
    const registro = t => { const li = document.createElement("li"); li.textContent = ora() + "  " + t; $("registro").prepend(li); };

    // un link ricevuto, incollato qui (dentro Thule non c'e' la barra degli indirizzi): si apre in modo ricevi, senza mandarlo a nessuno
    $("apriLink").addEventListener("click", () => {
      const t = $("linkIncollato").value.trim(), i = t.indexOf("#v1.");
      try { C.leggiLink(i >= 0 ? t.slice(i) : t); } catch (e) { $("linkIncollato").value = ""; $("linkIncollato").placeholder = "non è un link di ThuleFiles"; return; }
      $("manda").hidden = true; ricevi(i >= 0 ? t.slice(i) : "#" + t);
    });
    $("crea").addEventListener("click", async () => {
      if (!file || attiva) return;
      $("incolla").hidden = true;
      $("crea").disabled = true; $("file").disabled = true;
      const st = { scade: Date.now() + durata() * 1000, max: massimo(), scaricati: 0, revocata: false };
      // l'impronta SHA-256 del file, a pezzi (anche per file enormi)
      const sha = new C.Sha256(), P = 8 * 1048576;
      for (let a = 0; a < file.size; a += P) { sha.aggiungi(new Uint8Array(await file.slice(a, a + P).arrayBuffer())); testo($("crea"), "Impronta " + Math.round(a * 100 / file.size) + " %"); }
      const h = sha.fine(), id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32));
      const link = C.faiLink(location.origin + location.pathname, id, segreto);
      $("condivisione").hidden = false; $("link").textContent = link; $("shaManda").textContent = h; testo($("crea"), "Link creato");
      registro("condiviso " + file.name + " (" + misura(file.size) + ")");
      const valida = () => st.revocata ? "revocato" : Date.now() > st.scade ? "scaduto" : (st.max > 0 && st.scaricati >= st.max) ? "esaurito" : null;
      const aggiornaStato = () => testo($("statoManda"), valida() ? "Link non più attivo: " + valida() : "In attesa di richieste · scade " + quando(st.scade) + " · " + st.scaricati + "/" + st.max + " scaricamenti", "tenue");
      setInterval(aggiornaStato, 10000);
      try {
        attiva = await C.Mittente({
          id, segreto, nome: file.name, misura: file.size, sha256: h,
          leggi: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()),
          valida,
          chiedi: d => new Promise(ok => {
            const box = document.createElement("div"); box.className = "richiesta";
            const t = document.createElement("strong"); t.textContent = "Richiesta di scaricamento"; box.appendChild(t);
            const dl = document.createElement("dl");
            [["Nome", d.nome], ["IP", d.ip], ["Browser", browser(d.browser)]].forEach(([k, v]) => { const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); dd.textContent = v; if (k === "IP") dd.className = "mono"; dl.append(dt, dd); });
            box.appendChild(dl);
            const az = document.createElement("div"); az.className = "azioni";
            const no = document.createElement("button"); no.type = "button"; no.textContent = "Rifiuta";
            const si = document.createElement("button"); si.type = "button"; si.className = "primario"; si.textContent = "Accetta";
            az.append(no, si); box.appendChild(az); $("richieste").appendChild(box);
            const fine = v => { box.remove(); clearTimeout(timer); if (v) st.scaricati++; registro((v ? "accettata" : "rifiutata") + " la richiesta di «" + d.nome + "» (" + d.ip + ")"); aggiornaStato(); ok(v); };
            si.onclick = () => fine(true); no.onclick = () => fine(false);
            const timer = setTimeout(() => fine(false), 5 * 60 * 1000);
            avvisaThule("richiesta", { nome: d.nome, ip: d.ip, file: file.name });
          }),
          evento: (tipo, d) => {
            if (tipo === "finito") { registro((d.ok ? "scaricato e verificato da «" : "scaricamento non verificato da «") + d.nome + "»"); avvisaThule("finito", { nome: d.nome, ok: d.ok }); aggiornaStato(); }
            else if (tipo === "negata") registro("negata a «" + d.nome + "»: " + d.perche);
            else if (tipo === "avanzamento") testo($("statoManda"), "Invio " + Math.round(d.fatti * 100 / d.totale) + " %", "tenue");
            else if (tipo === "errore") registro("errore: " + d.testo);
          }
        });
        aggiornaStato();
      } catch (e) { testo($("statoManda"), "Non riesco a mettermi in ascolto: " + e.message, "errore"); }
      $("copia").onclick = async () => { try { await navigator.clipboard.writeText(link); testo($("copia"), "Copiato"); setTimeout(() => testo($("copia"), "Copia"), 1500); } catch (e) {} };
      $("revoca").onclick = () => { st.revocata = true; if (attiva) attiva.chiudi(); registro("revocato"); aggiornaStato(); $("revoca").disabled = true; };
      window.addEventListener("beforeunload", e => { if (!valida()) { e.preventDefault(); e.returnValue = ""; } });
    });
  }

  if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (location.hash.startsWith("#v1.")) ricevi(location.hash); else manda();
})();
