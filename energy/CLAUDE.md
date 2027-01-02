# Vigia Energy — instruções para o Claude

**Onde mora (desde a Fase 2, 27/11/2026):** pasta `energy/` do repositório `mpteixeirarj-glit.github.io`
→ https://mpteixeirarj-glit.github.io/energy/. O repositório antigo (`Vigia-energy-`) só redireciona para cá.
Leia também o `CLAUDE.md` da raiz (HUB central e regras do ecossistema).

## Regra permanente: toda mudança vai para o "Sobre"

Pedido do dono do projeto (27/11/2026). Vale para TODA alteração entregue, por menor que seja
(funcionalidade, correção, texto, visual):

1. **Subir a versão** do app (semver: correção = patch, novidade = minor).
2. **Registrar e resumir a mudança no histórico de versões**, que aparece na aba/tela **Sobre**
   do app — em linguagem simples, um item por mudança visível para quem usa.
3. Manter a versão do service worker igual à do app (senão o celular não baixa a versão nova).
4. Atualizar a "Versão atual" do README.

Não entregar commit que mude o app sem a entrada correspondente no Sobre.

### Onde fica, neste repositório
- Versão e histórico: `version.js` → `VE_VERSAO` e nova entrada no topo de `VE_NOVIDADES`
  (aparece em Config → ℹ️ Sobre e no topo do app).
- Service worker: `sw.js` → `VERSAO = 've-X.Y.Z'`.

## Outras regras do projeto
- Mesma origem dos outros Vigias (`mpteixeirarj-glit.github.io`): só chaves `ve_` no localStorage,
  só caches `ve-`; nunca `localStorage.clear()`.
- Dados de cada conta em `ve_data_<uid local>` (uid local = hash do E-MAIL, não o uid do Firebase).
- Nuvem no projeto ÚNICO `familia-vigia` desde a v2.14.0 (`nuvem.js` → `/firebase/nuvem-base.js`, login
  compartilhado com o HUB). `nuvem-antiga.js` (projeto `vigia-energy`) só é lido UMA vez por conta, na
  migração (`trazerDaNuvemAntiga` em app/app.js, marca `ve_migrado_familia_<uid>`).
- Sessão do Energy em sessionStorage (`ve_session`): acaba ao fechar o app. `ve_ultima_conta` guarda o
  e-mail para "Continuar sem internet" e para oferecer levar os dados se o login trouxer outro e-mail.
- Não alterar os repositórios do Vigia Financeiro (`vigia`) sem pedido explícito.
- Histórico de escopo: a v2.18.0 tirou aparelhos/usos (pedido de 21/12/2026) e a v2.20.0 os trouxe de volta
  (pedido de 23/12/2026), mantendo o consumo por dia do medidor e a bandeira de cada mês. Lição: ao tirar um
  recurso, esconder a tela e manter os dados (`D.aparelhos`/`D.usos`) — foi isso que permitiu voltar sem perda.
  Não apagar coleções de dados sem pedido explícito.
- Conta da distribuidora (v2.25): cálculo em CASCATA igual à NF3e da Light — base PIS/COFINS = líquido ÷ (1−PIS−COFINS),
  total = base ÷ (1−ICMS); confere no centavo com a conta de dez/2026 (782 kWh → R$ 1.057,90). COSIP padrão = valor
  fixo da conta (`cosip.modo:'fixo'`). "Chegou a conta de luz" (aba Medidor) guarda as contas em `tarifaCfg.contas`
  (sincroniza junto com a tarifa) e marca as leituras da conta com `conta:true`.
- Ciclos (v2.26): o ciclo atual = da ÚLTIMA leitura com `inicioCiclo` até agora, comparando pelo instante (`tms()`),
  nunca pelo texto da data. Próxima leitura da distribuidora em `tarifaCfg.proxLeitura = { medidorId: 'AAAA-MM-DD' }`
  (viaja com a tarifa). Leitura lançada nesse dia ou depois passa pelo quadro "FIM DO CICLO" (`abrirFimCiclo`):
  SIM → cria a leitura da conta (`leituraDaConta`, encaixada entre as suas) e pede a data seguinte; AINDA NÃO → nova data
  obrigatória depois do dia da leitura; sem número → a própria leitura vira início de ciclo. A data "vence" sozinha
  quando há marca de ciclo a partir de 10 dias antes dela (`proxFechada`). Ciclo recém-aberto (< meio dia de dados):
  projeção no ritmo dos últimos 30 dias (`TAR.base = '30d'`), nunca no histórico inteiro com ciclo marcado.
  Resumo do Período (v2.27, pedido do dono): só 3 atalhos — Ciclo atual (sempre o ativo ao abrir a aba), Ciclo 30 dias
  (anterior) e Ciclo 60 dias (retrasado) — por CICLO (`ciclosDe`/`infoCiclo`, os mesmos números da lista de Ciclos),
  nunca por mês ou dias do calendário. Excluir leitura com marca de ciclo: passa a marca (`herdeiraDoCiclo`) ou avisa.
  PDF do HUB (v2.28): `vigiaRelatorio` também é por ciclo (conta atual + anterior); só sem marca cai no mês, com aviso.
  Medidor sem marca acompanha o ciclo dos outros (`cicloDe`); só sem marca nenhuma vale o histórico inteiro.
  Campo novo dentro de `tarifaCfg` que seja dado da pessoa (contas, bandeiraMes, proxLeitura): preservar no
  "Restaurar valores Light" (`t-restaurar`).
