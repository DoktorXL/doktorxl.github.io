const VERSION = "drx-tools-shell-5b8976769e85";
const PRECACHE = ["/","/manifest.webmanifest","/icons/atelier-v2.svg","/icons/icon-192-v2.png","/assets/sidebar-landscape.webp","/assets/index-DzMNycdH.js","/assets/DiffWorkbench-C1Xg1dYh.js","/assets/ImageWorkbench-C5XArx8I.js","/assets/MarkdownWorkbench-CkOkUMWC.js","/assets/OcrWorkbench-BQPJZ9_1.js","/assets/QrWorkbench-D8UFLADo.js","/assets/SpeechWorkbench-D3hltGVV.js","/assets/TableWorkbench-DUX-9IJR.js","/assets/browser-BOSJ0tZW.js","/assets/save-DDMW4QmD.js","/assets/ImageWorkbench-CTmufdOI.css","/assets/OcrWorkbench-DxXqDoNB.css","/assets/PdfWorkbench-SeV1mNAJ.css","/assets/TableWorkbench-BMX5P--8.css","/assets/index-DyYVD9xu.css","/assets/export-worker-BU-FXr3T.js","/assets/ocr-worker-Df777luh.js","/assets/speech-worker-CjZWV1YU.js"];
/* global VERSION, PRECACHE */
// vite.config.ts prepends VERSION and PRECACHE and emits this as /sw.js.
// Only public files are kept: nothing under /api or /hesap is read or stored here.
const HANDOFF = 'drx-tools-handoff';
// Stored files are fixed per release, so a Vary header must not stop a module request from matching what a plain request stored.
const STORED = { cacheName: VERSION, ignoreVary: true };

self.addEventListener('install', (event) => event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('drx-tools-shell-') && key !== VERSION).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
));

// The phone's share sheet posts here. src/tools/handoff.ts reads the same cache layout; keep the two in step.
async function receiveShare(request) {
  const form = await request.formData(); await caches.delete(HANDOFF); const cache = await caches.open(HANDOFF);
  // A shared page arrives as a title plus its address, usually in "text"; the address alone is what a tool can use.
  const text = ['url', 'text', 'title'].map((name) => form.get(name)).find((value) => typeof value === 'string' && value);
  if (text) await cache.put('/__handoff/text', new Response(text));
  await Promise.all(form.getAll('files').filter((file) => file instanceof File).map((file, index) => cache.put('/__handoff/file/' + index, new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Name': encodeURIComponent(file.name) } }))));
  return Response.redirect('/?devral', 303);
}

self.addEventListener('fetch', (event) => {
  const request = event.request; const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.method === 'POST' && url.pathname === '/paylas') { event.respondWith(receiveShare(request)); return; }
  if (request.method !== 'GET' || /^\/(api|hesap|tts|tools|health|hodor|\.well-known)(\/|$)/.test(url.pathname)) return;
  // Pages come from the network when there is one, so a new release shows at once; offline they fall back to the stored shell.
  if (request.mode === 'navigate') { event.respondWith(fetch(request).catch(() => caches.match('/', STORED))); return; }
  event.respondWith(caches.match(request, STORED).then((hit) => hit ?? fetch(request).then((response) => {
    // Large tool code is not precached; it is kept the first time the tool is used.
    if (response.ok && url.pathname.startsWith('/assets/')) { const copy = response.clone(); void caches.open(VERSION).then((cache) => cache.put(request, copy)); }
    return response;
  })));
});
