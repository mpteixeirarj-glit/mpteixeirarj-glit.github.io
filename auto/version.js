/* Versão do Auto-Vigia — fonte única exibida no app (topo e Mais → Sobre).
 * A CADA atualização: suba AV_VERSAO aqui E a constante VERSAO em sw.js
 * (o navegador só detecta service worker novo se o sw.js mudar). */
self.AV_VERSAO = '1.11.1';
self.AV_NOVIDADES = [
  { v: '1.11.1', data: '30/11/2026', itens: [
    'Créditos em Mais → Sobre e versões: © 2026 Marcos Paulo R. Teixeira, feito com Claude (Anthropic)'
  ] },
  { v: '1.11.0', data: '28/11/2026', itens: [
    'Porta de entrada única: o botão ENTRAR leva ao login do HUB e volta sozinho para o Auto depois de entrar',
    'Sem login, o Auto continua funcionando com os dados deste aparelho'
  ] },
  { v: '1.10.1', data: '28/11/2026', itens: [
    'O Vigia Auto entra no Relatório do mês em PDF do HUB (todos os carros: km, manutenções e gasto do mês, lembretes)'
  ] },
  { v: '1.10.0', data: '28/11/2026', itens: [
    'Vindo do HUB, o topo já começa conectando à nuvem (não pisca mais o "ENTRAR")',
    'Transição suave ao trocar entre o HUB e os outros Vigias'
  ] },
  { v: '1.9.0', data: '28/11/2026', itens: [
    'Carro genérico com imagens novas (lateral, frente, traseira, 3/4, motor, roda e painel) para qualquer modelo',
    'Escolha a cor do seu carro em Veículo: as imagens do carro genérico ficam na cor escolhida',
    'Suzuki Grand Vitara e Peugeot 408 continuam com as imagens próprias'
  ] },
  { v: '1.8.0', data: '28/11/2026', itens: [
    'Mover manutenção para outro carro: botão "Mover" no Histórico (quando há mais de um carro), com "Desfazer"',
    'Ao mover, o app oferece atualizar a km do carro de destino e refaz o alerta de óleo com a recomendação dele'
  ] },
  { v: '1.7.0', data: '28/11/2026', itens: [
    'Vários carros: cadastre quantos quiser no botão "+ Carro"',
    'Troca rápida: a barra de carros no topo do Início, Histórico, Lembretes e Veículo; um toque muda tudo (imagens, km, histórico, lembretes e PDF)',
    'Os outros carros mostram ⚠ quando têm lembrete vencido',
    'Excluir um carro (em Veículo) apaga só as manutenções dele',
    'Backup e nuvem guardam todos os carros; suas manutenções atuais ficam no carro que você já tinha',
    'Carro de modelo sem imagens próprias usa o carrinho vermelho em pixel'
  ] },
  { v: '1.6.1', data: '28/11/2026', itens: [
    'Novo ícone: carrinho vermelho em pixel, numa rua à noite'
  ] },
  { v: '1.6.0', data: '28/11/2026', itens: [
    'Novo ícone: um carro genérico em pixel, no lugar da foto do Suzuki',
    'Recomendação do fabricante: em Veículo, cadastre a do manual do seu carro (o app já traz a do Suzuki Grand Vitara)',
    'Na primeira troca de óleo sem recomendação cadastrada, o app pergunta qual é o óleo recomendado pelo fabricante e registra'
  ] },
  { v: '1.5.0', data: '28/11/2026', itens: [
    'Imagens do seu carro: o app escolhe pelo modelo cadastrado (Suzuki Grand Vitara ou Peugeot 408), ou você escolhe em Veículo → Imagens do app',
    'Nova categoria "Interior e ar-condicionado", com a imagem de dentro do carro (filtro de cabine também mostra o painel)',
    'Óleo diferente do recomendado: o app pergunta se quer tornar o novo óleo o padrão do carro; se não, mantém a recomendação e deixa um alerta',
    'Especificações vêm da recomendação do fabricante de cada modelo, com "usar este" quando você mudou algo',
    'Correção: carros de outros modelos não recebem mais as especificações do Suzuki; quem recebeu vê um aviso para limpar'
  ] },
  { v: '1.4.0', data: '27/11/2026', itens: [
    'Login único da Família Vigia: entrar aqui ou no HUB vale para os dois',
    'Nuvem nova, compartilhada pelos três Vigias; seus dados vêm junto (do aparelho e da nuvem antiga)',
    'O login vale enquanto o app está aberto: ao fechar, pede para entrar de novo'
  ] },
  { v: '1.3.0', data: '27/11/2026', itens: [
    'Novo endereço: mpteixeirarj-glit.github.io/auto/ — o antigo (/AUTO-VIGIA-/) redireciona sozinho',
    'Seus veículos, manutenções e login continuam os mesmos (ficam guardados no aparelho e na nuvem)'
  ] },
  { v: '1.2.1', data: '27/11/2026', itens: [
    'Botão HUB leva ao novo HUB central do Vigia (mpteixeirarj-glit.github.io)'
  ] },
  { v: '1.2.0', data: '27/11/2026', itens: [
    'Novo nome: Vigia Auto (antes Auto-Vigia), no padrão dos outros apps Vigia',
    'Topo igual ao do Vigia Energy: olho piscando antes do nome "VIGIA AUTO"',
    'Nome atualizado no ícone da tela inicial, no Sobre, no PDF e no ecossistema',
    'Endereço do app não mudou: atalhos e instalações continuam funcionando'
  ] },
  { v: '1.1.0', data: '27/11/2026', itens: [
    'Login com Google (opcional): toque em 🔑 ENTRAR no topo ou em Mais → Conta e nuvem',
    'Dados sincronizados na nuvem: voltam se limpar o navegador ou trocar de celular',
    'Continua funcionando offline: grava no aparelho e envia quando a internet voltar',
    'Indicador ☁ no topo (sincronizado, pendente, offline, erro); toque para ver a conta',
    'Junta os dados de dois aparelhos sem perder nada; exclusões valem em todos',
    'Primeiro login envia o que já estava neste aparelho para a nuvem',
    'Troca de conta Google no mesmo aparelho não mistura os veículos',
    'Tela Conta e nuvem: nome, e-mail, sincronizar agora e sair'
  ] },
  { v: '1.0.0', data: '26/11/2026', itens: [
    'Correção: salvar uma manutenção nova falhava sempre (só a edição funcionava)',
    'Correção: app instalável e offline de verdade (faltava o manifest; o service worker nunca ativava)',
    'Correção: o Auto-Vigia não apaga mais o cache dos outros Vigias no mesmo endereço',
    'Atualização automática: versão nova é baixada quando há internet, sem ficar preso na antiga',
    'Lembretes consideram só o registro mais recente de cada item (um serviço refeito não fica "vencido" para sempre)',
    'Campo "Item" (ex.: filtro de ar × filtro de óleo) para separar lembretes da mesma categoria',
    'Ordem de urgência real: vencidas primeiro, depois o que falta menos (dias ou km)',
    'Validações: data futura, próxima km menor que a atual, próxima data antes do serviço',
    'Km do veículo sobe sozinha ao registrar manutenção com km maior',
    'Campo de custo (R$) com total no histórico, no resumo do ano e no PDF',
    'Nova categoria "Fluido de freio"; dica do arrefecimento não mostra mais dado do freio',
    'Dicas de cada categoria vêm das especificações do seu veículo (editáveis)',
    'Backup: restauração atômica e validada; lembrete para fazer backup a cada 30 dias',
    'Pedido de armazenamento persistente para o navegador não apagar os dados',
    '"Dados de exemplo" removido (sobrescrevia o seu veículo)',
    'Confirmações e avisos dentro do app; erros de gravação agora aparecem na tela',
    'PDF completo (oficina, custo, observações, quebra de linha) e funciona offline',
    'Imagens com fundo transparente e 4× mais leves',
    'Texto legível (fonte pixel só nos títulos) e zoom liberado',
    'Fonte Vigia Pixel: maiúsculas acentuadas corretas (antes "INíCIO", "HISTóRICO")',
    'Botão HUB no topo para voltar à escolha dos apps Vigia',
    'Versão instalada no topo e histórico de versões em Mais → Sobre'
  ] },
  { v: '0.4.0', data: '26/11/2026', itens: [
    'Visual pixel art no padrão Vigia Energy (tema escuro, ciano e amarelo)',
    'Ilustrações pixel art do Grand Vitara por categoria de manutenção',
    'Relógio em tempo real no topo',
    'Tela Sobre com o ecossistema Vigia'
  ] },
  { v: '0.3.0', data: '11/11/2026', itens: [
    'Primeira versão: cadastro do veículo com especificações técnicas',
    'Manutenções por categoria, com detalhes do óleo (marca, viscosidade, tipo, API, ACEA)',
    'Histórico com filtros por categoria, marca do óleo e viscosidade',
    'Lembretes por data e por quilometragem',
    'Backup em arquivo JSON e exportação em PDF'
  ] }
];
