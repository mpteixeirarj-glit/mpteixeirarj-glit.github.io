# Vigia Auto (antigo Auto-Vigia) — instruções para o Claude

**Onde mora (desde a Fase 2, 27/11/2026):** pasta `auto/` do repositório `mpteixeirarj-glit.github.io`
→ https://mpteixeirarj-glit.github.io/auto/. O repositório antigo (`AUTO-VIGIA-`) só redireciona para cá.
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
- Versão e histórico: `version.js` → `AV_VERSAO` e nova entrada (com data) no topo de `AV_NOVIDADES`
  (aparece em Mais → Sobre e versões e no topo do app).
- Service worker: `sw.js` → `VERSAO = 'av-X.Y.Z'`.

## Outras regras do projeto
- Mesma origem dos outros Vigias (`mpteixeirarj-glit.github.io`): só chaves `av_` no localStorage,
  só caches `av-`; nunca `localStorage.clear()`.
- Dados no IndexedDB `AutoVigiaDB`; nuvem opcional no projeto ÚNICO `familia-vigia` desde a v1.4.0
  (`nuvem.js` usa `../firebase/nuvem-base.js`: login compartilhado com o HUB). `nuvem-antiga.js` (projeto
  `auto-vigia`) só é lido UMA vez, na migração (`trazerDaNuvemAntiga`); não grava mais lá.
- Vários carros desde a v1.7.0 (ver README → "Vários carros"): telas usam `manutDoCarro()`, nunca
  `getMaintenances()` (que traz os de todos os carros). Carro antigo = gid "v1" fixo.
- Mesmo e-mail com outro uid após a mudança de projeto NÃO é troca de conta (`conferirTrocaDeConta`):
  nunca apagar os dados do aparelho nesse caso.
- Visual igual ao Vigia Energy (olho piscando + "VIGIA AUTO" no topo). Ícone: carrinho vermelho genérico em pixel (v1.6.1; arte enviada pelo dono).
- Recomendação do fabricante embutida (`MODELOS`): SÓ Suzuki Grand Vitara (decisão do dono, 28/11/2026).
  Peugeot 408 2.0 Flex: vazia até o dono enviar os dados oficiais — não preencher com dados de lojas/kits.
