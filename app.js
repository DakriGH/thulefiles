// app.js — la pagina di ThuleFiles: INVIA e RICEVI (link con #v1.…). Il trasferimento e' condividi.js.
// Dentro Thule la stessa pagina gira in WebView2 (window.chrome.webview): le richieste diventano anche notifiche di Thule.
// Invia: a sinistra l'elenco dei link, a destra il link scelto con le schede File · Download · Impostazioni (o un link nuovo da preparare).
// Ricevi: incollare un link ricevuto; un link aperto nel browser (o passato da Thule) arriva qui da solo.
// Lingua: italiano se il browser e' in italiano, altrimenti inglese (T(it, en) nel codice, data-en nella pagina).
"use strict";
(function () {
  const C = window.ThuleCondividi, $ = id => document.getElementById(id);
  const thule = window.chrome && window.chrome.webview;
  if (thule) document.documentElement.classList.add("in-thule");
  const avvisaThule = (ev, dati) => { try { if (thule) thule.postMessage(Object.assign({ ev }, dati || {})); } catch (e) {} };

  // ---------------- lingua
  const lingua = new URLSearchParams(location.search).get("lang");      // ?lang=en o ?lang=it per scegliere a mano
  const EN = lingua ? lingua === "en" : !/^it\b/i.test(navigator.language || "it");
  const T = (it, en) => EN ? en : it;
  const LOC = EN ? "en-GB" : "it-IT";
  if (EN) {
    document.documentElement.lang = "en";
    // data-en: il testo (uno o piu' pezzi separati da |, nell'ordine dei nodi di testo diretti); data-en-placeholder/title/aria
    document.querySelectorAll("[data-en]").forEach(e => {
      const pezzi = e.dataset.en.split("|"); let i = 0;
      Array.from(e.childNodes).forEach(n => { if (n.nodeType === 3 && n.data.trim() && i < pezzi.length) { n.data = pezzi[i++] + (/\s$/.test(n.data) ? " " : ""); } });
      if (!i) e.textContent = pezzi[0];
    });
    document.querySelectorAll("[data-en-placeholder]").forEach(e => { e.placeholder = e.dataset.enPlaceholder; });
    document.querySelectorAll("[data-en-title]").forEach(e => { e.title = e.dataset.enTitle; });
    document.querySelectorAll("[data-en-aria]").forEach(e => { e.setAttribute("aria-label", e.dataset.enAria); });
  }

  // ---------------- attrezzi
  const ICONE = {
    "file-import": '<path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M5 13v-8a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2h-5.5m-9.5 -2h7m-3 -3l3 3l-3 3" />',
    "file-export": '<path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M11.5 21h-4.5a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v5m-5 6h7m-3 -3l3 3l-3 3" />',
    "alert-triangle": '<path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" /><path d="M12 16h.01" />',
    "check": '<path d="M5 12l5 5l10 -10" />',
    "eye": '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" /><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />',
    "ban": '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M5.7 5.7l12.6 12.6" />',
    "settings": '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z" /><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />',
    "device-desktop": '<path d="M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10z" /><path d="M7 20h10" /><path d="M9 16v4" /><path d="M15 16v4" />',
    "lock": '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z" /><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0" /><path d="M8 11v-4a4 4 0 1 1 8 0v4" />',
    "x": '<path d="M18 6l-12 12" /><path d="M6 6l12 12" />',
    "copy": '<path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" /><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />',
    "plus": '<path d="M12 5l0 14" /><path d="M5 12l14 0" />',
    "download": '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4l0 12" />',
    "stack-2": '<path d="M12 4l-8 4l8 4l8 -4l-8 -4" /><path d="M4 12l8 4l8 -4" /><path d="M4 16l8 4l8 -4" />',
    "refresh": '<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" /><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />'
  };
  ICONE.send = '<path d="M10 14l11 -11" /><path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5" />';
  ICONE["chevron-left"] = '<path d="M15 6l-6 6l6 6" />'; ICONE["chevron-right"] = '<path d="M9 6l6 6l-6 6" />';
  ICONE.chat = '<path d="M8 9h8" /><path d="M8 13h6" /><path d="M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z" />';
  const svg = nome => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONE[nome] || "") + "</svg>";
  document.querySelectorAll("[data-ico]").forEach(e => { e.innerHTML = svg(e.dataset.ico); });
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo != null) e.textContent = testo; return e; };
  const ico = (nome, misura) => { const s = el("span", "ico ico-" + (misura || 18)); s.innerHTML = svg(nome); return s; };
  const tasto = (classe, nomeIco, testo, titolo) => { const b = el("button", "tasto " + (classe || "")); b.type = "button"; if (nomeIco) b.appendChild(ico(nomeIco, testo ? 18 : 16)); if (testo) b.appendChild(el("span", "", testo)); if (titolo) { b.title = titolo; if (!testo) b.setAttribute("aria-label", titolo); } return b; };
  const testoDi = (b, testo) => { const s = b.querySelector("span:not(.ico)"); if (s) s.textContent = testo; else b.textContent = testo; };
  const virgola = n => EN ? String(n) : String(n).replace(".", ",");
  const misura = b => b < 1048576 ? virgola((b / 1024).toFixed(1)) + " KB" : b < 1073741824 ? virgola((b / 1048576).toFixed(1)) + " MB" : virgola((b / 1073741824).toFixed(2)) + " GB";
  // (12/2026) con un file grande l'1 % sono centinaia di MB: percentuale con un decimale e tempo che manca
  const pc1 = p => virgola(Math.min(100, p).toFixed(1)) + " %";
  const resta = s => !isFinite(s) || s <= 0 ? "" : s < 60 ? T("manca meno di un minuto", "less than a minute left") : s < 3600 ? T("mancano ", "") + Math.ceil(s / 60) + " min" + T("", " left") : T("mancano ", "") + Math.floor(s / 3600) + " h " + Math.floor(s % 3600 / 60) + " min" + T("", " left");
  const velocita = b => b >= 1048576 ? virgola((b / 1048576).toFixed(1)) + " MB/s" : Math.round(b / 1024) + " KB/s";
  const ora = () => new Date().toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  const nFile = n => n === 1 ? T("1 file", "1 file") : n + " file" + (EN ? "s" : "");
  // chi scarica fa sapere solo il nome (facoltativo) e il tipo di dispositivo: niente IP, niente browser
  const dispositivo = c => ({ windows: T("PC Windows", "Windows PC"), mac: "Mac", iphone: "iPhone", ipad: "iPad", android: "Android", linux: "Linux" })[c] || T("dispositivo", "device");
  const scadeTra = t => {
    if (!isFinite(t)) return T("non scade", "never expires");
    const s = Math.max(0, (t - Date.now()) / 1000);
    const v = s < 3600 ? Math.max(1, Math.round(s / 60)) + " min" : s < 172800 ? Math.round(s / 3600) + " h" : Math.round(s / 86400) + T(" giorni", " days");
    return T("scade tra ", "expires in ") + v;
  };
  // il paese: dal database offline di DB-IP, caricato alla prima richiesta (paesi.js); senza database, niente paese
  const Paesi = { trova: () => null, carica: () => {} };
  const bandiera = codice => { const c = el("span", "chip-paese", codice); c.title = codice; return c; };

  // movimento: le cose nuove entrano dal basso in cascata (28 ms l'una), un numero che cambia fa un piccolo salto
  const mostra = e => { e.hidden = false; e.classList.remove("entra"); void e.offsetWidth; e.classList.add("entra"); };
  const cascata = box => Array.from(box.children).forEach((r, i) => { r.style.setProperty("--i", Math.min(i, 12)); r.classList.add("in-cascata"); });
  const numero = (e, v) => { const t = String(v); if (e.textContent === t) return; e.textContent = t; e.classList.remove("salta"); void e.offsetWidth; e.classList.add("salta"); };
  const lampo = b => { b.classList.remove("lampo"); void b.offsetWidth; b.classList.add("lampo"); setTimeout(() => b.classList.remove("lampo"), 700); };

  // una notifica in basso (36 px), con Annulla quando l'azione si puo' disfare
  let notTimer = null;
  // (03/12/2026) chi ha Thule riceve li': su Windows la pagina passa subito il link a Thule (thule://ricevi), e Thule chiede SUL PC dove
// aprirlo (in Thule, consigliato, o nel browser), ricordando la scelta nelle sue impostazioni. Se Thule non c'e' non succede niente e si
// riceve qui; dopo un tentativo a vuoto questo browser non riprova piu' da solo (resta il tasto «Apri con Thule»).
const SENZA_THULE = "tf-senza-thule";
let aggiungiDaThule = null;
function apriInThule(link, daSolo) {
  let andato = false; const via = () => { andato = true; };
  window.addEventListener("blur", via, { once: true }); document.addEventListener("visibilitychange", via, { once: true });
  location.href = "thule://ricevi" + link.slice(link.indexOf("#v1."));
  setTimeout(() => {
    window.removeEventListener("blur", via); document.removeEventListener("visibilitychange", via);
    try { if (andato) localStorage.removeItem(SENZA_THULE); else localStorage.setItem(SENZA_THULE, "1"); } catch (e) {}
    if (!andato && !daSolo) notifica(T("Thule non ha risposto: forse qui non c'è. Ricevi da questa pagina.", "Thule did not answer: it may not be here. Receive from this page."));
  }, 2500);
}
function proponiThule(link) {
  let no = false; try { no = localStorage.getItem(SENZA_THULE) === "1"; } catch (e) {}
  if (!no && /Windows/.test(navigator.userAgent) && !/Android|iPhone|iPad/.test(navigator.userAgent)) apriInThule(link, true);
}

function notifica(testo, annulla) {
    let n = $("notifica");
    if (!n) { n = el("div", "notifica"); n.id = "notifica"; n.setAttribute("role", "status"); document.body.appendChild(n); }
    n.textContent = ""; n.append(ico("check", 16), el("span", "", testo));
    if (annulla) { const b = tasto("piatto piccolo", null, T("Annulla", "Undo")); b.onclick = () => { annulla(); n.classList.remove("su"); }; n.appendChild(b); }
    n.classList.remove("su"); void n.offsetWidth; n.classList.add("su");
    clearTimeout(notTimer); notTimer = setTimeout(() => n.classList.remove("su"), annulla ? 6000 : 2600);
  }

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
  const sha256Di = async (f, avanza) => { const sha = new C.Sha256(), P = 8 * 1048576; for (let a = 0; a < f.size; a += P) { sha.aggiungi(new Uint8Array(await f.slice(a, a + P).arrayBuffer())); if (avanza) avanza(Math.min(P, f.size - a)); } return sha.fine(); };
  const nomeLink = files => files.length ? files[0].nome.split("/").pop() + (files.length > 1 ? T(" e altri ", " and ") + (files.length - 1) + (EN ? " more" : "") : "") : T("Nessun file", "No files");

  // ---------------- Invia | Ricevi: la pillola scorre, la zona cambia
  let modo = "invia";
  function scegliModo(v) {
    modo = v; document.documentElement.classList.toggle("modo-ricevi", v === "ricevi");
    const s = $("modi"), voci = Array.from(s.querySelectorAll("button"));
    voci.forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
    s.style.setProperty("--n", 2); s.style.setProperty("--i", v === "invia" ? 0 : 1);
    const m = $("manda"), r = $("zonaRicevi");
    if (v === "invia" && m.hidden) { r.hidden = true; mostra(m); requestAnimationFrame(() => { mettiPillola(); mettiEvidenza(); }); }
    if (v === "ricevi" && r.hidden) { m.hidden = true; mostra(r); if (!ricevendo) $("linkIncollato").focus(); }
  }
  $("modi").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) scegliModo(b.dataset.v); });

  // ================= RICEVERE
  // il pallino in cima: ogni 8 s la pagina chiede al PC di chi manda «ci sei?» (condividi.js, Presenza)
  const quando = t => {
    const d = new Date(t), h = d.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === new Date().toDateString()) return T("oggi alle ", "today at ") + h;
    if (d.toDateString() === new Date(Date.now() - 86400000).toDateString()) return T("ieri alle ", "yesterday at ") + h;
    return d.toLocaleDateString(LOC, { day: "numeric", month: "long" }) + T(" alle ", " at ") + h;
  };
  const daQuanto = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? T("da meno di un minuto", "for less than a minute") : T("da ", "for ") + (m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + T(" giorni", " days")); };
  const LINK_NO = { scaduto: T("scaduto", "expired"), revocato: T("revocato dal mittente", "revoked by the sender"), esaurito: T("esaurito: download massimi raggiunti", "used up: maximum downloads reached") };
  let ricevendo = false;
  const Ricezioni = new Map();      // id del link -> { card, riga, nome() }
  let selR = null;
  async function ricevi(link) {
    let L0; try { L0 = C.leggiLink(link); } catch (e) { L0 = null; }
    if (L0 && Ricezioni.has(L0.id)) { scegliRicezione(L0.id); return; }
    ricevendo = true; scegliModo("ricevi");
    const card = $("ricevi").cloneNode(true); card.removeAttribute("id");
    card.querySelectorAll("[id]").forEach(e => { e.dataset.id = e.id; e.removeAttribute("id"); });
    const q = id => card.querySelector("[data-id=\"" + id + "\"]");
    $("listaRicevi").appendChild(card);
    const idR = L0 ? L0.id : C.b64(C.casuale(8));
    const R = { card, titolo: T("Link ricevuto", "Received link"), sotto: "", classe: "cerca" };
    Ricezioni.set(idR, R); R.riga = rigaRicezione(idR, R); scegliRicezione(idR);
    const aggiornaR = () => aggiornaRigaR(R);
    const presenza = (tipo, testo, sotto) => {
      const p = q("presenza"); if (!p.classList.contains(tipo)) { p.className = "presenza " + tipo; p.classList.add("cambia"); } R.classe = tipo; R.sotto = testo; aggiornaR();
      q("presenzaTesto").textContent = testo; q("presenzaSotto").textContent = sotto || ""; q("presenzaSotto").hidden = !sotto;
    };
    function stato(tipo, testo, gesto) {
      const s = q("stato"); if (s.hidden || !s.classList.contains(tipo)) mostra(s); s.className = "stato entra " + tipo;
      const segno = q("statoSegno"); segno.textContent = "";
      if (tipo === "attesa") segno.appendChild(el("span", "giro")); else if (tipo === "ok") segno.innerHTML = svg("check"); else if (tipo === "errore") segno.innerHTML = svg("x");
      q("statoTesto").textContent = testo;
      const g = q("statoGesto"); g.hidden = !gesto; if (gesto) { g.textContent = ""; g.append(ico("refresh"), el("span", "", gesto.testo)); g.onclick = gesto.fai; }
    }
    presenza("cerca", T("Verifica del mittente…", "Checking the sender…"));
    history.replaceState(null, "", location.pathname);      // il segreto esce dall'indirizzo (cronologia, schermo condiviso)
    let L; try { L = C.leggiLink(link); } catch (e) { stato("errore", T("Link non valido o incompleto.", "Invalid or incomplete link.")); q("chiedi").disabled = true; q("presenza").hidden = true; return; }
    // chi ha Thule puo' ricevere li': il link passa a Thule (thule://ricevi#v1.…), che apre ThuleFiles; si scarica solo premendo il tasto
    if (!thule) { q("conThule").hidden = false; q("conThule").onclick = () => apriInThule(link, false); proponiThule(link); }

    // ---- presenza: acceso / spento (con l'ultima volta che QUESTO browser l'ha visto acceso) / senza rete / link non piu' valido
    const chiaveVisto = "tf-visto-" + L.id;
    const visto = () => { try { return Number(localStorage.getItem(chiaveVisto)) || 0; } catch (e) { return 0; } };
    let acceso = null, linkNo = null, avviato = false; const aspettaAcceso = [];
    const chatPronta = C.Presenza(link, s => {
      acceso = s.acceso;
      if (s.acceso) {
        try { localStorage.setItem(chiaveVisto, String(Date.now())); } catch (e) {}
        linkNo = s.no;
        if (s.no) { presenza("chiuso", T("Link ", "Link ") + (LINK_NO[s.no] || T("non valido", "not valid")), T("Chiedi un nuovo link al mittente.", "Ask the sender for a new link.")); if (!avviato) q("chiedi").disabled = true; }
        else presenza("acceso", T("Mittente online", "Sender online"), T("Connesso ", "Connected ") + daQuanto(s.da));
        while (aspettaAcceso.length) aspettaAcceso.shift()();
      } else if (!s.rete) presenza("offline", T("Sei offline", "You are offline"), T("Nuovo tentativo automatico.", "Retrying automatically."));
      else { const v = visto(); presenza("spento", T("Mittente offline", "Sender offline"), (v ? T("Ultima volta online ", "Last online ") + quando(v) + ". " : "") + T("Il download parte appena torna online.", "The download starts when it is back online.")); }
    }, m => {
      aggiungiChat(q("chatLista"), T("Mittente", "Sender"), m.testo, false);
      const vista = selR === idR && modo === "ricevi" && !q("chatR").hidden && !document.hidden;
      if (!vista) { R.nonLetti = (R.nonLetti || 0) + 1; R.nuoviChat = true; const b = q("chatBadge"); b.hidden = false; numero(b, R.nonLetti); aggiornaR(); aggiornaTitolo(); notifica(T("Messaggio dal mittente: ", "Message from the sender: ") + m.testo.slice(0, 60)); avvisaThule("chat", { nome: T("Mittente", "Sender") }); }
    });
    const letti = () => { R.nonLetti = 0; R.nuoviChat = false; q("chatBadge").hidden = true; aggiornaR(); aggiornaTitolo(); };
    q("chatChiudi").onclick = () => { q("chatR").hidden = true; mostra(q("chatApri")); };
    q("chatApri").onclick = () => { q("chatApri").hidden = true; mostra(q("chatR")); letti(); q("chatTesto").focus(); };
    R.letti = () => { if (!q("chatR").hidden) letti(); };
    chatPronta.catch(() => presenza("spento", T("Stato del mittente non disponibile", "Sender status unavailable"), ""));
    q("chatR").hidden = false;
    const mandaChat = () => { const t = q("chatTesto").value.trim(); if (!t) return; chatPronta.then(o => o.scrivi(t, q("nome").value.trim() || T("Anonimo", "Anonymous"))); aggiungiChat(q("chatLista"), T("Tu", "You"), t, true); q("chatTesto").value = ""; };
    q("chatManda").onclick = mandaChat; q("chatTesto").addEventListener("keydown", e => { if (e.key === "Enter") mandaChat(); });
    const quandoAcceso = () => acceso && !linkNo ? Promise.resolve() : new Promise(r => aspettaAcceso.push(r));

    const parti = async () => {
      const nome = q("nome").value.trim() || T("Anonimo", "Anonymous");      // facoltativo
      avviato = true;
      q("rigaNome").hidden = true; q("conThule").hidden = true;
      const sessione = C.b64(C.casuale(12));      // la stessa pagina che si ricollega non conta come un altro scaricamento
      const ricevuti = {}, scelti = new Set(), finiti = new Set();
      const coda = [], attese = []; let elenco = null, cartella = null;
      const riga = i => q("elencoFile").children[i];
      const totale = () => {
        if (!elenco) return;
        const tot = Array.from(scelti).reduce((s, i) => s + elenco.files[i].misura, 0), ok = Array.from(scelti).reduce((s, i) => s + Math.min(elenco.files[i].misura, ricevuti[i] || 0), 0);
        if (q("totaleRicevi").hidden && scelti.size >= 2) mostra(q("totaleRicevi"));
        q("barraTutti").style.width = (tot ? ok * 100 / tot : 0).toFixed(1) + "%";
        q("testoTutti").textContent = finiti.size + T(" di ", " of ") + nFile(scelti.size) + " · " + pc1(tot ? ok * 100 / tot : 0);
      };
      const statoFile = (i, testo, classe) => { const r = riga(i); if (!r) return; const s = r.querySelector(".stato-file"); s.textContent = testo; s.className = "stato-file " + (classe || ""); };
      const tastoDi = i => riga(i) && riga(i).querySelector(".tasto");
      const metti = async (i, perTutti) => {
        try {
          const f = elenco.files[i];
          const scr = perTutti && cartella ? await scrittoreInCartella(cartella, f) : await apriScrittore(f);
          coda.push({ indice: i, scrittore: scr }); statoFile(i, T("In coda", "Queued"), "tenue"); scelti.add(i); totale();
          const r = riga(i); if (r) { r.classList.remove("errore"); tastoDi(i).disabled = true; testoDi(tastoDi(i), T("Scarica", "Download")); }
          while (attese.length && coda.length) attese.shift()(coda.shift());
        } catch (e) { if (e && e.name !== "AbortError") stato("errore", T("Salvataggio non riuscito: ", "Could not save: ") + e.message); }
      };
      const disegnaElenco = m => {
        const tot = m.files.reduce((s, x) => s + x.misura, 0);
        R.titolo = nomeLink(m.files); aggiornaR();
        numero(q("contoFile"), m.files.length); q("misuraFile").textContent = misura(tot); mostra(q("testaElenco"));
        const box = q("elencoFile"); box.hidden = false; box.textContent = "";
        m.files.forEach((f, i) => {
          const r = el("div", "file-riga riga-ricevi"), testi = el("span", "fr-testi"), b = tasto("piccolo", "download", T("Scarica", "Download"), T("Scegli dove salvarlo", "Choose where to save it"));
          testi.append(el("span", "nome", f.nome), el("span", "stato-file tenue", T("Pronto", "Ready")));
          const bar = el("div", "barra"); bar.appendChild(el("div"));
          r.append(miniatura(f.anteprima, f.nome), testi, el("span", "num misura-col", misura(f.misura)), b, bar);
          r.title = f.nome + "\n" + T("Doppio clic per scaricare", "Double-click to download") + "\nSHA-256 " + f.sha256; b.onclick = () => metti(i, false); box.appendChild(r);
          r.addEventListener("dblclick", ev => { if (!ev.target.closest("button") && !b.disabled && !r.classList.contains("finito")) metti(i, false); });
        });
        cascata(box);
        q("tutti").hidden = m.files.length < 2;
        q("tutti").onclick = async () => {
          if (window.showDirectoryPicker) { try { cartella = await window.showDirectoryPicker({ mode: "readwrite" }); } catch (e) { if (e && e.name === "AbortError") return; } }
          q("tutti").disabled = true;
          for (let i = 0; i < m.files.length; i++) if (!tastoDi(i).disabled && !finiti.has(i)) await metti(i, true);
        };
      };
      // dopo una caduta: i file finiti restano; quello a meta' torna in coda da solo (con la cartella) o col suo tasto «Riprendi»
      const rimetti = async () => {
        for (let i = 0; elenco && i < elenco.files.length; i++) {
          if (!scelti.has(i) || finiti.has(i) || coda.some(c => c.indice === i)) continue;
          ricevuti[i] = 0;
          if (cartella) await metti(i, true);
          else { const b = tastoDi(i); b.disabled = false; testoDi(b, T("Riprendi", "Resume")); statoFile(i, T("Interrotto", "Interrupted"), "errore"); }
        }
        totale();
      };

      let t0 = 0, b0 = 0, f0 = 0, cadute = 0;
      for (;;) {
        if (!(acceso && !linkNo) && !linkNo) {
          stato("attesa", acceso === false ? T("Mittente offline. Il download parte appena torna online.", "Sender offline. The download starts when it is back online.") : T("Verifica del mittente…", "Checking the sender…"));
          await quandoAcceso();
        }
        if (linkNo) { stato("errore", T("Link ", "Link ") + (LINK_NO[linkNo] || T("non valido", "not valid")) + T(". Chiedine uno nuovo al mittente.", ". Ask the sender for a new one.")); return; }
        const esito = await C.Ricevente({
          link, nome, sessione,
          stato: (t, tipo) => { if (tipo === "attesa") stato("attesa", T("In attesa di conferma dal mittente…", "Waiting for the sender to approve…")); else if (!t.startsWith("Scarico")) stato("attesa", elenco ? T("Riconnessione…", "Reconnecting…") : T("Connessione…", "Connecting…")); },
          elenco: m => {
            const uguale = elenco && elenco.files.length === m.files.length && elenco.files.every((f, i) => f.sha256 === m.files[i].sha256);
            elenco = m;
            if (!uguale) disegnaElenco(m);
            if (coda.length || attese.length) stato("attesa", T("Riconnesso, ripresa del download.", "Reconnected, resuming the download."));
            else stato("ok", T("Pronto per il download.", "Ready to download."));
          },
          // il prossimo file da scaricare; quando la coda e' vuota e non si aspetta altro, si chiude
          prossimoFile: () => new Promise(ok => {
            if (coda.length) return ok(coda.shift());
            const restano = elenco && elenco.files.some((f, i) => !finiti.has(i) && !tastoDi(i).disabled);
            if (!restano) return ok(null);
            attese.push(ok);
          }),
          avanzamento: (fatti, tot, f, i) => {
            const pc = fatti * 100 / tot, byte = Math.min(f.misura, fatti * (elenco.pezzo || 65536));
            if (fatti <= 16 || fatti < f0) { t0 = Date.now(); b0 = byte; }      // da capo, o ripreso dopo una caduta
            f0 = fatti;
            const s = (Date.now() - t0) / 1000, v = s > 0.5 ? (byte - b0) / s : 0, m = v > 0 ? resta((f.misura - byte) / v) : "";
            statoFile(i, pc1(pc) + (v > 0 ? " · " + velocita(v) + (m ? " · " + m : "") : ""), "corre");
            const r = riga(i); if (r) { const b = r.querySelector(".barra"); b.classList.add("attiva"); b.firstChild.style.width = pc.toFixed(1) + "%"; }
            ricevuti[i] = byte; totale(); q("totaleRicevi").querySelector(".barra").classList.add("attiva"); flusso(q("flussoRicevi"), "via");
            stato("attesa", T("Download di «", "Downloading “") + f.nome + T("»…", "”…"));
          },
          esitoFile: (i, ok, sha, perche) => {
            const r = riga(i); if (r) r.querySelector(".barra").classList.remove("attiva");
            if (perche === "caduto") return;        // se ne occupa rimetti()
            statoFile(i, ok ? T("Verificato", "Verified") : perche === "manomesso" ? T("Corrotto, scartato", "Corrupted, discarded") : T("Errore", "Error"), ok ? "ok" : "errore");
            if (r) r.classList.add(ok ? "finito" : "errore");
            if (ok) { finiti.add(i); ricevuti[i] = elenco.files[i].misura; totale(); }
          }
        });
        card.querySelectorAll(".barra.attiva").forEach(b => b.classList.remove("attiva"));
        flusso(q("flussoRicevi"), ["caduto", "non-raggiungibile"].includes(esito.perche) && !q("flussoRicevi").hidden ? "rotta" : "fermo");
        if (esito.ok) { stato("ok", T("Completato. Integrità verificata (SHA-256).", "Done. Integrity verified (SHA-256).")); q("statoSegno").classList.add("pop"); q("tutti").hidden = true; return; }
        // collegamento caduto, o PC di chi manda sparito: si riprova da soli. Acceso ma irraggiungibile per 3 volte: e' la rete
        const ripetibile = ["caduto", "non-raggiungibile"].includes(esito.perche) || /broker|segnalazione|collegamento/.test(esito.perche);
        const riprova = { testo: T("Riprova", "Retry"), fai: () => location.reload() };
        if (ripetibile) {
          cadute++;
          if (esito.perche === "non-raggiungibile" && acceso && cadute >= 3) {
            stato("errore", T("Connessione diretta bloccata dalla rete (frequente su reti aziendali o mobili). Prova da un'altra rete.", "Direct connection blocked by the network (common on company or mobile networks). Try another network."), riprova);
            return;
          }
          await rimetti();
          stato("attesa", elenco ? T("Connessione persa. File completati salvati, ripresa automatica…", "Connection lost. Finished files are saved, resuming…") : T("Nessuna risposta, nuovo tentativo…", "No answer, retrying…"));
          await new Promise(r => setTimeout(r, 3000));
          continue;
        }
        const errori = {
          rifiutato: [T("Il mittente ha rifiutato la richiesta.", "The sender declined the request.")],
          scaduto: [T("Link scaduto. Chiedine uno nuovo al mittente.", "Link expired. Ask the sender for a new one.")], revocato: [T("Link revocato dal mittente.", "Link revoked by the sender.")],
          esaurito: [T("Download massimi raggiunti. Chiedi un nuovo link.", "Maximum downloads reached. Ask for a new link.")],
          manomesso: [T("Un file non ha superato la verifica di integrità ed è stato scartato.", "A file failed the integrity check and was discarded."), riprova],
          interrotto: [T("Download interrotto dal mittente.", "Download stopped by the sender."), riprova],
          segreto: [T("Link non valido.", "Invalid link.")], annullato: [T("Nessun file selezionato.", "No file selected."), riprova] };
        const e = errori[esito.perche] || [T("Errore: ", "Error: ") + esito.perche + ".", riprova];
        stato("errore", e[0], e[1]);
        return;
      }
    };
    q("chiedi").addEventListener("click", parti, { once: true });
    q("nome").addEventListener("keydown", e => { if (e.key === "Enter") q("chiedi").click(); });
    q("nome").focus();
  }
  function rigaRicezione(id, R) {
    const r = el("button", "voce-link"); r.type = "button"; r.setAttribute("role", "option");
    const mini = el("span", "vl-mini cerca"); mini.append(el("span", "mini tipo", "↓"), el("span", "pallino"));
    const testi = el("span", "vl-testi"), nome = el("span", "vl-nome"), sotto = el("span", "vl-sotto"); testi.append(nome, sotto);
    const chip = el("span", "chip-stato richiesta"); chip.hidden = true;
    r.append(mini, testi, chip); r.onclick = () => scegliRicezione(id); $("vociRicevi").appendChild(r);
    return { r, mini, nome, sotto, chip };
  }
  function aggiornaRigaR(R) {
    const g = R.riga; if (!g) return; g.nome.textContent = R.titolo; g.sotto.textContent = R.sotto;
    g.mini.className = "vl-mini " + ({ acceso: "acceso", spento: "chiuso", offline: "offline", chiuso: "chiuso" }[R.classe] || "cerca");
    g.chip.hidden = !R.nuoviChat; g.chip.textContent = T("Messaggio", "Message");
  }
  function scegliRicezione(id) {
    selR = id; $("incolla").hidden = true;
    for (const [k, R] of Ricezioni) { const si = k === id; if (si && R.card.hidden) mostra(R.card); else if (!si) R.card.hidden = true; R.riga.r.classList.toggle("scelta", si); if (si && R.letti) R.letti(); aggiornaRigaR(R); }
    $("colonnaRicevi").hidden = false; $("gestioneRicevi").classList.add("doppia"); numero($("contoRicevi"), Ricezioni.size); scegliModo("ricevi");
  }
  $("nuovoRicevi").onclick = () => { selR = null; for (const R of Ricezioni.values()) { R.card.hidden = true; R.riga.r.classList.remove("scelta"); } mostra($("incolla")); $("linkIncollato").value = ""; $("linkIncollato").focus(); };
  const aggiornaTitolo = () => {
    let n = 0; for (const L of Links.values()) n += L.nonLetti || 0; for (const R of Ricezioni.values()) n += R.nonLetti || 0;
    document.title = (n ? "(" + n + ") " : "") + "ThuleFiles";
  };
  // un messaggio della chat: chi, testo, ora; i propri a destra
  function aggiungiChat(box, chi, testo, mio) {
    const m = el("div", "msg" + (mio ? " mio" : "")), t = el("div", "msg-testa"); t.append(el("b", "", chi), el("span", "num", ora()));
    m.append(t, el("div", "msg-testo", testo)); box.appendChild(m); box.scrollTop = box.scrollHeight;
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; const R = selR && Ricezioni.get(selR); if (modo === "ricevi" && R && R.letti) R.letti(); const L = sel && Links.get(sel); if (modo === "invia" && L && L.scheda === "chat" && L.nonLetti) { L.nonLetti = 0; disegnaChat(L); aggiornaLink(L); aggiornaTitolo(); } });
  // il flusso: due PC e i pacchetti che corrono dall'uno all'altro mentre arrivano dati
  const flusso = (f, st) => { if (st === "via") { if (f.hidden) mostra(f); f.classList.remove("rotta"); } else if (st === "rotta") f.classList.add("rotta"); else f.hidden = true; };

  // un link incollato (o arrivato da Thule): si controlla e si apre in Ricevi; uno alla volta per pagina
  function apriRicevuto(testo) {
    const t = String(testo || "").trim(), i = t.indexOf("#v1."), h = i >= 0 ? t.slice(i) : "#" + t;
    try { C.leggiLink(h); } catch (e) { $("incollaErrore").hidden = false; $("incolla").classList.remove("scuoti"); void $("incolla").offsetWidth; $("incolla").classList.add("scuoti"); return false; }
    $("incollaErrore").hidden = true;
    ricevi(h); return true;
  }
  $("apriLink").addEventListener("click", () => apriRicevuto($("linkIncollato").value));
  $("linkIncollato").addEventListener("keydown", e => { if (e.key === "Enter") $("apriLink").click(); });
  $("linkIncollato").addEventListener("input", () => { $("incollaErrore").hidden = true; });
  // Ctrl+V di un link ovunque nella zona Ricevi: si apre subito
  document.addEventListener("paste", e => {
    if (modo !== "ricevi" || ricevendo || !e.clipboardData) return;
    const t = e.clipboardData.getData("text"); if (!t || t.indexOf("#v1.") < 0) return;
    e.preventDefault(); $("linkIncollato").value = t.trim(); apriRicevuto(t);
  });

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
    if (m.misura > 500 * 1048576) throw new Error(T("questo browser non sa salvare file così grandi: prova con Chrome o Edge", "this browser cannot save files this large: try Chrome or Edge"));
    const pezzi = [];
    return { scrivi: async u => pezzi.push(u.slice()), chiudi: async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(pezzi, { type: tipoDi(m.nome) })); a.download = m.nome.split("/").pop(); a.click(); }, annulla: async () => { pezzi.length = 0; } };
  }

  // ================= INVIARE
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
  const PAROLA_CHIUSA = { revocato: T("Revocato", "Revoked"), scaduto: T("Scaduto", "Expired"), esaurito: T("Esaurito", "Used up") };
  const Links = new Map();          // id -> L: { c, elenco, attiva, aperti, persone, perReq, registro, scelti, scheda, riga }
  let sel = null;                    // il link mostrato a destra (null: si prepara un link nuovo)
  // i link dei file puntano a .../f/ (anteprima compatta nelle chat); quelli vecchi senza f/ continuano a funzionare
  const radicePagina = () => location.origin === "https://thule.condividi" ? "https://dakrigh.github.io/thulefiles/" : location.origin + location.pathname.replace(/f\/(index\.html)?$/, "");
  const indirizzoPagina = () => radicePagina() + "f/";
  const inCorso = L => L.aperti.size;
  const inAttesa = L => Array.from(L.persone.values()).filter(p => p.stato === "attesa").length;
  const avvisaAttive = () => {
    let n = 0, salvate = 0, attesa = 0; for (const L of Links.values()) { if (!chiusa(L.c) || inCorso(L) > 0) n++; if (!chiusa(L.c)) salvate++; attesa += inAttesa(L); }
    avvisaThule("attive", { n, salvate });
    const b = $("badgeInvia"); if (attesa && b.hidden) { b.hidden = false; b.classList.add("salta"); } b.hidden = !attesa; if (attesa) numero(b, attesa);
  };
  // Copia link: il gesto principale. Lampo verde, la spunta e «Copiato» per un attimo
  let copiaTimer = null;
  // si copia un testo pronto da incollare in chat: «📦 nome (misura) — link» (il nome non va nel link: resta cifrato dopo il #)
  const testoPronto = L => "📦 " + nomeLink(L.elenco) + " (" + misura(L.elenco.reduce((s, f) => s + f.misura, 0)) + ") — " + L.c.link;
  async function copia(L) {
    const link = L.c.link, testo = testoPronto(L);
    let ok = true; try { await navigator.clipboard.writeText(testo); } catch (e) { ok = false; }
    avvisaThule("link", { link, testo });
    const b = $("dtCopia");
    if (!ok && !thule) { $("dtLink").focus(); $("dtLink").select(); notifica(T("Copia non permessa: premi Ctrl+C.", "Copy not allowed: press Ctrl+C.")); return; }
    b.classList.add("copiato"); b.querySelector(".ico").innerHTML = svg("check"); testoDi(b, T("Copiato", "Copied")); lampo(b);
    clearTimeout(copiaTimer); copiaTimer = setTimeout(() => { b.classList.remove("copiato"); b.querySelector(".ico").innerHTML = svg("copy"); testoDi(b, T("Copia link", "Copy link")); }, 1600);
  }

  function manda() {
    const durata = () => Number($("durata").value), massimo = () => Number($("massimo").value);
    let files = [];
    const preparando = () => modo === "invia" && !$("prepara").hidden;
    const riassunto = () => { $("avRiassunto").textContent = $("durata").selectedOptions[0].textContent + " · " + (massimo() ? massimo() + " download" : T("download illimitati", "unlimited downloads")) + ($("chiediPrima").checked ? T(" · con conferma", " · with approval") : ""); };
    $("durata").addEventListener("change", riassunto); $("massimo").addEventListener("change", riassunto); $("chiediPrima").addEventListener("change", riassunto); riassunto();
    // la ricerca nella colonna: filtra i link per nome dei file (compare da 3 link in su)
    $("cercaLink").addEventListener("input", filtraLink);
    $("cercaLink").addEventListener("keydown", e => { if (e.key === "Escape") { $("cercaLink").value = ""; filtraLink(); } });
    const disegnaScelti = nuovi => {
      const box = $("scelti"); box.textContent = "";
      files.forEach((f, i) => {
        const r = el("div", "file-riga riga-scelta"), x = tasto("piatto icona", "x", null, T("Togli ", "Remove ") + f.name);
        x.onclick = () => { files.splice(i, 1); disegnaScelti(); };
        r.append(miniatura(f._mini, f.name), el("span", "nome", f.name), el("span", "num misura-col", misura(f.size)), x); r.title = f.name;
        if (nuovi && nuovi.includes(f)) { r.classList.add("in-cascata"); r.style.setProperty("--i", Math.min(12, nuovi.indexOf(f))); }
        box.appendChild(r);
      });
      $("testaScelti").hidden = !files.length; numero($("contoScelti"), files.length); $("misuraScelti").textContent = misura(files.reduce((s, x) => s + x.size, 0));
      $("rilascio").hidden = files.length > 0; $("scelti").hidden = !files.length; $("aggiungi").hidden = !files.length; $("crea").disabled = !files.length;
    };
    $("togliTutti").addEventListener("click", () => { const via = files; files = []; disegnaScelti(); notifica(T(nFile(via.length) + (via.length === 1 ? " tolto" : " tolti"), nFile(via.length) + " removed"), () => { files = via; disegnaScelti(); }); });
    // ogni File puo' portare la sua «maniglia» (FileSystemFileHandle): e' quella che permette di riprendere dopo un riavvio
    const aggiungi = lista => {
      const nuovi = []; for (const f of lista) if (!files.some(g => g.name === f.name && g.size === f.size)) { files.push(f); nuovi.push(f); }
      disegnaScelti(nuovi);
      (async () => { for (const f of nuovi.slice(0, 40)) { const m = await faiMiniatura(f); if (m) { f._mini = m; const i = files.indexOf(f), r = $("scelti").children[i]; if (r) r.replaceChild(miniatura(m, f.name), r.firstChild); } } })();
    };
    // (03/12/2026) «Invia con ThuleFiles» dal tasto destro di Esplora file: Thule passa le maniglie dei file e delle cartelle
    aggiungiDaThule = async maniglie => { scegliModo("invia"); aggiungi(await daManiglie(maniglie)); };
    const daManiglie = async maniglie => {
      const presi = [];
      const leggi = async (h, cammino) => {
        if (h.kind === "file") { const f = await h.getFile(); const g = cammino ? new File([f], cammino + "/" + f.name, { type: f.type, lastModified: f.lastModified }) : f; g._maniglia = h; presi.push(g); return; }
        for await (const x of h.values()) await leggi(x, (cammino ? cammino + "/" : "") + h.name);
      };
      for (const h of maniglie) await leggi(h, "");
      return presi;
    };
    // scegliere: Esplora file con le maniglie (Chrome, Edge, Thule); altrove il classico input
    const scegliFile = async () => {
      if (window.showOpenFilePicker) { try { return await daManiglie(await window.showOpenFilePicker({ multiple: true })); } catch (e) { if (e && e.name === "AbortError") return []; } }
      return new Promise(ok => { const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.onchange = () => ok(Array.from(i.files)); i.click(); });
    };
    const scegli = async () => { if (preparando()) aggiungi(await scegliFile()); };
    ["rilascio", "aggiungi"].forEach(id => $(id).addEventListener("click", e => { if (window.showOpenFilePicker) { e.preventDefault(); scegli(); } }));
    $("file").addEventListener("change", e => { aggiungi(Array.from(e.target.files)); e.target.value = ""; });
    // trascinare file o cartelle OVUNQUE nella pagina: un velo grande dice dove vanno (nel link nuovo, o nel link aperto a destra)
    const conFile = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
    const dove = () => preparando() ? "nuovo" : (modo === "invia" && sel && Links.get(sel) && !chiusa(Links.get(sel).c)) ? "link" : null;
    document.addEventListener("dragover", e => {
      e.preventDefault(); const d = dove();
      if (!d || !conFile(e)) { if (e.dataTransfer) e.dataTransfer.dropEffect = "none"; return; }
      e.dataTransfer.dropEffect = "copy"; document.body.classList.add("trascina");
      if ($("veloRilascio").hidden) { $("veloRilascio").querySelector("b").textContent = d === "nuovo" ? T("Rilascia per aggiungere", "Drop to add") : T("Aggiungi al link", "Add to this link"); $("veloRilascio").hidden = false; }
    });
    const via = () => { document.body.classList.remove("trascina"); $("veloRilascio").hidden = true; };
    document.addEventListener("dragleave", e => { if (!e.relatedTarget) via(); });
    document.addEventListener("drop", async e => {
      e.preventDefault(); via(); const d = dove(); if (!d || !conFile(e)) return;
      const items = Array.from(e.dataTransfer.items || []).filter(i => i.kind === "file");
      // le maniglie vanno chieste subito, dentro l'evento
      const promesse = items.map(i => i.getAsFileSystemHandle ? i.getAsFileSystemHandle().catch(() => null) : null);
      const piatti = Array.from(e.dataTransfer.files), voci = items.map(i => i.webkitGetAsEntry && i.webkitGetAsEntry());
      const maniglie = (await Promise.all(promesse)).filter(Boolean);
      let presi;
      if (maniglie.length && maniglie.length === items.length) presi = await daManiglie(maniglie);
      else if (!voci.some(v => v && v.isDirectory)) presi = piatti;
      else {
        presi = [];
        const leggiVoce = async (v, cammino) => {
          if (v.isFile) { const f = await new Promise((ok, ko) => v.file(ok, ko)); presi.push(cammino ? new File([f], cammino + "/" + f.name, { type: f.type, lastModified: f.lastModified }) : f); return; }
          const lettore = v.createReader(); let pezzo;
          do { pezzo = await new Promise((ok, ko) => lettore.readEntries(ok, ko)); for (const x of pezzo) await leggiVoce(x, (cammino ? cammino + "/" : "") + v.name); } while (pezzo.length);
        };
        for (const v of voci) if (v) await leggiVoce(v, "");
      }
      if (d === "nuovo") aggiungi(presi); else aggiungiAlLink(Links.get(sel), presi);
    });
    // Ctrl+V: i file copiati in Esplora risorse si incollano qui
    document.addEventListener("paste", e => {
      if (!e.clipboardData || !e.clipboardData.files.length) return; const d = dove(); if (!d) return;
      e.preventDefault(); const presi = Array.from(e.clipboardData.files); if (d === "nuovo") aggiungi(presi); else aggiungiAlLink(Links.get(sel), presi);
    });
    // doppio clic sulla lista: Esplora file per aggiungerne altri; Invio o Spazio sulla zona di rilascio fanno come il clic
    $("scelti").addEventListener("dblclick", e => { if (!e.target.closest("button")) scegli(); });
    ["rilascio", "aggiungi"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (window.showOpenFilePicker) scegli(); else $("file").click(); } }));

    // «Nuovo»: a destra si prepara un altro link; i link aperti restano a sinistra
    apriPrepara = () => {
      files = []; disegnaScelti(); testoDi($("crea"), T("Crea link", "Create link"));
      sel = null; disegnaColonna(); $("dettaglio").hidden = true; mostra($("prepara"));
      $("preparaTesta").hidden = !Links.size; $("annullaNuovo").hidden = !Links.size;
      if (window.matchMedia("(max-width: 699px)").matches) $("prepara").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("nuovo").addEventListener("click", apriPrepara);
    $("annullaNuovo").addEventListener("click", () => { const primo = Links.keys().next().value; if (primo) scegliLink(primo); });

    $("crea").addEventListener("click", async () => {
      if (!files.length) return;
      $("crea").disabled = true;
      const chiedere = $("chiediPrima").checked;
      const totale = files.reduce((s, f) => s + f.size, 0); let fatto = 0;
      const voci = [];
      for (const f of files) {
        const sha = await sha256Di(f, n => { fatto += n; testoDi($("crea"), T("Preparazione ", "Preparing ") + Math.round(fatto * 100 / Math.max(1, totale)) + " %"); });
        voci.push({ nome: f.name, misura: f.size, sha256: sha, ultima: f.lastModified, maniglia: f._maniglia || null, anteprima: f._mini || null, file: f });
      }
      const id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32));
      // il link porta sempre alla pagina pubblica: dentro Thule la pagina gira su https://thule.condividi/, che esiste solo li'
      const link = C.faiLink(indirizzoPagina(), id, segreto);
      const c = { id, segreto, link, creata: Date.now(), durata: durata(), scade: durata() > 0 ? Date.now() + durata() * 1000 : Infinity, max: massimo(), scaricati: 0, revocata: false, chiedere, sessioni: [],
        files: voci.map(v => ({ nome: v.nome, misura: v.misura, sha256: v.sha256, ultima: v.ultima, maniglia: v.maniglia, anteprima: v.anteprima })) };
      files = [];
      copia(avviaCondivisione(c, voci.map(v => Object.assign({}, v, { leggi: async (a, b) => new Uint8Array(await v.file.slice(a, b).arrayBuffer()) })), false));      // il link e' gia' negli appunti: il tasto lo dice
    });

    // il dettaglio del link: schede, comandi, impostazioni (uno solo, mostra il link scelto)
    preparaDettaglio(scegliFile);
    return riprendiSalvate();
    window.addEventListener("resize", () => { mettiPillola(); mettiEvidenza(); });
  }
  let apriPrepara = () => {};

  // ---- la colonna dei link: una riga per link (miniatura col pallino della presenza, nome, stato), la scelta e' una pillola che scorre
  function rigaLink(L) {
    const r = el("button", "voce-link"); r.type = "button"; r.setAttribute("role", "option");
    const mini = el("span", "vl-mini"); mini.append(miniatura(L.elenco[0] && L.elenco[0].anteprima, L.elenco[0] && L.elenco[0].nome), el("span", "pallino"));
    const testi = el("span", "vl-testi"), nome = el("span", "vl-nome"), sotto = el("span", "vl-sotto");
    testi.append(nome, sotto);
    const badge = el("span", "badge"); badge.hidden = true; badge.title = T("Richieste da confermare", "Requests to approve");
    const bar = el("span", "barra vl-barra"); bar.appendChild(el("div"));
    r.append(mini, testi, badge, bar);
    r.onclick = () => scegliLink(L.c.id);
    L.riga = { r, mini, nome, sotto, badge, bar };
    return r;
  }
  function aggiornaRiga(L) {
    if (!L.riga) return; const R = L.riga, no = chiusa(L.c), n = inAttesa(L), corre = inCorso(L) > 0;
    R.nome.textContent = nomeLink(L.elenco); R.r.title = L.elenco.map(f => f.nome).join("\n");
    R.sotto.textContent = no ? PAROLA_CHIUSA[no] : corre ? (inCorso(L) === 1 ? T("1 download in corso", "1 download running") : inCorso(L) + T(" download in corso", " downloads running")) : nFile(L.elenco.length) + " · " + scadeTra(L.c.scade);
    R.r.classList.toggle("chiusa", !!no); R.r.classList.toggle("scelta", sel === L.c.id); R.r.setAttribute("aria-selected", sel === L.c.id);
    const sv = statoVivo(L); R.mini.className = "vl-mini " + sv.classe;
    const chip = sv.classe === "richiesta" || sv.classe === "corre" || (sv.classe === "chiuso" && !!no);
    if (chip && R.badge.textContent !== sv.testo) { R.badge.className = "chip-stato " + sv.classe + (sv.classe === "richiesta" ? " risalto" : ""); }
    R.badge.hidden = !chip; R.badge.textContent = chip ? sv.testo : "";
    R.bar.classList.toggle("attiva", corre);
    const prima = R.mini.querySelector(".mini"), voluta = L.elenco[0] && L.elenco[0].anteprima;
    if (prima && (prima.tagName === "IMG") !== !!voluta) R.mini.replaceChild(miniatura(voluta, L.elenco[0] && L.elenco[0].nome), prima);
  }
  function disegnaColonna() {
    const ci = Links.size > 0;
    $("colonna").hidden = !ci; document.querySelector("main").classList.toggle("largo", ci); $("gestione").classList.toggle("doppia", ci);
    numero($("contoLink"), Links.size);
    for (const L of Links.values()) aggiornaRiga(L);
    $("nuovo").classList.toggle("acceso-nuovo", sel === null && ci);
    $("cercaLink").hidden = Links.size < 3; if (Links.size < 3 && $("cercaLink").value) $("cercaLink").value = "";
    filtraLink();
  }
  function filtraLink() {
    const q = $("cercaLink").value.trim().toLowerCase(); let visti = 0;
    for (const L of Links.values()) { if (!L.riga) continue; const si = !q || L.elenco.some(f => f.nome.toLowerCase().includes(q)); L.riga.r.hidden = !si; if (si) visti++; }
    $("cercaVuoto").hidden = !q || visti > 0;
    requestAnimationFrame(mettiEvidenza);
  }
  function mettiEvidenza() {
    const ev = $("evidenza"), L = sel && Links.get(sel);
    if (!L || !L.riga || L.riga.r.hidden || !L.riga.r.offsetHeight) { ev.classList.remove("su"); return; }
    ev.style.transform = "translateY(" + L.riga.r.offsetTop + "px)"; ev.style.height = L.riga.r.offsetHeight + "px";
    if (!ev.classList.contains("su")) { ev.classList.add("senza-moto"); ev.classList.add("su"); void ev.offsetWidth; ev.classList.remove("senza-moto"); }
  }
  const statoVivo = L => {
    const no = chiusa(L.c), n = inAttesa(L), corre = inCorso(L);
    if (no === "revocato") return { classe: "chiuso", testo: T("Revocato", "Revoked") };
    if (no === "scaduto") return { classe: "chiuso", testo: T("Scaduto", "Expired"), azione: T("Rinnova", "Renew"), fai: rinnova };
    if (no === "esaurito") return { classe: "chiuso", testo: T("Limite raggiunto", "Limit reached"), azione: T("Aumenta limite", "Raise limit"), fai: aumenta };
    if (n) return { classe: "richiesta", testo: T("Richiesta", "Request") + " " + n };
    if (L.nonLetti) return { classe: "richiesta", testo: T("Messaggio", "Message") + " " + L.nonLetti };
    if (corre) return { classe: "corre", testo: corre + T(" in download", " downloading") };
    return statoLink(L);
  };
  // Rinnova: la stessa durata da adesso (24 ore se era «Mai»); Aumenta limite: 1 → 5 → 20 → illimitati. Il link resta lo stesso
  const rinnova = L => { const d = L.c.durata > 0 ? L.c.durata : 86400; L.c.durata = d; L.c.scade = Date.now() + d * 1000; riapriLink(L, T("rinnovato: ", "renewed: ") + scadeTra(L.c.scade)); };
  const aumenta = L => { L.c.max = L.c.max < 5 ? 5 : L.c.max < 20 ? 20 : 0; riapriLink(L, T("download massimi: ", "max downloads: ") + (L.c.max || "∞")); };
  const riapriLink = (L, cosa) => { L.tolta = false; L.salva(); L.annota(cosa); aggiornaLink(L); if (sel === L.c.id) disegnaDettaglio(L); };
  const statoLink = L => {
    const no = chiusa(L.c), si = L.attiva && L.attiva.inLinea();
    return no ? { classe: "chiuso", testo: PAROLA_CHIUSA[no] } : si ? { classe: "acceso", testo: "Online" } : L.attiva ? { classe: "offline", testo: "Offline" } : L.errore ? { classe: "offline", testo: T("Errore di rete", "Network error") } : { classe: "cerca", testo: T("Connessione", "Connecting") };
  };

  // ---- il dettaglio a destra
  function preparaDettaglio(scegliFile) {
    const schede = $("dtSchede");
    schede.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b && sel) scegliScheda(Links.get(sel), b.dataset.v); });
    schede.addEventListener("keydown", e => {
      if (!sel || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const v = ["file", "chi", "chat", "impostazioni"], L = Links.get(sel), i = (v.indexOf(L.scheda) + (e.key === "ArrowRight" ? 1 : 3)) % 4;
      scegliScheda(L, v[i]); schede.querySelector('[data-v="' + v[i] + '"]').focus();
    });
    if (window.ResizeObserver) new ResizeObserver(() => mettiPillola()).observe(schede);
    $("dtCopia").onclick = () => { const L = Links.get(sel); if (L) copia(L); };
    $("dtLink").addEventListener("click", () => { const L = Links.get(sel); $("dtLink").select(); if (L && !chiusa(L.c)) copia(L); });
    // revoca: conferma col pieno rosso; chi sta scaricando si ferma subito
    $("dtRevoca").onclick = () => {
      const L = Links.get(sel); if (!L) return; const d = $("conferma");
      $("confermaNo").onclick = () => d.close();
      $("confermaSi").onclick = () => { d.close(); L.revoca(); };
      if (d.showModal) d.showModal(); else if (confirm(T("Revocare il link?", "Revoke the link?"))) L.revoca();
    };
    $("dtTogliElenco").onclick = () => {
      const L = Links.get(sel); if (!L) return;
      clearInterval(L.giro); Links.delete(L.c.id); L.riga.r.remove(); avvisaAttive();
      const altro = Links.keys().next().value; if (altro) scegliLink(altro); else apriPrepara();
    };
    // impostazioni del link, cambiate al volo (il link resta lo stesso)
    const cambiate = (L, cosa) => { L.tolta = false; L.salva(); L.annota(cosa); aggiornaLink(L); };
    $("dtScade").onchange = () => { const L = Links.get(sel), v = Number($("dtScade").value); L.c.durata = v; L.c.scade = v ? Date.now() + v * 1000 : Infinity; cambiate(L, T("scadenza: ", "expiry: ") + $("dtScade").selectedOptions[0].textContent); };
    $("dtMax").onchange = () => { const L = Links.get(sel); L.c.max = Number($("dtMax").value); cambiate(L, T("download massimi: ", "max downloads: ") + $("dtMax").selectedOptions[0].textContent); };
    $("dtChiedi").onchange = () => { const L = Links.get(sel); L.c.chiedere = $("dtChiedi").checked; cambiate(L, L.c.chiedere ? T("ogni download chiede conferma", "every download needs approval") : T("download senza conferma", "downloads without approval")); };
    // selezione dei file: tutti / nessuno; azioni sui selezionati
    $("dtTutti").onchange = () => { const L = Links.get(sel); if ($("dtTutti").checked) L.elenco.forEach(f => L.scelti.add(chiave(f))); else L.scelti.clear(); disegnaFile(L); };
    $("dtTogliScelti").onclick = () => { const L = Links.get(sel); togliFile(L, Array.from(L.scelti)); };
    $("dtSpostaScelti").onclick = () => { const L = Links.get(sel); spostaFile(L, Array.from(L.scelti)); };
    $("dtAggiungi").onclick = async () => { const L = Links.get(sel); if (!L) return; aggiungiAlLink(L, await scegliFile()); };
    const mandaDt = () => { const L = Links.get(sel), t = $("dtChatTesto").value.trim(); if (!L || !t || !L.attiva || !L.chatDa.size) return; L.chatDa.forEach(id => L.attiva.scrivi(id, t)); L.chat.push({ chi: T("Tu", "You"), testo: t, ora: ora(), mio: true }); $("dtChatTesto").value = ""; disegnaChat(L); };
    $("dtChatManda").onclick = mandaDt; $("dtChatTesto").addEventListener("keydown", e => { if (e.key === "Enter") mandaDt(); });
    $("dtFile").addEventListener("keydown", e => { if (e.key === "Escape" && sel) { Links.get(sel).scelti.clear(); disegnaFile(Links.get(sel)); } });
  }
  const chiave = f => f.sha256 + "|" + f.nome;
  // il visualizzatore: sopra la pagina, grande; Esc o ✕ chiude, le frecce passano al file vicino. Solo URL blob: locali
  let visto = { lista: [], i: 0, url: null };
  function apriVisore(lista, i) { visto.lista = lista; $("visore").hidden = false; document.body.classList.add("con-visore"); mostraNelVisore(Math.max(0, i)); $("viChiudi").focus(); }
  function chiudiVisore() { $("visore").hidden = true; document.body.classList.remove("con-visore"); $("viCorpo").textContent = ""; if (visto.url) URL.revokeObjectURL(visto.url); visto.url = null; }
  async function mostraNelVisore(i) {
    const n = visto.lista.length; if (!n) return; visto.i = (i + n) % n; const f = visto.lista[visto.i];
    if (visto.url) URL.revokeObjectURL(visto.url);
    const tipo = f.file.type || tipoDi(f.nome), blob = f.file.type ? f.file : new Blob([f.file], { type: tipo }), u = visto.url = URL.createObjectURL(blob), box = $("viCorpo");
    $("viNome").textContent = f.nome.split("/").pop(); $("viInfo").textContent = misura(f.misura) + (n > 1 ? " · " + (visto.i + 1) + "/" + n : "");
    $("viPrima").hidden = $("viDopo").hidden = n < 2; box.textContent = "";
    let e;
    if (tipo.startsWith("image/")) { e = el("img"); e.src = u; e.alt = ""; }
    else if (tipo.startsWith("video/")) { e = el("video"); e.src = u; e.controls = true; }
    else if (tipo.startsWith("audio/")) { e = el("audio"); e.src = u; e.controls = true; }
    else if (tipo === "application/pdf") { e = el("iframe"); e.src = u; e.title = f.nome; }
    else if ((tipo.startsWith("text/") || /\.(txt|md|json|csv|log|xml|ini|cfg)$/i.test(f.nome)) && f.misura < 2097152) { e = el("pre", "vi-testo", await f.file.text()); }
    else { e = el("div", "vi-altro"); const m = miniatura(f.anteprima, f.nome); m.classList.add("grande"); e.append(m, el("b", "", f.nome.split("/").pop()), el("span", "tenue", misura(f.misura) + " · " + T("anteprima non disponibile", "no preview available"))); }
    box.appendChild(e);
  }
  $("viChiudi").onclick = chiudiVisore; $("viPrima").onclick = () => mostraNelVisore(visto.i - 1); $("viDopo").onclick = () => mostraNelVisore(visto.i + 1);
  $("visore").addEventListener("click", e => { if (e.target.id === "visore" || e.target.id === "viCorpo") chiudiVisore(); });
  document.addEventListener("keydown", e => { if ($("visore").hidden) return; if (e.key === "Escape") { e.preventDefault(); chiudiVisore(); } else if (e.key === "ArrowRight") mostraNelVisore(visto.i + 1); else if (e.key === "ArrowLeft") mostraNelVisore(visto.i - 1); });
  function scegliLink(id) {
    const L = Links.get(id); if (!L) return;
    const cambia = sel !== id; sel = id;
    $("prepara").hidden = true; const d = $("dettaglio");
    if (cambia || d.hidden) mostra(d);
    disegnaColonna(); disegnaDettaglio(L);
    if (cambia && window.matchMedia("(max-width: 699px)").matches) d.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function scegliScheda(L, v) {
    const prima = L.scheda; L.scheda = v;
    const ordine = ["file", "chi", "chat", "impostazioni"], verso = ordine.indexOf(v) >= ordine.indexOf(prima) ? "da-destra" : "da-sinistra";
    $("dtSchede").querySelectorAll("button[data-v]").forEach(b => { const si = b.dataset.v === v; b.setAttribute("aria-selected", si); b.tabIndex = si ? 0 : -1; });
    // la vista nuova scivola dal lato della scheda scelta (stessa ossatura: si puo')
    document.querySelectorAll("#dettaglio .vista").forEach(x => {
      const si = x.dataset.vista === v;
      if (si && (x.hidden || prima !== v)) { x.hidden = false; x.classList.remove("da-destra", "da-sinistra", "entra"); void x.offsetWidth; x.classList.add(prima !== v ? verso : "entra"); }
      else if (!si) x.hidden = true;
    });
    mettiPillola();
    if (v === "chi") { L.firma = ""; disegnaPersone(L); }
    if (v === "chat") { L.nonLetti = 0; disegnaChat(L); aggiornaLink(L); aggiornaTitolo(); setTimeout(() => $("dtChatTesto").focus(), 0); }
  }
  function mettiPillola() {
    const s = $("dtSchede"), b = s.querySelector('button[aria-selected="true"]'), p = s.querySelector(".pillola");
    if (!b || !s.offsetWidth) return;
    p.style.width = b.offsetWidth + "px"; p.style.transform = "translateX(" + (b.offsetLeft - 3) + "px)";
  }
  function disegnaDettaglio(L) {
    const no = chiusa(L.c);
    $("dtLink").value = L.c.link;
    $("dtScade").value = String(L.c.durata != null ? L.c.durata : isFinite(L.c.scade) ? 86400 : 0);
    $("dtMax").value = String(L.c.max); $("dtChiedi").checked = !!L.c.chiedere;
    $("dettaglio").classList.toggle("chiuso", !!no);
    $("dtRevoca").hidden = !!no; $("dtTogliElenco").hidden = !no; $("dtCopia").disabled = !!no;
    ["dtScade", "dtMax", "dtChiedi", "dtAggiungi"].forEach(i => { $(i).disabled = !!no; });
    const senza = L.elenco.filter(f => !f.maniglia).length, nr = $("dtNonRicorda");
    nr.hidden = !senza || !!no; nr.lastChild.textContent = senza === L.elenco.length ? T("Questo browser non ritrova i file dopo un riavvio: chiudendo la pagina il link smette di funzionare.", "This browser cannot find the files again after a restart: closing the page stops the link.") : T(senza === 1 ? "1 file non sarà disponibile dopo un riavvio." : senza + " file non saranno disponibili dopo un riavvio.", nFile(senza) + " won't be available after a restart.");
    const reg = $("dtRegistro"); reg.textContent = ""; L.registro.forEach(x => reg.prepend(rigaRegistro(x)));
    L.firma = "";
    scegliScheda(L, L.scheda || "file");
    disegnaFile(L); disegnaPersone(L); aggiornaTesta(L); disegnaChat(L);
  }
  function disegnaChat(L) {
    if (sel !== L.c.id) return;
    const box = $("dtChat"); box.textContent = ""; L.chat.forEach(m => { aggiungiChat(box, m.chi, m.testo, m.mio); box.lastChild.querySelector(".num").textContent = m.ora; });
    $("dtChatVuoto").hidden = L.chat.length > 0;
    const b = $("dtBadgeChat"); b.hidden = !L.nonLetti; if (L.nonLetti) numero(b, L.nonLetti);
    const puo = L.chatDa.size > 0 && !chiusa(L.c); $("dtChatTesto").disabled = $("dtChatManda").disabled = !puo;
    $("dtChatTesto").placeholder = puo ? T("Scrivi a chi ha il link", "Write to whoever has the link") : T("Rispondi quando qualcuno ti scrive", "Reply once someone writes to you");
  }
  const rigaRegistro = x => { const li = el("li"); li.append(el("span", "num", x.ora), el("span", "", x.testo)); return li; };
  function aggiornaTesta(L) {
    const no = chiusa(L.c), s = statoLink(L), tot = L.elenco.reduce((a, f) => a + f.misura, 0);
    $("dtNome").textContent = nomeLink(L.elenco); $("dtNome").title = L.elenco.map(f => f.nome).join("\n");
    const mini = $("dtMini"), k = L.elenco[0] ? chiave(L.elenco[0]) + !!L.elenco[0].anteprima : "";
    if (!mini.firstChild || mini.dataset.k !== k) { mini.textContent = ""; mini.appendChild(miniatura(L.elenco[0] && L.elenco[0].anteprima, L.elenco[0] && L.elenco[0].nome)); mini.dataset.k = k; }
    const max = L.c.max > 0 ? L.c.max : "∞";
    $("dtSotto").textContent = misura(tot) + " · " + (no ? PAROLA_CHIUSA[no] : scadeTra(L.c.scade)) + " · " + L.c.scaricati + T(" di ", " of ") + max + " download" + (L.c.chiedere ? T(" · con conferma", " · with approval") : "");
    const sv = statoVivo(L), st = $("dtStato");
    if (!st.classList.contains(sv.classe)) st.className = "stato-pillola " + sv.classe + (sv.classe === "richiesta" ? " risalto" : "");
    $("dtStatoTesto").textContent = sv.testo;
    let az = $("dtAzione"); if (!az) { az = tasto("piccolo azione-stato", "refresh", ""); az.id = "dtAzione"; st.after(az); }
    az.hidden = !sv.azione; if (sv.azione) { testoDi(az, sv.azione); az.onclick = () => sv.fai(L); }
    numero($("dtContoFile"), L.elenco.length); numero($("dtContoChi"), Math.max(L.persone.size, L.c.scaricati));
    const n = inAttesa(L), b = $("dtBadge"); if (n && b.hidden) { b.hidden = false; b.classList.add("salta"); } b.hidden = !n; if (n) numero(b, n);
    $("dtVuoto").textContent = L.c.scaricati ? T("Nessuno collegato adesso. Download già fatti: ", "Nobody connected now. Downloads so far: ") + L.c.scaricati + "." : T("Nessun download. I file partono da questo PC, che deve restare acceso.", "No downloads yet. Files are sent from this PC, so keep it on.");
    $("dtMaxSotto").textContent = T("Numero di destinatari. Usati: ", "Number of recipients. Used: ") + L.c.scaricati + ".";
    const f = $("dtFlusso"), corre = Array.from(L.persone.values()).filter(p => p.stato === "scarica");
    if (corre.length) { if (f.hidden) mostra(f); $("dtFlussoChi").textContent = corre.length === 1 ? corre[0].nome : corre.length + T(" persone", " people"); } else f.hidden = true;
  }
  function aggiornaLink(L) { aggiornaRiga(L); if (sel === L.c.id) { aggiornaTesta(L); disegnaPersone(L); } avvisaAttive(); }

  // la lista dei file del link: casella, miniatura, nome, misura, Apri, Togli; sopra la fascia con le azioni sui selezionati
  function disegnaFile(L, nuovi) {
    const box = $("dtFile"), no = !!chiusa(L.c); box.textContent = "";
    for (const k of Array.from(L.scelti)) if (!L.elenco.some(f => chiave(f) === k)) L.scelti.delete(k);
    L.elenco.forEach(f => {
      const k = chiave(f), r = el("div", "file-riga riga-link" + (L.scelti.has(k) ? " scelta" : ""));
      const s = el("input", "casella"); s.type = "checkbox"; s.checked = L.scelti.has(k); s.setAttribute("aria-label", T("Seleziona ", "Select ") + f.nome); s.disabled = no;
      s.onchange = () => { if (s.checked) L.scelti.add(k); else L.scelti.delete(k); disegnaFile(L); };
      const vedi = tasto("piatto icona", "eye", null, T("Apri ", "Open ") + f.nome);
      vedi.title = T("Anteprima", "Preview"); vedi.classList.toggle("vuoto-posto", !f.file);
      vedi.onclick = () => { const v = L.elenco.filter(g => g.file); apriVisore(v, v.indexOf(f)); };
      const x = tasto("piatto icona", "x", null, T("Togli ", "Remove ") + f.nome); x.title = L.elenco.length < 2 ? T("Un link ha almeno un file", "A link needs at least one file") : T("Togli dal link", "Remove from the link"); x.disabled = L.elenco.length < 2 || no; x.onclick = () => togliFile(L, [k]);
      r.append(s, miniatura(f.anteprima, f.nome), el("span", "nome", f.nome), el("span", "num misura-col", misura(f.misura)), vedi, x); r.title = f.nome + "\nSHA-256 " + f.sha256;
      r.addEventListener("click", e => { if (e.target.closest("button, input") || no) return; s.checked = !s.checked; s.onchange(); });
      if (nuovi && nuovi.includes(k)) { r.classList.add("in-cascata"); r.style.setProperty("--i", nuovi.indexOf(k)); }
      box.appendChild(r);
    });
    const n = L.scelti.size, tutti = $("dtTutti");
    tutti.checked = n > 0 && n === L.elenco.length; tutti.indeterminate = n > 0 && n < L.elenco.length; tutti.disabled = no;
    $("dtScelti").textContent = n ? (n === 1 ? T("1 selezionato", "1 selected") : n + T(" selezionati", " selected")) : T("Seleziona", "Select");
    $("dtTogliScelti").hidden = !n; $("dtSpostaScelti").hidden = !n; $("dtAggiungi").hidden = !!n;
    $("dtTogliScelti").disabled = n >= L.elenco.length || no; $("dtTogliScelti").title = n >= L.elenco.length ? T("Un link ha almeno un file", "A link needs at least one file") : T("Togli dal link i file selezionati", "Remove the selected files from the link");
    $("dtSpostaScelti").disabled = !n || no;
  }
  function togliFile(L, chiavi) {
    if (chiavi.length >= L.elenco.length) return;
    const via = L.elenco.filter(f => chiavi.includes(chiave(f))), viaC = L.c.files.filter(g => chiavi.includes(chiave(g)));
    L.elenco = L.elenco.filter(f => !chiavi.includes(chiave(f))); L.c.files = L.c.files.filter(g => !chiavi.includes(chiave(g)));
    chiavi.forEach(k => L.scelti.delete(k)); L.salva(); L.annota(T("tolti ", "removed ") + via.map(f => "«" + f.nome + "»").join(", "));
    if (sel === L.c.id) disegnaFile(L); aggiornaLink(L);
    notifica(via.length === 1 ? "«" + via[0].nome + T("» tolto dal link", "» removed from the link") : nFile(via.length) + T(" tolti dal link", " removed from the link"), chiusa(L.c) ? null : () => {
      L.elenco = L.elenco.concat(via); L.c.files = L.c.files.concat(viaC); L.salva(); L.annota(T("rimessi ", "restored ") + via.map(f => "«" + f.nome + "»").join(", "));
      if (sel === L.c.id) disegnaFile(L, via.map(chiave)); aggiornaLink(L);
    });
  }
  // i selezionati vanno in un link nuovo, con le stesse impostazioni (poi si cambiano dalle sue Impostazioni)
  async function spostaFile(L, chiavi) {
    const voci = L.elenco.filter(f => chiavi.includes(chiave(f))); if (!voci.length) return;
    const id = C.b64(C.casuale(16)), segreto = C.b64(C.casuale(32)), link = C.faiLink(indirizzoPagina(), id, segreto);
    const c2 = { id, segreto, link, creata: Date.now(), durata: L.c.durata, scade: L.c.scade, max: L.c.max, scaricati: 0, revocata: false, chiedere: L.c.chiedere, sessioni: [],
      files: voci.map(v => { const g = L.c.files.find(x => chiave(x) === chiave(v)) || {}; return { nome: v.nome, misura: v.misura, sha256: v.sha256, ultima: g.ultima, maniglia: v.maniglia || null, anteprima: v.anteprima || null }; }) };
    if (chiavi.length < L.elenco.length) {
      L.elenco = L.elenco.filter(f => !chiavi.includes(chiave(f))); L.c.files = L.c.files.filter(g => !chiavi.includes(chiave(g)));
      chiavi.forEach(k => L.scelti.delete(k)); L.salva(); L.annota(T("spostati in un nuovo link: ", "moved to a new link: ") + voci.map(f => "«" + f.nome + "»").join(", ")); aggiornaLink(L);
    } else L.scelti.clear();
    copia(avviaCondivisione(c2, voci.map(v => Object.assign({}, v)), false));
  }
  // altri file nello stesso link (stesso indirizzo): impronta, miniatura, poi in elenco
  async function aggiungiAlLink(L, presi) {
    if (!L || chiusa(L.c) || !presi || !presi.length) return;
    const b = $("dtAggiungi"), nuovi = []; b.disabled = true;
    for (const f of presi) {
      if (L.elenco.some(g => g.nome === f.name && g.misura === f.size)) continue;
      let fatto = 0; const sha = await sha256Di(f, n => { fatto += n; if (sel === L.c.id) testoDi(b, T("Preparazione ", "Preparing ") + Math.round(fatto * 100 / Math.max(1, f.size)) + " %"); });
      const v = { nome: f.name, misura: f.size, sha256: sha, ultima: f.lastModified, maniglia: f._maniglia || null, anteprima: await faiMiniatura(f) };
      L.c.files.push(Object.assign({}, v));
      L.elenco = L.elenco.concat([Object.assign({}, v, { file: f, leggi: async (a, z) => new Uint8Array(await f.slice(a, z).arrayBuffer()) })]);
      nuovi.push(chiave(v)); L.annota(T("aggiunto «", "added «") + f.name + "»");
    }
    b.disabled = false; testoDi(b, T("Aggiungi file", "Add files")); L.salva();
    if (sel === L.c.id) { scegliScheda(L, "file"); disegnaFile(L, nuovi); }
    aggiornaLink(L);
    if (nuovi.length) notifica(T(nuovi.length === 1 ? "1 file aggiunto al link" : nuovi.length + " file aggiunti al link", nFile(nuovi.length) + " added to the link"));
  }

  // chi scarica: una riga per persona (iniziale, nome, browser, IP, file in corso), a destra lo stato e i gesti; barra in fondo
  function rigaPersona(L, p) {
    const r = el("div", "persona" + (p.stato === "attesa" ? " in-attesa" : "") + (p.stato === "scarica" ? " corre" : "")), testi = el("div", "pe-testi"), sopra = el("div", "sopra"), sotto = el("div", "sotto"), destra = el("div", "destra");
    const iniz = el("span", "iniziale", (p.nome || "?").trim().charAt(0).toUpperCase() || "?");
    sopra.append(el("strong", "", p.nome));
    sotto.appendChild(el("span", "", p.dispositivo));
    if (p.fileOra && (p.stato === "scarica" || p.stato === "accettato")) { const fo = el("span", "file-ora", (L.elenco.length > 1 ? Math.min(L.elenco.length, (p.fileFatti || 0) + 1) + T(" di ", " of ") + L.elenco.length + " · " : "") + p.fileOra.split("/").pop()); sotto.append(document.createTextNode(" · "), fo); }
    testi.append(sopra, sotto);
    if (p.stato === "scarica" || p.stato === "accettato") {
      const pc = p.misura ? Math.min(100, p.byte * 100 / p.misura) : 0;
      const val = el("span", "valori"); p.elPc = el("span", "num", pc1(pc)); p.elVel = el("span", "tenue", velocita(p.velocita)); val.append(p.elPc, p.elVel); destra.appendChild(val);
      const x = tasto("piccolo", "ban", T("Interrompi", "Stop"), T("Ferma il download di questa persona", "Stop this person's download")); x.onclick = () => { p.interrotto = true; if (L.attiva) L.attiva.interrompi(p.req); x.disabled = true; };
      destra.appendChild(x);
      const b = el("div", "barra attiva"), f = el("div"); f.style.width = pc.toFixed(1) + "%"; b.appendChild(f); r.appendChild(b); p.elBarra = f;
    } else if (p.stato === "attesa") {
      const no = tasto("piccolo", "x", T("Rifiuta", "Decline")), si = tasto("principale piccolo", "check", T("Accetta", "Accept"));
      no.onclick = () => p.decidi && p.decidi(false); si.onclick = () => p.decidi && p.decidi(true); destra.append(no, si);
    } else if (p.stato === "scaricato") { const ok = el("span", "esito ok pop"); ok.append(ico("check", 16), el("span", "", L.elenco.length > 1 ? nFile(p.fileFatti || 0) + T(" scaricati", " downloaded") : T("Scaricato", "Downloaded"))); destra.appendChild(ok); }
    else if (p.stato === "caduto") destra.appendChild(el("span", "esito attenzione", T("Connessione persa", "Connection lost")));
    else destra.appendChild(el("span", "esito tenue", { rifiutato: T("Rifiutato", "Declined"), interrotto: T("Interrotto", "Stopped"), errore: T("Errore", "Error") }[p.stato] || ""));
    r.append(iniz, testi, destra);
    return r;
  }
  // si ricostruisce solo quando cambia chi c'e' o il suo stato (un clic su un tasto non va mai perso); il resto si aggiorna sul posto
  function disegnaPersone(L) {
    if (sel !== L.c.id) return;
    const f = Array.from(L.persone.values()).map(p => p.req + ":" + p.stato + ":" + (p.fileFatti || 0) + ":" + (p.fileOra || "")).join("|");
    if (f === L.firma) { aggiornaPersone(L); return; } L.firma = f;
    $("dtVuoto").hidden = L.persone.size > 0;
    const box = $("dtPersone"), prima = new Set(Array.from(box.querySelectorAll(".persona")).map(r => r.dataset.req)); box.textContent = "";
    const tutti = Array.from(L.persone.values());
    for (const [titolo, stati] of [[T("Da confermare", "To approve"), ["attesa"]], [T("In corso", "Running"), ["scarica", "accettato", "caduto"]], [T("Completati", "Done"), ["scaricato"]], [T("Chiusi", "Closed"), ["rifiutato", "interrotto", "errore"]]]) {
      const qui = tutti.filter(p => stati.includes(p.stato)); if (!qui.length) continue;
      const s = el("div", "sezione"), t = el("div", "titolo-col", titolo + " "); t.appendChild(el("span", "num conto", String(qui.length)));
      s.appendChild(t); qui.forEach(p => { const r = rigaPersona(L, p); r.dataset.req = p.req; if (!prima.has(p.req)) r.classList.add("nuova"); s.appendChild(r); }); box.appendChild(s);
    }
  }
  function aggiornaPersone(L) {
    for (const p of L.persone.values()) if (p.elPc && p.stato === "scarica" && p.elPc.isConnected) { const pc = p.misura ? Math.min(100, p.byte * 100 / p.misura) : 0; p.elPc.textContent = pc1(pc); p.elVel.textContent = velocita(p.velocita) + (p.velocita > 0 && resta((p.misura - p.byte) / p.velocita) ? " · " + resta((p.misura - p.byte) / p.velocita) : ""); p.elBarra.style.width = pc.toFixed(1) + "%"; }
  }

  // ---- riprendere dopo un riavvio: le condivisioni ancora valide ripartono; i file si rileggono dal disco (cambiati: impronta di nuovo)
  async function riprendiSalvate() {
    const tutte = await Archivio.tutte();
    const valide = [];
    for (const c of tutte) { if (chiusa(c) || !c.files.some(f => f.maniglia)) await Archivio.togli(c.id); else if (!Links.has(c.id)) valide.push(c); }
    if (!valide.length) return;
    valide.sort((a, b) => a.creata - b.creata);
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
    const disegnaRiprendi = () => {
      $("riprendi").hidden = !aspettano.length; if (!aspettano.length) return;
      const nf = aspettano.reduce((s, c) => s + c.files.filter(f => f.maniglia).length, 0);
      $("riprendiTesto").textContent = (aspettano.length === 1 ? T("1 link fermo", "1 link paused") : aspettano.length + T(" link fermi", " links paused")) + " · " + nFile(nf);
      const box = $("riprendiLista"); box.textContent = "";
      aspettano.forEach(c => { const v = el("div", "rp-voce"), x = tasto("piatto icona", "x", null, T("Scarta", "Discard")); x.onclick = () => scarta([c]); v.append(el("span", "rp-nome", nomeLink(c.files)), x); v.title = c.files.map(f => f.nome).join(", "); box.appendChild(v); });
      $("scartaTutti").hidden = aspettano.length < 2;
    };
    // scartare: il link si cancella dalla memoria locale; Annulla lo rimette
    const scarta = lista => {
      lista.forEach(c => { aspettano.splice(aspettano.indexOf(c), 1); Archivio.togli(c.id); }); disegnaRiprendi();
      notifica(lista.length === 1 ? T("Link scartato", "Link discarded") : lista.length + T(" link scartati", " links discarded"), () => { lista.forEach(c => { aspettano.push(c); Archivio.metti(c); }); disegnaRiprendi(); });
    };
    $("scartaTutti").onclick = () => scarta(aspettano.slice());
    disegnaRiprendi();
    $("riprendi").title = T("Il browser chiede il permesso di rileggere i file", "The browser asks for permission to read the files again");
    $("colonna").hidden = false; document.querySelector("main").classList.add("largo"); $("gestione").classList.add("doppia");
    avvisaThule("riprendere", { n: aspettano.length });
    $("riprendiTasto").onclick = async () => {
      $("riprendiTasto").disabled = true;
      const restano = [];
      for (const c of aspettano) { if (await permesso(c, true)) await riapri(c); else restano.push(c); }
      $("riprendiTasto").disabled = false;
      aspettano.splice(0, aspettano.length, ...restano); disegnaRiprendi();
      if (!restano.length) { disegnaColonna(); return; }
      $("riprendiTesto").textContent = T("Permesso negato · ", "Permission denied · ") + restano.length + " link" + (EN && restano.length > 1 ? "s" : "");
    };
  }
  async function riapri(c) {
    const voci = []; let cambiate = false;
    for (const f of c.files) {
      if (!f.maniglia) continue;
      let file; try { file = await f.maniglia.getFile(); } catch (e) { continue; }     // spostato o cancellato: quel file non c'e' piu'
      if (file.size !== f.misura || file.lastModified !== f.ultima) { f.misura = file.size; f.ultima = file.lastModified; f.sha256 = await sha256Di(file); cambiate = true; }
      voci.push({ nome: f.nome, misura: f.misura, sha256: f.sha256, maniglia: f.maniglia, anteprima: f.anteprima || null, file, leggi: async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()) });
    }
    if (!voci.length) { await Archivio.togli(c.id); return; }
    if (cambiate) await Archivio.metti(c);
    avviaCondivisione(c, voci, true);
  }

  // ---- una condivisione: la sua riga a sinistra, il Mittente, il salvataggio. Il dettaglio a destra la mostra quando e' scelta
  function avviaCondivisione(c, elenco, ripresa) {
    const L = { chat: [], chatDa: new Set(), nonLetti: 0, c, elenco, attiva: null, aperti: new Set(), persone: new Map(), perReq: new Map(), registro: [], scelti: new Set(), scheda: "file", firma: "" };
    Links.set(c.id, L);
    L.salva = () => { if (!chiusa(c)) Archivio.metti(c); else Archivio.togli(c.id); };
    L.annota = testo => { const x = { ora: ora(), testo }; L.registro.push(x); if (sel === c.id) $("dtRegistro").prepend(rigaRegistro(x)); };
    L.salva();
    const r = rigaLink(L); $("listaLink").insertBefore(r, $("evidenza").nextSibling); r.classList.add("nuova");
    L.annota((ripresa ? T("ripresi dopo il riavvio: ", "resumed after restart: ") : T("condivisi ", "shared ")) + elenco.map(f => f.nome).join(", ") + " (" + misura(elenco.reduce((s, f) => s + f.misura, 0)) + ")");
    // un link ripreso dopo il riavvio non ruba la vista a quello che si sta guardando
    if (!ripresa || sel === null && Links.size === 1) scegliLink(c.id); else disegnaColonna();
    const valida = () => chiusa(c);
    const persona = d => {
      const k = d.sessione ? "s:" + d.sessione : d.req;
      let p = L.persone.get(k);
      if (!p) {
        p = { req: d.req, nome: d.nome, dispositivo: dispositivo(d.dispositivo), stato: "attesa", byte: 0, velocita: 0, misura: 0 };
        // chi si era gia' preso un posto prima del riavvio non conta due volte e non deve chiedere di nuovo
        if (d.sessione && c.sessioni.includes(d.sessione)) { p.contato = true; p.giaAccettato = true; }
        L.persone.set(k, p);
      }
      p.req = d.req; L.perReq.set(d.req, p); return p;
    };
    const conta = (p, d) => { if (!p.contato) { c.scaricati++; p.contato = true; if (d && d.sessione && !c.sessioni.includes(d.sessione)) c.sessioni.push(d.sessione); L.salva(); } };
    const scala = p => { if (p.contato) { c.scaricati = Math.max(0, c.scaricati - 1); p.contato = false; L.salva(); } };
    const controllaChiusa = () => { if (chiusa(c) && !L.tolta) { L.tolta = true; Archivio.togli(c.id); if (sel === c.id) disegnaDettaglio(L); } };
    // un battito al secondo: scadenza, presenza, velocita'
    L.giro = setInterval(() => { controllaChiusa(); aggiornaRiga(L); if (sel === c.id) { aggiornaTesta(L); aggiornaPersone(L); } }, 1000);
    (async () => {
      try {
        const accetta = d => { const p = persona(d); conta(p, d); p.stato = "accettato"; L.annota(T("scarica «", "downloading: «") + d.nome + "» (" + dispositivo(d.dispositivo) + ")"); aggiornaLink(L); return Promise.resolve(true); };
        L.attiva = await C.Mittente({
          id: c.id, segreto: c.segreto, get files() { return L.elenco; }, valida,
          // «Chiedi prima di mandare»: acceso, ogni richiesta aspetta Accetta/Rifiuta; spento, chi ha il link scarica subito (dentro scadenza e massimo)
          chiedi: d => !c.chiedere ? accetta(d) : new Promise(ok => {
            const p = persona(d);
            if (p.giaAccettato) { conta(p, d); p.stato = "accettato"; L.annota("«" + d.nome + T("» si è ricollegato", "» reconnected")); aggiornaLink(L); return ok(true); }   // gia' accettato: riprende senza richiedere
            p.stato = "attesa";
            p.decidi = v => { if (p.stato !== "attesa") return; clearTimeout(p.timer); p.decidi = null;
              if (v) { conta(p, d); p.giaAccettato = true; p.stato = "accettato"; } else p.stato = "rifiutato";
              L.annota((v ? T("accettata", "accepted") : T("rifiutata", "declined")) + T(" la richiesta di «", " the request from «") + d.nome + "» (" + dispositivo(d.dispositivo) + ")"); aggiornaLink(L); ok(v); };
            p.timer = setTimeout(() => p.decidi && p.decidi(false), 5 * 60 * 1000);
            aggiornaLink(L);
            avvisaThule("richiesta", { nome: d.nome, file: L.elenco.length === 1 ? L.elenco[0].nome : nFile(L.elenco.length) });
          }),
          accetta,
          // la chat: un messaggio da chi ha il link; si risponde a tutti quelli che hanno scritto
          chat: d => { L.chatDa.add(d.da); L.chat.push({ chi: d.nome || T("Anonimo", "Anonymous"), testo: d.testo, ora: ora(), mio: false }); if (sel !== L.c.id || L.scheda !== "chat" || modo !== "invia" || document.hidden) { L.nonLetti++; notifica("«" + (d.nome || T("Anonimo", "Anonymous")) + "»: " + d.testo.slice(0, 60)); avvisaThule("chat", { nome: d.nome || T("Anonimo", "Anonymous") }); } disegnaChat(L); aggiornaLink(L); aggiornaTitolo(); },
          evento: (tipo, d) => {
            const p0 = d.req ? L.perReq.get(d.req) : null, p = p0 && p0.req === d.req ? p0 : null;
            if (tipo === "inizio") { L.aperti.add(d.req); if (p) { p.stato = "scarica"; p.byte = p.b0 = d.da || 0; p.misura = d.misura; p.fileOra = d.file; p.tInizio = 0; } }   // da: ripreso a meta'
            else if (tipo === "avanzamento" && p) { const t = Date.now(); if (!p.tInizio) p.tInizio = t; else p.velocita = (d.byte - (p.b0 || 0)) * 1000 / Math.max(1, t - p.tInizio); p.byte = d.byte; }   // media dall'inizio: all'avvio si riempie solo il buffer
            else if (tipo === "finito") { L.aperti.delete(d.req); if (p) { const ok = p.okF || (p.okF = new Set()), ko = p.koF || (p.koF = new Set()); if (d.ok) { ok.add(d.indice); ko.delete(d.indice); } else ko.add(d.indice); p.fileFatti = ok.size; p.fileKo = ko.size; p.stato = "accettato"; } L.annota("«" + d.file + (d.ok ? T("» scaricato e verificato da «", "» downloaded and verified by «") : T("» NON verificato da «", "» NOT verified by «")) + d.nome + "»"); }
            else if (tipo === "chiuso" && p) {
              const ok = (p.fileFatti || 0) > 0 && !p.fileKo; p.stato = ok ? "scaricato" : "errore";
              if (!ok) scala(p);
              avvisaThule(ok ? "finito" : "errore", { nome: d.nome, ok, file: nFile(p.fileFatti || 0) });
            }
            // collegamento caduto a meta': la riga resta in «In corso» (chi riceve si ricollega da solo e riprende); il posto torna libero finche' non torna
            else if (tipo === "errore") {
              L.aperti.delete(d.req); if (p0 && !p) { aggiornaLink(L); return; }   // il collegamento vecchio di chi si e' gia' ricollegato
              if (p && (p.stato === "scarica" || p.stato === "accettato")) { scala(p); p.stato = p.interrotto ? "interrotto" : "caduto"; }
              L.annota(p && p.interrotto ? T("hai fermato il download di «", "you stopped the download of «") + p.nome + "»" : p ? T("collegamento con «", "connection with «") + p.nome + T("» perso", "» lost") : T("errore: ", "error: ") + d.testo);
            }
            else if (tipo === "negata") { if (p && p.stato === "attesa") p.stato = "rifiutato"; L.annota(T("negata a «", "denied to «") + d.nome + "»: " + d.perche); }
            if (tipo === "avanzamento") { if (sel === c.id) aggiornaPersone(L); return; }
            aggiornaLink(L);
          }
        });
        aggiornaLink(L);
      } catch (e) { L.errore = e.message; L.annota(T("errore di rete: ", "network error: ") + e.message); aggiornaLink(L); }
    })();
    L.revoca = () => { c.revocata = true; if (L.attiva) L.attiva.chiudi(); L.annota(T("revocato", "revoked")); Archivio.togli(c.id); L.tolta = true; L.scelti.clear(); aggiornaLink(L); if (sel === c.id) disegnaDettaglio(L); };
    return L;
  }
  // chiudere la pagina: si avvisa solo se qualcuno sta scaricando ADESSO (le condivisioni si ricordano e ripartono)
  window.addEventListener("beforeunload", e => { for (const L of Links.values()) if (inCorso(L) > 0) { e.preventDefault(); e.returnValue = ""; return; } });

  if (navigator.serviceWorker) navigator.serviceWorker.register(/\/f\/(index\.html)?$/.test(location.pathname) ? "../sw.js" : "sw.js").catch(() => {});
  // «Installa come app» (Chrome, Edge): un collegamento con la sua icona, in una finestra sua; dentro Thule non serve
  // dentro Thule: «Apri con Thule» (thule://ricevi) arriva come messaggio dal ponte, gia' controllato da Thule; qui si ricontrolla.
  // Si passa a Ricevi; i link che si stanno mandando continuano nella zona Invia
  if (thule) thule.addEventListener("message", ev => {
    const m = ev.data || {};
    if (m.cmd === "manda") { const h = Array.from(ev.additionalObjects || []).filter(x => x && (x.kind === "file" || x.kind === "directory")); if (h.length && aggiungiDaThule) aggiungiDaThule(h).catch(() => {}); return; }
    if (m.cmd !== "ricevi" || typeof m.link !== "string") return;
    const i = m.link.indexOf("#v1."); if (i < 0) return;
    apriRicevuto(m.link.slice(i));
  });
  // avvio: la zona Invia lavora sempre (i link salvati ripartono); un link nell'indirizzo apre Ricevi
  const pronta = () => requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("vista-pronta")));
  Promise.race([manda(), new Promise(r => setTimeout(r, 800))]).then(pronta, pronta);
  if (location.hash.startsWith("#v1.")) ricevi(location.hash); else scegliModo("invia");
  avvisaThule("pronta", {});
})();
