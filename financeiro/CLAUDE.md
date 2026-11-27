# Vigia Financeiro — instruções para o Claude

**Onde mora (desde a v31.0):** pasta `financeiro/` do repositório `mpteixeirarj-glit.github.io`
→ https://mpteixeirarj-glit.github.io/financeiro/. O repositório `vigia` agora só redireciona
`/vigia/` para cá e **continua sendo o dono do bot do WhatsApp** (`bot/`, publicado pelo Railway
a partir de lá). Mudança no bot → repositório `vigia`; mudança no app → aqui.

Leia também `docs/REFERENCIA.md`, em especial a seção **2. Regras da casa** (armadilhas que já
custaram bug nesta base: `dados/principal` gravado inteiro, assinatura só pelo bot, etc.).

## Regra permanente: toda mudança vai para o "Sobre"

Pedido do dono do projeto (27/11/2026). Vale para TODA alteração entregue, por menor que seja
(funcionalidade, correção, texto, visual):

1. **Subir a versão** do app, no formato deste projeto `UNIDADE.DÉCIMO`:
   - mudança pequena (ajuste, correção, texto) → sobe o décimo: 29.0 → 29.1
   - mudança grande (recurso novo, tela nova) → sobe a unidade: 29.1 → 30.0
2. **Registrar e resumir a mudança no histórico de versões** — nova entrada NO TOPO do array
   `NOVIDADES` (logo abaixo de `var VERSAO` em `index.html`), com data e um item por mudança
   que quem usa consegue perceber, em linguagem simples. Aparece em
   **Configurações → Aplicativo → 📋 Novidades e versões**.
3. **Manter o cache do service worker igual à versão**: `sw.js` → `const CACHE = 'vigia-vX.Y'`.
   Se ficar diferente, o celular continua preso na versão velha.

Não entregar commit que mude o app sem a entrada correspondente em `NOVIDADES`.
O histórico até a v28.2 foi reconstruído do `git log` em 27/11/2026 (até a v27 o número
existia só no cache: vigia-v2 … vigia-v27).

## Outras regras do ecossistema
- Mesma origem dos outros Vigias (`mpteixeirarj-glit.github.io`: Energy em `/energy/`, Auto em `/auto/`,
  HUB em `/hub/`). Chaves do localStorage deste app: prefixo `vigia_`.
  Nunca usar `localStorage.clear()`.
- O `sw.js` só apaga caches com prefixo `vigia-v` (corrigido na v29.1): os do Energy (`ve-*`)
  e do Auto (`av-*`) ficam no mesmo Cache Storage e não podem ser apagados por este app.
- Projeto Firebase: o ÚNICO da Família Vigia, `familia-vigia`, desde a v32.0 (login compartilhado com o
  HUB via `/firebase/nuvem-base.js`; regras em `/firebase/firestore.rules` — o `firestore.rules` desta pasta
  é do projeto antigo `vigia-56137`). Caminhos no banco iguais aos de antes.
- Dados locais em `vigia_v3_<uid DO FIREBASE>`: o uid mudou no projeto novo. A migração
  (`oferecerMigracao`, tela `ovMigra`) acontece quando a conta nova está vazia na nuvem e o aparelho já
  usou o Financeiro (`vigia_uid_antigo`, anotado ANTES do login). `nuvem-antiga.js` lê o projeto antigo
  com login em memória, sem gravar nada lá.
- Login único ⇒ "Sair" e a expiração de 15 min saem de TODOS os Vigias.
