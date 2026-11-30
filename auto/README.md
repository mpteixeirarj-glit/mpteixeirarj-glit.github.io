# Vigia Auto 🚗 (antigo Auto-Vigia)

Versão atual: **1.11.1** (exibida no app: topo e Mais → Sobre e versões).

PWA offline-first de controle de manutenção veicular. HTML/CSS/JS puro, sem frameworks.
Login opcional com Google e sincronização na nuvem (Firebase, projeto `auto-vigia`) desde a v1.1.
Faz parte do ecossistema Vigia — o botão **HUB** no topo volta para a escolha dos apps
(https://mpteixeirarj-glit.github.io/hub/).

## Estrutura

```
index.html        Topo (HUB, versão, relógio), navegação, modal e toast
styles.css        Mesmo sistema visual do Vigia Energy (fonte pixel só nos títulos)
app.js            Telas, IndexedDB, lembretes, backup, PDF
version.js        Versão do app + histórico de novidades (fonte única)
nuvem.js          Firebase (Google + Firestore), carregado sob demanda — sem rede o app segue local
sw.js             Service worker (cache "av-*"; navegação network-first)
manifest.json     Manifest PWA
img/*.webp        Ilustrações com fundo transparente
fonts/            Vigia Pixel (Press Start 2P com maiúsculas acentuadas corrigidas; OFL) — funciona offline
vendor/           jsPDF 2.5.1 local (MIT) — PDF funciona offline
icon-*.png        Ícones do app
```

## Publicar uma versão nova

1. Suba `AV_VERSAO` e adicione a entrada em `AV_NOVIDADES` (`version.js`).
2. Suba `VERSAO` em `sw.js` para o mesmo número (`av-X.Y.Z`). Sem isso o celular não baixa a versão nova.
3. Arquivo novo que precisa funcionar offline → incluir em `ARQUIVOS` no `sw.js`.

## Regras importantes

- **Mesma origem dos outros Vigias** (`mpteixeirarj-glit.github.io`): o service worker só apaga caches
  com prefixo `av-`, e o app só usa chaves `av_` no localStorage. Nunca usar `localStorage.clear()`
  nem apagar caches de outros prefixos.
- **Lembretes**: só o registro mais recente de cada *categoria + item* gera lembrete.
  Aviso com 30 dias ou 2.000 km de antecedência.

## Nuvem (Firebase `familia-vigia`, projeto único dos três Vigias — desde a v1.4.0)

> Login único com o HUB (`../firebase/nuvem-base.js`), sessão que acaba ao fechar o app.
> Regras em `../firebase/firestore.rules`. Na primeira conexão o app lê uma última vez a nuvem antiga
> (`nuvem-antiga.js`, projeto `auto-vigia`) e junta com o aparelho. O texto abaixo descreve o formato,
> que não mudou; a seção de regras vale só para o projeto antigo.

## Nuvem antiga (Firebase `auto-vigia`, até a v1.3.0)

- Login **opcional** com Google (popup). Sem login ou sem rede, tudo funciona só no aparelho.
- Documento `usuarios/{uid}/autovigia/dados` com `{ vehicle, maintenances, apagados }` em JSON.
- Mescla por manutenção usando `gid` (id global); vence `atualizadoEm` mais recente; exclusões viram
  lápides em `apagados`. Veículo: vence o `atualizadoEm` mais recente.
- Estado da sincronização em `localStorage['av_sync']`.
- **Regras do Firestore** (Console → Firestore → Regras) — obrigatórias:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /usuarios/{uid}/autovigia/{doc} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

## Modelo de dados (IndexedDB `AutoVigiaDB` v1)

```
vehicle:      { id: 1, marca, modelo, ano, motorizacao, transmissao, quilometragemAtual, observacoes,
                specs: { oil, transmission, tires, fuel, brake, pads, cooling, battery, filters, wipers } }
maintenances: { id (auto), gid (id global p/ nuvem), categoria, item, data, quilometragem, oficina, custo, observacoes,
                proximaData, proximaQuilometragem, oil?: { marca, viscosidade, tipo, classificacaoAPI, classificacaoACEA },
                criadoEm, atualizadoEm }
```

Backup: arquivo JSON `{ app, version: 2, appVersion, exportedAt, vehicle, maintenances }`.
Backups da versão antiga (`version: "1.0"`) também são aceitos.

## Modelos, imagens e recomendação do fabricante (v1.5.0)

`MODELOS` em `app.js`: para cada modelo, as ilustrações (`img/`) e a recomendação do fabricante.
O modelo vem da marca/modelo cadastrados ou da escolha em Veículo → Imagens do app.

- **Suzuki Grand Vitara** (`img/gv-*`): recomendação preenchida.
- **Peugeot 408 2.0 16V Flex** (`img/p408-*`): imagens prontas; **recomendação do fabricante VAZIA**
  por decisão do dono até ele enviar os dados oficiais. Até lá, cada pessoa cadastra a do manual em
  Veículo → Recomendação do fabricante (`vehicle.fabricante`), ou responde à pergunta da 1ª troca de óleo
  (`perguntarFabricanteOleo`; "Agora não" grava `vehicle.fabricantePerguntado.oleo` e não pergunta de novo).
- Recomendação embutida no app (`MODELOS[..].fabricante`): SÓ a do Grand Vitara. Ela tem prioridade sobre
  a cadastrada pela pessoa. Campo de especificação vazio = usa a recomendação do fabricante.
- Modelo novo: acrescente uma entrada em `MODELOS` (imagens recortadas com fundo transparente,
  720 px de largura, `.webp`) e inclua as imagens em `ARQUIVOS` no `sw.js`.

Alerta do óleo: ao salvar uma troca com viscosidade/tipo diferente do padrão do carro, o app pergunta
se vira o novo padrão (`vehicle.specs`). Se não, o registro guarda `alertaFabricante` (mostrado no
histórico e na tela inicial, se for a troca mais recente).

## Vários carros (v1.7.0)

- IndexedDB `vehicle`: um registro por carro (id local), cada um com `gid`. O carro que já existia (id 1)
  é sempre `gid: "v1"` — fixo, para dois aparelhos não criarem duplicatas ao atualizar.
- Manutenção tem `veiculoId` (gid do carro). Sem `veiculoId` (registros antigos) = carro `"v1"`.
- Carro aberto: `localStorage['av_veiculo_ativo']` (por aparelho). `getVehicle()` devolve o aberto;
  `getVehicles()` todos; `manutDoCarro()` as do aberto; `getMaintenances()` TODAS (nuvem e backup).
- Nuvem/backup: `vehicles` (todos) + `vehicle` (o "v1", para versões antigas continuarem lendo).
  Mescla por gid (vence o mais recente); carro excluído vira lápide `apagados["veic:<gid>"]`.

## Carro genérico e cor (v1.9.0)

`MODELOS.generico` (`img/gen-*`) vale para qualquer modelo que não está no catálogo. As ilustrações são
vermelhas; com `pintavel: true`, `repintar()` troca no aparelho (canvas) os pixels vermelhos da carroceria
pela cor de `vehicle.cor` (`CORES_CARRO`), mantendo luz e sombra, e guarda o resultado em memória.
Use `artEl()` / `pintarImg()` para mostrar ilustrações (aplicam a cor). Limite conhecido: as lanternas
vermelhas também mudam de cor.

---
© 2026 Marcos Paulo R. Teixeira. Todos os direitos reservados. Feito com Claude (Anthropic).
