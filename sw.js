/* Vigia — service worker do HUB e da página de apresentação (escopo: raiz do site).
 *
 * ATENÇÃO: o escopo "/" cobre também os outros Vigias (/energy/, /financeiro/, /auto/).
 * Este SW SÓ responde pelos arquivos DELE (lista PROPRIOS abaixo) e deixa todo o resto passar
 * direto: cada Vigia tem o próprio service worker e o próprio cache.
 * Só apaga caches com prefixo "hub-" — os outros ("ve-", "vigia-v", "av-") não são dele.
 * A CADA mudança: suba VERSAO junto com HUB_VERSAO (version.js). */
var VERSAO = 'hub-1.11.0';
var ARQUIVOS = [
  '/', '/index.html', '/hub/', '/hub/index.html', '/common.css', '/version.js', '/apps.js', '/base.js', '/manifest.json',
  '/fonts/vigia-pixel.woff2', '/icons/icon-192.png', '/icons/favicon-32.png', '/icons/apple-touch-icon.png',
  '/img/energy.png', '/img/financeiro.png', '/img/financeiro-fim.png', '/img/auto.png', '/img/plantao.png',
  '/firebase/config.js', '/firebase/nuvem-base.js', '/pdf/relatorio.js', '/vendor/jspdf.umd.min.js'
];
function proprio(caminho) {
  return caminho === '/' || caminho === '/index.html' || /^\/(hub|icons|img|fonts|firebase)\//.test(caminho) ||
    caminho === '/hub' || /^\/(pdf|vendor)\//.test(caminho) ||
    /^\/(common\.css|version\.js|apps\.js|base\.js|manifest\.json)$/.test(caminho);
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) {
    return c.addAll(ARQUIVOS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('hub-') === 0 && k !== VERSAO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Outro Vigia pode ter apagado tudo (versões antigas faziam isso): recria se sumiu. */
function garantirPrecache() {
  return caches.open(VERSAO).then(function (c) {
    return c.match('/hub/index.html').then(function (r) {
      return r || c.addAll(ARQUIVOS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    });
  }).catch(function () {});
}
function guardar(req, res) {
  if (res && res.status === 200 && res.type === 'basic') {
    var copia = res.clone();
    caches.open(VERSAO).then(function (c) { c.put(req, copia); });
  }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!proprio(url.pathname)) return;                                  // arquivo de outro Vigia: não é comigo
  if (req.headers.has('range') || /\.mp4$/.test(url.pathname)) return; // vídeo vai direto à rede
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { e.waitUntil(garantirPrecache()); return guardar(req, r); }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        return r || caches.match(url.pathname.indexOf('/hub') === 0 ? '/hub/index.html' : '/index.html');
      });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (r) { return r || fetch(req).then(function (res) { return guardar(req, res); }); }));
});
