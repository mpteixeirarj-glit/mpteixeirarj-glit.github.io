/* Vigia (HUB central + página de apresentação) — versão e histórico, fonte única.
 * A CADA mudança: suba HUB_VERSAO, acrescente uma entrada NO TOPO de HUB_NOVIDADES
 * (com data, um item por mudança visível, linguagem simples) e suba VERSAO no sw.js
 * para 'hub-' + o mesmo número. Aparece no HUB → "Novidades e versões". */
self.HUB_VERSAO = '1.11.0';
self.HUB_NOVIDADES = [
  { v: '1.11.0', data: '02/01/2027', itens: [
    'Relatório em PDF: a parte do Vigia Energy agora segue o ciclo da conta de luz (conta atual e anterior), e não mais o mês do calendário; os outros apps continuam pelo mês'
  ] },
  { v: '1.10.0', data: '31/12/2026', itens: [
    'Relatório do mês em PDF: agora com o Vigia Plantão (plantões, por local, recebido e a receber)'
  ] },
  { v: '1.9.0', data: '30/12/2026', itens: [
    'Novo app na família: Vigia Plantão — plantões de dia e de noite, valores, quando cada local paga e o que falta receber',
    'O login único do HUB também vale para o Vigia Plantão (entrar por lá traz de volta para o app)'
  ] },
  { v: '1.8.4', data: '23/12/2026', itens: [
    'Descrição do Vigia Energy atualizada: os aparelhos voltaram, junto com o consumo de cada dia'
  ] },
  { v: '1.8.3', data: '21/12/2026', itens: [
    'Descrição do Vigia Energy atualizada: agora é controle do consumo diário pelo medidor (sem registro de aparelhos)'
  ] },
  { v: '1.8.2', data: '30/11/2026', itens: [
    'Créditos no rodapé do HUB, na apresentação e nos PDFs: © 2026 Marcos Paulo R. Teixeira, feito com Claude (Anthropic)'
  ] },
  { v: '1.8.1', data: '28/11/2026', itens: [
    'Correção: o botão "Instalar o app Vigia" sumia quando o HUB era aberto por um ícone antigo (Energy ou Financeiro)',
    'Dentro do app Vigia o botão não aparece (já está instalado); num ícone antigo, ele explica como instalar o novo'
  ] },
  { v: '1.8.0', data: '28/11/2026', itens: [
    'Porta de entrada única: abrir qualquer Vigia sem login traz para cá, e depois de entrar o app abre sozinho'
  ] },
  { v: '1.7.0', data: '28/11/2026', itens: [
    'Voltar ao HUB não pisca mais: ele já abre mostrando sua conta (ou o login), sem a etapa de verificação',
    'Botão "Instalar o app Vigia" entre os apps e o Relatório do mês, com o passo a passo quando o navegador não oferece a instalação'
  ] },
  { v: '1.6.0', data: '28/11/2026', itens: [
    'Relatório do mês em PDF: escolha Energy, Auto e/ou Financeiro e gere um arquivo só, com capa',
    'O Financeiro só entra no PDF se você marcar, com aviso sobre os dados financeiros no arquivo',
    'Outros meses: exporte dentro de cada app'
  ] },
  { v: '1.5.0', data: '28/11/2026', itens: [
    'Tela de LOAD depois de entrar: prepara os três Vigias de uma vez (a barra mostra cada etapa)',
    'Depois do LOAD, o Energy e o Financeiro abrem direto, sem telas de entrada no meio'
  ] },
  { v: '1.4.0', data: '28/11/2026', itens: [
    'Ícone da nuvem no topo do HUB: ☁ online e conectado, 📵 sem internet, ⚠ nuvem fora do ar (toque para ver o que significa)',
    'Transição suave ao abrir os Vigias; o Energy e o Auto não piscam mais a tela de login'
  ] },
  { v: '1.3.2', data: '28/11/2026', itens: [
    'Novo ícone do Vigia Auto: carrinho vermelho em pixel'
  ] },
  { v: '1.3.1', data: '28/11/2026', itens: [
    'Novo ícone do Vigia Auto: um carro genérico em pixel'
  ] },
  { v: '1.3.0', data: '27/11/2026', itens: [
    'O HUB virou a porta de entrada: entre uma vez e use o Energy, o Financeiro e o Auto',
    'O Vigia Financeiro também passou para o login único',
    'Sem internet, os Vigias continuam acessíveis com os dados do aparelho'
  ] },
  { v: '1.2.1', data: '27/11/2026', itens: [
    'O login único agora vale também para o Vigia Energy'
  ] },
  { v: '1.2.0', data: '27/11/2026', itens: [
    'Login único da Família Vigia no HUB (Google ou e-mail e senha), com "Esqueci a senha" e "Sair"',
    'Já vale para o Vigia Auto; o Energy e o Financeiro entram nas próximas versões',
    'O login vale enquanto o app Vigia está aberto; ao fechar, pede para entrar de novo'
  ] },
  { v: '1.1.0', data: '27/11/2026', itens: [
    'Os três Vigias agora moram no mesmo endereço: /energy/, /financeiro/ e /auto/',
    'Os endereços antigos redirecionam sozinhos; dados e logins continuam'
  ] },
  { v: '1.0.0', data: '27/11/2026', itens: [
    'Novo endereço central: mpteixeirarj-glit.github.io',
    'HUB central: escolha entre Vigia Energy, Vigia Financeiro e Vigia Auto num lugar só',
    'App único para instalar: o atalho "Vigia" no celular abre direto no HUB',
    'Página de apresentação explicando o que cada Vigia faz',
    'O HUB lembra qual Vigia você usou por último'
  ] }
];
