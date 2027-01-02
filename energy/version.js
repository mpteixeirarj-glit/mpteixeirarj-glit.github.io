/* Versão do Vigia Energy — fonte única exibida no app.
 * A CADA atualização: suba VE_VERSAO aqui E a constante VERSAO em sw.js
 * (o navegador só detecta service worker novo se o sw.js mudar). */
self.VE_VERSAO = '2.28.0';
self.VE_NOVIDADES = [
  { v: '2.28.0', itens: [
    'PDF do HUB: a parte do Energy agora segue a conta de luz (do início do ciclo até hoje), e não mais o mês do calendário',
    'O PDF traz a conta atual e a conta anterior (com o valor da conta recebida, se você informou), além do consumo por dia, aparelhos e leituras do ciclo',
    'Sem nenhuma leitura marcada como início de ciclo, o PDF continua pelo mês e avisa isso'
  ] },
  { v: '2.27.0', itens: [
    'Correção: o Resumo do Período (aba Medidor) contava os últimos 30 dias do calendário e somava o ciclo passado na conta nova; agora segue os ciclos da conta de luz',
    'Resumo do Período com 3 opções: Ciclo atual, Ciclo 30 dias (o anterior) e Ciclo 60 dias (o retrasado), cada uma com as datas embaixo; abre sempre no Ciclo atual. Saíram 7 dias, 15 dias e Mês atual',
    'Correção: excluir a leitura que marcava o início do ciclo apagava a marca sem avisar, e a conta voltava a somar desde o ciclo antigo; agora a marca passa para a outra leitura do mesmo dia ou o app avisa antes',
    'Novo: "O início do ciclo está errado?" no Resumo do Período — escolha a leitura em que a conta atual começou e o app acerta o ciclo na hora',
    'Novo: aviso quando o ciclo está aberto há mais de 33 dias, sinal de que falta marcar o início do novo',
    'Correção: duas marcas de ciclo quase no mesmo dia contam como uma só (antes criavam um ciclo de 0 dias)',
    'Correção: medidor sem marca de ciclo, ou já removido, não soma mais o histórico inteiro no ciclo atual'
  ] },
  { v: '2.26.0', itens: [
    'Novo: data da próxima leitura da Light (fim do ciclo atual) — em Medidor → Ciclos, no "Chegou a conta de luz" ou pelo lembrete do Início ("faltam N dias")',
    'Leitura registrada nesse dia ou depois é do novo ciclo: o app pergunta se a Light já leu e qual a leitura que consta na conta, fecha o ciclo atual com ela, começa o novo e pede a data seguinte',
    'Se a Light ainda não leu, a sua leitura fica no ciclo atual e você informa a nova data prevista; sem o número da conta, dá para começar o novo ciclo na sua própria leitura',
    'O ciclo em andamento mostra quando fecha e a projeção até a data da Light (não mais 30 dias fixos)',
    'Correção: logo depois de marcar um início de ciclo, a projeção da conta usava o histórico inteiro; agora usa os últimos 30 dias até o novo ciclo ter dados',
    'Correção: marcar ou desmarcar o início de ciclo (também editando uma leitura antiga) já leva a Pesquisa para o novo ciclo e o aviso diz desde quando ele conta',
    'Correção: a sugestão de "leitura anterior" do "Chegou a conta de luz" acompanha a marca de ciclo nova (antes ficava presa na antiga)',
    'Correção: o ciclo passa a comparar as leituras pelo horário de verdade, e não pelo texto da data (leituras antigas com outro formato podiam ficar no ciclo errado)',
    'Correção: em alguns celulares, mudar a data/hora ao lançar uma leitura retroativa não pegava e a leitura entrava com o horário de agora',
    'Correção: "Restaurar valores Light" não apaga mais as contas guardadas, as bandeiras de cada mês e a data da próxima leitura'
  ] },
  { v: '2.25.0', itens: [
    'Novo: "Chegou a conta de luz" (aba Medidor) — copie as duas leituras e datas da conta; o app acerta as leituras e o ciclo pela conta, tira marcas de ciclo erradas do meio, atualiza a tarifa e começa o novo ciclo',
    'Depois de aplicar, o app compara: quanto suas anotações davam × o que a conta mediu, e o valor que o app calcula × o total da conta; leituras suas que não batem com a conta podem ser excluídas com um toque',
    'Cada ciclo fechado mostra a conta real ao lado da estimativa do app',
    'Correção do cálculo: PIS/COFINS e ICMS agora em cascata, como na conta da Light (antes o app dava cerca de 2% a mais)',
    'Valores da conta de dez/2026: tarifa base R$ 0,94793/kWh, PIS 0,98% e COFINS 4,54% (aplicados sozinhos em quem não tinha mudado os valores)',
    'COSIP com valor fixo (o que vem na conta: R$ 25,54); a tabela por faixa continua como opção em Configurações → Tarifa'
  ] },
  { v: '2.24.0', itens: [
    'Novo card no Início: "Consumo entre as medições de hoje" — junta todas as medições do dia num número só, em destaque (kWh e R$)',
    'A primeira medição do dia conta desde a última de ontem; medição menor que a anterior ou impossível fica de fora, com aviso'
  ] },
  { v: '2.23.0', itens: [
    'Cada leitura mostra quanto foi gasto desde a anterior e em quanto tempo (ex.: +3,2 kWh em 8 h 25 min · desde 22:10 de ontem · R$ 4,20) — sem calculadora',
    'Ao registrar uma leitura, o aviso já diz o consumo desde a última (ex.: LEITURA REGISTRADA ✓ · +3,2 KWH EM 8 H 25 MIN)',
    'No histórico do Medidor, cada leitura traz o consumo e o tempo desde a anterior; leitura menor que a anterior ou impossível fica em vermelho'
  ] },
  { v: '2.22.0', itens: [
    'Aparelho "Sempre ligado" (geladeira, roteador, standby): marque no cadastro ou na lista de aparelhos e ele conta 24 h por dia sozinho, sem registrar uso',
    'No calendário, o dia mostra o medidor, os usos anotados, os sempre ligados e o que sobra como "Não anotado"',
    'Entre uma leitura e outra, os sempre ligados aparecem em linha própria',
    'Vilões e ranking incluem os sempre ligados pelo tempo do período (a geladeira costuma aparecer entre os primeiros)',
    'Aparelho sempre ligado sai da lista do "Registrar uso"; usos antigos dele deixam de ser somados, para não contar duas vezes',
    'A geladeira pré-cadastrada em contas novas já vem como sempre ligada'
  ] },
  { v: '2.21.0', itens: [
    'Calendário: ao tocar num dia com usos, aparece "Não anotado" — o que o relógio mediu menos o que os aparelhos anotados explicam (geladeira, standby e o que não foi registrado)',
    'Se os aparelhos anotados passarem do que o relógio mediu, o dia avisa para conferir potência, tempo ou horário',
    'Em dia sem leituras cobrindo as 24 horas, o app explica por que não dá para fazer essa conta'
  ] },
  { v: '2.20.0', itens: [
    'Os aparelhos voltaram: aba Aparelhos, registro de uso, "Uso hoje", Vilões, filtro e ranking na Pesquisa e o passo dos aparelhos no cadastro inicial',
    'Os aparelhos e usos que você já tinha reaparecem como estavam (nada foi apagado na versão anterior)',
    'Continuam: consumo de cada dia no calendário (agora junto com os usos), consumo por dia no PDF e a bandeira de cada mês',
    'No dia tocado do calendário: o consumo medido pelo relógio e, separado, o estimado nos aparelhos'
  ] },
  { v: '2.19.0', itens: [
    'Bandeira de cada mês: em Configurações → Tarifa você informa a bandeira de cada mês (até 3 meses atrás e o próximo)',
    'Quando o ciclo da conta passa por dois meses, cada bandeira vale pelos dias de cada mês, como a distribuidora faz (ex.: 4 dias verde + 26 dias amarela)',
    'Lembrete no Início quando o mês vira e a bandeira dele ainda não foi informada — um toque escolhe a cor',
    'Ciclos antigos usam a bandeira dos próprios meses; a conta detalhada avisa quando um mês ainda não foi informado'
  ] },
  { v: '2.18.0', itens: [
    'O Energy agora é só controle de consumo pelo medidor: saíram a aba Aparelhos, o registro de uso, "Uso hoje" e os Vilões',
    'O calendário mostra quanto você gastou em cada dia (kWh) e a média do mês; tocando no dia, o consumo e as leituras',
    'Dias sem leitura por perto aparecem apagados: o número é a média do trecho entre duas leituras, não o consumo real do dia',
    'O cadastro inicial ficou com 3 passos: medidor, leitura inicial e tarifa',
    'O relatório em PDF traz o consumo de cada dia do mês no lugar dos aparelhos',
    'Os registros antigos de aparelhos e usos continuam guardados (no celular, na nuvem e no backup), só não aparecem'
  ] },
  { v: '2.17.0', itens: [
    'Depois de marcar o início de ciclo, a Pesquisa mostra só o ciclo atual (dá para trocar para "Tudo")',
    'A projeção e a simulação da conta usam o ritmo do ciclo atual, não mais todo o histórico',
    'Novo "Consumo por dia": quanto você gastou em cada dia, em kWh e R$, com a média por dia',
    'Trechos entre leituras mais claros: leitura inicial, leitura final, tempo, consumo e ritmo por dia',
    'Leitura com consumo impossível para uma casa (mais de 20 kW em média) é avisada ao lançar e destacada em vermelho, com botão para corrigir',
    'No Início, o card "Seu consumo" mostra o consumo de ontem e a média do ciclo'
  ] },
  { v: '2.16.2', itens: [
    'Créditos em Config → Sobre: © 2026 Marcos Paulo R. Teixeira, feito com Claude (Anthropic)'
  ] },
  { v: '2.16.1', itens: [
    'Abre direto, sem a tela de abertura piscando (ela só aparece se o carregamento demorar)'
  ] },
  { v: '2.16.0', itens: [
    'Porta de entrada única: sem login, o Energy leva para o login do HUB e volta sozinho depois de entrar',
    'Sair leva ao HUB; sem internet, a tela de entrada daqui continua como reserva'
  ] },
  { v: '2.15.1', itens: [
    'O Energy entra no Relatório do mês em PDF do HUB (consumo, custo, aparelhos que mais gastaram e leituras)'
  ] },
  { v: '2.15.0', itens: [
    'Vindo do HUB, o Energy abre direto: sem a tela de login piscando no meio',
    'Abertura com o olho piscando enquanto o app carrega',
    'Transição suave ao trocar entre o HUB e os outros Vigias'
  ] },
  { v: '2.14.0', itens: [
    'Login único da Família Vigia: entrou no HUB, o Energy já abre logado (e Sair vale para todos)',
    'Nuvem nova, compartilhada pelos três Vigias; seus dados vêm junto (do aparelho e da nuvem antiga)',
    'O login vale enquanto o app está aberto; sem internet dá para continuar com os dados deste aparelho',
    'Se você entrar com um e-mail diferente do que usava aqui, o app oferece trazer os dados'
  ] },
  { v: '2.13.0', itens: [
    'Novo endereço: mpteixeirarj-glit.github.io/energy/ (o antigo redireciona sozinho; dados e login continuam)',
    'Depois de entrar, vai direto ao app; a escolha entre os Vigias fica no HUB central'
  ] },
  { v: '2.12.4', itens: [
    'Botão HUB leva ao novo HUB central do Vigia (mpteixeirarj-glit.github.io)'
  ] },
  { v: '2.12.3', itens: [
    'Hub: o Vigia Financeiro aparece com o logo animado dele (escudo com olho), no lugar do 💰'
  ] },
  { v: '2.12.2', itens: [
    'Hub: o Auto-Vigia passa a se chamar Vigia Auto, no padrão dos apps Vigia'
  ] },
  { v: '2.12.1', itens: [
    'Correção: letras maiúsculas acentuadas na fonte pixel apareciam como minúsculas ("INıCIO", "CALENDáRIO")'
  ] },
  { v: '2.12.0', itens: [
    'Impostos pelas NF3e reais da Light/RJ: PIS 0,97% + COFINS 4,45%; ICMS 18% até 220 kWh, 20% até 300, 24% acima',
    'COSIP do Rio por faixa de consumo (R$ 9,39 a R$ 90), editável',
    '"Ver com impostos" nos ciclos e no resumo do período, com % da conta em tributos',
    'Config: tabelas de ICMS e COSIP editáveis, com a sua faixa destacada'
  ] },
  { v: '2.11.0', itens: [
    'Uso por horário: informe início e fim (ex.: 19:00 → 23:00); atravessa a meia-noite',
    'Conta com tributos: tarifa sem impostos + PIS, COFINS e ICMS "por dentro" + COSIP',
    'ICMS do Rio por faixa (isento até 50 kWh, 18% até 300, 24% acima) sobre a conta inteira',
    'COSIP da cidade do Rio: isenção até 120 kWh, valor configurável',
    'Calibrar pela minha conta: descobre a tarifa base a partir de uma conta real',
    'Avisos quando a projeção está perto de mudar de faixa'
  ] },
  { v: '2.10.0', itens: [
    'Registro de uso com Horas e Minutos (aceita 1,5 h ou 90 min)',
    'Atalhos de um toque: 15 min, 30 min, 1 h, 2 h, 4 h, 8 h',
    'Tempos exibidos como "4 h" ou "1 h 30 min" no histórico e na pesquisa',
    'Correção: em celulares de 320–360 px a tela ficava mais larga que o aparelho (zoom e toques fora do alvo)'
  ] },
  { v: '2.9.0', itens: [
    'Aba Medidor: Resumo do Período no topo (7/15/30 dias, mês atual ou datas livres)',
    'Consumo do período rateado entre leituras: não depende de ler exatamente nas datas',
    'Consumo do período também na Pesquisa',
    'Ordem ↓ recente / ↑ antiga no histórico de leituras e nos intervalos (fica salva)',
    'Toque na bandeira do topo para trocá-la ali mesmo'
  ] },
  { v: '2.8.0', itens: [
    'Leitura: data/hora visível, observação e marca de início de ciclo',
    'Validação pelos vizinhos no tempo, com opção de forçar (troca de medidor)',
    'Editar leitura (✏️) com marcas [CICLO] [RETRO] [EDIT] no histórico',
    'Ciclos de faturamento na aba Medidor, com custo pela tarifa por faixas',
    'Exclusão com confirmação no próprio app (sem a caixa do navegador)'
  ] },
  { v: '2.7.0', itens: [
    'Nuvem ativada no projeto Firebase exclusivo do Vigia Energy',
    'Conta deste aparelho é criada na nuvem no primeiro login online, com a mesma senha'
  ] },
  { v: '2.6.2', itens: [
    'Login volta a funcionar neste aparelho; nuvem desligada até o projeto exclusivo do Energy',
    'Energy deixa de usar o Firebase do Vigia Financeiro',
    'Login com Google só por janela (o redirect falhava em silêncio no app instalado)'
  ] },
  { v: '2.6.1', itens: ['Novo ícone do app (raio neon)'] },
  { v: '2.6.0', itens: [
    'Login com a conta do Vigia (e-mail/senha ou Google), com "Esqueci minha senha"',
    'Dados sincronizados na nuvem: recupera em outro celular ou após limpar o navegador',
    'Funciona offline: envia ao reconectar; indicador ☁ no topo',
    'Contas antigas deste aparelho migram para a nuvem no primeiro login'
  ] },
  { v: '2.5.0', itens: [
    'Início: card dos vilões (top 3) com período Hoje, 7 dias, 30 dias ou Tudo',
    'Atalho "Ver ranking completo" abre a Pesquisa no mesmo período'
  ] },
  { v: '2.4.0', itens: [
    'Nova aba Início: leitura, registro de uso, uso de hoje e último intervalo',
    'Aba Medidor só para medidores: editar, excluir e histórico paginado',
    'Relatório (resumo, simulação, vilões, intervalos) agora dentro da Pesquisa',
    'Config virou aba; opção de menu inferior ou lateral (☰ ou arrastar da borda)'
  ] },
  { v: '2.3.0', itens: [
    'Tarifa por faixas de consumo (referência Light nov/2026), editável',
    'Bandeira tarifária (verde, amarela, vermelha P1/P2) com acréscimos editáveis',
    'Indicador da bandeira no topo; toque para configurar',
    'Relatório: simulação da conta do mês por faixa + bandeira',
    'Custos de usos/dias/intervalos pela tarifa média efetiva do mês'
  ] },
  { v: '2.2.0', itens: [
    'Cadastro inicial em 4 passos: medidor, leitura inicial, aparelhos e tarifa',
    'Distribuidora no cadastro do medidor',
    'Importar backup direto no cadastro inicial (troca de celular)',
    'Botão "Redefinir app" nas Configurações'
  ] },
  { v: '2.1.0', itens: [
    'Botão "↻ Repetir agora" na aba Uso: registra de novo o último uso com o horário atual',
    'Desfazer por 6 segundos após repetir'
  ] },
  { v: '2.0.1', itens: [
    'PS5: repouso corrigido para 3 W; novo modo "Menu/streaming" (150 W)',
    'Lâmpadas LED: quantidade × potência de cada, com vários tipos no mesmo registro',
    'Novo tipo de aparelho: conjunto de lâmpadas'
  ] },
  { v: '2.0.0', itens: [
    'Relógio em tempo real no topo',
    'Vários medidores, com multiplicador',
    'Aparelhos com até 4 potências e lista pré-cadastrada',
    'Quantidade no registro de uso (ex.: lâmpadas)',
    'Abas Calendário e Pesquisa',
    'Relatório e Configurações no menu ⚙️'
  ] },
  { v: '1.0.0', itens: ['Primeira versão: medidor, aparelhos, uso, relatório, PDF, backup'] }
];
