# Vigia Plantão

Versão atual: **1.12.0** (Mais → Sobre e versões).

**Cada plantão no lugar, cada real no dia certo.**

App da Família Vigia para quem dá plantão: lança os plantões de dia, de noite, de 24 h e as diárias,
mostra a semana (domingo a sábado) e o mês, e controla quanto cada local paga, quando e como.
Endereço: https://mpteixeirarj-glit.github.io/plantao/ (aberto pelo HUB).

```
index.html      Estrutura da página (topo com o olho, navegação, folha de lançamento, modal)
app.js          Todo o app (dados, telas, regras de pagamento, nuvem)
styles.css      Visual da família Vigia (base do Vigia Auto) + telas do Plantão
version.js      VP_VERSAO + histórico (Mais → Sobre e versões)
sw.js           Service worker (escopo /plantao/, caches "vp-*")
nuvem.js        Nuvem no projeto único familia-vigia: usuarios/{uid}/plantao/dados
manifest.json   Ícones e nome (o app instalado da família é o "Vigia", que abre no HUB)
```

## Como funciona
- **Primeira abertura (v1.2.0):** direto no cadastro do local (tipo Homecare/CLT, valores, regra e forma de
  pagamento); depois, a tela inicial é o calendário. Tocar no dia abre o lançamento em passos:
  turno (☀️ Dia / 🌙 Noite / 24h, e Diária se algum local tiver) → local (pula se só houver um) → valor e pagamento.
- **Escala CLT (v1.3.0):** `escalas[]` = `{id, localId, mes 'AAAA-MM', inicio, turno, hIni, hFim, semEscala}` — plantão em
  dia sim, dia não a partir de `inicio` (paridade). Perguntada todo mês (no Início, para cada local CLT; a partir do dia 20
  também o mês seguinte), com sugestão que continua a alternância. Dias da escala são PREVISTOS: não viram plantão lançado.
- **Tipos de escala (v1.4.0):** `escalas[].tipo` = `12x36` (ciclo 2), `24x48` (ciclo 3, turno h24) ou `12x60` (ciclo 3);
  sem `tipo` = 12x36. O local guarda o último tipo em `locais[].escalaTipo`.
- **Dois empregos (v1.4.0):** cada local CLT tem a própria escala. `compromissos(k)` junta escala, dias cobertos por troca
  e plantões lançados (com o que vem da noite anterior) em minutos; sobreposição = CONFLITO (vermelho, ⚠), encostado =
  dia EMENDADO (aviso). Dia que a pessoa deixa por troca (`sai`) não conta. Mesmo local não conflita consigo.
- **v1.5.0:** turnos `dia noite h24 diaria(Diarista) ab in fe` (`ORDEM_T`); horário padrão `HORA_PADRAO`, por local
  `locais[].horas[turno] = [ini, fim]` (só o que difere do padrão) e por plantão `plantoes[].hIni/hFim`.
  `locais[].naipe` (♠♥♦♣♤♡♢♧; sem escolha = por ordem de cadastro). Escala `diarista` (semanal, `dows`, sem feriados
  nacionais) se renova sozinha (`renovarDiaristas`, `auto: true`). Conflitos valem entre quaisquer locais.
- **Trocas (v1.3.0):** `trocas[]` = `{id, localId, com, tipo 'simples'|'especial', modo, esp, sai[], entra[], qtd, valor,
  turno, plantaoId, obs}`. `sai` = dias que a pessoa deixa de fazer; `entra` = dias que faz no lugar. Data especial:
  `pagoPlantoes`/`receboPlantoes` (N plantões; datas podem ficar a combinar → pendência), `pagoCash` (anotação) e
  `receboCash` (gera um plantão com valor e `trocaId` → A receber e Financeiro). Tela Mais → Escala e trocas.
- **v1.6.0:** Início = cartão "onde você tem que estar" (`cardOndeIr`, a partir de `itensDoDia`) + calendário e mês
  (`conteudoMes`); aba Resumo (era "Mês"; tela interna `mes`) = saudação, atalhos, números do mês e próximos recebimentos. Local CLT sem `valores`
  (salário fixo): todo lançamento num local CLT é plantão EXTRA com valor obrigatório, sugerido pelo último extra
  (`ultimoExtra`); plantões antigos com `extra: false` continuam como "escala (no salário)". Botão + com menu
  (homecare / extra CLT / troca / escala) quando há local CLT (`F.soTipo` filtra os locais).
- **Tipo por local:** desde a v1.5.1 o local novo NÃO vem com tipo marcado: a pessoa escolhe Homecare ou CLT em cada um
  (exceção: "+ outro emprego (CLT)" já abre como CLT). Os padrões de pagamento mudam com o tipo. A tela de perfil saiu na
  v1.5.2; `cfg.perfil` ficou nos dados antigos só por compatibilidade (não é lido).
- **Local:** nome, tipo (Homecare / CLT), valor do plantão de dia, noite, 24 h e da diária, regra de
  pagamento (escolhida pela pessoa) e forma (Pix, transferência, depósito, dinheiro, contracheque, outro).
- **Regras de pagamento:** no dia; N dias depois; toda semana num dia fixo; dia fixo do mês seguinte;
  dia fixo do mesmo mês; fechamento mensal (fecha no dia F, paga no dia P do mês seguinte); N-ésimo dia
  útil do mês seguinte (segunda a sexta, sem feriados). Mudar a regra recalcula os plantões ainda não recebidos.
- **CLT:** ao lançar, "Escala" (já no salário, valor zero) ou "Extra" (pago à parte).
- **Plantão noturno** conta no dia em que começou.
- **A receber:** plantões feitos (até hoje), sem "Recebi", agrupados por data de pagamento + local + forma.
  "Recebi" aceita valor diferente (glosa, desconto): reparte na proporção de cada plantão.
- Valores **brutos** (decisão do dono, 30/12/2026).

## v1.7.0 — tutorial, tamanho da letra e Início reorganizado
- **Início** nesta ordem: onde você está hoje → calendário → escala do mês (`cardEscalaMes`: escala de cada emprego CLT,
  trocas e conflitos; some se não houver CLT nem trocas) → resumo do mês → plantões do mês → PDF.
- **Plantões CLT antigos "de escala"** (local CLT, valor 0, não extra, sem recebido/troca) são apagados ao abrir
  (`limparEscalaAntiga`), com lápide em `apagados` para sumirem também da nuvem e dos outros aparelhos.
- **Tamanho da letra** (Mais → 🔠): `vp_fonte` = n | m | g, só neste aparelho. Classe `fonte-m`/`fonte-g` no `<html>`
  (posta já no `<head>` para não piscar) e `zoom` 1,15 / 1,3 no `body`: tudo cresce e se reorganiza. Com letra maior o
  relógio do topo fica sem ano e sem segundos.
- **Tour guiado** (`PASSOS_TOUR` em `app.js`, seletores CSS dos alvos): caixa piscando, seta e balão com Pular/‹/Próximo.
  Fica no `<html>` (fora do `body`) para não sofrer o zoom duas vezes. Abre sozinho depois do 1º local de quem é novo
  (`vp_tour`); quem já usava recebe só um aviso. Mais → 🎓 Tutorial reabre o tour ou o guia.
- **Guia com prints** em `tutorial/`: `index.html` (texto), `img/*.webp` e `marcas.js` (posição de cada função, em %).
  Prints e marcas são gerados por `tutorial/ferramentas/gerar-prints.js` (Playwright, dados fictícios, Firebase simulado
  em `ferramentas/mock/`). **Mudou uma tela → rode de novo** (`node plantao/tutorial/ferramentas/gerar-prints.js` na raiz)
  e confira o guia; se um seletor mudar, o script avisa "(sem X em tela)".

## v1.8.0 – v1.10.0 — treinos práticos
- Quatro treinos (`data-tour` = `treino-rapido` | `treino` | `treino-clt` | `treino-dois`; `passosTreino(modo)` e `dadosTreino(modo)`):
  rápido (só o lançamento), completo (lançar + receber + troca) e CLT (escala do mês + extra; começa sem escala para o
  Início perguntar) e dois empregos (cadastra o 2º CLT com a mesma alternância do hospital → conflitos → troca;
  `s` pode ser função que devolve o elemento, ex.: o 1º dia com ⚠). `espera: 'toque'` = avança quando a pessoa toca no alvo (para botões que já vêm marcados).
- Mais → 🎓 Tutorial → 🎮 Treino prático (`passosTreino()` em `app.js`): mesmo motor do tour, mas o passo com `espera`
  só avança quando a pessoa faz a ação (o app é vigiado a cada 150 ms); `botao` libera o PRÓXIMO; `livre` = área onde
  também pode tocar; `volta` = desfez (ex.: cancelou o "Recebi") → volta um passo. Toques fora da caixa são barrados
  (captura de click/pointerdown/touchstart).
- **Sandbox:** `TREINO = { D: dados de verdade }` e `D = dadosTreino()` (exemplo). Com `TREINO` ligado, `persistir`,
  `agendarEnvio`, `puxar`, `empurrar` e o evento `storage` não fazem nada; `fimTour` devolve o `D` original. Fechou o app
  no meio → nada foi gravado. Novos caminhos de gravação/sincronização precisam respeitar `TREINO`.

## Dados
localStorage `vp_dados` (e `vp_sync` para a nuvem). Formato no topo de `app.js`.
Nuvem: mescla item a item pelo id (vence o `mod` maior); exclusões viajam como lápides (`apagados`).
Regra do Firestore: `match /plantao/{doc}` em `../firebase/firestore.rules` — **publicar no Console**.

## Ligação com o Vigia Financeiro (v1.1.0 / Financeiro v36.0)
O Financeiro LÊ `usuarios/{uid}/plantao/dados` (só leitura) e oferece lançar como receita os plantões com
`recebido` — um lançamento por data de recebimento + local, no mês do recebimento, com `plantaoIds` para não
duplicar. O Plantão NUNCA escreve em `dados/principal` (o Financeiro grava aquele documento inteiro).
**Contrato:** o Financeiro usa `locais[].{id,nome}` e `plantoes[].{id,localId,data,valor,status,pagarEm,recebido:{data,valor}}`.
Mudou algum desses campos → ajuste `plantaoPendentes`/`renderPontePlantao` no `financeiro/index.html`.

## PDF
`relatorioMes('AAAA-MM')` monta o relatório no formato de `/pdf/relatorio.js` (o mesmo do HUB).
`window.vigiaRelatorio()` = mês atual, chamado pelo HUB (iframe `/plantao/?relatorio=1`).
