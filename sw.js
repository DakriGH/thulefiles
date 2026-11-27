// sw.js — per i browser senza scrittura diretta su disco (Firefox, Safari): la pagina passa i pezzi gia' decifrati e verificati a pezzo
// a questo service worker, che li offre al browser come uno scaricamento normale (scarica/<id>). Niente rete, niente cache.
"use strict";
const flussi = new Map();
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => {
  const d = e.data, porta = e.ports && e.ports[0];
  if (!d || d.tipo !== "nuovo" || !porta || !/^[A-Za-z0-9_-]{8,32}$/.test(d.id)) return;
  let ctrl;
  const rs = new ReadableStream({ start: c => { ctrl = c; }, cancel: () => porta.close() });
  porta.onmessage = m => { if (m.data === "fine") ctrl.close(); else if (m.data === "annulla") ctrl.error(new Error("annullato")); else ctrl.enqueue(new Uint8Array(m.data)); };
  flussi.set(d.id, { rs, nome: String(d.nome || "file"), misura: Number(d.misura) || 0 });
  porta.postMessage("pronto");
});
self.addEventListener("fetch", e => {
  const m = new URL(e.request.url).pathname.match(/\/scarica\/([A-Za-z0-9_-]{8,32})$/);
  if (!m || !flussi.has(m[1])) return;
  const f = flussi.get(m[1]); flussi.delete(m[1]);
  const h = { "Content-Type": "application/octet-stream", "Content-Disposition": "attachment; filename*=UTF-8''" + encodeURIComponent(f.nome), "X-Content-Type-Options": "nosniff" };
  if (f.misura > 0) h["Content-Length"] = String(f.misura);
  e.respondWith(new Response(f.rs, { headers: h }));
});
