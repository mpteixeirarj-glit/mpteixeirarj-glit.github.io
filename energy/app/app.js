/* Vigia Energy — lógica do app.
 * Dados por conta em localStorage, chave `ve_data_<uid>` (ver migrar()). */
(function () {
  'use strict';
  var sessao = VigiaAuth.sessao();
  if (!sessao) return;
  var CHAVE = 've_data_' + sessao.uid;
  var VERSAO = self.VE_VERSAO || '?';
  var DESCONHECIDO = 'desconhecido';
  var ICONES = ['🚿', '❄️', '📺', '🎮', '🌀', '🌬️', '🍳', '💡', '🧊', '🧺', '👕', '💦', '🔥', '💻', '🖥️', '☕', '🔌', '🛁', '💇', '🍞', '🔋', '🏊', '⚙️'];
  var DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var $ = function (id) { return document.getElementById(id); };

  // PS5: "repouso" (rest mode) gasta poucos watts; 150 W é menu/streaming (corrigido na v2.0.1)
  var PS5_ANTIGO = JSON.stringify([{ rotulo: 'Repouso', watts: 150 }, { rotulo: 'Jogo intenso', watts: 200 }]);
  var PS5_NOVO = [{ rotulo: 'Repouso (rest mode)', watts: 3 }, { rotulo: 'Menu/streaming', watts: 150 }, { rotulo: 'Jogo intenso', watts: 200 }];
  var LED_ANTIGO = JSON.stringify([{ rotulo: 'Por lâmpada (8W)', watts: 8 }, { rotulo: 'Por lâmpada (12W)', watts: 12 }]);
  var OBS_LED = 'No uso, informe quantas lâmpadas e a potência de cada uma';
  var LAMP_W = [3, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 25, 30, 40];
  var MAX_LAMP_LINHAS = 6;

  // Aparelhos pré-cadastrados (carregados uma única vez por conta, se a lista estiver vazia)
  var PRE = [
    { nome: 'Ar-condicionado', emoji: '❄️', potencias: [{ rotulo: 'Normal', watts: 1080 }] },
    { nome: 'Chuveiro Lorenzetti Fashion', emoji: '🚿', potencias: [
      { rotulo: 'Posição 1 (desligado)', watts: 0 }, { rotulo: 'Posição 2 (morno)', watts: 2600 },
      { rotulo: 'Posição 3 (quente)', watts: 5000 }, { rotulo: 'Posição 4 (máximo)', watts: 6800 }] },
    { nome: 'Geladeira LG Inverter', emoji: '🧊', potencias: [{ rotulo: 'Consumo diário fixo', watts: 50 }], sempre: true,
      observacao: 'Equivale a ~1,2 kWh/dia' },
    { nome: 'Máquina de Lavar Brastemp', emoji: '🌀', potencias: [{ rotulo: 'Ciclo completo', watts: 1500 }],
      observacao: '0,37 kWh por ciclo (~15 min equivalentes)' },
    { nome: 'Ferro a Vapor Philips', emoji: '👕', potencias: [{ rotulo: 'Baixo', watts: 1400 }, { rotulo: 'Alto', watts: 2000 }] },
    { nome: 'TV LG 55" NanoCell', emoji: '📺', potencias: [
      { rotulo: 'Baixo brilho', watts: 95 }, { rotulo: 'Brilho normal', watts: 130 }, { rotulo: 'Alto brilho', watts: 165 }] },
    { nome: 'PS5', emoji: '🎮', potencias: PS5_NOVO },
    { nome: 'Ventilador de Teto', emoji: '🌬️', potencias: [
      { rotulo: 'Velocidade 1', watts: 50 }, { rotulo: 'Velocidade 2', watts: 65 }, { rotulo: 'Velocidade 3', watts: 80 }] },
    { nome: 'Lava-Jato Kärcher K2.500', emoji: '💦', potencias: [{ rotulo: 'Normal', watts: 1400 }, { rotulo: 'Máximo', watts: 1650 }] },
    { nome: 'Iluminação LED', emoji: '💡', tipo: 'lampadas', potencias: [{ rotulo: 'Por lâmpada', watts: 9 }], observacao: OBS_LED }
  ];

  // ───────── dados ─────────
  // coleções sincronizadas (declarada aqui: o boot já usa, antes do bloco da nuvem)
  var COLS = ['medidores', 'aparelhos', 'leituras', 'usos'];
  // tabela Light de referência até a v2.10 (declarada aqui: a migração roda no boot, antes do bloco da tarifa)
  // impostos Light/RJ (NF3e 2026) — declarados aqui porque a migração do boot usa tarifaPadrao()
  var ICMS_RJ = [{ ate: 50, aliq: 0 }, { ate: 220, aliq: 0.18 }, { ate: 300, aliq: 0.20 }, { ate: null, aliq: 0.24 }];
  var COSIP_RIO = [{ ate: 120, valor: 0 }, { ate: 200, valor: 9.39 }, { ate: 300, valor: 17.40 }, { ate: 400, valor: 30.00 },
    { ate: 500, valor: 50.00 }, { ate: 700, valor: 60.56 }, { ate: 1000, valor: 75.00 }, { ate: null, valor: 90.00 }];
  var LIGHT_FAIXAS_ANTIGAS = JSON.stringify([{ ate: 50, tarifa: 1.00844 }, { ate: 300, tarifa: 1.22980 }, { ate: null, tarifa: 1.32689 }]);
  function vazio() { return { versao: 2, seeded: false, onboarding: false, medidores: [], leituras: [], aparelhos: [], usos: [], apagados: {}, cfgMod: 0 }; }
  function seeds() {
    // ids fixos: dois aparelhos que fazem o cadastro inicial não duplicam a lista ao sincronizar
    return PRE.map(function (p, i) {
      return { id: 'pre_' + i, nome: p.nome, icone: p.emoji, obs: p.observacao || '', medidorId: '', tipo: p.tipo || '', sempre: !!p.sempre,
        potencias: p.potencias.map(function (x) { return { rotulo: x.rotulo, watts: x.watts }; }) };
    });
  }
  function novoId() {
    var a = new Uint32Array(2); crypto.getRandomValues(a);
    return a[0].toString(36) + a[1].toString(36);
  }
  /* Migração v1 → v2 (idempotente):
   *  - leituras sem medidorId: 0 medidores → cria "Medidor principal"; 1 → associa; 2+ → "desconhecido"
   *  - aparelho {watts} → {potencias:[{rotulo:'Normal', watts}]}
   *  - usos ganham qtd=1
   *  - pré-cadastro só se a lista de aparelhos estiver vazia e nunca tiver sido semeada */
  function migrar(d) {
    var tinhaFlag = !!(d && Object.prototype.hasOwnProperty.call(d, 'onboarding'));
    d = Object.assign(vazio(), d || {});
    ['medidores', 'leituras', 'aparelhos', 'usos'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
    var orfas = d.leituras.filter(function (l) { return !l.medidorId; });
    if (orfas.length) {
      if (!d.medidores.length) d.medidores.push({ id: novoId(), nome: 'Medidor principal', mult: 1 });
      var alvo = d.medidores.length === 1 ? d.medidores[0].id : DESCONHECIDO;
      orfas.forEach(function (l) { l.medidorId = alvo; });
    }
    d.medidores.forEach(function (m) { if (!(m.mult > 0)) m.mult = 1; });
    d.aparelhos.forEach(function (a) {
      if (!Array.isArray(a.potencias) || !a.potencias.length) a.potencias = [{ rotulo: 'Normal', watts: Number(a.watts) || 0 }];
      delete a.watts;
      if (!a.icone) a.icone = '🔌';
    });
    d.aparelhos.forEach(function (a) {
      var pj = JSON.stringify(a.potencias.map(function (p) { return { rotulo: p.rotulo, watts: p.watts }; }));
      if (a.nome === 'PS5' && pj === PS5_ANTIGO) a.potencias = PS5_NOVO.map(function (p) { return { rotulo: p.rotulo, watts: p.watts }; });
      if (a.nome === 'Iluminação LED' && !a.tipo && pj === LED_ANTIGO) {
        a.tipo = 'lampadas'; a.potencias = [{ rotulo: 'Por lâmpada', watts: 9 }]; a.obs = OBS_LED;
      }
    });
    d.usos.forEach(function (u) { if (!(u.qtd > 0)) u.qtd = 1; if (u.potRotulo == null) u.potRotulo = ''; });
    if (!d.apagados || typeof d.apagados !== 'object') d.apagados = {};
    if (!(d.cfgMod >= 0)) d.cfgMod = 0;
    if (!d.seeded && !ADIAR_SEED) {
      if (!d.aparelhos.length) {
        d.aparelhos = seeds();
      }
      d.seeded = true;
    }
    // v2.3: tarifa única → tarifa por faixas + bandeira. Valor antigo vira a faixa 2
    // (a mais provável); 1,00 era só o padrão nunca editado → usa a tabela Light.
    if (!d.tarifaCfg || !Array.isArray(d.tarifaCfg.faixas)) {
      var cfg = tarifaPadrao();
      if (typeof d.tarifa === 'number' && d.tarifa > 0 && d.tarifa !== 1) cfg.faixas[1].tarifa = d.tarifa;
      d.tarifaCfg = cfg;
    }
    if (!d.tarifaCfg.calculo) {   // v2.11: tabela Light de referência → tributos; faixas personalizadas → mantém o modelo antigo
      d.tarifaCfg.calculo = JSON.stringify((d.tarifaCfg.faixas || []).map(function (f) { return { ate: f.ate, tarifa: f.tarifa }; })) === LIGHT_FAIXAS_ANTIGAS ? 'tributos' : 'embutido';
    }
    var impV2 = d.tarifaCfg.impostosV >= 2;
    d.tarifaCfg = Object.assign(tarifaPadrao(), d.tarifaCfg);
    if (!d.tarifaCfg.bandeiraMes || typeof d.tarifaCfg.bandeiraMes !== 'object' || Array.isArray(d.tarifaCfg.bandeiraMes)) d.tarifaCfg.bandeiraMes = {};
    if (!impV2) {   // v2.12: padrões das NF3e reais (PIS/COFINS efetivos, ICMS 20% em 221–300, tabela da COSIP)
      var tc = d.tarifaCfg;
      if (tc.pis === 0.0165 && tc.cofins === 0.076) { tc.pis = 0.0097; tc.cofins = 0.0445; }
      if (JSON.stringify(tc.icmsFaixas) === JSON.stringify([{ ate: 50, aliq: 0 }, { ate: 300, aliq: 0.18 }, { ate: null, aliq: 0.24 }])) tc.icmsFaixas = tarifaPadrao().icmsFaixas;
      if (!tc.cosip || !Array.isArray(tc.cosip.faixas)) tc.cosip = { ativa: !tc.cosip || tc.cosip.ativa !== false, faixas: tarifaPadrao().cosip.faixas };
      tc.impostosV = 2;
    }
    var tc3 = d.tarifaCfg;
    if (!(tc3.impostosV >= 3)) {   // v2.25: padrões antigos (nunca editados) → valores da conta Light de dez/2026
      if (tc3.tarifaBase === 0.91516) tc3.tarifaBase = 0.94793;
      if (tc3.pis === 0.0097 && tc3.cofins === 0.0445) { tc3.pis = 0.0098; tc3.cofins = 0.0454; }
      if (tc3.distribuidora === 'Light' && tc3.cosip && !tc3.cosip.modo &&
          JSON.stringify(tc3.cosip.faixas) === JSON.stringify(COSIP_RIO)) { tc3.cosip.modo = 'fixo'; tc3.cosip.fixo = 25.54; }
      tc3.impostosV = 3;
    }
    if (tc3.cosip && !tc3.cosip.modo) tc3.cosip.modo = 'faixa';
    delete d.tarifa;
    // contas anteriores à v2.2 que já têm medidor não passam pelo onboarding
    if (!tinhaFlag) d.onboarding = d.medidores.length > 0;
    d.versao = 2;
    return d;
  }
  /* Conta sem dados neste aparelho, mas logada na nuvem: espera baixar antes de
   * pré-cadastrar aparelhos ou abrir o cadastro inicial (senão duplicaria tudo). */
  var ADIAR_SEED = false;
  function carregar() {
    var bruto = null;
    try { bruto = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {}
    if (bruto) return migrar(bruto);
    ADIAR_SEED = !!sessao.fbUid;
    return migrar(vazio());
  }
  var D = carregar();
  function salvarLocal() {
    try { localStorage.setItem(CHAVE, JSON.stringify(D)); }
    catch (e) { toast('ERRO AO SALVAR: armazenamento cheio?'); }
  }
  /* Toda gravação passa aqui: carimba o que mudou (mod / apagados), grava no
   * aparelho e agenda o envio para a nuvem. */
  function salvar() { carimbar(); salvarLocal(); agendarEnvio(); }
  if (ADIAR_SEED) carimbar(); else salvar(); // persiste migração/pré-cadastro

  // ───────── formatação ─────────
  var nf = function (n, c) { return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }); };
  var kwh = function (n) { return nf(n, Math.abs(n) < 10 ? 3 : 2) + ' kWh'; };
  var brl = function (n) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var dt = function (iso) {
    return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  var hora = function (iso) { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  function diaKey(d) { d = new Date(d); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function numero(s) {
    s = String(s == null ? '' : s).trim().replace(/\s/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return s !== '' && isFinite(n) ? n : NaN;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function agoraLocal() {
    var d = new Date(); d.setSeconds(0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function lerTs(input) {
    if (!input.value) return new Date().toISOString();
    var d = new Date(input.value);
    return isNaN(d) ? new Date().toISOString() : d.toISOString();
  }
  // toast(msg) simples, ou toast(msg, 'DESFAZER', fn) com botão de ação (fica 6 s)
  function toast(msg, rotulo, acao) {
    var t = $('toast'); t.textContent = msg; t.style.display = 'block';
    if (rotulo && acao) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'toast-acao'; b.textContent = rotulo;
      b.onclick = function () { t.style.display = 'none'; acao(); };
      t.appendChild(b);
    }
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.style.display = 'none'; }, rotulo ? 6000 : 2600);
  }
  var kwhDe = function (watts, minutos, qtd) { return (watts * minutos / 60) / 1000 * (qtd || 1); };
  var kwhUso = function (u) { return kwhDe(u.watts, u.minutos, u.qtd); };
  var ord = function (arr) { return arr.slice().sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; }); };
  function medidor(id) { return D.medidores.find(function (m) { return m.id === id; }); }
  function nomeMed(id) {
    if (id === DESCONHECIDO) return 'Medidor desconhecido';
    var m = medidor(id); return m ? m.nome : 'Medidor removido';
  }
  function aparelho(id) { return D.aparelhos.find(function (a) { return a.id === id; }); }
  /* Duração: o registro guarda MINUTOS (como sempre); a tela usa horas + minutos. */
  function fmtDur(min) {
    min = Math.round(min);
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), r = min - h * 60;
    return h + ' h' + (r ? ' ' + r + ' min' : '');
  }
  function lerDuracao() {
    var th = $('u-h').value.trim(), tm = $('u-m').value.trim();
    if (!th && !tm) return NaN;
    var h = th ? numero(th) : 0, m = tm ? numero(tm) : 0;
    if (!(h >= 0) || !(m >= 0)) return NaN;
    return Math.round((h * 60 + m) * 10) / 10;   // "1,5" h = 90 min; "90" min também vale
  }
  /* Modo "início e fim": o dia é o do INÍCIO; fim menor que o início termina no dia seguinte.
   * Se o resultado cair no futuro (ex.: às 07:00 lançar 22:00→06:00 com o dia de hoje),
   * entende-se que começou ontem. Fim = horário do registro (ts); início fica guardado. */
  var usoModo = (function () { try { return localStorage.getItem('ve_uso_modo') === 'hor' ? 'hor' : 'dur'; } catch (e) { return 'dur'; } })();
  function hhmm(d) { return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function lerHorario() {
    var dia = $('u-dia').value || diaKey(new Date()), a = $('u-ini').value, b = $('u-fim').value;
    if (!a || !b) return null;
    var p = dia.split('-'), ha = a.split(':'), hb = b.split(':');
    var ini = new Date(+p[0], +p[1] - 1, +p[2], +ha[0], +ha[1]), fim = new Date(+p[0], +p[1] - 1, +p[2], +hb[0], +hb[1]);
    var virou = false, ontem = false;
    if (fim <= ini) { fim.setDate(fim.getDate() + 1); virou = true; }
    var futuro = function (d) { return d - Date.now() > 5 * 60000; };
    if (futuro(fim)) {
      // só recua um dia se o INÍCIO ainda não chegou (ex.: de manhã, lançar 19:00→23:00 ou 22:00→06:00);
      // se já começou e o fim é mais tarde, é um fim no futuro mesmo
      if (!futuro(ini)) return { erro: 'O fim do uso está no futuro.' };
      ini.setDate(ini.getDate() - 1); fim.setDate(fim.getDate() - 1); ontem = true;
      if (futuro(fim)) return { erro: 'O fim do uso está no futuro.' };
    }
    return { min: Math.round((fim - ini) / 60000), ini: ini, fim: fim, virou: virou, ontem: ontem };
  }
  function aplicarModoUso(m) {
    usoModo = m; try { localStorage.setItem('ve_uso_modo', m); } catch (e) {}
    $('u-bloco-hor').hidden = m !== 'hor'; $('u-bloco-dur').hidden = m === 'hor';
    // a Qtd. fica sempre visível: no modo horário ela vai para a linha de início/fim
    var q = $('u-campo-qtd'); if (m === 'hor') $('u-hor-l2').appendChild(q); else $('u-bloco-dur').querySelector('.linha').appendChild(q);
    document.querySelectorAll('#u-modo .chip').forEach(function (c) { var on = c.dataset.modo === m; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); });
    if (m === 'hor') { if (!$('u-dia').value) $('u-dia').value = diaKey(new Date()); if (!$('u-fim').value) $('u-fim').value = hhmm(new Date()); }
    atualizaPotencias();
  }
  $('u-modo').onclick = function (e) { var c = e.target.closest('.chip'); if (c) aplicarModoUso(c.dataset.modo); };
  ['u-ini', 'u-fim', 'u-dia'].forEach(function (id) { $(id).addEventListener('input', previewUso); });
  function marcarChipDur() {
    var t = lerDuracao();
    document.querySelectorAll('#u-chips .chip').forEach(function (c) { c.classList.toggle('on', Number(c.dataset.min) === t); });
  }
  function potTxt(u) { return (u.potRotulo ? u.potRotulo + ' · ' : '') + nf(u.watts, 0) + ' W' + (u.qtd > 1 ? ' × ' + nf(u.qtd, 0) : ''); }
  var ehLamp = function (a) { return !!(a && a.tipo === 'lampadas'); };
  function lampTxt(ls) { return ls.map(function (l) { return nf(l.qtd, 0) + '×' + nf(l.w, 0) + ' W'; }).join(' + '); }
  function faixaW(a) {
    if (ehLamp(a)) return 'qtd. × W';
    var ws = a.potencias.map(function (p) { return p.watts; });
    var mn = Math.min.apply(null, ws), mx = Math.max.apply(null, ws);
    return mn === mx ? nf(mx, 0) + ' W' : nf(mn, 0) + '–' + nf(mx, 0) + ' W';
  }
  /* ───────── sempre ligado (v2.22) ─────────
   * Aparelho marcado "sempre ligado" (geladeira, roteador, standby) conta 24 h por dia sem
   * registrar uso, pela 1ª potência > 0. Usos antigos desse aparelho saem das somas (senão contaria duas vezes). */
  function wSempre(a) {
    if (!a || !a.sempre || ehLamp(a)) return 0;
    var pt = a.potencias.find(function (x) { return x.watts > 0; });
    return pt ? pt.watts : 0;
  }
  function medDoAparelho(a) {
    var id = a.medidorId || '';
    if (!id && D.medidores.length === 1) id = D.medidores[0].id;
    return id;
  }
  function sempreLigados(medId) { return D.aparelhos.filter(function (a) { return wSempre(a) > 0 && (!medId || medDoAparelho(a) === medId); }); }
  function kwhSempre(horas, medId) { return sempreLigados(medId).reduce(function (t, a) { return t + wSempre(a) * horas / 1000; }, 0); }
  function usoConta(u) { return !wSempre(aparelho(u.aparelhoId)); }
  /* Em qual medidor um uso entra: o do aparelho (atual), senão o gravado no uso;
   * sem definição e com um único medidor → esse medidor. */
  function medDoUso(u) {
    var a = aparelho(u.aparelhoId);
    var id = (a && a.medidorId) || u.medidorId || '';
    if (!id && D.medidores.length === 1) id = D.medidores[0].id;
    return id;
  }

  // ───────── tarifa: faixas + bandeira ─────────
  var BANDS = ['verde', 'amarela', 'vermelha1', 'vermelha2'];
  var BAND_UI = {
    verde: { emoji: '🟢', curto: 'VERDE', cor: 'var(--verde)' },
    amarela: { emoji: '🟡', curto: 'AMARELA', cor: 'var(--amarelo)' },
    vermelha1: { emoji: '🔴', curto: 'VERM. P1', cor: 'var(--vermelho)' },
    vermelha2: { emoji: '🔴🔴', curto: 'VERM. P2', cor: 'var(--vermelho)' }
  };
  /* Referência Light — residencial — Rio (nov/2026).
   * calculo 'tributos' (padrão desde a v2.11): tarifa base SEM impostos (TE+TUSD) + bandeira,
   *   com PIS, COFINS e ICMS "por dentro" (÷ (1 − soma das alíquotas)) + COSIP fixa.
   *   ICMS-RJ residencial: até 50 kWh isento, 51–300 18%, acima de 300 24% — a faixa atingida
   *   vale para a conta inteira. Base 0,91516 = 1,00844 (faixa isenta da tabela antiga) sem 9,25% de PIS/COFINS.
   * calculo 'embutido': faixas com impostos já incluídos (modelo até a v2.10). */
  /* Impostos Light/RJ — médias de NF3e de 2026 informadas pelo usuário (v2.12):
   *   ICMS: até 220 kWh 18% · até 300 kWh 20% · acima 24% (inclui FECP), sobre a conta inteira;
   *         a isenção até 50 kWh (Lei estadual, fontes públicas) foi mantida como 1ª faixa.
   *   PIS 0,97% + COFINS 4,45% = 5,42% efetivos (não as alíquotas cheias de 9,25%).
   *   COSIP Rio (Lei 9.049/2025): valor fixo por faixa de consumo mensal. */
  // ICMS_RJ e COSIP_RIO: valores no topo do arquivo (o boot já precisa deles)
  function valorCosip(k, c) {
    if (!c || !c.ativa) return 0;
    if (c.modo === 'fixo') return c.fixo >= 0 ? c.fixo : 0;   // v2.25: valor da conta (a prefeitura fixa a faixa; não muda a cada mês)
    if (!Array.isArray(c.faixas)) return 0;
    var f = c.faixas.find(function (x) { return x.ate == null || k <= x.ate; });
    return f ? f.valor : 0;
  }
  function tarifaPadrao() {
    return {
      distribuidora: 'Light', calculo: 'tributos', modo: 'progressivo',
      tarifaBase: 0.94793, pis: 0.0098, cofins: 0.0454, impostosV: 3,   // conta Light dez/2026 (v2.25)
      icmsFaixas: ICMS_RJ.map(function (f) { return { ate: f.ate, aliq: f.aliq }; }),
      cosip: { ativa: true, modo: 'fixo', fixo: 25.54, faixas: COSIP_RIO.map(function (f) { return { ate: f.ate, valor: f.valor }; }) },
      faixas: [{ ate: 50, tarifa: 1.00844 }, { ate: 300, tarifa: 1.22980 }, { ate: null, tarifa: 1.32689 }],
      bandeira: 'verde',
      bandeiraMes: {},   // v2.19: { 'AAAA-MM': 'amarela', ... } — a ANEEL define uma bandeira por mês
      bandeiras: {
        verde: { label: 'Verde', acrescimo: 0 }, amarela: { label: 'Amarela', acrescimo: 0.01885 },
        vermelha1: { label: 'Vermelha Patamar 1', acrescimo: 0.04463 }, vermelha2: { label: 'Vermelha Patamar 2', acrescimo: 0.07877 }
      },
      ultimaAtualizacao: '2026-12-29'
    };
  }
  var cent = function (v) { return Math.round(v * 100 + 1e-9) / 100; };
  /* Detalhamento da conta para um consumo MENSAL. Cada linha é arredondada a centavos,
   * como na fatura. modo 'progressivo': cada faixa cobra só a sua parte;
   * modo 'faixa_unica': a tarifa da faixa atingida vale para todo o consumo. */
  function aliqIcms(k, cfg) {
    var f = (cfg.icmsFaixas || []).find(function (x) { return x.ate == null || k <= x.ate; });
    return f ? f.aliq : 0;
  }
  /* bandeira: chave ('amarela'), objeto de bandeiraPeriodo() (rateio por dias) ou vazio:
   * vazio = a do ciclo atual (TAR.band) quando o cálculo é da própria conta. */
  function resolverBand(cfg, bandeira) {
    if (bandeira && typeof bandeira === 'object') return bandeira;
    var b = cfg.bandeiras[bandeira] || { label: bandeira, acrescimo: 0 };
    return { chave: bandeira, label: b.label, acrescimo: b.acrescimo };
  }
  function detalharCusto(kwhTotal, cfg, bandeira) {
    if (!bandeira && (!cfg || cfg === D.tarifaCfg) && TAR.band) bandeira = TAR.band;
    cfg = cfg || D.tarifaCfg; bandeira = bandeira || cfg.bandeira;
    if (cfg.calculo === 'tributos') return detalharTributos(kwhTotal, cfg, bandeira);
    var k = Math.max(0, Number(kwhTotal) || 0), linhas = [], ini = 0;
    if (cfg.modo === 'faixa_unica') {
      var f = cfg.faixas.find(function (x) { return x.ate == null || k <= x.ate; }) || cfg.faixas[cfg.faixas.length - 1];
      var i0 = cfg.faixas.indexOf(f);
      if (k > 0) linhas.push({ rotulo: 'Faixa ' + (i0 + 1) + ' (todo o consumo)', kwh: k, tarifa: f.tarifa, valor: cent(k * f.tarifa) });
    } else {
      cfg.faixas.forEach(function (f, i) {
        var fim = f.ate == null ? Infinity : f.ate, q = Math.max(0, Math.min(k, fim) - ini);
        if (q > 0) linhas.push({ rotulo: 'Faixa ' + (i + 1), kwh: q, tarifa: f.tarifa, valor: cent(q * f.tarifa) });
        ini = fim;
      });
    }
    var base = linhas.reduce(function (s2, l) { return s2 + l.valor; }, 0);
    var b = resolverBand(cfg, bandeira);
    var vb = cent(k * b.acrescimo);
    return { kwh: k, linhas: linhas, base: cent(base), bandeira: Object.assign({}, b, { valor: vb }), total: cent(base + vb) };
  }
  /* Conta do mês no modelo com tributos, EM CASCATA como na NF3e da Light (corrigido na v2.25):
   *   líquido   = kWh × (tarifa base + bandeira)
   *   base PIS/COFINS = líquido ÷ (1 − PIS − COFINS)        ← o ICMS não entra na base do PIS/COFINS
   *   total energia   = base PIS/COFINS ÷ (1 − ICMS)        ← o ICMS é "por dentro" do total
   *   conta dez/2026: 782 × 0,94793 = 741,28 → ÷ 0,9448 = 784,59 → ÷ 0,76 = 1.032,36 (+ COSIP 25,54 = 1.057,90)
   * Até a v2.24 o app somava as alíquotas e dividia uma vez só (dava ~2% a mais). */
  function detalharTributos(kwhTotal, cfg, bandeira) {
    var k = Math.max(0, Number(kwhTotal) || 0), b = resolverBand(cfg, bandeira);
    var energia = cent(k * cfg.tarifaBase), vb = cent(k * b.acrescimo), liquido = energia + vb;
    var icms = aliqIcms(k, cfg), dPC = 1 - cfg.pis - cfg.cofins;
    var basePC = cent(dPC > 0 ? liquido / dPC : liquido), bruto = icms < 1 ? basePC / (1 - icms) : basePC;
    var tributos = [
      { rotulo: 'PIS ' + nf(cfg.pis * 100, 2) + '%', valor: cent(basePC * cfg.pis) },
      { rotulo: 'COFINS ' + nf(cfg.cofins * 100, 2) + '%', valor: cent(basePC * cfg.cofins) },
      { rotulo: 'ICMS ' + nf(icms * 100, 0) + '%' + (icms ? '' : ' (isento)'), valor: cent(bruto * icms) }
    ];
    var vTrib = tributos.reduce(function (s2, x) { return s2 + x.valor; }, 0);
    var c = cfg.cosip || {}, vCosip = cent(valorCosip(k, c));
    return { kwh: k, calculo: 'tributos', aliqIcms: icms,
      linhas: [{ rotulo: 'Energia (TE+TUSD)', kwh: k, tarifa: cfg.tarifaBase, valor: energia }],
      bandeira: Object.assign({}, b, { valor: vb }),
      liquido: cent(liquido), tributos: tributos, cosip: vCosip, cosipIsento: !!c.ativa && vCosip === 0, cosipAtiva: !!c.ativa,
      vTributos: cent(vTrib), semCosip: cent(liquido + vTrib), total: cent(liquido + vTrib + vCosip) };
  }
  /* Interface pedida no patch v2.12: o total já sai de detalharCusto (que inclui tributos e COSIP);
   * aqui só se reorganiza para exibição. Não soma nada por fora (evita contar COSIP/ICMS duas vezes). */
  function calcularContaCompleta(kwhTotal) {
    var d = detalharCusto(kwhTotal);
    if (d.calculo !== 'tributos') return { kwhTotal: d.kwh, totalFinal: d.total, embutido: true };
    var t = function (i) { return d.tributos[i].valor; }, imp = d.vTributos + d.cosip;
    return { kwhTotal: d.kwh, energiaPura: d.liquido, subtotalEnergia: d.liquido,
      icms: { aliquota: d.aliqIcms, valor: t(2) }, pisCofins: { aliquota: D.tarifaCfg.pis + D.tarifaCfg.cofins, valor: cent(t(0) + t(1)) },
      cosip: { valor: d.cosip }, impostoTotal: cent(imp), totalFinal: d.total,
      percentualImpostos: d.total > 0 ? (imp / d.total * 100).toFixed(1) : '0.0' };
  }
  function calcularCusto(kwhTotal, cfg, bandeira) { return detalharCusto(kwhTotal, cfg, bandeira).total; }
  /* Avisos de "degrau": a faixa atingida muda a conta inteira (ICMS) ou cria a COSIP. */
  function alertasFaixa(k, cfg) {
    cfg = cfg || D.tarifaCfg; if (cfg.calculo !== 'tributos' || !(k > 0)) return [];
    var out = [], prox = function (lim) { return lim != null && k <= lim && k > lim * 0.88; };
    (cfg.icmsFaixas || []).forEach(function (f, i) {
      var nx = cfg.icmsFaixas[i + 1];
      if (nx && prox(f.ate) && nx.aliq > f.aliq) out.push('Faltam ' + nf(f.ate - k, 0) + ' kWh para passar de ' + f.ate + ' kWh: o ICMS iria de ' + nf(f.aliq * 100, 0) + '% para ' + nf(nx.aliq * 100, 0) + '% sobre a conta inteira (+' + brl(calcularCusto(f.ate + 1, cfg) - calcularCusto(f.ate, cfg)) + ' por 1 kWh a mais).');
    });
    var c = cfg.cosip || {};
    if (c.ativa && Array.isArray(c.faixas)) c.faixas.forEach(function (f, i) {
      var nx = c.faixas[i + 1];
      if (nx && prox(f.ate) && nx.valor > f.valor) out.push('Faltam ' + nf(f.ate - k, 0) + ' kWh para a COSIP ir de ' + brl(f.valor) + ' para ' + brl(nx.valor) + ' no mês.');
    });
    return out;
  }

  /* Tarifa por faixa só faz sentido sobre o total do MÊS. Para itens isolados (um uso,
   * um dia, um intervalo) usamos a tarifa média efetiva do mês projetado — assim a soma
   * das partes bate com a conta do mês. Sem projeção ainda: faixa 2 + bandeira. */
  var TAR = { efetiva: 1, ref: null, base: 'tudo', band: null };

  /* ───────── bandeira por mês (v2.19) ─────────
   * A ANEEL anuncia a bandeira de cada mês no fim do mês anterior. Guardamos a de cada mês em
   * tarifaCfg.bandeiraMes; mês sem registro usa a bandeira atual (tarifaCfg.bandeira).
   * Quando o ciclo atravessa dois meses, a distribuidora aplica cada bandeira pelos dias de
   * consumo em cada mês (pro rata die) — bandeiraPeriodo() faz esse rateio. */
  function mesKey(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1); }
  function mesAtual() { return mesKey(new Date()); }
  function nomeMes(ym) { return MESES[+ym.slice(5) - 1]; }
  function bandeiraDoMes(ym) {
    var m = D.tarifaCfg.bandeiraMes || {};
    return m[ym] && D.tarifaCfg.bandeiras[m[ym]] ? { b: m[ym], conf: true } : { b: D.tarifaCfg.bandeira, conf: false };
  }
  function definirBandeiraMes(ym, b) {
    D.tarifaCfg.bandeiraMes[ym] = b;
    if (ym === mesAtual()) D.tarifaCfg.bandeira = b;
  }
  /* Rateio da bandeira pelos dias de [ini, fim) — datas/ISO. Devolve o objeto aceito por detalharCusto. */
  function bandeiraPeriodo(ini, fim) {
    var c = D.tarifaCfg, d = new Date(ini), f = new Date(fim), partes = [], idx = {};
    d.setHours(12, 0, 0, 0); f.setHours(12, 0, 0, 0);
    if (!(f > d)) f = new Date(d.getTime() + 864e5);
    for (; d < f; d.setDate(d.getDate() + 1)) {
      var ym = mesKey(d);
      if (!(ym in idx)) { var bm = bandeiraDoMes(ym); idx[ym] = partes.length; partes.push({ ym: ym, b: bm.b, conf: bm.conf, dias: 0 }); }
      partes[idx[ym]].dias++;
    }
    var total = partes.reduce(function (t, x) { return t + x.dias; }, 0);
    var acr = partes.reduce(function (t, x) { return t + x.dias * (c.bandeiras[x.b].acrescimo || 0); }, 0) / total;
    var unica = partes.every(function (x) { return x.b === partes[0].b; });
    var pred = partes.slice().sort(function (a, b) { return b.dias - a.dias; })[0].b;
    return { chave: unica ? partes[0].b : pred, misto: !unica, acrescimo: acr, partes: partes,
      label: unica ? c.bandeiras[partes[0].b].label : partes.map(function (x) { return c.bandeiras[x.b].label.replace('Patamar ', 'P') + ' ' + x.dias + ' d'; }).join(' + ') };
  }
  /* Bandeira da conta em andamento: do início do ciclo atual até 30 dias depois
   * (sem marca de ciclo: só a do mês atual). */
  function bandeiraCicloAtual() {
    var ini = null;
    D.medidores.forEach(function (m) { var t = inicioCiclo(m.id); if (t && (!ini || t < ini)) ini = t; });
    if (!ini) return bandeiraPeriodo(new Date(), new Date(Date.now() + 864e5));
    var a = new Date(ini); return bandeiraPeriodo(a, new Date(a.getTime() + 30 * 864e5));
  }
  // ═════════ CHEGOU A CONTA DE LUZ (v2.25) ═════════
  /* A conta real manda: cria (ou reaproveita) as leituras da distribuidora nas duas datas, marca as duas
   * como início de ciclo, tira marcas de ciclo que ficaram no meio, atualiza a tarifa com os valores da
   * conta e guarda a conta em tarifaCfg.contas (sincroniza com a tarifa). Não apaga leituras suas sem perguntar. */
  function contas() { if (!Array.isArray(D.tarifaCfg.contas)) D.tarifaCfg.contas = []; return D.tarifaCfg.contas; }
  function htmlContaDoCiclo(medId, c, bc) {
    if (!c.fechado) return '';
    var ct = contas().find(function (x) { return x.medidorId === medId && x.ini === diaKey(c.a.ts) && x.fim === diaKey(c.fim.ts); });
    if (!ct) return '';
    var app = calcularCusto(ct.kwh, null, bc);
    return '<div class="conta-linha">🧾 Conta real: <b class="num">' + nf(ct.kwh, 0) + ' kWh' + (ct.total ? ' · ' + brl(ct.total) : '') + '</b>' +
      (ct.total ? ' <span class="dim">· app calcula ' + brl(app) + ' (' + (app - ct.total >= 0 ? '+' : '−') + brl(Math.abs(app - ct.total)) + ')</span>' : '') + '</div>';
  }
  var crSug = '|';
  function crMed() { return D.medidores.length > 1 ? $('cr-med').value : (D.medidores[0] || {}).id; }
  function renderContaForm() {
    opcoesMedidores($('cr-med')); $('cr-campo-med').hidden = D.medidores.length < 2;
    if ($('card-conta').contains(document.activeElement)) return;
    var mid = crMed(); if (!mid) return;
    // sugestão: o início do ciclo atual — acompanha a marca (se a pessoa não digitou outra coisa por cima)
    var atualIni = $('cr-ini-d').value + '|' + $('cr-ini-k').value;
    if (atualIni === '|' || atualIni === crSug) {
      var ic = inicioCiclo(mid), l = ic && D.leituras.find(function (x) { return x.medidorId === mid && x.ts === ic; });
      $('cr-ini-d').value = l ? diaKey(l.ts) : ''; $('cr-ini-k').value = l ? String(l.kwh).replace('.', ',') : '';
      crSug = $('cr-ini-d').value + '|' + $('cr-ini-k').value;
    }
    if (!$('cr-prox').value && proxLeitura(mid)) $('cr-prox').value = proxLeitura(mid);
    if (!$('cr-fim-d').value) $('cr-fim-d').value = diaKey(new Date());
    var c = D.tarifaCfg;
    $('cr-tarifa').placeholder = nf(c.tarifaBase, 5); $('cr-cosip').placeholder = nf(c.cosip && c.cosip.modo === 'fixo' ? c.cosip.fixo : 0, 2);
    $('cr-pis').placeholder = nf(c.pis * 100, 2); $('cr-cofins').placeholder = nf(c.cofins * 100, 2);
    previaConta();
  }
  function lerConta() {
    var f = { mid: crMed(), iniK: $('cr-ini-d').value, fimK: $('cr-fim-d').value, kIni: numero($('cr-ini-k').value), kFim: numero($('cr-fim-k').value),
      hora: $('cr-hora').value, total: $('cr-total').value.trim() ? numero($('cr-total').value) : null };
    if (!f.mid) return 'Cadastre um medidor primeiro.';
    if (!f.iniK || !f.fimK) return 'Preencha as duas datas.';
    if (!(f.fimK > f.iniK)) return 'A data da leitura atual deve ser depois da anterior.';
    if (!(f.kIni >= 0) || !(f.kFim >= 0)) return 'Preencha as duas leituras (kWh).';
    if (f.kFim < f.kIni) return 'A leitura atual é menor que a anterior. Confira (ou houve troca de medidor).';
    if (f.total !== null && !(f.total > 0)) return 'Total a pagar inválido.';
    f.prox = $('cr-prox').value;
    if (f.prox && f.prox <= f.fimK) return 'A próxima leitura deve ser depois da leitura atual da conta.';
    var hm = (f.hora || '12:00').split(':'), mk = function (k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], +hm[0] || 0, +hm[1] || 0).toISOString(); };
    f.tsIni = f.hora ? mk(f.iniK) : encaixar(f.mid, f.iniK, f.kIni, mk(f.iniK));
    f.tsFim = f.hora ? mk(f.fimK) : encaixar(f.mid, f.fimK, f.kFim, mk(f.fimK));
    if (new Date(f.tsFim) > new Date(Date.now() + 864e5)) return 'A leitura atual está no futuro.';
    var m = medidor(f.mid); f.kwh = (f.kFim - f.kIni) * (m ? m.mult || 1 : 1);
    f.dias = Math.round((new Date(f.fimK + 'T12:00:00') - new Date(f.iniK + 'T12:00:00')) / 864e5);
    var opc = function (id, mn, mx, pct) { var t = $(id).value.trim(); if (!t) return undefined; var v = numero(t); return v > mn && v < mx ? (pct ? Math.round(v * 10000) / 1000000 : v) : NaN; };
    f.tarifa = opc('cr-tarifa', 0.05, 10); f.cosip = $('cr-cosip').value.trim() ? numero($('cr-cosip').value) : undefined;
    f.pis = opc('cr-pis', -0.01, 60, true); f.cofins = opc('cr-cofins', -0.01, 60, true);
    if ([f.tarifa, f.pis, f.cofins].some(function (v) { return v !== undefined && isNaN(v); }) || (f.cosip !== undefined && !(f.cosip >= 0 && f.cosip < 2000))) return 'Algum valor da conta está inválido.';
    return f;
  }
  function previaConta() {
    var f = lerConta();
    $('cr-prev').textContent = typeof f === 'string' ? '' : 'Pela conta: ' + nf(f.kwh, 0) + ' kWh em ' + f.dias + ' dias (' + nf(f.kwh / f.dias, 1) + ' kWh/dia)';
  }
  ['cr-ini-d', 'cr-fim-d', 'cr-ini-k', 'cr-fim-k', 'cr-med'].forEach(function (id) { $(id).addEventListener('input', previaConta); $(id).addEventListener('change', previaConta); });
  /* A conta não diz a HORA da leitura. Sem horário informado, a leitura da conta é encaixada entre as suas:
   * depois da última sua com valor menor e antes da primeira com valor maior (interpolando), dentro do dia
   * da conta. Ex.: Light 40.223 em 29/12; você leu 40.200 às 22:00 de 28/12 e 40.230 às 08:00 → ≈ 05:40. */
  function encaixar(mid, dia, k, padrao) {
    var L = D.leituras.filter(function (x) { return x.medidorId === mid && !x.conta; }), t = function (x) { return new Date(x.ts).getTime(); };
    var lo = null, up = null;
    L.forEach(function (x) {
      if (x.kwh < k && (!lo || t(x) > t(lo))) lo = x;
      if (x.kwh > k && (!up || t(x) < t(up))) up = x;
    });
    var p = dia.split('-'), d0 = new Date(+p[0], +p[1] - 1, +p[2], 0, 0).getTime(), d1 = d0 + 864e5 - 60000, tp = new Date(padrao).getTime();
    var min = lo ? t(lo) : -Infinity, max = up ? t(up) : Infinity;
    if (tp > min && tp < max) return padrao;
    if (!(min < max)) return padrao;   // suas leituras se contradizem: fica o padrão (a diferença aparece como "não batem")
    var alvo = lo && up ? min + (k - lo.kwh) / (up.kwh - lo.kwh) * (max - min) : lo ? min + 60000 : max - 60000;
    alvo = Math.min(Math.max(alvo, d0), d1);
    return alvo > min && alvo < max ? new Date(alvo).toISOString() : padrao;
  }
  /* Valor do relógio num instante, pelas suas leituras (interpolação); null sem leitura antes e depois. */
  function valorEm(mid, ts) {
    var tt = new Date(ts).getTime(), a = null, b = null;
    D.leituras.forEach(function (x) {
      if (x.medidorId !== mid || x.conta) return;
      var tx = new Date(x.ts).getTime();
      if (tx <= tt && (!a || tx > new Date(a.ts).getTime())) a = x;
      if (tx >= tt && (!b || tx < new Date(b.ts).getTime())) b = x;
    });
    if (!a || !b) return null;
    var ta = new Date(a.ts).getTime(), tb = new Date(b.ts).getTime();
    return tb === ta ? a.kwh : a.kwh + (b.kwh - a.kwh) * (tt - ta) / (tb - ta);
  }
  /* Leitura da distribuidora num dia: reaproveita a já lançada pela conta (ou uma sua igual, no mesmo dia). */
  function leituraDaConta(mid, ts, k) {
    var dia = diaKey(ts), L = D.leituras.filter(function (x) { return x.medidorId === mid && diaKey(x.ts) === dia; });
    var l = L.find(function (x) { return x.conta; }) || L.find(function (x) { return Math.abs(x.kwh - k) < 0.05; });
    if (l) { var mudou = l.kwh !== k || (l.conta && l.ts !== ts); l.kwh = k; if (l.conta) l.ts = ts; if (mudou) { l.editada = true; l.editadaEm = new Date().toISOString(); } }
    else { l = { id: novoId(), ts: ts, kwh: k, medidorId: mid, criadoEm: new Date().toISOString() }; D.leituras.push(l); }
    l.conta = true; l.inicioCiclo = true; if (!l.obs) l.obs = 'Leitura da conta de luz';
    return l;
  }
  function inconsistentes(mid, a, b) {
    return D.leituras.filter(function (x) {
      if (x.medidorId !== mid || x.id === a.id || x.id === b.id) return false;
      if (x.ts < a.ts) return x.kwh > a.kwh;
      if (x.ts > b.ts) return x.kwh < b.kwh;
      return x.kwh < a.kwh || x.kwh > b.kwh;
    });
  }
  var crRuins = [];
  $('cr-aplicar').onclick = function () {
    var f = lerConta();
    if (typeof f === 'string') { $('cr-res').innerHTML = '<div class="alerta">' + esc(f) + '</div>'; return; }
    var vI = valorEm(f.mid, f.tsIni), vF = valorEm(f.mid, f.tsFim), mm = medidor(f.mid);
    var antes = vI !== null && vF !== null ? { valido: true, kwh: (vF - vI) * (mm ? mm.mult || 1 : 1) } : { valido: false };
    var marcas = D.leituras.filter(function (x) { return x.medidorId === f.mid && x.inicioCiclo && !x.conta && diaKey(x.ts) >= f.iniK && diaKey(x.ts) <= f.fimK &&
      !(diaKey(x.ts) === f.iniK && Math.abs(x.kwh - f.kIni) < 0.05) && !(diaKey(x.ts) === f.fimK && Math.abs(x.kwh - f.kFim) < 0.05); });
    var muda = [];
    if (f.tarifa !== undefined) muda.push('tarifa base ' + rs5(f.tarifa) + '/kWh');
    if (f.pis !== undefined || f.cofins !== undefined) muda.push('PIS/COFINS ' + nf((f.pis !== undefined ? f.pis : D.tarifaCfg.pis) * 100, 2) + '% / ' + nf((f.cofins !== undefined ? f.cofins : D.tarifaCfg.cofins) * 100, 2) + '%');
    if (f.cosip !== undefined) muda.push('COSIP fixa ' + brl(f.cosip));
    if (!confirm('Aplicar a conta de ' + dataBr(f.iniK) + ' a ' + dataBr(f.fimK) + '?\n\n' +
      '• Leitura ' + nf(f.kIni, 0) + ' em ' + dataBr(f.iniK) + ' e ' + nf(f.kFim, 0) + ' em ' + dataBr(f.fimK) + ' (as da conta), as duas como início de ciclo\n' +
      '• Novo ciclo a partir de ' + dataBr(f.fimK) + '\n' +
      (marcas.length ? '• Tira a marca de ciclo de ' + marcas.length + ' leitura(s) sua(s) no meio\n' : '') +
      (muda.length ? '• Atualiza: ' + muda.join(', ') + '\n' : '') + '\nSuas leituras continuam guardadas.')) return;
    var a = leituraDaConta(f.mid, f.tsIni, f.kIni), b = leituraDaConta(f.mid, f.tsFim, f.kFim);
    marcas.forEach(function (x) { delete x.inicioCiclo; });
    var c = D.tarifaCfg;
    if (f.tarifa !== undefined) { c.tarifaBase = f.tarifa; c.calculo = 'tributos'; }
    if (f.pis !== undefined) c.pis = f.pis;
    if (f.cofins !== undefined) c.cofins = f.cofins;
    if (f.cosip !== undefined) c.cosip = Object.assign({}, c.cosip, { ativa: true, modo: 'fixo', fixo: f.cosip });
    if (muda.length) c.ultimaAtualizacao = hoje();
    var lista = contas().filter(function (x) { return !(x.medidorId === f.mid && x.fim === f.fimK); });
    lista.push({ id: novoId(), medidorId: f.mid, ini: f.iniK, fim: f.fimK, kwhIni: f.kIni, kwhFim: f.kFim, kwh: f.kwh, dias: f.dias, total: f.total,
      tarifa: c.tarifaBase, pis: c.pis, cofins: c.cofins, cosip: c.cosip.modo === 'fixo' ? c.cosip.fixo : null, criadaEm: new Date().toISOString() });
    c.contas = lista.sort(function (x, y) { return x.fim < y.fim ? -1 : 1; }).slice(-24);
    crRuins = inconsistentes(f.mid, a, b);
    if (f.prox) definirProx(f.mid, f.prox); else if (proxLeitura(f.mid) && proxLeitura(f.mid) <= somaDias(f.fimK, 10)) definirProx(f.mid, '');   // essa data era desta conta
    pModo = null; $('cr-prox').value = '';
    salvar(); render();
    var appR = calcularCusto(f.kwh, null, bandeiraPeriodo(f.tsIni, f.tsFim));
    $('cr-res').innerHTML = '<div class="cr-ok">✓ <b>Conta aplicada.</b> Novo ciclo desde ' + dataBr(f.fimK) + '.<ul>' +
      '<li>Pela conta: <b class="num">' + nf(f.kwh, 0) + ' kWh</b> em ' + f.dias + ' dias' + (antes.valido ? ' · suas anotações davam ≈ ' + nf(antes.kwh, 0) + ' kWh (' + (antes.kwh - f.kwh >= 0 ? '+' : '−') + nf(Math.abs(antes.kwh - f.kwh), 0) + ')' : '') + '</li>' +
      (f.total ? '<li>Conta: <b class="num">' + brl(f.total) + '</b> · o app calcula ' + brl(appR) + ' (' + (appR - f.total >= 0 ? '+' : '−') + brl(Math.abs(appR - f.total)) + ')' +
        (Math.abs(appR - f.total) > Math.max(2, f.total * 0.01) ? ' — confira a bandeira de cada mês e os valores da conta em "Valores da conta"' : '') + '</li>' : '') +
      (marcas.length ? '<li>' + marcas.length + ' marca(s) de ciclo no meio foram retiradas.</li>' : '') +
      (muda.length ? '<li>Tarifa atualizada: ' + esc(muda.join(', ')) + '.</li>' : '') + '</ul>' +
      (crRuins.length ? '<div class="alerta" style="margin-top:8px">⚠ ' + crRuins.length + ' leitura(s) sua(s) não batem com as da conta (' + crRuins.slice(0, 4).map(function (x) { return dt(x.ts) + ': ' + nf(x.kwh, 1); }).join(' · ') + (crRuins.length > 4 ? '…' : '') + '). Elas distorcem o consumo por dia.' +
        '<br><button type="button" class="btn-corrigir" id="cr-excluir">Excluir essas leituras</button></div>' : '') + '</div>';
    ['cr-ini-k', 'cr-fim-k', 'cr-total', 'cr-tarifa', 'cr-cosip', 'cr-pis', 'cr-cofins', 'cr-ini-d', 'cr-fim-d'].forEach(function (id) { $(id).value = ''; });
    if (document.activeElement) document.activeElement.blur();
    $('cr-prev').textContent = ''; renderContaForm(); toast('CONTA APLICADA · NOVO CICLO ✓');
  };
  $('cr-res').addEventListener('click', function (e) {
    if (e.target.id !== 'cr-excluir' || !crRuins.length) return;
    if (!confirm('Excluir ' + crRuins.length + ' leitura(s) que não batem com a conta?')) return;
    var ids = crRuins.map(function (x) { return x.id; });
    D.leituras = D.leituras.filter(function (x) { return ids.indexOf(x.id) < 0; });   // a lápide para a nuvem sai no salvar (carimbar)
    crRuins = []; salvar(); render(); e.target.parentNode.remove(); toast('LEITURAS EXCLUÍDAS ✓');
  });

  /* Notas sob a linha da bandeira: rateio entre meses e meses ainda não confirmados. */
  function notaBandeira(b) {
    if (!b || !b.partes) return '';
    var c = D.tarifaCfg, h = '';
    if (b.misto) h += '<p class="rp-nota">🚦 Este ciclo passa por ' + b.partes.length + ' meses: cada bandeira vale pelos dias de cada mês (' +
      b.partes.map(function (x) { return x.dias + ' d de ' + nomeMes(x.ym).toLowerCase() + ' ' + BAND_UI[x.b].emoji; }).join(', ') + '), como faz a distribuidora.</p>';
    var falta = b.partes.filter(function (x) { return !x.conf; });
    if (falta.length) h += '<p class="rp-nota">Bandeira de ' + falta.map(function (x) { return nomeMes(x.ym).toLowerCase(); }).join(' e ') +
      ' ainda não informada: usando ' + BAND_UI[c.bandeira].emoji + ' ' + esc(c.bandeiras[c.bandeira].label) + '. Ajuste em Configurações → Bandeira de cada mês.</p>';
    return h;
  }

  function atualizaTarifa() {
    var c = D.tarifaCfg, bm = c.bandeiraMes && c.bandeiraMes[mesAtual()];
    if (bm && c.bandeiras[bm] && c.bandeira !== bm) c.bandeira = bm;   // virou o mês e a bandeira dele já estava informada
    TAR.band = null; TAR.band = bandeiraCicloAtual();
    var R = temCiclo() ? calcular({ ciclo: true }) : null, pd = R ? R.porDia : null;
    TAR.base = 'ciclo';
    if (pd === null && temCiclo()) {   // ciclo recém-aberto (menos de meio dia): ritmo dos últimos 30 dias, NÃO o histórico inteiro
      var c30 = consumoPeriodo(diaMenos(29), diaKey(new Date()), '');
      if (c30.valido) { pd = c30.media; TAR.base = '30d'; }
    }
    if (pd === null) { R = calcular(); pd = R.porDia; TAR.base = 'tudo'; }
    var ref = pd !== null && pd > 0 ? pd * 30 : null;
    TAR.ref = ref;
    var acr = TAR.band.acrescimo;
    if (c.calculo === 'tributos') {
      // a COSIP é taxa fixa do mês: fica fora do custo por kWh de cada uso/dia/intervalo
      TAR.efetiva = ref ? detalharCusto(ref).semCosip / ref : (c.tarifaBase + acr) / (1 - c.pis - c.cofins) / (1 - aliqIcms(150, c));
    } else {
      TAR.efetiva = ref ? calcularCusto(ref) / ref : c.faixas[1].tarifa + acr;
    }
    renderBadge(); renderLembreteBandeira();
  }
  var custo = function (k) { return k * TAR.efetiva; };
  function ritmoTxt() { return TAR.base === 'ciclo' ? 'do ciclo atual' : TAR.base === '30d' ? 'dos últimos 30 dias (o ciclo acabou de começar)' : 'de todo o histórico'; }
  function rs5(v) { return 'R$ ' + nf(v, 5); }
  /* Lembrete no Início: o mês atual ainda não tem bandeira informada. "Depois" esconde até fechar o app. */
  function renderLembreteBandeira() {
    var box = $('lemb-band'), ym = mesAtual(), c = D.tarifaCfg;
    var pend = D.onboarding && !(c.bandeiraMes && c.bandeiraMes[ym]) && sessionStorage.getItem('ve_lemb_band') !== ym;
    box.hidden = !pend; if (!pend) return;
    box.innerHTML = '<h2>🚦 BANDEIRA DE ' + nomeMes(ym).toUpperCase() + '</h2>' +
      '<p>Qual é a bandeira de ' + nomeMes(ym).toLowerCase() + '? A ANEEL anuncia no fim do mês anterior (aneel.gov.br ou na sua conta de luz). ' +
      'Até você informar, o app usa ' + BAND_UI[c.bandeira].emoji + ' ' + esc(c.bandeiras[c.bandeira].label) + '.</p>' +
      '<div class="bandeiras" role="radiogroup" aria-label="Bandeira de ' + nomeMes(ym) + '">' + htmlBandeiras('lemb', null, c) + '</div>' +
      '<div class="lemb-acoes"><button type="button" id="lemb-depois">Lembrar depois</button></div>';
    $('lemb-depois').onclick = function () { sessionStorage.setItem('ve_lemb_band', ym); box.hidden = true; };
  }
  function renderBandMeses() {
    var c = D.tarifaCfg, hojeD = new Date(), meses = [];
    for (var i = -3; i <= 1; i++) meses.push(mesKey(new Date(hojeD.getFullYear(), hojeD.getMonth() + i, 1)));
    $('t-band-tit').textContent = 'BANDEIRA DE ' + nomeMes(mesAtual()).toUpperCase() + ' (ATUAL)';
    $('t-band-meses').innerHTML = meses.map(function (ym) {
      var v = (c.bandeiraMes || {})[ym] || '', atual = ym === mesAtual();
      return '<tr' + (atual ? ' class="atual"' : '') + '><td>' + nomeMes(ym) + ' ' + ym.slice(0, 4) + (atual ? ' ◀' : '') + '</td><td><select data-band-mes="' + ym + '" aria-label="Bandeira de ' + nomeMes(ym) + '">' +
        '<option value="">— não informada —</option>' + BANDS.map(function (b) { return '<option value="' + b + '"' + (b === v ? ' selected' : '') + '>' + BAND_UI[b].emoji + ' ' + esc(c.bandeiras[b].label) + '</option>'; }).join('') +
        '</select></td></tr>';
    }).join('');
  }
  $('t-band-meses').addEventListener('change', function (e) {
    var ym = e.target.dataset.bandMes; if (!ym) return;
    if (e.target.value) definirBandeiraMes(ym, e.target.value); else delete D.tarifaCfg.bandeiraMes[ym];
    salvarTarifa('BANDEIRA DE ' + nomeMes(ym).toUpperCase() + (e.target.value ? ': ' + BAND_UI[e.target.value].curto : ' APAGADA') + ' ✓');
  });
  function renderBadge() {
    var b = D.tarifaCfg.bandeira, u = BAND_UI[b] || BAND_UI.verde;
    $('hdr-band').textContent = u.emoji + ' ' + u.curto;
    $('hdr-band').style.setProperty('--c', u.cor);
    $('hdr-band').title = 'Bandeira ' + ((D.tarifaCfg.bandeiras[b] || {}).label || b) + ' — toque para configurar';
  }

  /* ───────── ciclo atual ─────────
   * Ciclo = da ÚLTIMA leitura marcada "início de ciclo" de cada medidor até agora.
   * Medidor sem marca: vale o histórico inteiro dele. */
  /* Compara pelo INSTANTE (getTime), não pelo texto: leituras antigas/importadas podem ter outro formato de data
   * (sem milissegundos, com fuso -03:00), e a comparação de texto errava a ordem dentro do mesmo dia. */
  function tms(ts) { var t = new Date(ts).getTime(); return isNaN(t) ? 0 : t; }
  function inicioCiclo(medId) {
    var ts = null, tt = -Infinity;
    D.leituras.forEach(function (l) { if (l.inicioCiclo && l.medidorId === medId && tms(l.ts) > tt) { ts = l.ts; tt = tms(l.ts); } });
    return ts;
  }
  function temCiclo() { return D.leituras.some(function (l) { return l.inicioCiclo && medidor(l.medidorId); }); }
  /* Medidor (ou uso) sem marca própria acompanha o ciclo mais recente dos outros medidores: com ciclo marcado,
   * nada soma o histórico inteiro (v2.27). Sem marca nenhuma: null = sem ciclo. */
  function cicloDe(medId) {
    var c = inicioCiclo(medId); if (c) return c;
    D.medidores.forEach(function (m) { var t = inicioCiclo(m.id); if (t && (!c || tms(t) > tms(c))) c = t; });
    return c;
  }
  function noCiclo(medId, ts) { var c = cicloDe(medId); return !c || tms(ts) >= tms(c); }
  /* Ciclos de um medidor, do mais novo para o mais antigo: [0] = atual (aberto), [1] = anterior, [2] = retrasado.
   * Marcas a menos de 5 dias uma da outra são a mesma virada (marcada duas vezes): vale a última. */
  function ciclosDe(m) {
    var L = ord(D.leituras.filter(function (l) { return l.medidorId === m.id; })), ini = [];
    L.filter(function (l) { return l.inicioCiclo; }).sort(function (a, b) { return tms(a.ts) - tms(b.ts); }).forEach(function (l) {
      if (ini.length && tms(l.ts) - tms(ini[ini.length - 1].ts) < 5 * 864e5) ini[ini.length - 1] = l; else ini.push(l);
    });
    return ini.map(function (a, i) {
      var b = ini[i + 1], fim = b || L[L.length - 1];
      return { a: a, fim: fim, fechado: !!b, dias: (new Date(fim.ts) - new Date(a.ts)) / 864e5, kwh: (fim.kwh - a.kwh) * (m.mult || 1) };
    }).reverse();
  }
  /* Bandeira, data de fechamento e projeção de um ciclo — usado na lista de Ciclos e no Resumo do Período (mesmos números). */
  function infoCiclo(m, c) {
    var aberto = !c.fechado, px = aberto && !proxFechada(m.id) ? proxLeitura(m.id) : '';
    var diasTot = px ? difDias(diaKey(c.a.ts), px) : 30, falta = px ? difDias(diaKey(new Date()), px) : null;
    if (diasTot < 1) diasTot = 30;
    return { px: px, diasTot: diasTot, falta: falta,
      proj: aberto && c.kwh >= 0 && c.dias >= 3 && !(px && falta <= 0) ? c.kwh / c.dias * diasTot : null,   // no dia (ou depois) não há o que projetar
      bc: aberto ? bandeiraPeriodo(c.a.ts, new Date(new Date(c.a.ts).getTime() + 30 * 864e5)) : bandeiraPeriodo(c.a.ts, c.fim.ts) };
  }
  /* Leitura impossível: média acima de 20 kW entre duas leituras (com pelo menos 5 kWh,
   * para não pegar arredondamento em intervalos curtos). Uma casa não sustenta isso:
   * quase sempre é dígito a mais ou trocado. */
  var KW_MAX = 20;
  function kwMedio(kwhDelta, horas) { return horas > 0 ? kwhDelta / horas : 0; }
  function impossivel(kwhDelta, horas) { return kwhDelta >= 5 && kwMedio(kwhDelta, horas) > KW_MAX; }

  // ───────── cálculo do relatório (puro sobre D) ─────────
  /* filtro opcional {ini, fim (YYYY-MM-DD), md (medidor), ap (aparelho)}.
   * O filtro de aparelho vale para ranking e listas, NÃO para o estimado dos
   * intervalos — senão o "fundo" incharia com os outros aparelhos. */
  function calcular(filtro) {
    var f = filtro || {}, t = null;
    var noP = function (x) { var k = diaKey(x.ts); return (!f.ini || k >= f.ini) && (!f.fim || k <= f.fim); };
    var L = ord(D.leituras.filter(function (l) { return noP(l) && (!f.md || l.medidorId === f.md) && (!f.ciclo || (medidor(l.medidorId) && noCiclo(l.medidorId, l.ts))); }));
    var U = ord(D.usos.filter(function (u) { return usoConta(u) && noP(u) && (!f.md || medDoUso(u) === f.md) && (!f.ciclo || noCiclo(medDoUso(u), u.ts)); }));
    var Urank = f.ap ? U.filter(function (u) { return u.aparelhoId === f.ap; }) : U;
    var ids = [];
    L.forEach(function (l) { if (ids.indexOf(l.medidorId) < 0) ids.push(l.medidorId); });
    var grupos = ids.map(function (id) {
      var m = medidor(id), mult = m ? m.mult : 1;
      var LL = L.filter(function (l) { return l.medidorId === id; });
      var Um = U.filter(function (u) { return medDoUso(u) === id; });
      var intervalos = [];
      for (var i = 1; i < LL.length; i++) {
        var a = LL[i - 1], b = LL[i];
        // uso pertence ao intervalo pelo horário em que TERMINOU: (a, b]
        var dentro = Um.filter(function (u) { return u.ts > a.ts && u.ts <= b.ts; });
        var est = dentro.reduce(function (s, u) { return s + kwhUso(u); }, 0);
        var med = (b.kwh - a.kwh) * mult;
        var horas = (new Date(b.ts) - new Date(a.ts)) / 36e5, sem = horas > 0 ? kwhSempre(horas, id) : 0;
        intervalos.push({ de: a.ts, ate: b.ts, horas: horas, medido: med, estimado: est, sempre: sem, fundo: med - est - sem,
          nUsos: dentro.length, wFundo: horas > 0 ? (med - est) / horas * 1000 : 0,
          lIni: a.kwh, lFim: b.kwh, idIni: a.id, idFim: b.id, absurdo: impossivel(med, horas) });
      }
      var total = LL.length > 1 ? (LL[LL.length - 1].kwh - LL[0].kwh) * mult : 0;
      var dias = LL.length > 1 ? (new Date(LL[LL.length - 1].ts) - new Date(LL[0].ts)) / 864e5 : 0;
      return { id: id, nome: nomeMed(id), mult: mult, n: LL.length, intervalos: intervalos, total: total, dias: dias,
        porDia: dias >= 0.5 ? total / dias : null };
    });
    var rank = {};
    Urank.forEach(function (u) {
      var k = u.aparelhoId;
      if (!rank[k]) rank[k] = { nome: u.nome, icone: u.icone, kwh: 0, min: 0 };
      rank[k].kwh += kwhUso(u); rank[k].min += u.minutos;
    });
    // sempre ligados: 24 h por dia no período (do início pedido — ou do ciclo / 1ª leitura — até agora)
    var agoraT = Date.now(), iniT = null, fimT = agoraT;
    if (f.ini) iniT = new Date(f.ini + 'T00:00:00').getTime();
    else if (f.ciclo) D.medidores.forEach(function (m) { var c = inicioCiclo(m.id); if (c && (!f.md || m.id === f.md)) iniT = iniT === null ? new Date(c).getTime() : Math.min(iniT, new Date(c).getTime()); });
    if (iniT === null && D.leituras.length) iniT = Math.min.apply(null, D.leituras.map(function (l) { return new Date(l.ts).getTime(); }));
    if (f.fim) fimT = Math.min(agoraT, new Date(f.fim + 'T00:00:00').getTime() + 864e5);
    var horasP = iniT !== null ? Math.max(0, (fimT - iniT) / 36e5) : 0;
    if (horasP > 0) sempreLigados(f.md || '').forEach(function (a) {
      if (f.ap && a.id !== f.ap) return;
      rank['s_' + a.id] = { nome: a.nome, icone: a.icone, kwh: wSempre(a) * horasP / 1000, min: horasP * 60, sempre: true };
    });
    var ranking = Object.keys(rank).map(function (k) { return rank[k]; }).sort(function (x, y) { return y.kwh - x.kwh; });
    var semMed = D.medidores.length > 1 ? U.filter(function (u) { return !medDoUso(u); }).length : 0;
    var comTaxa = grupos.filter(function (g) { return g.porDia !== null; });
    var dias = L.length > 1 ? (new Date(L[L.length - 1].ts) - new Date(L[0].ts)) / 864e5 : 0;
    return {
      grupos: grupos, ranking: ranking, semMed: semMed, tarifa: t, dias: dias, nLeituras: L.length,
      total: grupos.reduce(function (s, g) { return s + g.total; }, 0),
      porDia: comTaxa.length ? comTaxa.reduce(function (s, g) { return s + g.porDia; }, 0) : null,
      diasMin: comTaxa.length ? Math.min.apply(null, comTaxa.map(function (g) { return g.dias; })) : 0,
      usosTotalKwh: ranking.reduce(function (s, r) { return s + r.kwh; }, 0)
    };
  }

  // ───────── relógio ─────────
  function tique() {
    var d = new Date();
    $('relogio').textContent = DIAS[d.getDay()] + ', ' + d.toLocaleDateString('pt-BR') + '   ' + d.toLocaleTimeString('pt-BR');
    $('relogio').setAttribute('datetime', d.toISOString());
  }
  tique(); setInterval(tique, 1000);

  // ───────── render ─────────
  function render() {
    if (precisaOnboarding()) { mostrarOnboarding(); return; }
    fecharOnboarding();
    atualizaTarifa();
    renderMedidores(); renderInicio(); renderResumoPeriodo(); renderHistLeituras(); renderCiclos(); renderAparelhos(); renderRepetir();
    renderCalendario(); renderFiltros(); renderContaForm(); renderProxLeitura(); renderProxInicio();
    if (abaAtual === 'pesquisa') pesquisar();
    renderCfgTarifa();
    $('c-conta').textContent = 'Conta: ' + sessao.email;
  }

  function opcoesMedidores(sel, extra) {
    var atual = sel.value;
    sel.innerHTML = (extra || '') + D.medidores.map(function (m) {
      return '<option value="' + m.id + '">' + esc(m.nome) + (m.mult !== 1 ? ' (×' + nf(m.mult, 2) + ')' : '') + '</option>';
    }).join('');
    if (atual && Array.prototype.some.call(sel.options, function (o) { return o.value === atual; })) sel.value = atual;
  }

  var editMed = null; // id do medidor em edição inline
  var DISTS = ['Light', 'Enel', 'Cemig', 'Copel', 'Elektro', 'Outra'];
  function renderMedidores() {
    var M = D.medidores;
    $('m-lista').innerHTML = M.length ? M.map(function (m) {
      var n = D.leituras.filter(function (l) { return l.medidorId === m.id; }).length;
      if (editMed === m.id) {
        return '<li class="editando" data-med="' + m.id + '"><span class="ic">📟</span><span class="info"><b>Editando</b></span>' +
          '<div class="med-edit"><label>Nome</label><input class="me-nome" maxlength="40" value="' + esc(m.nome) + '">' +
          '<label>Distribuidora</label><select class="me-dist">' + DISTS.map(function (d) { return '<option' + (d === (m.distribuidora || 'Outra') ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
          '<label>Multiplicador</label><input class="me-mult num" inputmode="decimal" value="' + nf(m.mult, 2) + '">' +
          '<div class="linha" style="margin-top:6px"><button type="button" class="btn me-salvar">💾 SALVAR</button><button type="button" class="btn amarelo me-cancelar">CANCELAR</button></div></div></li>';
      }
      return '<li data-med="' + m.id + '"><span class="ic">📟</span><span class="info"><b>' + esc(m.nome) + '</b><small class="num">' +
        (m.codigo ? 'código ' + esc(m.codigo) + ' · ' : '') + esc(m.distribuidora || 'distribuidora —') + ' · ×' + nf(m.mult, 2) +
        '<br>' + n + ' leitura' + (n === 1 ? '' : 's') + '</small></span>' +
        '<span class="med-acoes"><button type="button" class="btn me-editar" aria-label="Editar ' + esc(m.nome) + '">✏️ EDITAR</button>' +
        '<button type="button" class="btn perigo me-excluir" aria-label="Excluir ' + esc(m.nome) + '">🗑️</button></span></li>';
    }).join('') : '<li class="vazio">Nenhum medidor cadastrado.</li>';
    // leitura no Início: dropdown só com 2+; com 1, nome fixo
    opcoesMedidores($('l-med'), M.length > 1 ? '<option value="">— escolha o medidor —</option>' : '');
    $('l-campo-med').hidden = M.length < 2;
    $('l-med').required = M.length > 1;
    $('l-med-fixo').hidden = M.length !== 1;
    $('l-med-fixo').textContent = M.length === 1 ? '📟 ' + M[0].nome : '';
    // aparelho: escolher medidor só faz sentido com 2+
    opcoesMedidores($('a-med'), '<option value="">— não definido —</option>');
    $('a-campo-med').hidden = M.length < 2;
    opcoesMedidores($('lh-med'), '<option value="">Todos os medidores</option>');
  }

  // ───────── início (dashboard do dia) ─────────
  function ehHoje(x) { return diaKey(x.ts) === diaKey(new Date()); }
  function renderInicio() {
    var multi = D.medidores.length > 1;
    // leituras de hoje: as 5 mais recentes, em ordem cronológica
    var LH = ord(D.leituras.filter(ehHoje)), ult5 = LH.slice(-5);
    $('l-hoje').innerHTML = ult5.length ? ult5.map(function (l) {
      return '<li><span class="h">' + hora(l.ts) + '</span><span class="m-col"><span class="m">' + esc(nomeMed(l.medidorId)) + badgesLeitura(l) + '</span>' + htmlDelta(l) + obsLeitura(l) + '</span>' +
        '<span class="v">' + nf(l.kwh, 1) + ' kWh</span>' + acoesLeitura(l) + '</li>';
    }).join('') : '<li class="vazio">Nenhuma leitura hoje.</li>';
    renderMedicoesDia(LH);
    $('l-ver-todas').textContent = LH.length > 5 ? 'Ver todas (' + LH.length + ') →' : 'Ver todas →';
    atualizaPrevLeitura();
    // usos de hoje: mais recente primeiro
    var UH = ord(D.usos.filter(ehHoje)).reverse();
    var tot = UH.reduce(function (s2, u) { return s2 + kwhUso(u); }, 0);
    $('u-hoje').innerHTML = UH.length ? UH.map(function (u) {
      var k = kwhUso(u);
      return '<li><span class="h">' + (u.inicio ? hora(u.inicio) + '<br>' : '') + hora(u.ts) + '</span><span class="m">' + u.icone + ' ' + esc(u.nome) +
        '<small>' + esc(potTxt(u)) + ' · ' + fmtDur(u.minutos) + ' · ' + kwh(k) + ' · ' + brl(custo(k)) + '</small></span>' +
        '<button type="button" class="x" data-del-u="' + u.id + '" aria-label="Excluir uso">✕</button></li>';
    }).join('') : '<li class="vazio">Nenhum uso registrado hoje.</li>';
    $('u-hoje-total').innerHTML = '<span>Total estimado hoje</span><b>' + kwh(tot) + ' → ' + brl(custo(tot)) + '</b>';
    renderVilInicio();
    // último intervalo (o mais recente entre todos os medidores)
    var R = calcular(), ultimo = null;
    R.grupos.forEach(function (g) {
      var x = g.intervalos[g.intervalos.length - 1];
      if (x && (!ultimo || x.ate > ultimo.x.ate)) ultimo = { x: x, g: g };
    });
    $('ult-int').hidden = !ultimo;
    if (ultimo) {
      var ontem = diaMenos(1), co = consumoPeriodo(ontem, ontem, ''), Rc = temCiclo() ? calcular({ ciclo: true }) : null;
      var topo = '';
      if (co.valido) topo += '<div class="rp-linha destaque"><span>Ontem' + (co.cobertoDias < 0.99 ? ' <small class="dim">(parcial: ' + nf(co.cobertoDias * 24, 1) + ' h com leituras)</small>' : '') + '</span><span>' + kwh(co.kwh) + ' · ' + brl(custo(co.kwh)) + '</span></div>';
      if (Rc && Rc.porDia !== null) topo += '<div class="rp-linha"><span>Média do ciclo atual</span><span>' + kwh(Rc.porDia) + '/dia · ' + brl(custo(Rc.porDia)) + '</span></div>';
      $('ult-int-corpo').innerHTML = topo + (multi ? '<div class="dim" style="font-size:12px;margin-top:6px">📟 ' + esc(ultimo.g.nome) + '</div>' : '') + htmlIntervalo(ultimo.x, ultimo.g.mult);
    }
  }

  // ───────── consumo de um período: rateio de cada intervalo entre leituras ─────────
  /* Para cada par de leituras consecutivas do medidor, conta só a fração do intervalo que cai
   * dentro de [ini 00:00, fim 23:59:59] (consumo suposto uniforme dentro do intervalo).
   * Assim o período não depende de haver leitura exatamente nas bordas, e a média diária
   * usa os dias COBERTOS por dados — não os dias do calendário. Intervalos negativos
   * (troca de medidor/erro) ficam de fora e são avisados. */
  function consumoPeriodo(iniK, fimK, md, soCiclo) {
    var p = iniK.split('-'), q = fimK.split('-');
    var t0 = new Date(+p[0], +p[1] - 1, +p[2]).getTime(), t1 = new Date(+q[0], +q[1] - 1, +q[2] + 1).getTime();
    var diasPeriodo = Math.round((t1 - t0) / 864e5), out = { kwh: 0, cobertoMs: 0, diasPeriodo: diasPeriodo, negativos: 0, nLeituras: 0, med: [] };
    var meds = D.medidores.filter(function (m) { return !md || m.id === md; });
    meds.forEach(function (m) {
      var L = ord(D.leituras.filter(function (l) { return l.medidorId === m.id; })), mult = m.mult || 1, r = { nome: m.nome, kwh: 0, ini: null, fim: null };
      out.nLeituras += L.filter(function (l) { var t = new Date(l.ts).getTime(); return t >= t0 && t < t1; }).length;
      var coberto = 0, ci = soCiclo && cicloDe(m.id), t0m = ci ? Math.max(t0, new Date(ci).getTime()) : t0;
      for (var i = 1; i < L.length; i++) {
        var a = new Date(L[i - 1].ts).getTime(), b = new Date(L[i].ts).getTime(), d = (L[i].kwh - L[i - 1].kwh) * mult;
        var s0 = Math.max(a, t0m), s1 = Math.min(b, t1);
        if (s1 <= s0 || b <= a) continue;
        if (d < 0) { out.negativos++; continue; }
        if (impossivel(d, (b - a) / 36e5)) out.absurdos = (out.absurdos || 0) + 1;
        var frac = (s1 - s0) / (b - a);
        out.maxTrechoH = Math.max(out.maxTrechoH || 0, (b - a) / 36e5);
        r.kwh += d * frac; coberto += s1 - s0;
        var v0 = L[i - 1].kwh + (L[i].kwh - L[i - 1].kwh) * (s0 - a) / (b - a), v1 = L[i - 1].kwh + (L[i].kwh - L[i - 1].kwh) * (s1 - a) / (b - a);
        if (!r.ini) r.ini = { kwh: v0, t: s0, exata: s0 === a }; r.fim = { kwh: v1, t: s1, exata: s1 === b };
      }
      out.kwh += r.kwh; out.cobertoMs = Math.max(out.cobertoMs, coberto);
      if (r.ini) out.med.push(r);
    });
    out.cobertoDias = out.cobertoMs / 864e5;
    out.media = out.cobertoDias >= 0.04 ? out.kwh / out.cobertoDias : null;   // ≥ 1 hora de dados
    out.valido = out.med.length > 0 && out.media !== null;
    return out;
  }
  function htmlResumoPeriodo(r, compacto) {
    if (!r.valido) return '<p class="aviso-retro">⚠ Sem leituras suficientes cobrindo este período (são necessárias leituras antes e depois de algum trecho dele).</p>';
    var cobreTudo = r.cobertoDias >= r.diasPeriodo - 0.05, proj = !cobreTudo && r.media !== null ? r.media * r.diasPeriodo : null;
    var ln = function (a, b, cls) { return '<div class="rp-linha' + (cls ? ' ' + cls : '') + '"><span>' + a + '</span><span>' + b + '</span></div>'; };
    var dtc = function (t) { return dt(new Date(t).toISOString()); };
    var h = '<div class="rp-box">' + ln('Período', r.diasPeriodo + ' dia' + (r.diasPeriodo === 1 ? '' : 's') + (cobreTudo ? '' : ' · dados em ' + nf(r.cobertoDias, 1) + ' dias'));
    if (!compacto && r.med.length === 1) {
      var m = r.med[0];
      h += ln('Leitura inicial' + (m.ini.exata ? '' : ' ≈'), nf(m.ini.kwh, 1) + ' kWh<br><small class="dim">' + dtc(m.ini.t) + '</small>');
      h += ln('Leitura final' + (m.fim.exata ? '' : ' ≈'), nf(m.fim.kwh, 1) + ' kWh<br><small class="dim">' + dtc(m.fim.t) + '</small>');
    } else if (!compacto) r.med.forEach(function (m) { h += ln('📟 ' + esc(m.nome), kwh(m.kwh)); });
    h += ln('Consumo', kwh(r.kwh), 'destaque');
    h += ln('Média diária', kwh(r.media) + '/dia');
    if (proj !== null) h += ln('Projeção p/ o período todo', kwh(proj));
    h += ln('Custo estimado', brl(custo(r.kwh)), 'custo');
    h += ln('<span class="dim">Equivalente a 30 dias</span>', '<span class="dim">' + kwh(r.media * 30) + ' · ' + brl(calcularCusto(r.media * 30)) + '</span>');
    if (!compacto && D.tarifaCfg.calculo === 'tributos' && r.media > 0) h += '<details class="det-imp"><summary>▶ Conta de 30 dias com impostos</summary>' + htmlContaTributos(detalharCusto(r.media * 30)) + '</details>';
    h += '</div>';
    if (r.negativos) h += '<div class="alerta">⚠ ' + r.negativos + ' intervalo(s) com consumo negativo (troca de medidor ou leitura errada) ficaram de fora.</div>';
    if (!compacto) h += '<p class="rp-nota">≈ = valor estimado proporcionalmente entre as leituras vizinhas. Custo pela tarifa média efetiva (' + rs5(TAR.efetiva) + '/kWh, ' + obterNomeBandeira() +
      '); já inclui ICMS e PIS/COFINS. "Equivalente a 30 dias" monta a conta de um mês nesse ritmo, com a faixa de ICMS e a COSIP desse mês. Estimativa: não inclui ajustes de faturamento da distribuidora.</p>';
    return h;
  }
  function obterNomeBandeira() { return 'Bandeira ' + (TAR.band ? TAR.band.label : (D.tarifaCfg.bandeiras[D.tarifaCfg.bandeira] || {}).label); }
  function diaMenos(n) { var d = new Date(); d.setDate(d.getDate() - n); return diaKey(d); }
  /* v2.27: os atalhos são CICLOS da conta de luz, não dias do calendário (pedido do dono). '' = datas digitadas à mão. */
  var RP_CICLOS = { atual: 0, c30: 1, c60: 2 }, rpPeriodo = 'atual';
  function aplicarAtalhoPeriodo(per) { rpPeriodo = per; renderResumoPeriodo(); }
  function renderResumoPeriodo() {
    opcoesMedidores($('rp-med'), '<option value="">Todos os medidores</option>');
    $('rp-campo-med').hidden = D.medidores.length < 2;
    var meds = D.medidores.filter(function (m) { return !$('rp-med').value || m.id === $('rp-med').value; }), cs = meds.map(ciclosDe), hojeK = diaKey(new Date());
    document.querySelectorAll('#card-resumo-periodo .chip').forEach(function (b) {
      var on = b.dataset.periodo === rpPeriodo, n = RP_CICLOS[b.dataset.periodo], c = cs.length === 1 ? cs[0][n] : null, dm = function (ts) { return dt(ts).slice(0, 5); };
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
      b.querySelector('small').textContent = c ? dm(c.a.ts) + ' → ' + (c.fechado ? dm(c.fim.ts) : 'hoje') : cs.length === 1 ? 'sem marca' : ['em andamento', 'anterior', 'retrasado'][n];
    });
    var out = $('resumo-periodo-resultado');
    if (out.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;   // escolhendo a leitura: não apaga a lista
    if (rpPeriodo in RP_CICLOS) {
      var n = RP_CICLOS[rpPeriodo], sel = cs.map(function (x) { return x[n]; }).filter(Boolean);
      var ks = sel.map(function (c) { return diaKey(c.a.ts); }).sort(), fs = sel.map(function (c) { return c.fechado ? diaKey(c.fim.ts) : hojeK; }).sort();
      $('resumo-data-inicio').value = ks[0] || ''; $('resumo-data-fim').value = fs[fs.length - 1] || '';
      out.innerHTML = meds.map(function (m, i) { return (meds.length > 1 ? '<h3>📟 ' + esc(m.nome) + '</h3>' : '') + htmlResumoCiclo(m, cs[i], n); }).join('');
      return;
    }
    var a = $('resumo-data-inicio').value, b = $('resumo-data-fim').value;
    if (!a || !b) { out.innerHTML = '<p class="vazio">Escolha um ciclo ou preencha as duas datas.</p>'; return; }
    if (a > b) { out.innerHTML = '<p class="aviso-retro">⚠ A data inicial é depois da final.</p>'; return; }
    out.innerHTML = htmlResumoPeriodo(consumoPeriodo(a, b, $('rp-med').value));
  }
  function htmlResumoCiclo(m, cs, n) {
    var c = cs[n];
    if (!c) return n === 0
      ? '<div class="alerta">⚠ Nenhuma leitura está marcada como início de ciclo. Escolha abaixo a leitura em que a conta atual começou.</div>' + htmlEscolherInicio(m, true)
      : '<p class="aviso-retro">Ainda não há início marcado para esse ciclo' + (cs.length ? ' (o mais antigo guardado começa em ' + dt(cs[cs.length - 1].a.ts).slice(0, 8) + ')' : '') +
        '. Para vê-lo, preencha a conta daquele mês em "Chegou a conta de luz", logo abaixo: as duas leituras e as duas datas bastam.</p>';
    var ic = infoCiclo(m, c), aberto = !c.fechado, longo = aberto && difDias(diaKey(c.a.ts), diaKey(new Date())) > 33;
    var ln = function (a, b, cls) { return '<div class="rp-linha' + (cls ? ' ' + cls : '') + '"><span>' + a + '</span><span>' + b + '</span></div>'; };
    var lt = function (l) { return nf(l.kwh, 1) + ' kWh<br><small class="dim">' + dt(l.ts) + '</small>'; };
    var h = (longo ? '<div class="alerta">⚠ Este ciclo está aberto há ' + difDias(diaKey(c.a.ts), diaKey(new Date())) + ' dias. Se ' + aDist(m.id) + ' já leu o medidor, o início está errado e a conta soma o mês passado: escolha abaixo a leitura em que o ciclo novo começou.</div>' : '') +
      '<div class="rp-box">' + ln('Ciclo', dt(c.a.ts).slice(0, 8) + ' → ' + (aberto ? 'hoje' : dt(c.fim.ts).slice(0, 8)) + '<br><small class="dim">' + nf(c.dias, c.dias < 10 ? 1 : 0) + ' dias de leituras' + (ic.px && ic.falta > 0 ? ' · fecha em ' + dataBr(ic.px).slice(0, 5) : '') + '</small>') +
      ln('Leitura inicial', lt(c.a)) + ln(aberto ? 'Última leitura' : 'Leitura final', lt(c.fim));
    if (c.kwh < 0) return h + '</div><div class="alerta">⚠ Consumo negativo: houve troca de medidor ou leitura errada neste ciclo. Corrija em "Histórico de leituras".</div>' + (aberto ? htmlEscolherInicio(m, false) : '');
    h += ln('Consumo', kwh(c.kwh), 'destaque') + (c.dias >= 0.5 ? ln('Média diária', kwh(c.kwh / c.dias) + '/dia') : '') +
      ln(aberto ? 'Conta até agora' : 'Custo estimado', brl(calcularCusto(c.kwh, null, ic.bc)), 'custo') +
      (ic.proj !== null ? ln('<span class="dim">Projeção (' + (ic.px ? 'até ' + dataBr(ic.px).slice(0, 5) : '30 dias') + ')</span>', '<span class="dim">' + kwh(ic.proj) + ' · ' + brl(calcularCusto(ic.proj, null, ic.bc)) + '</span>') : '') +
      '</div>' + htmlContaDoCiclo(m.id, c, ic.bc) + (aberto && D.tarifaCfg.cosip && D.tarifaCfg.cosip.ativa ? '<p class="rp-nota">"Conta até agora" já inclui impostos e a taxa de iluminação pública, que é fixa: por isso o começo do ciclo parece caro por kWh.</p>' : '');
    if (c.a.id === c.fim.id) h += '<p class="rp-nota">O ciclo acabou de começar: o consumo aparece na próxima leitura.</p>';
    return h + (aberto ? htmlEscolherInicio(m, longo) : '');
  }
  /* Conserto direto do início do ciclo: escolhe a leitura e ela passa a valer (tira marcas posteriores, que mandariam nela). */
  function htmlEscolherInicio(m, aberto) {
    var lim = Date.now() - 62 * 864e5, L = ord(D.leituras.filter(function (l) { return l.medidorId === m.id && tms(l.ts) >= lim; })).reverse();
    if (!L.length) return '';
    return '<details class="rp-ini"' + (aberto ? ' open' : '') + '><summary>✏️ O início do ciclo está errado?</summary><label for="rp-ini-' + m.id + '">O ciclo atual começou nesta leitura</label>' +
      '<select id="rp-ini-' + m.id + '"><option value="">— escolha —</option>' + L.map(function (l) { return '<option value="' + l.id + '">' + dt(l.ts) + ' · ' + nf(l.kwh, 1) + (l.inicioCiclo ? ' · CICLO' : '') + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn full" data-rp-ini="' + m.id + '" style="margin-top:8px">COMEÇAR O CICLO AQUI</button></details>';
  }
  $('resumo-periodo-resultado').addEventListener('click', function (e) {
    var b = e.target.closest('[data-rp-ini]'); if (!b) return;
    var mid = b.dataset.rpIni, id = $('rp-ini-' + mid).value, l = D.leituras.find(function (x) { return x.id === id; });
    if (!l) return toast('ESCOLHA A LEITURA');
    var fora = D.leituras.filter(function (x) { return x.medidorId === mid && x.inicioCiclo && x.id !== id && tms(x.ts) >= tms(l.ts); });
    if (fora.length && !confirm('O ciclo atual passa a começar em ' + dt(l.ts) + ' (' + nf(l.kwh, 1) + ' kWh).\n\nA marca de ciclo sai de: ' + fora.map(function (x) { return dt(x.ts) + ' (' + nf(x.kwh, 1) + ')'; }).join(', ') + '. As leituras continuam guardadas.')) return;
    fora.forEach(function (x) { delete x.inicioCiclo; });
    l.inicioCiclo = true; aoMarcarCiclo(l); rpPeriodo = 'atual';
    b.focus(); salvar(); render(); toast('CICLO ATUAL DESDE ' + dt(l.ts).slice(0, 8) + ' ✓');
  });
  ['resumo-data-inicio', 'resumo-data-fim'].forEach(function (id) { $(id).addEventListener('change', function () { rpPeriodo = ''; renderResumoPeriodo(); }); });
  $('rp-med').onchange = renderResumoPeriodo;
  $('card-resumo-periodo').addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (c) aplicarAtalhoPeriodo(c.dataset.periodo); });

  // ───────── ordem (preferência do aparelho) ─────────
  function lerPref(k, padrao) { try { return localStorage.getItem(k) || padrao; } catch (e) { return padrao; } }
  function gravarPref(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var ordemLeiturasDesc = lerPref('ve_ordem_leituras', 'desc') === 'desc', ordemIntervalosDesc = lerPref('ve_ordem_intervalos', 'desc') === 'desc';
  function rotuloOrdem(desc) { return desc ? '↓ RECENTE' : '↑ ANTIGA'; }
  $('btn-ordem-leituras').onclick = function () { ordemLeiturasDesc = !ordemLeiturasDesc; gravarPref('ve_ordem_leituras', ordemLeiturasDesc ? 'desc' : 'asc'); hist.pag = 0; renderHistLeituras(); };
  $('btn-ordem-intervalos').onclick = function () { ordemIntervalosDesc = !ordemIntervalosDesc; gravarPref('ve_ordem_intervalos', ordemIntervalosDesc ? 'desc' : 'asc'); pesquisar(); };

  // ───────── histórico de leituras (aba Medidor), 20 por página ─────────
  var hist = { pag: 0, POR: 20 };
  function renderHistLeituras() {
    var md = $('lh-med').value;
    var L = ord(D.leituras.filter(function (l) { return !md || l.medidorId === md; }));
    if (ordemLeiturasDesc) L.reverse();
    $('btn-ordem-leituras').textContent = rotuloOrdem(ordemLeiturasDesc);
    var npag = Math.max(1, Math.ceil(L.length / hist.POR));
    if (hist.pag >= npag) hist.pag = npag - 1;
    var pg = L.slice(hist.pag * hist.POR, (hist.pag + 1) * hist.POR);
    $('lh-tab').innerHTML = L.length ? '<table class="tabela"><thead><tr><th>DATA/HORA</th><th>MEDIDOR</th><th class="n">LEITURA (KWH)</th><th></th></tr></thead><tbody>' +
      pg.map(function (l) {
        // a marca separa a leitura que abre o ciclo das leituras do ciclo ANTERIOR:
        // abaixo dela na ordem recente→antiga, acima dela na ordem antiga→recente
        var sep = l.inicioCiclo ? '<tr class="sep-ciclo"><td colspan="4">── ' + (ordemLeiturasDesc ? '▲' : '▼') + ' INÍCIO DE CICLO · ' + dt(l.ts).slice(0, 8) + ' ──</td></tr>' : '';
        var linha = '<tr><td class="num">' + dt(l.ts) + badgesLeitura(l) + obsLeitura(l) + '</td><td>' + esc(nomeMed(l.medidorId)) + '</td><td class="n">' + nf(l.kwh, 1) + htmlDelta(l, true) + '</td>' +
          '<td class="n">' + acoesLeitura(l) + '</td></tr>';
        return ordemLeiturasDesc ? linha + sep : sep + linha;
      }).join('') + '</tbody></table>' : '<p class="vazio">Nenhuma leitura.</p>';
    $('lh-pag').innerHTML = npag > 1 ? '<button type="button" class="btn" id="lh-ant"' + (hist.pag === 0 ? ' disabled' : '') + ' aria-label="Página anterior">‹</button>' +
      '<span>Página ' + (hist.pag + 1) + ' de ' + npag + ' · ' + L.length + ' leituras</span>' +
      '<button type="button" class="btn" id="lh-prox"' + (hist.pag >= npag - 1 ? ' disabled' : '') + ' aria-label="Próxima página">›</button>'
      : (L.length ? '<span>' + L.length + ' leitura' + (L.length === 1 ? '' : 's') + '</span>' : '');
  }
  $('lh-med').onchange = function () { hist.pag = 0; renderHistLeituras(); };

  /* Ciclos de faturamento, por medidor: de uma leitura "início de ciclo" até a próxima
   * (fechado) ou até a última leitura (em andamento). Aqui a tarifa por faixas é aplicada
   * corretamente — sobre o consumo do ciclo inteiro. */
  function renderCiclos() {
    var html = '', multi = D.medidores.length > 1;
    D.medidores.forEach(function (m) {
      var ciclos = ciclosDe(m); if (!ciclos.length) return;
      if (multi) html += '<h3>📟 ' + esc(m.nome) + '</h3>';
      html += ciclos.map(function (c) {
        var aberto = !c.fechado, neg = c.kwh < 0, ic = infoCiclo(m, c), px = ic.px, diasTot = ic.diasTot, falta = ic.falta, proj = ic.proj, bc = ic.bc;
        return '<div class="ciclo-box' + (aberto ? ' aberto' : '') + '"><div class="per">' + dt(c.a.ts).slice(0, 8) + ' → ' + (aberto ? 'hoje' : dt(c.fim.ts).slice(0, 8)) +
          ' <span class="dim">(' + nf(c.dias, 0) + ' dias' + (aberto ? ', em andamento' : '') + ')</span>' +
          (px ? '<br><span style="color:var(--amarelo)">📅 fecha em ' + dataBr(px) + ' (leitura d' + aDist(m.id) + (falta > 0 ? ', faltam ' + falta + ' dia' + (falta === 1 ? '' : 's') : falta === 0 ? ', hoje' : ', data já passou') + ')</span>' : '') +
          '</div><table class="tab">' +
          '<tr><td>Leitura inicial</td><td class="n">' + nf(c.a.kwh, 1) + ' kWh</td></tr>' +
          '<tr><td>' + (aberto ? 'Última leitura' : 'Leitura final') + '</td><td class="n">' + nf(c.fim.kwh, 1) + ' kWh</td></tr>' +
          '<tr><td>Consumo' + (m.mult && m.mult !== 1 ? ' (×' + nf(m.mult, 2) + ')' : '') + '</td><td class="n">' + kwh(c.kwh) + '</td></tr>' +
          (neg ? '' : '<tr><td style="color:var(--amarelo)">Custo estimado</td><td class="n" style="color:var(--amarelo)">' + brl(calcularCusto(c.kwh, null, bc)) + '</td></tr>') +
          (proj !== null ? '<tr><td class="dim">Projeção do ciclo (' + (px ? 'até ' + dataBr(px).slice(0, 5) + ', ' + diasTot + ' dias' : '30 dias') + ')</td><td class="n dim">' + kwh(proj) + ' · ' + brl(calcularCusto(proj, null, bc)) + '</td></tr>' : '') +
          '</table>' + (!neg && D.tarifaCfg.calculo === 'tributos' && c.kwh > 0 ? '<details class="det-imp"><summary>▶ Ver com impostos</summary>' + htmlContaTributos(detalharCusto(c.kwh, null, bc)) + '</details>' : '') +
          '<p class="rp-nota" style="margin-top:4px">' + (BAND_UI[bc.chave] || {}).emoji + ' Bandeira: ' + esc(bc.label) + '</p>' +
          htmlContaDoCiclo(m.id, c, bc) +
          (neg ? '<div class="alerta">⚠ Consumo negativo: houve troca de medidor ou leitura errada no meio do ciclo. Corrija a leitura (✏️) ou marque a primeira leitura do medidor novo como início de ciclo.</div>' : '') + '</div>';
      }).join('');
    });
    $('ciclos').innerHTML = html || '<p class="vazio">Nenhuma leitura marcada como início de ciclo ainda.</p>';
  }
  $('lh-pag').onclick = function (e) {
    if (e.target.id === 'lh-ant' && hist.pag > 0) hist.pag--;
    else if (e.target.id === 'lh-prox') hist.pag++;
    else return;
    renderHistLeituras();
  };

  // editar / excluir medidor
  $('m-lista').addEventListener('click', function (e) {
    var li = e.target.closest('li[data-med]'); if (!li) return;
    var m = medidor(li.dataset.med); if (!m) return;
    if (e.target.closest('.me-editar')) { editMed = m.id; renderMedidores(); li = $('m-lista').querySelector('li[data-med="' + m.id + '"] .me-nome'); if (li) li.focus(); return; }
    if (e.target.closest('.me-cancelar')) { editMed = null; renderMedidores(); return; }
    if (e.target.closest('.me-excluir')) {
      if (D.medidores.length === 1) return toast('É O ÚNICO MEDIDOR — CADASTRE OUTRO ANTES DE EXCLUIR');
      var n = D.leituras.filter(function (l) { return l.medidorId === m.id; }).length;
      if (!confirm('Excluir o medidor "' + m.nome + '"?' + (n ? ' As ' + n + ' leituras dele são mantidas como "Medidor removido".' : ''))) return;
      D.medidores = D.medidores.filter(function (x) { return x.id !== m.id; });
      D.aparelhos.forEach(function (a) { if (a.medidorId === m.id) a.medidorId = ''; });
      salvar(); render(); toast('MEDIDOR EXCLUÍDO'); return;
    }
    if (e.target.closest('.me-salvar')) {
      var nome = li.querySelector('.me-nome').value.trim(), mult = numero(li.querySelector('.me-mult').value);
      if (!nome) return toast('INFORME O NOME');
      if (!(mult > 0 && mult <= 10000)) return toast('MULTIPLICADOR INVÁLIDO');
      if (D.medidores.some(function (x) { return x.id !== m.id && x.nome.toLowerCase() === nome.toLowerCase(); })) return toast('JÁ EXISTE MEDIDOR COM ESSE NOME');
      if (mult !== m.mult && D.leituras.some(function (l) { return l.medidorId === m.id; }) &&
        !confirm('Mudar o multiplicador recalcula TODO o histórico deste medidor. Continuar?')) return;
      m.nome = nome; m.distribuidora = li.querySelector('.me-dist').value; m.mult = mult;
      editMed = null; salvar(); render(); toast('MEDIDOR ATUALIZADO ✓');
    }
  });

  function medLeituraAtual() { return D.medidores.length === 1 ? D.medidores[0].id : $('l-med').value; }
  /* ───────── leituras: validação, flags, edição ─────────
   * Modelo: ts = QUANDO a leitura foi feita (usado em todos os cálculos);
   * criadoEm = quando foi lançada no app. Retroativa = ts mais de 10 min antes de criadoEm.
   * Campos opcionais (ausente = falso/vazio): obs, inicioCiclo, editada, criadoEm. */
  var RETRO_MS = 10 * 60000;
  function ehRetro(l) { return !!l.criadoEm && new Date(l.criadoEm) - new Date(l.ts) > RETRO_MS; }
  function badgesLeitura(l) {
    return (l.inicioCiclo ? '<span class="bdg ciclo" title="Início de ciclo de faturamento">CICLO</span>' : '') +
      (ehRetro(l) ? '<span class="bdg retro" title="Lançada em ' + dt(l.criadoEm) + '">RETRO</span>' : '') +
      (l.editada ? '<span class="bdg edit" title="Editada' + (l.editadaEm ? ' em ' + dt(l.editadaEm) : '') + '">EDIT</span>' : '');
  }
  /* Consumo desde a leitura ANTERIOR do mesmo medidor (v2.23): "+3,2 kWh em 8 h 25 min".
   * É o que se faz de cabeça com a calculadora: leitura − anterior. */
  function anteriorDe(l) {
    var ant = null;
    D.leituras.forEach(function (x) { if (x.medidorId === l.medidorId && x.id !== l.id && x.ts < l.ts && (!ant || x.ts > ant.ts)) ant = x; });
    return ant;
  }
  function fmtHM(h) {
    if (h >= 48) return nf(h / 24, 1) + ' dias';
    var m = Math.round(h * 60), hh = Math.floor(m / 60), mm = m % 60;
    return hh ? hh + ' h' + (mm ? ' ' + mm + ' min' : '') : mm + ' min';
  }
  function deltaLeitura(l) {
    var a = anteriorDe(l); if (!a) return null;
    var m = medidor(l.medidorId), k = (l.kwh - a.kwh) * (m ? m.mult || 1 : 1), h = (new Date(l.ts) - new Date(a.ts)) / 36e5;
    return { kwh: k, horas: h, ant: a, absurdo: impossivel(k, h) };
  }
  function txtDelta(d, curto) {
    if (!d) return curto ? '' : 'primeira leitura deste medidor';
    if (d.kwh < 0) return '⚠ menor que a anterior (' + nf(d.ant.kwh, 1) + ')';
    var desde = diaKey(d.ant.ts) === diaKey(new Date()) ? hora(d.ant.ts) : diaKey(d.ant.ts) === diaMenos(1) ? hora(d.ant.ts) + ' de ontem' : dt(d.ant.ts);
    return '+' + kwh(d.kwh) + ' em ' + fmtHM(d.horas) + (curto ? '' : ' · desde ' + desde) + (d.absurdo ? ' ⚠ impossível' : '');
  }
  function htmlDelta(l, curto) {
    var d = deltaLeitura(l), t = txtDelta(d, curto); if (!t) return '';
    return '<span class="delta-l' + (d && (d.kwh < 0 || d.absurdo) ? ' ruim' : '') + '">' + t +
      (d && d.kwh >= 0 && !d.absurdo && !curto ? ' · ' + brl(custo(d.kwh)) : '') + '</span>';
  }
  /* Card "Consumo entre as medições de hoje" (v2.24): todas as medições do dia viram uma só —
   * soma do consumo de cada uma desde a anterior (a 1ª do dia conta desde a última de ontem). */
  function renderMedicoesDia(LH) {
    var tot = 0, n = 0, ruins = 0;
    LH.forEach(function (l) {
      var d = deltaLeitura(l); if (!d) return;
      if (d.kwh < 0 || d.absurdo) { ruins++; return; }
      tot += d.kwh; n++;
    });
    $('card-med-dia').hidden = !n && !ruins;
    if (!n && !ruins) return;
    $('med-dia').innerHTML = '<div class="grande">' + nf(tot, tot < 100 ? 1 : 0) + ' <small>kWh</small></div>' +
      '<div class="rs">' + brl(custo(tot)) + '</div>' +
      '<div class="det">' + (LH.length === 1 ? '1 medição hoje' : LH.length + ' medições hoje, somadas') + '</div>' +
      (ruins ? '<div class="alerta" style="text-align:left">⚠ ' + (ruins === 1 ? 'Uma medição ficou' : ruins + ' medições ficaram') + ' de fora: menor que a anterior ou impossível. Confira em "Leituras de hoje".</div>' : '');
  }
  function obsLeitura(l) { return l.obs ? '<span class="obs-l">"' + esc(l.obs) + '"</span>' : ''; }
  function acoesLeitura(l) {
    return '<span class="acoes"><button type="button" class="ed" data-edit-l="' + l.id + '" aria-label="Editar leitura">✏️</button>' +
      '<button type="button" class="x" data-del-l="' + l.id + '" aria-label="Excluir leitura">✕</button></span>';
  }
  /* Compara com os VIZINHOS no tempo (não com a "última"): uma leitura retroativa
   * de ontem é naturalmente menor que a de hoje e não pode ser bloqueada por isso. */
  function validarLeitura(valor, ts, medidorId, ignorarId) {
    if (!(valor >= 0)) return { ok: false, erro: 'Valor inválido.' };
    if (new Date(ts) - Date.now() > 5 * 60000) return { ok: false, erro: 'Data/hora no futuro.' };
    var L = ord(D.leituras.filter(function (l) { return l.medidorId === medidorId && l.id !== ignorarId; }));
    var ant = L.filter(function (l) { return l.ts <= ts; }).pop(), prox = L.filter(function (l) { return l.ts > ts; })[0];
    if (ant && valor < ant.kwh) return { ok: false, podeForcar: true,
      erro: 'Valor menor que a leitura anterior (' + nf(ant.kwh, 1) + ' kWh em ' + dt(ant.ts) + '). O medidor só aumenta.' };
    if (prox && valor > prox.kwh) return { ok: false, podeForcar: true,
      erro: 'Valor maior que a leitura seguinte (' + nf(prox.kwh, 1) + ' kWh em ' + dt(prox.ts) + '). Confira o valor ou a data.' };
    var mult = (medidor(medidorId) || {}).mult || 1;
    var alto = function (de, ate, k0, k1) {
      var h = (new Date(ate) - new Date(de)) / 36e5, d = (k1 - k0) * mult;
      return impossivel(d, h) ? { ok: false, podeForcar: true, erro: 'Seriam ' + nf(d, 0) + ' kWh em ' + nf(h, 1) + ' h (≈ ' + nf(kwMedio(d, h), 0) +
        ' kW ligados sem parar) — uma casa não chega a isso. Confira se não sobrou ou trocou um dígito (leitura vizinha: ' + nf(k0 === valor ? k1 : k0, 1) + ' kWh).' } : null;
    };
    var ab = (ant && alto(ant.ts, ts, ant.kwh, valor)) || (prox && alto(ts, prox.ts, valor, prox.kwh));
    if (ab) return ab;
    if (ant && valor - ant.kwh > 500) return { ok: false, podeForcar: true,
      erro: 'Salto de ' + nf(valor - ant.kwh, 0) + ' kWh desde ' + dt(ant.ts) + '. Confira se não sobrou ou faltou um dígito.' };
    if (ant && valor === ant.kwh) return { ok: true, aviso: 'Valor igual à leitura anterior — consumo zero neste intervalo.' };
    return { ok: true };
  }
  function mostrarErroLeitura(pref, r) {
    $(pref + '-erro').hidden = !r; if (!r) return;
    $(pref + '-erro-txt').textContent = r.erro; $(pref + '-forcar').hidden = !r.podeForcar;
  }
  var OBS_FORCADA = '[FORÇADO - possível troca de medidor]';

  // data/hora do formulário acompanha o relógio até a pessoa mexer nela
  var lTsTocado = false;
  function atualizaTsLeitura() { if (!lTsTocado) $('l-ts').value = agoraLocal(); $('l-retro').hidden = !(Date.now() - new Date($('l-ts').value) > RETRO_MS); }
  ['input', 'change'].forEach(function (ev) { $('l-ts').addEventListener(ev, function () { lTsTocado = true; atualizaTsLeitura(); mostrarErroLeitura('l', null); }); });
  setInterval(atualizaTsLeitura, 20000);

  function atualizaPrevLeitura() {
    var id = medLeituraAtual();
    var ult = ord(D.leituras).filter(function (l) { return l.medidorId === id; }).pop();
    $('l-prev').textContent = ult ? 'Última deste medidor: ' + nf(ult.kwh, 1) + ' kWh em ' + dt(ult.ts) : '';
  }

  function renderAparelhos() {
    var A = D.aparelhos;
    $('a-lista').innerHTML = A.length ? A.map(function (a) {
      var mx = Math.max.apply(null, a.potencias.map(function (p) { return p.watts; }));
      return '<li><span class="ic">' + a.icone + '</span><span class="info"><b>' + esc(a.nome) + '</b><small class="num">' + faixaW(a) +
        (ehLamp(a) ? ' · ' + brl(custo(kwhDe(10, 60))) + '/h por 10 W' :
          (a.potencias.length > 1 ? ' · ' + a.potencias.length + ' potências' : '') + ' · até ' + brl(custo(kwhDe(mx, 60))) + '/h') +
        '</small>' + (ehLamp(a) ? '' : '<label class="toggle sempre-t"><input type="checkbox" data-ap-sempre="' + a.id + '"' + (a.sempre ? ' checked' : '') + '> 🔌 Sempre ligado</label>' +
          (wSempre(a) ? '<small class="num" style="display:block;color:var(--ciano)">24 h/dia: ' + kwh(wSempre(a) * 24 / 1000) + '/dia · ' + brl(custo(wSempre(a) * 24 * 30 / 1000)) + '/mês</small>' : '')) +
        (D.medidores.length > 1 ? '<select class="sel-med" data-ap-med="' + a.id + '" aria-label="Medidor do aparelho">' +
          '<option value="">— medidor não definido —</option>' + D.medidores.map(function (m) {
            return '<option value="' + m.id + '"' + (m.id === a.medidorId ? ' selected' : '') + '>📟 ' + esc(m.nome) + '</option>';
          }).join('') + '</select>' : '') + (a.obs ? '<small style="display:block;color:var(--amarelo)">' + esc(a.obs) + '</small>' : '') +
        '</span><button type="button" class="x" data-del-a="' + a.id + '" aria-label="Excluir">✕</button></li>';
    }).join('') : '<li class="vazio">Cadastre seus aparelhos. A potência fica na etiqueta.</li>';
    var sel = $('u-ap'), atual = sel.value, AU = A.filter(function (a) { return !wSempre(a); });
    sel.innerHTML = AU.length ? AU.map(function (a) { return '<option value="' + a.id + '">' + a.icone + ' ' + esc(a.nome) + ' (' + faixaW(a) + ')</option>'; }).join('')
      : '<option value="">— cadastre um aparelho primeiro —</option>';
    if (atual && aparelho(atual) && !wSempre(aparelho(atual))) sel.value = atual;
    atualizaPotencias();
  }

  // linhas "quantidade × W" para conjuntos de lâmpadas
  function linhaLamp(q, w) {
    return '<div class="pot-linha lamp-linha"><input class="num" inputmode="numeric" value="' + (q || '') + '" placeholder="Qtd." aria-label="Quantidade de lâmpadas">' +
      '<span class="vezes">×</span><input class="num" inputmode="decimal" list="lamp-w" value="' + (w || '') + '" placeholder="W" aria-label="Potência de cada lâmpada (W)">' +
      '<button type="button" class="x lamp-del" aria-label="Remover linha">✕</button></div>';
  }
  function preencheLamps(a) {
    var ult = ord(D.usos).filter(function (u) { return u.aparelhoId === a.id && Array.isArray(u.lampadas); }).pop();
    var ls = ult ? ult.lampadas : [{ qtd: 1, w: a.potencias[0] ? a.potencias[0].watts : 9 }];
    $('u-lamps').innerHTML = ls.map(function (l) { return linhaLamp(l.qtd, l.w); }).join('');
    $('u-lamp-dica').textContent = ult ? 'Preenchido com o último uso deste aparelho.' : '';
  }
  function lerLamps() {
    var out = [], ok = true;
    document.querySelectorAll('#u-lamps .lamp-linha').forEach(function (r) {
      var ins = r.querySelectorAll('input'), qt = ins[0].value.trim(), wt = ins[1].value.trim();
      if (qt === '' && wt === '') return;
      var q = numero(qt), w = numero(wt);
      if (!(q >= 1 && q <= 500 && q === Math.floor(q)) || !(w > 0 && w <= 500)) { ok = false; return; }
      out.push({ qtd: q, w: w });
    });
    return ok ? out : null;
  }

  function atualizaPotencias() {
    var a = aparelho($('u-ap').value), sel = $('u-pot'), atual = sel.value;
    var lamp = ehLamp(a);
    $('u-campo-lamp').hidden = !lamp; $('u-campo-qtd').hidden = lamp;
    if (lamp && $('u-lamps').dataset.ap !== a.id) { preencheLamps(a); $('u-lamps').dataset.ap = a.id; }
    var multi = !!(a && a.potencias.length > 1) && !lamp;
    $('u-campo-pot').hidden = !multi;
    sel.innerHTML = a ? a.potencias.map(function (p, i) { return '<option value="' + i + '">' + esc(p.rotulo) + ' — ' + nf(p.watts, 0) + ' W</option>'; }).join('') : '';
    if (multi) sel.value = atual && Number(atual) < a.potencias.length ? atual : String(Math.min(1, a.potencias.length - 1));
    $('u-obs').hidden = !(a && a.obs);
    $('u-obs').textContent = a && a.obs ? a.obs : '';
    previewUso();
  }
  function usoDoForm() {
    var a = aparelho($('u-ap').value); if (!a) return null;
    if (ehLamp(a)) {
      var ls = lerLamps(), tw = ls ? ls.reduce(function (s, l) { return s + l.qtd * l.w; }, 0) : NaN;
      return comHorario({ a: a, p: { rotulo: ls ? lampTxt(ls) : '', watts: tw }, m: lerDuracao(), q: 1, lampadas: ls });
    }
    var p = a.potencias[Number($('u-pot').value) || 0] || a.potencias[0];
    var q = numero($('u-qtd').value);
    return comHorario({ a: a, p: p, m: lerDuracao(), q: $('u-qtd').value.trim() === '' ? 1 : q });
  }
  function comHorario(f) {
    if (usoModo !== 'hor') return f;
    var h = lerHorario(); f.hor = h; f.m = h && !h.erro ? h.min : NaN;
    return f;
  }
  function previewUso() {
    var f = usoDoForm();
    if (f && f.hor && f.hor.erro) { $('u-prev').innerHTML = '<span class="neg">' + f.hor.erro + '</span>'; return; }
    var extra = f && f.lampadas && f.lampadas.length ? '<span class="num">' + esc(f.p.rotulo) + ' = ' + nf(f.p.watts, 0) + ' W</span><br>' : '';
    if (f && f.lampadas === null) { $('u-prev').innerHTML = '<span class="neg">Confira quantidade (inteiro) e potência (W) das lâmpadas.</span>'; return; }
    var faixaH = f && f.hor ? (f.hor.ontem ? 'ontem ' : '') + hhmm(f.hor.ini) + ' → ' + (f.hor.virou ? (f.hor.ontem ? 'hoje ' : 'dia seguinte ') : '') + hhmm(f.hor.fim) + ' = ' : '';
    $('u-prev').innerHTML = f && f.m > 0 && f.q > 0 && f.p.watts > 0 ? extra + '<span class="num">' + faixaH + fmtDur(f.m) + ' → ≈ ' + kwh(kwhDe(f.p.watts, f.m, f.q)) + ' · ' + brl(custo(kwhDe(f.p.watts, f.m, f.q))) + '</span>' : '';
  }

  /* ↻ Repetir último uso: o último REGISTRADO (ordem de inclusão, não de horário —
   * quem lança um uso de ontem espera repetir esse). Registra na hora, com "agora". */
  function ultimoUso() { return D.usos.length ? D.usos[D.usos.length - 1] : null; }
  function renderRepetir() {
    var u = ultimoUso();
    $('u-repetir-card').hidden = !u;
    if (!u) return;
    var k = kwhUso(u);
    $('u-repetir-desc').innerHTML = u.icone + ' ' + esc(u.nome) + '<br><span class="num">' + esc(potTxt(u)) + ' · ' + fmtDur(u.minutos) + ' · ' +
      kwh(k) + ' · ' + brl(custo(k)) + '</span>' +
      (aparelho(u.aparelhoId) ? '' : '<br><span class="neg">Aparelho excluído — repete com os dados gravados.</span>');
  }
  function repetirUltimo() {
    var u = ultimoUso(); if (!u) return;
    var a = aparelho(u.aparelhoId);
    var novo = Object.assign({}, u, { id: novoId(), ts: new Date().toISOString(),
      medidorId: (a && a.medidorId) || u.medidorId || '' });
    if (u.lampadas) novo.lampadas = u.lampadas.map(function (l) { return { qtd: l.qtd, w: l.w }; });
    if (u.inicio) novo.inicio = new Date(Date.now() - u.minutos * 60000).toISOString();
    D.usos.push(novo); salvar(); render();
    toast('REPETIDO: ' + u.nome.toUpperCase() + ' ✓', 'DESFAZER', function () {
      D.usos = D.usos.filter(function (x) { return x.id !== novo.id; }); salvar(); render(); toast('DESFEITO');
    });
  }
  $('u-repetir').onclick = repetirUltimo;

  function linhaUso(u, semExcluir) {
    var k = kwhUso(u);
    return '<li><span class="ic">' + u.icone + '</span><span class="info"><b>' + esc(u.nome) + '</b><small><span class="num">' + esc(potTxt(u)) + '<br>' + fmtDur(u.minutos) +
      ' · ' + kwh(k) + ' · ' + brl(custo(k)) + '</span><br>' + (u.inicio ? dt(u.inicio) + ' → ' + hora(u.ts) : dt(u.ts)) + '</small></span>' +
      (semExcluir === true ? '' : '<button type="button" class="x" data-del-u="' + u.id + '" aria-label="Excluir">✕</button>') + '</li>';
  }

  function kpi(rot, v, s) { return '<div class="kpi"><div class="r">' + rot + '</div><div class="v">' + v + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>'; }

  function simulacaoHtml(mes) {
    var c = D.tarifaCfg, ref = mes !== null && mes > 0 ? mes : null;
    if (!ref) return '<p class="vazio">Registre leituras cobrindo pelo menos meio dia para simular a conta do mês.</p>';
    var det = detalharCusto(ref);
    var baseTxt = ' · no ritmo ' + ritmoTxt();
    if (det.calculo === 'tributos') return htmlContaTributos(det, '<p class="dim" style="font-size:12px">Projeção de <span class="num">' + kwh(ref) + '</span> em 30 dias' + baseTxt + ' · ' + esc(c.distribuidora) + '</p>' + avisoAbsurdo());
    return avisoAbsurdo() + '<p class="dim" style="font-size:12px">Projeção de <span class="num">' + kwh(ref) + '</span> em 30 dias' + baseTxt + ' · ' + esc(c.distribuidora) +
        ' · cálculo ' + (c.modo === 'faixa_unica' ? 'por faixa única' : 'progressivo') + '</p>' +
      '<table class="tab" style="margin-top:6px">' + det.linhas.map(function (l) {
        return '<tr><td>' + l.rotulo + ' <span class="dim num">' + nf(l.kwh, 1) + ' × ' + nf(l.tarifa, 5) + '</span></td><td class="n">' + brl(l.valor) + '</td></tr>';
      }).join('') +
      '<tr><td>' + (BAND_UI[det.bandeira.chave] || {}).emoji + ' Bandeira ' + esc(det.bandeira.label) + ' <span class="dim num">' + nf(det.kwh, 1) + ' × ' + nf(det.bandeira.acrescimo, 5) + '</span></td><td class="n">' + brl(det.bandeira.valor) + '</td></tr>' +
      '<tr><td style="color:var(--amarelo)">Total estimado</td><td class="n" style="color:var(--amarelo)">' + brl(det.total) + '</td></tr></table>' +
      notaBandeira(det.bandeira) +
      '<p class="dim num" style="font-size:12px;margin-top:6px">Tarifa média efetiva: ' + rs5(det.total / det.kwh) + '/kWh — usada no custo de cada uso, dia e trecho.</p>';
  }

  /* Um trecho entre duas leituras: leitura inicial, final, tempo, consumo e ritmo.
   * Aparelhos anotados / resto só aparecem quando houver usos registrados no trecho. */
  function htmlIntervalo(x, mult) {
    var h = '<div class="intervalo' + (x.absurdo ? ' absurdo' : '') + '"><div class="per">' + dt(x.de) + ' → ' + dt(x.ate) + ' <span class="dim">(' + fmtHoras(x.horas) + ')</span></div><table class="tab">' +
      '<tr><td>Leitura inicial</td><td class="n">' + nf(x.lIni, 1) + ' kWh<small>' + dt(x.de) + '</small></td></tr>' +
      '<tr><td>Leitura final</td><td class="n">' + nf(x.lFim, 1) + ' kWh<small>' + dt(x.ate) + '</small></td></tr>' +
      '<tr class="consumo"><td>Consumo' + (mult && mult !== 1 ? ' (×' + nf(mult, 2) + ')' : '') + '</td><td class="n">' + kwh(x.medido) + '<small>' + brl(custo(x.medido)) + '</small></td></tr>';
    if (x.horas > 0 && x.medido >= 0) h += '<tr><td class="dim">Ritmo</td><td class="n dim">≈ ' + kwh(x.medido / x.horas * 24) + '/dia<small>' + nf(x.medido / x.horas * 1000, 0) + ' W em média</small></td></tr>';
    if (x.nUsos || x.sempre) {
      var fcls = x.fundo >= 0 ? 'pos' : 'neg';
      if (x.sempre) h += '<tr><td>🔌 Sempre ligados</td><td class="n">' + kwh(x.sempre) + '</td></tr>';
      if (x.nUsos) h += '<tr><td>Aparelhos anotados (' + x.nUsos + ')</td><td class="n">' + kwh(x.estimado) + '</td></tr>';
      h += '<tr><td class="' + fcls + '">' + (x.sempre ? 'Não anotado' : 'Resto (geladeira, standby…)') + '</td><td class="n ' + fcls + '">' + kwh(x.fundo) + '</td></tr>';
    }
    h += '</table>';
    if (x.medido < 0) h += '<div class="alerta">⚠ A leitura final é menor que a inicial — erro de digitação ou troca de medidor.' + botoesCorrigir(x) + '</div>';
    else if (x.absurdo) h += '<div class="alerta">⚠ ' + nf(x.medido, 0) + ' kWh em ' + fmtHoras(x.horas) + ' = ≈ ' + nf(kwMedio(x.medido, x.horas), 0) +
      ' kW ligados sem parar. Uma casa não chega a isso: quase certamente uma leitura foi digitada errada (dígito a mais ou trocado). Ela distorce o consumo, a média e a conta.' + botoesCorrigir(x) + '</div>';
    else if ((x.nUsos || x.sempre) && x.fundo < 0) h += '<div class="alerta">⚠ Os aparelhos ' + (x.sempre ? '(sempre ligados + anotados) ' : 'anotados ') + 'somam mais do que o relógio mediu — potência, minutos ou horário errados.</div>';
    return h + '</div>';
  }
  function botoesCorrigir(x) {
    return '<br><button type="button" class="btn-corrigir" data-edit-l="' + x.idIni + '">✏️ Leitura inicial</button><button type="button" class="btn-corrigir" data-edit-l="' + x.idFim + '">✏️ Leitura final</button>';
  }
  function fmtHoras(h) { return h >= 48 ? nf(h / 24, 1) + ' dias' : nf(h, 1) + ' h'; }
  function avisoAbsurdo() {
    var n = 0;
    calcular(TAR.base !== 'tudo' ? { ciclo: true } : null).grupos.forEach(function (g) { g.intervalos.forEach(function (x) { if (x.absurdo) n++; }); });
    return n ? '<div class="alerta">⚠ Há ' + (n === 1 ? 'uma leitura' : n + ' leituras') + ' com consumo impossível (veja "Entre uma leitura e outra"). Enquanto não for corrigida, esta projeção fica inflada.</div>' : '';
  }

  /* Consumo de cada dia: o que o relógio andou entre as leituras, repartido pelas horas
   * (consumo suposto uniforme entre duas leituras). Média só com dias inteiros cobertos. */
  function htmlConsumoDias(f) {
    var hojeK = diaKey(new Date()), fimK = f.fim || hojeK, iniK;
    if (f.ini) iniK = f.ini;
    else if (f.ciclo) {
      var cs = D.medidores.filter(function (m) { return !f.md || m.id === f.md; }).map(function (m) { return inicioCiclo(m.id); }).filter(Boolean).sort();
      iniK = cs.length ? diaKey(cs[0]) : primeiroDia();
    } else iniK = primeiroDia();
    var limite = new Date(fimK + 'T12:00:00'); limite.setDate(limite.getDate() - 59);
    var cortado = false;
    if (iniK < diaKey(limite)) { iniK = diaKey(limite); cortado = true; }
    var dias = [], d = new Date(iniK + 'T12:00:00'), fimD = new Date(fimK + 'T12:00:00');
    for (; d <= fimD; d.setDate(d.getDate() + 1)) {
      var k = diaKey(d), c = consumoPeriodo(k, k, f.md, !!f.ciclo);
      if (c.valido) dias.push({ k: k, c: c, d: new Date(d) });
    }
    if (!dias.length) return '<p class="vazio">Precisa de pelo menos duas leituras para calcular o consumo de cada dia.</p>';
    var inteiros = dias.filter(function (x) { return x.c.cobertoDias >= 0.99; }), soma = inteiros.reduce(function (t, x) { return t + x.c.kwh; }, 0);
    var max = Math.max.apply(null, dias.map(function (x) { return x.c.kwh; })) || 1;
    var h = inteiros.length ? '<div class="dias-media"><span>Média por dia<br><small class="dim">' + inteiros.length + ' dia' + (inteiros.length === 1 ? '' : 's') + ' completo' + (inteiros.length === 1 ? '' : 's') + '</small></span><span><b>' + kwh(soma / inteiros.length) + '</b><br><small class="dim">' + brl(custo(soma / inteiros.length)) + '/dia</small></span></div>' : '';
    h += dias.slice().reverse().map(function (x) {
      var parcial = x.c.cobertoDias < 0.99, ruim = !!x.c.absurdos, media = x.c.maxTrechoH > 48;
      return '<div class="dia-l' + (ruim ? ' alerta-d' : '') + '"><span class="d">' + DIAS[x.d.getDay()] + ' ' + dataBr(x.k).slice(0, 5) + (x.k === hojeK ? ' · hoje' : '') + '</span><span></span>' +
        '<span class="v">' + kwh(x.c.kwh) + ' · ' + brl(custo(x.c.kwh)) + '</span><span class="barra"><i style="width:' + (x.c.kwh / max * 100).toFixed(1) + '%"></i></span>' +
        (parcial || ruim || media ? '<small>' + [parcial ? 'parcial: ' + nf(x.c.cobertoDias * 24, 1) + ' h com leituras' : '', media ? '≈ média de ' + nf(x.c.maxTrechoH / 24, 0) + ' dias sem leitura' : '', ruim ? '⚠ inclui leitura com consumo impossível' : ''].filter(Boolean).join(' · ') + '</small>' : '') + '</div>';
    }).join('');
    h += '<p class="rp-nota">O relógio só mostra o total entre uma leitura e outra; o app reparte esse consumo pelas horas do trecho. Quanto mais leituras (ex.: ao acordar e ao dormir), mais fiel fica cada dia.' +
      (cortado ? ' Mostrando os últimos 60 dias; use as datas para ver outros.' : '') + '</p>';
    return h;
  }

  function htmlContaTributos(det, cab) {
    var tr = function (a, b, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + a + '</td><td class="n">' + b + '</td></tr>'; };
    var h = (cab || '') + '<table class="tab" style="margin-top:6px">' +
      tr('Energia (TE+TUSD) <span class="dim num">' + nf(det.kwh, 1) + ' × ' + nf(det.linhas[0].tarifa, 5) + '</span>', brl(det.linhas[0].valor)) +
      tr((BAND_UI[det.bandeira.chave] || {}).emoji + ' Bandeira ' + esc(det.bandeira.label) + (det.bandeira.acrescimo ? ' <span class="dim num">× ' + nf(det.bandeira.acrescimo, 5) + '</span>' : ''), brl(det.bandeira.valor)) +
      tr('Subtotal sem tributos', brl(det.liquido), 'sim-sub') +
      det.tributos.map(function (x) { return tr(x.rotulo, brl(x.valor)); }).join('') +
      (det.cosipAtiva ? tr('Iluminação pública (COSIP)' + (det.cosipIsento ? ' <span class="dim">isento</span>' : ''), brl(det.cosip)) : '') +
      '<tr><td style="color:var(--amarelo)">Total estimado</td><td class="n" style="color:var(--amarelo)">' + brl(det.total) + '</td></tr></table>' +
      notaBandeira(det.bandeira) +
      (det.total > 0 ? '<div class="pct-imp">' + nf((det.vTributos + det.cosip) / det.total * 100, 1) + '% da conta são tributos e COSIP (' + brl(det.vTributos + det.cosip) + ')</div>' : '') +
      '<p class="dim num" style="font-size:12px;margin-top:6px">Custo por kWh (com tributos, sem COSIP): ' + rs5(det.kwh ? det.semCosip / det.kwh : 0) + ' — usado em cada uso, dia e trecho.</p>';
    alertasFaixa(det.kwh).forEach(function (a) { h += '<div class="faixa-alerta">⚠ ' + a + '</div>'; });
    return h;
  }

  function renderRelatorio(filtro) {
    var R = calcular(filtro);
    // simulação/projeção da conta: ritmo do CICLO ATUAL (ou de todo o histórico, sem marca de ciclo) — independe do filtro
    var mes = TAR.ref, contaMes = mes ? calcularCusto(mes) : null;
    var k = '';
    $('btn-ordem-intervalos').textContent = rotuloOrdem(ordemIntervalosDesc);
    // com datas: mesmo cálculo do Resumo do Período (rateio nas bordas), para os números baterem
    var cp = filtro && (filtro.ini || filtro.fim) ? consumoPeriodo(filtro.ini || primeiroDia(), filtro.fim || diaKey(new Date()), filtro.md) : null;
    if (cp && cp.valido) {
      k += kpi('MEDIDO NO PERÍODO', kwh(cp.kwh), brl(custo(cp.kwh)));
      k += kpi('PERÍODO', cp.diasPeriodo + ' dias', cp.nLeituras + ' leituras' + (cp.cobertoDias < cp.diasPeriodo - 0.05 ? ' · dados em ' + nf(cp.cobertoDias, 1) + ' d' : ''));
      k += kpi('MÉDIA/DIA', kwh(cp.media), brl(custo(cp.media)));
    } else {
      k += kpi('MEDIDO NO PERÍODO', R.total ? kwh(R.total) : '—', R.total ? brl(custo(R.total)) : 'precisa de 2 leituras');
      k += kpi(filtro && filtro.ciclo ? 'CICLO ATUAL' : 'PERÍODO', R.dias ? nf(R.dias, 1) + ' dias' : '—', (filtro && filtro.ciclo ? textoCiclo(filtro.md) + ' · ' : '') + R.nLeituras + ' leituras' + (R.grupos.length > 1 ? ' · ' + R.grupos.length + ' medidores' : ''));
      k += kpi('MÉDIA/DIA', R.porDia !== null ? kwh(R.porDia) : '—', R.porDia !== null ? brl(custo(R.porDia)) : '');
    }
    $('pesquisa-resumo-periodo').hidden = !(filtro && filtro.ini && filtro.fim);
    if (filtro && filtro.ini && filtro.fim) $('pesquisa-resumo-periodo').innerHTML = '<h2>⚡ CONSUMO DO PERÍODO</h2>' + htmlResumoPeriodo(consumoPeriodo(filtro.ini, filtro.fim, filtro.md), false);
    k += kpi('PROJEÇÃO 30 DIAS', contaMes !== null ? brl(contaMes) : '—', mes ? kwh(mes) + ' · ritmo ' + ritmoTxt() : '');
    $('r-kpis').innerHTML = k + (R.porDia !== null && R.diasMin < 3 ? '<p class="dim" style="grid-column:1/-1;font-size:12px">Médias com menos de 3 dias de dados são pouco confiáveis.</p>' : '');

    $('r-sim').innerHTML = simulacaoHtml(mes || null);
    $('r-dias').innerHTML = htmlConsumoDias(filtro || {});
    var max = R.ranking.length ? R.ranking[0].kwh : 0;
    $('r-rank').innerHTML = R.ranking.length ? R.ranking.map(function (r, i) {
      var pct = R.usosTotalKwh ? r.kwh / R.usosTotalKwh * 100 : 0;
      var cor = i === 0 ? 'var(--vermelho)' : i < 3 ? 'var(--amarelo)' : 'var(--ciano)';
      return '<div class="rank"><div class="top"><span>' + (i + 1) + '. ' + r.icone + ' ' + esc(r.nome) + ' <span class="dim">(' + (r.sempre ? '🔌 sempre ligado' : nf(r.min / 60, 1) + ' h') + ')</span></span>' +
        '<span class="num">' + kwh(r.kwh) + ' · ' + brl(custo(r.kwh)) + '</span></div>' +
        '<div class="barra"><i style="width:' + (max ? r.kwh / max * 100 : 0).toFixed(1) + '%;--c:' + cor + '"></i></div>' +
        '<div class="dim num" style="font-size:11px;margin-top:2px">' + nf(pct, 0) + '% do uso registrado</div></div>';
    }).join('') : '<p class="vazio">Registre usos de aparelhos para ver o ranking.</p>';

    var aviso = R.semMed ? '<p class="alerta">⚠ ' + R.semMed + ' uso(s) de aparelhos sem medidor definido não entram no cálculo de fundo. Defina o medidor no cadastro do aparelho.</p>' : '';
    $('r-int').innerHTML = aviso + (R.grupos.length ? R.grupos.map(function (g) {
      var cab = '<div class="grupo-med"><h3>📟 ' + esc(g.nome) + (g.mult !== 1 ? ' (×' + nf(g.mult, 2) + ')' : '') + '</h3>' +
        '<div class="dim num" style="font-size:12px">' + g.n + ' leituras · consumo ' + kwh(g.total) + ' · ' + brl(custo(g.total)) + (g.porDia !== null ? ' · ' + kwh(g.porDia) + '/dia' : '') + '</div>';
      if (g.id === DESCONHECIDO) cab += '<p class="alerta">Leituras antigas sem medidor (havia mais de um medidor na migração).</p>';
      if (!g.intervalos.length) return cab + '<p class="vazio">Precisa de ao menos duas leituras deste medidor.</p></div>';
      var ivs = ordemIntervalosDesc ? g.intervalos.slice().reverse() : g.intervalos.slice();
      return cab + ivs.map(function (x) { return htmlIntervalo(x, g.mult); }).join('') + '</div>';
    }).join('') : '<p class="vazio">Registre ao menos duas leituras do medidor.</p>');
  }

  // ───────── calendário ─────────
  var hoje0 = new Date();
  var cal = { ano: hoje0.getFullYear(), mes: hoje0.getMonth(), sel: null };
  function porDia(arr) {
    var m = {};
    arr.forEach(function (x) { var k = diaKey(x.ts); (m[k] = m[k] || []).push(x); });
    return m;
  }
  /* Consumo de um dia pelo medidor (rateio entre leituras), ou null sem leituras cobrindo o dia. */
  function consumoDia(k) { var c = consumoPeriodo(k, k, ''); return c.valido ? c : null; }
  function renderCalendario() {
    var L = porDia(D.leituras), U = porDia(D.usos), hojeK = diaKey(new Date());
    $('cal-titulo').textContent = MESES[cal.mes].toUpperCase() + ' ' + cal.ano;
    var prim = new Date(cal.ano, cal.mes, 1).getDay(), n = new Date(cal.ano, cal.mes + 1, 0).getDate();
    var h = DIAS.map(function (d) { return '<div class="dow">' + d.toUpperCase() + '</div>'; }).join('');
    for (var i = 0; i < prim; i++) h += '<div class="dia fora" aria-hidden="true"></div>';
    var kwhMes = 0, nL = 0, nU = 0, kwhUsos = 0, nDias = 0, kwhInteiros = 0, nInteiros = 0;
    for (var dd = 1; dd <= n; dd++) {
      var k = cal.ano + '-' + p2(cal.mes + 1) + '-' + p2(dd), l = (L[k] || []).length, u = (U[k] || []).length, c = k <= hojeK ? consumoDia(k) : null;
      nL += l; nU += u; (U[k] || []).forEach(function (x) { kwhUsos += kwhUso(x); });
      if (c) { kwhMes += c.kwh; nDias++; if (c.cobertoDias >= 0.99) { kwhInteiros += c.kwh; nInteiros++; } }
      h += '<button type="button" class="dia' + (k === hojeK ? ' hoje' : '') + (k === cal.sel ? ' sel' : '') + (c && c.absurdos ? ' alto' : '') + (c && c.maxTrechoH > 48 ? ' est' : '') + '" data-dia="' + k + '" aria-label="' + dd +
        (c ? ' — ' + nf(c.kwh, 1) + ' kWh' : '') + ' — ' + l + ' leitura' + (l === 1 ? '' : 's') + ', ' + u + ' uso' + (u === 1 ? '' : 's') + '">' +
        '<span>' + dd + '</span>' + (c ? '<span class="kd">' + nf(c.kwh, c.kwh < 100 ? 1 : 0) + '</span>' : '') +
        '<span class="marcas">' + (l ? '<i class="m l">' + l + '</i>' : '') + (u ? '<i class="m u">' + u + '</i>' : '') + '</span></button>';
    }
    $('cal').innerHTML = h;
    var pl = function (x, a, b) { return x + ' ' + (x === 1 ? a : b); };
    $('cal-resumo').innerHTML = (nDias ? 'No mês: <span class="num">' + kwh(kwhMes) + ' · ' + brl(custo(kwhMes)) + '</span> medidos em ' + pl(nDias, 'dia', 'dias') +
      (nInteiros ? ' · média <span class="num">' + kwh(kwhInteiros / nInteiros) + '/dia</span>' : '') : 'No mês: sem leituras suficientes para calcular o consumo') +
      ' · ' + pl(nL, 'leitura', 'leituras') + ' · ' + pl(nU, 'uso', 'usos') + (nU ? ' (<span class="num">' + kwh(kwhUsos) + '</span> estimados nos aparelhos)' : '');
    renderPainelDia();
  }
  function renderPainelDia() {
    var k = cal.sel, box = $('cal-painel');
    if (!k || k.slice(0, 7) !== cal.ano + '-' + p2(cal.mes + 1)) { box.innerHTML = ''; return; }
    var L = ord(D.leituras.filter(function (x) { return diaKey(x.ts) === k; })), c = k <= diaKey(new Date()) ? consumoDia(k) : null;
    var U = ord(D.usos.filter(function (x) { return diaKey(x.ts) === k; }));
    var tot = U.filter(usoConta).reduce(function (s, u) { return s + kwhUso(u); }, 0), SL = sempreLigados(''), sem = kwhSempre(24, '');
    var p = k.split('-'), titulo = DIAS[new Date(+p[0], +p[1] - 1, +p[2]).getDay()] + ', ' + p[2] + '/' + p[1] + '/' + p[0];
    box.innerHTML = '<div class="painel"><div class="painel-top"><h3>' + titulo + '</h3><button type="button" class="x" id="cal-fechar" aria-label="Fechar">✕</button></div>' +
      (c ? '<div class="total-box"><span>Consumo do dia (medidor)' + (c.cobertoDias < 0.99 ? ' <small class="dim">(parcial: ' + nf(c.cobertoDias * 24, 1) + ' h com leituras)</small>' : '') + '</span><b>' + kwh(c.kwh) + ' · ' + brl(custo(c.kwh)) + '</b></div>' +
        (c.absurdos ? '<div class="alerta">⚠ Inclui um trecho com consumo impossível — confira as leituras.</div>' : '') +
        (c.maxTrechoH > 48 ? '<p class="rp-nota">Sem leituras perto deste dia: o valor é a média de um trecho de ' + nf(c.maxTrechoH / 24, 0) + ' dias entre duas leituras, não o consumo real do dia.</p>' : '')
        : '<p class="vazio">Sem leituras antes e depois deste dia para calcular o consumo pelo medidor.</p>') +
      '<h3>LEITURAS</h3>' + (L.length ? '<ul class="lista">' + L.map(function (l) {
        return '<li><span class="ic">⚡</span><span class="info"><b class="num">' + nf(l.kwh, 1) + ' kWh</b><small>' + esc(nomeMed(l.medidorId)) + ' · ' + hora(l.ts) + '</small></span></li>';
      }).join('') + '</ul>' : '<p class="vazio">Nenhuma leitura neste dia.</p>') +
      '<h3>USOS</h3>' + (U.length ? '<ul class="lista">' + U.map(function (u) { return linhaUso(u, true); }).join('') + '</ul>' : '<p class="vazio">Nenhum uso.</p>') +
      (U.length ? '<div class="total-box"><span>Estimado nos aparelhos</span><b>' + kwh(tot) + ' · ' + brl(custo(tot)) + '</b></div>' : '') +
      (SL.length ? '<div class="total-box sempre"><span>🔌 Sempre ligados <small class="dim">(' + SL.map(function (a) { return esc(a.nome); }).join(', ') + ')</small></span><b>' + kwh(sem) + ' · ' + brl(custo(sem)) + '</b></div>' : '') +
      (U.length || SL.length ? linhaNaoAnotado(c, tot + sem, SL.length) : '') + '</div>';
  }
  /* "Não anotado" = medido pelo relógio − estimado nos usos do dia. Só compara dia inteiro medido
   * de verdade: dia parcial cobre só parte das horas; dia "média" (trecho > 48 h) não é o consumo real. */
  function linhaNaoAnotado(c, tot, temSempre) {
    if (!c) return '';
    if (c.absurdos) return '';
    if (c.cobertoDias < 0.99 || c.maxTrechoH > 48)
      return '<p class="rp-nota">Não anotado: sem conta neste dia — ' + (c.maxTrechoH > 48 ? 'o consumo do relógio aqui é uma média de vários dias' : 'as leituras cobrem só ' + nf(c.cobertoDias * 24, 1) + ' h do dia') + '. Precisa de leituras antes e depois do dia inteiro.</p>';
    var resto = c.kwh - tot;
    if (resto < 0) return '<div class="alerta">⚠ Os aparelhos ' + (temSempre ? '(sempre ligados + anotados) ' : 'anotados ') + 'somam ' + kwh(-resto) + ' a mais do que o relógio mediu neste dia — confira potência, tempo ou horário.</div>';
    var pct = c.kwh > 0 ? resto / c.kwh * 100 : 0;
    return '<div class="total-box nao-anot"><span>Não anotado <small class="dim">(' + nf(pct, 0) + '% do dia: ' + (temSempre ? 'o que não foi registrado' : 'geladeira, standby e o que não foi registrado') + ')</small></span><b>' + kwh(resto) + ' · ' + brl(custo(resto)) + '</b></div>';
  }
  $('cal').onclick = function (e) {
    var b = e.target.closest('button.dia'); if (!b) return;
    cal.sel = cal.sel === b.dataset.dia ? null : b.dataset.dia;
    renderCalendario();
    if (cal.sel) $('cal-painel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  $('cal-painel').onclick = function (e) { if (e.target.id === 'cal-fechar') { cal.sel = null; renderCalendario(); } };
  function mudaMes(d) { cal.mes += d; if (cal.mes < 0) { cal.mes = 11; cal.ano--; } if (cal.mes > 11) { cal.mes = 0; cal.ano++; } renderCalendario(); }
  $('cal-ant').onclick = function () { mudaMes(-1); };
  $('cal-prox').onclick = function () { mudaMes(1); };

  // ───────── pesquisa ─────────
  function renderFiltros() {
    var sa = $('p-ap'), atual = sa.value;
    sa.innerHTML = '<option value="">Todos</option>' + D.aparelhos.map(function (a) { return '<option value="' + a.id + '">' + a.icone + ' ' + esc(a.nome) + '</option>'; }).join('');
    if (atual && aparelho(atual)) sa.value = atual;
    opcoesMedidores($('p-med'), '<option value="">Todos</option>');
  }
  /* Modo da Pesquisa: com marca de ciclo, abre no CICLO ATUAL; datas preenchidas mandam. */
  var pModo = null;
  function modoPesquisa() {
    if ($('p-ini').value || $('p-fim').value) return 'datas';
    if (pModo === 'tudo' || !temCiclo()) return 'tudo';
    return 'ciclo';
  }
  function filtroAtual() { var f = { ini: $('p-ini').value, fim: $('p-fim').value, ap: $('p-ap').value, md: $('p-med').value }; if (modoPesquisa() === 'ciclo') f.ciclo = true; return f; }
  $('p-modo').addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    pModo = c.dataset.modo; $('p-ini').value = $('p-fim').value = ''; pesquisar();
  });
  function textoCiclo(md) {
    var ms = D.medidores.filter(function (m) { return !md || m.id === md; }), ts = ms.map(function (m) { return inicioCiclo(m.id); }).filter(Boolean);
    if (!ts.length) return 'sem marca de ciclo';
    return ts.length === 1 || ts.every(function (t) { return t === ts[0]; }) ? 'desde ' + dt(ts[0]) : 'desde a marca de ciclo de cada medidor';
  }
  function pesquisar() {
    var f = filtroAtual(), ini = f.ini, fim = f.fim, ap = f.ap, md = f.md;
    if (ini && fim && ini > fim) { toast('DATA INICIAL APÓS A FINAL'); return; }
    renderRelatorio(f);
    var modo = modoPesquisa();
    document.querySelectorAll('#p-modo .chip').forEach(function (c) { var on = c.dataset.modo === modo; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); });
    $('p-modo').hidden = !temCiclo();
    var noPeriodo = function (x) { var k = diaKey(x.ts); return (!ini || k >= ini) && (!fim || k <= fim); };
    var L = ord(D.leituras.filter(function (l) { return noPeriodo(l) && (!md || l.medidorId === md) && (!f.ciclo || noCiclo(l.medidorId, l.ts)); })).reverse();
    var U = ord(D.usos.filter(function (u) { return noPeriodo(u) && (!ap || u.aparelhoId === ap) && (!md || medDoUso(u) === md) && (!f.ciclo || noCiclo(medDoUso(u), u.ts)); })).reverse();
    var tot = U.reduce(function (s, u) { return s + kwhUso(u); }, 0);
    $('p-filtro').textContent = 'Mostrando: ' + (modo === 'ciclo' ? 'ciclo atual (' + textoCiclo(md) + ') → hoje' : (ini ? dataBr(ini) : 'início') + ' → ' + (fim ? dataBr(fim) : 'hoje')) +
      (ap && aparelho(ap) ? ' · ' + aparelho(ap).nome : '') + (md ? ' · ' + nomeMed(md) : '');
    $('p-res').innerHTML = '<h2 id="p-leituras">⚡ LEITURAS (' + L.length + ')</h2>' + (L.length ? '<div class="rolagem"><table class="tabela"><thead><tr><th>DATA/HORA</th><th>MEDIDOR</th><th class="n">KWH</th><th></th></tr></thead><tbody>' +
        L.map(function (l) { return '<tr><td class="num">' + dt(l.ts) + badgesLeitura(l) + obsLeitura(l) + '</td><td>' + esc(nomeMed(l.medidorId)) + '</td><td class="n">' + nf(l.kwh, 1) + '</td><td class="n">' + acoesLeitura(l) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="vazio">Nenhuma leitura.</p>') +
      '<h2 style="margin-top:18px">📋 USOS (' + U.length + ')</h2>' + (U.length ? '<div class="rolagem"><table class="tabela larga"><thead><tr><th>DATA/HORA</th><th>APARELHO</th><th>POTÊNCIA</th><th class="n">TEMPO</th><th class="n">KWH</th><th class="n">CUSTO</th><th></th></tr></thead><tbody>' +
        U.map(function (u) {
          var k = kwhUso(u);
          return '<tr><td class="num">' + dt(u.ts) + (u.inicio ? '<br><span class="dim">desde ' + hora(u.inicio) + '</span>' : '') + '</td><td>' + u.icone + ' ' + esc(u.nome) + '</td><td>' + esc(potTxt(u)) + '</td><td class="n">' + fmtDur(u.minutos) +
            '</td><td class="n">' + nf(k, 3) + '</td><td class="n">' + brl(custo(k)) + '</td><td class="n"><button type="button" class="x" data-del-u="' + u.id + '" aria-label="Excluir uso">✕</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="vazio">Nenhum uso.</p>') +
      '<div class="total-box"><span>Total dos usos no período</span><b>' + kwh(tot) + ' · ' + brl(custo(tot)) + '</b></div>';
  }
  function primeiroDia() { var L = ord(D.leituras); return L.length ? diaKey(L[0].ts) : diaKey(new Date()); }
  function dataBr(k) { var p = k.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  $('f-pesq').onsubmit = function (e) { e.preventDefault(); pesquisar(); };
  function limparFiltros() { $('p-ini').value = $('p-fim').value = ''; $('p-ap').value = ''; $('p-med').value = ''; pModo = null; }
  $('p-limpar').onclick = function () { limparFiltros(); pesquisar(); };
  // atalhos do Início para a Pesquisa
  function rolarPara(id) { setTimeout(function () { var el = $(id); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -110); } }, 30); }
  $('l-ver-todas').onclick = function () {
    limparFiltros(); var h = diaKey(new Date()); $('p-ini').value = h; $('p-fim').value = h;
    if (D.medidores.length > 1 && $('l-med').value) $('p-med').value = $('l-med').value;
    irPara('pesquisa'); rolarPara('p-leituras');
  };
  $('ult-int-ver').onclick = function () { limparFiltros(); irPara('pesquisa'); rolarPara('card-dias'); };

  // ───────── atalho dos vilões no Início ─────────
  var VIL_KEY = 've_viloes_periodo', VIL_ROT = { hoje: 'hoje', '7': 'nos últimos 7 dias', '30': 'nos últimos 30 dias', tudo: 'em todo o histórico' };
  var vilPer = '30';
  try { var vp = localStorage.getItem(VIL_KEY); if (VIL_ROT[vp]) vilPer = vp; } catch (er) {}
  function vilInicioData() { // 1º dia do período (inclusive), ou '' para tudo
    if (vilPer === 'tudo') return '';
    var d = new Date(); if (vilPer !== 'hoje') d.setDate(d.getDate() - (Number(vilPer) - 1));
    return diaKey(d);
  }
  function renderVilInicio() {
    document.querySelectorAll('#vil-ini .chip').forEach(function (c) { var on = c.dataset.per === vilPer; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); });
    var R = calcular({ ini: vilInicioData() }), top = R.ranking.slice(0, 3), max = top.length ? top[0].kwh : 0;
    if (!top.length) {
      $('vil-corpo').innerHTML = '<p class="vazio">Nenhum uso registrado ' + VIL_ROT[vilPer] + '.</p>';
      $('vil-ver').hidden = true; return;
    }
    $('vil-ver').hidden = false;
    var resto = R.ranking.slice(3), kResto = resto.reduce(function (s2, r) { return s2 + r.kwh; }, 0);
    $('vil-corpo').innerHTML = top.map(function (r, i) {
      var pct = R.usosTotalKwh ? r.kwh / R.usosTotalKwh * 100 : 0;
      var cor = i === 0 ? 'var(--vermelho)' : 'var(--amarelo)';
      return '<div class="rank"><div class="top"><span>' + (i + 1) + '. ' + r.icone + ' ' + esc(r.nome) + '</span>' +
        '<span class="num">' + brl(custo(r.kwh)) + ' · ' + nf(pct, 0) + '%</span></div>' +
        '<div class="barra"><i style="width:' + (max ? r.kwh / max * 100 : 0).toFixed(1) + '%;--c:' + cor + '"></i></div></div>';
    }).join('') +
      '<p class="vil-resumo num">' + kwh(R.usosTotalKwh) + ' · ' + brl(custo(R.usosTotalKwh)) + ' nos aparelhos (usos + sempre ligados) ' + VIL_ROT[vilPer] +
      (resto.length ? ' · +' + resto.length + ' aparelho' + (resto.length === 1 ? '' : 's') + ' (' + nf(R.usosTotalKwh ? kResto / R.usosTotalKwh * 100 : 0, 0) + '%)' : '') + '</p>';
  }
  $('vil-ini').addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    vilPer = c.dataset.per; try { localStorage.setItem(VIL_KEY, vilPer); } catch (er) {}
    renderVilInicio();
  });
  $('vil-ver').onclick = function () {
    limparFiltros(); var ini = vilInicioData(); if (ini) $('p-ini').value = ini;
    irPara('pesquisa'); rolarPara('card-rank');
  };

  // ───────── navegação ─────────
  var ABAS = ['inicio', 'medidor', 'aparelhos', 'calendario', 'pesquisa', 'config'];
  var abaAtual = 'inicio';
  function irPara(aba) {
    if (ABAS.indexOf(aba) < 0) aba = 'inicio';
    if (aba === 'medidor' && abaAtual !== 'medidor') aplicarAtalhoPeriodo('atual');   // o Resumo do Período abre sempre no ciclo atual
    abaAtual = aba;
    document.querySelectorAll('nav button').forEach(function (x) { x.classList.toggle('on', x.dataset.aba === aba); x.setAttribute('aria-current', x.dataset.aba === aba ? 'page' : 'false'); });
    document.querySelectorAll('.aba').forEach(function (s) { s.classList.toggle('on', s.id === 'aba-' + aba); });
    if (aba === 'calendario') renderCalendario();
    if (aba === 'pesquisa') pesquisar();
    try { sessionStorage.setItem('ve_aba', aba); } catch (er) {}
    fecharMenuLateral();
    window.scrollTo(0, 0);
  }
  $('nav').addEventListener('click', function (e) { var b = e.target.closest('button[data-aba]'); if (b) irPara(b.dataset.aba); });

  // ───────── posição do menu: inferior (padrão) ou lateral (gaveta pela direita) ─────────
  var NAV_KEY = 've_nav_posicao', navTipo = 'inferior', menuAberto = false;
  function aplicarNavegacao(tipo) {
    navTipo = tipo === 'lateral' ? 'lateral' : 'inferior';
    document.body.classList.toggle('nav-lateral', navTipo === 'lateral');
    $('btn-hamb').hidden = navTipo !== 'lateral';
    if (navTipo !== 'lateral') fecharMenuLateral();
    $('nav').setAttribute('aria-hidden', navTipo === 'lateral' && !menuAberto ? 'true' : 'false');
    document.querySelectorAll('.nav-op').forEach(function (b) { var on = b.dataset.nav === navTipo; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  }
  function abrirMenuLateral() {
    if (navTipo !== 'lateral' || document.body.classList.contains('onb-on')) return;
    menuAberto = true; document.body.classList.add('menu-aberto');
    $('btn-hamb').setAttribute('aria-expanded', 'true'); $('btn-hamb').setAttribute('aria-label', 'Fechar menu');
    $('nav').setAttribute('aria-hidden', 'false');
    var on = $('nav').querySelector('button.on'); if (on) setTimeout(function () { on.focus({ preventScroll: true }); }, 260);
  }
  function fecharMenuLateral() {
    if (!menuAberto) return;
    menuAberto = false; document.body.classList.remove('menu-aberto');
    $('btn-hamb').setAttribute('aria-expanded', 'false'); $('btn-hamb').setAttribute('aria-label', 'Abrir menu');
    if (navTipo === 'lateral') $('nav').setAttribute('aria-hidden', 'true');
  }
  $('btn-hamb').onclick = function () { if (menuAberto) fecharMenuLateral(); else abrirMenuLateral(); };
  $('menuOverlay').onclick = fecharMenuLateral;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharMenuLateral(); });
  document.querySelectorAll('.nav-op').forEach(function (b) {
    b.onclick = function () {
      try { localStorage.setItem(NAV_KEY, b.dataset.nav); } catch (er) {}
      aplicarNavegacao(b.dataset.nav);
      toast(b.dataset.nav === 'lateral' ? 'MENU LATERAL — TOQUE ☰ OU ARRASTE DA BORDA' : 'MENU INFERIOR ✓');
    };
  });
  // swipe: da borda direita para a esquerda abre; para a direita com o menu aberto fecha
  var toque = null;
  document.addEventListener('touchstart', function (e) {
    if (navTipo !== 'lateral' || e.touches.length !== 1) { toque = null; return; }
    toque = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!toque) return;
    var dx = toque.x - e.changedTouches[0].clientX, dy = Math.abs(toque.y - e.changedTouches[0].clientY);
    var horizontal = dy < 50 && Math.abs(dx) > dy;
    if (horizontal && dx > 60 && !menuAberto && toque.x > window.innerWidth - 40) abrirMenuLateral();
    else if (horizontal && dx < -60 && menuAberto) fecharMenuLateral();
    toque = null;
  }, { passive: true });

  /* Relatório da CONTA ATUAL (ciclo) para o PDF do HUB (/pdf/relatorio.js) — v2.28, pedido do dono: por ciclo, não por
   * mês do calendário. Mesmos números da tela (ciclosDe/infoCiclo). Sem marca de ciclo: cai no mês, com aviso. */
  window.vigiaRelatorio = function () {
    var hoje = new Date(), fimK = diaKey(hoje), porCiclo = temCiclo(), multi = D.medidores.length > 1, secoes = [], iniK = null;
    var d8 = function (ts) { return dt(ts).slice(0, 8); }, lt = function (l) { return nf(l.kwh, 1) + ' kWh em ' + dt(l.ts); };
    if (porCiclo) {
      D.medidores.forEach(function (m) {
        var cs = ciclosDe(m), nome = multi ? ' · ' + m.nome : '', k = cicloDe(m.id);
        if (k && (!iniK || diaKey(k) < iniK)) iniK = diaKey(k);
        if (!cs.length) { secoes.push({ titulo: 'Conta atual' + nome, texto: 'Este medidor não tem leitura marcada como início de ciclo.' }); return; }
        cs.slice(0, 2).forEach(function (c, n) {
          var ic = infoCiclo(m, c), itens = [['Período', d8(c.a.ts) + ' a ' + (c.fechado ? d8(c.fim.ts) : 'hoje') + ' (' + nf(c.dias, c.dias < 10 ? 1 : 0) + ' dias)'],
            ['Leitura inicial', lt(c.a)], [c.fechado ? 'Leitura final' : 'Última leitura', lt(c.fim)]];
          if (c.kwh < 0) itens.push(['Consumo', 'negativo: troca de medidor ou leitura errada']);
          else {
            itens.push(['Consumo', kwh(c.kwh), true]);
            if (c.dias >= 0.5) itens.push(['Média diária', kwh(c.kwh / c.dias) + '/dia']);
            itens.push([c.fechado ? 'Custo estimado' : 'Conta até agora (com impostos e iluminação pública)', brl(calcularCusto(c.kwh, null, ic.bc)), true]);
            if (ic.proj !== null) itens.push(['Projeção da conta (' + (ic.px ? 'até ' + dataBr(ic.px) : '30 dias') + ')', kwh(ic.proj) + ' · ' + brl(calcularCusto(ic.proj, null, ic.bc))]);
          }
          if (ic.px) itens.push(['Próxima leitura d' + aDist(m.id), dataBr(ic.px)]);
          var real = c.fechado && contas().find(function (x) { return x.medidorId === m.id && x.ini === diaKey(c.a.ts) && x.fim === diaKey(c.fim.ts) && x.total; });
          if (real) itens.push(['Conta recebida', nf(real.kwh, 0) + ' kWh · ' + brl(real.total), true]);
          itens.push(['Bandeira tarifária', ic.bc.label]);
          secoes.push({ titulo: (n ? 'Conta anterior' : 'Conta atual') + nome, itens: itens });
        });
      });
    } else {
      iniK = diaKey(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
      var r = consumoPeriodo(iniK, fimK, '');
      secoes.push({ titulo: 'Resumo do mês', itens: (r.valido ? [['Consumo medido no mês (até hoje)', kwh(r.kwh), true], ['Média diária', kwh(r.media) + '/dia'],
        ['Custo estimado até hoje', brl(custo(r.kwh)), true], ['Conta de 30 dias neste ritmo (estimativa)', brl(calcularCusto(r.media * 30))]]
        : [['Consumo do mês', 'leituras insuficientes neste mês']]).concat([['Bandeira tarifária', obterNomeBandeira().replace(/^Bandeira /, '')]]) });
    }
    var rot = porCiclo ? 'nesta conta' : 'neste mês', R = calcular(porCiclo ? { ciclo: true } : { ini: iniK }), dias = [];
    for (var d0 = new Date(iniK + 'T12:00:00'); diaKey(d0) <= fimK; d0.setDate(d0.getDate() + 1)) {
      var kd = diaKey(d0), cd = consumoPeriodo(kd, kd, '', porCiclo);
      if (cd.valido) dias.push([DIAS[d0.getDay()] + ' ' + dataBr(kd).slice(0, 5), nf(cd.kwh, 2), brl(custo(cd.kwh)), cd.cobertoDias < 0.99 ? 'parcial' : '']);
    }
    var L = ord(D.leituras.filter(function (l) { return porCiclo ? medidor(l.medidorId) && noCiclo(l.medidorId, l.ts) : diaKey(l.ts) >= iniK; }));
    return {
      app: 'Vigia Energy', cor: '#00e5ff', titulo: porCiclo ? 'Relatório da conta de luz' : 'Relatório do mês',
      periodo: porCiclo ? 'Conta atual: ' + dataBr(iniK) + ' a ' + dataBr(fimK) : MESES[hoje.getMonth()] + ' de ' + hoje.getFullYear(),
      aviso: porCiclo ? '' : 'Nenhuma leitura está marcada como início de ciclo: esta parte saiu pelo mês do calendário, e não pela conta de luz.',
      secoes: secoes.concat([
        { titulo: 'Consumo por dia', tabela: { cols: ['Dia', 'kWh', 'Custo', ''], larg: [48, 40, 48, 46], alin: ['', 'd', 'd', ''],
          linhas: dias, vazio: 'Leituras insuficientes para calcular o consumo de cada dia.' } },
        { titulo: 'Aparelhos que mais gastaram', tabela: { cols: ['Aparelho', 'kWh', 'Custo', '% dos usos'], larg: [88, 28, 38, 28], alin: ['', 'd', 'd', 'd'],
          linhas: R.ranking.slice(0, 10).map(function (x) { return [x.nome, nf(x.kwh, 2), brl(custo(x.kwh)), nf(R.usosTotalKwh ? x.kwh / R.usosTotalKwh * 100 : 0, 0) + '%']; }),
          vazio: 'Nenhum uso de aparelho registrado ' + rot + '.' } },
        { titulo: porCiclo ? 'Leituras da conta atual' : 'Leituras do mês', tabela: { cols: ['Data', 'Medidor', 'Leitura'], larg: [48, 86, 48], alin: ['', '', 'd'],
          linhas: L.map(function (l) { return [dt(l.ts), nomeMed(l.medidorId), nf(l.kwh, 1) + ' kWh']; }), vazio: 'Nenhuma leitura ' + rot + '.' } },
        { titulo: 'Sobre os valores', texto: 'Estimativas pela tarifa configurada no Vigia Energy (' + (D.tarifaCfg.distribuidora || '') + '), com o consumo rateado entre as leituras. ' +
          'O custo por dia e por aparelho não inclui a iluminação pública, que é fixa e entra só no total da conta. Não substituem a conta da distribuidora.' }
      ])
    };
  };

  function exportarPdf() {
    atualizaTarifa(); pesquisar(); renderCalendario();
    $('print-cab').textContent = 'Gerado em ' + dt(new Date().toISOString()) + ' · ' + $('p-filtro').textContent + ' · ' + D.tarifaCfg.distribuidora + ' · bandeira ' + (D.tarifaCfg.bandeiras[D.tarifaCfg.bandeira] || {}).label + ' · tarifa média ' + nf(TAR.efetiva, 4) + ' R$/kWh · v' + VERSAO + ' · ' + sessao.email;
    window.print();
  }
  $('c-pdf').onclick = exportarPdf;
  async function sair() {
    try { await comTempo(empurrar(), 5000); } catch (e) {}
    await VigiaAuth.sair(); location.href = '/hub/';   // porta de entrada única
  }
  $('c-sair').onclick = sair;

  // ───────── formulários ─────────
  $('l-med').onchange = function () { atualizaPrevLeitura(); renderProxInicio(); };
  $('f-leitura').onsubmit = function (e) {
    e.preventDefault();
    var mid = medLeituraAtual();
    if (!mid) return toast('ESCOLHA O MEDIDOR');
    lancarLeitura(mid, false);
  };
  function lancarLeitura(mid, forcar) {
    var v = numero($('l-kwh').value), ts = lTsTocado ? lerTs($('l-ts')) : new Date().toISOString();
    var r = validarLeitura(v, ts, mid);
    if (!r.ok && !(forcar && r.podeForcar)) { mostrarErroLeitura('l', r); return; }
    mostrarErroLeitura('l', null);
    var obs = $('l-obs').value.trim();
    if (forcar && !r.ok && !obs) obs = OBS_FORCADA;
    var l = { id: novoId(), ts: ts, kwh: v, medidorId: mid, criadoEm: new Date().toISOString() };
    if (obs) l.obs = obs;
    if ($('l-ciclo').checked) l.inicioCiclo = true;
    if (precisaFimCiclo(mid, ts)) { abrirFimCiclo(l, r); return; }   // chegou o dia da leitura da distribuidora
    gravarLeituraNova(l, r);
  }
  function limparFormLeitura() { $('l-kwh').value = ''; $('l-obs').value = ''; $('l-ciclo').checked = false; lTsTocado = false; atualizaTsLeitura(); }
  /* depois(): ajustes finais antes de salvar (ex.: a data da próxima leitura informada no fim do ciclo) */
  function gravarLeituraNova(l, r, msg, depois) {
    if (!D.leituras.some(function (x) { return x.id === l.id; })) D.leituras.push(l);
    if (l.inicioCiclo) aoMarcarCiclo(l);
    if (depois) depois();
    salvar(); limparFormLeitura();
    var dl = deltaLeitura(l);
    render(); toast(msg || (r && r.aviso ? r.aviso.toUpperCase() : (ehRetro(l) ? 'LEITURA RETROATIVA REGISTRADA ✓' : 'LEITURA REGISTRADA ✓') +
      (dl && dl.kwh >= 0 ? ' · +' + kwh(dl.kwh).toUpperCase() + ' EM ' + fmtHM(dl.horas).toUpperCase() : '') +
      (l.inicioCiclo && inicioCiclo(l.medidorId) === l.ts ? ' · NOVO CICLO DESDE ' + dt(l.ts).slice(0, 8) : '')));
  }

  /* ───────── próxima leitura da distribuidora (fim do ciclo atual) ─────────
   * D.tarifaCfg.proxLeitura = { medidorId: 'AAAA-MM-DD' } (viaja com a tarifa para a nuvem).
   * Leitura lançada NESSE dia ou depois pertence ao novo ciclo: o app pergunta se a distribuidora já leu e qual
   * foi a leitura dela (a que vem na conta), cria essa leitura como início do novo ciclo e pede a data seguinte. */
  function somaDias(k, n) { var p = k.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n, 12); return diaKey(d); }
  function difDias(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  function proxLeitura(mid) { var p = D.tarifaCfg.proxLeitura; return (p && mid && p[mid]) || ''; }
  function definirProx(mid, k) {
    if (!D.tarifaCfg.proxLeitura || typeof D.tarifaCfg.proxLeitura !== 'object') D.tarifaCfg.proxLeitura = {};
    if (k) D.tarifaCfg.proxLeitura[mid] = k; else delete D.tarifaCfg.proxLeitura[mid];
  }
  /* A data já foi "usada": existe marca de ciclo a partir de 10 dias antes dela (a distribuidora pode ler antes). */
  function proxFechada(mid) { var p = proxLeitura(mid), ic = inicioCiclo(mid); return !!(p && ic && diaKey(ic) >= somaDias(p, -10)); }
  function precisaFimCiclo(mid, ts) { var p = proxLeitura(mid); return !!p && diaKey(ts) >= p && !proxFechada(mid); }
  /* Marca nova de ciclo perto da data prevista = esse ciclo fechou: a data deixa de valer (o app pede a próxima). */
  function aoMarcarCiclo(l) {
    pModo = null;   // a Pesquisa volta a abrir no ciclo atual
    var p = proxLeitura(l.medidorId);
    if (p && inicioCiclo(l.medidorId) === l.ts && diaKey(l.ts) >= somaDias(p, -10)) definirProx(l.medidorId, '');
  }
  function nomeDist(mid) { var m = medidor(mid), d = m && m.distribuidora; return d && d !== 'Outra' ? d : 'distribuidora'; }
  function aDist(mid) { return 'a ' + nomeDist(mid); }

  var FIM = null;   // { l: leitura sua ainda não gravada, r: validação }
  function mfPasso(n) { ['mf-p1', 'mf-p2', 'mf-p3'].forEach(function (id, i) { $(id).hidden = i + 1 !== n; }); $('mf-erro').hidden = $('mf-erro3').hidden = true; }
  function abrirFimCiclo(l, r) {
    FIM = { l: l, r: r };
    var mid = l.medidorId, p = proxLeitura(mid), dia = diaKey(l.ts), D1 = aDist(mid);
    $('mf-tit').textContent = '🔄 FIM DO CICLO' + (D.medidores.length > 1 ? ' · ' + nomeMed(mid) : '');
    $('mf-txt').innerHTML = dia === p
      ? 'Hoje (' + dataBr(p) + ') é o dia previsto da leitura d' + D1 + ': é o <b>fim do ciclo atual</b>.'
      : 'A leitura d' + D1 + ' estava prevista para <b>' + dataBr(p) + '</b> (fim do ciclo atual). Esta sua leitura é de ' + dataBr(dia) + ', depois dessa data.';
    $('mf-perg').textContent = D1.charAt(0).toUpperCase() + D1.slice(1) + ' já leu o medidor?';
    $('mf-sim').textContent = '✓ SIM, ' + aDist(mid).toUpperCase() + ' JÁ LEU';
    $('mf-kwh-rot').textContent = 'Leitura final que consta na conta d' + D1 + ' (kWh)';
    $('mf-kwh').value = ''; $('mf-data').value = p <= dia ? p : dia; $('mf-data').max = dia;
    $('mf-prox').value = ''; $('mf-prox').min = somaDias(dia, 1);
    $('mf-adiar').value = somaDias(dia, 1); $('mf-adiar').min = somaDias(dia, 1);
    $('mf-prev').textContent = '';
    mfPasso(1); $('modal-fim').hidden = false;
  }
  function fecharFimCiclo() { FIM = null; $('modal-fim').hidden = true; }
  function mfErro(id, t) { $(id).textContent = '⚠ ' + t; $(id).hidden = false; }
  $('mf-sim').onclick = function () { mfPasso(2); setTimeout(function () { $('mf-kwh').focus(); }, 50); };
  $('mf-nao').onclick = function () { mfPasso(3); };
  $('mf-cancelar').onclick = fecharFimCiclo;
  function mfPrevia() {
    if (!FIM) return;
    var k = numero($('mf-kwh').value), ic = inicioCiclo(FIM.l.medidorId), a = ic && D.leituras.find(function (x) { return x.medidorId === FIM.l.medidorId && x.ts === ic; });
    var m = medidor(FIM.l.medidorId), mult = m ? m.mult || 1 : 1;
    $('mf-prev').textContent = !(k >= 0) ? '' : (a && k >= a.kwh ? 'Ciclo que fecha: ' + dataBr(diaKey(a.ts)) + ' → ' + dataBr($('mf-data').value || diaKey(FIM.l.ts)) + ' · ' + kwh((k - a.kwh) * mult) + '. ' : '') +
      (k <= FIM.l.kwh ? 'Sua leitura (' + nf(FIM.l.kwh, 1) + ') já fica no novo ciclo: +' + kwh((FIM.l.kwh - k) * mult) + ' desde a leitura d' + aDist(FIM.l.medidorId) + '.' : '');
  }
  ['mf-kwh', 'mf-data'].forEach(function (id) { $(id).addEventListener('input', mfPrevia); $(id).addEventListener('change', mfPrevia); });
  $('mf-ok').onclick = function () {
    if (!FIM) return;
    var l = FIM.l, mid = l.medidorId, k = numero($('mf-kwh').value), dia = $('mf-data').value, diaL = diaKey(l.ts);
    if (!(k >= 0)) return mfErro('mf-erro', 'Informe a leitura que consta na conta (kWh).');
    if (!dia || dia > diaL) return mfErro('mf-erro', 'A data da leitura d' + aDist(mid) + ' deve ser até ' + dataBr(diaL) + ' (o dia da sua leitura).');
    var ic0 = inicioCiclo(mid), a = ic0 && D.leituras.find(function (x) { return x.medidorId === mid && x.ts === ic0; });
    if (a && dia <= diaKey(a.ts)) return mfErro('mf-erro', 'A data deve ser depois do início do ciclo atual (' + dt(a.ts).slice(0, 8) + ').');
    if (k > l.kwh && dia < diaL) return mfErro('mf-erro', 'A leitura d' + aDist(mid) + ' (' + nf(k, 1) + ') é maior que a sua de ' + dataBr(diaL) + ' (' + nf(l.kwh, 1) + '), que é depois. Confira o número.');
    var prox = $('mf-prox').value;
    if (prox && prox <= diaL) return mfErro('mf-erro', 'A próxima leitura deve ser depois de ' + dataBr(diaL) + '.');
    // grava a sua leitura e encaixa a da distribuidora entre as suas, no dia informado
    delete l.inicioCiclo;   // quem abre o novo ciclo é a leitura da distribuidora
    D.leituras.push(l);
    var padrao = new Date(dia + 'T12:00:00').toISOString();
    var ts = encaixar(mid, dia, k, padrao), v = validarLeitura(k, ts, mid);
    if (!v.ok) { D.leituras.pop(); return mfErro('mf-erro', v.erro); }
    var b = leituraDaConta(mid, ts, k);
    if (a && a.conta) {   // ciclo fechado entre duas leituras da distribuidora: guarda como conta (sem o total, que ainda não chegou)
      var m = medidor(mid), lista = contas().filter(function (x) { return !(x.medidorId === mid && x.fim === dia); });
      lista.push({ id: novoId(), medidorId: mid, ini: diaKey(a.ts), fim: dia, kwhIni: a.kwh, kwhFim: k, kwh: (k - a.kwh) * (m ? m.mult || 1 : 1),
        dias: difDias(diaKey(a.ts), dia), total: null, criadaEm: new Date().toISOString(), origem: 'fim-ciclo' });
      D.tarifaCfg.contas = lista.sort(function (x, y) { return x.fim < y.fim ? -1 : 1; }).slice(-24);
    }
    pModo = null; fecharFimCiclo();
    gravarLeituraNova(l, null, 'CICLO FECHADO ✓ · NOVO CICLO DESDE ' + dataBr(dia) + (prox ? ' · PRÓXIMA LEITURA ' + dataBr(prox) : ''),
      function () { definirProx(mid, prox); });
  };
  $('mf-sem-num').onclick = function () {
    if (!FIM) return;
    var l = FIM.l, prox = $('mf-prox').value;
    if (prox && prox <= diaKey(l.ts)) return mfErro('mf-erro', 'A próxima leitura deve ser depois de ' + dataBr(diaKey(l.ts)) + '.');
    l.inicioCiclo = true; fecharFimCiclo();
    gravarLeituraNova(l, null, 'NOVO CICLO DESDE ' + dt(l.ts).slice(0, 8) + ' (SUA LEITURA) ✓', function () { definirProx(l.medidorId, prox); });
  };
  $('mf-ok3').onclick = function () {
    if (!FIM) return;
    var l = FIM.l, r = FIM.r, nd = $('mf-adiar').value, diaL = diaKey(l.ts);
    if (!nd || nd <= diaL) return mfErro('mf-erro3', 'A nova data precisa ser depois de ' + dataBr(diaL) + ' (o dia desta leitura).');
    fecharFimCiclo();
    gravarLeituraNova(l, r, 'LEITURA REGISTRADA NO CICLO ATUAL ✓ · LEITURA D' + aDist(l.medidorId).toUpperCase() + ' AGORA EM ' + dataBr(nd), function () { definirProx(l.medidorId, nd); });
  };
  $('modal-fim').addEventListener('click', function (e) { if (e.target.id === 'modal-fim') fecharFimCiclo(); });

  /* Início: lembrete da próxima leitura, logo abaixo da marca de ciclo */
  function renderProxInicio() {
    var mid = medLeituraAtual(), el = $('l-prox');
    if (!mid || !D.leituras.some(function (x) { return x.medidorId === mid; })) { el.hidden = true; return; }
    var p = proxFechada(mid) ? '' : proxLeitura(mid), hojeK = diaKey(new Date()), d1 = aDist(mid);
    el.hidden = false; el.classList.toggle('atencao', !!p && p <= hojeK);
    if (!p) { el.innerHTML = '📅 Quando é a próxima leitura d' + d1 + '? <button type="button" class="link" id="l-prox-def">Informar a data (vem na conta) →</button>'; return; }
    var f = difDias(hojeK, p);
    el.innerHTML = f > 0 ? '📅 Próxima leitura d' + d1 + ': <b class="num">' + dataBr(p) + '</b> (falta' + (f === 1 ? '' : 'm') + ' ' + f + ' dia' + (f === 1 ? '' : 's') + ') — fim do ciclo atual. <button type="button" class="link" id="l-prox-def">alterar</button>'
      : f === 0 ? '📅 Hoje é o dia da leitura d' + d1 + '. Ao registrar, o app pergunta se ' + d1 + ' já leu e qual foi a leitura dela.'
      : '⚠ A leitura d' + d1 + ' estava prevista para ' + dataBr(p) + '. Registre uma leitura para fechar o ciclo. <button type="button" class="link" id="l-prox-def">alterar a data</button>';
  }
  document.body.addEventListener('click', function (e) {
    if (!e.target.closest('#l-prox-def')) return;
    irPara('medidor');
    setTimeout(function () { var i = document.querySelector('#prox-leit input[data-prox-med="' + medLeituraAtual() + '"]') || document.querySelector('#prox-leit input'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 60);
  });
  /* Medidor → Ciclos: a data da próxima leitura de cada medidor */
  function renderProxLeitura() {
    var box = $('prox-leit'); if (box.contains(document.activeElement)) return;
    var multi = D.medidores.length > 1;
    box.innerHTML = D.medidores.map(function (m) {
      var p = proxFechada(m.id) ? '' : proxLeitura(m.id);
      return '<div class="prox-box"><label for="pl-' + m.id + '">📅 Próxima leitura d' + aDist(m.id) + ' (fim do ciclo atual)' + (multi ? ' · ' + esc(m.nome) : '') + '</label>' +
        '<div class="linha"><input type="date" id="pl-' + m.id + '" data-prox-med="' + m.id + '" value="' + p + '">' +
        '<button type="button" class="btn mini amarelo" data-prox-limpar="' + m.id + '" style="flex:0 0 auto"' + (p ? '' : ' hidden') + '>LIMPAR</button></div>' +
        '<p class="dim" style="font-size:12px;margin-top:6px">Está na conta ("Próxima leitura"). Leitura registrada nesse dia ou depois é do novo ciclo: o app pergunta se ' + aDist(m.id) + ' já leu e qual foi a leitura da conta.</p></div>';
    }).join('');
  }
  $('prox-leit').addEventListener('change', function (e) {
    var mid = e.target.dataset.proxMed; if (!mid) return;
    var v = e.target.value, ic = inicioCiclo(mid);
    if (v && ic && v <= diaKey(ic)) { toast('A DATA DEVE SER DEPOIS DO INÍCIO DO CICLO ATUAL (' + dt(ic).slice(0, 8) + ')'); e.target.value = proxLeitura(mid); return; }
    definirProx(mid, v); salvar(); e.target.blur(); render();
    toast(v ? 'PRÓXIMA LEITURA: ' + dataBr(v) + ' ✓' : 'DATA APAGADA');
  });
  $('prox-leit').addEventListener('click', function (e) {
    var b = e.target.closest('[data-prox-limpar]'); if (!b) return;
    definirProx(b.dataset.proxLimpar, ''); salvar(); render(); toast('DATA APAGADA');
  });
  $('l-forcar').onclick = function () { var mid = medLeituraAtual(); if (mid) lancarLeitura(mid, true); };
  $('l-kwh').addEventListener('input', function () { mostrarErroLeitura('l', null); });

  // ── edição de leitura (modal)
  var editL = null;
  function abrirEdicao(id) {
    var l = D.leituras.find(function (x) { return x.id === id; }); if (!l) return;
    editL = l.id;
    $('ml-kwh').value = nf(l.kwh, 1).replace(/\./g, '');
    var d = new Date(l.ts); $('ml-ts').value = $('ml-ts').dataset.orig = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    $('ml-obs').value = l.obs || ''; $('ml-ciclo').checked = !!l.inicioCiclo;
    $('ml-info').textContent = nomeMed(l.medidorId) + (l.criadoEm ? ' · lançada em ' + dt(l.criadoEm) : '');
    mostrarErroLeitura('ml', null);
    $('modal-leitura').hidden = false; setTimeout(function () { $('ml-kwh').focus(); }, 50);
  }
  function fecharEdicao() { editL = null; $('modal-leitura').hidden = true; }
  function salvarEdicao(forcar) {
    var l = D.leituras.find(function (x) { return x.id === editL; }); if (!l) return fecharEdicao();
    // o campo não tem segundos: se a data não foi mexida, mantém o horário exato original
    // (senão 12:40:37 viraria 12:40:00 e poderia trocar de ordem com outra leitura do mesmo minuto)
    var v = numero($('ml-kwh').value), ts = $('ml-ts').value === $('ml-ts').dataset.orig ? l.ts : lerTs($('ml-ts'));
    // só observação/ciclo mudaram: não revalida o valor (uma leitura já forçada não pede de novo)
    var r = v === l.kwh && ts === l.ts ? { ok: true } : validarLeitura(v, ts, l.medidorId, l.id);
    if (!r.ok && !(forcar && r.podeForcar)) { mostrarErroLeitura('ml', r); return; }
    var obs = $('ml-obs').value.trim(); if (forcar && !r.ok && !obs) obs = OBS_FORCADA;
    var mudou = v !== l.kwh || ts !== l.ts || obs !== (l.obs || '') || $('ml-ciclo').checked !== !!l.inicioCiclo;
    if (!mudou) return fecharEdicao();
    if (!l.criadoEm) l.criadoEm = l.ts; // leitura antiga: a referência do "retroativa" é a data original
    l.kwh = v; l.ts = ts;
    if (obs) l.obs = obs; else delete l.obs;
    var cicloMudou = $('ml-ciclo').checked !== !!l.inicioCiclo || (l.inicioCiclo && ts !== l.ts);
    if ($('ml-ciclo').checked) l.inicioCiclo = true; else delete l.inicioCiclo;
    l.editada = true; l.editadaEm = new Date().toISOString();
    if (cicloMudou) { pModo = null; if (l.inicioCiclo) aoMarcarCiclo(l); }
    var ic = inicioCiclo(l.medidorId);
    salvar(); fecharEdicao(); render();
    toast(r.aviso ? r.aviso.toUpperCase() : 'LEITURA EDITADA ✓' + (cicloMudou ? (ic ? ' · CICLO ATUAL DESDE ' + dt(ic).slice(0, 8) : ' · SEM MARCA DE CICLO') : ''));
  }
  $('f-edit-leitura').onsubmit = function (e) { e.preventDefault(); salvarEdicao(false); };
  $('ml-forcar').onclick = function () { salvarEdicao(true); };
  $('ml-cancelar').onclick = fecharEdicao;
  $('modal-leitura').addEventListener('click', function (e) { if (e.target.id === 'modal-leitura') fecharEdicao(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && editL) fecharEdicao(); });
  document.body.addEventListener('click', function (e) { var b = e.target.closest('[data-edit-l]'); if (b) abrirEdicao(b.dataset.editL); });

  $('f-medidor').onsubmit = function (e) {
    e.preventDefault();
    var codigo = $('m-codigo').value.trim(), dist = $('m-dist').value;
    var mult = $('m-mult').value.trim() === '' ? 1 : numero($('m-mult').value);
    if (!codigo) return toast('INFORME O CÓDIGO DO MEDIDOR');
    if (!(mult > 0 && mult <= 10000)) return toast('MULTIPLICADOR INVÁLIDO');
    var nome = dist && dist !== 'Outra' ? dist + ' ' + codigo : codigo;
    if (D.medidores.some(function (m) { return m.nome.toLowerCase() === nome.toLowerCase(); })) return toast('MEDIDOR JÁ CADASTRADO');
    D.medidores.push({ id: novoId(), nome: nome, codigo: codigo, mult: mult, distribuidora: dist }); salvar();
    $('m-codigo').value = ''; $('m-mult').value = '1';
    render(); toast('MEDIDOR ADICIONADO ✓');
  };

  // aparelho: campos de múltiplas potências
  $('a-pots').innerHTML = [1, 2, 3, 4].map(function (i) {
    return '<div class="pot-linha"><input placeholder="Posição ' + i + '" maxlength="40" aria-label="Rótulo ' + i + '"><input class="num" inputmode="numeric" placeholder="W" aria-label="Potência ' + i + ' em watts"></div>';
  }).join('');
  function ajustaCadastro() {
    var lamp = $('a-lamp').checked, multi = $('a-multi').checked;
    $('a-toggle-multi').hidden = lamp; $('a-toggle-sempre').hidden = lamp;
    $('a-uma').hidden = lamp || multi; $('a-varias').hidden = lamp || !multi;
  }
  $('a-multi').onchange = ajustaCadastro; $('a-lamp').onchange = ajustaCadastro;

  var iconeSel = ICONES[0];
  $('a-icones').innerHTML = ICONES.map(function (i) { return '<button type="button" data-ic="' + i + '">' + i + '</button>'; }).join('');
  function marcarIcone() { document.querySelectorAll('#a-icones button').forEach(function (b) { b.classList.toggle('on', b.dataset.ic === iconeSel); }); }
  $('a-icones').onclick = function (e) { var b = e.target.closest('button'); if (b) { iconeSel = b.dataset.ic; marcarIcone(); } };
  marcarIcone();

  $('f-aparelho').onsubmit = function (e) {
    e.preventDefault();
    var nome = $('a-nome').value.trim();
    if (!nome) return toast('INFORME O NOME');
    var pots = [], lamp = $('a-lamp').checked;
    if (lamp) {
      pots.push({ rotulo: 'Por lâmpada', watts: 9 });
    } else if ($('a-multi').checked) {
      var linhas = document.querySelectorAll('#a-pots .pot-linha');
      for (var i = 0; i < linhas.length; i++) {
        var ins = linhas[i].querySelectorAll('input'), wTxt = ins[1].value.trim();
        if (wTxt === '') continue;
        var w = numero(wTxt);
        if (!(w >= 0 && w <= 50000)) return toast('POTÊNCIA ' + (i + 1) + ' INVÁLIDA');
        pots.push({ rotulo: ins[0].value.trim() || 'Posição ' + (i + 1), watts: w });
      }
      if (pots.length < 2) return toast('PREENCHA AO MENOS 2 POTÊNCIAS');
    } else {
      var w1 = numero($('a-watts').value);
      if (!(w1 > 0 && w1 <= 50000)) return toast('POTÊNCIA INVÁLIDA (1–50000 W)');
      pots.push({ rotulo: 'Normal', watts: w1 });
    }
    var wMax = Math.max.apply(null, pots.map(function (x) { return x.watts; }));
    if (!lamp && $('a-sempre').checked && wMax > 500 && !confirm(nome + ' com ' + nf(wMax, 0) + ' W sempre ligado somaria ' + kwh(wMax * 24 / 1000) + ' por dia. É isso mesmo?')) return;
    D.aparelhos.push({ id: novoId(), nome: nome, icone: iconeSel, potencias: pots, tipo: lamp ? 'lampadas' : '', sempre: !lamp && $('a-sempre').checked, obs: $('a-obs').value.trim() || (lamp ? OBS_LED : ''),
      medidorId: D.medidores.length > 1 ? $('a-med').value : '' });
    salvar();
    $('a-nome').value = $('a-watts').value = $('a-obs').value = '';
    document.querySelectorAll('#a-pots input').forEach(function (x) { x.value = ''; });
    $('a-multi').checked = false; $('a-lamp').checked = false; $('a-sempre').checked = false; ajustaCadastro();
    render(); toast('APARELHO CADASTRADO ✓');
  };

  $('a-lista').addEventListener('change', function (e) {
    var cs = e.target.closest('input[data-ap-sempre]');
    if (cs) {
      var as = aparelho(cs.dataset.apSempre); if (!as) return;
      var wq = Math.max.apply(null, as.potencias.map(function (x) { return x.watts; }));
      if (cs.checked && wq > 500 && !confirm(as.nome + ' tem ' + nf(wq, 0) + ' W. Sempre ligado somaria ' + kwh(wSempre(Object.assign({}, as, { sempre: true })) * 24 / 1000) + ' por dia. É isso mesmo?')) { cs.checked = false; return; }
      as.sempre = cs.checked; salvar(); render();
      return toast(cs.checked ? as.nome.toUpperCase() + ': SEMPRE LIGADO ✓' : as.nome.toUpperCase() + ': SÓ PELOS USOS ✓');
    }
    var sel = e.target.closest('select[data-ap-med]'); if (!sel) return;
    var a = aparelho(sel.dataset.apMed); if (!a) return;
    a.medidorId = sel.value; salvar(); toast('MEDIDOR DO APARELHO ATUALIZADO ✓');
  });

  $('lamp-w').innerHTML = LAMP_W.map(function (w) { return '<option value="' + w + '">' + w + ' W</option>'; }).join('');
  $('u-lamps').addEventListener('input', previewUso);
  $('u-lamps').addEventListener('click', function (e) {
    var b = e.target.closest('.lamp-del'); if (!b) return;
    e.stopPropagation();
    if (document.querySelectorAll('#u-lamps .lamp-linha').length > 1) b.parentNode.remove();
    else b.parentNode.querySelectorAll('input').forEach(function (i) { i.value = ''; });
    previewUso();
  });
  $('u-lamp-add').onclick = function () {
    if (document.querySelectorAll('#u-lamps .lamp-linha').length >= MAX_LAMP_LINHAS) return toast('MÁXIMO ' + MAX_LAMP_LINHAS + ' TIPOS');
    $('u-lamps').insertAdjacentHTML('beforeend', linhaLamp('', '')); previewUso();
  };

  $('u-ap').onchange = atualizaPotencias;
  $('u-pot').onchange = previewUso; $('u-qtd').oninput = previewUso;
  ['u-h', 'u-m'].forEach(function (id) { $(id).oninput = function () { marcarChipDur(); previewUso(); }; });
  $('u-chips').onclick = function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    var t = Number(c.dataset.min), h = Math.floor(t / 60), m = t - h * 60;
    $('u-h').value = h ? h : ''; $('u-m').value = m ? m : '';
    marcarChipDur(); previewUso();
  };
  $('f-uso').onsubmit = function (e) {
    e.preventDefault();
    var f = usoDoForm();
    if (!f) return toast('CADASTRE UM APARELHO');
    if (f.hor && f.hor.erro) return toast(f.hor.erro.toUpperCase());
    if (!(f.m > 0)) { (usoModo === 'hor' ? $('u-ini') : $('u-h')).focus(); return toast(usoModo === 'hor' ? 'INFORME O INÍCIO E O FIM' : 'INFORME O TEMPO DE USO (HORAS E/OU MINUTOS)'); }
    if (f.m > 1440 * 31) return toast('TEMPO INVÁLIDO (MÁXIMO 31 DIAS)');
    if (!(f.q >= 1 && f.q <= 500 && f.q === Math.floor(f.q))) return toast('QUANTIDADE INVÁLIDA');
    if (f.lampadas === null) return toast('CONFIRA AS LÂMPADAS');
    if (f.lampadas && !f.lampadas.length) return toast('INFORME AS LÂMPADAS');
    // guarda nome/potência/ícone no registro: excluir o aparelho não apaga o histórico
    var novoUso = { id: novoId(), ts: f.hor ? f.hor.fim.toISOString() : lerTs($('u-ts')), aparelhoId: f.a.id, nome: f.a.nome, icone: f.a.icone,
      watts: f.p.watts, potRotulo: f.lampadas ? f.p.rotulo : f.a.potencias.length > 1 ? f.p.rotulo : '', minutos: f.m, qtd: f.q,
      lampadas: f.lampadas || undefined, medidorId: f.a.medidorId || '' };
    if (f.hor) novoUso.inicio = f.hor.ini.toISOString();
    D.usos.push(novoUso);
    salvar(); $('u-h').value = ''; $('u-m').value = ''; marcarChipDur(); $('u-qtd').value = '1';
    $('u-ini').value = ''; $('u-fim').value = hhmm(new Date()); $('u-dia').value = diaKey(new Date()); $('u-ts').value = ''; $('u-lamps').dataset.ap = '';
    render(); toast('USO REGISTRADO ✓');
  };

  /* Exclusão com confirmação inline no estilo do app (o confirm() nativo trava ou
   * some em alguns navegadores de celular e no app instalado). */
  /* Ao excluir a leitura que marca o ciclo, outra do MESMO DIA herda a marca (a de valor mais próximo): é o caso da
   * leitura lançada em dobro. Se o dia já tem outra marca, não precisa de herdeira. */
  function herdeiraDoCiclo(l) {
    if (!l.inicioCiclo) return null;
    var L = D.leituras.filter(function (x) { return x.id !== l.id && x.medidorId === l.medidorId && diaKey(x.ts) === diaKey(l.ts); });
    if (!L.length || L.some(function (x) { return x.inicioCiclo; })) return null;
    return L.sort(function (a, b) { return Math.abs(a.kwh - l.kwh) - Math.abs(b.kwh - l.kwh) || Math.abs(tms(a.ts) - tms(l.ts)) - Math.abs(tms(b.ts) - tms(l.ts)); })[0];
  }
  function pedirConfirmacao(btn, texto, executar) {
    var item = btn.closest('li, tr'); if (!item) return;
    var prox = item.nextElementSibling;
    if (prox && prox.classList.contains('js-confirma')) { prox.remove(); return; } // 2º toque no ✕ fecha
    document.querySelectorAll('.js-confirma').forEach(function (x) { x.remove(); });
    var caixa = '<div class="confirma"><span>' + texto + '</span><button type="button" class="btn sim">SIM</button><button type="button" class="btn nao">NÃO</button></div>';
    var el;
    if (item.tagName === 'TR') { el = document.createElement('tr'); el.className = 'tr-confirma js-confirma'; el.innerHTML = '<td colspan="' + item.children.length + '">' + caixa + '</td>'; }
    else { el = document.createElement('li'); el.className = 'js-confirma'; el.style.cssText = 'display:block;border-top:0;padding:0'; el.innerHTML = caixa; }
    item.after(el);
    el.querySelector('.sim').onclick = function () { el.remove(); executar(); };
    el.querySelector('.nao').onclick = function () { el.remove(); };
    el.querySelector('.nao').focus();
  }
  document.body.addEventListener('click', function (e) {
    var b = e.target.closest('button.x'); if (!b || b.id === 'cal-fechar' || b.closest('.lamp-linha')) return;
    var d = b.dataset, feito = function () { salvar(); render(); };
    if (d.delL) {
      var lx = D.leituras.find(function (x) { return x.id === d.delL; }); if (!lx) return;
      var hd = herdeiraDoCiclo(lx), volta = null;
      if (lx.inicioCiclo && !hd) D.leituras.forEach(function (x) { if (x.inicioCiclo && x.id !== lx.id && x.medidorId === lx.medidorId && (!volta || tms(x.ts) > tms(volta.ts))) volta = x; });
      var atual = lx.inicioCiclo && inicioCiclo(lx.medidorId) === lx.ts, perg = hd ? 'Esta leitura marca o INÍCIO DO CICLO. A marca passa para a leitura de ' + dt(hd.ts) + ' (' + nf(hd.kwh, 1) + '). Excluir?'
        : atual && !(volta && tms(lx.ts) - tms(volta.ts) < 5 * 864e5) ? '⚠ Esta leitura é o INÍCIO DO CICLO ATUAL. Sem ela, a conta ' + (volta ? 'volta a somar desde ' + dt(volta.ts).slice(0, 8) : 'fica sem ciclo marcado') + '. Excluir mesmo assim?' : 'Excluir esta leitura?';
      return pedirConfirmacao(b, perg, function () {
        if (hd) hd.inicioCiclo = true;
        D.leituras = D.leituras.filter(function (x) { return x.id !== d.delL; });
        feito(); toast('LEITURA EXCLUÍDA' + (hd ? ' · CICLO DESDE ' + dt(hd.ts) : atual && volta ? ' · CICLO ATUAL DESDE ' + dt(volta.ts).slice(0, 8) : ''));
      });
    }
    if (d.delA) return pedirConfirmacao(b, 'Excluir este aparelho? O histórico de uso dele é mantido.', function () { D.aparelhos = D.aparelhos.filter(function (x) { return x.id !== d.delA; }); feito(); });
    if (d.delU) return pedirConfirmacao(b, 'Excluir este registro de uso?', function () { D.usos = D.usos.filter(function (x) { return x.id !== d.delU; }); feito(); });
    if (d.delM && D.medidores.length > 1) {
      var n = D.leituras.filter(function (l) { return l.medidorId === d.delM; }).length;
      if (!confirm('Excluir este medidor?' + (n ? ' As ' + n + ' leituras dele são mantidas como "Medidor removido".' : '') +
        (D.medidores.length === 1 ? '\n\nÉ o único medidor: o app vai pedir o cadastro inicial de novo.' : ''))) return;
      D.medidores = D.medidores.filter(function (x) { return x.id !== d.delM; });
    } else return;
    salvar(); render();
  });

  // ───────── editor de tarifa (Configurações e onboarding) ─────────
  function htmlBandeiras(nome, sel, cfg) {
    return BANDS.map(function (b) {
      var u = BAND_UI[b], bb = cfg.bandeiras[b];
      return '<button type="button" role="radio" class="band-op' + (b === sel ? ' on' : '') + '" aria-checked="' + (b === sel) + '" data-band="' + b + '" data-grupo="' + nome + '" style="--c:' + u.cor + '">' +
        '<span class="be">' + u.emoji + '</span><span><b>' + esc(bb.label.replace('Patamar ', 'P')) + '</b><small class="num">' +
        (bb.acrescimo ? '+' + rs5(bb.acrescimo) + '/kWh' : 'sem acréscimo') + '</small></span></button>';
    }).join('');
  }
  function htmlFaixas(pref, cfg) {
    var f = cfg.faixas;
    var lin = function (i, ate) {
      return '<tr><td>Faixa ' + i + '</td><td>' + ate + '</td><td><input id="' + pref + '-t' + i + '" class="num" inputmode="decimal" value="' + nf(f[i - 1].tarifa, 5) + '" aria-label="Faixa ' + i + ' R$ por kWh"></td></tr>';
    };
    return '<table class="tabela faixas"><thead><tr><th>FAIXA</th><th>ATÉ (KWH)</th><th>R$/KWH</th></tr></thead><tbody>' +
      lin(1, '<input id="' + pref + '-a1" class="num" inputmode="numeric" value="' + f[0].ate + '" aria-label="Faixa 1 até kWh">') +
      lin(2, '<input id="' + pref + '-a2" class="num" inputmode="numeric" value="' + f[1].ate + '" aria-label="Faixa 2 até kWh">') +
      lin(3, '<input id="' + pref + '-a3" class="num" disabled value="Acima de ' + f[1].ate + '" aria-label="Faixa 3">') +
      '</tbody></table>';
  }
  function lerFaixas(pref) {
    if (!$(pref + '-a1')) return 'Faixas não carregadas.';
    var a1 = numero($(pref + '-a1').value), a2 = numero($(pref + '-a2').value);
    var t = [1, 2, 3].map(function (i) { return numero($(pref + '-t' + i).value); });
    if (!(a1 >= 1 && a1 === Math.floor(a1))) return 'Limite da faixa 1 inválido.';
    if (!(a2 > a1 && a2 === Math.floor(a2) && a2 <= 100000)) return 'Limite da faixa 2 deve ser maior que o da faixa 1.';
    for (var i = 0; i < 3; i++) if (!(t[i] > 0 && t[i] < 20)) return 'Tarifa da faixa ' + (i + 1) + ' inválida.';
    return [{ ate: a1, tarifa: t[0] }, { ate: a2, tarifa: t[1] }, { ate: null, tarifa: t[2] }];
  }
  function ligaFaixas(pref) { // "Acima de X" acompanha o limite da faixa 2
    $(pref + '-a2').addEventListener('input', function () { var v = numero(this.value); $(pref + '-a3').value = 'Acima de ' + (v > 0 ? nf(v, 0) : '…'); });
  }
  function hoje() { return diaKey(new Date()); }

  function renderCfgTarifa() {
    if (document.activeElement && $('cfg-tarifa').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // não atropela edição
    var c = D.tarifaCfg;
    $('t-dist').value = c.distribuidora || 'Outra';
    $('t-band').innerHTML = htmlBandeiras('cfg', c.bandeira, c); renderBandMeses();
    $('t-faixas').innerHTML = htmlFaixas('tf', c); ligaFaixas('tf');
    $('t-modo').value = c.modo || 'progressivo';
    $('t-calc').value = c.calculo || 'tributos'; mostrarSecaoCalc();
    var pct = function (v) { return nf(v * 100, 2).replace(/,00$/, ''); }, f = c.icmsFaixas;
    $('tt-base').value = nf(c.tarifaBase, 5); $('tt-pis').value = pct(c.pis); $('tt-cof').value = pct(c.cofins);
    $('tt-icms').innerHTML = f.map(function (x, i) {
      var ant = i ? f[i - 1].ate : 0;
      return '<tr><td>' + (i + 1) + '</td><td>' + (x.ate == null ? '<input class="num" disabled value="Acima de ' + ant + '">'
        : '<input class="num" inputmode="numeric" data-icms-ate="' + i + '" value="' + x.ate + '" aria-label="ICMS faixa ' + (i + 1) + ' até kWh">') +
        '</td><td><input class="num" inputmode="decimal" data-icms-aliq="' + i + '" value="' + pct(x.aliq) + '" aria-label="ICMS faixa ' + (i + 1) + ' %"></td></tr>';
    }).join('');
    $('tt-cosip-on').checked = !!c.cosip.ativa; $('tt-cosip-campos').hidden = !c.cosip.ativa;
    $('tt-cosip-modo').value = c.cosip.modo === 'faixa' ? 'faixa' : 'fixo'; $('tt-cosip-fixo').value = nf(c.cosip.fixo || 0, 2); mostrarModoCosip();
    var ref = TAR.ref || 0, fx = c.cosip.faixas || [], atual = fx.findIndex(function (x) { return x.ate == null || ref <= x.ate; });
    $('tt-cosip').innerHTML = fx.map(function (x, i) {
      var de = i ? fx[i - 1].ate + 1 : 0, rot = x.ate == null ? 'acima de ' + nf(fx[i - 1].ate, 0) + ' kWh' : nf(de, 0) + ' a ' + nf(x.ate, 0) + ' kWh';
      return '<tr' + (ref && i === atual ? ' class="atual"' : '') + '><td>' + rot + (ref && i === atual ? ' ◀' : '') + '</td><td class="n"><input class="num" inputmode="decimal" data-cosip-v="' + i + '" value="' + nf(x.valor, 2) + '" aria-label="COSIP ' + rot + '"></td></tr>';
    }).join('');
    $('tt-cosip-atual').textContent = c.cosip.modo === 'fixo' ? 'Valor fixo: ' + brl(c.cosip.fixo || 0) + '/mês (o da sua conta)' : ref ? 'Sua faixa (≈ ' + nf(ref, 0) + ' kWh/mês projetados): ' + brl(valorCosip(ref, c.cosip)) + '/mês' : 'Registre leituras para ver a sua faixa.';
    if (!$('cal-band').options.length) $('cal-band').innerHTML = BANDS.map(function (b) { return '<option value="' + b + '">' + BAND_UI[b].emoji + ' ' + c.bandeiras[b].label + '</option>'; }).join('');
    $('t-acr').innerHTML = BANDS.map(function (b) {
      return '<div class="acr"><label for="tb-' + b + '">' + BAND_UI[b].emoji + ' ' + esc(c.bandeiras[b].label) + '</label><input id="tb-' + b + '" class="num" inputmode="decimal" value="' + nf(c.bandeiras[b].acrescimo, 5) + '"></div>';
    }).join('');
    $('t-atual').textContent = dataBr(c.ultimaAtualizacao || hoje());
    $('t-efetiva').innerHTML = 'Custo médio por kWh agora: <span class="num">' + rs5(TAR.efetiva) + '/kWh</span>' + (c.calculo === 'tributos' ? ', com tributos e sem COSIP' : '') +
      (TAR.ref ? ' (para ~' + nf(TAR.ref, 0) + ' kWh/mês projetados)' : ' (estimativa até haver leituras suficientes)');
  }
  function salvarTarifa(msg) { D.tarifaCfg.ultimaAtualizacao = hoje(); salvar(); render(); toast(msg); }
  document.body.addEventListener('click', function (e) {
    var b = e.target.closest('.band-op'); if (!b) return;
    b.parentNode.querySelectorAll('.band-op').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    if (b.dataset.grupo === 'cfg' || b.dataset.grupo === 'pop' || b.dataset.grupo === 'lemb') {
      if (b.dataset.grupo === 'pop') fecharPopupBandeira();
      definirBandeiraMes(mesAtual(), b.dataset.band); salvarTarifa('BANDEIRA DE ' + nomeMes(mesAtual()).toUpperCase() + ': ' + BAND_UI[b.dataset.band].curto + ' ✓');
    }
  });
  function mostrarSecaoCalc() { var t = $('t-calc').value === 'tributos'; $('t-sec-trib').hidden = !t; $('t-sec-emb').hidden = t; }
  $('t-calc').onchange = function () {
    mostrarSecaoCalc(); D.tarifaCfg.calculo = $('t-calc').value;
    salvarTarifa(D.tarifaCfg.calculo === 'tributos' ? 'CÁLCULO COM TRIBUTOS ✓' : 'CÁLCULO COM FAIXAS ✓');
  };
  $('tt-cosip-on').onchange = function () { $('tt-cosip-campos').hidden = !this.checked; };
  function mostrarModoCosip() { var f = $('tt-cosip-modo').value === 'fixo'; $('tt-cosip-fixo-c').hidden = !f; $('tt-cosip-faixas-c').hidden = f; }
  $('tt-cosip-modo').onchange = mostrarModoCosip;
  $('tt-icms').addEventListener('input', function (e) {   // "Acima de X" acompanha o limite da penúltima faixa
    var i = e.target.dataset.icmsAte; if (i == null) return;
    var prox = $('tt-icms').querySelectorAll('tr')[+i + 1], dis = prox && prox.querySelector('input[disabled]');
    if (dis) { var v = numero(e.target.value); dis.value = 'Acima de ' + (v > 0 ? nf(v, 0) : '…'); }
  });
  function lerPct(id) { var v = numero($(id).value); return v >= 0 && v < 60 ? Math.round(v * 10000) / 1000000 : NaN; }
  $('t-salvar-trib').onclick = function () {
    var base = numero($('tt-base').value), pis = lerPct('tt-pis'), cof = lerPct('tt-cof');
    var c = D.tarifaCfg, icms = [], ultimo = 0, maxAliq = 0;
    if (!(base > 0 && base < 10)) return toast('TARIFA BASE INVÁLIDA');
    if (isNaN(pis) || isNaN(cof)) return toast('PIS/COFINS INVÁLIDO (0 A 60%)');
    for (var i = 0; i < c.icmsFaixas.length; i++) {
      var ea = document.querySelector('[data-icms-ate="' + i + '"]'), aq = numero(document.querySelector('[data-icms-aliq="' + i + '"]').value);
      var ate = ea ? numero(ea.value) : null;
      if (!(aq >= 0 && aq < 60)) return toast('ALÍQUOTA DO ICMS INVÁLIDA (FAIXA ' + (i + 1) + ')');
      if (ea && !(ate > ultimo && ate === Math.floor(ate))) return toast('LIMITES DO ICMS DEVEM SER CRESCENTES');
      if (ea) ultimo = ate;
      icms.push({ ate: ate, aliq: Math.round(aq * 10000) / 1000000 }); maxAliq = Math.max(maxAliq, aq / 100);
    }
    if (pis + cof + maxAliq >= 0.9) return toast('SOMA DAS ALÍQUOTAS ALTA DEMAIS');
    var cos = (c.cosip.faixas || []).map(function (x, j) { return { ate: x.ate, valor: numero(document.querySelector('[data-cosip-v="' + j + '"]').value) }; });
    if (cos.some(function (x) { return !(x.valor >= 0 && x.valor < 2000); })) return toast('VALOR DA COSIP INVÁLIDO');
    var cosFixo = numero($('tt-cosip-fixo').value), cosModo = $('tt-cosip-modo').value;
    if (cosModo === 'fixo' && !(cosFixo >= 0 && cosFixo < 2000)) return toast('VALOR FIXO DA COSIP INVÁLIDO');
    c.tarifaBase = base; c.pis = pis; c.cofins = cof; c.icmsFaixas = icms;
    c.cosip = { ativa: $('tt-cosip-on').checked, modo: cosModo, fixo: cosModo === 'fixo' ? cosFixo : (c.cosip.fixo || 0), faixas: cos };
    c.distribuidora = $('t-dist').value;
    if (document.activeElement) document.activeElement.blur();
    salvarTarifa('TRIBUTOS SALVOS ✓');
  };
  /* Calibração: a partir de uma conta real, resolve a tarifa base.
   *   (total − COSIP) × (1 − ICMS da faixa) × (1 − PIS − COFINS) = kWh × (base + bandeira)   (cascata, v2.25) */
  var calBase = null;
  $('cal-calc').onclick = function () {
    var k = numero($('cal-kwh').value), tot = numero($('cal-total').value), cos = $('cal-cosip').value.trim() ? numero($('cal-cosip').value) : 0;
    var c = D.tarifaCfg, acr = (c.bandeiras[$('cal-band').value] || {}).acrescimo || 0;
    if (!(k > 0) || !(tot > 0) || !(cos >= 0) || cos >= tot) { $('cal-res').innerHTML = '<div class="alerta">Preencha consumo e total (e a COSIP, se houver).</div>'; return; }
    var icms = aliqIcms(k, c), liquido = (tot - cos) * (1 - icms) * (1 - c.pis - c.cofins);
    calBase = liquido / k - acr;
    if (!(calBase > 0.1 && calBase < 5)) { calBase = null; $('cal-res').innerHTML = '<div class="alerta">O resultado não faz sentido (R$ ' + nf(liquido / k - acr, 5) + '/kWh). Confira os valores ou se a conta tem multa/crédito.</div>'; return; }
    $('cal-res').innerHTML = '<div class="cal-res">Tarifa base calculada: <b class="num" style="color:var(--ciano);font-weight:400">' + rs5(calBase) + '/kWh</b><br><span class="dim">Atual: ' + rs5(c.tarifaBase) +
      ' · ICMS usado: ' + nf(icms * 100, 0) + '% · PIS+COFINS: ' + nf((c.pis + c.cofins) * 100, 2) + '%. Se a conta mostra PIS/COFINS diferentes, ajuste-os acima antes de calibrar.</span>' +
      '<button type="button" class="btn full" id="cal-aplicar">APLICAR ESTA TARIFA</button></div>';
  };
  $('cal-res').addEventListener('click', function (e) {
    if (e.target.id !== 'cal-aplicar' || !calBase) return;
    D.tarifaCfg.tarifaBase = Math.round(calBase * 100000) / 100000; D.tarifaCfg.calculo = 'tributos';
    $('cal-res').innerHTML = ''; calBase = null;
    salvarTarifa('TARIFA BASE CALIBRADA ✓');
  });
  $('t-salvar-faixas').onclick = function () {
    var f = lerFaixas('tf'); if (typeof f === 'string') return toast(f.toUpperCase());
    D.tarifaCfg.faixas = f; D.tarifaCfg.modo = $('t-modo').value; D.tarifaCfg.distribuidora = $('t-dist').value;
    if (document.activeElement) document.activeElement.blur();
    salvarTarifa('TARIFA SALVA ✓');
  };
  $('t-salvar-band').onclick = function () {
    var novo = {};
    for (var i = 0; i < BANDS.length; i++) {
      var v = numero($('tb-' + BANDS[i]).value);
      if (!(v >= 0 && v < 5)) return toast('ACRÉSCIMO INVÁLIDO: ' + BAND_UI[BANDS[i]].curto);
      novo[BANDS[i]] = v;
    }
    BANDS.forEach(function (b) { D.tarifaCfg.bandeiras[b].acrescimo = novo[b]; });
    if (document.activeElement) document.activeElement.blur();
    salvarTarifa('BANDEIRAS SALVAS ✓');
  };
  $('t-restaurar').onclick = function () {
    if (!confirm('Restaurar tarifa base, tributos do Rio, COSIP e acréscimos para a referência Light (nov/2026)? A bandeira atual é mantida.')) return;
    var p = tarifaPadrao(), old = D.tarifaCfg; p.bandeira = old.bandeira;
    // dados seus que moram junto da tarifa: não são "valores da Light" e não podem sumir
    ['contas', 'proxLeitura', 'bandeiraMes'].forEach(function (k) { if (old[k]) p[k] = old[k]; });
    D.tarifaCfg = p; salvarTarifa('VALORES LIGHT RESTAURADOS ✓');
  };
  // badge da bandeira: mini-seletor no próprio topo (mudar a bandeira recalcula todas as telas via render())
  function abrirPopupBandeira() {
    $('pop-band').innerHTML = htmlBandeiras('pop', D.tarifaCfg.bandeira, D.tarifaCfg);
    $('popup-bandeira').hidden = false; $('hdr-band').setAttribute('aria-expanded', 'true');
    var on = $('pop-band').querySelector('.on'); if (on) on.focus();
  }
  function fecharPopupBandeira() { $('popup-bandeira').hidden = true; $('hdr-band').setAttribute('aria-expanded', 'false'); }
  $('hdr-band').onclick = function (e) { e.stopPropagation(); if ($('popup-bandeira').hidden) abrirPopupBandeira(); else fecharPopupBandeira(); };
  $('pop-fechar').onclick = fecharPopupBandeira;
  $('pop-cfg').onclick = function () {
    fecharPopupBandeira(); irPara('config');
    setTimeout(function () { $('cfg-tarifa').scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); }, 30);
  };
  document.addEventListener('click', function (e) { if (!$('popup-bandeira').hidden && !e.target.closest('#popup-bandeira') && e.target.id !== 'hdr-band') fecharPopupBandeira(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharPopupBandeira(); });

  $('c-exp').onclick = function () {
    var blob = new Blob([JSON.stringify({ app: 'vigia-energy', versaoApp: VERSAO, exportado: new Date().toISOString(), dados: D }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'vigia-energy-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  $('c-imp').onclick = function () { $('c-arq').click(); };
  $('c-arq').onchange = function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (txt) {
      var j = JSON.parse(txt), d = j && j.dados;
      if (!d || !Array.isArray(d.leituras) || !Array.isArray(d.aparelhos) || !Array.isArray(d.usos)) throw new Error('formato');
      if (!confirm('Substituir os dados atuais pelo backup (' + d.leituras.length + ' leituras, ' + d.usos.length + ' usos)?')) return;
      d.seeded = true; // backup é a verdade: não pré-cadastra por cima
      D = migrar(d); salvar(); render(); toast('BACKUP IMPORTADO ✓');
    }).catch(function () { toast('ARQUIVO INVÁLIDO'); });
    this.value = '';
  };

  $('c-limpar').onclick = function () {
    if (!confirm('Apagar TODOS os medidores, leituras, aparelhos e usos desta conta — neste aparelho E NA NUVEM (some também nos outros celulares)? Não dá para desfazer.')) return;
    if (prompt('Digite APAGAR para confirmar') !== 'APAGAR') return toast('CANCELADO');
    localStorage.removeItem(CHAVE); // só a chave deste app/conta — nunca localStorage.clear()
    var nova = migrar(vazio()); nova.apagados = D.apagados; D = nova; salvar(); render(); // lápides sobem p/ a nuvem; abre o onboarding
  };

  // Redefinir: apaga TODAS as chaves do Vigia Energy (todas as contas) neste aparelho.
  // NÃO usa localStorage.clear(): a origem github.io é compartilhada com o Vigia
  // Financeiro e o Auto-Vigia, e clear() apagaria os dados deles também.
  $('c-reset').onclick = async function () {
    if (!confirm('Isso apaga TODOS os dados do Vigia Energy NESTE APARELHO (todas as contas) e sai da conta. O que já está na nuvem continua lá e volta quando você entrar de novo. Continuar?')) return;
    try { await comTempo(empurrar(), 5000); } catch (e) {}
    await VigiaAuth.sair();
    var ks = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('ve_') === 0) ks.push(k); }
    ks.forEach(function (k) { localStorage.removeItem(k); });
    try { sessionStorage.removeItem('ve_aba'); } catch (er) {}
    location.reload();
  };

  // preenche o datetime com "agora" quando o usuário abre o ajuste
  document.querySelectorAll('details').forEach(function (d) {
    d.addEventListener('toggle', function () { var i = d.querySelector('input[type=datetime-local]'); if (d.open && i && !i.value) i.value = agoraLocal(); });
  });


  // ═════════ ONBOARDING (4 passos; bloqueia o app até concluir) ═════════
  function precisaOnboarding() { return !D.onboarding || !D.medidores.length; }
  var onb = null, onbRelogio = null;
  var onbValida = {
    1: function () {
      if (!$('o-codigo').value.trim()) return 'Informe o número do medidor.';
      if (!$('o-dist').value) return 'Selecione a distribuidora.';
      var m = $('o-mult').value.trim() === '' ? 1 : numero($('o-mult').value);
      if (!(m > 0 && m <= 10000)) return 'Multiplicador inválido.';
      return '';
    },
    2: function () { return numero($('o-leitura').value) >= 0 ? '' : 'Digite a leitura do display (só números).'; },
    3: function () { return onb.aps.some(function (x) { return x.on; }) ? '' : 'Mantenha pelo menos 1 aparelho marcado.'; },
    4: function () { if (ehLightOnb()) return ''; var f = lerFaixas('of'); return typeof f === 'string' ? f : ''; }
  };
  function mostrarOnboarding() {
    document.body.classList.add('onb-on');
    $('onb').hidden = false;
    if (onb) return; // já aberto: não reinicia o que foi digitado
    var base = D.aparelhos.length ? D.aparelhos : seeds();
    onb = { passo: 1, ts: null, aps: base.map(function (a) { return { ap: a, on: true }; }) };
    $('o-codigo').value = ''; $('o-dist').value = ''; $('o-mult').value = '1';
    $('o-leitura').value = '';
    $('o-faixas').innerHTML = ''; $('o-band').innerHTML = '';
    renderOnbAps(); irPasso(1);
    clearInterval(onbRelogio);
    onbRelogio = setInterval(function () { if (onb && onb.passo === 2) $('o-agora').textContent = agoraTxt(); }, 1000);
  }
  function fecharOnboarding() {
    if (!onb && $('onb').hidden) return;
    onb = null; clearInterval(onbRelogio);
    $('onb').hidden = true; document.body.classList.remove('onb-on');
  }
  function agoraTxt() { var d = new Date(); return DIAS[d.getDay()] + ', ' + d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR'); }
  function potResumo(a) {
    if (ehLamp(a)) return 'lâmpadas: qtd. × W';
    return a.potencias.length > 1 ? 'múltiplas potências (' + faixaW(a) + ')' : nf(a.potencias[0].watts, 0) + ' W';
  }
  function renderOnbAps() {
    $('o-aps').innerHTML = onb.aps.length ? onb.aps.map(function (x, i) {
      return '<li data-i="' + i + '" class="' + (x.on ? '' : 'off') + '"><input type="checkbox" ' + (x.on ? 'checked' : '') + ' aria-label="Tenho ' + esc(x.ap.nome) + '">' +
        '<span class="ic">' + x.ap.icone + '</span><span class="info"><b>' + esc(x.ap.nome) + '</b><small class="num">' + esc(potResumo(x.ap)) + '</small></span>' +
        '<button type="button" class="x o-rem" aria-label="Remover da lista">✕</button></li>';
    }).join('') : '<li class="vazio">Lista vazia — adicione ao menos um aparelho abaixo.</li>';
    atualizaOnb();
  }
  function irPasso(n) {
    onb.passo = n;
    $('onb-trilho').style.transform = 'translateX(' + (-(n - 1) * 25) + '%)';
    $('onb-passo').textContent = 'PASSO ' + n + ' DE 4';
    document.querySelectorAll('.onb-barra i').forEach(function (b, i) { b.classList.toggle('on', i < n); });
    document.querySelectorAll('.onb-tela').forEach(function (t) { t.setAttribute('aria-hidden', t.dataset.passo == n ? 'false' : 'true'); t.inert = t.dataset.passo != n; });
    $('onb-voltar').style.visibility = n === 1 ? 'hidden' : 'visible';
    $('onb-prox').textContent = n === 4 ? (ehLightOnb() ? '✓ CONFIRMAR E CONTINUAR' : '✓ COMEÇAR A USAR O VIGIA ENERGY') : 'PRÓXIMO →';
    if (n === 2) $('o-agora').textContent = agoraTxt();
    if (n === 4) prepararPasso4();
    $('onb-erro').textContent = '';
    atualizaOnb();
    var tela = document.querySelector('.onb-tela[data-passo="' + n + '"]');
    tela.scrollTop = 0;
    setTimeout(function () { var i = tela.querySelector('[data-obrig]'); if (i && !i.value) i.focus({ preventScroll: true }); }, 280);
  }
  function atualizaOnb() {
    if (!onb) return;
    var msg = onbValida[onb.passo]();
    $('onb-prox').classList.toggle('desab', !!msg);
    $('onb-prox').setAttribute('aria-disabled', msg ? 'true' : 'false');
    $('onb-prox').title = msg;
  }
  $('onb').addEventListener('input', atualizaOnb);
  $('onb').addEventListener('change', atualizaOnb);
  $('onb').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])')) {
      e.preventDefault();
      if (e.target.id === 'o-ap-nome' || e.target.id === 'o-ap-w') $('o-ap-add').click(); else $('onb-prox').click();
    }
  });
  $('o-aps').addEventListener('click', function (e) {
    var li = e.target.closest('li[data-i]'); if (!li) return;
    var i = Number(li.dataset.i);
    if (e.target.closest('.o-rem')) { e.stopPropagation(); onb.aps.splice(i, 1); }
    else onb.aps[i].on = !onb.aps[i].on;
    renderOnbAps();
  });
  $('o-ap-add').onclick = function () {
    var nome = $('o-ap-nome').value.trim(), w = numero($('o-ap-w').value);
    if (!nome) { $('onb-erro').textContent = 'Informe o nome do aparelho.'; return; }
    if (!(w > 0 && w <= 50000)) { $('onb-erro').textContent = 'Potência inválida (1 a 50000 W).'; return; }
    onb.aps.push({ on: true, ap: { id: novoId(), nome: nome, icone: '🔌', obs: '', medidorId: '', tipo: '', potencias: [{ rotulo: 'Normal', watts: w }] } });
    $('o-ap-nome').value = ''; $('o-ap-w').value = ''; $('onb-erro').textContent = '';
    renderOnbAps();
    $('o-aps').lastElementChild.scrollIntoView({ block: 'nearest' });
  };
  $('onb-voltar').onclick = function () { if (onb && onb.passo > 1) irPasso(onb.passo - 1); };
  $('onb-prox').onclick = function () {
    if (!onb) return;
    var msg = onbValida[onb.passo]();
    if (msg) { $('onb-erro').textContent = msg; return; }
    if (onb.passo === 2) onb.ts = new Date().toISOString(); // momento em que confirmou a leitura
    if (onb.passo < 4) { irPasso(onb.passo + 1); return; }
    concluirOnboarding();
  };
  $('o-imp').onclick = function () { $('c-arq').click(); };

  function ehLightOnb() { return $('o-dist').value === 'Light'; }
  function prepararPasso4() {
    var d = $('o-dist').value, light = d === 'Light';
    $('o-dist-txt').textContent = d || '—';
    $('o-tar-light').hidden = !light; $('o-tar-edit').hidden = light;
    if (light) {
      var p = tarifaPadrao(), f = p.icmsFaixas;
      $('o-tar-tab').innerHTML =
        '<tr><td>Tarifa base (sem impostos)</td><td class="n">' + rs5(p.tarifaBase) + '/kWh</td></tr>' +
        '<tr><td>ICMS · ' + f.map(function (x) { return x.ate == null ? 'acima' : 'até ' + x.ate; }).join(' / ') + ' kWh</td><td class="n">' + f.map(function (x) { return nf(x.aliq * 100, 0) + '%'; }).join(' / ') + '</td></tr>' +
        '<tr><td>PIS / COFINS</td><td class="n">' + nf(p.pis * 100, 2) + '% / ' + nf(p.cofins * 100, 2) + '%</td></tr>' +
        '<tr><td>COSIP Rio (valor fixo da conta; ajuste em Configurações)</td><td class="n">' + brl(p.cosip.fixo) + '/mês</td></tr>' +
        '<tr><td class="dim">Bandeira inicial</td><td class="n dim">🟢 Verde</td></tr>';
    } else if (!$('of-a1')) {
      var base = D.tarifaCfg && D.tarifaCfg.distribuidora === d ? D.tarifaCfg : tarifaPadrao();
      $('o-faixas').innerHTML = htmlFaixas('of', base); ligaFaixas('of');
      $('o-band').innerHTML = htmlBandeiras('onb', base.bandeira, base);
    }
  }
  function concluirOnboarding() {
    var codigo = $('o-codigo').value.trim(), dist = $('o-dist').value;
    var mult = $('o-mult').value.trim() === '' ? 1 : numero($('o-mult').value);
    var m = { id: novoId(), nome: dist && dist !== 'Outra' ? dist + ' ' + codigo : codigo, codigo: codigo, distribuidora: dist, mult: mult };
    // só grava no final (nada é salvo se o usuário sair no meio)
    D.medidores.push(m);
    D.leituras.push({ id: novoId(), ts: onb.ts || new Date().toISOString(), kwh: numero($('o-leitura').value), medidorId: m.id, criadoEm: new Date().toISOString() });
    D.aparelhos = onb.aps.filter(function (x) { return x.on; }).map(function (x) { return x.ap; });
    D.seeded = true;
    var cfgN = tarifaPadrao();
    if (dist === 'Light') {
      if (D.tarifaCfg && D.tarifaCfg.distribuidora === 'Light') cfgN.bandeira = D.tarifaCfg.bandeira;
      cfgN.cosip.ativa = $('o-cosip').checked;
    } else {
      cfgN.calculo = 'embutido'; cfgN.cosip.ativa = false;   // outras distribuidoras: faixas com impostos informadas na conta
      cfgN.faixas = lerFaixas('of');
      var bsel = document.querySelector('#o-band .band-op.on'); cfgN.bandeira = bsel ? bsel.dataset.band : 'verde';
    }
    cfgN.distribuidora = dist; cfgN.ultimaAtualizacao = hoje();
    if (dist !== 'Light') cfgN.bandeiraMes[mesAtual()] = cfgN.bandeira;   // escolhida no cadastro (na Light o lembrete pergunta)
    D.tarifaCfg = cfgN;
    D.onboarding = true;
    salvar();
    render(); irPara('inicio');
    toast('TUDO PRONTO ✓');
  }

  // ═════════ NUVEM — sincronização com o Firestore ═════════
  /* Modelo: o aparelho é a fonte de leitura (offline-first); a nuvem é espelho
   * e ponte entre aparelhos. Nunca sobrescreve em bloco: mescla REGISTRO a
   * registro — vence o de 'mod' maior; exclusões viajam como lápides
   * (apagados['colecao:id'] = quando). Documentos em usuarios/{uid}/energia:
   *   meta            → tarifa, medidores, aparelhos, lápides, flags
   *   leituras_AAAA-MM, usos_AAAA-MM → um por mês (limite de 1 MB por documento) */
  var SNAP; // sem inicializador: o carimbar() do boot (acima) já pode tê-lo preenchido
  function semMod(x) { var o = {}; for (var k in x) if (k !== 'mod') o[k] = x[k]; return JSON.stringify(o); }
  function tirarSnap(d) {
    var sn = { c: {}, cfg: JSON.stringify(d.tarifaCfg) };
    COLS.forEach(function (c) { d[c].forEach(function (x) { sn.c[c + ':' + x.id] = semMod(x); }); });
    return sn;
  }
  function carimbar() {
    if (!SNAP) { SNAP = tirarSnap(D); return; }
    var agora = Date.now(), vistos = {};
    COLS.forEach(function (c) {
      D[c].forEach(function (x) {
        var k = c + ':' + x.id; vistos[k] = 1;
        if (SNAP.c[k] !== semMod(x)) { x.mod = agora; delete D.apagados[k]; }
      });
    });
    Object.keys(SNAP.c).forEach(function (k) { if (!vistos[k]) D.apagados[k] = agora; });
    if (JSON.stringify(D.tarifaCfg) !== SNAP.cfg) D.cfgMod = agora;
    SNAP = tirarSnap(D);
  }
  function mesclar(L, R) {
    var out = JSON.parse(JSON.stringify(L));
    var tomb = Object.assign({}, L.apagados || {}), lim = Date.now() - 400 * 864e5;
    Object.keys(R.apagados || {}).forEach(function (k) { if (!(tomb[k] >= R.apagados[k])) tomb[k] = R.apagados[k]; });
    Object.keys(tomb).forEach(function (k) { if (tomb[k] < lim) delete tomb[k]; });
    COLS.forEach(function (c) {
      var mapa = {}, ordem = [];
      (L[c] || []).forEach(function (x) { mapa[x.id] = x; ordem.push(x.id); });
      (R[c] || []).forEach(function (x) {
        if (!mapa[x.id]) { mapa[x.id] = x; ordem.push(x.id); }
        else if ((x.mod || 0) > (mapa[x.id].mod || 0)) mapa[x.id] = x;   // empate: fica o deste aparelho
      });
      out[c] = JSON.parse(JSON.stringify(ordem.map(function (id) { return mapa[id]; })
        .filter(function (x) { var t = tomb[c + ':' + x.id]; return !(t && t >= (x.mod || 0)); })));
    });
    // "repetir último uso" usa a ordem de inclusão: reordena pelo carimbo
    out.usos.sort(function (a, b) { return (a.mod || 0) - (b.mod || 0) || (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0); });
    if ((R.cfgMod || 0) > (L.cfgMod || 0) && R.tarifaCfg) { out.tarifaCfg = JSON.parse(JSON.stringify(R.tarifaCfg)); out.cfgMod = R.cfgMod; }
    out.onboarding = !!(L.onboarding || R.onboarding);
    out.seeded = !!(L.seeded || R.seeded);
    out.apagados = tomb;
    return out;
  }
  function shards(d) {
    var out = { meta: JSON.stringify({ versao: d.versao, onboarding: d.onboarding, seeded: d.seeded, tarifaCfg: d.tarifaCfg, cfgMod: d.cfgMod || 0,
      medidores: d.medidores, aparelhos: d.aparelhos, apagados: d.apagados }) };
    ['leituras', 'usos'].forEach(function (c) {
      var g = {};
      d[c].forEach(function (x) { var k = c + '_' + (String(x.ts || '').slice(0, 7) || 'sem-data'); (g[k] = g[k] || []).push(x); });
      Object.keys(g).forEach(function (k) { out[k] = JSON.stringify(g[k]); });
    });
    return out;
  }
  function montar(docs) {
    var r = { medidores: [], aparelhos: [], leituras: [], usos: [], apagados: {}, cfgMod: 0 };
    Object.keys(docs).sort().forEach(function (id) {
      var v; try { v = JSON.parse(docs[id].json); } catch (e) { return; }
      if (id === 'meta') { ['onboarding', 'seeded', 'tarifaCfg', 'cfgMod', 'medidores', 'aparelhos', 'apagados'].forEach(function (k) { if (v[k] !== undefined) r[k] = v[k]; }); }
      else if (id.indexOf('leituras_') === 0 && Array.isArray(v)) r.leituras = r.leituras.concat(v);
      else if (id.indexOf('usos_') === 0 && Array.isArray(v)) r.usos = r.usos.concat(v);
    });
    return r;
  }
  function hashTxt(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + t.length; }
  function comTempo(pr, ms) { return Promise.race([pr, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tempo esgotado')); }, ms); })]); }

  var SYNC_KEY = 've_sync_' + sessao.uid, ST = {};
  try { ST = JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) {}
  ST.h = ST.h || {}; // hash de cada documento já confirmado na nuvem
  function salvarST() { try { localStorage.setItem(SYNC_KEY, JSON.stringify(ST)); } catch (e) {} }

  var N = null, FB = null, enviando = false, deNovo = false, tEnvio = null, ultimaPuxada = 0, estadoSync = 'off', erroSync = '';
  var SYNC_UI = {
    off: ['☁', 'var(--dim)', 'Nuvem: conectando…'],
    sync: ['⟳', 'var(--ciano)', 'Sincronizando…'],
    ok: ['☁', 'var(--ciano)', 'Sincronizado'],
    pendente: ['☁', 'var(--amarelo)', 'Alterações aguardando envio'],
    offline: ['📵', 'var(--amarelo)', 'Offline — tudo salvo neste aparelho; envia quando a internet voltar'],
    login: ['☁', 'var(--dim)', 'Nuvem desativada: você entrou sem internet. Saia e entre de novo com internet para sincronizar.'],
    outra: ['⚠', 'var(--vermelho)', 'A conta conectada à nuvem neste aparelho é outra. Saia e entre de novo.'],
    erro: ['⚠', 'var(--vermelho)', 'Erro ao sincronizar'],
    semnuvem: ['☁', 'var(--dim)', 'Nuvem desligada — dados só neste aparelho (faça backup em Config → Backup)']
  };
  function setSync(est, det) {
    estadoSync = est; erroSync = det ? String(det.code || det.message || det) : '';
    var u = SYNC_UI[est] || SYNC_UI.off, el = $('sync-status');
    var tit = u[2] + (est === 'ok' && ST.ultimo ? ' às ' + hora(new Date(ST.ultimo).toISOString()) : '') + (erroSync && est === 'erro' ? ': ' + erroSync : '');
    if (est === 'erro' && /permission-denied/.test(erroSync)) tit = 'A nuvem recusou o acesso (regras do Firestore). Seus dados seguem salvos neste aparelho.';
    el.textContent = u[0]; el.style.color = u[1]; el.title = tit; el.setAttribute('aria-label', tit);
    el.classList.toggle('girando', est === 'sync');
    el.hidden = est === 'semnuvem';
    if ($('c-nuvem')) $('c-nuvem').textContent = tit;
  }
  function agendarEnvio() {
    if (!FB) return;
    clearTimeout(tEnvio); setSync('pendente');
    tEnvio = setTimeout(empurrar, 1200);
  }
  async function empurrar() {
    clearTimeout(tEnvio);
    if (!FB) return;
    if (enviando) { deNovo = true; return; }
    enviando = true;
    try {
      var sh = shards(D);
      Object.keys(ST.h).forEach(function (id) { if (!(id in sh)) sh[id] = '[]'; }); // mês que ficou vazio
      var mud = Object.keys(sh).filter(function (id) { return ST.h[id] !== hashTxt(sh[id]); });
      if (!mud.length) { setSync('ok'); return; }
      if (!navigator.onLine) { setSync('offline'); return; }
      setSync('sync');
      await Promise.all(mud.map(function (id) {
        var j = sh[id];
        return comTempo(N.gravar(FB, id, j), 20000).then(function () { ST.h[id] = hashTxt(j); });
      }));
      ST.ultimo = Date.now(); salvarST(); setSync('ok');
    } catch (e) { salvarST(); setSync(navigator.onLine ? 'erro' : 'offline', e); }
    finally { enviando = false; if (deNovo) { deNovo = false; empurrar(); } }
  }
  async function puxar() {
    if (!FB) return;
    if (!navigator.onLine) { setSync('offline'); return; }
    setSync('sync');
    try {
      var docs = await comTempo(N.baixar(FB), 15000);
      ultimaPuxada = Date.now();
      Object.keys(docs).forEach(function (id) { ST.h[id] = hashTxt(docs[id].json || ''); });
      var M = Object.keys(docs).length ? mesclar(D, montar(docs)) : D;
      ADIAR_SEED = false;
      M = migrar(JSON.parse(JSON.stringify(M)));
      if (JSON.stringify(M) !== JSON.stringify(D)) { D = M; salvarLocal(); SNAP = tirarSnap(D); render(); }
      salvarST();
      await empurrar(); // sobe o que só existe neste aparelho
    } catch (e) { setSync(navigator.onLine ? 'erro' : 'offline', e); }
  }
  /* Migração (uma vez por conta neste aparelho): lê a cópia do projeto antigo "vigia-energy" — o
   * login antigo continua salvo aqui — e junta com o aparelho antes de subir tudo para o projeto
   * único. Só marca como feito se conseguiu (ou se não há login antigo do mesmo e-mail). */
  var MIGRA_KEY = 've_migrado_familia_' + sessao.uid;
  async function trazerDaNuvemAntiga() {
    try { if (localStorage.getItem(MIGRA_KEY)) return; } catch (e) { return; }
    try {
      var velho = await comTempo(import(new URL('../nuvem-antiga.js', location.href).href), 12000);
      var uv = await comTempo(velho.usuarioAtual(), 8000).catch(function () { return null; });
      if (uv && VigiaAuth.normEmail(uv.email) === sessao.email) {
        var docs = await comTempo(velho.baixar(uv.uid), 15000);
        if (Object.keys(docs).length) {
          var M = migrar(JSON.parse(JSON.stringify(mesclar(D, montar(docs)))));
          if (JSON.stringify(M) !== JSON.stringify(D)) { D = M; salvarLocal(); SNAP = tirarSnap(D); render(); }
        }
      }
      localStorage.setItem(MIGRA_KEY, new Date().toISOString());
    } catch (e) { /* sem a nuvem antiga agora: segue com o aparelho e tenta de novo depois */ }
  }
  async function iniciarNuvem() {
    if (N && FB) return puxar();
    setSync('off');
    try { N = await VigiaAuth.nuvem(); } catch (e) { setSync(e.code === 'sem-config' ? 'semnuvem' : 'offline'); return; }
    var u = await comTempo(N.usuarioAtual(), 8000).catch(function () { return null; });
    if (!u) { setSync('login'); return; }
    if (VigiaAuth.normEmail(u.email) !== sessao.email) { setSync('outra'); return; }
    FB = u.uid;
    if (ST.fbUid !== FB) { ST = { h: {}, fbUid: FB }; salvarST(); }
    await trazerDaNuvemAntiga();
    await puxar();
  }
  window.addEventListener('online', function () { iniciarNuvem(); });
  window.addEventListener('offline', function () { if (FB) setSync('offline'); });
  document.addEventListener('visibilitychange', function () {
    if (!FB) return;
    if (document.visibilityState === 'hidden') empurrar();            // saiu do app: envia já
    else if (Date.now() - ultimaPuxada > 60000) puxar();              // voltou: busca o que mudou em outro aparelho
  });
  $('sync-status').onclick = function () {
    toast($('sync-status').title.toUpperCase().slice(0, 120));
    if (FB) puxar(); else iniciarNuvem();
  };

  // versão
  $('ver').textContent = 'v' + VERSAO;
  $('c-novidades').innerHTML = 'Versão instalada: <b>' + VERSAO + '</b>' + (self.VE_NOVIDADES || []).map(function (n) {
    return '<div style="margin-top:8px"><b>v' + n.v + '</b><ul>' + n.itens.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
  }).join('');

  atualizaTsLeitura();
  aplicarModoUso(usoModo);
  if (ADIAR_SEED) {
    $('nuvem-espera').hidden = false;
    var liberar = function () {
      if (ADIAR_SEED) { ADIAR_SEED = false; D = migrar(D); salvar(); } // nuvem não respondeu: segue local
      $('nuvem-espera').hidden = true; render();
    };
    Promise.race([iniciarNuvem(), new Promise(function (r) { setTimeout(r, 12000); })]).then(liberar, liberar);
  } else { render(); iniciarNuvem(); }
  var navPosicao = 'inferior';
  try { navPosicao = localStorage.getItem(NAV_KEY) || 'inferior'; } catch (er) {}
  aplicarNavegacao(navPosicao);
  try { var aba = sessionStorage.getItem('ve_aba'); irPara(aba && ABAS.indexOf(aba) >= 0 ? aba : 'inicio'); } catch (er) { irPara('inicio'); }

  if ('serviceWorker' in navigator) {
    var tinhaControle = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('../sw.js', { scope: '../', updateViaCache: 'none' }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (tinhaControle) toast('NOVA VERSÃO INSTALADA — FECHE E ABRA O APP');
    });
  }
  window.__ve = { calcular: calcular, dados: function () { return D; }, calcularCusto: calcularCusto, detalharCusto: detalharCusto,
    tarifaPadrao: tarifaPadrao, tar: function () { return TAR; },
    mesclar: mesclar, shards: shards, montar: montar, sync: function () { return { estado: estadoSync, erro: erroSync, fb: FB, st: ST }; },
    puxar: puxar, empurrar: empurrar, validarLeitura: validarLeitura, consumoPeriodo: consumoPeriodo, alertasFaixa: alertasFaixa, calcularContaCompleta: calcularContaCompleta, valorCosip: valorCosip }; // para testes
})();
