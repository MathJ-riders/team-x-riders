// Mon espace rider : garde l'appli disponible sans connexion. La page est toujours reprise en ligne quand le réseau répond.
const VERSION = 'txr-rider-3bebe116fff5';
const POLICES = 'txr-rider-polices';
const COQUILLE = ['./', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k.startsWith('txr-rider-') && k !== VERSION && k !== POLICES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  // seule la page de l'appli (racine du dossier) est servie hors ligne ; adherer.html, adhesion/… passent au réseau
  const racine = new URL(self.registration.scope).pathname;
  if (r.mode === 'navigate' && url.origin === self.location.origin) { if (url.pathname === racine || url.pathname === racine + 'index.html') e.respondWith(page(r)); return; }
  else if (url.origin === self.location.origin && url.pathname.endsWith('/team.json')) e.respondWith(contacts(r));
  else if (url.origin === self.location.origin) e.respondWith(caches.match(r, { ignoreSearch: true }).then((m) => m || fetch(r)));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(police(r));
});
// réseau d'abord ; sans réponse en 4 secondes ou hors connexion, la dernière version gardée
async function page(r) {
  const cache = await caches.open(VERSION);
  const reseau = fetch(r).then((res) => { if (res && res.ok && res.type === 'basic') cache.put('./', res.clone()); return res; });
  reseau.catch(() => {});
  try {
    return await Promise.race([reseau, new Promise((ok) => setTimeout(ok, 4000)).then(async () => (await cache.match('./')) || reseau)]);
  } catch (err) {
    return (await cache.match('./')) || Response.error();
  }
}
// contacts de la team : la version en ligne d'abord, la dernière gardée hors connexion
async function contacts(r) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(r);
    if (res && res.ok) cache.put('team.json', res.clone());
    return res;
  } catch (err) {
    return (await cache.match('team.json')) || Response.error();
  }
}
async function police(r) {
  const cache = await caches.open(POLICES);
  const m = await cache.match(r);
  const f = fetch(r).then((res) => { if (res && res.ok) cache.put(r, res.clone()); return res; }).catch(() => m);
  return m || f;
}
