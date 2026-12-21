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
- **Escopo desde a v2.18.0 (pedido do dono, 21/12/2026): só controle de consumo pelo medidor** (leituras, ciclos,
  consumo por dia, conta estimada). Saíram a aba Aparelhos, o registro de uso, "Uso hoje" e Vilões.
  `D.aparelhos` e `D.usos` continuam no formato de dados, na sincronização e no backup (registros antigos
  guardados, sem tela e fora dos cálculos) — não apagar essas coleções sem pedido explícito.
