/* Vigia — partes comuns ao HUB e à página de apresentação:
 * relógio do topo, versão, registro do service worker e botão "Instalar". */
(function () {
  window.addEventListener('unhandledrejection', function (e) { if (/Transition was (aborted|skipped)|ViewTransition/.test(String(e.reason && (e.reason.message || e.reason)))) e.preventDefault(); });
  function p2(n) { return String(n).padStart(2, '0'); }
  var DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  function relogio() {
    var el = document.getElementById('relogio'); if (!el) return;
    var a = new Date();
    el.textContent = DIAS[a.getDay()] + ', ' + p2(a.getDate()) + '/' + p2(a.getMonth() + 1) + '/' + a.getFullYear() +
      '   ' + p2(a.getHours()) + ':' + p2(a.getMinutes()) + ':' + p2(a.getSeconds());
  }
  relogio(); setInterval(relogio, 1000);
  document.querySelectorAll('[data-versao]').forEach(function (el) { el.textContent = 'v' + self.HUB_VERSAO; });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {}); });
  }

  /* Instalar: Android/Chrome usam o pedido do navegador; no iPhone só existe o caminho manual. */
  var pedido = null;
  /* Instalado = estamos DENTRO do app Vigia. Janela de app (standalone) não basta: um ícone antigo (Energy,
     Financeiro) também abre em janela de app e redireciona para cá, sem o Vigia estar instalado. O app Vigia
     abre com ?origem=app (start_url do manifest); a marca vale para a janela toda (sessionStorage). */
  try { if (/[?&]origem=app\b/.test(location.search)) sessionStorage.setItem('hub_no_app', '1'); } catch (e) {}
  var janelaDeApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var noApp = false; try { noApp = sessionStorage.getItem('hub_no_app') === '1'; } catch (e) {}
  var instalado = janelaDeApp && noApp;
  var appAntigo = janelaDeApp && !noApp;
  // no navegador: o Chrome sabe dizer se o Vigia já está instalado neste aparelho
  if (!janelaDeApp && navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then(function (l) { if (l && l.length) { instalado = true; mostrar(); } }).catch(function () {});
  }
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  function mostrar() {
    // sempre visível enquanto o app não está instalado; sem o pedido automático, mostra o passo a passo
    document.querySelectorAll('[data-instalar]').forEach(function (b) { b.hidden = instalado; });
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pedido = e; mostrar(); });
  window.addEventListener('appinstalled', function () { instalado = true; pedido = null; mostrar(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-instalar]'); if (!b) return;
    if (appAntigo) { alert('Você está num ícone antigo do Vigia. Para instalar o app novo: abra mpteixeirarj-glit.github.io/hub/ no Chrome e toque em "Instalar o app Vigia". Depois, pode apagar os ícones antigos.'); return; }
    if (pedido) { pedido.prompt(); pedido.userChoice.finally(function () { pedido = null; mostrar(); }); }
    else if (ios) alert('No iPhone (Safari): toque em Compartilhar (□↑) e depois em "Adicionar à Tela de Início".');
    else alert('Para instalar: no Chrome, toque no menu ⋮ (canto de cima) e escolha "Instalar app" ou "Adicionar à tela inicial".\n\nSe a opção não aparecer, o Vigia talvez já esteja instalado neste aparelho.');
  });
  mostrar();
})();
