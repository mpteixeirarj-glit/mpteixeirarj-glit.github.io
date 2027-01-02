# Vigia (raiz) — HUB central e página de apresentação — instruções para o Claude

Endereço: https://mpteixeirarj-glit.github.io/ (repositório de usuário do GitHub Pages: publica o `main`).

- `/` → página de apresentação (o que é cada Vigia). `/hub/` → HUB de escolha.
- O app instalável é UM só, "Vigia": `manifest.json` com `start_url: /hub/` e `scope: /`.
- Lista dos apps (nome, endereço, ícone, recursos): `apps.js` — fonte única para HUB e apresentação.

## Regra permanente: toda mudança vai para o "Sobre"
Pedido do dono do projeto (27/11/2026). Vale para TODA alteração entregue:
1. Subir a versão (semver: correção = patch, novidade = minor): `version.js` → `HUB_VERSAO`.
2. Nova entrada NO TOPO de `HUB_NOVIDADES` (com data, um item por mudança visível, linguagem simples).
   Aparece no HUB → "Novidades e versões".
3. `sw.js` → `VERSAO = 'hub-X.Y.Z'` igual à versão (senão o celular não baixa a versão nova).
4. Atualizar a "Versão atual" do README.

## Regras do ecossistema
- Mesma origem dos outros Vigias. Este site só usa chaves `hub_` no localStorage e caches `hub-`.
  Nunca `localStorage.clear()`, nunca apagar caches de outro prefixo (`ve-`, `vigia-v`, `av-`, `vp-`).
- O service worker tem escopo `/` e por isso "enxerga" os outros apps: ele SÓ responde pelos
  arquivos deste site (função `proprio()` em `sw.js`). Arquivo novo na raiz → incluir lá e em `ARQUIVOS`.
- Pastas `/vigia/`, `/Vigia-energy-/` e `/AUTO-VIGIA-/` NÃO podem ser criadas aqui: são os
  repositórios de cada app e têm prioridade sobre pastas com o mesmo nome.

## Onde fica cada app
- `energy/` (login em `/energy/`, app em `/energy/app/`), `financeiro/`, `auto/`, `plantao/` (desde 30/12/2026): cada pasta tem o próprio
  `CLAUDE.md`, versão, histórico no "Sobre" e service worker. Siga as regras da pasta ao mexer nela.
- O bot do WhatsApp do Financeiro NÃO está aqui: continua no repositório `vigia` (Railway publica de lá).

## Login e nuvem únicos (Fase 3)
- Projeto Firebase `familia-vigia`: `firebase/config.js` (config + `NOME_APP`), `firebase/nuvem-base.js`
  (login/banco compartilhados), `firebase/firestore.rules` (regras — publicar no Console a cada mudança),
  `firebase/LEIA-ME.md` (caminhos de cada app e passo a passo do Console).
- Sessão: `browserSessionPersistence` em TODAS as páginas (decisão do dono: fechou o app, pede login).
  Nunca usar `getAuth()` puro para esse projeto — o SDK passaria a sessão para o armazenamento permanente.
- Os service workers dos apps guardam `/firebase/*.js` em cache: mudou o módulo → subir a versão dos apps
  que o usam (e a do HUB).
- Migrados: Auto (v1.4.0), Energy (v2.14.0), Financeiro (v32.0). Desde o HUB v1.3.0 o login é a porta de
  entrada (com internet, os cards só aparecem depois de entrar; sem internet ficam livres).
- Projetos antigos (`auto-vigia`, `vigia-energy`, `vigia-56137`): só leitura na migração (`nuvem-antiga.js`
  de cada app). Manter por 30–60 dias como backup; depois, apagar esses arquivos e desligar os projetos.

## Porta de entrada única (HUB 1.8.0)
- Sem login e com internet, os apps mandam para `/hub/?volta=<app>`; depois de um login feito AGORA (tela de
  LOAD), o HUB abre o app de volta. Nunca redirecionar automaticamente quem já chegou logado (evita loop).
- Sem internet, cada app mantém a própria entrada de reserva (Financeiro: continuar offline; Energy: senha
  guardada / continuar sem internet; Auto: funciona sem login).

## Relatório do mês em PDF (HUB 1.6.0)
- `pdf/relatorio.js` (VigiaPDF) desenha capa + uma parte por app; jsPDF em `vendor/`.
- Cada app expõe `window.vigiaRelatorio()` com a PRÓPRIA lógica (números iguais aos da tela). O HUB abre o
  app num iframe escondido (`?relatorio=1`), espera ficar pronto (Financeiro: `vigiaFinPronto`) e pede.
  Mudou o formato de dados de um app → ajuste o `vigiaRelatorio` dele, não o HUB.
- HUB = só o mês atual, menos o Energy, que sai pelo CICLO da conta de luz (Energy 2.28); a capa usa o mês (`opts.periodo`); outros meses, dentro de cada app. Financeiro só entra se marcado (aviso de privacidade).

## Plano (combinado com o dono em 27/11/2026)
- Fase 1 (feita, v1.0.0): apresentação + HUB + app único.
- Fase 2 (feita, v1.1.0): trazer os apps (com histórico git) para `/energy/`, `/financeiro/`, `/auto/`; endereços antigos
  redirecionam; trocar as `url` em `apps.js`. O bot do WhatsApp continua no repositório `vigia`.
- Fase 3: Firebase único + login único no HUB; migração app a app (Auto → Energy → Financeiro),
  subindo a cópia local de cada app; projetos antigos guardados como backup por 30–60 dias.

### Bot do WhatsApp — adiado (decisão do dono, 27/11/2026)
O bot não está em uso. A Fase 3 NÃO migra o bot, mas deixa tudo pronto para ele no Firebase novo:
- mesmos caminhos que o app Financeiro já usa: `whatsapp_usuarios/{numero}`, `vinculos_pendentes/{codigo}`,
  `assinaturas/{uid}`, `usuarios/{uid}/config/notificacoes`, `usuarios/{uid}/alertas/{id}`;
- regras do Firestore já escritas para essas coleções (assinatura só leitura pelo cliente; vínculo pendente
  só `create`; ver `financeiro/docs/REFERENCIA.md`, seção 2);
- a tela de WhatsApp do Financeiro continua funcionando ("disponível no plano pago" enquanto não houver bot).
Quando for religar: chave de serviço do projeto novo no Railway (repositório `vigia`, pasta `bot/`) e
recriar o vínculo do número (o uid muda no projeto novo).
