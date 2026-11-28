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
    "check": '<path d="M5 12l5 5l10 -10" />',
    "eye": '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" /><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />',
    "pencil": '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" /><path d="M13.5 6.5l4 4" />',
    "ban": '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M5.7 5.7l12.6 12.6" />',
    "settings": '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z" /><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />',
    "device-desktop": '<path d="M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10z" /><path d="M7 20h10" /><path d="M9 16v4" /><path d="M15 16v4" />',
    "lock": '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z" /><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0" /><path d="M8 11v-4a4 4 0 1 1 8 0v4" />', "x": '<path d="M18 6l-12 12" /><path d="M6 6l12 12" />',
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
  // segmenti: la pillola scorre sotto la voce scelta (--n voci, --i la scelta)
  function segmenti(id) {
    const s = $(id), voci = Array.from(s.querySelectorAll("button"));
    const metti = b => { voci.forEach(v => v.setAttribute("aria-pressed", v === b ? "true" : "false")); s.style.setProperty("--i", voci.indexOf(b)); };
    s.style.setProperty("--n", voci.length); metti(voci.find(v => v.getAttribute("aria-pressed") === "true") || voci[0]);
    s.addEventListener("click", e => { const b = e.target.closest("button"); if (b && !s.classList.contains("fermo")) metti(b); });
    return () => Number(voci.find(v => v.getAttribute("aria-pressed") === "true").dataset.v);
  }

  // i passi in cima (1 · 2 · 3) e le viste che entrano sfumando dal basso (con «riduci animazioni» niente movimento)
  const passo = (id, n) => $(id) && Array.from($(id).children).forEach((li, i) => { li.className = i + 1 < n ? "fatto" : i + 1 === n ? "ora" : ""; li.querySelector(".n").textContent = i + 1 < n ? "✓" : String(i + 1); });
  const flusso = (id, stato) => { const f = $(id); if (stato === "via") { if (f.hidden) mostra(f); f.classList.remove("rotta"); } else if (stato === "rotta") f.classList.add("rotta"); else f.hidden = true; };
  const mostra = e => { e.hidden = false; e.classList.remove("entra"); void e.offsetWidth; e.classList.add("entra"); };

  // ================= RICEVERE
  // il pallino in cima: ogni 8 s la pagina chiede al PC di chi manda «ci sei?» (condividi.js, Presenza)
  const quando = t => {
    const d = new Date(t), h = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === new Date().toDateString()) return "oggi alle " + h;
    if (d.toDateString() === new Date(Date.now() - 86400000).toDateString()) return "ieri alle " + h;
    return d.toLocaleDateString("it-IT", { day: "numeric", month: "long" }) + " alle " + h;
  };
  const daQuanto = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "da meno di un minuto" : m < 60 ? "da " + m + " min" : m < 1440 ? "da " + Math.round(m / 60) + " h" : "da " + Math.round(m / 1440) + " giorni"; };
  const presenza = (tipo, testo, sotto) => {
    const p = $("presenza"); if (!p.classList.contains(tipo)) { p.className = "presenza " + tipo; p.classList.add("cambia"); }
    $("presenzaTesto").textContent = testo; $("presenzaSotto").textContent = sotto || ""; $("presenzaSotto").hidden = !sotto;
  };
  // la miniatura di un file: l'anteprima (JPEG piccolo, solo data URL) o il tipo scritto in un riquadro
  const miniatura = (src, nome) => {
    if (typeof src === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src) && src.length < 40000) { const i = el("img", "mini"); i.src = src; i.alt = ""; return i; }
    const m = /\.([A-Za-z0-9]{1,5})$/.exec(nome || ""); return el("span", "mini tipo", m ? m[1].toUpperCase() : "FILE");
  };
  // la miniatura che chi manda prepara: immagini e video, lato lungo 96 px, JPEG; tutto locale
  async function faiMiniatura(file) {
    try {
      let sorgente, w, h;
      if (/^image\//.test(file.type)) { sorgente = await createImageBitmap(file); w = sorgente.width; h = sorgente.height; }
      else if (/^video\//.test(file.type)) {
        const v = document.createElement("video"), u = URL.createObjectURL(file); v.muted = true; v.preload = "metadata"; v.src = u;
        await new Promise((ok, ko) => { v.onloadeddata = ok; v.onerror = ko; setTimeout(ko, 4000); });
        v.currentTime = Math.min(1, (v.duration || 2) / 2); await new Promise((ok, ko) => { v.onseeked = ok; setTimeout(ko, 4000); });
        sorgente = v; w = v.videoWidth; h = v.videoHeight; setTimeout(() => URL.revokeObjectURL(u), 1000);
      } else return null;
      const k = 96 / Math.max(w, h), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      c.getContext("2d").drawImage(sorgente, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", 0.72); return d.length < 40000 ? d : null;
    } catch (e) { return null; }
  }
  const LINK_NO = { scaduto: "scaduto", revocato: "revocato dal mittente", esaurito: "esaurito: download massimi raggiunti" };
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
    let L; try { L = C.leggiLink(link); } catch (e) { stato("errore", "Link non valido o incompleto."); $("chiedi").disabled = true; $("presenza").hidden = true; return; }
    // chi ha Thule puo' ricevere li': il link passa a Thule (thule://ricevi#v1.…), che apre ThuleFiles; si scarica solo premendo il tasto
    if (!thule) { $("conThule").hidden = false; $("conThule").onclick = () => { location.href = "thule://ricevi" + link.slice(link.indexOf("#v1.")); }; }

    // ---- presenza: acceso / spento (con l'ultima volta che QUESTO browser l'ha visto acceso) / senza rete / link non piu' valido
    const chiaveVisto = "tf-visto-" + L.id;
    const visto = () => { try { return Number(localStorage.getItem(chiaveVisto)) || 0; } catch (e) { return 0; } };
    let acceso = null, linkNo = null, avviato = false; const aspettaAcceso = [];
    C.Presenza(link, s => {
      acceso = s.acceso;
      if (s.acceso) {
        try { localStorage.setItem(chiaveVisto, String(Date.now())); } catch (e) {}
        linkNo = s.no;
        if (s.no) { presenza("chiuso", "Link " + (LINK_NO[s.no] || "non valido"), "Chiedi un nuovo link al mittente."); if (!avviato) $("chiedi").disabled = true; }
        else presenza("acceso", "Mittente online", "connesso " + daQuanto(s.da));
        while (aspettaAcceso.length) aspettaAcceso.shift()();
      } else if (!s.rete) presenza("offline", "Sei offline", "Nuovo tentativo automatico.");
      else { const v = visto(); presenza("spento", "Mittente offline", (v ? "Ultima volta online " + quando(v) + ". " : "") + "Il download parte appena torna online."); }
    }).catch(() => presenza("spento", "Stato del mittente non disponibile", ""));
    const quandoAcceso = () => acceso && !linkNo ? Promise.resolve() : new Promise(r => aspettaAcceso.push(r));

    const parti = async () => {
      const nome = $("nome").value.trim();
      if (!nome) { stato("errore", "Inserisci il tuo nome."); $("nome").focus(); $("chiedi").addEventListener("click", parti, { once: true }); return; }
      avviato = true;
      $("rigaNome").hidden = true; $("conThule").hidden = true;
      const sessione = C.b64(C.casuale(12));      // la stessa pagina che si ricollega non conta come un altro scaricamento
      const ricevuti = {}, scelti = new Set(), finiti = new Set();
      const coda = [], attese = []; let elenco = null, cartella = null;
      const riga = i => $("elencoFile").children[i];
      const totale = () => {
        if (!elenco) return;
        const tot = Array.from(scelti).reduce((s, i) => s + elenco.files[i].misura, 0), ok = Array.from(scelti).reduce((s, i) => s + Math.min(elenco.files[i].misura, ricevuti[i] || 0), 0);
        $("totaleRicevi").hidden = scelti.size < 2; $("barraTutti").style.width = (tot ? ok * 100 / tot : 0).toFixed(1) + "%";
        $("testoTutti").textContent = finiti.size + " di " + scelti.size + " file · " + Math.floor(tot ? ok * 100 / tot : 0) + " %";
      };
      const statoFile = (i, testo, classe) => { const r = riga(i); if (!r) return; const s = r.querySelector(".stato-file"); s.textContent = testo; s.className = "stato-file " + (classe || ""); };
      const tasto = i => riga(i) && riga(i).querySelector("button");
      const metti = async (i, perTutti) => {
        try {
          const f = elenco.files[i];
          const scr = perTutti && cartella ? await scrittoreInCartella(cartella, f) : await apriScrittore(f);
          coda.push({ indice: i, scrittore: scr }); statoFile(i, "in coda", "tenue"); scelti.add(i); totale();
          const r = riga(i); if (r) { r.classList.remove("errore"); tasto(i).disabled = true; tasto(i).textContent = "Scarica"; }
          while (attese.length && coda.length) attese.shift()(coda.shift());
        } catch (e) { if (e && e.name !== "AbortError") stato("errore", "Salvataggio non riuscito: " + e.message); }
      };
      const disegnaElenco = m => {
        const tot = m.files.reduce((s, x) => s + x.misura, 0);
        $("sommarioFile").textContent = (m.files.length === 1 ? "1 file" : m.files.length + " file") + " · " + misura(tot); mostra($("testaElenco"));
        const box = $("elencoFile"); mostra(box); box.textContent = "";
        m.files.forEach((f, i) => {
          const r = el("div", "file-riga"), b = el("button", "tasto piccolo", "Scarica"); b.type = "button";
          const bar = el("div", "barra"); bar.appendChild(el("div"));
          r.append(miniatura(f.anteprima, f.nome), el("span", "nome", f.nome), el("span", "num tenue", misura(f.misura)), el("span", "stato-file tenue", "pronto"), b, bar); r.style.animationDelay = (i * 40) + "ms";
          r.title = f.nome + "\nDoppio clic per scaricare\nSHA-256 " + f.sha256; b.onclick = () => metti(i, false); box.appendChild(r);
          r.addEventListener("dblclick", ev => { if (!ev.target.closest("button") && !b.disabled && b.style.visibility !== "hidden") metti(i, false); });
        });
        $("tutti").hidden = m.files.length < 2;
        $("tutti").onclick = async () => {
          if (window.showDirectoryPicker) { try { cartella = await window.showDirectoryPicker({ mode: "readwrite" }); } catch (e) { if (e && e.name === "AbortError") return; } }
          $("tutti").disabled = true;
          for (let i = 0; i < m.files.length; i++) if (!tasto(i).disabled && !finiti.has(i)) await metti(i, true);
        };
      };
      // dopo una caduta: i file finiti restano; quello a meta' torna in coda da solo (con la cartella) o col suo tasto «Riprendi»
      const rimetti = async () => {
        for (let i = 0; elenco && i < elenco.files.length; i++) {
          if (!scelti.has(i) || finiti.has(i) || coda.some(c => c.indice === i)) continue;
          ricevuti[i] = 0;
          if (cartella) await metti(i, true);
          else { const b = tasto(i); b.disabled = false; b.textContent = "Riprendi"; b.style.visibility = ""; statoFile(i, "interrotto", "errore"); }
        }
        totale();
      };

      let t0 = 0, cadute = 0;
      for (;;) {
        if (!(acceso && !linkNo) && !linkNo) {
          stato("attesa", acceso === false ? "In attesa che il mittente torni online. Lascia aperta la pagina." : "Verifica del mittente…");
          await quandoAcceso();
        }
        if (linkNo) { stato("errore", "Link " + (LINK_NO[linkNo] || "non valido") + ". Chiedine uno nuovo al mittente."); return; }
        const esito = await C.Ricevente({
          link, nome, sessione,
          stato: (t, tipo) => { if (tipo === "attesa") stato("attesa", "In attesa di conferma dal mittente…"); else if (!t.startsWith("Scarico")) stato("attesa", elenco ? "Riconnessione…" : "Connessione…"); },
          elenco: m => {
            const uguale = elenco && elenco.files.length === m.files.length && elenco.files.every((f, i) => f.sha256 === m.files[i].sha256);
            elenco = m;
            if (!uguale) disegnaElenco(m);
            if (coda.length || attese.length) stato("attesa", "Riconnesso, ripresa del download.");
            else stato("ok", m.files.length > 1 ? "Pronto. Scegli i file o «Scarica tutto»." : "Pronto. Scegli dove salvarlo.");
          },
          // il prossimo file da scaricare; quando la coda e' vuota e non si aspetta altro, si chiude
          prossimoFile: () => new Promise(ok => {
            if (coda.length) return ok(coda.shift());
            const restano = elenco && elenco.files.some((f, i) => !finiti.has(i) && !tasto(i).disabled);
            if (!restano) return ok(null);
            attese.push(ok);
          }),
          avanzamento: (fatti, tot, f, i) => {
            if (fatti <= 16) t0 = Date.now();
            const pc = fatti * 100 / tot, s = (Date.now() - t0) / 1000, byte = Math.min(f.misura, fatti * (elenco.pezzo || 65536));
            statoFile(i, Math.floor(pc) + " %" + (s > 0.5 ? " · " + velocita(byte / s) : ""), "");
            const r = riga(i); if (r) { const b = r.querySelector(".barra"); b.classList.add("attiva"); b.firstChild.style.width = pc.toFixed(1) + "%"; }
            ricevuti[i] = byte; totale(); $("totaleRicevi").querySelector(".barra").classList.add("attiva"); flusso("flussoRicevi", "via");
            stato("attesa", "Download di «" + f.nome + "»…");
          },
          esitoFile: (i, ok, sha, perche) => {
            const r = riga(i); if (r) r.querySelector(".barra").classList.remove("attiva");
            if (perche === "caduto") return;        // se ne occupa rimetti()
            statoFile(i, ok ? "✓ verificato" : perche === "manomesso" ? "✕ corrotto, scartato" : "✕ errore", ok ? "ok" : "errore");
            if (r) { r.classList.add(ok ? "finito" : "errore"); if (ok) tasto(i).style.visibility = "hidden"; }
            if (ok) { finiti.add(i); ricevuti[i] = elenco.files[i].misura; totale(); }
          }
        });
        document.querySelectorAll(".barra.attiva").forEach(b => b.classList.remove("attiva"));
        flusso("flussoRicevi", ["caduto", "non-raggiungibile"].includes(esito.perche) && !$("flussoRicevi").hidden ? "rotta" : "via-no");
        if (esito.ok) { stato("ok", "Completato. Integrità verificata (SHA-256)."); $("statoSegno").classList.add("pop"); $("tutti").hidden = true; return; }
        // collegamento caduto, o PC di chi manda sparito: si riprova da soli. Acceso ma irraggiungibile per 3 volte: e' la rete
        const ripetibile = ["caduto", "non-raggiungibile"].includes(esito.perche) || /broker|segnalazione|collegamento/.test(esito.perche);
        if (ripetibile) {
          cadute++;
          if (esito.perche === "non-raggiungibile" && acceso && cadute >= 3) {
            stato("errore", "Connessione diretta bloccata dalla rete (frequente su reti aziendali o mobili). Prova da un'altra rete.", { testo: "Riprova", fai: () => location.reload() });
            return;
          }
          await rimetti();
          stato("attesa", elenco ? "Connessione persa. I file completati sono salvi, ripresa automatica…" : "Nessuna risposta, nuovo tentativo…");
          await new Promise(r => setTimeout(r, 3000));
          continue;
        }
        const riprova = { testo: "Riprova", fai: () => location.reload() };
        const errori = {
          rifiutato: ["Il mittente ha rifiutato la richiesta."],
          scaduto: ["Link scaduto. Chiedine uno nuovo al mittente."], revocato: ["Link revocato dal mittente."],
          esaurito: ["Download massimi raggiunti. Chiedi un nuovo link."],
          manomesso: ["Un file non ha superato la verifica di integrità ed è stato scartato.", riprova],
          interrotto: ["Download interrotto dal mittente.", riprova],
          segreto: ["Link non valido."], annullato: ["Nessun file selezionato.", riprova] };
        const e = errori[esito.perche] || ["Errore: " + esito.perche + ".", riprova];
        stato("errore", e[0], e[1]);
        return;
      }
    };
    $("chiedi").addEventListener("click", parti, { once: true });
    $("nome").addEventListener("keydown", e => { if (e.key === "Enter") $("chiedi").click(); });
    $("nome").focus();
  }

  // tutti i file in una cartella scelta una volta (Chromium); altrove ogni file si salva da se'
  async function scrittoreInCartella(dir, f) {
    const parti = f.nome.split("/").map(p => p.replace(/[\\:*?"<>|]/g, "_").replace(/^\.+$/, "_")).filter(Boolean);
    let d = dir; for (const p of parti.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const h = await d.getFileHandle(parti[parti.length - 1] || "file", { create: true }), w = await h.createWritable();
    return { scrivi: u => w.write(u), chiudi: () => w.close(), annulla: () => w.abort() };
  }

  // dove scrivere il file ricevuto, senza tenerlo in memoria: 1) scrittura diretta su disco (Chromium), 2) il nostro service worker
  // che fa da flusso di scaricamento, 3) solo per file piccoli, in memoria
  // il tipo MIME dall'estensione: la finestra «Salva» e il salvataggio di riserva tengono cosi' l'estensione originale
  const TIPI = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", heic: "image/heic", svg: "image/svg+xml", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", pdf: "application/pdf", zip: "application/zip", txt: "text/plain", json: "application/json", psd: "image/vnd.adobe.photoshop" };
  const tipoDi = nome => TIPI[((/\.([A-Za-z0-9]{1,10})$/.exec(nome) || [])[1] || "").toLowerCase()] || "application/octet-stream";
  async function apriScrittore(m) {
    if (window.showSaveFilePicker) {
      const nome = m.nome.split("/").pop(), est = (/\.([A-Za-z0-9]{1,10})$/.exec(nome) || [])[1];
      const h = await window.showSaveFilePicker(est ? { suggestedName: nome, types: [{ description: est.toUpperCase(), accept: { [tipoDi(nome)]: ["." + est] } }] } : { suggestedName: nome });
      const w = await h.createWritable();
      return { scrivi: u => w.write(u), chiudi: () => w.close(), annulla: () => w.abort() };
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      const canale = new MessageChannel(), id = C.b64(C.casuale(12));
      await new Promise(ok => { canale.port1.onmessage = e => { if (e.data === "pronto") ok(); }; navigator.serviceWorker.controller.postMessage({ tipo: "nuovo", id, nome: m.nome.split("/").pop(), misura: m.misura }, [canale.port2]); });
      const f = document.createElement("iframe"); f.hidden = true; f.src = "scarica/" + id; document.body.appendChild(f);
      return { scrivi: async u => canale.port1.postMessage(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), chiudi: async () => canale.port1.postMessage("fine"), annulla: async () => canale.port1.postMessage("annulla") };
    }
    if (m.misura > 500 * 1048576) throw new Error("questo browser non sa salvare file così grandi: prova con Chrome o Edge");
    const pezzi = [];
    return { scrivi: async u => pezzi.push(u.slice()), chiudi: async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(pezzi, { type: tipoDi(m.nome) })); a.download = m.nome.split("/").pop(); a.click(); }, annulla: async () => { pezzi.length = 0; } };
  }

  // ================= MANDARE
  // Le condivisioni si RICORDANO (IndexedDB, solo su questo PC): chiave, scadenza, conteggi e il riferimento ai file su disco
  // (FileSystemFileHandle), mai una copia. Riaprendo ThuleFiles ripartono da sole; se il browser vuole il permesso di rileggere
  // i file, basta un clic su «Riprendi». Revocate, scadute o esaurite si cancellano.
  const Archivio = (() => {
    let db = null;
    const apri = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open("thulefiles", 1); r.onupgradeneeded = () => r.result.createObjectStore("condivisioni", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
    const fai = async (modo, f) => { const d = await apri(); return new Promise((ok, ko) => { const tx = d.transaction("condivisioni", modo); const r = f(tx.objectStore("condivisioni")); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => ko(tx.error); }); };
    return {
      tutte: () => fai("readonly", s => s.getAll()).catch(() => []),
      metti: c => fai("readwrite", s => s.put(c)).catch(() => {}),
      togli: id => fai("readwrite", s => s.delete(id)).catch(() => {})
    };
  })();
  const chiusa = c => c.revocata ? "revocato" : Date.now() > c.scade ? "scaduto" : (c.max > 0 && c.scaricati >= c.max) ? "esaurito" : null;
  const tutteLeCondivisioni = new Map();     // id -> { c, attiva, inCorso() }
  const avvisaAttive = () => {
    let n = 0, salvate = 0; for (const x of tutteLeCondivisioni.values()) { if (!chiusa(x.c) || x.inCorso() > 0) n++; if (!chiusa(x.c)) salvate++; }
    avvisaThule("attive", { n, salvate });
    $("testaCondivisioni").hidden = tutteLeCondivisioni.size === 0;
    $("sommarioCondivisioni").textContent = n === 1 ? "1 link attivo" : n + " link attivi";
  };

  function manda() {
    $("manda").hidden = false;
    const durata = () => Number($("durata").value), massimo = () => Number($("massimo").value);
    let files = [];
    const preparando = () => !$("prepara").hidden;
    // «Chiedi prima di mandare»: spento di default (chi ha il link scarica subito); con scadenza «Mai» si accende da solo
    $("durata").addEventListener("change", () => { if (durata() === 0) $("chiediPrima").checked = true; });
    $("incolla").hidden = !thule;      // nel browser un link si apre dalla barra degli indirizzi; in Thule si incolla qui
    const disegnaScelti = () => {
      const box = $("scelti"); box.textContent = "";
      files.forEach((f, i) => {
        const r = el("div", "file-riga"), x = el("button", "tasto piatto icona", null); x.type = "button"; x.title = "Togli"; x.innerHTML = svg("x"); x.querySelector("svg").setAttribute("width", "16");
        x.onclick = () => { files.splice(i, 1); disegnaScelti(); };
        r.append(miniatura(f._mini, f.name), el("span", "nome", f.name), el("span", "num tenue", misura(f.size)), el("span", ""), x); r.title = f.name; box.appendChild(r);
      });
      $("testaScelti").hidden = !files.length; $("sommarioScelti").textContent = files.length + " file · " + misura(files.reduce((s, x) => s + x.size, 0));
      $("rilascio").hidden = files.length > 0; $("scelti").hidden = !files.length; $("aggiungi").hidden = !files.length; $("crea").disabled = !files.length;
    };
    $("togliTutti").addEventListener("click", () => { files = []; disegnaScelti(); });
    // ogni File puo' portare la sua «maniglia» (FileSystemFileHandle): e' quella che permette di riprendere dopo un riavvio
    const aggiungi = lista => {
      const nuovi = []; for (const f of lista) if (!files.some(g => g.name === f.name && g.size === f.size)) { files.push(f); nuovi.push(f); }
      disegnaScelti();
      (async () => { for (const f of nuovi.slice(0, 40)) { const m = await faiMiniatura(f); if (m) { f._mini = m; disegnaScelti(); } } })();
    };
    const daManiglie = async maniglie => {
      const presi = [];
      const leggi = async (h, cammino) => {
        if (h.kind === "file") { const f = await h.getFile(); const g = cammino ? new File([f], cammino + "/" + f.name, { type: f.type, lastModified: f.lastModified }) : f; g._maniglia = h; presi.push(g); return; }
        for await (const x of h.values()) await leggi(x, (cammino ? cammino + "/" : "") + h.name);
      };
      for (const h of maniglie) await leggi(h, "");
      aggiungi(presi);
    };
    // scegliere: Esplora file con le maniglie (Chrome, Edge, Thule); altrove il classico input
    const scegli = async () => {
      if (!preparando()) return;
      if (window.showOpenFilePicker) { try { await daManiglie(await window.showOpenFilePicker({ multiple: true })); } catch (e) { if (e && e.name !== "AbortError") $("file").click(); } return; }
      $("file").click();
    };
    ["rilascio", "aggiungi"].forEach(id => $(id).addEventListener("click", e => { if (window.showOpenFilePicker) { e.preventDefault(); scegli(); } }));
    $("file").addEventListener("change", e => { aggiungi(Array.from(e.target.files)); e.target.value = ""; });
    // trascinare file o cartelle OVUNQUE nella pagina: un velo grande dice dove rilasciarli; le cartelle si aprono e si prendono tutti i file
    const conFile = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
    document.addEventListener("dragover", e => { e.preventDefault(); if (!preparando() || !conFile(e)) { if (e.dataTransfer) e.dataTransfer.dropEffect = "none"; return; } e.dataTransfer.dropEffect = "copy"; document.body.classList.add("trascina"); $("veloRilascio").hidden = false; });
    const via = () => { document.body.classList.remove("trascina"); $("veloRilascio").hidden = true; };
    document.addEventListener("dragleave", e => { if (!e.relatedTarget) via(); });
    document.addEventListener("drop", async e => {
      e.preventDefault(); via(); if (!preparando() || !conFile(e)) return;
      const items = Array.from(e.dataTransfer.items || []).filter(i => i.kind === "file");
      // le maniglie vanno chieste subito, dentro l'evento
      const promesse = items.map(i => i.getAsFileSystemHandle ? i.getAsFileSystemHandle().catch(() => null) : null);
      const piatti = Array.from(e.dataTransfer.files), voci = items.map(i => i.webkitGetAsEntry && i.webkitGetAsEntry());
      const maniglie = (await Promise.all(promesse)).filter(Boolean);
      if (maniglie.length && maniglie.length === items.length) { await daManiglie(maniglie); return; }
      if (!voci.some(v => v && v.isDirectory)) { aggiungi(piatti); return; }
      const presi = [];
      const leggiVoce = async (v, cammino) => {
        if (v.isFile) { const f = await new Promise((ok, ko) => v.file(ok, ko)); presi.push(cammino ? new File([f], cammino + "/" + f.name, { type: f.type, lastModified: f.lastModified }) : f); return; }
        const lettore = v.createReader(); let pezzo;
        do { pezzo = await new Promise((ok, ko) => lettore.readEntries(ok, ko)); for (const x of pezzo) await leggiVoce(x, (cammino ? cammino + "/" : "") + v.name); } while (pezzo.length);
      };
      for (const v of voci) if (v) await leggiVoce(v, "");
      aggiungi(presi);
    });
    // Ctrl+V: i file copiati in Esplora risorse si incollano qui
    document.addEventListener("paste", e => { if (!preparando() || !e.clipboardData || !e.clipboardData.files.length) return; e.preventDefault(); aggiungi(Array.from(e.clipboardData.files)); });
    // doppio clic sulla lista: si apre Esplora file per aggiungerne altri; Invio o Spazio sulla zona di rilascio fanno come il clic
    $("scelti").addEventListener("dblclick", e => { if (!e.target.closest("button")) scegli(); });
    $("rilascio").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); scegli(); } });
    // un link ricevuto, incollato qui (dentro Thule non c'e' la barra degli indirizzi): si apre in modo ricevi
    $("apriLink").addEventListener("click", () => {
      const t = $("linkIncollato").value.trim(), i = t.indexOf("#v1.");
      try { C.leggiLink(i >= 0 ? t.slice(i) : t); } catch (e) { $("linkIncollato").value = ""; $("linkIncollato").placeholder = "Non è un link di ThuleFiles"; return; }
      $("manda").hidden = true; ricevi(i >= 0 ? t.slice(i) : "#" + t);
    });
    // «+ Un altro link»: si torna a scegliere i file; le condivisioni aperte continuano sotto
    const apriPrepara = () => {
      files = []; disegnaScelti(); $("crea").textContent = "Crea link";
      mostra($("prepara")); $("incolla").hidden = !thule; $("nuovo").hidden = true;
      $("prepara").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("nuovo").addEventListener("click", apriPrepara);

    $("crea").addEventListener("click", async () => {
      if (!files.length) return;
      $("crea").disabled = true;
      const chiedere = $("chiediPrima").checked;
      const totale = files.reduce((s, f) => s + f.size, 0), P = 8 * 1048576; let fatto = 0;
      const voci = [];
      for (const f of files) {
        const sha = new C.Sha256();
        for (let a = 0; a < f.size; a += P) { sha.aggiungi(new Uint8Array(await f.slice(a, a + P).arrayBuffer())); fatto += Math.min(P, f.size - a); $("crea").textContent = "Preparazione " + Math.round(fatto * 100 / Math.max(1, totale)) + " %"; }
        voci.push({ nome: f.name, misura: f.size, sha256: sha.fine(), ultima: f.lastModified, maniglia: f._maniglia || null, anteprima: f._mini || null, file: f });
      }
      const id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32));
      // il link porta sempre alla pagina pubblica: dentro Thule la pagina gira su https://thule.condividi/, che esiste solo li'
      const link = C.faiLink(location.origin === "https://thule.condividi" ? "https://dakrigh.github.io/thulefiles/" : location.origin + location.pathname, id, segreto);
      // «Mai»: va bene perché si puo' far chiedere ogni volta (si accende da solo), e la revoca resta sempre
      const c = { id, segreto, link, creata: Date.now(), durata: durata(), scade: durata() > 0 ? Date.now() + durata() * 1000 : Infinity, max: massimo(), scaricati: 0, revocata: false, chiedere, sessioni: [],
        files: voci.map(v => ({ nome: v.nome, misura: v.misura, sha256: v.sha256, ultima: v.ultima, maniglia: v.maniglia, anteprima: v.anteprima })) };
      $("prepara").hidden = true; $("incolla").hidden = true; $("nuovo").hidden = false;
      try { await navigator.clipboard.writeText(link); } catch (e) {}
      avvisaThule("link", { link });
      avviaCondivisione(c, voci.map(v => Object.assign({}, v, { leggi: async (a, b) => new Uint8Array(await v.file.slice(a, b).arrayBuffer()) })), false);
    });

    riprendiSalvate();
  }

  // ---- riprendere dopo un riavvio: le condivisioni ancora valide ripartono; i file si rileggono dal disco (cambiati: impronta di nuovo)
  async function riprendiSalvate() {
    const tutte = await Archivio.tutte();
    const valide = [];
    for (const c of tutte) { if (chiusa(c) || !c.files.some(f => f.maniglia)) await Archivio.togli(c.id); else if (!tutteLeCondivisioni.has(c.id)) valide.push(c); }
    if (!valide.length) return;
    const permesso = async (c, chiedi) => {
      for (const f of c.files) {
        if (!f.maniglia) continue;
        let p = "denied"; try { p = await f.maniglia.queryPermission({ mode: "read" }); if (p !== "granted" && chiedi) p = await f.maniglia.requestPermission({ mode: "read" }); } catch (e) {}
        if (p !== "granted") return false;
      }
      return true;
    };
    const aspettano = [];
    for (const c of valide) { if (await permesso(c, false)) await riapri(c); else aspettano.push(c); }
    if (!aspettano.length) return;
    const nf = aspettano.reduce((s, c) => s + c.files.filter(f => f.maniglia).length, 0);
    $("riprendiTesto").textContent = (aspettano.length === 1 ? "1 link fermo" : aspettano.length + " link fermi") + " dal riavvio (" + nf + " file). Serve il permesso di rileggere i file.";
    mostra($("riprendi"));
    avvisaThule("riprendere", { n: aspettano.length });
    $("riprendiTasto").onclick = async () => {
      $("riprendiTasto").disabled = true;
      const restano = [];
      for (const c of aspettano) { if (await permesso(c, true)) await riapri(c); else restano.push(c); }
      $("riprendiTasto").disabled = false;
      if (!restano.length) { $("riprendi").hidden = true; return; }
      aspettano.splice(0, aspettano.length, ...restano);
      $("riprendiTesto").textContent = "Permesso negato per " + (restano.length === 1 ? "1 link" : restano.length + " link") + ". Riprova e scegli «Consenti».";
    };
  }
  async function riapri(c) {
    const voci = []; let cambiate = false;
    for (const f of c.files) {
      if (!f.maniglia) continue;
      let file; try { file = await f.maniglia.getFile(); } catch (e) { continue; }     // spostato o cancellato: quel file non c'e' piu'
      if (file.size !== f.misura || file.lastModified !== f.ultima) {
        const sha = new C.Sha256(), P = 8 * 1048576;
        for (let a = 0; a < file.size; a += P) sha.aggiungi(new Uint8Array(await file.slice(a, a + P).arrayBuffer()));
        f.misura = file.size; f.ultima = file.lastModified; f.sha256 = sha.fine(); cambiate = true;
      }
      voci.push({ nome: f.nome, misura: f.misura, sha256: f.sha256, maniglia: f.maniglia, anteprima: f.anteprima || null, file, leggi: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()) });
    }
    if (!voci.length) { await Archivio.togli(c.id); return; }
    if (cambiate) await Archivio.metti(c);
    avviaCondivisione(c, voci, true);
  }

  // ---- una condivisione: la sua scheda (link + pannello), il Mittente, il salvataggio
  function avviaCondivisione(c, elenco, ripresa) {
    const carta = $("modelloCondivisione").content.firstElementChild.cloneNode(true);
    carta.querySelectorAll("[data-ico]").forEach(e => { e.innerHTML = svg(e.dataset.ico); });
    const q = n => carta.querySelector('[data-r="' + n + '"]');
    $("condivisioni").prepend(carta); mostra(carta);
    let attiva = null;
    const aperti = new Set(), inCorso = () => aperti.size;      // scaricamenti partiti e non finiti: chiudere la pagina li interromperebbe
    tutteLeCondivisioni.set(c.id, { c, inCorso });
    const salva = () => { if (!chiusa(c)) Archivio.metti(c); else Archivio.togli(c.id); };
    salva();
    let totale = elenco.reduce((s, f) => s + f.misura, 0);
    q("link").value = c.link;
    if (ripresa) q("titolo").textContent = "Ripreso dopo il riavvio · stesso link";
    const base = () => (elenco.length === 1 ? elenco[0].nome : elenco.length + " file") + " · " + misura(totale) + (c.chiedere ? " · con conferma" : "");
    q("riassunto").title = elenco.map(f => f.nome + "  SHA-256 " + f.sha256).join("\n");
    const senza = elenco.filter(f => !f.maniglia).length;
    if (senza) { q("nonRicorda").hidden = false; q("nonRicorda").textContent = senza === elenco.length ? "Questo browser non ritrova i file dopo un riavvio: chiudendo la pagina il link smette di funzionare." : senza + " file incollati non saranno disponibili dopo un riavvio."; }
    const registro = t => { q("registro").prepend(el("li", "", ora() + "  " + t)); };
    // la lista dei file del link. In «Modifica file»: una casella per file e le azioni sui selezionati (togliere, spostare in un link nuovo)
    const scelti = new Set();
    const disegnaFile = () => {
      const box = q("file"); box.textContent = "";
      for (const k of Array.from(scelti)) if (!elenco.some(f => f.sha256 + f.nome === k)) scelti.delete(k);
      elenco.forEach((f, i) => {
        const k = f.sha256 + f.nome, r = el("div", "file-riga" + (scelti.has(k) ? " scelta" : ""));
        const s = el("input", "casella"); s.type = "checkbox"; s.checked = scelti.has(k); s.title = "Seleziona"; s.setAttribute("aria-label", "Seleziona " + f.nome);
        s.onchange = () => { if (s.checked) scelti.add(k); else scelti.delete(k); disegnaFile(); };
        const x = el("button", "tasto piatto icona", null); x.type = "button"; x.title = "Togli dal link"; x.setAttribute("aria-label", "Togli " + f.nome); x.innerHTML = svg("x");
        x.disabled = elenco.length < 2 || !!chiusa(c);
        x.onclick = () => togli([k]);
        const vedi = el("button", "tasto piatto icona", null); vedi.type = "button"; vedi.title = "Apri il file in una scheda per vederlo"; vedi.setAttribute("aria-label", "Apri " + f.nome); vedi.innerHTML = svg("eye");
        vedi.hidden = !!thule || !f.file; vedi.onclick = () => { const u = URL.createObjectURL(f.file.type ? f.file : new Blob([f.file], { type: tipoDi(f.nome) })); window.open(u, "_blank", "noopener"); setTimeout(() => URL.revokeObjectURL(u), 60000); };
        r.append(s, miniatura(f.anteprima, f.nome), el("span", "nome", f.nome), el("span", "num tenue", misura(f.misura)), vedi, x); r.title = f.nome; box.appendChild(r);
      });
      const n = scelti.size, barra = q("azioniGruppo");
      barra.hidden = !carta.classList.contains("modifica") || !n;
      q("contoScelti").textContent = n === 1 ? "1 file selezionato" : n + " file selezionati";
      q("togliScelti").disabled = n >= elenco.length || !!chiusa(c);
      q("spostaScelti").disabled = !n || !!chiusa(c);
    };
    const togli = chiavi => {
      if (chiavi.length >= elenco.length) return;
      const via = elenco.filter(f => chiavi.includes(f.sha256 + f.nome));
      elenco = elenco.filter(f => !chiavi.includes(f.sha256 + f.nome)); c.files = c.files.filter(g => !chiavi.includes(g.sha256 + g.nome));
      chiavi.forEach(k => scelti.delete(k)); salva(); registro("tolti " + via.map(f => "«" + f.nome + "»").join(", ")); aggiorna();
    };
    q("togliScelti").onclick = () => togli(Array.from(scelti));
    // i selezionati vanno in un link nuovo, con le stesse impostazioni (poi si cambiano dalle sue Impostazioni)
    q("spostaScelti").onclick = async () => {
      const chiavi = Array.from(scelti), voci = elenco.filter(f => chiavi.includes(f.sha256 + f.nome)); if (!voci.length) return;
      const id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32));
      const link = C.faiLink(location.origin === "https://thule.condividi" ? "https://dakrigh.github.io/thulefiles/" : location.origin + location.pathname, id, segreto);
      const c2 = { id, segreto, link, creata: Date.now(), durata: c.durata, scade: c.scade, max: c.max, scaricati: 0, revocata: false, chiedere: c.chiedere, sessioni: [],
        files: voci.map(v => { const g = c.files.find(x => x.sha256 === v.sha256 && x.nome === v.nome) || {}; return { nome: v.nome, misura: v.misura, sha256: v.sha256, ultima: g.ultima, maniglia: v.maniglia || null, anteprima: v.anteprima || null }; }) };
      if (chiavi.length < elenco.length) togli(chiavi);
      try { await navigator.clipboard.writeText(link); } catch (e) {}
      avvisaThule("link", { link });
      avviaCondivisione(c2, voci.map(v => Object.assign({}, v)), false);
    };
    const aggiorna = () => { totale = elenco.reduce((s, f) => s + f.misura, 0); disegnaFile(); aggiornaStato(); };
    q("aggiungi").onclick = async () => {
      let presi = [];
      try {
        if (window.showOpenFilePicker) { for (const h of await window.showOpenFilePicker({ multiple: true })) { const f = await h.getFile(); f._maniglia = h; presi.push(f); } }
        else presi = await new Promise(ok => { const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.onchange = () => ok(Array.from(i.files)); i.click(); });
      } catch (e) { return; }
      const b = q("aggiungi"); b.disabled = true;
      for (const f of presi) {
        if (elenco.some(g => g.nome === f.name && g.misura === f.size)) continue;
        b.textContent = "Preparazione di «" + f.name + "»…";
        const sha = new C.Sha256(), P = 8 * 1048576; for (let a = 0; a < f.size; a += P) sha.aggiungi(new Uint8Array(await f.slice(a, a + P).arrayBuffer()));
        const v = { nome: f.name, misura: f.size, sha256: sha.fine(), ultima: f.lastModified, maniglia: f._maniglia || null, anteprima: await faiMiniatura(f) };
        c.files.push(Object.assign({}, v));
        elenco = elenco.concat([Object.assign({}, v, { file: f, leggi: async (a, z) => new Uint8Array(await f.slice(a, z).arrayBuffer()) })]);
        registro("aggiunto «" + f.name + "»");
      }
      b.disabled = false; b.textContent = "+ Aggiungi file a questo link"; salva(); aggiorna();
    };
    registro((ripresa ? "ripresi " : "condivisi ") + elenco.map(f => f.nome).join(", ") + " (" + misura(totale) + ")");
    const lampo = () => { q("copiaTesto").textContent = "✓ Copiato"; setTimeout(() => { q("copiaTesto").textContent = "Copia link"; }, 900); };
    q("copia").onclick = async () => { try { await navigator.clipboard.writeText(c.link); } catch (e) {} avvisaThule("link", { link: c.link }); lampo(); };

    const valida = () => chiusa(c);
    setTimeout(disegnaFile, 0);
    q("modifica").onclick = () => { const su = !carta.classList.contains("modifica"); carta.classList.toggle("modifica", su); q("modifica").setAttribute("aria-pressed", su); q("aggiungi").hidden = !su; disegnaFile(); };
    q("impostazioni").onclick = () => { const p = q("pannello"), su = p.hidden; p.hidden = !su; if (su) mostra(p); q("impostazioni").setAttribute("aria-expanded", su); };
    q("selScade").value = String(c.durata != null ? c.durata : isFinite(c.scade) ? 86400 : 0);
    q("selMax").value = String(c.max); q("selChiedi").checked = !!c.chiedere;
    const cambiate = cosa => { aggiornaStato.tolta = false; salva(); registro(cosa); aggiornaStato(); disegnaFile(); };
    q("selScade").onchange = () => { const v = Number(q("selScade").value); c.durata = v; c.scade = v ? Date.now() + v * 1000 : Infinity; if (!v) { c.chiedere = true; q("selChiedi").checked = true; } cambiate("scadenza: " + q("selScade").selectedOptions[0].textContent); };
    q("selMax").onchange = () => { c.max = Number(q("selMax").value); cambiate("download massimi: " + q("selMax").selectedOptions[0].textContent); };
    q("selChiedi").onchange = () => { c.chiedere = q("selChiedi").checked; cambiate(c.chiedere ? "ogni richiesta chiede conferma" : "si scarica senza conferma"); };
    const persone = new Map(), perReq = new Map();
    const persona = d => {
      const chiave = d.sessione ? "s:" + d.sessione : d.req;
      let p = persone.get(chiave);
      if (!p) {
        p = { req: d.req, nome: d.nome, browser: browser(d.browser), ip: d.ip, stato: "attesa", byte: 0, velocita: 0, misura: totale };
        // chi si era gia' preso un posto prima del riavvio non conta due volte e non deve chiedere di nuovo
        if (d.sessione && c.sessioni.includes(d.sessione)) { p.contato = true; p.giaAccettato = true; }
        persone.set(chiave, p);
      }
      p.req = d.req; p.ip = d.ip || p.ip; perReq.set(d.req, p); return p;
    };
    const conta = (p, d) => { if (!p.contato) { c.scaricati++; p.contato = true; if (d && d.sessione && !c.sessioni.includes(d.sessione)) c.sessioni.push(d.sessione); salva(); } };
    const scala = p => { if (p.contato) { c.scaricati = Math.max(0, c.scaricati - 1); p.contato = false; salva(); } };
    const aggiornaStato = () => {
      avvisaAttive();
      const no = valida();
      q("riassunto").textContent = base() + " · " + (no ? ({ revocato: "revocato", scaduto: "scaduto", esaurito: "download massimi raggiunti" }[no]) : scadeTra(c.scade)) + " · " + c.scaricati + "/" + (c.max > 0 ? c.max : "∞") + " download";
      if (no && !aggiornaStato.tolta) { aggiornaStato.tolta = true; Archivio.togli(c.id); }
    };
    // una persona: due linee da 56 px; sopra bandiera, nome e browser; sotto IP accorciato e paese; a destra lo stato e i gesti
    function riga(p) {
      const r = el("div", "persona" + (p.stato === "attesa" ? " in-attesa" : "")), sopra = el("div", "sopra"), sotto = el("div", "sotto"), destra = el("div", "destra");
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
        const b = el("div", "barra attiva"), f = el("div"); f.style.width = pc.toFixed(1) + "%"; b.appendChild(f); r.appendChild(b); p.elBarra = f;
      } else if (p.stato === "attesa") {
        const no = el("button", "tasto piccolo", "Rifiuta"), si = el("button", "tasto principale piccolo", "Accetta"); no.type = si.type = "button";
        no.onclick = () => p.decidi && p.decidi(false); si.onclick = () => p.decidi && p.decidi(true); destra.append(no, si);
      } else if (p.stato === "scaricato") { destra.appendChild(el("span", "ok piccolo pop", "✓ " + (elenco.length > 1 ? (p.fileFatti || 0) + " file" : "scaricato"))); }
      else if (p.stato === "caduto") destra.appendChild(el("span", "attenzione piccolo", "connessione persa · in attesa"));
      else destra.appendChild(el("span", "tenue piccolo", { rifiutato: "rifiutato", interrotto: "interrotto", errore: "errore" }[p.stato] || ""));
      if (p.fileOra && (p.stato === "scarica" || p.stato === "accettato")) r.appendChild(el("div", "file-ora", (elenco.length > 1 ? "file " + Math.min(elenco.length, (p.fileFatti || 0) + 1) + " di " + elenco.length + " · " : "") + p.fileOra));
      r.append(sopra, destra, sotto);
      return r;
    }
    let firma = "";
    function disegna() {
      // si ricostruisce solo quando cambia chi c'e' o il suo stato (un clic su un tasto non va mai perso); il resto si aggiorna sul posto
      const f = Array.from(persone.values()).map(p => p.req + ":" + p.stato + ":" + (p.fileFatti || 0)).join("|");
      if (f === firma) { aggiornaRighe(); return; } firma = f;
      q("vuoto").hidden = persone.size > 0;
      const box = q("sezioni"); box.textContent = "";
      const tutti = Array.from(persone.values());
      for (const [titolo, stati] of [["Da confermare", ["attesa"]], ["In corso", ["scarica", "accettato", "caduto"]], ["Completati", ["scaricato"]], ["Chiusi", ["rifiutato", "interrotto", "errore"]]]) {
        const qui = tutti.filter(p => stati.includes(p.stato)); if (!qui.length) continue;
        const s = el("div", "sezione"), t = el("div", "titolo-sezione", titolo); t.appendChild(el("span", "num", String(qui.length)));
        s.appendChild(t); qui.forEach(p => s.appendChild(riga(p))); box.appendChild(s);
      }
    }
    function aggiornaRighe() {
      for (const p of persone.values()) if (p.elPc && p.stato === "scarica") { const pc = p.misura ? Math.min(100, p.byte * 100 / p.misura) : 0; p.elPc.textContent = Math.floor(pc) + " %"; p.elVel.textContent = velocita(p.velocita); p.elBarra.style.width = pc.toFixed(1) + "%"; }
    }
    const inLinea = () => {
      const no = valida(), si = attiva && attiva.inLinea();
      q("inLinea").className = "presenza breve " + (no ? "chiuso" : si ? "acceso" : attiva ? "offline" : "cerca");
      q("inLineaTesto").textContent = no ? "Chiuso" : si ? "Online" : attiva ? "Offline · nuovo tentativo" : "Connessione…";
    };
    const giro = setInterval(() => {
      aggiornaStato(); aggiornaRighe(); inLinea();
      const f = q("flusso"); if (inCorso() > 0) { if (f.hidden) mostra(f); } else f.hidden = true;
    }, 1000);
    aggiornaStato(); inLinea();
    (async () => {
      try {
        const accetta = d => { const p = persona(d); conta(p, d); p.stato = "accettato"; registro("scarica «" + d.nome + "» (" + ipCorto(d.ip) + ")"); aggiornaStato(); disegna(); return Promise.resolve(true); };
        attiva = await C.Mittente({
          id: c.id, segreto: c.segreto, get files() { return elenco; }, valida,
          // «Chiedi prima di mandare»: acceso, ogni richiesta aspetta Accetta/Rifiuta; spento, chi ha il link scarica subito (dentro scadenza e massimo)
          chiedi: d => !c.chiedere ? accetta(d) : new Promise(ok => {
            Paesi.carica();
            const p = persona(d);
            if (p.giaAccettato) { conta(p, d); p.stato = "accettato"; registro("«" + d.nome + "» si è ricollegato"); aggiornaStato(); disegna(); return ok(true); }   // gia' accettato: riprende senza richiedere
            p.stato = "attesa";
            p.decidi = v => { if (p.stato !== "attesa") return; clearTimeout(p.timer); p.decidi = null;
              if (v) { conta(p, d); p.giaAccettato = true; p.stato = "accettato"; } else p.stato = "rifiutato";
              registro((v ? "accettata" : "rifiutata") + " la richiesta di «" + d.nome + "» (" + ipCorto(d.ip) + ")"); aggiornaStato(); disegna(); ok(v); };
            p.timer = setTimeout(() => p.decidi && p.decidi(false), 5 * 60 * 1000);
            disegna();
            avvisaThule("richiesta", { nome: d.nome, ip: ipCorto(d.ip), file: elenco.length === 1 ? elenco[0].nome : elenco.length + " file" });
          }),
          accetta,
          evento: (tipo, d) => {
            const p0 = d.req ? perReq.get(d.req) : null, p = p0 && p0.req === d.req ? p0 : null;
            if (tipo === "inizio") { aperti.add(d.req); if (p) { p.stato = "scarica"; p.byte = 0; p.misura = d.misura; p.fileOra = d.file; p.tInizio = 0; } }
            else if (tipo === "avanzamento" && p) { const t = Date.now(); if (!p.tInizio) p.tInizio = t; else p.velocita = d.byte * 1000 / Math.max(1, t - p.tInizio); p.byte = d.byte; }   // media dall'inizio: all'avvio si riempie solo il buffer
            else if (tipo === "finito") { aperti.delete(d.req); if (p) { const ok = p.okF || (p.okF = new Set()), ko = p.koF || (p.koF = new Set()); if (d.ok) { ok.add(d.indice); ko.delete(d.indice); } else ko.add(d.indice); p.fileFatti = ok.size; p.fileKo = ko.size; p.stato = "accettato"; } registro((d.ok ? "«" + d.file + "» scaricato e verificato da «" : "«" + d.file + "» NON verificato da «") + d.nome + "»"); }
            else if (tipo === "chiuso" && p) {
              const ok = (p.fileFatti || 0) > 0 && !p.fileKo; p.stato = ok ? "scaricato" : "errore";
              if (!ok) scala(p);
              avvisaThule(ok ? "finito" : "errore", { nome: d.nome, ok, file: (p.fileFatti || 0) + " file" });
            }
            // collegamento caduto a meta': la riga resta in «Adesso» (chi riceve si ricollega da solo e riprende); il posto torna libero finche' non torna
            else if (tipo === "errore") {
              aperti.delete(d.req); if (p0 && !p) { disegna(); return; }   // il collegamento vecchio di chi si e' gia' ricollegato
              if (p && (p.stato === "scarica" || p.stato === "accettato")) { scala(p); p.stato = p.interrotto ? "interrotto" : "caduto"; }
              registro(p && p.interrotto ? "hai fermato lo scaricamento di «" + p.nome + "»" : p ? "collegamento con «" + p.nome + "» perso" : "errore: " + d.testo);
            }
            else if (tipo === "negata") { if (p && p.stato === "attesa") p.stato = "rifiutato"; registro("negata a «" + d.nome + "»: " + d.perche); }
            if (tipo !== "avanzamento") aggiornaStato();
            disegna();
          }
        });
        tutteLeCondivisioni.get(c.id).attiva = attiva;
        inLinea();
      } catch (e) { q("titolo").textContent = "Errore di rete: " + e.message + ". Ricarica la pagina."; }
    })();
    // revoca: conferma col pieno rosso; chi sta scaricando si ferma subito
    const revoca = () => { c.revocata = true; if (attiva) attiva.chiudi(); registro("revocato"); Archivio.togli(c.id); aggiornaStato(); carta.classList.add("revocata"); carta.querySelectorAll(".comandi .tasto:not([data-r=copia]), .pannello-link select, .pannello-link input").forEach(e => { e.disabled = true; }); };
    q("revoca").onclick = () => {
      const d = $("conferma");
      $("confermaNo").onclick = () => d.close();
      $("confermaSi").onclick = () => { d.close(); revoca(); };
      if (d.showModal) d.showModal(); else if (confirm("Revocare il link?")) revoca();
    };
  }
  // chiudere la pagina: si avvisa solo se qualcuno sta scaricando ADESSO (le condivisioni si ricordano e ripartono)
  window.addEventListener("beforeunload", e => { for (const x of tutteLeCondivisioni.values()) if (x.inCorso() > 0) { e.preventDefault(); e.returnValue = ""; return; } });

  if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").catch(() => {});
  // «Installa come app» (Chrome, Edge): un collegamento con la sua icona, in una finestra sua; dentro Thule non serve
  let installa = null;
  window.addEventListener("beforeinstallprompt", e => { if (thule) return; e.preventDefault(); installa = e; $("installa").hidden = false; });
  $("installa").addEventListener("click", async () => { if (!installa) return; installa.prompt(); try { await installa.userChoice; } catch (e) {} installa = null; $("installa").hidden = true; });
  window.addEventListener("appinstalled", () => { $("installa").hidden = true; });
  // dentro Thule: «Apri con Thule» (thule://ricevi) arriva come messaggio dal ponte, gia' controllato da Thule; qui si ricontrolla
  if (thule) thule.addEventListener("message", ev => {
    const m = ev.data || {};
    if (m.cmd !== "ricevi" || typeof m.link !== "string") return;
    const i = m.link.indexOf("#v1."); if (i < 0) return;
    try { C.leggiLink(m.link.slice(i)); } catch (e) { return; }
    // se qui si sta gia' condividendo, la parte di chi manda resta visibile: ricevere si aggiunge sotto
    if (!tutteLeCondivisioni.size) $("manda").hidden = true;
    ricevi(m.link.slice(i));
  });
  if (location.hash.startsWith("#v1.")) ricevi(location.hash); else manda();
  avvisaThule("pronta", {});
})();
