/* Vigia — gerador de PDF compartilhado (HUB e apps). Usa o jsPDF de /vendor/jspdf.umd.min.js.
 *
 * Cada app entrega um RELATÓRIO no formato abaixo (montado com a lógica do próprio app, para os
 * números do PDF serem exatamente os da tela):
 *   { app: 'Vigia Energy', cor: '#00e5ff', periodo: 'Novembro de 2026', aviso: 'texto opcional',
 *     secoes: [ { titulo, itens: [[rótulo, valor, destaque?], …] },
 *               { titulo, tabela: { cols: ['Data', 'Item', 'Valor'], larg: [25, 105, 50], alin: ['', '', 'd'], linhas: [[…], …] } },
 *               { titulo, texto: '…' } ] }
 * (`titulo` opcional no relatório: nome usado na capa quando ele sai sozinho; `periodo` nas opções manda na capa.)
 * VigiaPDF.gerar([relatorio, …], { titulo, periodo, nomeArquivo }) monta capa + uma parte por app e baixa o arquivo. */
(function (g) {
  'use strict';
  function rgb(hex) { const h = String(hex || '#00e5ff').replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
  function escurecer(c, f) { return c.map(x => Math.round(x * f)); }
  /* A fonte padrão do PDF só tem os caracteres latinos: troca sinais que sairiam errados
     ("−" virava aspas) e tira emojis. */
  function limpo(t) {
    return String(t == null ? '' : t).replace(/[−–—]/g, '-').replace(/⚠\uFE0F?/g, '(!)').replace(/[✓✔]/g, 'ok')
      .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[^\x00-\xFF]/g, '');
  }
  function gerar(relatorios, opts = {}) {
    if (!g.jspdf || !g.jspdf.jsPDF) throw new Error('Gerador de PDF não carregou.');
    const doc = new g.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    const M = 14, W = 210 - 2 * M, FIM = 282;
    let y = 0, pag = 1;
    const agora = new Date();
    const rodape = () => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(140, 140, 140);
      doc.text('Vigia · gerado em ' + agora.toLocaleDateString('pt-BR') + ' às ' + agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · © 2026 Marcos Paulo R. Teixeira', M, 291);
      doc.text('página ' + pag, 210 - M, 291, { align: 'right' });
    };
    const novaPagina = () => { rodape(); doc.addPage(); pag++; y = 18; };
    const garantir = (h) => { if (y + h > FIM) novaPagina(); };
    const txt = (t, { size = 10, bold = false, cor = [30, 30, 30], x = M, larg = W, alin = 'left', apos = 1.4 } = {}) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...cor);
      const linhas = doc.splitTextToSize(limpo(t), larg), alt = size * 0.42;
      linhas.forEach(l => { garantir(alt); doc.text(l, alin === 'right' ? x + larg : x, y + alt * 0.8, { align: alin }); y += alt; });
      y += apos;
    };
    // ── capa ──
    doc.setFillColor(11, 13, 20); doc.rect(0, 0, 210, 297, 'F');
    // olho pixel
    const px = 4, ox = 105 - 8 * px, oy = 70, OLHO = [[5,1,6,1],[3,2,2,1],[11,2,2,1],[1,3,2,1],[13,3,2,1],[0,4,1,2],[15,4,1,2],[1,6,2,1],[13,6,2,1],[3,7,2,1],[11,7,2,1],[5,8,6,1]];
    doc.setFillColor(0, 229, 255); OLHO.forEach(([a, b, c, d]) => doc.rect(ox + a * px, oy + b * px, c * px, d * px, 'F'));
    doc.setFillColor(255, 215, 0); doc.rect(ox + 6 * px, oy + 3 * px, 4 * px, 4 * px, 'F');
    doc.setFillColor(11, 13, 20); doc.rect(ox + 7 * px, oy + 4 * px, 2 * px, 2 * px, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(34); doc.setTextColor(0, 229, 255); doc.text('VIGIA', 105, 130, { align: 'center' });
    doc.setFontSize(14); doc.setTextColor(255, 215, 0); doc.text(opts.titulo || 'Relatório do mês', 105, 142, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(200, 200, 200);
    doc.text(limpo(opts.periodo || (relatorios[0] && relatorios[0].periodo) || ''), 105, 152, { align: 'center' });
    let yc = 175;
    relatorios.forEach(r => { const c = rgb(r.cor); doc.setFillColor(...c); doc.rect(70, yc - 4, 4, 4, 'F'); doc.setTextColor(230, 230, 230); doc.text(limpo(r.app), 78, yc); yc += 9; });
    doc.setFontSize(8); doc.setTextColor(140, 140, 140);
    doc.text('Gerado em ' + agora.toLocaleString('pt-BR') + '. Valores estimados pelos próprios apps, com os dados deste aparelho e da nuvem.', 105, 270, { align: 'center', maxWidth: 170 });
    // ── uma parte por app ──
    relatorios.forEach((r, i) => {
      if (i > 0) rodape();               // a capa não leva rodapé; cada parte fecha a anterior
      doc.addPage(); pag++; y = 0;
      const c = rgb(r.cor);
      doc.setFillColor(...escurecer(c, 0.35)); doc.rect(0, 0, 210, 26, 'F');
      doc.setFillColor(...c); doc.rect(0, 26, 210, 1.5, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(255, 255, 255); doc.text(limpo(r.app), M, 14);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(225, 225, 225); doc.text(limpo(r.periodo), M, 21);
      y = 36;
      if (r.aviso) { txt(r.aviso, { size: 9, cor: [150, 90, 0], apos: 3 }); }
      (r.secoes || []).forEach(s => {
        garantir(16);
        doc.setFillColor(...c); doc.rect(M, y, 2, 6, 'F');
        txt(s.titulo, { size: 12, bold: true, x: M + 4, larg: W - 4, cor: escurecer(c, 0.55), apos: 2 });
        if (s.itens) s.itens.forEach(([rot, val, dest]) => {
          const yy = y; txt(rot, { size: 10, larg: W * 0.62, apos: 0 }); const y1 = y; y = yy;
          txt(val, { size: 10, bold: !!dest, larg: W, alin: 'right', cor: dest ? escurecer(c, 0.55) : [30, 30, 30], apos: 0 });
          y = Math.max(y, y1) + 1.6;
          doc.setDrawColor(225, 225, 225); doc.line(M, y - 0.8, M + W, y - 0.8);
        });
        if (s.tabela) {
          const T = s.tabela, larg = T.larg || T.cols.map(() => W / T.cols.length);
          const linha = (cel, cab) => {
            doc.setFont('helvetica', cab ? 'bold' : 'normal'); doc.setFontSize(cab ? 8.5 : 9);
            const partes = cel.map((v, i) => doc.splitTextToSize(limpo(v), larg[i] - 2));
            const h = Math.max(...partes.map(p => p.length)) * 3.9 + 1.8;
            garantir(h);
            if (cab) { doc.setFillColor(238, 240, 244); doc.rect(M, y, W, h, 'F'); }
            let x = M;
            partes.forEach((p, i) => {
              doc.setTextColor(...(cab ? [70, 70, 70] : [30, 30, 30]));
              const dir = (T.alin || [])[i] === 'd';
              p.forEach((l, k) => doc.text(l, dir ? x + larg[i] - 1 : x + 1, y + 3.9 * (k + 1), { align: dir ? 'right' : 'left' }));
              x += larg[i];
            });
            y += h; doc.setDrawColor(230, 230, 230); doc.line(M, y, M + W, y);
          };
          if (!T.linhas.length) txt(T.vazio || 'Nada neste mês.', { size: 9, cor: [120, 120, 120] });
          else { linha(T.cols, true); T.linhas.forEach(l => linha(l, false)); }
        }
        if (s.texto) txt(s.texto, { size: 9, cor: [90, 90, 90] });
        y += 5;
      });
    });
    rodape();
    doc.save(opts.nomeArquivo || 'vigia-relatorio.pdf');
    return doc;
  }
  /** Carrega o jsPDF sob demanda (de /vendor) e gera. */
  let jspdfP = null;
  async function carregar() {
    if (g.jspdf && g.jspdf.jsPDF) return;
    if (!jspdfP) jspdfP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/vendor/jspdf.umd.min.js'; s.onload = res; s.onerror = () => { jspdfP = null; rej(new Error('Gerador de PDF não carregou (sem internet?).')); }; document.head.appendChild(s); });
    await jspdfP;
  }
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  g.VigiaPDF = { gerar, carregar, nomeMes: (m, a) => MESES[m] + ' de ' + a };
})(window);
