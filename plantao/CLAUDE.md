# Vigia Plantão — instruções para o Claude

Pasta `plantao/` do repositório `mpteixeirarj-glit.github.io` → https://mpteixeirarj-glit.github.io/plantao/
(criado em 30/12/2026). Leia também o `CLAUDE.md` da raiz (HUB central e regras do ecossistema) e o `README.md` daqui.

## Regra permanente: toda mudança vai para o "Sobre"
Vale para TODA alteração entregue, por menor que seja:
1. **Subir a versão** (semver: correção = patch, novidade = minor): `version.js` → `VP_VERSAO`.
2. Nova entrada **com data** NO TOPO de `VP_NOVIDADES` — um item por mudança visível, em linguagem simples
   (aparece em Mais → Sobre e versões e no topo do app).
3. `sw.js` → `VERSAO = 'vp-X.Y.Z'` igual à versão (senão o celular não baixa a versão nova).
4. Atualizar a "Versão atual" do README.

## Regras do projeto
- Mesma origem dos outros Vigias: só chaves `vp_` no localStorage, só caches `vp-`; nunca `localStorage.clear()`.
- Nuvem no projeto único `familia-vigia` (`nuvem.js` → `../firebase/nuvem-base.js`); login sempre pelo HUB
  (`/hub/?volta=/plantao/`). Regra do Firestore `match /plantao/{doc}` precisa estar publicada no Console.
- Valores brutos (decisão do dono). Regra de pagamento: a pessoa escolhe e define (não inventar padrão para Homecare).
- Homecare × CLT é por LOCAL e obrigatório em cada local novo (v1.5.1). Não existe mais tela de perfil (v1.5.2).
- Ponte com o Financeiro (v1.1.0): o Financeiro LÊ `usuarios/{uid}/plantao/dados`; o Plantão NUNCA escreve em
  `usuarios/{uid}/dados/principal`. Campos usados pelo Financeiro (contrato, ver README): `locais[].{id,nome}` e
  `plantoes[].{id,localId,data,valor,status,pagarEm,recebido}` e, desde a v1.13.0,
  `trocas[].{id,tipo,modo,com,sai,esp,valor,pagoEm}` — mudou algum → ajustar o Financeiro junto.
- Pagar plantão (v1.13.0): troca `tipo:'pago'` (colega faz o dia `sai[0]`, você paga `valor`) e dia especial `pagoCash`
  têm `pagarEm`, `forma` e, depois do "Paguei", `pagoEm`. Ficam em Receber → A pagar. O BRUTO não muda (valores
  brutos, decisão do dono): o resumo do mês/PDF mostra "Pago a colegas" e "Líquido" à parte, pelo mês do dia coberto.
  O Financeiro lança como despesa (consumo, cat. Plantão desde a v37.1) no mês do `pagoEm`, com `plantaoTrocaIds`.
- PDF: `relatorioMes()` no formato de `/pdf/relatorio.js`; `window.vigiaRelatorio` é usado pelo HUB.
- Tutorial (v1.7.0): tour em `app.js` (`PASSOS_TOUR`) e guia em `tutorial/` com prints gerados por
  `tutorial/ferramentas/gerar-prints.js`. Mudou tela, texto de botão ou seletor citado → atualizar o tour/guia e rodar
  o script de novo (só dados fictícios nos prints). Tamanho da letra: `vp_fonte` + `zoom` no body; testar tela nova em
  Médio e Grande (375 px) para não sobrepor.
- CLT (v1.11.0): valor SÓ no plantão extra (e no homecare). Plantão fixo CLT = `extra:false, fixo:true, valor:0`
  (no salário); a limpeza `limparEscalaAntiga` roda a cada tela e só pode apagar os antigos (sem `fixo`).
  Escala `fixos` (dias fixos da semana, turnos dia/noite/24h, trabalha nos feriados) renova sozinha como a diarista
  (`renovarDiaristas` vale para qualquer escala semanal; só a diarista folga no feriado: `folgaFeriado`).
- Plantão fixo semanal (v1.12.0): `F.repetir` = 'nao' | 'mes' | 'ano' (12 meses) e `F.dias` (dias da semana; o da data
  sempre entra, `diasRep`) → `datasRepetir`; cada dia é um
  plantão próprio com o mesmo `serie`. Excluir pergunta "só este / este e os próximos" (os já recebidos ficam).
- Treino prático (v1.8.0): durante o treino `TREINO` guarda os dados reais e `D` tem dados de exemplo. Toda função nova
  que grave no localStorage ou na nuvem deve sair cedo se `TREINO` estiver ligado (como `persistir`/`agendarEnvio`).
