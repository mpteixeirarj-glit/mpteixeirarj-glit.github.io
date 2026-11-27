/* Vigia (HUB central + página de apresentação) — versão e histórico, fonte única.
 * A CADA mudança: suba HUB_VERSAO, acrescente uma entrada NO TOPO de HUB_NOVIDADES
 * (com data, um item por mudança visível, linguagem simples) e suba VERSAO no sw.js
 * para 'hub-' + o mesmo número. Aparece no HUB → "Novidades e versões". */
self.HUB_VERSAO = '1.1.0';
self.HUB_NOVIDADES = [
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
