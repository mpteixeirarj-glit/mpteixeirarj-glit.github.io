# Vigia — HUB central

Versão atual: **1.11.0** (HUB → Novidades e versões).

Página de apresentação (`/`) e HUB (`/hub/`) da família Vigia: **Vigia Energy**, **Vigia Financeiro**,
**Vigia Auto** e **Vigia Plantão** (`/plantao/`). Instalado no celular vira um app só, "Vigia", que abre direto no HUB.

```
index.html      Apresentação dos apps
hub/index.html  HUB: escolha do Vigia (lembra o último usado)
apps.js         Lista dos apps (endereços, ícones, recursos) — fonte única
version.js      Versão + histórico de novidades
base.js         Relógio do topo, service worker, botão Instalar
common.css      Visual pixel (o mesmo dos apps)
sw.js           Service worker (escopo "/", cache "hub-*"; só responde pelos próprios arquivos)
manifest.json   App "Vigia" (start_url /hub/)
icons/ img/ fonts/
```

Sem frameworks e sem build: HTML/CSS/JS puro, publicado pelo GitHub Pages a partir do `main`.
Fonte Vigia Pixel (Press Start 2P, OFL — ver `fonts/OFL.txt`).

---
© 2026 Marcos Paulo R. Teixeira. Todos os direitos reservados. Feito com Claude (Anthropic).
