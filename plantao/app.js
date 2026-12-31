/* Vigia Plantão — app (v1.0.0). JavaScript puro, sem build.
 *
 * Modelo de dados (localStorage 'vp_dados'; nuvem usuarios/{uid}/plantao/dados):
 *   cfg      { perfil (legado, sem uso desde a v1.5.2), mod }
 *   locais   [{ id, nome, tipo: 'homecare'|'clt', valores: { dia, noite, h24, diaria },
 *               regra: { tipo, n, dia, dow, fecha }, forma, arquivado, mod }]
 *   plantoes [{ id, localId, data 'AAAA-MM-DD' (dia em que COMEÇOU), turno, valor, extra (CLT),
 *               pagarEm 'AAAA-MM-DD' | null, forma, status 'ok'|'cancelado',
 *               recebido: { data, valor, forma } | null, obs, mod }]
 *   apagados { id: ms }   ← lápides: exclusões viajam pela nuvem
 * Toda alteração de item carimba x.mod = Date.now(); a nuvem mescla item a item (vence o mod maior).
 * Valores BRUTOS (decisão do dono, 30/12/2026). Só chaves vp_ no localStorage; nunca localStorage.clear(). */
'use strict';
(function () {
  const VERSAO = self.VP_VERSAO || '?';
  const LS = 'vp_dados', LS_SYNC = 'vp_sync';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const novoId = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return a[0].toString(36) + a[1].toString(36); };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dt = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
  const hoje = () => iso(new Date());
  const somaDias = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
  const dataBr = (s, ano) => { const p = s.split('-'); return p[2] + '/' + p[1] + (ano ? '/' + p[0] : ''); };
  const diasEntre = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
  const DOW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const DOW_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function numero(t) {
    t = String(t == null ? '' : t).trim().replace(/\s|R\$/g, '');
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    const v = parseFloat(t); return isNaN(v) ? NaN : v;
  }
  const fmtNum = (v) => (v || v === 0) ? String(v).replace('.', ',') : '';

  const TURNOS = {
    dia: { e: '☀️', n: 'Dia', d: 'plantão diurno' },
    noite: { e: '🌙', n: 'Noite', d: 'plantão noturno' },
    h24: { e: '24h', n: '24 h', d: 'plantão de 24 horas' },
    diaria: { e: '💼', n: 'Diarista', d: 'diarista (expediente, ex.: 8h–17h)' },
    ab: { e: '🌅', n: 'Abertura', d: 'turno de abertura da clínica' },
    in: { e: '🌤️', n: 'Intermed.', d: 'turno intermediário da clínica' },
    fe: { e: '🌇', n: 'Fechamento', d: 'turno de fechamento da clínica' }
  };
  const ORDEM_T = ['dia', 'noite', 'h24', 'diaria', 'ab', 'in', 'fe'];
  const T_BASE = ['dia', 'noite', 'h24', 'diaria'], T_CLINICA = ['ab', 'in', 'fe'];
  /* Horário padrão de cada turno; cada local pode ter o seu (locais[].horas[turno] = [ini, fim]) e cada plantão também. */
  const HORA_PADRAO = { dia: ['07:00', '19:00'], noite: ['19:00', '07:00'], h24: ['07:00', '07:00'], diaria: ['08:00', '17:00'],
    ab: ['07:00', '13:00'], in: ['11:00', '17:00'], fe: ['15:00', '21:00'] };
  const horaDe = (l, t) => (l && l.horas && l.horas[t]) || HORA_PADRAO[t] || ['', ''];
  /* Símbolo de cada local (naipes do baralho, v1.5.0). Sem escolha: um por ordem de cadastro. */
  const NAIPES = ['♠', '♥', '♦', '♣', '♤', '♡', '♢', '♧'];
  const VERMELHOS = '♥♦♡♢';
  function naipeDe(l) {
    if (!l) return '';
    if (l.naipe && NAIPES.indexOf(l.naipe) >= 0) return l.naipe;
    const ord = D.locais.slice().sort((a, b) => (a.criadoEm || a.id) < (b.criadoEm || b.id) ? -1 : 1);
    return NAIPES[Math.max(0, ord.indexOf(l)) % NAIPES.length];
  }
  const naipeHtml = (n) => n ? '<span class="naipe' + (VERMELHOS.indexOf(n) >= 0 ? ' vm' : '') + '" aria-hidden="true">' + n + '</span>' : '';
  const nl = (id) => naipeHtml(naipeDe(local(id))) + esc(nomeLocal(id));
  /* Ícone do turno em HTML: sol, lua e o selo "24h" (v1.2.0). Em texto puro (toast) vale TURNOS[t].e. */
  const ic = (t) => t === 'h24' ? '<span class="i24">24h</span>' : (TURNOS[t] || TURNOS.dia).e;
  const FORMAS = { pix: 'Pix', transferencia: 'Transferência', deposito: 'Depósito', dinheiro: 'Dinheiro', contracheque: 'Contracheque', outro: 'Outro' };
  const TIPOS = {
    homecare: { e: '🏠', n: 'Homecare', d: 'Atendimento domiciliar ou avulso: recebe por plantão ou diária' },
    clt: { e: '🏥', n: 'CLT', d: 'Emprego com carteira: plantões da escala (no salário) e extras no contracheque' }
  };
  /* Regras de pagamento: a pessoa escolhe e define (pedido do dono). Feriados não entram na conta. */
  const REGRAS = {
    nodia: { n: 'No dia do plantão' },
    dias: { n: 'Alguns dias depois do plantão' },
    semana: { n: 'Toda semana, num dia fixo' },
    mesSeg: { n: 'Dia fixo do mês seguinte' },
    mesmo: { n: 'Dia fixo do mesmo mês' },
    fecha: { n: 'Fechamento mensal (fecha num dia, paga em outro)' },
    util: { n: 'Dia útil do mês seguinte (ex.: 5º dia útil)' }
  };
  /* Feriados nacionais (fixos + Sexta-feira Santa). Estaduais/municipais não entram: a data pode ser ajustada no plantão. */
  function pascoa(a) {
    const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
    const i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
    const mes = Math.floor((i + m - 7 * n + 114) / 31), dia = ((i + m - 7 * n + 114) % 31) + 1;
    return new Date(a, mes - 1, dia, 12);
  }
  function feriado(d) {
    const md = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if (['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].indexOf(md) >= 0) return true;
    const sf = pascoa(d.getFullYear()); sf.setDate(sf.getDate() - 2);
    return iso(sf) === iso(d);
  }
  function diaDoMes(ano, mes, dia) { const ult = new Date(ano, mes + 1, 0).getDate(); return iso(new Date(ano, mes, Math.min(dia, ult), 12)); }
  /** Data do pagamento de um plantão feito em `data`, pela regra do local. */
  function calcPagamento(data, r) {
    if (!r || !r.tipo) return null;
    const d = dt(data), a = d.getFullYear(), m = d.getMonth();
    switch (r.tipo) {
      case 'nodia': return data;
      case 'dias': return somaDias(data, Math.max(0, r.n | 0));
      case 'semana': { let k = ((r.dow | 0) - d.getDay() + 7) % 7; if (k === 0) k = 7; return somaDias(data, k); }
      case 'mesSeg': return diaDoMes(a, m + 1, r.dia | 0 || 1);
      case 'mesmo': return (r.dia | 0) >= d.getDate() ? diaDoMes(a, m, r.dia | 0) : diaDoMes(a, m + 1, r.dia | 0 || 1);
      case 'fecha': return diaDoMes(a, m + ((d.getDate() <= (r.fecha | 0)) ? 1 : 2), r.dia | 0 || 1);
      case 'util': {
        // CLT (salário): sábado conta como dia útil; domingos e feriados não. Sem "sab": segunda a sexta.
        let x = new Date(a, m + 1, 1, 12), c = 0;
        for (let i = 0; i < 45; i++) { const w = x.getDay(); if (w > 0 && (w < 6 || r.sab) && !feriado(x) && ++c >= Math.max(1, r.n | 0)) return iso(x); x.setDate(x.getDate() + 1); }
        return iso(x);
      }
    }
    return null;
  }
  function textoRegra(r) {
    if (!r || !r.tipo) return 'sem regra de pagamento';
    switch (r.tipo) {
      case 'nodia': return 'paga no dia do plantão';
      case 'dias': return 'paga ' + (r.n | 0) + ' dia(s) depois do plantão';
      case 'semana': return 'paga toda ' + DOW_L[r.dow | 0] + ' (os plantões da semana anterior)';
      case 'mesSeg': return 'paga dia ' + (r.dia | 0) + ' do mês seguinte';
      case 'mesmo': return 'paga dia ' + (r.dia | 0) + ' do mesmo mês (se já passou, no mês seguinte)';
      case 'fecha': return 'fecha dia ' + (r.fecha | 0) + ' e paga dia ' + (r.dia | 0) + ' do mês seguinte';
      case 'util': return 'paga no ' + (r.n | 0) + 'º dia útil do mês seguinte' + (r.sab ? ' (sábado conta)' : '');
    }
    return '';
  }

  // ═════════ dados ═════════
  function vazio() { return { v: 1, cfg: { perfil: null, mod: 0 }, locais: [], plantoes: [], escalas: [], trocas: [], apagados: {} }; }
  function normalizar(d) {
    const v = vazio(); d = d && typeof d === 'object' ? d : {};
    v.cfg = Object.assign(v.cfg, d.cfg || {});
    v.locais = Array.isArray(d.locais) ? d.locais.filter((x) => x && x.id) : [];
    v.plantoes = Array.isArray(d.plantoes) ? d.plantoes.filter((x) => x && x.id && x.data) : [];
    v.escalas = Array.isArray(d.escalas) ? d.escalas.filter((x) => x && x.id && x.mes) : [];
    v.trocas = Array.isArray(d.trocas) ? d.trocas.filter((x) => x && x.id) : [];
    v.apagados = d.apagados && typeof d.apagados === 'object' ? d.apagados : {};
    return v;
  }
  let D = (() => { try { return normalizar(JSON.parse(localStorage.getItem(LS))); } catch (e) { return vazio(); } })();
  const veioNovato = !D.locais.length && !D.plantoes.length;   // abriu sem nada: usuário novo (ganha o tour)
  let TREINO = null;   // treino prático: { D: dados de verdade } enquanto D tem os dados de exemplo
  function persistir() { if (TREINO) return; try { localStorage.setItem(LS, JSON.stringify(D)); } catch (e) { toast('Não foi possível salvar neste aparelho', 'erro'); } }
  function salvar() { persistir(); agendarEnvio(); }
  const toque = (x) => { x.mod = Date.now(); return x; };
  const local = (id) => D.locais.find((l) => l.id === id);
  const nomeLocal = (id) => (local(id) || {}).nome || 'Local apagado';
  const locaisAtivos = () => D.locais.filter((l) => !l.arquivado);
  const valido = (p) => p.status !== 'cancelado';
  const plantoesDe = (de, ate) => D.plantoes.filter((p) => p.data >= de && p.data <= ate).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : ORDEM_T.indexOf(a.turno) - ORDEM_T.indexOf(b.turno));
  const valorRecebido = (p) => p.recebido ? (p.recebido.valor != null ? p.recebido.valor : p.valor) : 0;

  // ═════════ ESCALA CLT (par/ímpar) E TROCAS (v1.3.0) ═════════
  /* Escala 12x36 por local CLT e por MÊS: { id, localId, mes 'AAAA-MM', inicio (dia do 1º plantão), turno 'dia'|'noite',
   *   hIni, hFim, semEscala }. Plantão em dia sim, dia não a partir de `inicio` → paridade do dia (par/ímpar).
   * Pergunta-se todo mês porque, em mês de 31 dias, a paridade vira (31 e 1 são ímpares seguidos).
   * Troca: { id, localId, com, tipo 'simples'|'especial', modo (especial: pagoPlantoes|receboPlantoes|pagoCash|receboCash),
   *   esp (data especial), sai [dias que EU deixo de fazer], entra [dias que EU faço no lugar], qtd, valor, plantaoId, turno, obs }.
   * Os dias da escala são PREVISTOS (não viram plantão lançado, valor zero, já estão no salário). */
  /* Tipos de escala (v1.4.0): trabalha 1 dia a cada `ciclo` dias. */
  const ESCALAS = {
    '12x36': { ciclo: 2, turnos: ['dia', 'noite'], d: '12 h de trabalho, 36 h de folga · dia sim, dia não' },
    '24x48': { ciclo: 3, turnos: ['h24'], d: '24 h de trabalho, 48 h de folga · 1 dia a cada 3' },
    '12x60': { ciclo: 3, turnos: ['dia', 'noite'], d: '12 h de trabalho, 60 h de folga · 1 dia a cada 3' },
    fixos: { ciclo: 1, semanal: true, n: 'dias fixos', turnos: ['dia', 'noite', 'h24'], d: 'plantão nos mesmos dias da semana (ex.: toda terça e sexta), de dia, de noite ou 24 h · vale também nos feriados · no salário, sem valor' },
    diarista: { ciclo: 1, semanal: true, folgaFeriado: true, turnos: ['diaria'], d: 'expediente nos dias da semana escolhidos (ex.: seg a sex, 8h–17h); feriados nacionais de folga' }
  };
  const semanal = (e) => !!ESCALAS[tipoEsc(e)].semanal;
  const nomeEsc = (k) => ESCALAS[k].n || k;
  const dowsDe = (e) => Array.isArray(e && e.dows) && e.dows.length ? e.dows : [1, 2, 3, 4, 5];
  const DOW_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function textoDows(ds) {
    const s = ds.slice().sort();
    if (s.join() === '1,2,3,4,5') return 'seg a sex'; if (s.join() === '1,2,3,4,5,6') return 'seg a sáb';
    return s.map((d) => DOW_C[d]).join(', ');
  }
  const tipoEsc = (e) => ESCALAS[e && e.tipo] ? e.tipo : '12x36';
  const ciclo = (e) => ESCALAS[tipoEsc(e)].ciclo;
  function textoEscala(e) {
    if (e.semEscala) return 'sem escala';
    if (semanal(e)) return (tipoEsc(e) === 'fixos' ? 'Dias fixos · ' + TURNOS[e.turno || 'dia'].n.toLowerCase() + ' · ' : 'Diarista · ') + textoDows(dowsDe(e)) + (e.inicio > 1 ? ' a partir do dia ' + e.inicio : '') + (e.hIni ? ' · ' + hm(e.hIni) + '–' + hm(e.hFim) : '');
    const c = ciclo(e);
    return tipoEsc(e) + ' · ' + (c === 2 ? 'dias ' + (e.inicio % 2 ? 'ímpares' : 'pares') + ' a partir do dia ' + e.inicio : 'a cada 3 dias a partir do dia ' + e.inicio) + (e.hIni ? ' · ' + hm(e.hIni) + '–' + hm(e.hFim) : '');
  }
  const escalaDe = (localId, mes) => D.escalas.find((e) => e.localId === localId && e.mes === mes);
  const locaisCLT = () => locaisAtivos().filter((l) => l.tipo === 'clt');
  const diasNoMes = (mes) => new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();
  const mesVizinho = (mes, n) => iso(new Date(+mes.slice(0, 4), +mes.slice(5, 7) - 1 + n, 1, 12)).slice(0, 7);
  const hm = (t) => { const p = String(t || '').split(':'); return p[0] ? p[0] + 'h' + (p[1] && p[1] !== '00' ? p[1] : '') : ''; };
  /** Continua a alternância do mês anterior (dia sim, dia não): devolve o dia sugerido para o 1º plantão. */
  function sugerirInicio(localId, mes) {
    const ant = mesVizinho(mes, -1), e = escalaDe(localId, ant);
    if (!e || e.semEscala) return null;
    if (semanal(e)) return 1;
    const ult = diasNoMes(ant), c = ciclo(e); let d = e.inicio; while (d + c <= ult) d += c;
    return d + c - ult;
  }
  function trocasDoDia(k, campo) { return D.trocas.filter((t) => (t[campo] || []).indexOf(k) >= 0); }
  /** O que a pessoa tem de escala/troca num dia: [{ localId, tipo: 'escala'|'sai'|'entra', turno, hIni, hFim, troca }]. */
  function escalaNoDia(k) {
    const mes = k.slice(0, 7), d = +k.slice(8), out = [], vistos = {};
    D.escalas.forEach((e) => {
      if (e.mes !== mes || e.semEscala || !local(e.localId) || d < e.inicio) return;
      if (semanal(e) ? (dowsDe(e).indexOf(dt(k).getDay()) < 0 || (ESCALAS[tipoEsc(e)].folgaFeriado && feriado(dt(k)))) : (d - e.inicio) % ciclo(e)) return;
      const t = trocasDoDia(k, 'sai').find((x) => x.localId === e.localId);
      if (t) vistos[t.id] = 1;
      out.push({ localId: e.localId, tipo: t ? 'sai' : 'escala', turno: e.turno, hIni: e.hIni, hFim: e.hFim, troca: t });
    });
    trocasDoDia(k, 'sai').forEach((t) => { if (!vistos[t.id]) out.push({ localId: t.localId, tipo: 'sai', turno: t.turno || 'dia', troca: t }); });
    trocasDoDia(k, 'entra').forEach((t) => {
      const e = escalaDe(t.localId, mes) || {}, tu = t.turno || e.turno || 'dia';
      out.push({ localId: t.localId, tipo: 'entra', turno: tu, hIni: e.turno === tu ? e.hIni : horaDe(local(t.localId), tu)[0], hFim: e.turno === tu ? e.hFim : horaDe(local(t.localId), tu)[1], troca: t });
    });
    return out;
  }
  /* Dois empregos (v1.4.0): horários de cada compromisso em minutos a partir da 0h do dia k (inclui o que veio
   * do dia anterior, ex.: noite 19h–07h). Sobrepõe = CONFLITO (precisa trocar ou pagar); encosta = dia EMENDADO. */
  const minutos = (t) => { const p = String(t || '').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); };
  const horaPl = (p) => p.hIni && p.hFim ? [p.hIni, p.hFim] : horaDe(local(p.localId), p.turno);
  let ignorar = null;   // plantão em edição (não conflita consigo mesmo)
  function compromissos(k) {
    const out = [];
    [[somaDias(k, -1), -1440], [k, 0]].forEach(([dia, off]) => {
      const add = (localId, turno, hI, hF, origem) => {
        if (!hI || !hF) return;
        let a = off + minutos(hI), b = off + minutos(hF); if (b <= a) b += 1440;
        if (b > 0) out.push({ localId: localId, turno: turno, ini: a, fim: b, hIni: hI, hFim: hF, hoje: off === 0, origem: origem });
      };
      escalaNoDia(dia).forEach((x) => { if (x.tipo !== 'sai') { const h = horaDe(local(x.localId), x.turno); add(x.localId, x.turno, x.hIni || h[0], x.hFim || h[1], x.tipo); } });
      plantoesDe(dia, dia).forEach((p) => { if (valido(p) && !p.trocaId && p.id !== ignorar) { const h = horaPl(p); add(p.localId, p.turno, h[0], h[1], 'plantao'); } });
    });
    return out;
  }
  function conflitosNoDia(k) {
    const C = compromissos(k), conf = [], emenda = [];
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j];
      if (a.localId === b.localId || (!a.hoje && !b.hoje)) continue;
      if (a.ini < b.fim && b.ini < a.fim) conf.push([a, b]);
      else if (a.fim === b.ini || b.fim === a.ini) emenda.push(a.fim === b.ini ? [a, b] : [b, a]);
    }
    return { conf: conf, emenda: emenda };
  }
  function conflitosDoMes(mes, soLocal) {
    const r = [];
    for (let d = 1, u = diasNoMes(mes); d <= u; d++) {
      const k = mes + '-' + pad(d), c = conflitosNoDia(k);
      const f = (par) => !soLocal || par[0].localId === soLocal || par[1].localId === soLocal;
      if (c.conf.some(f) || c.emenda.some(f)) r.push({ k: k, conf: c.conf.filter(f), emenda: c.emenda.filter(f) });
    }
    return r;
  }
  /** Conflito do plantão em edição na folha (F) com escala e outros plantões. */
  function conflitoDoLancamento() {
    if (!F || !F.data || !F.turno || !F.hIni || !F.hFim) return '';
    const fake = { id: '_novo', localId: F.localId, data: F.data, turno: F.turno, hIni: F.hIni, hFim: F.hFim, status: 'ok', valor: 0 };
    const bak = D.plantoes; ignorar = F.editId || null;
    D.plantoes = bak.concat([fake]);
    try {
      const c = conflitosNoDia(F.data), env = (par) => par[0].localId === F.localId || par[1].localId === F.localId;
      const cf = c.conf.filter(env).filter((par) => par.some((x) => x.origem === 'plantao' && x.localId === F.localId && x.hIni === F.hIni));
      const em = c.emenda.filter(env);
      const nm = (x) => nl(x.localId) + ' ' + hhmm(x);
      return cf.map((par) => { const o = par[0].localId === F.localId ? par[1] : par[0]; return '<div class="alerta-conf"><b>⚠ BATE COM ' + (o.origem === 'plantao' ? 'OUTRO PLANTÃO' : 'A ESCALA') + '</b><br>' + nm(o) + '. Ajuste o horário ou registre uma troca.</div>'; }).join('') +
        em.map((par) => '<div class="alerta-emenda">↪ Emendado: sai de ' + nl(par[0].localId) + ' às ' + hm(par[0].hFim) + ' e entra em ' + nl(par[1].localId) + ' às ' + hm(par[1].hIni) + '.</div>').join('');
    } finally { D.plantoes = bak; ignorar = null; }
  }
  /** Conflitos que uma escala AINDA NÃO SALVA causaria (prévia do formulário). */
  function comEscala(temp, fn) {
    const bak = D.escalas;
    D.escalas = bak.filter((e) => !(e.localId === temp.localId && e.mes === temp.mes)).concat([temp]);
    try { return fn(); } finally { D.escalas = bak; }
  }
  const hhmm = (x) => hm(x.hIni) + '–' + hm(x.hFim);
  function escalaDoMes(mes) {
    const r = { escala: 0, sai: 0, entra: 0 };
    for (let d = 1, u = diasNoMes(mes); d <= u; d++) escalaNoDia(mes + '-' + pad(d)).forEach((x) => { r[x.tipo]++; });
    return r;
  }
  const horario = (x) => x.hIni ? hm(x.hIni) + '–' + hm(x.hFim) : '';
  /* Quanto falta de cada lado de uma troca (datas "a combinar"). */
  function pendTroca(t) {
    const n = (a) => (a || []).length, q = t.qtd || 2;
    if (t.tipo === 'simples') return { euFaco: Math.max(0, 1 - n(t.entra)), meFazem: Math.max(0, 1 - n(t.sai)) };
    if (t.modo === 'pagoPlantoes') return { euFaco: Math.max(0, q - n(t.entra)), meFazem: 0 };
    if (t.modo === 'receboPlantoes') return { euFaco: 0, meFazem: Math.max(0, q - n(t.sai)) };
    return { euFaco: 0, meFazem: 0 };
  }
  function textoTroca(t) {
    const ds = (a) => (a || []).map((k) => dataBr(k)).join(', '), p = pendTroca(t), com = t.com || 'colega';
    const falta = (n) => n ? (n === 1 ? ' + 1 a combinar' : ' + ' + n + ' a combinar') : '';
    if (t.tipo === 'simples') return 'Troca com ' + com + ': você deixa ' + (ds(t.sai) || 'a combinar') + ' e faz ' + (ds(t.entra) || 'a combinar');
    if (t.tipo === 'pago') return com + ' faz o seu plantão de ' + (ds(t.sai) || '?') + '; você paga ' + brl(t.valor) + (t.pagoEm ? ' (pago em ' + dataBr(t.pagoEm) + ')' : ' (a pagar' + (t.pagarEm ? ' até ' + dataBr(t.pagarEm) : '') + ')');
    const esp = t.esp ? dataBr(t.esp) : '?';
    if (t.modo === 'pagoPlantoes') return 'Dia especial ' + esp + ': ' + com + ' faz por você; você paga ' + (t.qtd || 2) + ' plantões (' + (ds(t.entra) || '') + falta(p.euFaco).replace(/^ \+ /, ds(t.entra) ? ' + ' : '') + ')';
    if (t.modo === 'receboPlantoes') return 'Dia especial ' + esp + ': você faz por ' + com + '; recebe ' + (t.qtd || 2) + ' plantões (' + (ds(t.sai) || '') + falta(p.meFazem).replace(/^ \+ /, ds(t.sai) ? ' + ' : '') + ')';
    if (t.modo === 'pagoCash') return 'Dia especial ' + esp + ': ' + com + ' faz por você; você paga ' + brl(t.valor);
    return 'Dia especial ' + esp + ': você faz por ' + com + ' e recebe ' + brl(t.valor);
  }

  // ═════════ interface: utilidades ═════════
  let toastT = null;
  function toast(msg, tipo) {
    const t = $('toast'); t.textContent = msg; t.className = tipo || ''; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200);
  }
  /** Caixa de confirmação. campos: HTML extra (inputs) — devolve true/false. */
  function confirmar(msg, o) {
    o = o || {};
    return new Promise((res) => {
      $('modal-msg').textContent = msg;
      const cp = $('modal-campos'); cp.innerHTML = o.campos || ''; cp.hidden = !o.campos;
      const sim = $('modal-sim'), nao = $('modal-nao');
      sim.textContent = o.sim || 'Confirmar'; nao.textContent = o.nao || 'Cancelar';
      sim.className = 'btn ' + (o.perigo ? 'perigo' : 'roxo cheio');
      $('modal').hidden = false;
      const fim = (v) => {
        if (v && o.validar) { const e = o.validar(); if (e) { toast(e, 'erro'); return; } }
        $('modal').hidden = true; sim.onclick = nao.onclick = null; res(v);
      };
      sim.onclick = () => fim(true); nao.onclick = () => fim(false);
      setTimeout(() => (cp.querySelector('input') || sim).focus(), 30);
    });
  }
  function atualizarRelogio() {
    const a = new Date(), dia = a.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const curto = /fonte-[mg]/.test(document.documentElement.className);   // letra maior: sem ano e sem segundos, para caber
    $('relogio').textContent = dia.charAt(0).toUpperCase() + dia.slice(1) + ', ' + (curto ? a.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + a.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : a.toLocaleDateString('pt-BR') + '   ' + a.toLocaleTimeString('pt-BR'));
  }

  // ═════════ navegação ═════════
  let tela = 'inicio', telaArg = null;
  const TELAS_FAB = ['inicio', 'semana', 'mes', 'receber'];
  function mostrar(t, arg) {
    renovarDiaristas(); limparEscalaAntiga();
    if (!veioNovato && !tourVisto() && D.locais.length) {   // já usava antes da v1.7.0: só avisa
      try { localStorage.setItem('vp_tour', 'aviso'); } catch (e) { /* ok */ }
      setTimeout(() => toast('NOVO: TUTORIAL EM MAIS → 🎓 TUTORIAL'), 800);
    }
    const novato = !D.locais.length && !D.plantoes.length;   // v1.2.0: abre direto no cadastro do local
    if (novato && t !== 'local') { t = 'local'; arg = { id: 'novo', primeiro: true }; }
    tela = t; telaArg = arg === undefined ? null : arg;
    document.querySelectorAll('#bottom-nav button').forEach((b) => b.classList.toggle('on', b.dataset.tela === t ||
      (b.dataset.tela === 'mais' && ['locais', 'local', 'conta', 'backup', 'sobre', 'pdf', 'escala', 'fonte', 'tutorial'].indexOf(t) >= 0 && !novato)));
    $('fab').hidden = TELAS_FAB.indexOf(t) < 0;
    $('bottom-nav').hidden = novato;
    const fn = { inicio: telaInicio, semana: telaSemana, mes: telaMes, receber: telaReceber, mais: telaMais, locais: telaLocais,
      local: telaLocal, conta: telaConta, pdf: telaPdf, escala: telaEscala, fonte: telaFonte, tutorial: telaTutorial, backup: telaBackup, sobre: telaSobre }[t] || telaInicio;
    $('app').innerHTML = fn(telaArg) || '';
    previaEscala();
    if (t === 'local') ligarFormLocal();
    window.scrollTo(0, 0);
  }
  const redesenhar = () => { const y = window.scrollY; mostrar(tela, telaArg); window.scrollTo(0, y); };

  // ═════════ pedaços de tela ═════════
  function linhaPlantao(p, comData) {
    const T = TURNOS[p.turno] || TURNOS.dia, fut = p.data > hoje();
    const pag = p.recebido ? '✓ recebido ' + dataBr(p.recebido.data) : p.valor > 0 && p.pagarEm ? (fut ? 'previsto ' : 'paga ') + dataBr(p.pagarEm) + ' · ' + (FORMAS[p.forma] || '') :
      local(p.localId) && local(p.localId).tipo === 'clt' && !p.extra ? (p.fixo ? 'fixo · no salário' : 'escala (no salário)') : '';
    return '<div class="pl' + (p.status === 'cancelado' ? ' cancelado' : '') + (fut ? ' futuro' : '') + '" data-edit="' + p.id + '" role="button" tabindex="0">' +
      '<span class="e" aria-hidden="true">' + ic(p.turno) + '</span><div class="meio"><b>' + nl((p.localId)) + '</b><small>' +
      (comData ? DOW[dt(p.data).getDay()] + ' ' + dataBr(p.data) + ' · ' : '') + T.n + (p.status === 'cancelado' ? ' · cancelado' : pag ? ' · ' + esc(pag) : '') +
      '</small></div><span class="v">' + (p.valor > 0 ? brl(p.valor) : '—') + '</span></div>';
  }
  function contagem(L) {
    const c = { dia: 0, noite: 0, h24: 0, diaria: 0 };
    L.filter(valido).forEach((p) => { c[p.turno] = (c[p.turno] || 0) + 1; });
    return ORDEM_T.filter((t) => c[t]).map((t) => ic(t) + ' ' + c[t] + (t === 'h24' ? '' : ' ' + TURNOS[t].n.toLowerCase())).join(' · ') || 'nenhum plantão';
  }
  const somaV = (L) => L.filter(valido).reduce((s, p) => s + (p.valor || 0), 0);
  function iconesDia(L) { const v = L.filter(valido), dois = D.locais.length > 1; return v.map((p) => (dois ? naipeHtml(naipeDe(local(p.localId))) : '') + ic(p.turno)).join(''); }
  function inicioSemana(s) { const d = dt(s); return somaDias(s, -d.getDay()); }

  /* Atalhos: as combinações local + turno mais lançadas nos últimos 90 dias. */
  function atalhos() {
    const de = somaDias(hoje(), -90), cnt = {};
    D.plantoes.filter((p) => p.data >= de && local(p.localId) && !local(p.localId).arquivado).forEach((p) => {
      const k = p.localId + '|' + p.turno; cnt[k] = (cnt[k] || 0) + 1;
    });
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4).map((k) => k.split('|'));
  }

  // ═════════ INÍCIO ═════════
  /* Calendário do mês: tocar no dia abre o lançamento daquele dia (v1.2.0). */
  function htmlCal(ref) {
    const h = hoje(), a = +ref.slice(0, 4), m = +ref.slice(5, 7) - 1, fim = diaDoMes(a, m, 31), M = plantoesDe(ref + '-01', fim);
    const ant = iso(new Date(a, m - 1, 1, 12)).slice(0, 7), prox = iso(new Date(a, m + 1, 1, 12)).slice(0, 7);
    let cal = DOW.map((d) => '<span class="cab">' + d + '</span>').join('');
    for (let i = 0, pri = new Date(a, m, 1).getDay(); i < pri; i++) cal += '<button type="button" class="vazio" tabindex="-1" aria-hidden="true"></button>';
    for (let d = 1, ult = +fim.slice(8); d <= ult; d++) {
      const k = ref + '-' + pad(d), L = M.filter((p) => p.data === k), E = escalaNoDia(k);
      const cls = (E.some((x) => x.tipo === 'entra') ? ' esc-entra' : E.some((x) => x.tipo === 'escala') ? ' esc' : E.length ? ' esc-sai' : '');
      const cf = (E.length > 0 || L.length > 1 || (L.length > 0 && D.escalas.length > 0)) && conflitosNoDia(k).conf.length > 0;
      const ie = (cf ? '<i class="cf">⚠</i>' : '') + E.filter((x) => x.tipo !== 'sai').map((x) => '<i class="prev">' + (D.locais.length > 1 ? naipeHtml(naipeDe(local(x.localId))) : '') + ic(x.turno) + '</i>').join('') + (E.some((x) => x.troca) ? '<i class="tr">⇄</i>' : '');
      cal += '<button type="button" class="' + (k === h ? 'hoje' : '') + cls + (cf ? ' conf' : '') + '" data-cal="' + k + '" aria-label="' + d + ' de ' + MESES[m] + (E.length ? ', dia de escala' : '') + ', lançar plantão">' + d + '<span class="ic">' + ie + iconesDia(L) + '</span></button>';
    }
    return '<div class="navper"><button type="button" class="btn" data-mes="' + ant + '" aria-label="Mês anterior">‹</button>' +
      '<span class="t">' + MESES[m] + ' ' + a + '</span><button type="button" class="btn" data-mes="' + prox + '" aria-label="Próximo mês">›</button></div>' +
      '<div class="cal">' + cal + '</div>' + (D.escalas.some((e) => e.mes === ref && !e.semEscala) || D.trocas.length ?
        '<p class="legenda"><span class="lg esc"></span>escala <span class="lg esc-entra"></span>você cobre ⇄ <span class="lg esc-sai"></span>folga por troca' + (D.locais.length > 1 ? ' <span class="lg conf"></span>⚠ conflito' : '') + '</p>' : '') + (ref !== h.slice(0, 7) ? '<button type="button" class="btn mini" data-mes="' + h.slice(0, 7) + '" style="margin-top:10px">VOLTAR PARA HOJE</button>' : '');
  }
  /* v1.6.0: o Início mostra o calendário e o mês (antes na aba Mês) e, no topo, ONDE a pessoa tem de estar. */
  function telaInicio(arg) {
    const ref = (arg && arg.mes) || hoje().slice(0, 7);
    // ordem pedida pelo dono (v1.7.0): onde estar → calendário → escala do mês → resumo → plantões do mês
    return cardOndeIr() + conteudoMes(ref, true, cardEscalaMes(ref));
  }
  /* Aba Mês (v1.6.0): o que ficava no Início — saudação, atalhos, números do mês e próximos recebimentos. */
  function telaMes(arg) {
    const h = hoje(), ref = (arg && arg.mes) || h.slice(0, 7), a = +ref.slice(0, 4), m = +ref.slice(5, 7) - 1;
    const M = plantoesDe(ref + '-01', diaDoMes(a, m, 31)), at = atalhos();
    const grupos = gruposAReceber(), aRec = grupos.reduce((s, g) => s + g.total, 0);
    const ant = iso(new Date(a, m - 1, 1, 12)).slice(0, 7), prox = iso(new Date(a, m + 1, 1, 12)).slice(0, 7);
    return '<p class="saudacao">' + saudacao() + '</p>' +
      (at.length ? '<div class="atalhos-pl" style="margin:0 0 14px">' + at.map((x) => '<button type="button" class="chip" data-atalho="' + x[0] + '|' + x[1] + '">' + ic(x[1]) + ' ' + nl(x[0]) + '<small>hoje · ' + TURNOS[x[1]].n + '</small></button>').join('') + '</div>' : '') +
      '<div class="navper"><button type="button" class="btn" data-mes="' + ant + '" aria-label="Mês anterior">‹</button><span class="t">' + MESES[m] + ' ' + a + '</span>' +
      '<button type="button" class="btn" data-mes="' + prox + '" aria-label="Próximo mês">›</button></div>' +
      '<div class="card"><h2>📅 ' + MESES[m].toUpperCase() + '</h2><div class="stats">' +
      '<div class="stat"><div class="v roxo">' + M.filter((p) => valido(p) && p.data <= h).length + '</div><div class="r">plantões feitos</div></div>' +
      '<div class="stat"><div class="v verde">' + brl(somaV(M)) + '</div><div class="r">bruto do mês' + (M.some((p) => valido(p) && p.data > h) ? ' (com a escala)' : '') + '</div></div>' +
      '</div>' + linhasPagos(M, ref + '-01', diaDoMes(a, m, 31)) + '<p class="dim" style="margin-top:8px;font-size:13px">' + contagem(M) + '</p>' + linhaEscalaMes(ref) + '</div>' +
      '<div class="card"><h2>💰 PRÓXIMOS RECEBIMENTOS</h2>' +
      (grupos.length ? grupos.slice(0, 3).map(htmlGrupo).join('') + '<div class="total"><span>Total a receber</span><span class="num">' + brl(aRec) + '</span></div>' +
        '<button type="button" class="btn full" data-ir="receber">VER TUDO A RECEBER</button>' : '<p class="vazio">Nada a receber agora.</p>') + '</div>';
  }
  /* Tudo o que a pessoa tem num dia (escala, dias cobertos por troca e plantões lançados), com horário. */
  function itensDoDia(k) {
    const out = escalaNoDia(k).filter((x) => x.tipo !== 'sai').map((x) => { const h = horaDe(local(x.localId), x.turno); return { localId: x.localId, turno: x.turno, hIni: x.hIni || h[0], hFim: x.hFim || h[1], o: x.tipo === 'entra' ? 'cobre ' + (x.troca.com || '') : 'escala' }; });
    plantoesDe(k, k).filter((p) => valido(p) && !p.trocaId).forEach((p) => { const h = horaPl(p); out.push({ localId: p.localId, turno: p.turno, hIni: h[0], hFim: h[1], o: p.valor > 0 ? brl(p.valor) : 'plantão' }); });
    return out.sort((a, b) => (a.hIni || '') < (b.hIni || '') ? -1 : 1);
  }
  /** Cartão do topo do Início: onde a pessoa tem de estar agora/hoje, ou o próximo plantão. */
  function cardOndeIr() {
    if (!D.locais.length) return '';
    const h = hoje(), agora = new Date(), min = agora.getHours() * 60 + agora.getMinutes();
    const linha = (x, extra) => '<div class="onde-l"><span class="e" aria-hidden="true">' + ic(x.turno) + '</span><div><b>' + nl(x.localId) + '</b><small>' +
      TURNOS[x.turno].n + ' · ' + hm(x.hIni) + '–' + hm(x.hFim) + ' · ' + esc(x.o) + (extra ? ' · <span class="agora">' + extra + '</span>' : '') + '</small></div></div>';
    // plantão de ontem que ainda não terminou (ex.: noite 19h–07h)
    const ontem = itensDoDia(somaDias(h, -1)).filter((x) => minutos(x.hFim) <= minutos(x.hIni) && min < minutos(x.hFim));
    const hj = itensDoDia(h);
    const estado = (x) => { const a = minutos(x.hIni), b = minutos(x.hFim) <= a ? minutos(x.hFim) + 1440 : minutos(x.hFim); return min >= b ? 'terminou' : min >= a ? 'AGORA' : 'começa às ' + hm(x.hIni); };
    if (ontem.length || hj.length) {
      return '<div class="card onde"><h2>📍 ONDE VOCÊ TEM QUE ESTAR HOJE</h2>' +
        ontem.map((x) => linha(x, 'AGORA · sai às ' + hm(x.hFim))).join('') + hj.map((x) => linha(x, estado(x))).join('') +
        '<button type="button" class="btn mini" data-cal="' + h + '" style="margin-top:10px">VER O DIA</button></div>';
    }
    for (let i = 1; i <= 45; i++) {
      const k = somaDias(h, i), L = itensDoDia(k);
      if (L.length) return '<div class="card onde"><h2>📍 HOJE VOCÊ ESTÁ DE FOLGA</h2><p class="dim" style="font-size:13px;margin-bottom:6px">Próximo plantão: <b style="color:var(--txt)">' +
        (i === 1 ? 'amanhã' : DOW_L[dt(k).getDay()] + ', ' + dataBr(k)) + '</b></p>' + L.map((x) => linha(x)).join('') + '</div>';
    }
    return '<div class="card onde"><h2>📍 HOJE VOCÊ ESTÁ DE FOLGA</h2><p class="dim" style="font-size:13px">Nenhum plantão nos próximos dias. Toque num dia do calendário para lançar.</p></div>';
  }
  function saudacao() {
    const hr = new Date().getHours();
    return (hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite') + (hr >= 19 || hr < 6 ? ' — bom plantão! 🌙' : '! ☀️');
  }

  // ═════════ SEMANA ═════════
  function telaSemana(arg) {
    const ini = (arg && arg.ini) || inicioSemana(hoje()), fim = somaDias(ini, 6), S = plantoesDe(ini, fim), h = hoje();
    let dias = '';
    for (let i = 0; i < 7; i++) {
      const k = somaDias(ini, i), L = S.filter((p) => p.data === k);
      dias += '<div class="dia' + (k === h ? ' hoje' : '') + '"><div class="rot">' + DOW[i] + '<b>' + dataBr(k) + '</b></div><div class="blocos">' +
        escalaNoDia(k).map((x) => '<button type="button" class="bloco ' + x.turno + ' esc-b ' + x.tipo + '" data-cal="' + k + '"><span aria-hidden="true">' + (x.tipo === 'sai' ? '⇄' : ic(x.turno)) + '</span><span class="nm">' +
          nl((x.localId)) + (x.tipo === 'sai' ? ' · folga (' + esc(x.troca.com || 'troca') + ')' : x.tipo === 'entra' ? ' · cobre ' + esc(x.troca.com || '') : ' · escala') + '</span><span class="v">' + horario(x) + '</span></button>').join('') +
        L.map((p) => '<button type="button" class="bloco ' + p.turno + (p.status === 'cancelado' ? ' cancelado' : '') + '" data-edit="' + p.id + '">' +
          '<span aria-hidden="true">' + ic(p.turno) + '</span><span class="nm">' + nl((p.localId)) + '</span><span class="v">' + (p.valor > 0 ? brl(p.valor) : TURNOS[p.turno].n) + '</span></button>').join('') +
        '<button type="button" class="mais-dia" data-novo="' + k + '">+ plantão em ' + DOW_L[i] + '</button></div></div>';
    }
    return '<div class="navper"><button type="button" class="btn" data-sem="' + somaDias(ini, -7) + '" aria-label="Semana anterior">‹</button>' +
      '<span class="t">' + dataBr(ini) + ' – ' + dataBr(fim, true) + '</span>' +
      '<button type="button" class="btn" data-sem="' + somaDias(ini, 7) + '" aria-label="Próxima semana">›</button></div>' +
      (ini !== inicioSemana(h) ? '<button type="button" class="btn mini" data-sem="' + inicioSemana(h) + '" style="margin-bottom:12px">VOLTAR PARA ESTA SEMANA</button>' : '') +
      '<div class="card semana">' + dias + '<div class="total"><span>' + contagem(S) + '</span><span class="num">' + brl(somaV(S)) + '</span></div></div>' +
      '<p class="dim" style="font-size:12px">O plantão noturno conta no dia em que começou (ex.: noite de domingo para segunda fica no domingo).</p>';
  }

  // ═════════ MÊS ═════════
  function conteudoMes(ref, dica, meio) {
    const h = hoje(), a = +ref.slice(0, 4), m = +ref.slice(5, 7) - 1;
    const ini = ref + '-01', fim = diaDoMes(a, m, 31), M = plantoesDe(ini, fim), sel = null;
    const V = M.filter(valido), feitos = V.filter((p) => p.data <= h), escala = V.filter((p) => p.data > h);
    const rec = V.reduce((s, p) => s + valorRecebido(p), 0), falta = V.filter((p) => !p.recebido && p.valor > 0).reduce((s, p) => s + p.valor, 0);
    const porLocal = {};
    V.forEach((p) => { const o = porLocal[p.localId] = porLocal[p.localId] || { n: 0, v: 0 }; o.n++; o.v += p.valor || 0; });
    const lista = sel ? M.filter((p) => p.data === sel) : M;
    return '<div class="card">' + htmlCal(ref) + (dica ? '<p class="dim" style="font-size:12px;margin-top:8px;text-align:center">Toque no dia para lançar o plantão</p>' : '') + '</div>' + (meio || '') +
      '<div class="card"><h2>📊 RESUMO DO MÊS</h2><div class="stats">' +
      '<div class="stat"><div class="v roxo">' + feitos.length + '</div><div class="r">plantões feitos' + (escala.length ? ' · +' + escala.length + ' na escala' : '') + '</div></div>' +
      '<div class="stat"><div class="v verde">' + brl(somaV(M)) + '</div><div class="r">bruto (plantões do mês)</div></div>' +
      '<div class="stat"><div class="v">' + brl(rec) + '</div><div class="r">já recebido</div></div>' +
      '<div class="stat"><div class="v amarelo">' + brl(falta) + '</div><div class="r">falta receber</div></div></div>' + linhasPagos(M, ini, fim) +
      '<p class="dim" style="margin-top:8px;font-size:13px">' + contagem(M) + '</p>' +
      (Object.keys(porLocal).length ? '<h3>POR LOCAL</h3>' + Object.keys(porLocal).sort((x, y) => porLocal[y].v - porLocal[x].v).map((id) =>
        '<div class="total" style="margin-top:6px;padding-top:6px;border-top-style:dashed"><span>' + nl((id)) + ' · ' + porLocal[id].n + ' plantão(ões)</span><span class="num">' + brl(porLocal[id].v) + '</span></div>').join('') : '') + '</div>' +
      '<div class="card"><h2>' + (sel ? '📍 ' + DOW_L[dt(sel).getDay()].toUpperCase() + ' ' + dataBr(sel) : '📋 PLANTÕES DO MÊS') + '</h2>' +
      (lista.length ? lista.map((p) => linhaPlantao(p, !sel)).join('') : '<p class="vazio">Nenhum plantão' + (sel ? ' neste dia' : ' neste mês') + '.</p>') +
      (sel ? '<button type="button" class="btn roxo full" data-novo="' + sel + '">+ PLANTÃO EM ' + dataBr(sel) + '</button>' : '') + '</div>' +
      '<button type="button" class="btn full" data-pdf="' + ref + '">📄 PDF DE ' + MESES[m].toUpperCase() + '</button>';
  }

  // ═════════ RECEBER ═════════
  /* A receber = plantões feitos (até hoje), não cancelados, com valor e sem "recebi",
   * agrupados por data de pagamento + local + forma (um "Recebi" para o grupo todo). */
  function gruposAReceber() {
    const h = hoje(), G = {};
    D.plantoes.filter((p) => valido(p) && !p.recebido && p.valor > 0 && p.data <= h).forEach((p) => {
      const k = (p.pagarEm || '9999-12-31') + '|' + p.localId + '|' + (p.forma || '');
      const g = G[k] = G[k] || { k: k, pagarEm: p.pagarEm, localId: p.localId, forma: p.forma, itens: [], total: 0 };
      g.itens.push(p); g.total += p.valor;
    });
    return Object.values(G).sort((a, b) => (a.pagarEm || '9') < (b.pagarEm || '9') ? -1 : 1);
  }
  function htmlGrupo(g) {
    const h = hoje(), d = g.pagarEm ? diasEntre(h, g.pagarEm) : null;
    const tag = d === null ? '<span class="tag">sem data</span>' : d < 0 ? '<span class="tag atraso">atrasado ' + (-d) + 'd</span>' : d === 0 ? '<span class="tag hoje">hoje</span>' : '<span class="tag">em ' + d + ' dia(s)</span>';
    g.itens.sort((a, b) => a.data < b.data ? -1 : 1);
    return '<div class="grupo' + (d !== null && d < 0 ? ' atraso' : '') + '"><div class="cab"><b>' + nl((g.localId)) + '</b>' + tag + '</div>' +
      '<div class="lista">' + (g.pagarEm ? 'Pagamento ' + DOW_L[dt(g.pagarEm).getDay()] + ', ' + dataBr(g.pagarEm, true) : 'Sem data de pagamento') + ' · ' + esc(FORMAS[g.forma] || 'forma não definida') + '<br>' +
      g.itens.map((p) => DOW[dt(p.data).getDay()] + ' ' + dataBr(p.data) + ' ' + ic(p.turno) + ' ' + brl(p.valor)).join(' · ') + '</div>' +
      '<div class="tot"><span class="num">' + brl(g.total) + '</span><button type="button" class="btn mini roxo" data-recebi="' + esc(g.k) + '">✓ RECEBI</button></div></div>';
  }
  function telaReceber() {
    const G = gruposAReceber(), h = hoje(), total = G.reduce((s, g) => s + g.total, 0), atras = G.filter((g) => g.pagarEm && g.pagarEm < h);
    const futuros = D.plantoes.filter((p) => valido(p) && !p.recebido && p.valor > 0 && p.data > h);
    const recentes = D.plantoes.filter((p) => p.recebido && p.recebido.data >= somaDias(h, -45)).sort((a, b) => a.recebido.data > b.recebido.data ? -1 : 1);
    const RG = {};
    recentes.forEach((p) => { const k = p.recebido.data + '|' + p.localId; const g = RG[k] = RG[k] || { data: p.recebido.data, localId: p.localId, forma: p.recebido.forma, ids: [], v: 0, esperado: 0 }; g.ids.push(p.id); g.v += valorRecebido(p); g.esperado += p.valor; });
    return '<div class="card"><h2>💰 A RECEBER</h2><div class="grande-v">' + brl(total) + '</div>' +
      '<p class="dim" style="font-size:13px">' + G.reduce((s, g) => s + g.itens.length, 0) + ' plantão(ões) já feitos' +
      (atras.length ? ' · <b style="color:var(--vermelho)">' + brl(atras.reduce((s, g) => s + g.total, 0)) + ' atrasado</b>' : '') + '</p>' +
      (G.length ? G.map(htmlGrupo).join('') : '<p class="vazio">Nada a receber. 🎉</p>') + '</div>' +
      (futuros.length ? '<div class="card"><h2>🗓️ NA ESCALA (AINDA NÃO FEITOS)</h2><p>' + futuros.length + ' plantão(ões) · <b class="num">' + brl(somaV(futuros)) + '</b> previstos</p>' +
        '<p class="dim" style="font-size:12px;margin-top:4px">Entram em "A receber" no dia do plantão.</p></div>' : '') +
      htmlAPagar() +
      '<div class="card"><h2>✓ RECEBIDOS (ÚLTIMOS 45 DIAS)</h2>' + (Object.keys(RG).length ? Object.values(RG).map((g) =>
        '<div class="grupo"><div class="cab"><b>' + nl((g.localId)) + '</b><span class="tag ok">' + dataBr(g.data) + '</span></div>' +
        '<div class="tot"><span><span class="num" style="color:var(--verde)">' + brl(g.v) + '</span> <small class="dim">' + g.ids.length + ' plantão(ões) · ' + esc(FORMAS[g.forma] || '') +
        (Math.abs(g.v - g.esperado) > 0.005 ? ' · esperado ' + brl(g.esperado) : '') + '</small></span>' +
        '<button type="button" class="btn mini" data-desfazer="' + g.ids.join(',') + '">DESFAZER</button></div></div>').join('') : '<p class="vazio">Nenhum recebimento registrado.</p>') +
      '<p class="dim" style="font-size:12px;margin-top:10px">💛 ' + (NUVEM.fb ? 'Os recebimentos aparecem no Vigia Financeiro (Início → Receitas) para lançar com um toque.' :
        'Entre com o login do Vigia para os recebimentos aparecerem no Vigia Financeiro.') + '</p></div>';
  }
  function htmlAPagar() {
    const h = hoje(), P = pagamentos(), ab = P.filter((x) => !x.pagoEm).sort((a, b) => a.pagarEm < b.pagarEm ? -1 : 1);
    const pg = P.filter((x) => x.pagoEm && x.pagoEm >= somaDias(h, -45)).sort((a, b) => a.pagoEm > b.pagoEm ? -1 : 1);
    if (!ab.length && !pg.length) return '';
    const tag = (k) => { const d = diasEntre(h, k); return d < 0 ? '<span class="tag atraso">atrasado ' + (-d) + 'd</span>' : d === 0 ? '<span class="tag hoje">hoje</span>' : '<span class="tag">em ' + d + ' dia(s)</span>'; };
    return '<div class="card"><h2>💸 A PAGAR A COLEGAS</h2>' + (ab.length ? '<div class="grande-v" style="color:var(--vermelho)">' + brl(ab.reduce((s, x) => s + x.valor, 0)) + '</div>' +
      ab.map((x) => '<div class="grupo' + (x.pagarEm < h ? ' atraso' : '') + '"><div class="cab"><b>' + esc(x.t.com || 'Colega') + '</b>' + tag(x.pagarEm) + '</div>' +
        '<div class="lista">Cobriu ' + DOW[dt(x.dia).getDay()] + ' ' + dataBr(x.dia) + ' · ' + nl(x.t.localId) + '<br>Pagar ' + dataBr(x.pagarEm, true) + ' · ' + esc(FORMAS[x.forma] || '') + '</div>' +
        '<div class="tot"><span class="num">' + brl(x.valor) + '</span><button type="button" class="btn mini roxo" data-paguei="' + x.t.id + '">✓ PAGUEI</button></div></div>').join('') : '<p class="vazio">Nada a pagar.</p>') +
      (pg.length ? '<h3>PAGOS (ÚLTIMOS 45 DIAS)</h3>' + pg.map((x) => '<div class="grupo"><div class="cab"><b>' + esc(x.t.com || 'Colega') + '</b><span class="tag ok">' + dataBr(x.pagoEm) + '</span></div>' +
        '<div class="tot"><span><span class="num">' + brl(x.valor) + '</span> <small class="dim">cobriu ' + dataBr(x.dia) + '</small></span><button type="button" class="btn mini" data-despagar="' + x.t.id + '">DESFAZER</button></div></div>').join('') : '') +
      '<p class="dim" style="font-size:12px;margin-top:10px">Depois de "Paguei", aparece no Vigia Financeiro para lançar como despesa.</p></div>';
  }
  async function pagarColega(id) {
    const t = D.trocas.find((x) => x.id === id); if (!t) return;
    const formas = Object.keys(FORMAS).map((f) => '<option value="' + f + '"' + (f === (t.forma || 'pix') ? ' selected' : '') + '>' + FORMAS[f] + '</option>').join('');
    const ok = await confirmar('Pagou ' + brl(t.valor) + ' para ' + (t.com || 'colega') + '?', { sim: 'Paguei',
      campos: '<div class="linha"><div><label for="pg-d">Data</label><input type="date" id="pg-d" value="' + hoje() + '"></div><div><label for="pg-f">Forma</label><select id="pg-f">' + formas + '</select></div></div>',
      validar: () => !$('pg-d').value ? 'Informe a data' : '' });
    if (!ok) return;
    t.pagoEm = $('pg-d').value; t.forma = $('pg-f').value; toque(t); salvar(); redesenhar(); toast('PAGAMENTO REGISTRADO ✓');
  }
  async function receberGrupo(k) {
    const g = gruposAReceber().find((x) => x.k === k); if (!g) return;
    const formas = Object.keys(FORMAS).map((f) => '<option value="' + f + '"' + (f === g.forma ? ' selected' : '') + '>' + FORMAS[f] + '</option>').join('');
    const ok = await confirmar('Recebeu de ' + nomeLocal(g.localId) + '?\n' + g.itens.length + ' plantão(ões) · esperado ' + brl(g.total), {
      sim: 'Recebi', campos: '<label for="rc-v">Valor recebido (R$)</label><input id="rc-v" class="num" inputmode="decimal" value="' + fmtNum(Math.round(g.total * 100) / 100) + '">' +
        '<div class="linha"><div><label for="rc-d">Data</label><input type="date" id="rc-d" value="' + hoje() + '"></div><div><label for="rc-f">Forma</label><select id="rc-f">' + formas + '</select></div></div>',
      validar: () => !(numero($('rc-v').value) >= 0) ? 'Valor inválido' : !$('rc-d').value ? 'Informe a data' : ''
    });
    if (!ok) return;
    const v = numero($('rc-v').value), data = $('rc-d').value, forma = $('rc-f').value;
    // valor diferente (glosa, desconto, adicional): reparte na proporção de cada plantão, sobra no último
    let resto = Math.round(v * 100);
    g.itens.forEach((p, i) => {
      const parte = i === g.itens.length - 1 ? resto : Math.round(v * 100 * (p.valor / g.total));
      resto -= parte; p.recebido = { data: data, valor: parte / 100, forma: forma }; toque(p);
    });
    salvar(); redesenhar();
    toast('RECEBIDO ✓ ' + brl(v) + (Math.abs(v - g.total) > 0.005 ? ' (esperado ' + brl(g.total) + ')' : ''));
  }

  // ═════════ MAIS ═════════
  function telaMais() {
    const it = (e, t, ir) => '<button type="button" class="mais-item" data-ir="' + ir + '"><span class="e" aria-hidden="true">' + e + '</span>' + t + '<span class="seta">›</span></button>';
    return '<div class="card">' + it('📍', 'Locais e valores', 'locais') + (locaisCLT().length || D.trocas.length ? it('📋', 'Escala e trocas (CLT)', 'escala') : '') +
      it('🔠', 'Tamanho da letra', 'fonte') + it('🎓', 'Tutorial', 'tutorial') + it('📄', 'Relatório em PDF', 'pdf') + it('☁️', 'Conta e nuvem', 'conta') + it('💾', 'Backup', 'backup') + it('ℹ️', 'Sobre e versões', 'sobre') +
      '<a class="mais-item" href="/hub/"><span class="e" aria-hidden="true">👁️</span>Outros Vigias (HUB)<span class="seta">›</span></a></div>';
  }

  // ═════════ LOCAIS ═════════
  function telaLocais() {
    const at = locaisAtivos(), arq = D.locais.filter((l) => l.arquivado);
    const linha = (l) => {
      const vs = l.tipo === 'clt' ? 'salário fixo · extras com valor na hora' : ORDEM_T.filter((t) => l.valores && l.valores[t] > 0).map((t) => ic(t) + ' ' + brl(l.valores[t])).join(' · ') || 'sem valor fixo';
      return '<div class="pl" data-local="' + l.id + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + naipeHtml(naipeDe(l)) + '</span><div class="meio"><b>' + (TIPOS[l.tipo] || TIPOS.homecare).e + ' ' + esc(l.nome) +
        ' <span class="tag ' + l.tipo + '">' + (TIPOS[l.tipo] || TIPOS.homecare).n + '</span></b><small>' + vs + '<br>' + esc(textoRegra(l.regra)) + ' · ' + esc(FORMAS[l.forma] || '') + '</small></div><span class="v">›</span></div>';
    };
    return '<div class="card"><h2>📍 LOCAIS E VALORES</h2>' + (at.length ? at.map(linha).join('') : '<p class="vazio">Nenhum local ainda. Cadastre onde você dá plantão.</p>') +
      '<button type="button" class="btn roxo full" data-local="novo">+ NOVO LOCAL</button></div>' +
      (arq.length ? '<div class="card"><h2>🗄️ ARQUIVADOS</h2><p class="dim" style="font-size:12px;margin-bottom:6px">Não aparecem ao lançar plantão; o histórico continua.</p>' + arq.map(linha).join('') + '</div>' : '') +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }
  function telaLocal(arg) {
    const novo = !arg || arg.id === 'novo';
    const tipoPadrao = (arg && arg.tipo) || null;   // v1.5.1: local novo sem tipo — a pessoa escolhe Homecare ou CLT
    const l = novo ? { nome: '', tipo: tipoPadrao, valores: {}, regra: tipoPadrao === 'clt' ? { tipo: 'util', n: 5, sab: true } : {}, forma: tipoPadrao === 'clt' ? 'contracheque' : 'pix' } : local(arg.id);
    if (!l) return telaLocais();
    const r = l.regra || {};
    const regras = '<option value="">— escolha como este local paga —</option>' + Object.keys(REGRAS).map((k) => '<option value="' + k + '"' + (r.tipo === k ? ' selected' : '') + '>' + REGRAS[k].n + '</option>').join('');
    const formas = Object.keys(FORMAS).map((f) => '<option value="' + f + '"' + (l.forma === f ? ' selected' : '') + '>' + FORMAS[f] + '</option>').join('');
    const dows = DOW_L.map((d, i) => '<option value="' + i + '"' + ((r.dow | 0) === i ? ' selected' : '') + '>' + d + '</option>').join('');
    const v = l.valores || {};
    const pri = arg && arg.primeiro;
    return '<div class="card"><h2>' + (pri ? '👋 CADASTRE SEU LOCAL DE PLANTÃO' : novo ? '➕ NOVO LOCAL' : '✏️ ' + esc(l.nome)) + '</h2>' +
      (pri ? '<p style="margin-bottom:4px">Onde você dá plantão, quanto cobra e como recebe. Depois é só tocar no dia do calendário para lançar.</p><p class="dim" style="font-size:12px">Ao salvar, um tour rápido mostra o app (dá para pular; ele fica em Mais → 🎓 Tutorial).</p>' : '') +
      '<input type="hidden" id="lf-id" value="' + (novo ? '' : l.id) + '">' +
      '<label for="lf-nome">Nome (hospital, clínica, paciente, empresa)</label><input id="lf-nome" maxlength="40" value="' + esc(l.nome) + '" placeholder="ex: Hospital Central">' +
      '<label>Tipo <b style="color:var(--amarelo)">*</b></label><div class="chips" id="lf-tipo">' + Object.keys(TIPOS).map((k) => '<button type="button" class="chip' + (l.tipo === k ? ' on' : '') + '" data-tipo="' + k + '">' + TIPOS[k].e + ' ' + TIPOS[k].n + '</button>').join('') + '</div>' +
      '<p class="dim" id="lf-tipo-d" style="font-size:12px;margin-top:6px"></p>' +
      '<label>Símbolo do local</label><div class="chips naipes" id="lf-naipe">' + NAIPES.map((n) => '<button type="button" class="chip' + (n === (novo ? naipeLivre() : naipeDe(l)) ? ' on' : '') + '" data-naipe="' + n + '" aria-label="Naipe ' + n + '">' + naipeHtml(n) + '</button>').join('') + '</div>' +
      '<div id="lf-clt-nota" class="nota-clt" hidden>🏥 <b>CLT: salário fixo.</b> Não há valor de plantão neste local. O valor só é pedido quando você lança um <b>plantão extra</b> (botão <b>+</b>). A escala (dias e horários) fica em Mais → Escala e trocas.</div>' +
      '<div id="lf-valores"><h3>VALOR (R$) E HORÁRIO DE CADA PLANTÃO</h3><p class="dim" style="font-size:12px" id="lf-val-d">Preencha só os que você faz neste local.</p>' +
      T_BASE.map((t) => linhaValor(l, t)).join('') +
      '<details id="lf-clinica"' + (T_CLINICA.some((t) => v[t] > 0) ? ' open' : '') + '><summary>Clínica com turnos de abertura, intermediário e fechamento</summary>' +
      T_CLINICA.map((t) => linhaValor(l, t)).join('') + '</details></div>' +
      '<h3 id="lf-pag-t">PAGAMENTO</h3><label for="lf-regra">Quando paga</label><select id="lf-regra">' + regras + '</select>' +
      '<div id="lf-c-n" hidden><label for="lf-n" id="lf-n-l">Quantos dias</label><input id="lf-n" class="num" inputmode="numeric" value="' + (r.n || '') + '"></div>' +
      '<label id="lf-c-sab" hidden style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="lf-sab" style="width:auto"' + (r.sab ? ' checked' : '') + '> Contar sábado como dia útil (regra da CLT para o salário)</label>' +
      '<div id="lf-c-dow" hidden><label for="lf-dow">Dia da semana</label><select id="lf-dow">' + dows + '</select></div>' +
      '<div id="lf-c-fecha" hidden><label for="lf-fecha">Fecha no dia</label><input id="lf-fecha" class="num" inputmode="numeric" value="' + (r.fecha || '') + '"></div>' +
      '<div id="lf-c-dia" hidden><label for="lf-dia-pag" id="lf-dia-l">Paga no dia</label><input id="lf-dia-pag" class="num" inputmode="numeric" value="' + (r.dia || '') + '"></div>' +
      '<label for="lf-forma">Forma de pagamento</label><select id="lf-forma">' + formas + '</select>' +
      '<p class="prev-pag" id="lf-prev"></p>' +
      '<button type="button" class="btn roxo cheio full" id="lf-salvar">SALVAR LOCAL</button>' +
      (novo ? '' : '<div class="acoes-folha"><button type="button" class="btn" id="lf-arq">' + (l.arquivado ? 'DESARQUIVAR' : 'ARQUIVAR') + '</button><button type="button" class="btn perigo" id="lf-del">EXCLUIR</button></div>') +
      '</div>' + (pri && !D.locais.length ? '' : '<button type="button" class="btn full" data-ir="' + (pri ? 'inicio' : 'locais') + '">‹ VOLTAR</button>');
  }
  function linhaValor(l, t) {
    const h = horaDe(l, t), v = (l.valores || {})[t];
    return '<div class="vrow"><label for="lf-' + t + '"><span aria-hidden="true">' + ic(t) + '</span> ' + (t === 'h24' ? '24 horas' : TURNOS[t].n) + '</label>' +
      '<input id="lf-' + t + '" class="num" inputmode="decimal" value="' + fmtNum(v) + '" aria-label="Valor ' + TURNOS[t].n + '">' +
      '<span class="hh">das <input type="time" id="lf-hi-' + t + '" value="' + h[0] + '" aria-label="Entrada ' + TURNOS[t].n + '"> às <input type="time" id="lf-hf-' + t + '" value="' + h[1] + '" aria-label="Saída ' + TURNOS[t].n + '"></span></div>';
  }
  function naipeLivre() { const usados = locaisAtivos().map(naipeDe); return NAIPES.find((n) => usados.indexOf(n) < 0) || NAIPES[0]; }
  function lerRegra() {
    const t = $('lf-regra').value, r = { tipo: t };
    if (t === 'dias' || t === 'util') r.n = numero($('lf-n').value);
    if (t === 'util') r.sab = $('lf-sab').checked;
    if (t === 'semana') r.dow = +$('lf-dow').value;
    if (t === 'mesSeg' || t === 'mesmo' || t === 'fecha') r.dia = numero($('lf-dia-pag').value);
    if (t === 'fecha') r.fecha = numero($('lf-fecha').value);
    return r;
  }
  function erroRegra(r) {
    if (!r.tipo) return 'Escolha quando este local paga.';
    if (r.tipo === 'dias' && !(r.n >= 0 && r.n <= 120)) return 'Informe quantos dias depois (0 a 120).';
    if (r.tipo === 'util' && !(r.n >= 1 && r.n <= 22)) return 'Informe qual dia útil (1 a 22).';
    if ((r.tipo === 'mesSeg' || r.tipo === 'mesmo' || r.tipo === 'fecha') && !(r.dia >= 1 && r.dia <= 31)) return 'Informe o dia do pagamento (1 a 31).';
    if (r.tipo === 'fecha' && !(r.fecha >= 1 && r.fecha <= 31)) return 'Informe o dia do fechamento (1 a 31).';
    return '';
  }
  function ligarFormLocal() {
    const on0 = document.querySelector('#lf-tipo .chip.on');
    let tipo = on0 ? on0.dataset.tipo : null;
    const atual = () => {
      $('lf-tipo-d').textContent = tipo ? TIPOS[tipo].d : 'Escolha: Homecare (recebe por plantão ou diária) ou CLT (carteira assinada, com escala).';
      $('lf-tipo-d').style.color = tipo ? '' : 'var(--amarelo)';
      $('lf-valores').hidden = tipo === 'clt'; $('lf-clt-nota').hidden = tipo !== 'clt';
      $('lf-pag-t').textContent = tipo === 'clt' ? 'PAGAMENTO DOS PLANTÕES EXTRAS' : 'PAGAMENTO';
      const t = $('lf-regra').value;
      $('lf-c-n').hidden = !(t === 'dias' || t === 'util'); $('lf-n-l').textContent = t === 'util' ? 'Qual dia útil (ex.: 5)' : 'Quantos dias depois';
      $('lf-c-dow').hidden = t !== 'semana'; $('lf-c-sab').hidden = t !== 'util'; $('lf-c-fecha').hidden = t !== 'fecha';
      $('lf-c-dia').hidden = !(t === 'mesSeg' || t === 'mesmo' || t === 'fecha'); $('lf-dia-l').textContent = t === 'fecha' ? 'Paga no dia (do mês seguinte ao fechamento)' : 'Paga no dia';
      const r = lerRegra(), e = erroRegra(r), h = hoje();
      $('lf-prev').innerHTML = e ? esc(e) : 'Exemplo: plantão hoje (' + dataBr(h) + ') → pago em <b>' + dataBr(calcPagamento(h, r), true) + '</b> por ' + esc(FORMAS[$('lf-forma').value]) +
        (t === 'util' ? '<br><small class="dim">Sem domingos e feriados nacionais' + ($('lf-sab').checked ? '; sábado conta' : ' e sem sábados') + '. Feriado da sua cidade: ajuste a data no plantão.</small>' : '');
    };
    $('lf-naipe').onclick = (e) => { const b = e.target.closest('[data-naipe]'); if (b) document.querySelectorAll('#lf-naipe .chip').forEach((x) => x.classList.toggle('on', x === b)); };
    $('lf-tipo').onclick = (e) => {
      const b = e.target.closest('[data-tipo]'); if (!b) return;
      tipo = b.dataset.tipo; $('lf-tipo').classList.remove('pede'); document.querySelectorAll('#lf-tipo .chip').forEach((x) => x.classList.toggle('on', x === b));
      if (!$('lf-id').value) {   // local novo: muda os padrões junto com o tipo
        if (tipo === 'clt') { $('lf-regra').value = 'util'; $('lf-n').value = '5'; $('lf-sab').checked = true; $('lf-forma').value = 'contracheque'; }
        else { if ($('lf-regra').value === 'util') $('lf-regra').value = ''; if ($('lf-forma').value === 'contracheque') $('lf-forma').value = 'pix'; }
      }
      atual();
    };
    ['lf-regra', 'lf-n', 'lf-sab', 'lf-dow', 'lf-fecha', 'lf-dia-pag', 'lf-forma'].forEach((id) => { $(id).addEventListener('input', atual); $(id).addEventListener('change', atual); });
    atual();
    $('lf-salvar').onclick = () => {
      const nome = $('lf-nome').value.trim(); if (!nome) { toast('Dê um nome ao local', 'erro'); $('lf-nome').focus(); return; }
      if (!tipo) { toast('Escolha o tipo: Homecare ou CLT', 'erro'); $('lf-tipo').scrollIntoView({ block: 'center' }); $('lf-tipo').classList.add('pede'); return; }
      const valores = {};
      if (tipo !== 'clt') for (const t of ORDEM_T) {
        const txt = $('lf-' + t).value.trim(); if (!txt) continue;
        const v = numero(txt); if (!(v >= 0 && v < 100000)) { toast('Valor de ' + TURNOS[t].n + ' inválido', 'erro'); $('lf-' + t).focus(); return; }
        if (v > 0) valores[t] = Math.round(v * 100) / 100;
      }
      const horas = {};
      if (tipo !== 'clt') ORDEM_T.forEach((t) => { const a = $('lf-hi-' + t).value, b = $('lf-hf-' + t).value; if (a && b && (a !== HORA_PADRAO[t][0] || b !== HORA_PADRAO[t][1])) horas[t] = [a, b]; });
      const nb = document.querySelector('#lf-naipe .chip.on');
      const regra = lerRegra(), e = erroRegra(regra); if (e) { toast(e, 'erro'); $('lf-regra').focus(); return; }
      const id = $('lf-id').value;
      let l = id && local(id);
      if (!l) { l = { id: novoId(), criadoEm: new Date().toISOString() }; D.locais.push(l); }
      const regraMudou = id && JSON.stringify(l.regra) !== JSON.stringify(regra);
      // CLT: salário fixo, sem valor por plantão (o extra tem valor na hora de lançar)
      Object.assign(l, { nome: nome, tipo: tipo, valores: tipo === 'clt' ? {} : valores, horas: tipo === 'clt' ? (l.horas || {}) : horas, naipe: nb ? nb.dataset.naipe : naipeDe(l), regra: regra, forma: $('lf-forma').value }); toque(l);
      // regra nova vale para os plantões AINDA NÃO RECEBIDOS deste local (a data prevista é recalculada)
      let n = 0;
      if (regraMudou) D.plantoes.forEach((p) => { if (p.localId === l.id && !p.recebido && !p.pagarManual && p.valor > 0) { p.pagarEm = calcPagamento(p.data, regra); toque(p); n++; } });
      salvar();
      const primeiro = telaArg && telaArg.primeiro;
      if (!primeiro || tourVisto()) toast(primeiro ? 'PRONTO ✓ TOQUE NUM DIA DO CALENDÁRIO PARA LANÇAR' : 'LOCAL SALVO ✓' + (n ? ' · ' + n + ' pagamento(s) recalculado(s)' : ''));
      mostrar(primeiro ? 'inicio' : 'locais');
      if (primeiro && !tourVisto()) setTimeout(iniciarTour, 500);
    };
    if ($('lf-arq')) $('lf-arq').onclick = () => { const l = local($('lf-id').value); l.arquivado = !l.arquivado; toque(l); salvar(); toast(l.arquivado ? 'LOCAL ARQUIVADO' : 'LOCAL DE VOLTA ✓'); mostrar('locais'); };
    if ($('lf-del')) $('lf-del').onclick = async () => {
      const l = local($('lf-id').value), n = D.plantoes.filter((p) => p.localId === l.id).length;
      if (n) { if (await confirmar(l.nome + ' tem ' + n + ' plantão(ões) lançado(s). Para não perder o histórico, o local será ARQUIVADO (some da hora de lançar).', { sim: 'Arquivar' })) { l.arquivado = true; toque(l); salvar(); mostrar('locais'); } return; }
      if (!(await confirmar('Excluir ' + l.nome + '?', { sim: 'Excluir', perigo: true }))) return;
      D.locais = D.locais.filter((x) => x.id !== l.id); D.apagados[l.id] = Date.now(); salvar(); toast('LOCAL EXCLUÍDO'); mostrar('locais');
    };
  }

  // ═════════ FOLHA: lançar / editar plantão ═════════
  let F = null;   // estado da folha
  function ultimoExtra(localId, turno) {
    const L = D.plantoes.filter((p) => p.localId === localId && p.valor > 0 && valido(p)).sort((a, b) => a.data < b.data ? 1 : -1);
    const x = L.find((p) => p.turno === turno) || L[0];
    return x ? x.valor : 0;
  }
  function turnosDoLocal(l) { const t = ORDEM_T.filter((k) => l && l.valores && l.valores[k] > 0); return t.length ? t : T_BASE; }
  function aplicarLocalTurno() {
    const l = local(F.localId); if (!l) return;
    const ts = turnosDoLocal(l);
    if (!F.turno || (!F.editId && !F.turnoFixo && ts.indexOf(F.turno) < 0)) F.turno = ts[0];
    // CLT: todo lançamento é plantão EXTRA (a escala vem da tela de escala); valor sugerido = último extra
    if (l.tipo === 'clt') { if (F.editId) { if (F.extra !== false) F.extra = true; } else if (F.extra !== false) F.extra = !F.fixoInicial; } else F.extra = null;
    if (!F.editId) F.valor = l.tipo === 'clt' ? (F.extra === false ? 0 : ultimoExtra(l.id, F.turno) || (l.valores && l.valores[F.turno]) || 0) : (l.valores && l.valores[F.turno]) || 0;
    F.forma = l.forma; F.pagarManual = false;
    if (!F.editId || !F.hIni) { const h = horaDe(l, F.turno); F.hIni = h[0]; F.hFim = h[1]; }
    F.pagarEm = calcPagamento(F.data, l.regra);
  }
  /* Plantão fixo semanal (v1.12.0): um ou mais dias da semana (ex.: 24 h toda terça e sexta) repetidos até o fim do mês
   * ou por 1 ano. Cada dia vira um plantão próprio (dá para editar, cancelar ou trocar só aquele), ligados por `serie`.
   * O dia da semana da data escolhida é sempre um deles. */
  function diasRep() { const w = dt(F.data).getDay(), ds = Array.isArray(F.dias) ? F.dias.slice() : []; if (ds.indexOf(w) < 0) ds.push(w); return ds; }
  function datasRepetir(k, modo, dows) {
    if (modo !== 'mes' && modo !== 'ano') return [k];
    const out = [], lim = modo === 'mes' ? k.slice(0, 7) + '-' + pad(diasNoMes(k.slice(0, 7))) : somaDias(k, 364);
    for (let d = k; d <= lim; d = somaDias(d, 1)) if (d === k || dows.indexOf(dt(d).getDay()) >= 0) out.push(d);
    return out;
  }
  function htmlRepetir() {
    const ds = diasRep(), w = dt(F.data).getDay(), m = datasRepetir(F.data, 'mes', ds), a = datasRepetir(F.data, 'ano', ds);
    const ch = (k, t, sub) => '<button type="button" class="chip' + (F.repetir === k ? ' on' : '') + '" data-f-repetir="' + k + '">' + t + '<small>' + sub + '</small></button>';
    const qt = (L) => (L.length > 1 ? L.length + ' plantões' : '1 plantão') + ' · até ' + dataBr(L[L.length - 1], true);
    return '<h3>REPETIR TODA SEMANA?</h3><div class="chips repetir">' +
      ch('nao', 'Só este dia', dataBr(F.data, true)) + ch('mes', 'Até o fim do mês', qt(m)) + ch('ano', 'Por 1 ano', qt(a)) + '</div>' +
      (F.repetir === 'nao' ? '' : '<p class="dim" style="font-size:13px;margin-top:10px">Em quais dias da semana? (este turno e horário)</p><div class="chips dows">' +
        [1, 2, 3, 4, 5, 6, 0].map((d) => '<button type="button" class="chip' + (ds.indexOf(d) >= 0 ? ' on' : '') + '" data-f-dow="' + d + '"' + (d === w ? ' title="dia da data escolhida (para tirar, mude a data)"' : '') + '>' + DOW_C[d] + (d === w ? '<small>data</small>' : '') + '</button>').join('') + '</div>' +
        '<p class="dim" style="font-size:12px;margin-top:6px">Toda ' + textoDows(ds) + '. Outro turno (ex.: 12 h de dia em outro dia)? Salve e lance de novo com "SALVAR E LANÇAR OUTRO".</p>');
  }
  function abrirFolha(o) {
    if (!locaisAtivos().length && !(o && o.editId)) { mostrar('local', { id: 'novo', primeiro: true }); return; }
    o = o || {};
    if (o.editId) {
      const p = D.plantoes.find((x) => x.id === o.editId); if (!p) return;
      F = { editId: p.id, localId: p.localId, turno: p.turno, data: p.data, valor: p.valor, forma: p.forma, pagarEm: p.pagarEm, pagarManual: !!p.pagarManual, extra: p.extra, obs: p.obs || '', hIni: horaPl(p)[0], hFim: horaPl(p)[1] };
    } else {
      const ult = D.plantoes.slice().sort((a, b) => (b.mod || 0) - (a.mod || 0)).find((p) => local(p.localId) && !local(p.localId).arquivado);
      F = { localId: o.localId || (ult ? ult.localId : locaisAtivos()[0].id), turno: o.turno || null, data: o.data || hoje(), obs: '', extra: null, soTipo: o.soTipo || null, fixoInicial: !!o.fixo, repetir: 'mes', dias: null };
      if (!local(F.localId) || local(F.localId).arquivado || locaisDoF().indexOf(local(F.localId)) < 0) F.localId = (locaisDoF()[0] || locaisAtivos()[0]).id;
      // v1.2.0: lançamento novo começa pela pergunta do turno (☀️ / 🌙 / 24h); atalho já sabe local e turno
      F.passo = o.turno ? 'dados' : 'turno'; F.turnoFixo = !!o.turno;
      aplicarLocalTurno();
    }
    desenharFolha(); $('folha').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  /* Locais oferecidos no lançamento: todos, ou só CLT / só homecare quando veio do menu do + (v1.6.0). */
  function locaisDoF() {
    const at = locaisAtivos(), t = F && F.soTipo;
    const L = t === 'clt' ? at.filter((l) => l.tipo === 'clt') : t === 'homecare' ? at.filter((l) => l.tipo !== 'clt') : at;
    return L.length ? L : at;
  }
  function fecharFolha() { $('folha').hidden = true; F = null; document.body.style.overflow = ''; }
  function desenharPasso() {
    const d = dt(F.data), cab = '<h2 id="folha-tit">' + DOW_L[d.getDay()].toUpperCase() + ' · ' + dataBr(F.data, true) +
      '<button type="button" class="fechar" data-f="fechar" aria-label="Fechar">✕</button></h2>';
    if (F.passo === 'turno') {
      const L = plantoesDe(F.data, F.data), clin = T_CLINICA.filter((t) => locaisAtivos().some((x) => x.valores && x.valores[t] > 0));
      const E = escalaNoDia(F.data);
      $('folha-box').innerHTML = cab +
        (E.length ? '<h3>📋 SUA ESCALA NESTE DIA</h3>' + E.map((x) => '<div class="pl esc-l ' + x.tipo + '"' + (x.troca ? ' data-f-troca-edit="' + x.troca.id + '" role="button" tabindex="0"' : '') + '>' +
          '<span class="e" aria-hidden="true">' + (x.tipo === 'sai' ? '⇄' : ic(x.turno)) + '</span><div class="meio"><b>' + nl((x.localId)) + (horario(x) ? ' · ' + horario(x) : '') + '</b><small>' +
          (x.tipo === 'escala' ? 'Plantão da escala (' + TURNOS[x.turno].n.toLowerCase() + ')' : esc(textoTroca(x.troca))) + '</small></div>' +
          (x.tipo === 'escala' ? '<button type="button" class="btn mini roxo" data-f-trocar="' + x.localId + '">⇄ TROCAR</button>' : '<span class="v">›</span>') + '</div>').join('') : '') +
        htmlConflitosDia(F.data) +
        (locaisCLT().length && !E.some((x) => x.tipo === 'escala') ? '<button type="button" class="chip" data-f-trocar="" style="margin-top:8px;width:100%;text-align:center">⇄ Registrar troca ou dia especial neste dia</button>' : '') +
        (L.length ? '<h3>JÁ LANÇADOS NESTE DIA</h3>' + L.map((x) => linhaPlantao(x).replace('data-edit=', 'data-f-edit=')).join('') : '') +
        '<h3>' + (F.soTipo === 'clt' ? (F.fixoInicial ? '📋 PLANTÃO FIXO (CLT) · QUAL TURNO?' : '💼 PLANTÃO EXTRA (CLT) · QUAL TURNO?') : L.length ? 'LANÇAR OUTRO PLANTÃO' : E.length ? 'LANÇAR PLANTÃO EXTRA OU DE OUTRO LOCAL' : 'QUAL PLANTÃO?') + '</h3><div class="turno-grande">' +
        ['dia', 'noite', 'h24'].map((t) => '<button type="button" class="tg-' + t + '" data-f-passo-turno="' + t + '"><span class="e" aria-hidden="true">' + ic(t) + '</span>' + (t === 'h24' ? '24 horas' : TURNOS[t].n) + '</button>').join('') + '</div>' +
        '<div class="turno-mini">' + ['diaria'].concat(clin).map((t) => '<button type="button" class="chip" data-f-passo-turno="' + t + '"><span class="e" aria-hidden="true">' + ic(t) + '</span>' + TURNOS[t].n + '<small>' + hm(HORA_PADRAO[t][0]) + '–' + hm(HORA_PADRAO[t][1]) + '</small></button>').join('') + '</div>' +
        '<p class="dim" style="font-size:12px;margin-top:10px">O plantão noturno conta no dia em que começa.</p>';
      return;
    }
    const t = F.turno;   // passo 'local'
    $('folha-box').innerHTML = cab + '<p class="dim" style="font-size:13px">' + ic(t) + ' ' + TURNOS[t].d + '</p><h3>ONDE?</h3><div class="perfis">' +
      locaisDoF().map((x) => '<button type="button" class="chip" data-f-escolhe-local="' + x.id + '">' + naipeHtml(naipeDe(x)) + ' ' + esc(x.nome) +
        '<small>' + (x.tipo === 'clt' ? (F.fixoInicial ? 'CLT · plantão fixo (sem valor, no salário)' : 'CLT · extra (com valor) ou fixo (sem valor)') : x.valores && x.valores[t] > 0 ? brl(x.valores[t]) : 'sem valor de ' + TURNOS[t].n.toLowerCase() + ' cadastrado') + '</small></button>').join('') +
      '<button type="button" class="chip novo" data-f="novo-local">+ novo local</button></div>' +
      '<button type="button" class="btn full" data-f="voltar">‹ VOLTAR</button>';
  }
  function desenharFolha() {
    if (F.passo === 'troca') return desenharTroca();
    if (F.passo === 'menu') {
      const temHc = locaisAtivos().some((l) => l.tipo !== 'clt');
      const it = (k, e, t, d) => '<button type="button" class="menu-mais" data-f-menu="' + k + '"><span class="e" aria-hidden="true">' + e + '</span><span><b>' + t + '</b><small>' + d + '</small></span></button>';
      $('folha-box').innerHTML = '<h2 id="folha-tit">+ O QUE VOCÊ QUER LANÇAR?<button type="button" class="fechar" data-f="fechar" aria-label="Fechar">✕</button></h2>' +
        (temHc ? it('hc', '🏠', 'Plantão homecare', 'com o valor de cada local') : '') +
        it('clt', '💼', 'Plantão extra (CLT)', 'pago à parte do salário · você informa o valor') +
        it('fixo', '📋', 'Plantão fixo (CLT)', 'no salário, sem valor · pode repetir toda semana') +
        it('troca', '⇄', 'Troca de plantão', 'com quem trocou, dia especial, pagar ou receber') +
        it('escala', '📋', 'Escala do mês (CLT)', 'dias e horário de cada emprego');
      return;
    }
    if (!F.editId && (F.passo === 'turno' || F.passo === 'local')) return desenharPasso();
    const l = local(F.localId), p = F.editId && D.plantoes.find((x) => x.id === F.editId);
    const locs = D.locais.filter((x) => !x.arquivado || x.id === F.localId);
    const ts = turnosDoLocal(l);
    const formas = Object.keys(FORMAS).map((f) => '<option value="' + f + '"' + (F.forma === f ? ' selected' : '') + '>' + FORMAS[f] + '</option>').join('');
    const temValor = F.valor > 0;
    $('folha-box').innerHTML = '<h2 id="folha-tit">' + (F.editId ? '✏️ PLANTÃO' : '+ LANÇAR PLANTÃO') + '<button type="button" class="fechar" data-f="fechar" aria-label="Fechar">✕</button></h2>' +
      '<h3>LOCAL</h3><div class="chips">' + locs.map((x) => '<button type="button" class="chip' + (x.id === F.localId ? ' on' : '') + '" data-f-local="' + x.id + '">' + naipeHtml(naipeDe(x)) + ' ' + esc(x.nome) + '</button>').join('') +
      (F.editId ? '' : '<button type="button" class="chip novo" data-f="novo-local">+ local</button>') + '</div>' +
      '<h3>TURNO</h3><div class="turnos">' + ORDEM_T.filter((t) => T_BASE.indexOf(t) >= 0 || ts.indexOf(t) >= 0 || t === F.turno).map((t) => '<button type="button" class="chip' + (t === F.turno ? ' on' : '') + '" data-f-turno="' + t + '"' + (ts.indexOf(t) < 0 && t !== F.turno ? ' style="opacity:.45"' : '') + '><span class="e" aria-hidden="true">' + ic(t) + '</span>' + TURNOS[t].n + '</button>').join('') + '</div>' +
      (l && l.tipo === 'clt' ? '<h3>TIPO DE PLANTÃO (CLT)</h3><div class="chips tipo-clt"><button type="button" class="chip' + (F.extra !== false ? ' on' : '') + '" data-f-extra="1">💼 Extra<small>pago à parte · com valor</small></button>' +
        '<button type="button" class="chip' + (F.extra === false ? ' on' : '') + '" data-f-extra="0">📋 Fixo<small>no salário · sem valor</small></button></div>' +
        (F.extra === false ? '<p class="nota-clt">📋 <b>Plantão fixo</b>: já está no salário, não pede valor. Cai sempre nos mesmos dias da semana? ' +
          (F.editId ? '' : 'Escolha a data e, logo abaixo, se ele se repete toda semana.') + '</p>' :
          '<p class="nota-clt">💼 <b>Plantão extra (CLT)</b>: pago à parte do salário. Informe o valor.</p>') : '') +
      '<div class="linha"><div><label for="ff-data">Data (início)</label><input type="date" id="ff-data" value="' + F.data + '"></div>' +
      (l && l.tipo === 'clt' && F.extra === false ? '' : '<div><label for="ff-valor">Valor (R$)</label><input id="ff-valor" class="num" inputmode="decimal" placeholder="0,00" value="' + (F.valor > 0 ? fmtNum(F.valor) : '') + '"></div>') + '</div>' +
      '<p class="dim" style="font-size:12px;margin-top:4px">' + DOW_L[dt(F.data).getDay()] + (F.turno === 'noite' ? ' · o plantão noturno conta no dia em que começa' : '') + '</p>' +
      '<div class="linha"><div><label for="ff-hi">Entra</label><input type="time" id="ff-hi" value="' + (F.hIni || '') + '"></div><div><label for="ff-hf">Sai</label><input type="time" id="ff-hf" value="' + (F.hFim || '') + '"></div></div>' +
      (l && l.tipo === 'clt' && F.extra === false && !F.editId ? htmlRepetir() : '') +
      conflitoDoLancamento() +
      // a área de pagamento só aparece/some ao digitar o valor (sem redesenhar a folha: o toque em SALVAR não se perde)
      '<div id="ff-pagbox"' + (temValor ? '' : ' hidden') + '><p class="prev-pag" id="ff-prev">' + textoPrevPag(l) + '</p>' +
        '<details><summary>Mudar pagamento</summary><div class="linha"><div><label for="ff-pag">Data do pagamento</label><input type="date" id="ff-pag" value="' + (F.pagarEm || '') + '"></div>' +
        '<div><label for="ff-forma">Forma</label><select id="ff-forma">' + formas + '</select></div></div></details></div>' +
      '<details><summary>Anotar algo</summary><label for="ff-obs">Observação</label><input id="ff-obs" maxlength="120" value="' + esc(F.obs) + '" placeholder="opcional"></details>' +
      (p && p.recebido ? '<p class="prev-pag" style="border-color:var(--verde);color:var(--verde)">✓ Recebido em ' + dataBr(p.recebido.data, true) + ' · ' + brl(valorRecebido(p)) + '</p>' : '') +
      '<div class="acoes-folha">' + (F.editId ?
        '<button type="button" class="btn roxo cheio largo" data-f="salvar">SALVAR</button>' +
        (p && p.recebido ? '<button type="button" class="btn largo" data-f="desreceber">DESFAZER "RECEBI"</button>' : '') +
        '<button type="button" class="btn amarelo" data-f="cancelar">' + (p && p.status === 'cancelado' ? 'REATIVAR' : 'CANCELADO') + '</button><button type="button" class="btn perigo" data-f="excluir">EXCLUIR</button>' :
        '<button type="button" class="btn roxo cheio largo" data-f="salvar">SALVAR</button><button type="button" class="btn largo" data-f="outro">SALVAR E LANÇAR OUTRO</button>' +
        '<button type="button" class="btn largo" data-f="voltar">‹ VOLTAR</button>') + '</div>';
  }
  function textoPrevPag(l) {
    return '💰 Pagamento: <b>' + (F.pagarEm ? dataBr(F.pagarEm, true) : 'sem data') + '</b> · ' + esc(FORMAS[F.forma] || '') + '<br><small class="dim">' + (F.pagarManual ? 'data escolhida por você' : esc(textoRegra(l && l.regra))) + '</small>';
  }
  function lerFolhaCampos() {
    if ($('ff-data')) F.data = $('ff-data').value || F.data;
    if ($('ff-valor') && !$('ff-valor').disabled) { const v = numero($('ff-valor').value); F.valor = $('ff-valor').value.trim() === '' ? 0 : v; }
    if ($('ff-obs')) F.obs = $('ff-obs').value.trim();
    if ($('ff-hi') && $('ff-hi').value) F.hIni = $('ff-hi').value;
    if ($('ff-hf') && $('ff-hf').value) F.hFim = $('ff-hf').value;
    if ($('ff-forma')) F.forma = $('ff-forma').value;
    if ($('ff-pag') && $('ff-pag').value && $('ff-pag').value !== F.pagarEm) { F.pagarEm = $('ff-pag').value; F.pagarManual = true; }
  }
  async function salvarFolha(outro) {
    lerFolhaCampos();
    const l = local(F.localId);
    if (!l) return toast('Escolha o local', 'erro');
    if (!F.turno) return toast('Escolha o turno', 'erro');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.data)) return toast('Data inválida', 'erro');
    if (l.tipo === 'clt' && F.extra === false) F.valor = 0;   // fixo: no salário, nunca tem valor
    if (!(F.valor >= 0 && F.valor < 100000)) return toast('Valor inválido', 'erro');
    if (l.tipo === 'clt' && F.extra !== false && !(F.valor > 0)) { toast('Informe o valor do plantão extra', 'erro'); if ($('ff-valor')) $('ff-valor').focus(); return; }
    const dup = D.plantoes.find((x) => x.id !== F.editId && x.localId === F.localId && x.data === F.data && x.turno === F.turno && valido(x));
    if (dup && !(await confirmar('Já existe ' + TURNOS[F.turno].n.toLowerCase() + ' em ' + l.nome + ' no dia ' + dataBr(F.data) + '. Lançar outro mesmo assim?', { sim: 'Lançar' }))) return;
    let p = F.editId && D.plantoes.find((x) => x.id === F.editId);
    if (!p) { p = { id: novoId(), status: 'ok', recebido: null, criadoEm: new Date().toISOString() }; D.plantoes.push(p); }
    if (!F.pagarManual) F.pagarEm = calcPagamento(F.data, l.regra);
    Object.assign(p, { localId: F.localId, turno: F.turno, data: F.data, valor: Math.round(F.valor * 100) / 100, forma: F.forma,
      pagarEm: F.valor > 0 ? F.pagarEm : null, pagarManual: F.pagarManual || undefined, hIni: F.hIni || undefined, hFim: F.hFim || undefined, extra: l.tipo === 'clt' ? !!F.extra : undefined, fixo: l.tipo === 'clt' && F.extra === false ? true : undefined, obs: F.obs || undefined });
    toque(p);
    const datas = !F.editId && p.fixo ? datasRepetir(F.data, F.repetir, diasRep()) : [F.data];
    if (datas.length > 1) {
      const serie = p.serie = novoId(); let n = 1, ja = 0, conf = 0;
      datas.slice(1).forEach((k) => {
        if (D.plantoes.some((x) => x.localId === p.localId && x.data === k && x.turno === p.turno && valido(x))) { ja++; return; }
        const q = { id: novoId(), status: 'ok', recebido: null, criadoEm: new Date().toISOString(), localId: p.localId, turno: p.turno, data: k, valor: 0, forma: p.forma,
          pagarEm: null, hIni: p.hIni, hFim: p.hFim, extra: false, fixo: true, serie: serie, obs: p.obs };
        D.plantoes.push(q); toque(q); n++;
      });
      salvar();
      datas.forEach((k) => { if (conflitosNoDia(k).conf.length) conf++; });
      toast(n + ' PLANTÕES FIXOS SALVOS ✓ ' + TURNOS[p.turno].e + ' TODA ' + textoDows(diasRep()).toUpperCase() + ' ATÉ ' + dataBr(datas[datas.length - 1], true) +
        (ja ? ' · ' + ja + ' JÁ EXISTIA' + (ja > 1 ? 'M' : '') : '') + (conf ? ' · ⚠ ' + conf + ' DIA(S) BATEM COM OUTRO TRABALHO' : ''));
    } else {
      salvar();
      toast('PLANTÃO SALVO ✓ ' + TURNOS[p.turno].e + ' ' + (p.valor > 0 ? brl(p.valor) + (p.pagarEm ? ' · paga ' + dataBr(p.pagarEm) : '') : p.fixo ? 'FIXO · NO SALÁRIO' : ''));
    }
    if (outro) {   // mesmo dia e mesmo local; o próximo turno da lista
      const ts = turnosDoLocal(l), prox = ts[(ts.indexOf(F.turno) + 1) % ts.length];
      F = { localId: F.localId, turno: prox, data: F.data, obs: '', extra: null, passo: 'turno', soTipo: F.soTipo, fixoInicial: F.fixoInicial, repetir: F.repetir, dias: null }; aplicarLocalTurno(); desenharFolha(); redesenhar();
      $('folha-box').scrollTop = 0;
    } else { fecharFolha(); redesenhar(); }
  }
  $('folha').addEventListener('click', async (e) => {
    if (e.target === $('folha')) return fecharFolha();
    const ed = e.target.closest('[data-f-edit]'); if (ed && F) return abrirFolha({ editId: ed.dataset.fEdit });
    const te = e.target.closest('[data-f-troca-edit]'); if (te && F && !e.target.closest('button')) return abrirTroca({ id: te.dataset.fTrocaEdit });
    const tb = e.target.closest('[data-f-trocar]'); if (tb && F) return abrirTroca({ data: F.data, localId: tb.dataset.fTrocar });
    if (F && F.passo === 'troca' && clicarTroca(e)) return;
    const b = e.target.closest('button'); if (!b || !F) return;
    if (b.dataset.fMenu) {
      const k = b.dataset.fMenu, dia = F.data;
      if (k === 'troca') { F = null; return abrirTroca({ data: dia }); }
      if (k === 'escala') { fecharFolha(); return mostrar('escala'); }
      return abrirFolha({ data: dia, soTipo: k === 'clt' || k === 'fixo' ? 'clt' : 'homecare', fixo: k === 'fixo' });
    }
    if (b.dataset.fPassoTurno) {
      F.turno = b.dataset.fPassoTurno; F.turnoFixo = true;
      const at = locaisDoF();
      if (at.length === 1) { F.localId = at[0].id; F.extra = null; aplicarLocalTurno(); F.passo = 'dados'; }
      else F.passo = 'local';
      return desenharFolha();
    }
    if (b.dataset.fEscolheLocal) { F.localId = b.dataset.fEscolheLocal; F.extra = null; aplicarLocalTurno(); F.passo = 'dados'; return desenharFolha(); }
    if (b.dataset.f === 'voltar') { F.passo = F.passo === 'dados' && locaisDoF().length > 1 ? 'local' : 'turno'; return desenharFolha(); }
    if (b.dataset.fLocal) { lerFolhaCampos(); F.localId = b.dataset.fLocal; F.extra = null; aplicarLocalTurno(); desenharFolha(); return; }
    if (b.dataset.fTurno) { lerFolhaCampos(); F.turno = b.dataset.fTurno; F.turnoFixo = true; const l = local(F.localId); { const h = horaDe(l, F.turno); F.hIni = h[0]; F.hFim = h[1]; } if (l && !(l.tipo === 'clt' && !F.extra)) F.valor = (l.valores && l.valores[F.turno]) || 0; desenharFolha(); return; }
    if (b.dataset.fRepetir) { lerFolhaCampos(); F.repetir = b.dataset.fRepetir; desenharFolha(); return; }
    if (b.dataset.fDow) {
      lerFolhaCampos(); const d = +b.dataset.fDow, ds = diasRep();
      if (d === dt(F.data).getDay()) return toast('É o dia da data escolhida: para tirar, mude a data', 'erro');
      F.dias = ds.indexOf(d) >= 0 ? ds.filter((x) => x !== d) : ds.concat([d]); desenharFolha(); return;
    }
    if (b.dataset.fExtra) { lerFolhaCampos(); F.extra = b.dataset.fExtra === '1'; const l = local(F.localId); F.valor = F.extra ? ultimoExtra(l.id, F.turno) || (l.valores && l.valores[F.turno]) || 0 : 0; desenharFolha(); return; }
    const f = b.dataset.f;
    if (f === 'fechar') return fecharFolha();
    if (f === 'novo-local') { fecharFolha(); return mostrar('local', { id: 'novo' }); }
    if (f === 'salvar' || f === 'outro') return salvarFolha(f === 'outro');
    const p = D.plantoes.find((x) => x.id === F.editId); if (!p) return;
    if (f === 'cancelar') { p.status = p.status === 'cancelado' ? 'ok' : 'cancelado'; toque(p); salvar(); toast(p.status === 'cancelado' ? 'PLANTÃO MARCADO COMO CANCELADO' : 'PLANTÃO REATIVADO ✓'); fecharFolha(); redesenhar(); }
    if (f === 'desreceber') { p.recebido = null; toque(p); salvar(); toast('"RECEBI" DESFEITO'); desenharFolha(); redesenhar(); }
    if (f === 'excluir') {
      const prox = p.serie ? D.plantoes.filter((x) => x.serie === p.serie && x.id !== p.id && x.data > p.data && !x.recebido) : [];
      const campos = prox.length ? '<div class="chips" style="flex-direction:column;align-items:stretch;margin-top:8px">' +
        '<label class="chip"><input type="radio" name="exc-serie" value="um" checked> Só este dia (' + dataBr(p.data, true) + ')</label>' +
        '<label class="chip"><input type="radio" name="exc-serie" value="prox"> Este e os próximos ' + prox.length + ' da série (até ' + dataBr(prox.map((x) => x.data).sort().pop(), true) + ')</label></div>' : '';
      if (!(await confirmar(prox.length ? 'Excluir plantão fixo semanal?' : 'Excluir este plantão?', { sim: 'Excluir', perigo: true, campos: campos }))) return;
      const tudo = prox.length && (document.querySelector('input[name="exc-serie"]:checked') || {}).value === 'prox';
      const ids = {}; ids[p.id] = 1; if (tudo) prox.forEach((x) => { ids[x.id] = 1; });
      const agora = Date.now(); Object.keys(ids).forEach((id) => { D.apagados[id] = agora; });
      D.plantoes = D.plantoes.filter((x) => !ids[x.id]); salvar();
      toast(tudo ? (prox.length + 1) + ' PLANTÕES EXCLUÍDOS' : 'PLANTÃO EXCLUÍDO'); fecharFolha(); redesenhar();
    }
  });
  function atualizarPagbox() {
    if (!F || !$('ff-pagbox')) return;
    lerFolhaCampos();
    if (F.valor > 0 && !F.pagarEm) { F.pagarEm = calcPagamento(F.data, (local(F.localId) || {}).regra); if ($('ff-pag')) $('ff-pag').value = F.pagarEm || ''; }
    $('ff-pagbox').hidden = !(F.valor > 0); $('ff-prev').innerHTML = textoPrevPag(local(F.localId));
  }
  $('folha').addEventListener('input', (e) => { if (F && e.target.id === 'ff-valor') atualizarPagbox(); });
  $('folha').addEventListener('change', (e) => {
    if (!F) return;
    if (F.passo === 'troca') { if (e.target.id === 'tr-qtd' || e.target.id === 'tr-local') { lerTroca(); desenharTroca(); } return; }
    if (e.target.id === 'ff-hi' || e.target.id === 'ff-hf') { lerFolhaCampos(); desenharFolha(); }
    if (e.target.id === 'ff-data') { lerFolhaCampos(); if (!F.pagarManual) F.pagarEm = calcPagamento(F.data, (local(F.localId) || {}).regra); desenharFolha(); }
    if (e.target.id === 'ff-valor' || e.target.id === 'ff-forma' || e.target.id === 'ff-pag') atualizarPagbox();
  });
  /* Pagar plantão (v1.13.0): colega cobre um dia seu (CLT) e você paga em dinheiro — troca 'pago' ou dia especial 'pagoCash'.
   * Fica em Receber → A pagar até "Paguei" (t.pagoEm); entra no resumo do mês do dia coberto como "pago a colegas"
   * (o BRUTO não muda, decisão do dono) e vai ao Financeiro como despesa depois de pago. */
  function pagamentos() {
    return D.trocas.filter((t) => (t.tipo === 'pago' || (t.tipo === 'especial' && t.modo === 'pagoCash')) && t.valor > 0).map((t) => {
      const dia = t.tipo === 'pago' ? (t.sai || [])[0] : t.esp;
      return { t: t, dia: dia, valor: t.valor, pagarEm: t.pagarEm || dia, pagoEm: t.pagoEm || null, forma: t.forma };
    }).filter((x) => x.dia);
  }
  const pagosNoMes = (ini, fim) => pagamentos().filter((x) => x.dia >= ini && x.dia <= fim).reduce((s, x) => s + x.valor, 0);
  function linhasPagos(M, ini, fim) {
    const pg = pagosNoMes(ini, fim); if (!(pg > 0)) return '';
    return '<div class="total" style="margin-top:8px"><span>💸 Pago a colegas</span><span class="num" style="color:var(--vermelho)">− ' + brl(pg) + '</span></div>' +
      '<div class="total"><span>Líquido (bruto − pago a colegas)</span><span class="num">' + brl(somaV(M) - pg) + '</span></div>';
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('folha').hidden && $('modal').hidden) fecharFolha(); });
  // "Colega cobre, eu pago": enquanto a pessoa não mexe em "Quando você paga", acompanha o dia coberto
  $('folha').addEventListener('change', (e) => {
    const g = $('tr-pag'); if (!g || !e.target) return;
    if (e.target.id === 'tr-pag') delete g.dataset.auto;
    else if (e.target.id === 'tr-sai' && g.dataset.auto && e.target.value) g.value = e.target.value;
  });

  function htmlConflitosDia(k) {
    const c = conflitosNoDia(k), nm = (x) => nl((x.localId)) + ' (' + hhmm(x) + ')';
    return c.conf.map((p) => '<div class="alerta-conf"><b>⚠ CONFLITO DE HORÁRIO</b><br>' + nm(p[0]) + ' e ' + nm(p[1]) +
        ' no mesmo horário. Troque ou pague um dos dois (botão ⇄ TROCAR acima).</div>').join('') +
      c.emenda.map((p) => '<div class="alerta-emenda">↪ <b>Dia emendado:</b> sai de ' + nl((p[0].localId)) + ' às ' + hm(p[0].hFim) + ' e entra em ' + nl((p[1].localId)) + ' às ' + hm(p[1].hIni) + ' (' + Math.round((Math.max(p[0].fim, p[1].fim) - Math.min(p[0].ini, p[1].ini)) / 60) + ' h seguidas).</div>').join('');
  }

  // ═════════ TROCA DE PLANTÃO (folha, passo 'troca') ═════════
  const MODOS = {
    pagoPlantoes: 'Eu folgo no dia especial e pago com plantões',
    receboPlantoes: 'Eu faço o dia especial e recebo plantões',
    pagoCash: 'Eu folgo no dia especial e pago em dinheiro',
    receboCash: 'Eu faço o dia especial e recebo em dinheiro'
  };
  function abrirTroca(o) {
    const t = o.id && D.trocas.find((x) => x.id === o.id);
    const lid = (t && t.localId) || o.localId || (locaisCLT()[0] || locaisAtivos()[0] || {}).id;
    const ehEscala = !t && escalaNoDia(o.data).some((x) => x.tipo === 'escala' && x.localId === lid);
    const e = escalaDe(lid, (o.data || hoje()).slice(0, 7));
    const tr = t ? JSON.parse(JSON.stringify(t)) : { tipo: 'simples', com: '', localId: lid, turno: (e && e.turno) || 'dia', sai: ehEscala ? [o.data] : [], entra: ehEscala ? [] : [o.data], modo: 'pagoPlantoes', qtd: 2, esp: o.data, forma: 'pix' };
    tr.datas = t ? (t.modo === 'receboPlantoes' ? (t.sai || []).slice() : (t.entra || []).slice()) : [];
    const deFora = !F || $('folha').hidden;
    F = Object.assign(F && !deFora ? F : {}, { passo: 'troca', trDeFora: deFora, tr: tr, data: o.data || (t && (t.esp || (t.sai || [])[0] || (t.entra || [])[0])) || hoje() });
    desenharTroca(); $('folha').hidden = false; document.body.style.overflow = 'hidden';
  }
  function lerTroca() {
    const T = F.tr, v = (id) => $(id) ? $(id).value.trim() : undefined;
    if (v('tr-com') !== undefined) T.com = v('tr-com');
    if (v('tr-local')) T.localId = v('tr-local');
    if (v('tr-obs') !== undefined) T.obs = v('tr-obs');
    if (T.tipo === 'simples') { if ($('tr-sai')) T.sai = [v('tr-sai')].filter(Boolean); if ($('tr-entra')) T.entra = [v('tr-entra')].filter(Boolean); }
    else if (T.tipo === 'pago') {
      if ($('tr-sai')) T.sai = [v('tr-sai')].filter(Boolean);
      if ($('tr-valor')) T.valor = numero(v('tr-valor'));
      if ($('tr-pag')) T.pagarEm = v('tr-pag');
      if ($('tr-forma')) T.forma = v('tr-forma');
    } else {
      if ($('tr-esp')) T.esp = v('tr-esp');
      if ($('tr-qtd')) T.qtd = +v('tr-qtd') || 2;
      if ($('tr-d0')) { T.datas = []; for (let i = 0; $('tr-d' + i); i++) T.datas[i] = v('tr-d' + i); }
      if ($('tr-valor')) T.valor = numero(v('tr-valor'));
      if ($('tr-pag')) T.pagarEm = v('tr-pag');
      if ($('tr-forma')) T.forma = v('tr-forma');
    }
  }
  function desenharTroca() {
    const T = F.tr, edit = !!T.id, nomes = Array.from(new Set(D.trocas.map((x) => x.com).filter(Boolean)));
    const locs = locaisCLT().length ? locaisCLT() : locaisAtivos();
    const formas = Object.keys(FORMAS).map((f) => '<option value="' + f + '"' + (T.forma === f ? ' selected' : '') + '>' + FORMAS[f] + '</option>').join('');
    const dataIn = (id, lab, val) => '<label for="' + id + '">' + lab + '</label><input type="date" id="' + id + '" value="' + (val || '') + '">';
    let corpo = '';
    if (T.tipo === 'simples') {
      corpo = dataIn('tr-sai', 'Dia que você deixa de fazer (a pessoa faz por você)', (T.sai || [])[0]) +
        dataIn('tr-entra', 'Dia que você faz no lugar dela', (T.entra || [])[0]) +
        '<p class="dim" style="font-size:12px;margin-top:4px">Deixe um dos dois em branco se ainda vai combinar a data.</p>';
    } else if (T.tipo === 'pago') {
      corpo = dataIn('tr-sai', 'Dia que o(a) colega faz por você', (T.sai || [])[0]) +
        '<label for="tr-valor">Você paga (R$)</label><input id="tr-valor" class="num" inputmode="decimal" value="' + fmtNum(T.valor) + '" placeholder="0,00">' +
        '<div class="linha"><div>' + dataIn('tr-pag', 'Quando você paga', T.pagarEm || (T.sai || [])[0]).replace('<input', '<input' + (T.pagarEm ? '' : ' data-auto="1"')) + '</div><div><label for="tr-forma">Forma</label><select id="tr-forma">' + formas + '</select></div></div>' +
        '<p class="dim" style="font-size:12px;margin-top:4px">Nesse dia você fica de folga. O valor entra em Receber → <b>A pagar</b> até você tocar em "Paguei", aparece no resumo do mês como "pago a colegas" e vai para o Vigia Financeiro como despesa.</p>';
    } else {
      const pl = T.modo === 'pagoPlantoes' || T.modo === 'receboPlantoes', q = T.qtd || 2;
      corpo = dataIn('tr-esp', 'Data especial (Natal, Réveillon, aniversário…)', T.esp) +
        '<h3>COMO FICA</h3><div class="perfis">' + Object.keys(MODOS).map((k) => '<button type="button" class="chip' + (T.modo === k ? ' on' : '') + '" data-tr-modo="' + k + '">' + MODOS[k] + '</button>').join('') + '</div>';
      if (pl) {
        corpo += '<label for="tr-qtd">Quantos plantões pelo dia especial</label><select id="tr-qtd">' + [1, 2, 3, 4].map((n) => '<option' + (n === q ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
          '<h3>' + (T.modo === 'pagoPlantoes' ? 'PLANTÕES QUE VOCÊ FAZ PARA PAGAR' : 'PLANTÕES QUE A PESSOA FAZ POR VOCÊ') + '</h3><div class="linha" style="flex-wrap:wrap">';
        for (let i = 0; i < q; i++) corpo += '<div style="flex:1 1 45%"><label for="tr-d' + i + '">' + (i + 1) + 'º</label><input type="date" id="tr-d' + i + '" value="' + ((T.datas || [])[i] || '') + '"></div>';
        corpo += '</div><p class="dim" style="font-size:12px;margin-top:4px">Pode deixar em branco o que ainda vai combinar: fica como pendência em Mais → Escala e trocas.</p>';
      } else {
        corpo += '<label for="tr-valor">' + (T.modo === 'pagoCash' ? 'Você paga (R$)' : 'Você recebe (R$)') + '</label><input id="tr-valor" class="num" inputmode="decimal" value="' + fmtNum(T.valor) + '">';
        if (T.modo === 'receboCash') corpo += '<div class="linha"><div>' + dataIn('tr-pag', 'Quando recebe', T.pagarEm || T.esp) + '</div><div><label for="tr-forma">Forma</label><select id="tr-forma">' + formas + '</select></div></div>' +
          '<p class="dim" style="font-size:12px;margin-top:4px">Entra em "A receber" (e no Vigia Financeiro quando você marcar "Recebi").</p>';
        else corpo += '<div class="linha"><div>' + dataIn('tr-pag', 'Quando você paga', T.pagarEm || T.esp) + '</div><div><label for="tr-forma">Forma</label><select id="tr-forma">' + formas + '</select></div></div>' +
          '<p class="dim" style="font-size:12px;margin-top:4px">Entra em Receber → A pagar até você tocar em "Paguei" (e no Vigia Financeiro como despesa).</p>';
      }
    }
    $('folha-box').innerHTML = '<h2 id="folha-tit">⇄ ' + (edit ? 'TROCA' : 'TROCA DE PLANTÃO') + '<button type="button" class="fechar" data-f="fechar" aria-label="Fechar">✕</button></h2>' +
      '<div class="chips"><button type="button" class="chip' + (T.tipo === 'simples' ? ' on' : '') + '" data-tr-tipo="simples">⇄ Troca simples<small>um dia por outro</small></button>' +
      '<button type="button" class="chip' + (T.tipo === 'especial' ? ' on' : '') + '" data-tr-tipo="especial">⭐ Data especial<small>vale 2 ou 3 plantões, ou dinheiro</small></button>' +
      '<button type="button" class="chip' + (T.tipo === 'pago' ? ' on' : '') + '" data-tr-tipo="pago">💸 Colega cobre, eu pago<small>você paga em dinheiro</small></button></div>' +
      '<label for="tr-com">Com quem?</label><input id="tr-com" list="tr-nomes" maxlength="40" value="' + esc(T.com) + '" placeholder="nome do(a) colega"><datalist id="tr-nomes">' + nomes.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
      (locs.length > 1 ? '<label for="tr-local">Local</label><select id="tr-local">' + locs.map((l) => '<option value="' + l.id + '"' + (l.id === T.localId ? ' selected' : '') + '>' + esc(l.nome) + '</option>').join('') + '</select>' : '') +
      '<h3>TURNO</h3><div class="turnos" style="grid-template-columns:repeat(3,1fr)">' + ['dia', 'noite', 'h24'].map((t) => '<button type="button" class="chip' + (T.turno === t ? ' on' : '') + '" data-tr-turno="' + t + '"><span class="e" aria-hidden="true">' + ic(t) + '</span>' + TURNOS[t].n + '</button>').join('') + '</div>' +
      corpo + '<label for="tr-obs">Observação</label><input id="tr-obs" maxlength="120" value="' + esc(T.obs || '') + '" placeholder="opcional">' +
      '<div class="acoes-folha"><button type="button" class="btn roxo cheio largo" data-f="tr-salvar">SALVAR TROCA</button>' +
      (edit ? '<button type="button" class="btn perigo largo" data-f="tr-excluir">EXCLUIR TROCA</button>' : '') +
      '<button type="button" class="btn largo" data-f="tr-voltar">‹ VOLTAR</button></div>';
  }
  function clicarTroca(e) {
    const b = e.target.closest('button'); if (!b) return false;
    const ds = b.dataset;
    if (ds.trTipo) { lerTroca(); F.tr.tipo = ds.trTipo; desenharTroca(); return true; }
    if (ds.trModo) { lerTroca(); F.tr.modo = ds.trModo; desenharTroca(); return true; }
    if (ds.trTurno) { lerTroca(); F.tr.turno = ds.trTurno; desenharTroca(); return true; }
    if (ds.f === 'tr-voltar' && F.trDeFora) { fecharFolha(); return true; }
    if (ds.f === 'tr-voltar') { F.passo = 'turno'; F.editId = null; desenharFolha(); return true; }
    if (ds.f === 'tr-salvar') { salvarTroca(); return true; }
    if (ds.f === 'tr-excluir') { excluirTroca(); return true; }
    return false;
  }
  function salvarTroca() {
    lerTroca();
    const T = F.tr, ok = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k || '');
    if (!T.com) { toast('Informe com quem foi a troca', 'erro'); return $('tr-com').focus(); }
    let sai = [], entra = [];
    if (T.tipo === 'simples') { sai = (T.sai || []).filter(ok); entra = (T.entra || []).filter(ok); if (!sai.length && !entra.length) return toast('Informe pelo menos um dos dias', 'erro'); }
    else if (T.tipo === 'pago') {
      sai = (T.sai || []).filter(ok); if (!sai.length) return toast('Informe o dia que o(a) colega faz por você', 'erro');
      if (!(T.valor > 0 && T.valor < 100000)) { toast('Informe quanto você paga', 'erro'); return $('tr-valor') && $('tr-valor').focus(); }
    } else {
      if (!ok(T.esp)) return toast('Informe a data especial', 'erro');
      const ds = (T.datas || []).slice(0, T.qtd || 2).filter(ok);
      if (T.modo === 'pagoPlantoes') { sai = [T.esp]; entra = ds; }
      else if (T.modo === 'receboPlantoes') { entra = [T.esp]; sai = ds; }
      else {
        if (!(T.valor > 0)) return toast('Informe o valor', 'erro');
        if (T.modo === 'pagoCash') sai = [T.esp]; else entra = [T.esp];
      }
    }
    let t = T.id && D.trocas.find((x) => x.id === T.id);
    if (!t) { t = { id: novoId(), criadoEm: new Date().toISOString() }; D.trocas.push(t); }
    Object.assign(t, { localId: T.localId, com: T.com, tipo: T.tipo, turno: T.turno, sai: sai, entra: entra, obs: T.obs || undefined,
      modo: T.tipo === 'especial' ? T.modo : undefined, esp: T.tipo === 'especial' ? T.esp : undefined,
      qtd: T.tipo === 'especial' && /Plantoes$/.test(T.modo) ? T.qtd || 2 : undefined,
      valor: T.tipo === 'pago' || (T.tipo === 'especial' && /Cash$/.test(T.modo)) ? Math.round(T.valor * 100) / 100 : undefined });
    const paga = t.tipo === 'pago' || (t.tipo === 'especial' && t.modo === 'pagoCash');
    t.pagarEm = paga ? (ok(T.pagarEm) ? T.pagarEm : (t.tipo === 'pago' ? sai[0] : t.esp)) : t.tipo === 'especial' && t.modo === 'receboCash' ? t.pagarEm : undefined;
    t.forma = paga ? T.forma || 'pix' : t.forma;
    if (!paga) delete t.pagoEm;
    // recebo em dinheiro → vira um plantão com valor (A receber, Financeiro); senão, some o plantão ligado (se ainda não recebido)
    const pl = t.plantaoId && D.plantoes.find((x) => x.id === t.plantaoId);
    if (t.tipo === 'especial' && t.modo === 'receboCash') {
      const p = pl || (() => { const n = { id: novoId(), status: 'ok', recebido: null, criadoEm: new Date().toISOString() }; D.plantoes.push(n); return n; })();
      Object.assign(p, { localId: t.localId, data: t.esp, turno: t.turno, valor: t.valor, pagarEm: T.pagarEm || t.esp, pagarManual: true, forma: T.forma || 'pix', trocaId: t.id, obs: 'Dia especial de ' + t.com + ' (troca)' });
      toque(p); t.plantaoId = p.id;
    } else if (pl && !pl.recebido) { D.plantoes = D.plantoes.filter((x) => x.id !== pl.id); D.apagados[pl.id] = Date.now(); delete t.plantaoId; }
    toque(t); salvar();
    const pd = pendTroca(t);
    if (t.tipo === 'pago') { toast('ANOTADO ✓ ' + (t.com || '').toUpperCase() + ' COBRE ' + dataBr(t.sai[0]) + ' · VOCÊ PAGA ' + brl(t.valor) + ' ATÉ ' + dataBr(t.pagarEm)); fecharFolha(); redesenhar(); return; }
    toast('TROCA SALVA ✓' + (pd.euFaco ? ' · você ainda deve ' + pd.euFaco + ' plantão(ões)' : pd.meFazem ? ' · ' + t.com + ' ainda te deve ' + pd.meFazem : ''));
    fecharFolha(); redesenhar();
  }
  async function excluirTroca() {
    const t = D.trocas.find((x) => x.id === F.tr.id); if (!t) return;
    if (!(await confirmar('Excluir a troca com ' + (t.com || 'colega') + '? Os dias voltam a seguir a escala.', { sim: 'Excluir', perigo: true }))) return;
    const pl = t.plantaoId && D.plantoes.find((x) => x.id === t.plantaoId);
    if (pl && !pl.recebido) { D.plantoes = D.plantoes.filter((x) => x.id !== pl.id); D.apagados[pl.id] = Date.now(); }
    D.trocas = D.trocas.filter((x) => x.id !== t.id); D.apagados[t.id] = Date.now(); salvar(); toast('TROCA EXCLUÍDA'); fecharFolha(); redesenhar();
  }

  // ═════════ PERGUNTA DA ESCALA DO MÊS (CLT) ═════════
  /* Para cada local CLT sem escala no mês mostrado (e no mês seguinte, a partir do dia 20), pergunta o dia do 1º plantão. */
  /** Diarista não muda de mês para mês: copia a escala do mês anterior (atual e próximo mês). */
  /** Remove plantões CLT antigos lançados como "Escala" (valor zero, já no salário): a escala agora vem da tela
   *  de escala. Lápide em `apagados` para a nuvem apagar também nos outros aparelhos. Pedido do dono (v1.7.0). */
  const tourVisto = () => { try { return !!localStorage.getItem('vp_tour'); } catch (e) { return true; } };
  function limparEscalaAntiga() {
    const velhos = D.plantoes.filter((p) => { const l = local(p.localId); return l && l.tipo === 'clt' && !(p.valor > 0) && p.extra !== true && !p.fixo && !p.recebido && !p.trocaId; });
    if (!velhos.length) return 0;
    const agora = Date.now(), ids = {};
    velhos.forEach((p) => { ids[p.id] = 1; D.apagados[p.id] = agora; });
    D.plantoes = D.plantoes.filter((p) => !ids[p.id]);
    salvar();
    return velhos.length;
  }
  function renovarDiaristas() {
    let mudou = false; const m0 = hoje().slice(0, 7);
    [m0, mesVizinho(m0, 1)].forEach((mes) => locaisCLT().forEach((l) => {
      const ant = escalaDe(l.id, mesVizinho(mes, -1));
      if (escalaDe(l.id, mes) || !ant || ant.semEscala || !semanal(ant)) return;
      const ti = tipoEsc(ant), e = { id: novoId(), localId: l.id, mes: mes, tipo: ti, dows: dowsDe(ant).slice(), inicio: 1, turno: ESCALAS[ti].turnos.indexOf(ant.turno) >= 0 ? ant.turno : ESCALAS[ti].turnos[0], hIni: ant.hIni, hFim: ant.hFim, auto: true };
      toque(e); D.escalas.push(e); mudou = true;
    }));
    if (mudou) salvar();
  }
  function faltaEscala(ref) {
    const meses = [ref]; if (ref === hoje().slice(0, 7) && +hoje().slice(8) >= 20) meses.push(mesVizinho(ref, 1));
    if (ref < hoje().slice(0, 7)) return null;
    for (const mes of meses) for (const l of locaisCLT()) if (!escalaDe(l.id, mes)) return { l: l, mes: mes };
    return null;
  }
  function htmlFormEscala(l, mes, e) {
    const ant = escalaDe(l.id, mesVizinho(mes, -1)) || {}, ti = e ? tipoEsc(e) : ant.tipo && !ant.semEscala ? tipoEsc(ant) : (l.escalaTipo || '12x36');
    const m = +mes.slice(5, 7) - 1, sug = e ? e.inicio : sugerirInicio(l.id, mes);
    let tu = (e && e.turno) || ant.turno || 'dia'; if (ESCALAS[ti].turnos.indexOf(tu) < 0) tu = ESCALAS[ti].turnos[0];
 const hi = (e && e.hIni) || horaDe(l, tu)[0], hf = (e && e.hFim) || horaDe(l, tu)[1], c = ESCALAS[ti].ciclo, sem7 = !!ESCALAS[ti].semanal;
    const dw = e && Array.isArray(e.dows) && e.dows.length ? e.dows : tipoEsc(ant) === ti && ant.dows ? dowsDe(ant) : ti === 'fixos' ? [] : dowsDe(null);
    const chipsIni = sem7 ? '' : [1, 2, 3].slice(0, c).map((n) => '<button type="button" class="chip' + (sug === n ? ' on' : '') + '" data-es-ini="' + n + '">Dia ' + n + '<small>' + (c === 2 ? (n % 2 ? 'dias ímpares' : 'dias pares') : n + ', ' + (n + 3) + ', ' + (n + 6) + '…') + '</small></button>').join('');
    return '<div class="card escala-q" data-es="' + l.id + '|' + mes + '"><h2>📋 ESCALA DE ' + MESES[m].toUpperCase() + ' · ' + esc(l.nome) + '</h2>' +
      '<h3 style="margin-top:4px">TIPO DE ESCALA</h3><div class="chips">' + Object.keys(ESCALAS).map((k) => '<button type="button" class="chip' + (k === ti ? ' on' : '') + '" data-es-tipo="' + k + '">' + nomeEsc(k) + '</button>').join('') + '</div>' +
      '<p class="dim" style="font-size:12px;margin-top:4px">' + ESCALAS[ti].d + '</p>' +
      (sem7 ? '<p style="margin-top:10px">Em que dias da semana você trabalha?</p><div class="chips dows" style="margin-top:8px">' +
        [1, 2, 3, 4, 5, 6, 0].map((d) => '<button type="button" class="chip' + (dw.indexOf(d) >= 0 ? ' on' : '') + '" data-es-dow="' + d + '">' + DOW_C[d] + '</button>').join('') + '</div>' :
      '<p style="margin-top:10px">Em que dia de ' + MESES[m] + ' é o seu primeiro plantão da escala?</p>' +
      '<div class="chips" style="margin-top:8px">' + chipsIni + '</div>') +
      '<label for="es-ini">' + (sem7 ? 'A partir do dia (ex.: volta de férias)' : 'Ou outro dia (ex.: volta de férias)') + '</label><input id="es-ini" class="num" inputmode="numeric" value="' + (sem7 ? (e && e.inicio) || 1 : sug || '') + '" placeholder="1 a ' + diasNoMes(mes) + '">' +
      (sug && !e ? '<p class="dim" style="font-size:12px;margin-top:4px">Sugestão: continua a alternância de ' + MESES[(m + 11) % 12] + '.</p>' : '') +
      '<h3>TURNO E HORÁRIO</h3><div class="turnos" style="grid-template-columns:repeat(' + ESCALAS[ti].turnos.length + ',1fr)">' + ESCALAS[ti].turnos.map((t) => '<button type="button" class="chip' + (tu === t ? ' on' : '') + '" data-es-turno="' + t + '"><span class="e" aria-hidden="true">' + ic(t) + '</span>' + TURNOS[t].n + '</button>').join('') + '</div>' +
      '<div class="linha"><div><label for="es-hi">Entrada</label><input type="time" id="es-hi" value="' + hi + '"></div><div><label for="es-hf">Saída</label><input type="time" id="es-hf" value="' + hf + '"></div></div>' +
      '<p class="prev-pag" id="es-prev"></p><div id="es-conf"></div>' +
      '<button type="button" class="btn roxo cheio full" data-es-salvar="' + l.id + '|' + mes + '">SALVAR ESCALA</button>' +
      '<button type="button" class="btn full" data-es-sem="' + l.id + '|' + mes + '">NÃO TENHO ESCALA NESTE MÊS</button></div>';
  }
  function perguntaEscala(ref) { const f = faltaEscala(ref); return f ? htmlFormEscala(f.l, f.mes, null) : ''; }
  function previaEscala() {
    const c = document.querySelector('.escala-q'); if (!c || !$('es-prev')) return;
    const [lid, mes] = c.dataset.es.split('|'), ini = numero($('es-ini').value), u = diasNoMes(mes);
    const tb = document.querySelector('[data-es-tipo].on'), ti = tb ? tb.dataset.esTipo : '12x36', cc = ESCALAS[ti].ciclo;
    document.querySelectorAll('[data-es-ini]').forEach((b) => b.classList.toggle('on', +b.dataset.esIni === ini));
    $('es-conf').innerHTML = '';
    if (!(ini >= 1 && ini <= u)) { $('es-prev').textContent = 'Informe o dia (1 a ' + u + ').'; return; }
    if (ESCALAS[ti].semanal) {
      const dw = Array.from(document.querySelectorAll('[data-es-dow].on')).map((b) => +b.dataset.esDow), fer = [], ds = [];
      for (let d = ini; d <= u; d++) { const k = mes + '-' + pad(d); if (dw.indexOf(dt(k).getDay()) >= 0) (ESCALAS[ti].folgaFeriado && feriado(dt(k)) ? fer : ds).push(d); }
      $('es-prev').innerHTML = dw.length ? 'Você trabalha nos dias: ' + ds.join(', ') + ' (' + ds.length + ' dias)' + (fer.length ? '<br><small class="dim">Feriado nacional (folga): ' + fer.join(', ') + '. Feriado da sua cidade: registre como troca/folga no dia.</small>' : '') +
        '<br><small class="dim">Nos próximos meses a escala de ' + nomeEsc(ti) + ' continua sozinha (pode mudar em Mais → Escala e trocas).</small>' : 'Escolha os dias da semana.';
    } else {
    const ds = []; for (let d = ini; d <= u; d += cc) ds.push(d);
    const prox = ds[ds.length - 1] + cc - u;
    $('es-prev').innerHTML = (cc === 2 ? 'Você fica nos dias <b>' + (ini % 2 ? 'ímpares' : 'pares') + '</b>: ' : 'Seus plantões: ') + ds.join(', ') + ' (' + ds.length + ' plantões)' +
      '<br><small class="dim">Em ' + MESES[(+mes.slice(5, 7)) % 12] + ', o primeiro cai no dia ' + prox + (cc === 2 ? ' (' + (prox % 2 ? 'ímpar' : 'par') + ')' : '') + '.</small>';
    }
    // dois empregos: conflitos com a escala dos outros locais
    if (locaisCLT().length < 2 && !D.plantoes.some((p) => p.localId !== lid && p.data.slice(0, 7) === mes && valido(p))) return;
    const tu = (document.querySelector('[data-es-turno].on') || {}).dataset;
    const temp = { id: '_prev', localId: lid, mes: mes, tipo: ti, inicio: ini, dows: Array.from(document.querySelectorAll('[data-es-dow].on')).map((b) => +b.dataset.esDow), turno: tu ? tu.esTurno : ESCALAS[ti].turnos[0], hIni: $('es-hi').value, hFim: $('es-hf').value };
    const R = comEscala(temp, () => conflitosDoMes(mes, lid));
    const conf = R.filter((r) => r.conf.length), em = R.filter((r) => !r.conf.length && r.emenda.length);
    const outro = (r, campo) => { const p = r[campo][0]; return nomeLocal(p[0].localId === lid ? p[1].localId : p[0].localId); };
    $('es-conf').innerHTML = (conf.length ? '<div class="alerta-conf"><b>⚠ ' + conf.length + ' dia(s) batem com outro trabalho</b> (' + Array.from(new Set(conf.map((r) => outro(r, 'conf')))).map(esc).join(', ') + '): ' +
        conf.map((r) => +r.k.slice(8)).join(', ') + '.<br>Nesses dias você vai precisar trocar ou pagar plantão em um dos dois.</div>' : '<div class="alerta-ok">✓ Sem conflito de horário com os outros trabalhos.</div>') +
      (em.length ? '<div class="alerta-emenda">↪ ' + em.length + ' dia(s) emendados (sai de um e vai direto para o outro): ' + em.map((r) => +r.k.slice(8)).join(', ') + '.</div>' : '');
  }
  function salvarEscala(chave, sem) {
    const [lid, mes] = chave.split('|');
    let e = escalaDe(lid, mes);
    if (!e) { e = { id: novoId(), localId: lid, mes: mes }; D.escalas.push(e); }
    if (sem) { e.semEscala = true; }
    else {
      const ini = numero($('es-ini').value), tu = (document.querySelector('[data-es-turno].on') || {}).dataset;
      if (!(ini >= 1 && ini <= diasNoMes(mes))) { toast('Informe o dia do primeiro plantão', 'erro'); return; }
      const tb = document.querySelector('[data-es-tipo].on'), ti = tb ? tb.dataset.esTipo : '12x36';
      const dws = Array.from(document.querySelectorAll('[data-es-dow].on')).map((b) => +b.dataset.esDow);
      if (ESCALAS[ti].semanal && !dws.length) { toast('Escolha os dias da semana', 'erro'); return; }
      Object.assign(e, { tipo: ti, dows: ESCALAS[ti].semanal ? dws : undefined, inicio: ini, turno: tu ? tu.esTurno : ESCALAS[ti].turnos[0], hIni: $('es-hi').value || '', hFim: $('es-hf').value || '', semEscala: undefined });
    }
    if (!sem) { const l = local(lid); if (l && l.escalaTipo !== e.tipo) { l.escalaTipo = e.tipo; toque(l); } }
    toque(e); salvar();
    const nc = sem ? 0 : conflitosDoMes(mes, lid).filter((r) => r.conf.length).length;
    toast(sem ? 'OK · SEM ESCALA EM ' + MESES[+mes.slice(5, 7) - 1].toUpperCase() : 'ESCALA SALVA ✓ ' + (semanal(e) ? nomeEsc(tipoEsc(e)).toUpperCase() + ' ' + textoDows(dowsDe(e)).toUpperCase() : ciclo(e) === 2 ? 'DIAS ' + (e.inicio % 2 ? 'ÍMPARES' : 'PARES') : e.tipo) + (nc ? ' · ⚠ ' + nc + ' CONFLITO(S)' : ''), nc ? 'erro' : undefined);
    mostrar(tela === 'escala' ? 'escala' : tela, tela === 'escala' ? null : telaArg);
  }
  /** Bloco "Escala do mês" do Início: pergunta da escala (se faltar), escala de cada emprego CLT, trocas e conflitos. */
  function cardEscalaMes(ref) {
    const lc = locaisCLT(), m = +ref.slice(5, 7) - 1, conf = alertaConflitos(ref), perg = perguntaEscala(ref);
    const trM = D.trocas.filter((t) => [t.esp].concat(t.sai || [], t.entra || []).some((k) => k && k.slice(0, 7) === ref));
    if (!lc.length && !trM.length) return conf;
    const r = escalaDoMes(ref);
    const linhas = lc.map((l) => {
      const e = escalaDe(l.id, ref);
      return '<div class="pl" data-es-edit="' + l.id + '|' + ref + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + (e && !e.semEscala ? ic(e.turno) : '—') + '</span><div class="meio"><b>' + nl(l.id) + '</b><small>' +
        (e ? esc(textoEscala(e)) : 'escala ainda não informada') + '</small></div><span class="v">›</span></div>';
    }).join('');
    return conf + perg + '<div class="card"><h2>📋 ESCALA DE ' + MESES[m].toUpperCase() + '</h2>' + linhas +
      (r.escala || r.entra || r.sai ? '<p style="margin-top:8px;font-size:13px">' + (r.escala + r.entra) + ' plantão(ões) na escala' + (r.sai ? ' · ' + r.sai + ' de folga por troca' : '') + (r.entra ? ' · cobrindo ' + r.entra : '') + '</p>' : '') +
      (trM.length ? '<h3>TROCAS DO MÊS</h3>' + trM.map((t) => '<div class="pl" data-troca="' + t.id + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + (t.tipo === 'especial' ? '⭐' : '⇄') + '</span><div class="meio"><b>' + esc(t.com || 'colega') + '</b><small>' + esc(textoTroca(t)) + '</small></div><span class="v">›</span></div>').join('') : '') +
      '<button type="button" class="btn full" data-ir="escala">📋 ESCALA E TROCAS</button></div>';
  }
  function alertaConflitos(ref) {
    if (locaisAtivos().length < 2) return '';
    const n = conflitosDoMes(ref).filter((r) => r.conf.length);
    return n.length ? '<div class="card alerta-conf" style="margin-bottom:14px"><b>⚠ ' + n.length + ' DIA(S) COM DOIS LOCAIS NO MESMO HORÁRIO EM ' + MESES[+ref.slice(5, 7) - 1].toUpperCase() + '</b><br>' +
      n.map((r) => dataBr(r.k)).join(', ') + '. Toque no dia para trocar ou pagar um dos plantões.<br><button type="button" class="btn mini" data-ir="escala" style="margin-top:8px">VER CONFLITOS</button></div>' : '';
  }
  function linhaEscalaMes(ref) {
    if (!D.escalas.some((e) => e.mes === ref && !e.semEscala) && !D.trocas.length) return '';
    const r = escalaDoMes(ref); if (!r.escala && !r.sai && !r.entra) return '';
    return '<p style="margin-top:8px;font-size:13px">📋 Escala: <b>' + (r.escala + r.entra) + '</b> plantão(ões)' + (r.sai ? ' · ' + r.sai + ' de folga por troca' : '') + (r.entra ? ' · cobrindo ' + r.entra : '') + '</p>';
  }
  function telaEscala(arg) {
    const h = hoje(), mes = h.slice(0, 7), lc = locaisCLT();
    if (arg && arg.edit) { const [lid, m] = arg.edit.split('|'); const l = local(lid); if (l) return htmlFormEscala(l, m, escalaDe(lid, m)) + '<button type="button" class="btn full" data-ir="escala">‹ VOLTAR</button>'; }
    const proximas = D.escalas.filter((e) => e.mes >= mesVizinho(mes, -1)).sort((a, b) => a.mes < b.mes ? -1 : 1);
    const saldo = {};
    D.trocas.forEach((t) => { const p = pendTroca(t), k = t.com || 'colega'; const o = saldo[k] = saldo[k] || { deve: 0, devem: 0 }; o.deve += p.euFaco; o.devem += p.meFazem; });
    const tr = D.trocas.slice().sort((a, b) => ((b.esp || (b.sai || [])[0] || (b.entra || [])[0] || '') > (a.esp || (a.sai || [])[0] || (a.entra || [])[0] || '') ? 1 : -1));
    return '<div class="card"><h2>📋 ESCALA (CLT)</h2>' + (!lc.length ? '<p class="vazio">Cadastre um local do tipo CLT para usar a escala.</p>' :
      (proximas.length ? proximas.map((e) => '<div class="pl" data-es-edit="' + e.localId + '|' + e.mes + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + (e.semEscala ? '—' : ic(e.turno)) + '</span><div class="meio"><b>' +
        MESES[+e.mes.slice(5, 7) - 1] + ' ' + e.mes.slice(0, 4) + ' · ' + nl((e.localId)) + '</b><small>' + textoEscala(e) + '</small></div><span class="v">›</span></div>').join('') : '<p class="vazio">Nenhuma escala ainda.</p>') +
      lc.map((l) => [mes, mesVizinho(mes, 1)].filter((m) => !escalaDe(l.id, m)).map((m) => '<button type="button" class="btn roxo full" data-es-edit="' + l.id + '|' + m + '">+ ESCALA DE ' + MESES[+m.slice(5, 7) - 1].toUpperCase() + ' · ' + esc(l.nome) + '</button>').join('')).join('')) +
      '<button type="button" class="btn full" data-local="novo" data-local-tipo="clt">+ ' + (lc.length ? 'OUTRO EMPREGO' : 'EMPREGO') + ' (CLT)</button></div>' +
      (locaisAtivos().length > 1 ? (() => {
        const L = [mes, mesVizinho(mes, 1)].map((m) => [m, conflitosDoMes(m)]).filter((x) => x[1].length);
        return '<div class="card"><h2>👥 CONFLITOS DE HORÁRIO</h2>' + (L.length ? L.map(([m, R]) => '<h3>' + MESES[+m.slice(5, 7) - 1].toUpperCase() + '</h3>' + R.map((r) => {
          const p = (r.conf[0] || r.emenda[0]);
          return '<div class="pl ' + (r.conf.length ? 'conf-l' : 'emenda-l') + '" data-cal="' + r.k + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + (r.conf.length ? '⚠' : '↪') + '</span><div class="meio"><b>' + DOW[dt(r.k).getDay()] + ' ' + dataBr(r.k) + ' · ' + (r.conf.length ? 'conflito' : 'emendado') + '</b><small>' +
            nl((p[0].localId)) + ' ' + hhmm(p[0]) + ' · ' + nl((p[1].localId)) + ' ' + hhmm(p[1]) + '</small></div><span class="v">›</span></div>';
        }).join('')).join('') : '<p class="vazio">✓ Nenhum conflito de horário entre os seus trabalhos neste mês e no próximo.</p>') + '</div>';
      })() : '') +
      '<div class="card"><h2>⇄ TROCAS</h2>' + (Object.keys(saldo).some((k) => saldo[k].deve || saldo[k].devem) ? '<h3>PENDÊNCIAS</h3>' + Object.keys(saldo).filter((k) => saldo[k].deve || saldo[k].devem).map((k) =>
        '<p style="font-size:14px;margin:4px 0">' + esc(k) + ': ' + [saldo[k].deve ? '<b style="color:var(--amarelo)">você deve ' + saldo[k].deve + ' plantão(ões)</b>' : '', saldo[k].devem ? '<b style="color:var(--verde)">te deve ' + saldo[k].devem + '</b>' : ''].filter(Boolean).join(' · ') + '</p>').join('') : '') +
      (tr.length ? '<h3>TODAS</h3>' + tr.map((t) => '<div class="pl" data-troca="' + t.id + '" role="button" tabindex="0"><span class="e" aria-hidden="true">' + (t.tipo === 'especial' ? '⭐' : '⇄') + '</span><div class="meio"><b>' + esc(t.com || 'colega') + ' · ' + nl((t.localId)) + '</b><small>' + esc(textoTroca(t)) + '</small></div><span class="v">›</span></div>').join('') :
        '<p class="vazio">Nenhuma troca. Toque num dia do calendário para registrar.</p>') + '</div>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }

  // ═════════ TAMANHO DA LETRA (v1.7.0) ═════════
  /* Guardado só neste aparelho (vp_fonte). Aplica `zoom` no corpo: tudo cresce junto e a tela se reorganiza
   * (como o zoom do navegador), sem sobrepor. A classe é posta já no <head> do index.html para não piscar. */
  const FONTES = { n: ['Normal', 'como está'], m: ['Médio', '15% maior'], g: ['Grande', '30% maior'] };
  const fonteAtual = () => { try { const f = localStorage.getItem('vp_fonte'); return FONTES[f] ? f : 'n'; } catch (e) { return 'n'; } };
  function aplicarFonte(f) {
    const h = document.documentElement; h.classList.remove('fonte-m', 'fonte-g'); if (f === 'm' || f === 'g') h.classList.add('fonte-' + f);
    try { localStorage.setItem('vp_fonte', f); } catch (e) { /* ok */ }
  }
  function telaFonte() {
    const f = fonteAtual();
    return '<div class="card"><h2>🔠 TAMANHO DA LETRA</h2><p class="dim" style="font-size:13px;margin-bottom:10px">Aumenta tudo no app (letras, botões e ícones). Vale só neste aparelho.</p>' +
      '<div class="perfis">' + Object.keys(FONTES).map((k) => '<button type="button" class="chip fonte-op fonte-op-' + k + (k === f ? ' on' : '') + '" data-fonte="' + k + '"><span class="aa" aria-hidden="true">Aa</span> ' + FONTES[k][0] + '<small>' + FONTES[k][1] + '</small></button>').join('') + '</div>' +
      '<p class="prev-pag" style="margin-top:14px">Exemplo: ☀️ Hospital Central · 07h–19h · R$ 250,00</p></div>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }

  // ═════════ TUTORIAL (v1.7.0) ═════════
  function telaTutorial() {
    return '<div class="card"><h2>🎓 TUTORIAL</h2><p style="margin-bottom:12px">Aprenda a usar o Vigia Plantão do seu jeito:</p>' +
      '<h3 style="margin-top:0">🎮 TREINOS PRÁTICOS · FAÇA VOCÊ MESMO</h3><p class="dim" style="font-size:12px;margin-bottom:8px">Você toca na tela e o app guia cada passo. Usam dados de exemplo: não mexem nos seus.</p>' +
      '<button type="button" class="menu-mais destaque" data-tour="treino-rapido"><span class="e" aria-hidden="true">⚡</span><span><b>Treino rápido · 1 min</b><small>lançar um plantão: dia → turno → local → salvar</small></span></button>' +
      '<button type="button" class="menu-mais" data-tour="treino"><span class="e" aria-hidden="true">🎮</span><span><b>Treino completo · 3 min</b><small>lançar um plantão, marcar o recebimento e registrar uma troca</small></span></button>' +
      '<button type="button" class="menu-mais" data-tour="treino-clt"><span class="e" aria-hidden="true">🏥</span><span><b>Treino CLT · 2 min</b><small>informar a escala do mês e lançar um plantão extra</small></span></button>' +
      '<button type="button" class="menu-mais" data-tour="treino-dois"><span class="e" aria-hidden="true">👥</span><span><b>Treino dois empregos · 3 min</b><small>cadastrar o 2º emprego, ver os conflitos de horário e resolver um com uma troca</small></span></button>' +
      '<h3>👀 SÓ VER</h3>' +
      '<button type="button" class="menu-mais" data-tour="tour"><span class="e" aria-hidden="true">👆</span><span><b>Tour guiado na tela</b><small>1 minuto: setas e caixas piscando mostram cada função, no próprio app</small></span></button>' +
      '<button type="button" class="menu-mais" data-tour="guia"><span class="e" aria-hidden="true">📖</span><span><b>Guia completo com imagens</b><small>todas as funções, cada ícone e o passo a passo, com prints das telas</small></span></button></div>' +
      '<div class="card"><h2>🔣 ÍCONES DO APP</h2><div class="legenda-ic">' +
      [['☀️', 'Plantão de dia'], ['🌙', 'Plantão de noite'], [ic('h24'), 'Plantão de 24 horas'], ['💼', 'Diarista (expediente)'], ['🌅', 'Abertura (clínica)'], ['🌤️', 'Intermediário (clínica)'], ['🌇', 'Fechamento (clínica)'],
        [naipeHtml('♠') + naipeHtml('♥') + naipeHtml('♦') + naipeHtml('♣'), 'Símbolo de cada local'], ['⇄', 'Troca de plantão'], ['⭐', 'Troca de data especial'], ['⚠', 'Conflito de horário'], ['↪', 'Dia emendado (sai de um e entra no outro)'],
        ['🏠', 'Local homecare'], ['🏥', 'Local CLT'], ['🔑', 'Entrar na conta (nuvem)'], ['✓', 'Recebido']]
        .map((x) => '<div><span class="e">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') + '</div>' +
      '<h3>CORES DO CALENDÁRIO</h3><div class="legenda-ic">' +
      '<div><span class="lg esc"></span><span>Dia da sua escala</span></div><div><span class="lg esc-entra"></span><span>Você cobre alguém (troca)</span></div>' +
      '<div><span class="lg esc-sai"></span><span>Folga por troca</span></div><div><span class="lg conf"></span><span>Conflito de horário</span></div><div><span class="lg hoje"></span><span>Hoje</span></div></div></div>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }
  /* Tour guiado e treino prático (v1.7.0 / v1.8.0): caixa piscando em volta do alvo (o resto escurece), seta pulando e
   * balão. Passo com `espera` só avança quando a pessoa FAZ o que foi pedido na tela (toques fora da caixa são
   * bloqueados); `botao` = avança pelo PRÓXIMO depois que `espera` for verdade; `livre` = área onde também pode tocar.
   * O overlay fica no <html> (fora do <body>) para não sofrer o zoom do tamanho da letra duas vezes. */
  const PASSOS_TOUR = [
    { t: '👋 BEM-VINDO AO VIGIA PLANTÃO', x: 'Em 1 minuto você conhece o app. Pode pular quando quiser: o tutorial fica em <b>Mais → 🎓 Tutorial</b>, para ver a qualquer hora.', ir: 'inicio' },
    { s: '#app .card.onde', t: '📍 ONDE VOCÊ TEM QUE ESTAR', x: 'Abriu o app, olhe aqui: o local, o turno e o horário de hoje (e se é <b>agora</b>). De folga, mostra o próximo plantão.', ir: 'inicio' },
    { s: '#app .cal', t: '📅 CALENDÁRIO', x: 'Cada dia mostra o símbolo do local (♠ ♥ ♦ ♣) e o turno (☀️ 🌙 24h 💼). Azul = sua escala, laranja = você cobre alguém, vermelho ⚠ = conflito.', ir: 'inicio' },
    { s: '#app .cal button.hoje', t: '👆 TOQUE NO DIA PARA LANÇAR', x: 'O app pergunta: ☀️ Dia, 🌙 Noite ou 24h? Depois o local e o valor. Num dia que já tem plantão, toque nele para editar.', ir: 'inicio' },
    { s: '#fab', t: '➕ BOTÃO +', x: 'Lança um plantão de hoje. Com emprego CLT abre um menu: plantão homecare, plantão extra (CLT), troca de plantão e escala do mês.' },
    { s: 'nav [data-tela="semana"]', t: '🗓️ SEMANA', x: 'Os 7 dias em blocos: escala, plantões e valores. Bom para conferir a semana de uma vez.' },
    { s: 'nav [data-tela="mes"]', t: '📊 RESUMO', x: 'Números do mês, atalhos dos seus plantões mais comuns e os próximos recebimentos.' },
    { s: 'nav [data-tela="receber"]', t: '💰 RECEBER', x: 'O que cada local ainda te deve e quando paga. Chegou o dinheiro? Toque em <b>✓ Recebi</b> (vai para o Vigia Financeiro).' },
    { s: 'nav [data-tela="mais"]', t: '⋯ MAIS', x: 'Locais e valores, escala e trocas (CLT), tamanho da letra, tutorial, PDF do mês, conta, backup e versões.' },
    { s: '#sync-status', t: '☁️ NUVEM', x: '<b>🔑 Entrar</b> usa o login único do Vigia para guardar seus plantões na nuvem. Sem login, tudo fica salvo neste aparelho.' },
    { s: 'header .hbtn[href="/hub/"]', t: '👁️ HUB', x: 'Volta para os outros apps da família Vigia (Financeiro, Energy, Auto).' },
    { t: '✅ PRONTO!', x: 'Agora é com você: toque num dia do calendário para lançar o primeiro plantão.<br><br>Quer praticar antes? O <b>treino rápido</b> te guia num lançamento de exemplo, sem mexer nos seus dados. Ele, este tour e o guia com imagens ficam em <b>Mais → 🎓 Tutorial</b>.', ir: 'inicio',
      extra: ['⚡ TREINO RÁPIDO (1 MIN)', () => iniciarTour('treino-rapido')] }
  ];
  /* Treino prático: dados de exemplo só na memória (TREINO guarda os de verdade; nada é salvo nem vai para a nuvem). */
  function dadosTreino(modo) {
    const h = hoje(), mes = h.slice(0, 7), prox = somaDias(mes + '-28', 7).slice(0, 7), par = +h.slice(8) % 2 === 0;
    const d = normalizar({ v: 1, cfg: { mod: 1 }, plantoes: [], trocas: [], apagados: {},
      locais: [
        { id: 'tjo', nome: 'Paciente Sr. José', tipo: 'homecare', valores: { dia: 250, noite: 300 }, regra: { tipo: 'dias', n: 5 }, forma: 'pix', naipe: '♥', mod: 1, criadoEm: '1' },
        { id: 'thc', nome: 'Hospital Central', tipo: 'clt', valores: {}, regra: { tipo: 'util', n: 5, sab: true }, forma: 'contracheque', naipe: '♠', mod: 1, criadoEm: '2' }],
      escalas: [   // hoje fica de folga no hospital (escala nos dias de paridade oposta)
        { id: 'te1', localId: 'thc', mes: mes, tipo: '12x36', inicio: par ? 1 : 2, turno: 'dia', hIni: '07:00', hFim: '19:00', mod: 1 },
        { id: 'te2', localId: 'thc', mes: prox, tipo: '12x36', inicio: 1, turno: 'dia', hIni: '07:00', hFim: '19:00', mod: 1 }] });
    if (modo === 'clt') d.escalas = [];   // treino CLT: a escala do mês ainda não foi informada (o Início pergunta)
    if (modo === 'dois') d.escalas[0].inicio = par ? 2 : 1;   // dois empregos: hoje é dia de escala no hospital (o conflito aparece hoje)
    return d;
  }
  /* modo: 'completo' (lançar + receber + troca), 'rapido' (só o lançamento) ou 'clt' (escala do mês + plantão extra) */
  function passosTreino(modo) {
    const h = hoje(), dia = '.cal [data-cal="' + h + '"]', mes = h.slice(0, 7), nMes = MESES[+mes.slice(5, 7) - 1];
    const meu = () => D.plantoes.find((p) => p.data === h && p.localId === 'tjo');
    const modalAberto = () => !$('modal').hidden;
    const lancar = [
      { s: dia, t: '1. TOQUE NO DIA DE HOJE', x: 'Para lançar um plantão, toque no dia no calendário.', espera: () => F && F.passo === 'turno', ir: 'inicio' },
      { s: '#folha-box [data-f-passo-turno="noite"]', t: '2. QUAL TURNO?', x: 'Toque em <b>🌙 NOITE</b>.', espera: () => F && (F.passo === 'local' || F.passo === 'dados') },
      { s: '#folha-box [data-f-escolhe-local="tjo"]', t: '3. ONDE?', x: 'Toque em <b>♥ Paciente Sr. José</b> (homecare, R$ 300 a noite).', espera: () => F && F.passo === 'dados', pula: () => F && F.passo === 'dados' },
      { s: '#ff-prev', t: '4. CONFIRA', x: 'O valor veio do cadastro do local e o app já calculou <b>quando você recebe</b> (5 dias depois, neste exemplo). Dá para mudar só deste plantão.' },
      { s: '#folha-box [data-f="salvar"]', t: '5. SALVE', x: 'Toque em <b>SALVAR</b>.', espera: () => !F && !!meu() },
      { s: dia, t: '✓ LANÇADO!', x: 'O plantão aparece no calendário: <b>♥</b> é o local e <b>🌙</b> o turno.', ir: 'inicio' }];
    const aviso = 'Usamos <b>dados de exemplo</b>: nada do que você fizer aqui fica salvo, e seus plantões voltam no final.';
    if (modo === 'rapido') return [
      { t: '⚡ TREINO RÁPIDO · 1 MINUTO', x: 'Você vai lançar um plantão, tocando na tela.<br><br>' + aviso, ir: 'inicio' }].concat(lancar, [
      { t: '🏆 PRONTO!', x: 'É assim, todo plantão: <b>dia → turno → local → salvar</b>.<br><br>Quer mais? Em <b>Mais → 🎓 Tutorial</b> tem o treino completo (receber e trocar), o treino CLT (escala e plantão extra) e o de dois empregos (conflitos).' }]);
    if (modo === 'dois') {
      const ini = +h.slice(8) % 2 === 0 ? 2 : 1;   // a mesma alternância do hospital: as duas escalas caem nos mesmos dias
      const nova = () => D.locais.find((l) => l.tipo === 'clt' && l.id !== 'thc');
      const diaConf = () => { const bs = Array.from(document.querySelectorAll('#app .cal button.conf')); return bs.find((b) => b.dataset.cal >= h) || bs[0]; };
      const diaTroca = () => { const t = D.trocas[0], k = t && (t.sai || [])[0]; return k && document.querySelector('#app .cal [data-cal="' + k + '"]'); };
      const jan = +h.slice(8) >= 20 ? ' Perto do fim do mês ele também pergunta a escala do mês seguinte; fica para depois.' : '';
      return [
        { t: '👥 TREINO DOIS EMPREGOS', x: 'Você trabalha no <b>♠ Hospital Central</b> (12x36, de dia, nos dias ' + (ini === 1 ? 'ímpares' : 'pares') + ') e arrumou um <b>segundo emprego CLT</b>. Vai cadastrá-lo, informar a escala, ver os <b>conflitos de horário</b> e resolver um com uma troca.<br><br>' + aviso, ir: 'inicio' },
        { s: 'nav [data-tela="mais"]', t: '1. ABRA O MAIS', x: 'Toque em <b>⋯ MAIS</b>.', espera: () => tela === 'mais' },
        { s: '#app [data-ir="escala"]', t: '2. ESCALA E TROCAS', x: 'Toque em <b>📋 ESCALA E TROCAS</b>: é onde ficam os empregos CLT.', espera: () => tela === 'escala' },
        { s: '#app [data-local="novo"][data-local-tipo="clt"]', t: '3. OUTRO EMPREGO', x: 'Toque em <b>+ OUTRO EMPREGO (CLT)</b>.', espera: () => tela === 'local' },
        { s: '#lf-nome', t: '4. NOME DO EMPREGO', x: 'O tipo CLT já veio marcado. Escreva <b>UPA Norte</b> e toque em <b>PRÓXIMO</b>.', espera: () => $('lf-nome') && $('lf-nome').value.trim().length >= 2, botao: true },
        { s: '#lf-salvar', t: '5. SALVE', x: 'O pagamento do CLT já vem como 5º dia útil, contracheque. Toque em <b>SALVAR</b>.', espera: () => !!nova() },
        { s: '#app .escala-q', t: '6. A ESCALA DO NOVO EMPREGO', x: 'De volta ao Início, o app já pergunta a escala da UPA neste mês.' + jan, ir: 'inicio' },
        { s: '#app .escala-q [data-es-ini="' + ini + '"]', t: '7. PRIMEIRO PLANTÃO', x: 'Neste exemplo, a UPA também começa no <b>dia ' + ini + '</b>, de dia. Toque em <b>Dia ' + ini + '</b>.', espera: 'toque' },
        { s: '#es-conf', t: '⚠ O APP JÁ AVISA', x: 'Antes de salvar, o app confere a escala com o outro emprego: as duas caem nos <b>mesmos dias, no mesmo horário</b>.' },
        { s: '#app .escala-q [data-es-salvar]', t: '8. SALVE ASSIM MESMO', x: 'Na vida real isso acontece: a escala é do empregador. Toque em <b>SALVAR ESCALA</b> e vamos resolver os conflitos.', espera: () => !!nova() && D.escalas.some((e) => e.localId === nova().id && e.mes === mes && !e.semEscala) },
        { s: '#app .alerta-conf', t: '⚠ CONFLITOS DO MÊS', x: 'O Início lista os dias em que você teria que estar <b>nos dois lugares ao mesmo tempo</b>. Para cada um: troque ou pague um dos plantões.', ir: 'inicio' },
        { s: diaConf, t: '9. TOQUE NUM DIA COM ⚠', x: 'Os dias em conflito ficam com a <b>borda vermelha</b>. Toque neste.', espera: () => F && F.passo === 'turno' },
        { s: '#folha-box .alerta-conf', t: 'OS DOIS COMPROMISSOS', x: 'O dia mostra as duas escalas e o horário de cada uma.' },
        { s: '#folha-box [data-f-trocar]', t: '10. TROQUE UM DELES', x: 'Toque em <b>⇄ TROCAR</b>: um colega cobre você nesse emprego.', espera: () => F && F.passo === 'troca' },
        { s: '#tr-com', t: '11. COM QUEM?', x: 'O dia que você deixa já veio preenchido. Escreva o nome do colega (ex.: Carla) e toque em <b>PRÓXIMO</b>.', espera: () => $('tr-com') && $('tr-com').value.trim().length >= 2, botao: true },
        { s: '#folha-box [data-f="tr-salvar"]', t: '12. SALVE A TROCA', x: 'Toque em <b>SALVAR TROCA</b>.', espera: () => D.trocas.length > 0 },
        { s: diaTroca, t: '✓ CONFLITO RESOLVIDO', x: 'O <b>⚠ sumiu</b>: nesse dia você fica só no outro emprego (azul) e o colega te cobre neste. Toque no dia para ver os detalhes. O dia em que você cobre o colega fica como pendência até vocês combinarem.', ir: 'inicio' },
        { t: '🏆 TREINO CONCLUÍDO!', x: 'Você cadastrou o segundo emprego, viu os conflitos e resolveu um com uma troca. Ao fechar, <b>seus dados de verdade voltam</b>.<br><br>Dica: a lista completa dos conflitos fica em <b>Mais → Escala e trocas</b>. Também dá para pagar o plantão em dinheiro ou com outros plantões (troca de data especial).' }];
    }
    if (modo === 'clt') {
      const par = +h.slice(8) % 2 === 0, ini = par ? 1 : 2;   // escala no dia oposto ao de hoje: hoje fica de folga para o extra
      const extra = () => D.plantoes.find((p) => p.localId === 'thc' && p.extra);
      return [
        { t: '🏥 TREINO CLT', x: 'Você tem um emprego CLT de exemplo: <b>♠ Hospital Central</b>. Vai informar a <b>escala do mês</b> e lançar um <b>plantão extra</b>.<br><br>' + aviso, ir: 'inicio' },
        { s: '#app .escala-q', t: '1. A ESCALA DO MÊS', x: 'Quando falta a escala do mês, o app pergunta aqui mesmo, no Início. Ele pergunta de novo a cada mês, porque os dias pares e ímpares se alternam.', ir: 'inicio' },
        { s: '#app .escala-q [data-es-tipo="12x36"]', t: '2. TIPO DE ESCALA', x: 'Toque em <b>12x36</b> (12 h de trabalho e 36 h de folga: um dia sim, um dia não). Também há 24x48, 12x60, dias fixos e diarista.', espera: 'toque' },
        { s: '#app .escala-q [data-es-ini="' + ini + '"]', t: '3. PRIMEIRO PLANTÃO', x: 'Neste exemplo, seu primeiro plantão de ' + nMes + ' é no <b>dia ' + ini + '</b>. Toque em <b>Dia ' + ini + '</b>: você fica nos dias ' + (ini === 1 ? 'ímpares' : 'pares') + '.', espera: 'toque' },
        { s: '#app .escala-q [data-es-turno="dia"]', t: '4. TURNO', x: 'Toque em <b>☀️ DIA</b>. O horário (07h–19h) vem do cadastro do local e pode ser mudado.', espera: 'toque' },
        { s: '#es-prev', t: '5. CONFIRA', x: 'A prévia mostra <b>todos os dias do mês</b> em que você estará na escala. Logo abaixo, o app avisa se a escala bate com outro emprego ou plantão.' },
        { s: '#app [data-es-salvar="thc|' + mes + '"]', t: '6. SALVE', x: 'Toque em <b>SALVAR ESCALA</b>.', espera: () => D.escalas.some((e) => e.localId === 'thc' && e.mes === mes && !e.semEscala) },
        { s: '#app .cal', t: '✓ ESCALA NO CALENDÁRIO', x: 'Os dias da escala ficam <b>azuis</b>, com ♠ e ☀️. Eles não são lançados um a um: já estão no salário.', ir: 'inicio' },
        { s: '#fab', t: '7. PLANTÃO EXTRA', x: 'O plantão a mais é pago à parte. Toque no <b>+</b>.', espera: () => F && F.passo === 'menu' },
        { s: '#folha-box [data-f-menu="clt"]', t: '8. EXTRA (CLT)', x: 'Toque em <b>💼 PLANTÃO EXTRA (CLT)</b>.', espera: () => F && F.passo === 'turno' },
        { s: '#folha-box [data-f-passo-turno="noite"]', t: '9. QUAL TURNO?', x: 'Hoje você está de folga no hospital. Toque em <b>🌙 NOITE</b>.', espera: () => F && (F.passo === 'local' || F.passo === 'dados') },
        { s: '#folha-box [data-f-escolhe-local="thc"]', t: 'ONDE?', x: 'Toque em <b>♠ Hospital Central</b>.', espera: () => F && F.passo === 'dados', pula: () => F && F.passo === 'dados' },
        { s: '#ff-valor', t: '10. VALOR DO EXTRA', x: 'No CLT o valor do extra <b>sempre</b> é pedido. Escreva <b>450</b> e toque em <b>PRÓXIMO</b>. (Da próxima vez, o app sugere o último valor.)', espera: () => $('ff-valor') && numero($('ff-valor').value) > 0, botao: true },
        { s: '#folha-box [data-f="salvar"]', t: '11. SALVE', x: 'Toque em <b>SALVAR</b>.', espera: () => !F && !!extra() },
        { s: dia, t: '✓ EXTRA LANÇADO', x: 'O extra aparece no calendário e entra em <b>💰 Receber</b>, pago com o salário (5º dia útil, contracheque).', ir: 'inicio' },
        { t: '🏆 TREINO CLT CONCLUÍDO!', x: 'Você informou a escala do mês e lançou um plantão extra. Ao fechar, <b>seus dados de verdade voltam</b>.<br><br>Tem dois empregos? Cadastre o segundo em <b>Mais → Escala e trocas</b>: o app avisa os conflitos de horário.' }];
    }
    return [
      { t: '🎮 TREINO COMPLETO', x: 'Agora é você quem faz, tocando na tela: lançar um plantão, marcar que recebeu e registrar uma troca.<br><br>' + aviso, ir: 'inicio' }].concat(lancar, [
      { s: 'nav [data-tela="receber"]', t: '6. QUANTO VAI RECEBER?', x: 'Toque em <b>💰 RECEBER</b>.', espera: () => tela === 'receber' },
      { s: '#app .grupo', t: 'A RECEBER', x: 'Cada local, quanto deve e quando paga. Quando o pagamento atrasa, a borda fica vermelha.' },
      { s: '#app [data-recebi]', t: '7. CHEGOU O DINHEIRO?', x: 'Toque em <b>✓ RECEBI</b>.', espera: modalAberto },
      { s: '#modal-sim', livre: '#modal .modal-box', t: '8. CONFIRME', x: 'Se veio valor diferente (um desconto, por exemplo), corrija antes. Depois toque em <b>RECEBI</b>.',
        espera: () => !modalAberto() && !!(meu() && meu().recebido), volta: () => !modalAberto() && !(meu() && meu().recebido) },
      { s: '#fab', t: '9. O BOTÃO +', x: 'Com emprego CLT, o <b>+</b> abre um menu. Toque nele.', espera: () => F && F.passo === 'menu' },
      { s: '#folha-box [data-f-menu="troca"]', t: '10. TROCA DE PLANTÃO', x: 'Aqui ficam o plantão homecare, o <b>extra CLT</b> (você informa o valor), a troca e a escala do mês. Toque em <b>⇄ TROCA DE PLANTÃO</b>.', espera: () => F && F.passo === 'troca' },
      { s: '#tr-com', t: '11. COM QUEM?', x: 'Escreva o nome do colega (ex.: Carla) e toque em <b>PRÓXIMO</b>.', espera: () => $('tr-com') && $('tr-com').value.trim().length >= 2, botao: true },
      { s: '#tr-sai', livre: '#folha-box', t: '12. QUE DIA VOCÊ DEIXA?', x: 'Escolha o dia em que o colega faz por você. O dia em que você faz por ele já veio com hoje. Ainda vai combinar? Deixe em branco: vira pendência. Depois, <b>PRÓXIMO</b>.', espera: () => true, botao: true },
      { s: '#folha-box [data-f="tr-salvar"]', t: '13. SALVE A TROCA', x: 'Toque em <b>SALVAR TROCA</b>.', espera: () => D.trocas.length > 0 },
      { t: '🏆 TREINO CONCLUÍDO!', x: 'Você lançou um plantão, marcou o recebimento e registrou uma troca. Ao fechar, <b>seus dados de verdade voltam</b>.<br><br>Para treinar de novo, ou fazer o treino CLT: <b>Mais → 🎓 Tutorial</b>.' }]);
  }
  let TOUR = null;
  function iniciarTour(tipo) {
    if (TOUR) fimTour(true);
    fecharFolha(); if (!$('modal').hidden) $('modal-nao').click();
    let el = $('tour');
    if (!el) {
      el = document.createElement('div'); el.id = 'tour'; el.className = 'tour'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<div class="tour-fundo"></div><div class="tour-alvo" hidden></div><div class="tour-seta" hidden aria-hidden="true"></div>' +
        '<div class="tour-balao" aria-live="polite"><div class="tour-n"></div><h2 class="tour-t"></h2><p class="tour-x"></p><p class="tour-faca" hidden><span aria-hidden="true">👆</span> FAÇA NA TELA</p><div class="tour-bt">' +
        '<button type="button" class="btn mini" data-t="pular">PULAR</button><span class="esp"></span><button type="button" class="btn mini" data-t="ant" aria-label="Voltar">‹</button>' +
        '<button type="button" class="btn roxo cheio" data-t="prox">PRÓXIMO ›</button></div><button type="button" class="btn full tour-extra" data-t="extra" hidden></button></div>';
      document.documentElement.appendChild(el);   // fora do body: sem o zoom do tamanho da letra
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b || !TOUR) return; const a = b.dataset.t, P = TOUR.passos[TOUR.i];
        if (a === 'pular') return fimTour();
        if (a === 'extra') return P.extra[1]();
        if (a === 'ant') return passoTour(TOUR.i - 1);
        if (b.disabled) return;
        return TOUR.i >= TOUR.passos.length - 1 ? fimTour() : passoTour(TOUR.i + 1); });
      addEventListener('resize', () => TOUR && posTour());
      document.addEventListener('keydown', (e) => { if (TOUR && e.key === 'Escape') fimTour(); });
      // toque fora da caixa (ou da área livre) não vale durante o tour
      const barra = (e) => {
        if (!TOUR || e.target.closest('#tour .tour-balao')) return;
        const P = TOUR.passos[TOUR.i], alvo = TOUR.alvo;
        if (P.espera && alvo && alvo.contains(e.target)) { if (e.type === 'click') TOUR.tocou = true; return; }
        if (P.espera && P.livre && e.target.closest(P.livre)) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        if (e.type === 'click') { const bal = $('tour').querySelector('.tour-balao'); bal.classList.remove('erra'); void bal.offsetWidth; bal.classList.add('erra'); clearTimeout(TOUR.tErra); TOUR.tErra = setTimeout(() => bal.classList.remove('erra'), 700); }
      };
      ['click', 'pointerdown', 'mousedown', 'touchstart'].forEach((ev) => document.addEventListener(ev, barra, { capture: true, passive: false }));
    }
    const treino = /^treino/.test(tipo || ''), modo = treino ? (tipo.split('-')[1] || 'completo') : '';
    if (treino) { TREINO = { D: D, tela: 'tutorial' }; D = dadosTreino(modo); document.documentElement.classList.add('em-treino'); }
    TOUR = { i: 0, tipo: treino ? 'treino' : 'tour', passos: treino ? passosTreino(modo) : PASSOS_TOUR };
    el.hidden = false; document.documentElement.classList.add('em-tour'); document.body.style.overflow = 'hidden';
    el.querySelector('[data-t="pular"]').textContent = treino ? 'SAIR' : 'PULAR';
    try { localStorage.setItem('vp_tour', '1'); } catch (e) { /* ok */ }
    clearInterval(TOUR.timer); TOUR.timer = setInterval(vigiaTour, 150);
    passoTour(0);
  }
  function passoTour(i) {
    const PS = TOUR.passos, P = PS[Math.max(0, Math.min(i, PS.length - 1))]; TOUR.i = PS.indexOf(P); TOUR.feito = false; TOUR.tocou = false;
    if (P.ir && tela !== P.ir) { fecharFolha(); mostrar(P.ir); }
    const box = $('tour'), ult = TOUR.i === PS.length - 1;
    box.querySelector('.tour-n').textContent = (TOUR.tipo === 'treino' ? '🎮 TREINO · ' : '') + (TOUR.i + 1) + ' / ' + PS.length;
    box.querySelector('.tour-t').textContent = P.t; box.querySelector('.tour-x').innerHTML = P.x;
    box.querySelector('.tour-faca').hidden = !P.espera || P.botao;
    box.querySelector('[data-t="ant"]').hidden = TOUR.i === 0 || !!P.espera || !!(PS[TOUR.i - 1] || {}).espera;
    box.querySelector('[data-t="pular"]').hidden = ult;
    const prox = box.querySelector('[data-t="prox"]');
    prox.hidden = !!P.espera && !P.botao; prox.disabled = !!P.espera;
    prox.textContent = TOUR.i === 0 ? 'COMEÇAR ›' : ult ? (TOUR.tipo === 'treino' ? 'FECHAR ✓' : 'ENTENDI ✓') : 'PRÓXIMO ›';
    const ex = box.querySelector('[data-t="extra"]'); ex.hidden = !P.extra; if (P.extra) ex.textContent = P.extra[0];
    TOUR.alvo = null; TOUR.rolou = false;
    vigiaTour();
    if (!P.espera || P.botao) prox.focus();
  }
  /* A cada 150 ms: acha o alvo de novo (a tela muda quando a pessoa toca), reposiciona e confere se ela já fez o passo. */
  function vigiaTour() {
    if (!TOUR) return;
    const P = TOUR.passos[TOUR.i];
    const alvo = typeof P.s === 'function' ? P.s() : P.s && document.querySelector(P.s), visivel = alvo && !alvo.hidden && alvo.getClientRects().length > 0;
    TOUR.alvo = visivel ? alvo : null;
    if (visivel && !TOUR.rolou) {
      TOUR.rolou = true;
      const r0 = alvo.getBoundingClientRect();
      if (r0.top < 70 || r0.bottom > innerHeight - 90) { document.body.style.overflow = ''; alvo.scrollIntoView({ block: 'center' }); document.body.style.overflow = 'hidden'; }
    }
    posTour();
    if (!P.espera || TOUR.feito) return;
    if (P.volta && P.volta()) { TOUR.feito = true; return passoTour(TOUR.i - 1); }
    if (P.espera === 'toque' ? TOUR.tocou : P.espera()) {
      if (P.botao) { $('tour').querySelector('[data-t="prox"]').disabled = false; return; }
      TOUR.feito = true;
      $('tour').querySelector('.tour-alvo').classList.add('ok');
      setTimeout(() => { if (!TOUR) return; $('tour').querySelector('.tour-alvo').classList.remove('ok'); let j = TOUR.i + 1; while (TOUR.passos[j] && TOUR.passos[j].pula && TOUR.passos[j].pula()) j++; passoTour(j); }, 450);
    } else if (P.botao) $('tour').querySelector('[data-t="prox"]').disabled = true;
  }
  function posTour() {
    const box = $('tour'), a = box.querySelector('.tour-alvo'), seta = box.querySelector('.tour-seta'), bal = box.querySelector('.tour-balao');
    const W = innerWidth, H = innerHeight;
    bal.style.left = Math.max(10, (W - Math.min(W - 20, 400)) / 2) + 'px'; bal.style.width = Math.min(W - 20, 400) + 'px';
    if (!TOUR.alvo) {
      a.hidden = seta.hidden = true; box.querySelector('.tour-fundo').hidden = false;
      bal.style.top = Math.max(20, (H - bal.offsetHeight) / 2) + 'px'; return;
    }
    box.querySelector('.tour-fundo').hidden = true;
    const r = TOUR.alvo.getBoundingClientRect(), pad = 6;
    Object.assign(a.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    a.hidden = false; seta.hidden = false;
    const cx = Math.min(W - 24, Math.max(24, r.left + r.width / 2));
    const embaixo = r.top + r.height / 2 < H / 2;   // alvo no alto → balão embaixo (seta para cima)
    if (embaixo) {
      seta.textContent = '▲'; seta.className = 'tour-seta cima';
      seta.style.left = (cx - 14) + 'px'; seta.style.top = (r.bottom + pad + 4) + 'px';
      bal.style.top = Math.min(H - bal.offsetHeight - 10, r.bottom + pad + 40) + 'px';
    } else {
      seta.textContent = '▼'; seta.className = 'tour-seta baixo';
      seta.style.left = (cx - 14) + 'px'; seta.style.top = (r.top - pad - 34) + 'px';
      bal.style.top = Math.max(10, r.top - pad - 40 - bal.offsetHeight) + 'px';
    }
  }
  function fimTour(trocando) {
    const box = $('tour'); if (box) box.hidden = true;
    const eraTreino = TOUR && TOUR.tipo === 'treino';
    if (TOUR) clearInterval(TOUR.timer);
    TOUR = null; document.body.style.overflow = ''; document.documentElement.classList.remove('em-tour');
    try { localStorage.setItem('vp_tour', '1'); } catch (e) { /* ok */ }
    if (eraTreino) {   // devolve os dados de verdade (os do treino só existiram na memória)
      fecharFolha(); if (!$('modal').hidden) $('modal-nao').click();
      D = TREINO.D; TREINO = null; document.documentElement.classList.remove('em-treino');
      if (!trocando) { mostrar('tutorial'); toast('TREINO ENCERRADO · SEUS DADOS VOLTARAM ✓'); }
      return;
    }
    if (!trocando) toast('O TUTORIAL FICA EM MAIS → 🎓 TUTORIAL');
  }

  // ═════════ RELATÓRIO EM PDF (formato de /pdf/relatorio.js, o mesmo do HUB) ═════════
  /* Um mês ('AAAA-MM'; padrão: o atual). Os números são os mesmos das telas Mês e Receber. */
  function relatorioMes(ref) {
    const h = hoje(); ref = ref || h.slice(0, 7);
    const a = +ref.slice(0, 4), m = +ref.slice(5, 7) - 1, ini = ref + '-01', fim = diaDoMes(a, m, 31);
    const M = plantoesDe(ini, fim), V = M.filter(valido), feitos = V.filter((p) => p.data <= h), escala = V.filter((p) => p.data > h);
    const rec = V.reduce((s, p) => s + valorRecebido(p), 0), falta = V.filter((p) => !p.recebido && p.valor > 0).reduce((s, p) => s + p.valor, 0);
    const c = { dia: 0, noite: 0, h24: 0, diaria: 0 }; V.forEach((p) => { c[p.turno]++; });
    const porLocal = {};
    V.forEach((p) => { const o = porLocal[p.localId] = porLocal[p.localId] || { n: 0, v: 0, r: 0 }; o.n++; o.v += p.valor || 0; o.r += valorRecebido(p); });
    const caixa = D.plantoes.filter((p) => p.recebido && p.recebido.data >= ini && p.recebido.data <= fim), CG = {};
    caixa.forEach((p) => { const k = p.recebido.data + '|' + p.localId; const g = CG[k] = CG[k] || { data: p.recebido.data, localId: p.localId, forma: p.recebido.forma, n: 0, v: 0 }; g.n++; g.v += valorRecebido(p); });
    const abertos = gruposAReceber();
    const situacao = (p) => p.status === 'cancelado' ? 'Cancelado' : p.recebido ? 'Recebido ' + dataBr(p.recebido.data) + (Math.abs(valorRecebido(p) - p.valor) > 0.005 ? ' (' + brl(valorRecebido(p)) + ')' : '') :
      !(p.valor > 0) ? 'Escala (no salário)' : p.data > h ? 'Na escala · paga ' + (p.pagarEm ? dataBr(p.pagarEm) : '?') : (p.pagarEm && p.pagarEm < h ? 'ATRASADO · ' : 'Paga ') + (p.pagarEm ? dataBr(p.pagarEm) : 'sem data');
    return {
      app: 'Vigia Plantão', cor: '#b388ff', periodo: MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1) + ' de ' + a,
      aviso: 'Valores brutos, como lançados no app (sem descontos de INSS, ISS ou IR). Plantão noturno conta no dia em que começou.',
      secoes: [
        { titulo: 'Resumo do mês', itens: [
          ['Plantões feitos', String(feitos.length)], ['Na escala (ainda não feitos)', String(escala.length)],
          ['Dia / noite / 24 h / diarista', (c.dia || 0) + ' / ' + (c.noite || 0) + ' / ' + (c.h24 || 0) + ' / ' + (c.diaria || 0)],
        ].concat(T_CLINICA.some((t) => c[t]) ? [['Abertura / intermed. / fechamento', (c.ab || 0) + ' / ' + (c.in || 0) + ' / ' + (c.fe || 0)]] : []).concat([
          ['Bruto dos plantões do mês', brl(somaV(M)), true], ['Já recebido', brl(rec)], ['Falta receber', brl(falta), true]])
          .concat(pagosNoMes(ini, fim) > 0 ? [['Pago a colegas (cobriram seus dias)', '− ' + brl(pagosNoMes(ini, fim))], ['Líquido (bruto − pago a colegas)', brl(somaV(M) - pagosNoMes(ini, fim)), true]] : []) },
        { titulo: 'Por local', tabela: { cols: ['Local', 'Tipo', 'Plantões', 'Bruto', 'Recebido'], larg: [62, 26, 22, 36, 36], alin: ['', '', 'd', 'd', 'd'],
          linhas: Object.keys(porLocal).sort((x, y) => porLocal[y].v - porLocal[x].v).map((id) => [nomeLocal(id), (TIPOS[(local(id) || {}).tipo] || {}).n || '', String(porLocal[id].n), brl(porLocal[id].v), brl(porLocal[id].r)]),
          vazio: 'Nenhum plantão neste mês.' } },
        { titulo: 'Plantões', tabela: { cols: ['Data', 'Turno', 'Local', 'Valor', 'Pagamento'], larg: [26, 20, 54, 28, 54], alin: ['', '', '', 'd', ''],
          linhas: M.map((p) => [DOW[dt(p.data).getDay()] + ' ' + dataBr(p.data), TURNOS[p.turno].n, nomeLocal(p.localId), p.valor > 0 ? brl(p.valor) : '-', situacao(p)]), vazio: 'Nenhum plantão neste mês.' } },
        { titulo: 'Recebido neste mês (caixa)', tabela: { cols: ['Data', 'Local', 'Plantões', 'Forma', 'Valor'], larg: [26, 66, 22, 32, 36], alin: ['', '', 'd', '', 'd'],
          linhas: Object.values(CG).sort((x, y) => x.data < y.data ? -1 : 1).map((g) => [dataBr(g.data), nomeLocal(g.localId), String(g.n), FORMAS[g.forma] || '', brl(g.v)]),
          vazio: 'Nenhum recebimento neste mês.' } },
        { titulo: 'Escala e trocas (CLT)', tabela: { cols: ['Data', 'Local', 'Turno', 'Situação'], larg: [26, 56, 34, 66], alin: ['', '', '', ''],
          linhas: (() => { const L = []; for (let d = 1, u = diasNoMes(ref); d <= u; d++) { const k = ref + '-' + pad(d); escalaNoDia(k).forEach((x) => L.push([DOW[dt(k).getDay()] + ' ' + dataBr(k), nomeLocal(x.localId),
            TURNOS[x.turno].n + (horario(x) ? ' ' + horario(x) : ''), (x.tipo === 'escala' ? 'Escala' : x.tipo === 'sai' ? 'Folga: ' + (x.troca.com || '') + ' faz' : 'Cobre ' + (x.troca.com || '')) +
            (x.tipo !== 'sai' && conflitosNoDia(k).conf.some((c) => c[0].localId === x.localId || c[1].localId === x.localId) ? ' (CONFLITO)' : '')])); } return L; })(),
          vazio: 'Sem escala neste mês.' } },
        { titulo: 'A receber hoje (todos os meses)', tabela: { cols: ['Pagamento', 'Local', 'Plantões', 'Forma', 'Valor'], larg: [30, 62, 22, 32, 36], alin: ['', '', 'd', '', 'd'],
          linhas: abertos.map((g) => [(g.pagarEm ? dataBr(g.pagarEm, true) : 'sem data') + (g.pagarEm && g.pagarEm < h ? ' (atrasado)' : ''), nomeLocal(g.localId), String(g.itens.length), FORMAS[g.forma] || '', brl(g.total)]),
          vazio: 'Nada a receber.' } }
      ]
    };
  }
  /* Para o PDF do mês do HUB (/hub → Relatório do mês): o HUB abre /plantao/?relatorio=1 escondido e chama isto. */
  window.vigiaRelatorio = async function () { return relatorioMes(); };
  function carregarJs(src) { return new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = () => rej(new Error('Sem internet para carregar o gerador de PDF.')); document.head.appendChild(sc); }); }
  async function gerarPdf(ref) {
    try {
      toast('Montando o PDF…');
      if (!window.VigiaPDF) await carregarJs('/pdf/relatorio.js');
      await window.VigiaPDF.carregar();
      window.VigiaPDF.gerar([relatorioMes(ref)], { titulo: 'Relatório do mês · Vigia Plantão', nomeArquivo: 'vigia-plantao-' + ref + '.pdf' });
      toast('PDF GERADO ✓');
    } catch (e) { toast('Não foi possível gerar o PDF: ' + (e.message || e), 'erro'); }
  }
  function telaPdf() {
    return '<div class="card"><h2>📄 RELATÓRIO EM PDF</h2><p>Resumo do mês, plantões por local, cada plantão com a situação do pagamento, o que entrou no mês e o que falta receber.</p>' +
      '<label for="pdf-mes">Mês</label><input type="month" id="pdf-mes" value="' + hoje().slice(0, 7) + '">' +
      '<button type="button" class="btn roxo cheio full" id="b-pdf">GERAR PDF</button>' +
      '<p class="dim" style="font-size:12px;margin-top:8px">O relatório de todos os Vigias juntos fica no HUB → Relatório do mês.</p></div>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }

  // ═════════ conta, backup, sobre ═════════
  function telaConta() {
    const u = NUVEM.user;
    return '<div class="card"><h2>☁️ CONTA E NUVEM</h2>' + (u ?
      '<div class="conta-quem"><div class="conta-nome">' + esc(u.displayName || (u.email || '').split('@')[0]) + '</div><div class="dim" style="font-size:13px">' + esc(u.email || '') + '</div></div>' +
      '<p class="dim" style="margin-top:10px">☁ <span id="conta-status">' + esc($('sync-status').title) + '</span></p>' +
      '<p class="dim" style="margin-top:6px">Os plantões ficam neste aparelho e numa área da nuvem só sua (login único da Família Vigia).</p>' +
      '<button type="button" class="btn full" id="b-sair">SAIR DA CONTA</button>' :
      '<p>Entre com o login do Vigia para guardar os plantões na nuvem: eles voltam se você trocar de celular.</p>' +
      '<p class="dim" style="margin-top:6px">Sem login, tudo fica salvo só neste aparelho.</p>' +
      '<button type="button" class="btn amarelo full" id="b-entrar">🔑 ENTRAR</button>') + '</div><button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }
  function telaBackup() {
    return '<div class="card"><h2>💾 BACKUP</h2><p>Guarde uma cópia dos seus locais e plantões num arquivo (fora do celular, de preferência).</p>' +
      '<button type="button" class="btn full" id="b-exp">⬇ BAIXAR ARQUIVO DE BACKUP</button>' +
      '<label for="b-imp">Restaurar de um arquivo (junta com o que já está aqui)</label><input type="file" id="b-imp" accept="application/json,.json"></div>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }
  function telaSobre() {
    const N = self.VP_NOVIDADES || [];
    return '<div class="card"><h2>ℹ️ SOBRE O VIGIA PLANTÃO</h2><p class="versao-atual">Versão atual: <b>v' + esc(VERSAO) + '</b></p>' +
      '<p class="dim" style="margin-top:6px">Cada plantão no lugar, cada real no dia certo. Funciona offline; com o login do Vigia, sincroniza na nuvem.</p></div>' +
      '<div class="card novidades"><h2>📋 NOVIDADES E VERSÕES</h2>' + N.map((n) => '<h4>v' + esc(n.v) + '<small>' + esc(n.data || '') + '</small></h4><ul>' + n.itens.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul>').join('') + '</div>' +
      '<p class="creditos">© 2026 <b>Marcos Paulo R. Teixeira</b><small>Feito com Claude (Anthropic)</small></p>' +
      '<button type="button" class="btn full" data-ir="mais">‹ VOLTAR</button>';
  }

  // ═════════ cliques gerais ═════════
  $('app').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ir],[data-novo],[data-edit],[data-atalho],[data-dia],[data-sem],[data-mes],[data-cal],[data-recebi],[data-paguei],[data-despagar],[data-desfazer],[data-local],[data-pdf],[data-fonte],[data-tour],[data-es-ini],[data-es-turno],[data-es-tipo],[data-es-dow],[data-es-salvar],[data-es-sem],[data-es-edit],[data-troca],#b-entrar,#b-sair,#b-exp,#b-pdf');
    if (!b) return;
    const ds = b.dataset;
    if (ds.ir) return mostrar(ds.ir);
    if (ds.novo) return abrirFolha({ data: ds.novo });
    if (ds.edit) return abrirFolha({ editId: ds.edit });
    if (ds.atalho) { const a = ds.atalho.split('|'); return abrirFolha({ localId: a[0], turno: a[1], data: hoje() }); }
    if (ds.dia) return mostrar('semana', { ini: inicioSemana(ds.dia) });
    if (ds.sem) return mostrar('semana', { ini: ds.sem });
    if (ds.mes) return mostrar(tela === 'mes' ? 'mes' : 'inicio', { mes: ds.mes });
    if (ds.cal) return abrirFolha({ data: ds.cal });
    if (ds.recebi) return receberGrupo(ds.recebi);
    if (ds.paguei) return pagarColega(ds.paguei);
    if (ds.despagar) {
      const t = D.trocas.find((x) => x.id === ds.despagar); if (!t || !(await confirmar('Desfazer este pagamento? Volta para "A pagar".', { sim: 'Desfazer' }))) return;
      delete t.pagoEm; toque(t); salvar(); redesenhar(); return toast('PAGAMENTO DESFEITO');
    }
    if (ds.desfazer) {
      const ids = ds.desfazer.split(','); if (!(await confirmar('Desfazer este recebimento? Os plantões voltam para "A receber".', { sim: 'Desfazer' }))) return;
      D.plantoes.forEach((p) => { if (ids.indexOf(p.id) >= 0) { p.recebido = null; toque(p); } }); salvar(); redesenhar(); return toast('RECEBIMENTO DESFEITO');
    }
    if (ds.local) return mostrar('local', { id: ds.local, tipo: ds.localTipo });
    if (ds.pdf) return gerarPdf(ds.pdf);
    if (ds.fonte) { aplicarFonte(ds.fonte); toast('LETRA ' + FONTES[ds.fonte][0].toUpperCase() + ' ✓'); return mostrar('fonte'); }
    if (ds.tour) { if (ds.tour === 'guia') { location.href = 'tutorial/'; return; } return iniciarTour(/^treino(-rapido|-clt|-dois)?$/.test(ds.tour) ? ds.tour : 'tour'); }
    if (ds.esIni) { $('es-ini').value = ds.esIni; return previaEscala(); }
    if (ds.esDow) { b.classList.toggle('on'); return previaEscala(); }
    if (ds.esTurno) {
      document.querySelectorAll('[data-es-turno]').forEach((x) => x.classList.toggle('on', x === b));
      { const l = local(b.closest('.escala-q').dataset.es.split('|')[0]), h = horaDe(l, ds.esTurno); $('es-hi').value = h[0]; $('es-hf').value = h[1]; } return previaEscala();
    }
    if (ds.esTipo) {   // troca o tipo: redesenha o formulário mantendo o que dá
      const card = b.closest('.escala-q'), [lid, m] = card.dataset.es.split('|'), l = local(lid);
      const tmp = { tipo: ds.esTipo, inicio: ESCALAS[ds.esTipo].semanal ? 1 : Math.min(numero($('es-ini').value) || 1, ESCALAS[ds.esTipo].ciclo), turno: (document.querySelector('[data-es-turno].on') || {}).dataset ? document.querySelector('[data-es-turno].on').dataset.esTurno : null };
      if (ESCALAS[ds.esTipo].turnos.indexOf(tmp.turno) < 0) tmp.turno = ESCALAS[ds.esTipo].turnos[0];
      tmp.hIni = horaDe(l, tmp.turno)[0]; tmp.hFim = horaDe(l, tmp.turno)[1];
      card.outerHTML = htmlFormEscala(l, m, Object.assign({}, escalaDe(lid, m) || {}, tmp)).replace('<div class="card escala-q"', '<div class="card escala-q"');
      return previaEscala();
    }
    if (ds.esSalvar) return salvarEscala(ds.esSalvar, false);
    if (ds.esSem) return salvarEscala(ds.esSem, true);
    if (ds.esEdit) return mostrar('escala', { edit: ds.esEdit });
    if (ds.troca) return abrirTroca({ id: ds.troca });
    if (b.id === 'b-pdf') return /^\d{4}-\d{2}$/.test($('pdf-mes').value) ? gerarPdf($('pdf-mes').value) : toast('Escolha o mês', 'erro');
    if (b.id === 'b-entrar') return entrarNuvem();
    if (b.id === 'b-sair') return sairNuvem();
    if (b.id === 'b-exp') return exportar();
  });
  $('app').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"]')) { e.preventDefault(); e.target.click(); } });
  $('app').addEventListener('change', (e) => { if (e.target.id === 'b-imp' && e.target.files[0]) importar(e.target.files[0]); });
  $('app').addEventListener('input', (e) => { if (e.target.id === 'es-ini') previaEscala(); });
  $('app').addEventListener('change', (e) => { if (e.target.id === 'es-hi' || e.target.id === 'es-hf') previaEscala(); });
  $('fab').onclick = () => {
    const temClt = locaisCLT().length > 0, temHc = locaisAtivos().some((l) => l.tipo !== 'clt');
    if (!temClt) return abrirFolha({ data: hoje() });
    F = { passo: 'menu', data: hoje() }; desenharFolha(); $('folha').hidden = false; document.body.style.overflow = 'hidden';
  };
  document.querySelectorAll('#bottom-nav button').forEach((b) => { b.onclick = () => mostrar(b.dataset.tela); });

  function exportar() {
    const blob = new Blob([JSON.stringify(Object.assign({ app: 'vigia-plantao', versao: VERSAO, exportadoEm: new Date().toISOString() }, D), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vigia-plantao-' + hoje() + '.json';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('BACKUP BAIXADO ✓');
  }
  function importar(f) {
    const r = new FileReader();
    r.onload = async () => {
      let d; try { d = JSON.parse(r.result); } catch (e) { return toast('Arquivo inválido', 'erro'); }
      if (!d || d.app !== 'vigia-plantao') return toast('Este arquivo não é um backup do Vigia Plantão', 'erro');
      const R = normalizar(d);
      if (!(await confirmar('Restaurar ' + R.locais.length + ' local(is) e ' + R.plantoes.length + ' plantão(ões)? Eles são juntados com os deste aparelho.', { sim: 'Restaurar' }))) return;
      const agora = Date.now(); R.locais.concat(R.plantoes).forEach((x) => { x.mod = Math.max(x.mod || 0, agora); });   // vence cópias antigas da nuvem
      R.locais.concat(R.plantoes).forEach((x) => { delete D.apagados[x.id]; });
      D = mesclar(D, Object.assign(R, { apagados: {} })); if (!D.cfg.perfil && R.cfg.perfil) D.cfg = R.cfg;
      salvar(); toast('BACKUP RESTAURADO ✓'); mostrar('inicio');
    };
    r.readAsText(f);
  }

  // ═════════ NUVEM (mesmo modelo do Vigia Auto) ═════════
  /* O aparelho é a fonte de leitura (offline-first); a nuvem é espelho e ponte entre aparelhos.
   * Mescla item a item pelo id (vence o mod maior); exclusões viajam como lápides em `apagados`. */
  let SYNC = (() => { try { return JSON.parse(localStorage.getItem(LS_SYNC)) || {}; } catch (e) { return {}; } })();
  function gravarSync() { try { localStorage.setItem(LS_SYNC, JSON.stringify(SYNC)); } catch (e) { /* sem armazenamento */ } }
  const NUVEM = { mod: null, fb: null, user: null, estado: 'entrar', erro: '', enviando: false, deNovo: false, timer: null };
  function comTempo(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), ms))]); }
  let tentativas = 0;
  function carregarNuvem() {
    if (!NUVEM.mod) NUVEM.mod = comTempo(import(tentativas ? './nuvem.js?r=' + tentativas : './nuvem.js'), 12000).catch((e) => { NUVEM.mod = null; tentativas++; throw e; });
    return NUVEM.mod;
  }
  function hashTxt(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + t.length; }
  const porId = (a, b) => a.id < b.id ? -1 : 1;
  function canonico(d) {
    const ap = {}; Object.keys(d.apagados || {}).sort().forEach((k) => { ap[k] = d.apagados[k]; });
    return JSON.stringify({ cfg: d.cfg, locais: d.locais.slice().sort(porId), plantoes: d.plantoes.slice().sort(porId),
      escalas: (d.escalas || []).slice().sort(porId), trocas: (d.trocas || []).slice().sort(porId), apagados: ap });
  }
  function mesclar(A, B) {
    const ap = Object.assign({}, A.apagados);
    Object.keys(B.apagados || {}).forEach((k) => { ap[k] = Math.max(ap[k] || 0, B.apagados[k]); });
    const junta = (xa, xb) => {
      const m = new Map();
      xa.concat(xb).forEach((x) => { const o = m.get(x.id); if (!o || (x.mod || 0) > (o.mod || 0)) m.set(x.id, x); });
      return Array.from(m.values()).filter((x) => !(ap[x.id] >= (x.mod || 0)));
    };
    const corte = Date.now() - 180 * 864e5;   // lápides com mais de 6 meses já viajaram: limpa
    Object.keys(ap).forEach((k) => { if (ap[k] < corte) delete ap[k]; });
    return { v: 1, cfg: (B.cfg && (B.cfg.mod || 0) > (A.cfg.mod || 0)) ? B.cfg : A.cfg, locais: junta(A.locais, B.locais || []), plantoes: junta(A.plantoes, B.plantoes || []),
      escalas: junta(A.escalas || [], B.escalas || []), trocas: junta(A.trocas || [], B.trocas || []), apagados: ap };
  }
  const SYNC_UI = {
    entrar: ['🔑 ENTRAR', 'var(--amarelo)', 'Entrar (login único do Vigia) para guardar os plantões na nuvem'],
    off: ['☁', 'var(--dim)', 'Nuvem: conectando…'],
    sync: ['⟳', 'var(--ciano)', 'Sincronizando…'],
    ok: ['☁', 'var(--ciano)', 'Sincronizado'],
    pendente: ['☁', 'var(--amarelo)', 'Alterações aguardando envio'],
    offline: ['📵', 'var(--amarelo)', 'Offline — tudo salvo neste aparelho; envia quando a internet voltar'],
    erro: ['⚠', 'var(--vermelho)', 'Erro ao sincronizar']
  };
  function setSync(est, e) {
    NUVEM.estado = est; NUVEM.erro = e ? ((e && (e.code || e.message)) || String(e)) : '';
    const u = SYNC_UI[est] || SYNC_UI.off, el = $('sync-status');
    let tit = u[2] + (est === 'ok' && SYNC.ultimo ? ' às ' + new Date(SYNC.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    if (est === 'erro') tit = /permission-denied/.test(NUVEM.erro) ? 'A nuvem recusou o acesso: as regras do Firestore precisam liberar usuarios/{uid}/plantao. Seus plantões seguem salvos neste aparelho.' : u[2] + ': ' + NUVEM.erro;
    if (est !== 'entrar' && (NUVEM.user || SYNC.logado)) tit += ' · ' + (NUVEM.user ? (NUVEM.user.displayName || NUVEM.user.email) : SYNC.email);
    el.textContent = u[0]; el.style.color = u[1]; el.title = tit; el.setAttribute('aria-label', tit);
    el.classList.toggle('entrar', est === 'entrar'); el.classList.toggle('girando', est === 'sync');
    const st = $('conta-status'); if (st) st.textContent = tit;
  }
  function agendarEnvio() { if (!NUVEM.fb || TREINO) return; clearTimeout(NUVEM.timer); setSync('pendente'); NUVEM.timer = setTimeout(() => empurrar().catch(() => {}), 1200); }
  async function empurrar() {
    if (TREINO) return;
    clearTimeout(NUVEM.timer);
    if (!NUVEM.fb) return;
    if (NUVEM.enviando) { NUVEM.deNovo = true; return; }
    NUVEM.enviando = true;
    try {
      const j = canonico(D), h = hashTxt(j);
      if (SYNC.hash === h) { setSync('ok'); return; }
      if (!navigator.onLine) { setSync('offline'); return; }
      setSync('sync');
      const n = await carregarNuvem();
      await comTempo(n.gravar(NUVEM.fb, j), 20000);
      SYNC.hash = h; SYNC.ultimo = Date.now(); gravarSync(); setSync('ok');
    } catch (e) { setSync(navigator.onLine ? 'erro' : 'offline', e); }
    finally { NUVEM.enviando = false; if (NUVEM.deNovo) { NUVEM.deNovo = false; empurrar().catch(() => {}); } }
  }
  async function puxar() {
    if (!NUVEM.fb || TREINO) return;
    if (!navigator.onLine) { setSync('offline'); return; }
    setSync('sync');
    try {
      const n = await carregarNuvem();
      const txt = await comTempo(n.baixar(NUVEM.fb), 15000);
      if (txt) {
        const R = normalizar(JSON.parse(txt));
        SYNC.hash = hashTxt(canonico(R));
        const M = mesclar(D, R);
        if (canonico(M) !== canonico(D)) {
          D = M; persistir();
          // aparelho novo: a nuvem trouxe locais enquanto o cadastro inicial estava aberto → vai para o calendário
          if (tela === 'local' && telaArg && telaArg.primeiro && D.locais.length) mostrar('inicio');
          else if (!F && ['inicio', 'semana', 'mes', 'receber', 'locais', 'escala'].indexOf(tela) >= 0) redesenhar(); else if (tela !== 'local') toast('Dados atualizados pela nuvem.');
        }
      } else SYNC.hash = null;
      gravarSync();
      await empurrar();
    } catch (e) { setSync(navigator.onLine ? 'erro' : 'offline', e); }
  }
  const mesmoEmail = (a, b) => !!(a && b) && String(a).toLowerCase() === String(b).toLowerCase();
  /* Conta trocada neste aparelho: não mistura os plantões de uma pessoa com os de outra. */
  async function conferirTrocaDeConta(u) {
    if (!SYNC.fbUid || SYNC.fbUid === u.uid || mesmoEmail(SYNC.email, u.email)) return true;
    if (!D.locais.length && !D.plantoes.length) return true;
    const ok = await confirmar('Os plantões deste aparelho são da conta ' + (SYNC.email || 'anterior') + '.\n\nEntrar como ' + (u.email || 'outra conta') +
      ' substitui os dados deste aparelho pelos dessa conta (os da conta anterior continuam na nuvem dela).', { sim: 'Substituir', perigo: true });
    if (!ok) return false;
    D = vazio(); persistir(); SYNC = {}; gravarSync();
    return true;
  }
  async function conectar(u) {
    if (!(await conferirTrocaDeConta(u))) { try { const n = await carregarNuvem(); await n.sair(); } catch (e) { /* segue */ } NUVEM.user = null; NUVEM.fb = null; setSync('entrar'); return; }
    NUVEM.user = u; NUVEM.fb = u.uid;
    if (SYNC.fbUid !== u.uid) SYNC.hash = null;
    SYNC.fbUid = u.uid; SYNC.email = u.email; SYNC.logado = true; gravarSync();
    await puxar();
    if (tela === 'conta') redesenhar();
  }
  function sessaoDoHubAberta() {
    try { return Object.keys(sessionStorage).some((k) => k.indexOf('firebase:authUser:') === 0 && k.slice(-14) === ':familia-vigia'); } catch (e) { return false; }
  }
  async function iniciarNuvem() {
    if (NUVEM.fb) return puxar();
    try {
      const n = await carregarNuvem();
      const u = await comTempo(n.usuarioAtual(), 8000).catch(() => null);
      if (u) await conectar(u); else { SYNC.logado = false; gravarSync(); setSync('entrar'); }
    } catch (e) { setSync(SYNC.logado ? 'offline' : 'entrar'); }
  }
  /* Porta de entrada única: entrar é sempre pelo HUB, que traz de volta para cá. */
  function entrarNuvem() {
    if (!navigator.onLine) return toast('Sem internet: entre quando estiver online.', 'erro');
    location.href = '/hub/?volta=' + encodeURIComponent('/plantao/');
  }
  async function sairNuvem() {
    if (!(await confirmar('Sair da conta?\n\nOs plantões continuam neste aparelho e na nuvem. Para sincronizar de novo, basta entrar.', { sim: 'Sair' }))) return;
    try { await comTempo(empurrar(), 5000); } catch (e) { /* segue */ }
    try { const n = await carregarNuvem(); await n.sair(); } catch (e) { /* sem rede */ }
    NUVEM.user = null; NUVEM.fb = null; SYNC.logado = false; gravarSync(); setSync('entrar'); toast('Você saiu da conta.'); redesenhar();
  }
  window.addEventListener('online', () => { iniciarNuvem().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && NUVEM.fb) puxar().catch(() => {}); });
  // outra aba do app mudou os dados: recarrega daqui
  window.addEventListener('storage', (e) => { if (e.key === LS && e.newValue && !TREINO) { try { D = normalizar(JSON.parse(e.newValue)); if (!F) redesenhar(); } catch (er) { /* ignora */ } } });

  // ═════════ início ═════════
  $('versao-topo').textContent = 'v' + VERSAO;
  atualizarRelogio(); setInterval(atualizarRelogio, 1000);
  $('sync-status').addEventListener('click', () => { if (NUVEM.estado === 'entrar') entrarNuvem(); else mostrar('conta'); });
  setSync(sessaoDoHubAberta() || SYNC.logado ? 'off' : 'entrar');
  mostrar('inicio');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  iniciarNuvem().catch(() => {});

  // para testes automatizados
  window.__vp = { dados: () => D, calcPagamento: calcPagamento, mesclar: mesclar, canonico: canonico, relatorioMes: relatorioMes, ir: (t, a) => mostrar(t, a), tour: (t) => iniciarTour(t), tourPasso: (i) => TOUR && passoTour(i) };
})();
