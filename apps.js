/* Os Vigias — lista ÚNICA usada pelo HUB e pela página de apresentação.
 * Desde a v1.1.0 os apps moram neste repositório: /energy/ (login) → /energy/app/,
 * /financeiro/ e /auto/. Os endereços antigos redirecionam para cá. */
self.VIGIA_APPS = [
  {
    id: 'energy', nome: 'ENERGY', cor: '#00e5ff',
    url: '/energy/app/',
    icone: '/img/energy.png',
    resumo: 'Conta de luz sob controle: consumo diário, aparelhos e vilões',
    recursos: [
      'Leituras do medidor com conferência automática de erro de digitação',
      'Consumo de cada dia em kWh e R$, com a média diária',
      'Uso dos aparelhos por tempo (horas e minutos) ou por horário de início e fim',
      'Conta estimada com tarifa por faixas, bandeira de cada mês e impostos reais (ICMS, PIS/COFINS, COSIP)',
      'Calendário, pesquisa e ranking dos aparelhos que mais gastam'
    ]
  },
  {
    id: 'financeiro', nome: 'FINANCEIRO', cor: '#ffd700',
    url: '/financeiro/',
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
    url: '/auto/',
    icone: '/img/auto.png',
    resumo: 'Manutenção do carro em dia, sem planilha',
    recursos: [
      'Ficha do veículo com a km atual',
      'Manutenções com custo, km e item (ex.: filtro de óleo × filtro de ar)',
      'Lembretes por km ou por data, com aviso antes de vencer',
      'Histórico completo, gasto do ano e relatório em PDF',
      'Backup e nuvem opcional com a conta Google'
    ]
  },
  {
    id: 'plantao', nome: 'PLANTÃO', cor: '#b388ff',
    url: '/plantao/',
    icone: '/img/plantao.png',
    resumo: 'Cada plantão no lugar, cada real no dia certo',
    recursos: [
      'Plantões de dia, de noite, de 24 h e diárias, lançados em poucos toques',
      'Locais Homecare ou CLT, cada um com o valor do plantão, a regra de pagamento e a forma (Pix, contracheque…)',
      'Semana de domingo a sábado e o mês com calendário e totais',
      'A receber: quanto cada local paga e quando, com atrasados em destaque e o botão "Recebi"'
    ]
  }
];
