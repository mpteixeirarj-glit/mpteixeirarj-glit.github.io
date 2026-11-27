/* Os três Vigias — lista ÚNICA usada pelo HUB e pela página de apresentação.
 * Fase 1: cada app continua no repositório dele (endereços abaixo) e com o login dele.
 * Fase 2 (planejada): os apps passam para /energy/, /financeiro/ e /auto/ deste
 * repositório — basta trocar "url" aqui. */
self.VIGIA_APPS = [
  {
    id: 'energy', nome: 'ENERGY', cor: '#00e5ff',
    url: '/Vigia-energy-/energy/',
    icone: '/img/energy.png',
    resumo: 'Conta de luz sob controle: medidor, aparelhos e vilões',
    recursos: [
      'Leituras do medidor com conferência automática de erro de digitação',
      'Uso dos aparelhos por tempo (horas e minutos) ou por horário de início e fim',
      'Conta estimada com tarifa por faixas, bandeira e impostos reais (ICMS, PIS/COFINS, COSIP)',
      'Ciclos de faturamento e resumo de qualquer período',
      'Calendário, pesquisa e ranking dos aparelhos que mais gastam'
    ]
  },
  {
    id: 'financeiro', nome: 'FINANCEIRO', cor: '#ffd700',
    url: '/vigia/',
    icone: '/img/financeiro.png', video: '/img/financeiro.mp4', poster: '/img/financeiro-fim.png',
    resumo: 'Seu copiloto financeiro: o que entra, o que sai e o que vence',
    recursos: [
      'Saldo do mês com receitas e contas fixas que você confirma quando acontecem',
      'Cartões com fatura, teto de gastos e parcelamentos mês a mês',
      'Agenda de vencimentos com o que está atrasado em destaque',
      'Cofrinhos com meta e carteira de investimentos',
      'Perfis CLT, autônomo, misto e vendedor (estoque e vendas)',
      'Lançamentos e avisos pelo WhatsApp (plano pago); sessão protegida que sai sozinha'
    ]
  },
  {
    id: 'auto', nome: 'AUTO', cor: '#ff8a3d',
    url: '/AUTO-VIGIA-/',
    icone: '/img/auto.png',
    resumo: 'Manutenção do carro em dia, sem planilha',
    recursos: [
      'Ficha do veículo com a km atual',
      'Manutenções com custo, km e item (ex.: filtro de óleo × filtro de ar)',
      'Lembretes por km ou por data, com aviso antes de vencer',
      'Histórico completo, gasto do ano e relatório em PDF',
      'Backup e nuvem opcional com a conta Google'
    ]
  }
];
