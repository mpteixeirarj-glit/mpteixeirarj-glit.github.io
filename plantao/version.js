/* Versão do Vigia Plantão — fonte única exibida no app (topo e Mais → Sobre e versões).
 * A CADA atualização: suba VP_VERSAO aqui, acrescente uma entrada (com data) NO TOPO de VP_NOVIDADES
 * e suba VERSAO em sw.js para 'vp-' + o mesmo número (senão o celular não baixa a versão nova). */
self.VP_VERSAO = '1.13.0';
self.VP_NOVIDADES = [
  { v: '1.13.0', data: '31/12/2026', itens: [
    'Pagar plantão: na troca há a opção nova "💸 Colega cobre, eu pago" — um(a) colega faz o seu dia de escala (CLT) e você paga em dinheiro, com valor, data e forma de pagamento',
    'Em Receber aparece o quadro "A pagar a colegas", com o atrasado em destaque e o botão ✓ PAGUEI (dá para desfazer)',
    'O dia especial pago em dinheiro também passa a entrar em "A pagar" (antes só ficava anotado)',
    'No resumo do mês e no PDF: o bruto continua igual e aparecem "Pago a colegas" e "Líquido" logo abaixo',
    'Depois do "Paguei", o pagamento aparece no Vigia Financeiro para lançar como despesa (Financeiro v37.0)'
  ] },
  { v: '1.12.0', data: '31/12/2026', itens: [
    'Plantão fixo (CLT) que se repete: ao lançar, escolha "Só este dia", "Até o fim do mês" ou "Por 1 ano" e marque os dias da semana (um ou vários, ex.: 24 h toda terça e sexta)',
    'Outro turno fixo em outro dia (ex.: 12 h de dia toda quarta): use "SALVAR E LANÇAR OUTRO" e repita com o outro turno',
    'Cada semana vira um plantão próprio: dá para trocar, cancelar ou excluir só aquele dia',
    'Ao excluir um plantão da série, o app pergunta: só este dia ou este e os próximos',
    'Dia que já tinha o mesmo plantão não é lançado duas vezes, e o aviso mostra se algum dia bate com outro trabalho'
  ] },
  { v: '1.11.0', data: '31/12/2026', itens: [
    'Correção: no emprego CLT, o plantão fixo (que já está no salário) não pede mais valor. Valor só no plantão extra e no homecare',
    'Novo no botão +: 📋 Plantão fixo (CLT), sem valor. Na tela do plantão CLT dá para escolher 💼 Extra (com valor) ou 📋 Fixo (sem valor)',
    'Novo tipo de escala: dias fixos. Plantão sempre nos mesmos dias da semana (ex.: toda terça e sexta), de dia, de noite ou 24 h. Vale também nos feriados e continua sozinho nos meses seguintes',
    'Correção: um plantão CLT sem valor não some mais ao trocar de tela (a limpeza dos plantões antigos de escala só pega os antigos)',
    'Tutorial e prints atualizados'
  ] },
  { v: '1.10.0', data: '31/12/2026', itens: [
    'Treino novo em Mais → 🎓 Tutorial: 👥 Dois empregos. Você cadastra o segundo emprego CLT, informa a escala dele, vê o app apontar os dias em conflito ⚠ e resolve um com uma troca',
    'Durante o tour e os treinos, os avisos de rodapé não aparecem mais por cima das explicações'
  ] },
  { v: '1.9.0', data: '31/12/2026', itens: [
    'Dois treinos novos em Mais → 🎓 Tutorial: ⚡ Treino rápido (1 minuto, só o lançamento de um plantão) e 🏥 Treino CLT (informar a escala do mês e lançar um plantão extra)',
    'O treino anterior virou o 🎮 Treino completo (lançar, receber e trocar)',
    'O fim do tour guiado agora oferece o treino rápido',
    'O guia com imagens explica os três treinos'
  ] },
  { v: '1.8.0', data: '31/12/2026', itens: [
    'Treino prático em Mais → 🎓 Tutorial: o app te guia passo a passo e você faz de verdade, tocando na tela (lançar um plantão, marcar que recebeu e registrar uma troca)',
    'O treino usa dados de exemplo: nada é salvo nem vai para a nuvem, e seus plantões voltam ao terminar ou ao tocar em Sair',
    'Cada passo só avança quando você faz o que foi pedido; toque fora da caixa não vale, e a caixa fica verde quando você acerta',
    'O fim do tour guiado oferece "Treinar agora"; o guia com imagens ganhou a parte do treino'
  ] },
  { v: '1.7.0', data: '31/12/2026', itens: [
    'Tutorial novo em Mais → 🎓 Tutorial: tour guiado na própria tela (caixa piscando, seta e explicação de cada função) e um guia completo com prints de todas as telas e a tabela de ícones',
    'No primeiro acesso, depois de cadastrar o local, o tour abre sozinho (dá para pular; ele fica em Mais → Tutorial)',
    'Tamanho da letra em Mais → 🔠: Normal, Médio ou Grande; o app inteiro cresce junto e se reorganiza, sem sobrepor (vale só neste aparelho)',
    'Início na ordem: onde você está hoje → calendário → escala do mês (CLT, trocas e conflitos) → resumo do mês → plantões do mês',
    'Os plantões CLT antigos lançados como "escala" (sem valor) foram removidos: os dias da escala vêm da escala do mês'
  ] },
  { v: '1.6.1', data: '31/12/2026', itens: [
    'A aba "Mês" passou a se chamar "Resumo" (📊): números do mês, atalhos e próximos recebimentos'
  ] },
  { v: '1.6.0', data: '31/12/2026', itens: [
    'Início mostra logo no topo ONDE você tem que estar hoje (local, turno, horário e se é agora) ou, se estiver de folga, qual é o próximo plantão',
    'O calendário, o resumo, os plantões do mês e o PDF passaram para o Início; a aba Mês ficou com os atalhos, os números do mês e os próximos recebimentos',
    'Local CLT não tem mais valor de plantão (o salário é fixo): o valor só é pedido ao lançar um plantão extra',
    'Botão +: quando há emprego CLT, abre um menu com Plantão homecare, Plantão extra (CLT), Troca de plantão e Escala do mês',
    'Visual padronizado: caixas de confirmação, listas de opção, calendário e relógio de escolha, "mudar pagamento" e o botão de arquivo seguem as cores e fontes do app',
    'Correção: ao digitar o valor e tocar logo em SALVAR, o toque não se perde mais (antes era preciso tocar duas vezes)'
  ] },
  { v: '1.5.2', data: '31/12/2026', itens: [
    'Saiu a tela "Como eu trabalho" do menu Mais: o tipo (Homecare ou CLT) é escolhido em cada local',
    'Correção: em aparelho novo, ao entrar na conta, o app agora sai do cadastro inicial e mostra o calendário com os locais que vieram da nuvem',
    'O resumo do PDF conta Diarista e, quando houver, Abertura, Intermediário e Fechamento'
  ] },
  { v: '1.5.1', data: '31/12/2026', itens: [
    'Local novo vem sem tipo marcado: é preciso escolher Homecare ou CLT antes de salvar (evita cadastrar homecare como CLT sem perceber)'
  ] },
  { v: '1.5.0', data: '31/12/2026', itens: [
    'Cada local ganhou um símbolo do baralho (♠ ♥ ♦ ♣ e os vazados): aparece no calendário junto do ☀️ 🌙 24h, para saber onde é cada plantão',
    'Novo turno 💼 Diarista (padrão 8h–17h) e, para clínicas, 🌅 Abertura, 🌤️ Intermediário e 🌇 Fechamento',
    'Cada local tem o horário de cada turno (entra e sai), e cada plantão pode ter o seu horário',
    'Escala de diarista para CLT: escolha os dias da semana (ex.: seg a sex); feriados nacionais ficam de folga e a escala continua sozinha nos meses seguintes',
    'Conflito de horário agora vale entre qualquer trabalho: CLT com homecare, homecare com homecare. Ao lançar, o app avisa se bate com a escala ou com outro plantão',
    'O antigo turno "Diária" passou a se chamar "Diarista"'
  ] },
  { v: '1.4.0', data: '31/12/2026', itens: [
    'Novas escalas: 24x48 (24 h de trabalho, 1 dia a cada 3) e 12x60 (12 h, 1 dia a cada 3), além da 12x36',
    'Dois empregos CLT: cadastre o segundo emprego em Mais → Escala e trocas, cada um com a sua escala e horário',
    'Conflito de horário: quando os dois empregos caem no mesmo horário, o dia fica vermelho com ⚠ no calendário e o app avisa que é preciso trocar ou pagar um dos plantões',
    'Ao preencher a escala, o app já mostra quais dias vão bater com o outro emprego',
    'Dia emendado: sair de um emprego e entrar no outro em seguida (ex.: dia num, noite no outro) aparece como aviso, com as horas seguidas',
    'A escala mostra em que dia cai o primeiro plantão do mês seguinte (31 de janeiro ímpar → 2 de fevereiro par)'
  ] },
  { v: '1.3.0', data: '31/12/2026', itens: [
    'Escala do mês (CLT): o app pergunta em que dia começa o seu plantão no mês (dia 1 = ímpares, dia 2 = pares, ou outro dia) e o turno com horário',
    'Os dias da escala ficam marcados no calendário e na semana; ao tocar no dia aparece onde você deve estar, o turno e o horário',
    'No mês seguinte o app já sugere o dia certo (mês de 31 dias inverte par/ímpar)',
    'Troca de plantão: com quem trocou, o dia que você deixa e o dia que faz no lugar (pode deixar "a combinar")',
    'Troca de data especial: pagar ou receber o dia especial com 2 ou 3 plantões, ou em dinheiro (o dinheiro recebido entra em "A receber")',
    'Nova tela Mais → Escala e trocas, com as pendências de cada colega (quem deve plantão a quem)',
    'O PDF do mês traz a escala e as trocas'
  ] },
  { v: '1.2.1', data: '31/12/2026', itens: [
    'Selo "24h" também no cadastro do local e com a escrita certa (minúsculo) nos botões do lançamento'
  ] },
  { v: '1.2.0', data: '31/12/2026', itens: [
    'Ao abrir pela primeira vez, o app vai direto para o cadastro do local de plantão (valores, quando paga e a forma de pagamento)',
    'O calendário agora é a tela inicial: toque no dia para lançar o plantão',
    'O lançamento começa pela pergunta "Qual plantão?" com botões grandes: ☀️ Dia, 🌙 Noite ou 24h; depois o local (se houver mais de um) e a confirmação do valor',
    'Ao tocar num dia que já tem plantão, eles aparecem no topo para conferir ou editar',
    'O plantão de 24 horas ganhou o selo "24h" no calendário, na semana e nas listas'
  ] },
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
