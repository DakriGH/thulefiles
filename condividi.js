// condividi.js — il trasferimento di ThuleFiles. UNO SOLO per chi manda e chi riceve, nel browser o dentro Thule (copia locale degli stessi
// file). Nessuna libreria: WebCrypto, WebSocket, RTCPeerConnection.
//
// Sicurezza:
//  - Link  https://<pagina>/#v1.<id 16 byte>.<segreto 32 byte> (base64url): il frammento non va mai a un server.
//  - Dal segreto (HKDF-SHA256): AES-GCM-256 per il contenuto, AES-GCM-256 per la segnalazione, HMAC per segnalazione e stretta di mano,
//    HMAC per l'argomento e il nome di chi manda (non si indovinano senza il segreto).
//  - Segnalazione: broker MQTT pubblici, di terzi (HiveMQ e Mosquitto, tutti e due insieme). Ogni messaggio e' cifrato e autenticato col
//    segreto, con nonce e ora contro la ripetizione; QoS 0, mai trattenuto dal broker. Il broker non vede nemmeno gli SDP.
//    Il canale dati e' WebRTC (DTLS); dentro, il file e' cifrato di nuovo.
//  - Stretta di mano sfida/risposta nei due versi prima di qualunque dato; poi chi manda vede chi chiede e accetta o rifiuta.
//  - Pezzi da 64 KiB cifrati con AES-GCM: nonce = prefisso casuale di 4 byte (uno per scaricamento) + indice a 8 byte; dati aggiunti
//    = id|indice|totale. Un pezzo cambiato fa fallire la decifratura e lo scaricamento si ferma. Alla fine SHA-256 del file confrontato.
//  - (12/2026) Corsie: con un mittente nuovo (manifesto.corsie) chi riceve apre fino a 8 connessioni WebRTC (ognuna col suo controllo
//    di congestione: su internet una sola si ferma a ~1 MB/s) e chiede i blocchi da 4 MiB («dammi»). Le corsie in piu' si negoziano
//    DENTRO il canale gia' autenticato. Stessi pezzi, stesso nonce e stessi dati aggiunti; ogni blocco si serve una volta sola per
//    prefisso. Se il collegamento cade, chi riceve si ricollega (stretta di mano da capo, prefisso nuovo) e riprende dal primo blocco
//    non ancora scritto. Verso una pagina vecchia si resta a una connessione sola, come prima.
"use strict";
(function (glob) {
  const VERSIONE = 1, PEZZO = 64 * 1024, BLOCCO = 64, CORSIE = 8, AVANTI = 24;   // blocco = 64 pezzi = 4 MiB; avanti: blocchi in memoria al massimo
  const BROKER = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];     // pubblici, di terzi: vedono solo messaggi cifrati
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }];
  const te = new TextEncoder(), td = new TextDecoder();
  const cs = crypto.subtle;

  // ---------------- attrezzi
  function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function deb64(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function casuale(n) { const u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
  function unisci(...pezzi) { let n = 0; for (const p of pezzi) n += p.length; const u = new Uint8Array(n); let o = 0; for (const p of pezzi) { u.set(p, o); o += p.length; } return u; }
  function hex(u8) { return Array.from(u8, b => b.toString(16).padStart(2, "0")).join(""); }
  function uguali(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
  function attendi(ms) { return new Promise(r => setTimeout(r, ms)); }

  // ---------------- il link
  function leggiLink(testo) {
    const h = (testo.indexOf("#") >= 0 ? testo.slice(testo.indexOf("#") + 1) : testo).trim();
    const p = h.split(".");
    if (p.length !== 3 || p[0] !== "v1") throw new Error("link non valido");
    const id = deb64(p[1]), segreto = deb64(p[2]);
    if (id.length !== 16 || segreto.length !== 32) throw new Error("link non valido");
    return { id: p[1], idB: id, segreto };
  }
  function faiLink(base, id, segretoB64) { return base + "#v1." + id + "." + segretoB64; }

  // ---------------- le chiavi
  async function chiavi(segreto, idB) {
    const base = await cs.importKey("raw", segreto, "HKDF", false, ["deriveKey", "deriveBits"]);
    const der = (info, uso) => cs.deriveKey({ name: "HKDF", hash: "SHA-256", salt: unisci(te.encode("thule-condividi-v1|"), idB), info: te.encode(info) },
      base, uso === "aes" ? { name: "AES-GCM", length: 256 } : { name: "HMAC", hash: "SHA-256", length: 256 }, false, uso === "aes" ? ["encrypt", "decrypt"] : ["sign", "verify"]);
    const k = { enc: await der("contenuto", "aes"), auth: await der("autenticazione", "hmac"), nome: await der("nome", "hmac"), segnale: await der("segnalazione", "aes") };
    k.argomento = hex(new Uint8Array(await cs.sign("HMAC", k.nome, te.encode("argomento")))).slice(0, 32);
    const n = new Uint8Array(await cs.sign("HMAC", k.nome, te.encode("mittente")));
    k.mittente = "thule-" + hex(n.slice(0, 16));
    return k;
  }
  async function mac(k, ...parti) { return b64(new Uint8Array(await cs.sign("HMAC", k.auth, te.encode(parti.join("|"))))); }
  async function macGiusto(k, firma, ...parti) { try { return await cs.verify("HMAC", k.auth, deb64(firma), te.encode(parti.join("|"))); } catch (e) { return false; } }
  async function cifraJson(k, obj, ad) { const iv = casuale(12); const ct = new Uint8Array(await cs.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(ad) }, k.enc, te.encode(JSON.stringify(obj)))); return { iv: b64(iv), ct: b64(ct) }; }
  async function decifraJson(k, o, ad) { const pt = await cs.decrypt({ name: "AES-GCM", iv: deb64(o.iv), additionalData: te.encode(ad) }, k.enc, deb64(o.ct)); return JSON.parse(td.decode(pt)); }
  function nonce(prefisso, i) { const u = new Uint8Array(12); u.set(prefisso, 0); const v = new DataView(u.buffer); v.setUint32(4, Math.floor(i / 0x100000000)); v.setUint32(8, i >>> 0); return u; }
  function adPezzo(id, i, tot) { return te.encode("pezzo|" + id + "|" + i + "|" + tot); }

  // ---------------- SHA-256 a pezzi (WebCrypto non lo fa in streaming, e il file puo' essere grande quanto vuoi)
  function Sha256() {
    const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const W = new Uint32Array(64), buf = new Uint8Array(64); let nb = 0, tot = 0;
    function blocco(d, o) {
      for (let i = 0; i < 16; i++) W[i] = (d[o + i * 4] << 24) | (d[o + i * 4 + 1] << 16) | (d[o + i * 4 + 2] << 8) | d[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + W[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10)) + W[i - 16]; }
      let a = H[0], b = H[1], c = H[2], e = H[4], f = H[5], g = H[6], h = H[7], dd = H[3];
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (dd + t1) | 0; dd = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += dd; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    this.aggiungi = function (d) {
      tot += d.length; let i = 0;
      if (nb > 0) { while (nb < 64 && i < d.length) buf[nb++] = d[i++]; if (nb === 64) { blocco(buf, 0); nb = 0; } }
      for (; i + 64 <= d.length; i += 64) blocco(d, i);
      while (i < d.length) buf[nb++] = d[i++];
    };
    this.fine = function () {
      const bits = tot * 8, pad = new Uint8Array(((nb < 56) ? 56 : 120) - nb + 8); pad[0] = 0x80;
      const v = new DataView(pad.buffer); v.setUint32(pad.length - 8, Math.floor(bits / 0x100000000)); v.setUint32(pad.length - 4, bits >>> 0);
      this.aggiungi(pad); const out = new Uint8Array(32); const ov = new DataView(out.buffer); for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]); return hex(out);
    };
  }

  // ---------------- la segnalazione: broker MQTT pubblici su WebSocket (HiveMQ e Mosquitto, di terzi), con un client MQTT 3.1.1 scritto qui.
  // Ci si collega a TUTTI E DUE insieme: chi manda e chi riceve si incontrano anche se uno dei due e' giu'. Ogni pari ha la sua «casella»:
  // l'argomento thulefiles/v1/<HMAC dal segreto>/<id>. Ogni messaggio e' cifrato AES-GCM con la chiave dal segreto; mittente, destinatario,
  // nonce e ora sono dati autenticati. Si scartano i messaggi gia' visti o fuori da ±2 minuti. QoS 0, mai «retained».
  function Mqtt(url, clientId, suMessaggio, suStato) {
    let ws = null, buf = new Uint8Array(0), battito = null, idPacchetto = 1; const iscritti = [];
    const str = s => { const b = te.encode(s); return unisci(new Uint8Array([b.length >> 8, b.length & 255]), b); };
    const lung = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return new Uint8Array(o); };
    const pacchetto = (tipo, corpo) => unisci(new Uint8Array([tipo]), lung(corpo.length), corpo);
    const invia = p => { if (ws && ws.readyState === 1) ws.send(p); };
    this.connesso = false;
    this.apri = () => new Promise((ok, ko) => {
      try { ws = new WebSocket(url, ["mqtt"]); } catch (e) { return ko(e); }
      ws.binaryType = "arraybuffer";
      const t = setTimeout(() => { ko(new Error("broker lento")); try { ws.close(); } catch (e) {} }, 10000);
      ws.onopen = () => invia(pacchetto(0x10, unisci(str("MQTT"), new Uint8Array([4, 0x02, 0, 60]), str(clientId))));   // CONNECT, sessione pulita, keepalive 60 s
      ws.onmessage = ev => {
        buf = unisci(buf, new Uint8Array(ev.data));
        for (;;) {
          if (buf.length < 2) break;
          let n = 0, molt = 1, i = 1, d;
          do { if (i >= buf.length) return; d = buf[i++]; n += (d & 127) * molt; molt *= 128; } while (d & 128);
          if (buf.length < i + n) break;
          const tipo = buf[0] >> 4, corpo = buf.slice(i, i + n); buf = buf.slice(i + n);
          if (tipo === 2) {          // CONNACK
            clearTimeout(t);
            if (corpo[1] !== 0) { ko(new Error("broker: connessione rifiutata " + corpo[1])); return; }
            this.connesso = true; iscritti.forEach(a => this.iscrivi(a, true));
            battito = setInterval(() => invia(new Uint8Array([0xC0, 0])), 30000);
            ok();
          } else if (tipo === 3) {   // PUBLISH (QoS 0: niente id di pacchetto)
            const lt = (corpo[0] << 8) | corpo[1], argomento = td.decode(corpo.slice(2, 2 + lt));
            suMessaggio(argomento, corpo.slice(2 + lt));
          }
        }
      };
      ws.onerror = () => { clearTimeout(t); ko(new Error("broker non raggiungibile")); };
      ws.onclose = () => { this.connesso = false; if (battito) clearInterval(battito); battito = null; if (suStato) suStato("chiuso"); };
    });
    this.iscrivi = (argomento, gia) => {
      if (!gia) iscritti.push(argomento);
      if (!this.connesso) return;
      const id = idPacchetto++ & 0xffff;
      invia(pacchetto(0x82, unisci(new Uint8Array([id >> 8, id & 255]), str(argomento), new Uint8Array([0]))));   // SUBSCRIBE, QoS 0
    };
    this.disiscrivi = argomento => {
      const k = iscritti.indexOf(argomento); if (k >= 0) iscritti.splice(k, 1);
      const id = idPacchetto++ & 0xffff;
      invia(pacchetto(0xA2, unisci(new Uint8Array([id >> 8, id & 255]), str(argomento))));
    };
    this.pubblica = (argomento, dati) => invia(pacchetto(0x30, unisci(str(argomento), dati)));      // PUBLISH QoS 0, retain 0
    this.chiudi = () => { try { invia(new Uint8Array([0xE0, 0])); if (battito) clearInterval(battito); ws && ws.close(); } catch (e) {} };
  }

  function Segnale(id, k) {
    this.id = id; const ascolta = [], visti = new Map(); let casella = null, chiuso = false;
    const base = "thulefiles/v1/" + k.argomento + "/";
    const suMessaggio = async (argomento, dati) => {
      if (argomento !== casella) return;
      let b; try { b = JSON.parse(td.decode(dati)); } catch (e) { return; }
      if (!b || b.a !== id || typeof b.n !== "string" || typeof b.t !== "number") return;
      if (Math.abs(Date.now() - b.t) > 120000 || visti.has(b.n)) return;      // contro la ripetizione
      let m;
      try { m = JSON.parse(td.decode(await cs.decrypt({ name: "AES-GCM", iv: deb64(b.iv), additionalData: te.encode("segnale|" + b.da + "|" + b.a + "|" + b.n + "|" + b.t) }, k.segnale, deb64(b.x)))); }
      catch (e) { return; }                                                   // non cifrato col nostro segreto: ignorato
      visti.set(b.n, b.t); if (visti.size > 2000) { const v = Date.now() - 130000; visti.forEach((t, n) => { if (t < v) visti.delete(n); }); }
      if (diagnosi) diagnosi(id.slice(0, 12) + " riceve " + m.type);
      ascolta.forEach(f => f({ type: m.type, src: b.da, payload: m.payload }));
    };
    const broker = BROKER.map(u => new Mqtt(u, "tf" + hex(casuale(8)), suMessaggio, null));
    this.su = f => ascolta.push(f);
    const collega = b => { b._apre = true; return b.apri().then(() => { if (!b._iscritto) { b.iscrivi(casella); b._iscritto = true; } return true; }).catch(e => { if (diagnosi) diagnosi("broker: " + e.message); return false; }).finally(() => { b._apre = false; }); };
    let guardia = null;
    this.inLinea = () => broker.some(b => b.connesso);
    this.apri = async () => {
      casella = base + id;
      // un broker caduto (rete persa, PC in sospensione) si riapre da solo: chi manda resta raggiungibile
      guardia = setInterval(() => { if (!chiuso) broker.forEach(b => { if (!b.connesso && !b._apre) collega(b); }); }, 10000);
      const tentativi = broker.map(collega);
      // basta UNO collegato per partire; l'altro, se arriva, si aggiunge da solo
      const uno = await new Promise(ok => { let n = 0; tentativi.forEach(t => t.then(v => { if (v) ok(true); else if (++n === tentativi.length) ok(false); })); });
      if (!uno) throw new Error("nessun servizio di segnalazione raggiungibile");
      await attendi(400);       // il tempo di far arrivare la SUBSCRIBE prima di mandare
    };
    this.manda = async (type, dst, payload) => {
      if (chiuso) return;
      const n = b64(casuale(12)), t = Date.now(), iv = casuale(12);
      const x = new Uint8Array(await cs.encrypt({ name: "AES-GCM", iv, additionalData: te.encode("segnale|" + id + "|" + dst + "|" + n + "|" + t) }, k.segnale, te.encode(JSON.stringify({ type, payload }))));
      const dati = te.encode(JSON.stringify({ da: id, a: dst, n, t, iv: b64(iv), x: b64(x) }));
      broker.forEach(b => { if (b.connesso) b.pubblica(base + dst, dati); });
    };
    this.stacca = () => { if (casella) broker.forEach(b => { if (b.connesso) b.disiscrivi(casella); }); };
    this.chiudi = () => { chiuso = true; if (guardia) clearInterval(guardia); this.stacca(); broker.forEach(b => b.chiudi()); };
  }

  // la connessione WebRTC con la segnalazione autenticata: ogni SDP e candidato porta l'HMAC (conn, tipo, contenuto)
  let diagnosi = null;      // solo collaudo: funzione(testo) per seguire segnalazione e ICE
  function nuovaConnessione(k, segnale, altro, conn, iniziatore, ice) {
    const pc = new RTCPeerConnection(ice || { iceServers: ICE });
    if (diagnosi) { pc.oniceconnectionstatechange = () => diagnosi((iniziatore ? "R" : "M") + " ice " + pc.iceConnectionState); pc.onicegatheringstatechange = () => diagnosi((iniziatore ? "R" : "M") + " raccolta " + pc.iceGatheringState); }
    pc.onicecandidate = async ev => {
      if (!ev.candidate) return;
      const c = JSON.stringify(ev.candidate);
      segnale.manda("CANDIDATE", altro, { conn, c, mac: await mac(k, "candidato", conn, c) });
    };
    return pc;
  }
  // i candidati arrivano spesso PRIMA dell'offerta o della risposta (trickle ICE): si tengono da parte finche' la descrizione remota non c'e'
  async function candidato(k, pc, p) {
    if (!(await macGiusto(k, p.mac, "candidato", p.conn, p.c))) return;
    if (!pc.remoteDescription) { (pc._pendenti || (pc._pendenti = [])).push(p.c); return; }
    try { await pc.addIceCandidate(JSON.parse(p.c)); } catch (e) {}
  }
  async function remota(pc, desc) {
    await pc.setRemoteDescription(desc);
    for (const c of (pc._pendenti || [])) try { await pc.addIceCandidate(JSON.parse(c)); } catch (e) {}
    pc._pendenti = [];
  }
  function canaleAperto(dc) { return new Promise((ok, ko) => { if (dc.readyState === "open") return ok(); dc.onopen = () => ok(); setTimeout(() => ko(new Error("il collegamento diretto non si apre")), 30000); }); }
  function prossimo(dc) {
    // il prossimo messaggio del canale (testo JSON o pezzo binario)
    return new Promise((ok, ko) => {
      const coda = dc._coda || (dc._coda = []), attesa = dc._attesa || (dc._attesa = []);
      if (!dc._agganciato) {
        dc._agganciato = true; dc.binaryType = "arraybuffer";
        dc.onmessage = ev => { const v = typeof ev.data === "string" ? JSON.parse(ev.data) : new Uint8Array(ev.data); if (dc._filtro && typeof ev.data === "string" && dc._filtro(v)) return; if (attesa.length) attesa.shift().ok(v); else coda.push(v); };
        dc.onclose = () => { dc._chiuso = true; while (attesa.length) attesa.shift().ko(new Error("collegamento chiuso")); };
      }
      if (coda.length) return ok(coda.shift());
      if (dc._chiuso) return ko(new Error("collegamento chiuso"));
      attesa.push({ ok, ko });
    });
  }
  function chiudiCanale(dc) { if (!dc) return; try { dc.close(); } catch (e) {} if (!dc._chiuso) { dc._chiuso = true; const a = dc._attesa || []; while (a.length) a.shift().ko(new Error("collegamento chiuso")); } }
  // una corsia in piu': la sua offerta, la risposta e i candidati passano nel canale principale, gia' autenticato dalla stretta di mano
  function pcCorsia(ice, dc, c) {
    const pc = new RTCPeerConnection(ice || { iceServers: ICE });
    pc.onicecandidate = ev => { if (ev.candidate && dc.readyState === "open") dc.send(JSON.stringify({ t: "corsia-c", c, x: JSON.stringify(ev.candidate) })); };
    return pc;
  }
  async function candCorsia(pc, x) {
    if (typeof x !== "string" || x.length > 2000) return;
    if (!pc.remoteDescription) { (pc._pendenti || (pc._pendenti = [])).push(x); return; }
    try { await pc.addIceCandidate(JSON.parse(x)); } catch (e) {}
  }
  function definitivo(perche) { const e = new Error(perche); e.definitivo = true; return e; }
  async function svuota(dc) { while (dc.bufferedAmount > 4 * 1024 * 1024) if (dc.readyState !== "open") throw new Error("collegamento chiuso"); else await new Promise(r => { dc.bufferedAmountLowThreshold = 1024 * 1024; dc.onbufferedamountlow = () => r(); setTimeout(r, 1000); }); }
  // il tipo di dispositivo, l'unica cosa (oltre al nome facoltativo) che chi scarica fa sapere a chi manda. Da una versione vecchia
  // arriva ancora il browser completo: se ne ricava solo il tipo, e il resto si butta. L'IP non si calcola, non si mostra, non si salva
  const DISPOSITIVI = ["windows", "mac", "iphone", "ipad", "android", "linux", "altro"];
  function tipoDispositivo(s) {
    s = String(s || "");
    if (DISPOSITIVI.indexOf(s) >= 0) return s;
    return /iPhone/.test(s) ? "iphone" : /iPad/.test(s) ? "ipad" : /Android/.test(s) ? "android" : /Windows/.test(s) ? "windows" : /Mac OS|Macintosh/.test(s) ? "mac" : /Linux|CrOS/.test(s) ? "linux" : "altro";
  }

  // ================= chi MANDA: ascolta sul nome derivato dal segreto, fa la stretta di mano, chiede a chi manda di accettare, manda i pezzi
  // opz: { id, segreto(b64), nome, misura, sha256, leggi(inizio, fine) -> Promise<Uint8Array>, valida() -> null | "scaduto"/"revocato"/"esaurito",
  //        chiedi({req, nome, dispositivo, sessione}) -> Promise<bool>, evento(tipo, dati), manometti(bool, solo collaudo) }
  async function Mittente(opz) {
    const idB = deb64(opz.id), k = await chiavi(deb64(opz.segreto), idB);
    const segnale = new Segnale(k.mittente, k), conn = {}, inAnticipo = {}, fermati = new Set(), sessioniFerme = new Set(), avvio = Date.now();
    segnale.su(async m => {
      const p = m.payload || {};
      if (m.type === "PING") {
        if (typeof p.nonce !== "string" || p.nonce.length > 40 || !(await macGiusto(k, p.mac, "ping", p.nonce))) return;
        const no = opz.valida() || "";
        segnale.manda("PONG", m.src, { nonce: p.nonce, da: avvio, no, mac: await mac(k, "pong", p.nonce, avvio, no) });
      } else if (m.type === "OFFER") {
        if (!p.conn || conn[p.conn] || !(await macGiusto(k, p.mac, "offerta", p.conn, p.sdp))) { opz.evento("ignorata", { motivo: "offerta senza la firma giusta" }); return; }
        const pc = nuovaConnessione(k, segnale, m.src, p.conn, false, opz.ice); conn[p.conn] = pc;
        pc._pendenti = (inAnticipo[p.conn] || []).map(x => x.c); delete inAnticipo[p.conn];   // candidati arrivati prima dell'offerta (gia' verificati)
        pc.ondatachannel = ev => servi(ev.channel, pc, p.conn).catch(e => opz.evento("errore", { req: p.conn, testo: e.message })).finally(() => { try { pc.close(); } catch (e) {} delete conn[p.conn]; });
        await remota(pc, { type: "offer", sdp: p.sdp });
        const r = await pc.createAnswer(); await pc.setLocalDescription(r);
        segnale.manda("ANSWER", m.src, { conn: p.conn, sdp: r.sdp, mac: await mac(k, "risposta", p.conn, r.sdp) });
      } else if (m.type === "CANDIDATE" && p.conn) {
        if (conn[p.conn]) await candidato(k, conn[p.conn], p);
        else if (await macGiusto(k, p.mac, "candidato", p.conn, p.c)) { const q = inAnticipo[p.conn] || (inAnticipo[p.conn] = []); if (q.length < 50) q.push(p); }
      }
      else if (m.type === "CHIUSO") opz.evento("segnale-chiuso", {});
      // la chat: messaggi brevi cifrati col segreto del link (come tutta la segnalazione), da chi ha il link a chi manda
      else if (m.type === "CHAT" && opz.chat && typeof p.testo === "string" && p.testo.length <= 2000) opz.chat({ da: m.src, nome: String(p.nome || "").slice(0, 60), testo: p.testo });
    });
    async function servi(dc, pc, req) {
      await canaleAperto(dc);
      const ciao = await prossimo(dc);
      if (ciao.t !== "ciao" || ciao.v !== VERSIONE || !ciao.nR) throw new Error("saluto sconosciuto");
      const nS = b64(casuale(16));
      dc.send(JSON.stringify({ t: "sfida", nS, mac: await mac(k, "S", ciao.nR, nS) }));
      const chi = await prossimo(dc);
      if (chi.t !== "chi" || !(await macGiusto(k, chi.mac, "R", nS, ciao.nR))) { dc.send(JSON.stringify({ t: "no", perche: "segreto" })); throw new Error("stretta di mano fallita: segreto sbagliato"); }
      const dati = await decifraJson(k, chi.dati, "chi|" + nS);
      const nome = String(dati.nome || "").slice(0, 60) || "(senza nome)", dispositivo = tipoDispositivo(dati.dispositivo || String(dati.browser || "").slice(0, 300)), sessione = String(dati.sessione || "").slice(0, 40);
      // fermato con «Interrompi»: la stessa pagina non riprende ricollegandosi
      if (sessione && sessioniFerme.has(sessione)) { dc.send(JSON.stringify({ t: "no", perche: "interrotto" })); opz.evento("negata", { req, nome, perche: "interrotto" }); return; }
      let no = opz.valida();
      if (no) { dc.send(JSON.stringify({ t: "no", perche: no })); opz.evento("negata", { req, nome, perche: no }); return; }
      // «Chiedi prima di mandare»: se c'e' chiedi, decide chi manda; altrimenti si accetta da soli (dentro scadenza e massimo)
      const si = await (opz.chiedi ? opz.chiedi({ req, nome, dispositivo, sessione }) : opz.accetta({ req, nome, dispositivo, sessione }));
      no = opz.valida();
      if (no === "esaurito") no = null;      // lo scaricamento appena accettato conta gia' nel numero: qui contano solo revoca e scadenza
      if (!si || no) { dc.send(JSON.stringify({ t: "no", perche: no || "rifiutato" })); opz.evento("negata", { req, nome, perche: no || "rifiutato" }); return; }
      const files = opz.files;
      // le corsie in piu' (chi riceve le apre dopo il «si»): negoziate nel canale principale, al massimo CORSIE - 1
      const corsie = new Map(); let attuale = null, fermo = null;
      dc._filtro = v => {
        if (v.t === "corsia") { if (Number.isInteger(v.c) && v.c > 0 && v.c < CORSIE && !corsie.has(v.c) && typeof v.sdp === "string" && v.sdp.length < 20000) apriCorsia(v.c, v.sdp).catch(() => {}); return true; }
        if (v.t === "corsia-c") { const x = corsie.get(v.c); if (x) candCorsia(x.pc, v.x); return true; }
        return false;
      };
      async function apriCorsia(c, sdp) {
        const pc2 = pcCorsia(opz.ice, dc, c), x = { pc: pc2, dc: null }; corsie.set(c, x);
        pc2.ondatachannel = ev => { x.dc = ev.channel; serviCorsia(ev.channel).catch(() => {}).finally(() => { chiudiCanale(ev.channel); try { pc2.close(); } catch (e) {} }); };
        await remota(pc2, { type: "offer", sdp });
        const r = await pc2.createAnswer(); await pc2.setLocalDescription(r);
        dc.send(JSON.stringify({ t: "corsia-r", c, sdp: r.sdp }));
      }
      async function serviCorsia(cdc) { await canaleAperto(cdc); for (;;) { const x = await prossimo(cdc); if (x.t !== "dammi") return; await serviBlocco(cdc, x); } }
      // un blocco chiesto da chi riceve, su una corsia qualunque: ogni blocco UNA volta sola per prefisso (mai lo stesso nonce due volte)
      async function serviBlocco(cdc, x) {
        const a = attuale;
        if (!a || x.indice !== a.ind || !Number.isInteger(x.b) || x.b < a.da || x.b * BLOCCO >= a.tot || a.serviti.has(x.b)) throw new Error("richiesta di blocco non valida");
        a.serviti.add(x.b);
        const f = a.f, i0 = x.b * BLOCCO, i1 = Math.min(a.tot, i0 + BLOCCO), pezzi = await f.leggi(i0 * PEZZO, Math.min(f.misura, i1 * PEZZO));
        for (let j = i0; j < i1; j++) {
          if (!fermo && opz.valida() === "revocato") fermo = "revocato";
          if (!fermo && fermati.has(req)) { fermati.delete(req); fermo = "interrotto"; if (sessione) sessioniFerme.add(sessione); }
          if (fermo) { try { cdc.send(JSON.stringify({ t: "no", perche: fermo })); } catch (e) {} setTimeout(() => chiudiCanale(dc), 300); throw new Error(fermo === "revocato" ? "revocato durante lo scaricamento" : "interrotto da chi manda"); }
          const pt = pezzi.subarray((j - i0) * PEZZO, Math.min(pezzi.length, (j - i0 + 1) * PEZZO));
          const ct = new Uint8Array(await cs.encrypt({ name: "AES-GCM", iv: nonce(a.prefisso, j), additionalData: adPezzo(opz.id + "|" + a.ind, j, a.tot) }, k.enc, pt));
          if (opz.manometti && opz.manometti() && j === 0) ct[ct.length >> 1] ^= 1;     // solo collaudo: un pezzo cambiato in viaggio
          await svuota(cdc); cdc.send(ct);
          if (++a.inviati % 16 === 0 || a.inviati === a.tot) opz.evento("avanzamento", { req, indice: a.ind, fatti: a.inviati, totale: a.tot, byte: Math.min(f.misura, a.inviati * PEZZO), misura: f.misura });
        }
      }
      try {
      dc.send(JSON.stringify({ t: "si", manifesto: await cifraJson(k, { files: files.map(f => ({ nome: f.nome, misura: f.misura, sha256: f.sha256, totale: Math.max(1, Math.ceil(f.misura / PEZZO)), anteprima: typeof f.anteprima === "string" && f.anteprima.length < 40000 ? f.anteprima : undefined })), pezzo: PEZZO, corsie: CORSIE }, "manifesto|" + nS) }));
      // chi riceve chiede un file alla volta («via», indice) finche' non dice «basta»; ogni file ha il suo prefisso casuale (nonce mai ripetuti)
      for (;;) {
        const via = await prossimo(dc);
        if (via.t !== "via" || !(via.indice >= 0 && via.indice < files.length)) break;
        const ind = via.indice, f = files[ind], tot = Math.max(1, Math.ceil(f.misura / PEZZO)), prefisso = casuale(4);
        if (via.blocchi) {
          // chi riceve nuovo: chiede lui i blocchi, su tutte le corsie; «da» = primo blocco che gli manca (ripresa dopo una caduta)
          const da = via.da === undefined ? 0 : via.da;
          if (!Number.isInteger(da) || da < 0 || da * BLOCCO >= tot) break;
          attuale = { ind, f, tot, prefisso, da, serviti: new Set(), inviati: da * BLOCCO };
          dc.send(JSON.stringify({ t: "file", indice: ind, prefisso: b64(prefisso) }));
          opz.evento("inizio", { req, nome, indice: ind, file: f.nome, misura: f.misura, da: Math.min(f.misura, da * BLOCCO * PEZZO) });
          let esito;
          for (;;) { const x = await prossimo(dc); if (x.t === "dammi") { await serviBlocco(dc, x); continue; } esito = x; break; }
          attuale = null;
          opz.evento("finito", { req, nome, indice: ind, file: f.nome, ok: !!(esito && esito.t === "ricevuto" && esito.ok), sha: esito && esito.sha });
          continue;
        }
        dc.send(JSON.stringify({ t: "file", indice: ind, prefisso: b64(prefisso) }));
        opz.evento("inizio", { req, nome, indice: ind, file: f.nome, misura: f.misura });
        for (let i = 0; i < tot; i += BLOCCO) {
          const fine = Math.min(tot, i + BLOCCO), pezzi = await f.leggi(i * PEZZO, Math.min(f.misura, fine * PEZZO));
          for (let j = i; j < fine; j++) {
            if (opz.valida() === "revocato") { dc.send(JSON.stringify({ t: "no", perche: "revocato" })); throw new Error("revocato durante lo scaricamento"); }
            if (fermati.has(req)) { fermati.delete(req); dc.send(JSON.stringify({ t: "no", perche: "interrotto" })); await attendi(200); throw new Error("interrotto da chi manda"); }
            const pt = pezzi.subarray((j - i) * PEZZO, Math.min(pezzi.length, (j - i + 1) * PEZZO));
            const ct = new Uint8Array(await cs.encrypt({ name: "AES-GCM", iv: nonce(prefisso, j), additionalData: adPezzo(opz.id + "|" + ind, j, tot) }, k.enc, pt));
            if (opz.manometti && opz.manometti() && j === 0) ct[ct.length >> 1] ^= 1;     // solo collaudo: un pezzo cambiato in viaggio
            await svuota(dc); dc.send(ct);
            if (j % 16 === 0 || j === tot - 1) opz.evento("avanzamento", { req, indice: ind, fatti: j + 1, totale: tot, byte: Math.min(f.misura, (j + 1) * PEZZO), misura: f.misura });
          }
        }
        dc.send(JSON.stringify({ t: "fine" }));
        const esito = await prossimo(dc);
        opz.evento("finito", { req, nome, indice: ind, file: f.nome, ok: !!(esito && esito.t === "ricevuto" && esito.ok), sha: esito && esito.sha });
      }
      } finally { corsie.forEach(x => { chiudiCanale(x.dc); try { x.pc.close(); } catch (e) {} }); }
      opz.evento("chiuso", { req, nome });
    }
    if (!opz.files) opz.files = [{ nome: opz.nome, misura: opz.misura, sha256: opz.sha256, leggi: opz.leggi }];   // un file solo (il collaudo di Thule)
    if (!opz.accetta) opz.accetta = async () => true;
    await segnale.apri();
    return { inLinea: () => segnale.inLinea(), interrompi: req => { fermati.add(req); }, scrivi: (dst, testo) => segnale.manda("CHAT", dst, { testo: String(testo).slice(0, 2000) }), chiudi: () => { segnale.chiudi(); Object.keys(conn).forEach(c => { try { conn[c].close(); } catch (e) {} }); }, nome: k.mittente };
  }

  // ================= chi RICEVE (la pagina, o Thule): opz: { link, nome, stato(testo, tipo), elenco(m) (l'elenco dei file arrivato),
  //   prossimoFile(m) -> Promise<{indice, scrittore{scrivi(u8), chiudi(), annulla()}} | null>, avanzamento(fatti, totale, file, indice), esitoFile(indice, ok, sha) }
  //   (per un file solo basta manifesto(file) -> scrittore, come prima)  ->  { ok, sha, perche }
  async function Ricevente(opz) {
    const L = leggiLink(opz.link), k = await chiavi(L.segreto, L.idB);
    let corrente = null;
    const chiudiSessione = s => { if (!s || !s.pc) return; (s.extra || []).forEach(x => { chiudiCanale(x.dc); try { x.pc.close(); } catch (e) {} }); chiudiCanale(s.dc); try { s.pc.close(); } catch (e) {} };
    // segnalazione, offerta firmata, canale diretto, stretta di mano  ->  { pc, dc, m, corsie } oppure { perche }
    async function collega(primo) {
      const io = "thule-r-" + hex(casuale(12)), conn = b64(casuale(12));
      const segnale = new Segnale(io, k);
      if (primo) opz.stato("Mi collego al servizio di segnalazione…", "info");
      try { await segnale.apri(); } catch (e) { segnale.chiudi(); throw e; }     // chiuso anche se non si apre: i tentativi della ripresa non si accumulano
      const pc = nuovaConnessione(k, segnale, k.mittente, conn, true, opz.ice);
      const dc = pc.createDataChannel("thule", { ordered: true });
      const fallito = new Promise((_, ko) => segnale.su(async m => {
        const p = m.payload || {};
        if (m.type === "ANSWER" && p.conn === conn) {
          if (!(await macGiusto(k, p.mac, "risposta", conn, p.sdp))) return ko(new Error("risposta senza la firma giusta"));
          await remota(pc, { type: "answer", sdp: p.sdp });
        } else if (m.type === "CANDIDATE" && p.conn === conn) await candidato(k, pc, p);
        else if (m.type === "EXPIRE") ko(new Error("non-raggiungibile"));
      }));
      fallito.catch(() => {});
      const offerta = await pc.createOffer(); await pc.setLocalDescription(offerta);
      segnale.manda("OFFER", k.mittente, { conn, sdp: offerta.sdp, mac: await mac(k, "offerta", conn, offerta.sdp) });
      if (primo) opz.stato("Cerco chi ti ha mandato il link…", "info");
      try { await Promise.race([canaleAperto(dc), fallito, attendi(30000).then(() => { throw new Error("non-raggiungibile"); })]); }
      catch (e) { segnale.chiudi(); pc.close(); return { perche: e.message === "non-raggiungibile" ? "non-raggiungibile" : e.message }; }
      segnale.chiudi();     // da qui in poi solo il canale diretto
      const s = { pc, dc, corsie: [dc], extra: [], nuovaCorsia: null };
      try {
        const nR = b64(casuale(16));
        dc.send(JSON.stringify({ t: "ciao", v: VERSIONE, nR }));
        const sfida = await prossimo(dc);
        if (sfida.t === "no") { chiudiSessione(s); return { perche: sfida.perche }; }
        if (sfida.t !== "sfida" || !(await macGiusto(k, sfida.mac, "S", nR, sfida.nS))) { chiudiSessione(s); return { perche: "il mittente non conosce il segreto" }; }
        dc.send(JSON.stringify({ t: "chi", mac: await mac(k, "R", sfida.nS, nR), dati: await cifraJson(k, { nome: opz.nome, dispositivo: tipoDispositivo(navigator.userAgent), sessione: opz.sessione || "" }, "chi|" + sfida.nS) }));
        if (primo) opz.stato("In attesa che chi manda accetti la tua richiesta…", "attesa");
        const r = await prossimo(dc);
        if (r.t === "no") { chiudiSessione(s); return { perche: r.perche }; }
        if (r.t !== "si") { chiudiSessione(s); return { perche: "risposta sconosciuta" }; }
        s.m = await decifraJson(k, r.manifesto, "manifesto|" + sfida.nS);
        if (!Array.isArray(s.m.files) || !s.m.files.length) { chiudiSessione(s); return { perche: "elenco dei file vuoto" }; }
        if (s.m.corsie > 1) apriCorsie(s, Math.min(CORSIE, s.m.corsie | 0));
        return s;
      } catch (e) { chiudiSessione(s); return { perche: e.message === "collegamento chiuso" ? "caduto" : e.message }; }
    }
    // le corsie in piu': offerta, risposta e candidati nel canale principale; ognuna lavora appena si apre
    function apriCorsie(s, n) {
      s.dc._filtro = v => {
        const x = s.extra[v.c - 1];
        if (v.t === "corsia-r") { if (x && typeof v.sdp === "string") remota(x.pc, { type: "answer", sdp: v.sdp }).catch(() => {}); return true; }
        if (v.t === "corsia-c") { if (x) candCorsia(x.pc, v.x); return true; }
        return false;
      };
      for (let c = 1; c < n; c++) {
        const pc = pcCorsia(opz.ice, s.dc, c), cdc = pc.createDataChannel("thule-" + c, { ordered: true });
        s.extra.push({ pc, dc: cdc });
        cdc.onopen = () => { s.corsie.push(cdc); if (s.nuovaCorsia) s.nuovaCorsia(cdc); };
        pc.createOffer().then(o => pc.setLocalDescription(o).then(() => s.dc.send(JSON.stringify({ t: "corsia", c, sdp: o.sdp })))).catch(() => {});
      }
    }
    // un file a blocchi da 4 MiB chiesti su tutte le corsie, rimessi in ordine e scritti; st sopravvive alle cadute (ripresa)
    async function aBlocchi(s, st) {
      const f = st.f, nb = Math.ceil(f.totale / BLOCCO);
      st.ricevuti = st.scritto * BLOCCO;
      s.dc.send(JSON.stringify({ t: "via", indice: st.ind, blocchi: true, da: st.scritto }));
      const testa = await Promise.race([prossimo(s.dc), attendi(30000).then(() => { throw new Error("collegamento chiuso"); })]);
      if (testa.t === "no") throw definitivo(testa.perche);
      if (testa.t !== "file" || testa.indice !== st.ind) throw definitivo("risposta sconosciuta");
      const prefisso = deb64(testa.prefisso), pronti = new Map();
      let dato = st.scritto, catena = Promise.resolve(), attese = [], ultimo = Date.now(), vivo = true, fatto, rotto;
      const fine = new Promise((ok, ko) => { fatto = ok; rotto = ko; });
      const sveglia = () => { const a = attese; attese = []; a.forEach(r => r()); };
      const prendi = () => !vivo || dato >= nb ? -1 : dato >= st.scritto + AVANTI ? -2 : dato++;
      const scrivi = () => { catena = catena.then(async () => {
        while (vivo && pronti.has(st.scritto)) { const u = pronti.get(st.scritto); pronti.delete(st.scritto); st.sha.aggiungi(u); await st.scr.scrivi(u); st.scritto++; sveglia(); }
        if (st.scritto >= nb) fatto();
      }).catch(e => rotto(definitivo(e.message || "scrittura non riuscita"))); };
      const corsia = async cdc => {
        const coda = [];      // blocchi chiesti su questa corsia (due alla volta: il flusso non si ferma tra un blocco e l'altro)
        for (;;) {
          while (coda.length < 2) {
            const b = prendi();
            if (b === -2 && !coda.length) { await new Promise(r => attese.push(r)); continue; }
            if (b < 0) break;
            coda.push(b); cdc.send(JSON.stringify({ t: "dammi", indice: st.ind, b }));
          }
          if (!coda.length) return;
          const b = coda[0], i0 = b * BLOCCO, i1 = Math.min(f.totale, i0 + BLOCCO), pz = [];
          for (let i = i0; i < i1; i++) {
            const v = await prossimo(cdc);
            if (!(v instanceof Uint8Array)) throw v.t === "no" ? definitivo(v.perche) : new Error("collegamento chiuso");
            const p = cs.decrypt({ name: "AES-GCM", iv: nonce(prefisso, i), additionalData: adPezzo(L.id + "|" + st.ind, i, f.totale) }, k.enc, v);
            p.catch(() => {}); pz.push(p); ultimo = Date.now();
            if (opz.avanzamento && (++st.ricevuti % 16 === 0 || st.ricevuti === f.totale)) opz.avanzamento(st.ricevuti, f.totale, f, st.ind);
          }
          let pt; try { pt = await Promise.all(pz); } catch (e) { throw definitivo("manomesso"); }
          coda.shift(); pronti.set(b, pt.length === 1 ? new Uint8Array(pt[0]) : unisci(...pt.map(x => new Uint8Array(x)))); scrivi();
        }
      };
      const avvia = cdc => { corsia(cdc).catch(e => rotto(e)); };
      s.corsie.filter(c => c.readyState === "open").forEach(avvia); s.nuovaCorsia = avvia;
      const guardia = setInterval(() => { if (Date.now() - ultimo > 30000) rotto(new Error("collegamento chiuso")); }, 5000);
      // finita o caduta: la scrittura in corso si chiude prima di tutto, cosi' «scritto» e lo SHA restano giusti per la ripresa
      try { await fine; } finally { clearInterval(guardia); s.nuovaCorsia = null; vivo = false; await catena; sveglia(); }
    }
    // dopo una caduta: ci si ricollega (stretta di mano da capo, prefisso nuovo) finche' chi manda torna, fino a 30 minuti
    async function riprendi(st) {
      const fino = Date.now() + 30 * 60000, FERMI = ["revocato", "scaduto", "rifiutato", "segreto", "interrotto", "il mittente non conosce il segreto", "risposta sconosciuta", "elenco dei file vuoto"];
      for (let pausa = 2000; Date.now() < fino; pausa = Math.min(15000, pausa * 2)) {
        opz.stato("Collegamento perso: riprendo…", "info");
        let r; try { r = await collega(false); } catch (e) { r = { perche: e.message }; }
        if (r.m) {
          const g = r.m.files[st.ind];
          if (!g || g.nome !== st.f.nome || g.misura !== st.f.misura || String(g.sha256) !== String(st.f.sha256) || !(r.m.corsie >= 1)) { chiudiSessione(r); return { perche: "il file non e' piu' lo stesso" }; }
          return r;
        }
        if (FERMI.includes(r.perche)) return r;
        await attendi(pausa);
      }
      return { perche: "caduto" };
    }

    let s = await collega(true);
    if (!s.m) return { ok: false, perche: s.perche };
    const m = s.m;
    try {
      if (opz.elenco) opz.elenco(m);
      let prossimoFile = opz.prossimoFile;
      if (!prossimoFile) { let fatto = false; prossimoFile = async () => { if (fatto) return null; fatto = true; const sc = await opz.manifesto(Object.assign({ pezzo: m.pezzo }, m.files[0])); return sc ? { indice: 0, scrittore: sc } : null; }; }
      let tuttiOk = true, ultimoSha = "", uno = 0; corrente = null;
      for (;;) {
        let scelta;
        try { scelta = await prossimoFile(m); } catch (e) { scelta = null; }
        if (!scelta) break;
        const ind = scelta.indice, f = m.files[ind], scr = scelta.scrittore;
        if (!f || !scr) break;
        corrente = { ind, scr };
        let h, ok;
        if (m.corsie >= 1) {
          // mittente nuovo: a blocchi, su tutte le corsie, con la ripresa
          const st = { ind, f, scr, sha: new Sha256(), scritto: 0, ricevuti: 0 };
          opz.stato("Scarico " + f.nome + "…", "info");
          for (;;) {
            try { await aBlocchi(s, st); break; }
            catch (e) {
              chiudiSessione(s);
              const r = e.definitivo ? { perche: e.message } : await riprendi(st);
              if (!r.m) { corrente = null; if (scr.annulla) await scr.annulla(); if (opz.esitoFile) opz.esitoFile(ind, false, "", r.perche === "caduto" ? "caduto" : r.perche); return { ok: false, perche: r.perche }; }
              s = r; opz.stato("Scarico " + f.nome + "…", "info");
            }
          }
          h = st.sha.fine(); ok = h === String(f.sha256).toLowerCase();
        } else {
          // mittente vecchio: una connessione sola, i pezzi in fila come prima
          s.dc.send(JSON.stringify({ t: "via", indice: ind }));
          const testa = await prossimo(s.dc);
          if (testa.t === "no") { if (scr.annulla) await scr.annulla(); return { ok: false, perche: testa.perche }; }
          if (testa.t !== "file" || testa.indice !== ind) { if (scr.annulla) await scr.annulla(); return { ok: false, perche: "risposta sconosciuta" }; }
          const prefisso = deb64(testa.prefisso), sha = new Sha256();
          opz.stato("Scarico " + f.nome + "…", "info");
          const acc = []; let accN = 0;      // (12/2026) su disco a blocchi da 4 MiB invece di una scrittura per pezzo da 64 KiB
          for (let i = 0; i < f.totale; i++) {
            const v = await prossimo(s.dc);
            if (!(v instanceof Uint8Array)) { if (scr.annulla) await scr.annulla(); if (opz.esitoFile) opz.esitoFile(ind, false, "", v.t === "no" ? v.perche : "interrotto"); return { ok: false, perche: v.t === "no" ? v.perche : "interrotto" }; }
            let pt;
            try { pt = new Uint8Array(await cs.decrypt({ name: "AES-GCM", iv: nonce(prefisso, i), additionalData: adPezzo(L.id + "|" + ind, i, f.totale) }, k.enc, v)); }
            catch (e) { if (scr.annulla) await scr.annulla(); if (opz.esitoFile) opz.esitoFile(ind, false, "", "manomesso"); s.dc.close(); return { ok: false, perche: "manomesso" }; }
            sha.aggiungi(pt); acc.push(pt); accN += pt.length;
            if (accN >= 4194304 || i === f.totale - 1) { const u = acc.length === 1 ? acc[0] : unisci(...acc); acc.length = 0; accN = 0; await scr.scrivi(u); }
            if (opz.avanzamento && (i % 16 === 0 || i === f.totale - 1)) opz.avanzamento(i + 1, f.totale, f, ind);
          }
          const fine = await prossimo(s.dc);
          h = sha.fine(); ok = fine.t === "fine" && h === String(f.sha256).toLowerCase();
        }
        if (ok) await scr.chiudi(); else if (scr.annulla) await scr.annulla();
        corrente = null;
        s.dc.send(JSON.stringify({ t: "ricevuto", ok, sha: h }));
        if (opz.esitoFile) opz.esitoFile(ind, ok, h, ok ? "" : "manomesso");
        tuttiOk = tuttiOk && ok; ultimoSha = h; uno++;
      }
      s.dc.send(JSON.stringify({ t: "basta" }));
      await attendi(300); chiudiSessione(s);
      if (!uno) return { ok: false, perche: "annullato" };
      return tuttiOk ? { ok: true, sha: ultimoSha, manifesto: m } : { ok: false, perche: "manomesso", sha: ultimoSha };
    } catch (e) {
      // il collegamento e' caduto a meta' (mittente vecchio, o tra un file e l'altro): il file in corso si scarta, quelli finiti restano
      if (corrente) { try { if (corrente.scr.annulla) await corrente.scr.annulla(); } catch (x) {} if (opz.esitoFile) opz.esitoFile(corrente.ind, false, "", "caduto"); }
      chiudiSessione(s);
      return { ok: false, perche: e.message === "collegamento chiuso" ? "caduto" : e.message };
    }
  }

  // ================= «e' acceso?»: chi ha il link chiede ogni 8 s «ci sei?»; chi manda risponde firmato. cb({ acceso, da, no, rete })
  //   acceso: risposto entro 5 s · da: da quando condivide · no: "scaduto"/"revocato"/"esaurito" se il link non vale piu' · rete: false = siamo noi senza rete
  async function Presenza(link, cb, suChat) {
    const L = leggiLink(link), k = await chiavi(L.segreto, L.idB);
    const segnale = new Segnale("thule-p-" + hex(casuale(12)), k);
    let chiuso = false, attesa = null;
    segnale.su(async m => {
      const p = m.payload || {};
      if (m.type === "CHAT" && suChat && m.src === k.mittente && typeof p.testo === "string" && p.testo.length <= 2000) { suChat({ testo: p.testo }); return; }
      if (m.type !== "PONG" || !attesa || p.nonce !== attesa || typeof p.da !== "number") return;
      if (!(await macGiusto(k, p.mac, "pong", p.nonce, p.da, p.no || ""))) return;
      attesa = null; cb({ acceso: true, da: p.da, no: p.no || null, rete: true });
    });
    try { await segnale.apri(); } catch (e) { cb({ acceso: false, rete: false }); }
    const giro = async () => {
      if (chiuso) return;
      if (!segnale.inLinea()) { cb({ acceso: false, rete: false }); return; }
      const n = b64(casuale(12)); attesa = n;
      segnale.manda("PING", k.mittente, { nonce: n, mac: await mac(k, "ping", n) });
      await attendi(5000);
      if (!chiuso && attesa === n) { attesa = null; cb({ acceso: false, rete: segnale.inLinea() }); }
    };
    giro(); const t = setInterval(giro, 8000);
    return { chiudi: () => { chiuso = true; clearInterval(t); segnale.chiudi(); }, scrivi: (testo, nome) => segnale.manda("CHAT", k.mittente, { testo: String(testo).slice(0, 2000), nome: String(nome || "").slice(0, 60) }) };
  }

  glob.ThuleCondividi = { Mittente, Ricevente, Presenza, leggiLink, faiLink, b64, deb64, casuale, Sha256, VERSIONE, diagnosi: f => { diagnosi = f; } };
})(typeof window !== "undefined" ? window : self);
