/* Versão do Vigia Plantão — fonte única exibida no app (topo e Mais → Sobre e versões).
 * A CADA atualização: suba VP_VERSAO aqui, acrescente uma entrada (com data) NO TOPO de VP_NOVIDADES
 * e suba VERSAO em sw.js para 'vp-' + o mesmo número (senão o celular não baixa a versão nova). */
self.VP_VERSAO = '1.1.0';
self.VP_NOVIDADES = [
  { v: '1.1.0', data: '31/12/2026', itens: [
    'Relatório em PDF (Mais → Relatório em PDF, ou o botão no fim da tela Mês): resumo, plantões por local, cada plantão com a situação do pagamento, o que entrou no mês e o que falta receber',
    'O Vigia Plantão entra no Relatório do mês do HUB, junto com os outros Vigias',
    'Ligação com o Vigia Financeiro: o que você marca como "Recebi" aparece lá para lançar como receita com um toque (precisa do login do Vigia)'
  ] },
  { v: '1.0.0', data: '30/12/2026', itens: [
    'Primeira versão do Vigia Plantão: os plantões de dia, de noite, de 24 h e as diárias em um só lugar',
    'Escolha como você trabalha (Homecare ou CLT) e cadastre cada local com o valor do plantão ou da diária, a regra de pagamento e a forma (Pix, contracheque…)',
    'Lançar plantão em poucos toques: local, turno e data; o valor e a data do pagamento vêm sozinhos (atalhos dos plantões mais frequentes no Início)',
    'Semana de domingo a sábado com todos os plantões de cada dia, e o mês com calendário e totais',
    'A receber: o que cada local vai pagar e quando, com atrasados em destaque e o botão "Recebi" (aceita valor diferente)',
    'Funciona sem internet; com o login do Vigia, os dados vão para a nuvem e aparecem em outro aparelho'
  ] }
];
