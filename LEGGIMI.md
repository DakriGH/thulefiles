# ThuleFiles

Mandare un file da un computer all'altro, direttamente (WebRTC), di qualunque misura, da un browser qualunque.
Chi manda sceglie il file e ottiene un link; chi lo apre scrive il suo nome e chiede il file; chi manda accetta o rifiuta ogni richiesta.

## Come funziona la sicurezza

- Il link ha la forma `https://<pagina>/#v1.<id>.<segreto>`: il segreto (256 bit casuali) sta dopo il `#` e i browser non lo mandano mai ai server.
- Dal segreto (HKDF-SHA256) nascono tre chiavi: una AES-GCM-256 per il contenuto, una HMAC per autenticare la segnalazione e la stretta di mano,
  una HMAC per il nome con cui chi manda si presenta al servizio di segnalazione (senza il segreto non si indovina).
- La segnalazione (il servizio che mette in contatto i due computer) e' di terzi: passa solo offerte, risposte e candidati di rete, ognuno firmato.
  Chi non ha il segreto non riesce a farsi rispondere.
- Il canale e' WebRTC (DTLS). Prima di qualunque dato c'e' una sfida/risposta nei due versi; poi chi manda vede il nome facoltativo e il tipo di dispositivo, e decide (niente IP, niente browser).
- Il file viaggia a pezzi da 64 KiB, cifrati di nuovo con AES-GCM (nonce = prefisso casuale per scaricamento + indice; dati aggiunti = id, indice, totale):
  un pezzo modificato fa fallire la decifratura e lo scaricamento si ferma. Alla fine l'impronta SHA-256 del file ricevuto si confronta con quella annunciata.
- Scadenza, numero massimo di scaricamenti e revoca li fa rispettare chi manda.
- Per il collegamento diretto i due computer si scambiano l'indirizzo IP (WebRTC): la pagina non lo mostra e non lo salva. Informativa: `privacy.html`. Licenza: `LICENSE` (MIT).

## File

`index.html` la pagina · `app.js` mandare e ricevere · `condividi.js` il trasferimento (lo stesso usato da Thule) · `sw.js` salvataggio a flusso per i browser senza
scrittura diretta su disco · `stile.css`. Nessuna libreria, nessuna risorsa esterna, Content-Security-Policy stretta.
