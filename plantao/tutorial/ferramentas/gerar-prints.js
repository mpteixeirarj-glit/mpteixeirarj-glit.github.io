/* Gera os prints do guia (tutorial/img/*.webp) e a posição de cada função marcada (tutorial/marcas.js).
 *
 * Uso (na raiz do repositório, com Playwright e Python 3 instalados):
 *   node plantao/tutorial/ferramentas/gerar-prints.js
 *
 * Abre o app com DADOS DE EXEMPLO (fictícios), o login do Firebase trocado por um simulado (pasta mock/),
 * fuso de São Paulo e tela de celular (375 × 800). Para cada tela: tira o print e mede onde ficam os
 * elementos citados no guia (em % da imagem). Mudou o visual do app → rode de novo e confira o guia.
 * A data dos prints é a do dia em que o script roda (o app mostra "hoje").
 */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');

const RAIZ = path.resolve(__dirname, '../../..'), PASTA = path.resolve(__dirname, '..'), MOCK = path.join(__dirname, 'mock');
const PORTA = 8850, B = 'http://localhost:' + PORTA;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── dados de exemplo (relativos a hoje, para o calendário sempre ter o que mostrar) ── */
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const H = new Date(); H.setHours(12, 0, 0, 0);
const MES = iso(H).slice(0, 7), A = H.getFullYear(), M = H.getMonth();
const dia = (n) => iso(new Date(A, M, n, 12));
const PROX = iso(new Date(A, M + 1, 1, 12)).slice(0, 7);
const hojeN = H.getDate(), parHoje = hojeN % 2 === 0;
function demo() {
  const pl = (id, localId, d, turno, valor, extra) => ({ id, localId, data: dia(d), turno, valor, status: 'ok', recebido: null, mod: 1, forma: 'pix', ...(extra || {}) });
  return {
    v: 1, cfg: { mod: 1 },
    locais: [
      { id: 'hc', nome: 'Hospital Central', tipo: 'clt', valores: {}, regra: { tipo: 'util', n: 5, sab: true }, forma: 'contracheque', naipe: '♠', mod: 1, criadoEm: '1' },
      { id: 'jo', nome: 'Paciente Sr. José', tipo: 'homecare', valores: { dia: 250, noite: 300 }, horas: {}, regra: { tipo: 'dias', n: 5 }, forma: 'pix', naipe: '♥', mod: 1, criadoEm: '2' },
      { id: 'cs', nome: 'Clínica Sorriso', tipo: 'homecare', valores: { ab: 150, in: 150, fe: 180 }, regra: { tipo: 'semana', dow: 5 }, forma: 'transferencia', naipe: '♣', mod: 1, criadoEm: '3' },
      { id: 'up', nome: 'UPA Norte', tipo: 'clt', valores: {}, regra: { tipo: 'util', n: 5, sab: true }, forma: 'contracheque', naipe: '♦', mod: 1, criadoEm: '4' }
    ],
    plantoes: [
      pl('a1', 'jo', 6, 'dia', 250, { pagarEm: dia(11), recebido: { data: dia(11), valor: 250, forma: 'pix' } }),
      pl('a2', 'jo', 9, 'noite', 300, { pagarEm: dia(14) }),
      pl('a3', 'jo', 13, 'dia', 250, { pagarEm: dia(18) }),
      pl('a4', 'cs', 4, 'ab', 150, { pagarEm: dia(11), forma: 'transferencia' }),
      pl('a5', 'cs', 18, 'fe', 180, { pagarEm: dia(25), forma: 'transferencia' }),
      pl('a6', 'jo', 12, 'noite', 300, { pagarEm: dia(17) }),
      pl('a7', 'hc', 21, 'noite', 450, { extra: true, pagarEm: iso(new Date(A, M + 1, 7, 12)), forma: 'contracheque' }),
      pl('a8', 'jo', Math.min(hojeN + 2, 28), 'noite', 300, { pagarEm: dia(Math.min(hojeN + 2, 28)) })
    ],
    escalas: [
      { id: 'e1', localId: 'hc', mes: MES, tipo: '12x36', inicio: 1, turno: 'dia', hIni: '07:00', hFim: '19:00', mod: 1 },
      { id: 'e2', localId: 'up', mes: MES, tipo: '12x36', inicio: 2, turno: 'noite', hIni: '19:00', hFim: '07:00', mod: 1 },
      { id: 'e3', localId: 'hc', mes: PROX, tipo: '12x36', inicio: 2, turno: 'dia', hIni: '07:00', hFim: '19:00', mod: 1 },
      { id: 'e4', localId: 'up', mes: PROX, tipo: '12x36', inicio: 1, turno: 'noite', hIni: '19:00', hFim: '07:00', mod: 1 }
    ],
    trocas: [
      { id: 't1', localId: 'hc', com: 'Carla', tipo: 'simples', turno: 'dia', sai: [dia(parHoje ? hojeN + 1 : hojeN)], entra: [dia(parHoje ? hojeN : hojeN + 1)].filter((k) => k.slice(0, 7) === MES), mod: 1 },
      { id: 't2', localId: 'hc', com: 'Bruno', tipo: 'especial', modo: 'pagoPlantoes', esp: dia(25), qtd: 2, turno: 'dia', sai: [dia(25)], entra: [dia(16)], mod: 1 },
      { id: 't3', localId: 'up', com: 'Diana', tipo: 'pago', turno: 'noite', sai: [dia(8)], entra: [], valor: 280, pagarEm: dia(28), forma: 'pix', mod: 1 }
    ],
    apagados: {}
  };
}

/* ── o que fotografar: nome, como chegar e quais elementos medir (chave → seletor) ── */
const TELAS = [
  { nome: 'cadastro-local', novo: true, ir: async (p) => { await p.fill('#lf-nome', 'Paciente Sr. José'); await p.click('[data-tipo="homecare"]'); await p.fill('#lf-dia', '250'); await p.fill('#lf-noite', '300'); },
    m: { nome: '#lf-nome', tipo: '#lf-tipo', naipe: '#lf-naipe', valores: '#lf-valores .vrow', horario: '#lf-valores .vrow .hh' } },
  { nome: 'cadastro-pagamento', novo: true, ir: async (p) => { await p.fill('#lf-nome', 'Paciente Sr. José'); await p.click('[data-tipo="homecare"]'); await p.fill('#lf-dia', '250');
      await p.selectOption('#lf-regra', 'dias'); await p.fill('#lf-n', '5'); await p.dispatchEvent('#lf-n', 'input'); await p.evaluate(() => document.querySelector('#lf-clinica').scrollIntoView({ block: 'start' })); },
    m: { clinica: '#lf-clinica summary', regra: '#lf-regra', forma: '#lf-forma', previa: '#lf-prev', salvar: '#lf-salvar' } },
  { nome: 'cadastro-clt', novo: true, ir: async (p) => { await p.fill('#lf-nome', 'Hospital Central'); await p.click('[data-tipo="clt"]'); },
    m: { tipo: '#lf-tipo', nota: '#lf-clt-nota', pag: '#lf-pag-t' } },
  { nome: 'topo', clip: 'header', ir: async () => {},
    m: { olho: 'header .olho', titulo: 'header h1', versao: '#versao-topo', nuvem: '#sync-status', relogio: '#relogio', hub: 'header .hbtn[href="/hub/"]' } },
  { nome: 'inicio', ir: async () => {},
    m: { onde: '#app .card.onde', navmes: '#app .navper', cal: '#app .cal', hoje: '#app .cal button.hoje', esc: '#app .cal button.esc', conf: '#app .cal button.conf', troca: '#app .cal button.esc-sai', fab: '#fab', nav: '#bottom-nav' } },
  { nome: 'inicio-escala', ir: async (p) => { await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#app .card h2')).find((h) => /ESCALA DE/.test(h.textContent)); c.closest('.card').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }); },
    m: { escala: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /ESCALA DE/.test(h.textContent)).closest('.card'),
      emprego: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /ESCALA DE/.test(h.textContent)).closest('.card').querySelector('[data-es-edit]'),
      trocasmes: '#app [data-troca]', resumo: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /RESUMO DO MÊS/.test(h.textContent)).closest('.card') } },
  { nome: 'inicio-plantoes', ir: async (p) => { await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#app .card h2')).find((h) => /PLANTÕES DO MÊS/.test(h.textContent)); c.closest('.card').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }); },
    m: { lista: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /PLANTÕES DO MÊS/.test(h.textContent)).closest('.card'), item: '#app .pl[data-edit]', pdf: '#app [data-pdf]' } },
  { nome: 'dia-turno', ir: async (p) => { await p.click('#app .cal button.conf'); await espera(250); },
    m: { escaladia: '#folha-box .pl.esc-l', trocar: '#folha-box [data-f-trocar]', conflito: '#folha-box .alerta-conf', ja: '#folha-box [data-f-edit]', grandes: '#folha-box .turno-grande', mini: '#folha-box .turno-mini' } },
  { nome: 'dia-onde', ir: async (p) => { await p.click('.cal [data-cal="' + dia(Math.min(hojeN + 3, 27)) + '"]'); await espera(200); await p.click('[data-f-passo-turno="noite"]'); await espera(200); },
    m: { pergunta: '#folha-box .perfis', local: '#folha-box [data-f-escolhe-local]', novo: '#folha-box [data-f="novo-local"]', voltar: '#folha-box [data-f="voltar"]' } },
  { nome: 'dia-dados', ir: async (p) => { await p.click('.cal [data-cal="' + dia(Math.min(hojeN + 3, 27)) + '"]'); await espera(200); await p.click('[data-f-passo-turno="noite"]'); await espera(200);
      await p.click('[data-f-escolhe-local="jo"]'); await espera(250); await p.evaluate(() => { document.querySelector('#folha-box').scrollTop = 120; }); },
    m: { turnos: '#folha-box .turnos', data: '#ff-data', valor: '#ff-valor', horas: '#ff-hi', aviso: '#folha-box .alerta-emenda, #folha-box .alerta-conf', pag: '#ff-prev', mudar: '#ff-pagbox summary', salvar: '#folha-box [data-f="salvar"]', outro: '#folha-box [data-f="outro"]' } },
  { nome: 'editar', ir: async (p) => { await p.evaluate(() => { const e = document.querySelector('#app .pl[data-edit]'); e.click(); }); await espera(250); await p.evaluate(() => { document.querySelector('#folha-box').scrollTop = 9999; }); },
    m: { cancelado: '#folha-box [data-f="cancelar"]', excluir: '#folha-box [data-f="excluir"]', salvar: '#folha-box [data-f="salvar"]' } },
  { nome: 'menu-mais', ir: async (p) => { await p.click('#fab'); await espera(250); },
    m: { hc: '[data-f-menu="hc"]', clt: '[data-f-menu="clt"]', troca: '[data-f-menu="troca"]', escala: '[data-f-menu="escala"]' } },
  { nome: 'extra-clt', ir: async (p) => { await p.click('#fab'); await p.click('[data-f-menu="clt"]'); await p.click('[data-f-passo-turno="noite"]'); await espera(200);
      const v = await p.$('[data-f-escolhe-local="hc"]'); if (v) { await v.click(); await espera(200); } },
    m: { nota: '#folha-box .nota-clt', valor: '#ff-valor', salvar: '#folha-box [data-f="salvar"]' } },
  { nome: 'troca-simples', ir: async (p) => { await p.click('#app .cal button.esc'); await espera(200); await p.click('#folha-box [data-f-trocar]'); await espera(200); await p.fill('#tr-com', 'Carla'); },
    m: { tipos: '#folha-box .chips', com: '#tr-com', turno: '#folha-box .turnos', sai: '#tr-sai', entra: '#tr-entra' } },
  { nome: 'troca-especial', ir: async (p) => { await p.click('#app .cal button.esc'); await espera(200); await p.click('#folha-box [data-f-trocar]'); await espera(200); await p.click('[data-tr-tipo="especial"]'); await p.fill('#tr-com', 'Bruno');
      await p.evaluate(() => { document.querySelector('#folha-box').scrollTop = 260; }); },
    m: { esp: '#tr-esp', modos: '#folha-box .perfis', qtd: '#tr-qtd' } },
  { nome: 'troca-paga', ir: async (p) => { await p.click('#app .cal button.esc'); await espera(200); await p.click('#folha-box [data-f-trocar]'); await espera(200); await p.click('[data-tr-tipo="pago"]'); await espera(150); await p.fill('#tr-com', 'Diana'); await p.fill('#tr-valor', '280,00');
      await p.evaluate(() => { document.querySelector('#tr-sai').scrollIntoView({ block: 'center' }); }); },
    m: { tipo: '[data-tr-tipo="pago"]', sai: '#tr-sai', valor: '#tr-valor', pag: '#tr-pag' } },
  { nome: 'escala-form', ir: async (p, c) => { await c.ir('escala', { edit: 'hc|' + PROX }); await espera(200); },
    m: { tipo: '.escala-q .chips', inicio: '.escala-q [data-es-ini]', outro: '#es-ini', turno: '.escala-q .turnos', horario: '#es-hi', previa: '#es-prev', conf: '#es-conf', salvar: '[data-es-salvar]' } },
  { nome: 'escala-diarista', ir: async (p, c) => { await c.ir('escala', { edit: 'up|' + PROX }); await espera(200); await p.click('[data-es-tipo="diarista"]'); await espera(200); },
    m: { tipo: '[data-es-tipo="diarista"]', dows: '.escala-q .dows', previa: '#es-prev' } },
  { nome: 'escala-trocas', ir: async (p, c) => { await c.ir('escala'); },
    m: { lista: '#app [data-es-edit]', outro: '#app [data-local-tipo="clt"]', conflitos: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /CONFLITOS/.test(h.textContent)), pend: () => Array.from(document.querySelectorAll('#app h3')).find((h) => /PENDÊNCIAS/.test(h.textContent)) } },
  { nome: 'semana', ir: async (p) => { await p.click('nav [data-tela="semana"]'); },
    m: { navsem: '#app .navper', esc: '#app .bloco.esc-b', plantao: '#app .bloco[data-edit]', mais: '#app .mais-dia' } },
  { nome: 'resumo', ir: async (p) => { await p.click('nav [data-tela="mes"]'); },
    m: { atalhos: '#app .atalhos-pl', navmes: '#app .navper', numeros: '#app .stats', receber: () => Array.from(document.querySelectorAll('#app .card h2')).find((h) => /PRÓXIMOS/.test(h.textContent)).closest('.card') } },
  { nome: 'receber', ir: async (p) => { await p.click('nav [data-tela="receber"]'); },
    m: { total: '#app .card h2 + *', atraso: '#app .grupo.atraso', recebi: '#app [data-recebi]', tag: '#app .grupo .tag' } },
  { nome: 'recebi', ir: async (p) => { await p.click('nav [data-tela="receber"]'); await p.click('#app [data-recebi]'); await espera(200); },
    m: { valor: '#modal-campos input', data: '#modal-campos input[type="date"]', forma: '#modal-campos select', ok: '#modal-sim' } },
  { nome: 'mais', ir: async (p) => { await p.click('nav [data-tela="mais"]'); },
    m: { locais: '[data-ir="locais"]', escala: '[data-ir="escala"]', fonte: '[data-ir="fonte"]', tutorial: '[data-ir="tutorial"]', pdf: '[data-ir="pdf"]', conta: '[data-ir="conta"]', backup: '[data-ir="backup"]', sobre: '[data-ir="sobre"]', hub: '#app a.mais-item' } },
  { nome: 'locais', ir: async (p, c) => { await c.ir('locais'); }, m: { item: '#app .pl[data-local]', novo: '#app [data-local="novo"]' } },
  { nome: 'fonte', ir: async (p, c) => { await c.ir('fonte'); }, m: { opcoes: '#app .perfis', exemplo: '#app .prev-pag' } },
  { nome: 'fonte-grande', fonte: 'g', ir: async () => {}, m: {} },
  { nome: 'tutorial', ir: async (p, c) => { await c.ir('tutorial'); }, m: { rapido: '[data-tour="treino-rapido"]', completo: '[data-tour="treino"]', clt: '[data-tour="treino-clt"]', dois: '[data-tour="treino-dois"]', tour: '[data-tour="tour"]', guia: '[data-tour="guia"]' } },
  { nome: 'tour', ir: async (p, c) => { await c.tour(); await espera(300); await p.click('[data-t="prox"]'); await espera(250); await p.click('[data-t="prox"]'); await espera(500); },
    m: { caixa: '.tour-alvo', seta: '.tour-seta', balao: '.tour-balao', pular: '[data-t="pular"]', prox: '[data-t="prox"]' } },
  { nome: 'treino', ir: async (p, c) => { await c.ir('tutorial'); await p.click('[data-tour="treino"]'); await espera(400); await p.click('[data-t="prox"]'); await espera(700);
      const b = await p.evaluate(() => { const r = document.querySelector('.tour-alvo').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(b[0], b[1]); await espera(900); },
    m: { caixa: '.tour-alvo', balao: '.tour-balao', faca: '.tour-balao .tour-faca', sair: '[data-t="pular"]' } },
  { nome: 'treino-clt', ir: async (p, c) => { await c.ir('tutorial'); await p.click('[data-tour="treino-clt"]'); await espera(400); await p.click('[data-t="prox"]'); await espera(500);
      await p.click('[data-t="prox"]'); await espera(900); },
    m: { caixa: '.tour-alvo', balao: '.tour-balao', form: '#app .escala-q h2' } },
  { nome: 'treino-dois', ir: async (p, c) => {   // faz o treino de verdade até o passo "toque num dia com ⚠"
      const toca = async () => { await espera(500); const b = await p.evaluate(() => { const r = document.querySelector('.tour-alvo').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(b[0], b[1]); await espera(700); };
      const prox = async () => { await p.click('[data-t="prox"]'); await espera(500); };
      await c.ir('tutorial'); await p.click('[data-tour="treino-dois"]'); await espera(400);
      await prox(); await toca(); await toca(); await toca();
      await p.click('#lf-nome'); await p.keyboard.type('UPA Norte'); await espera(400); await prox(); await toca();
      await prox(); await toca(); await prox(); await toca(); await prox(); await espera(600); },
    m: { caixa: '.tour-alvo', balao: '.tour-balao' } },
  { nome: 'treino-fim', ir: async (p, c) => { await c.ir('tutorial'); await p.click('[data-tour="treino"]'); await espera(300);
      await p.evaluate(() => { /* pula direto para o último passo, só para o print */ document.querySelector('[data-t="prox"]').click(); }); await espera(300);
      for (let i = 0; i < 20 && !/CONCLU/.test(await p.textContent('.tour-t')); i++) { await p.evaluate(() => window.__vp.tourPasso(99)); await espera(200); } },
    m: { balao: '.tour-balao', fechar: '[data-t="prox"]' } },
  { nome: 'pdf', ir: async (p, c) => { await c.ir('pdf'); }, m: { mes: '#pdf-mes', gerar: '#b-pdf' } },
  { nome: 'conta', ir: async (p, c) => { await c.ir('conta'); }, m: { entrar: '#b-entrar' } },
  { nome: 'backup', ir: async (p, c) => { await c.ir('backup'); }, m: { baixar: '#b-exp', restaurar: '#b-imp' } }
];

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORTA)], { cwd: RAIZ, stdio: 'ignore' }); await espera(1000);
  const nav = await chromium.launch({ args: ['--lang=pt-BR'], env: Object.assign({}, process.env, { LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' }) });   // data/hora no formato brasileiro
  const MARCAS = {};
  try {
    for (const T of TELAS) {
      const ctx = await nav.newContext({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', colorScheme: 'dark' });
      await ctx.route(/firebasejs\/10\.12\.0\/firebase-(app|auth|firestore)\.js/, (r) => {
        const f = { app: 'app.js', auth: 'auth.js', firestore: 'fs.js' }[r.request().url().match(/firebase-(\w+)\.js/)[1]];
        r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(MOCK, f), 'utf8') });
      });
      await ctx.addInitScript(([d, novo, fonte]) => {
        if (sessionStorage.getItem('pr_ok')) return; sessionStorage.setItem('pr_ok', '1');
        localStorage.setItem('vp_tour', '1'); if (fonte) localStorage.setItem('vp_fonte', fonte);
        if (!novo) localStorage.setItem('vp_dados', d);
      }, [JSON.stringify(demo()), !!T.novo, T.fonte || '']);
      const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message));
      await p.goto(B + '/plantao/'); await espera(1300);
      const ctl = { ir: (t, a) => p.evaluate(([t, a]) => window.__vp.ir(t, a), [t, a || null]), tour: () => p.evaluate(() => window.__vp.tour()) };
      await T.ir(p, ctl); await espera(450);
      await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; });
      const area = T.clip ? await p.$eval(T.clip, (e) => { const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top), width: 375, height: Math.ceil(r.height) }; }) : { x: 0, y: 0, width: 375, height: 800 };
      const png = path.join(PASTA, 'img', T.nome + '.png');
      await p.screenshot({ path: png, clip: area });
      const pos = {};
      for (const [k, sel] of Object.entries(T.m)) {
        const r = await p.evaluate(([sel, fn]) => {
          const el = fn ? (new Function('return (' + sel + ')()'))() : document.querySelector(sel);
          if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? [b.left, b.top, b.width, b.height] : null;
        }, [String(sel), typeof sel === 'function']);
        if (!r) { console.log('  (sem ' + k + ' em ' + T.nome + ')'); continue; }
        const x = Math.max(0, r[0]) - area.x, y = Math.max(area.y, r[1]) - area.y, w = Math.min(r[0] + r[2], 375) - Math.max(0, r[0]), h = Math.min(r[1] + r[3], area.y + area.height) - Math.max(area.y, r[1]);
        if (w <= 2 || h <= 2) { console.log('  (' + k + ' fora do print ' + T.nome + ')'); continue; }
        pos[k] = [x, y, w, h].map((v, i) => +(100 * v / (i % 2 ? area.height : area.width)).toFixed(2));
      }
      MARCAS[T.nome] = { w: area.width, h: area.height, m: pos };
      // WebP (bem menor que PNG, nítido em tela de celular)
      execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], "WEBP", quality=86, method=6)', png, png.replace(/\.png$/, '.webp')]);
      fs.unlinkSync(png);
      console.log((erros.length ? 'ERRO ' : 'ok   ') + T.nome + ' · ' + Object.keys(pos).length + '/' + Object.keys(T.m).length + ' marcas' + (erros.length ? ' ' + erros : ''));
      await ctx.close();
    }
  } finally { await nav.close(); srv.kill(); }
  fs.writeFileSync(path.join(PASTA, 'marcas.js'), '/* gerado por ferramentas/gerar-prints.js — não editar à mão */\nwindow.MARCAS = ' + JSON.stringify(MARCAS) + ';\n');
  console.log('pronto: ' + TELAS.length + ' prints');
})();
