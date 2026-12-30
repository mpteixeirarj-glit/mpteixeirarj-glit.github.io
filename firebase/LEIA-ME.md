# Firebase "familia-vigia" — configuração (Fase 3)

Projeto único dos três Vigias. Configuração em `config.js`, regras em `firestore.rules`.

## Caminhos no Firestore
| App | Caminho |
|---|---|
| Energy | `usuarios/{uid}/energia/{mês}` |
| Auto | `usuarios/{uid}/autovigia/dados` |
| Plantão | `usuarios/{uid}/plantao/dados` (desde 30/12/2026 — publicar as regras no Console) |
| Financeiro | `usuarios/{uid}/dados/principal`, `usuarios/{uid}/config/notificacoes`, `usuarios/{uid}/alertas/{id}` |
| Bot (adiado) | `assinaturas/{uid}`, `vinculos_pendentes/{código}`, `whatsapp_usuarios/{número}` |

## Passo a passo no Console (https://console.firebase.google.com → familia-vigia)
1. **Authentication → Começar → Método de login**: ativar **Google** (e-mail de suporte: o seu)
   e **E-mail/senha** (só a primeira chave; "link por e-mail" fica desligado).
2. **Authentication → Configurações → Domínios autorizados**: adicionar `mpteixeirarj-glit.github.io`.
3. **Authentication → Configurações → Ações do usuário**: manter "Uma conta por endereço de e-mail".
4. **Authentication → Modelos**: idioma **Português (Brasil)** (e-mail de redefinição de senha).
5. **Firestore Database → Criar banco**: edição padrão, local **southamerica-east1 (São Paulo)**
   (não dá para mudar depois), modo **produção**.
6. **Firestore → Regras**: colar `firestore.rules` e **Publicar**.
7. **Analytics**: não usar (Configurações do projeto → Integrações → Google Analytics → desvincular, se ativou).
8. **Restringir a chave** (Google Cloud Console → APIs e serviços → Credenciais → "Browser key"):
   restrição "Sites" com `https://mpteixeirarj-glit.github.io/*` e `https://familia-vigia.firebaseapp.com/*`.
   Faça por último e teste o login logo depois.
9. **Plano**: Spark (gratuito) basta. Não precisa do Blaze.

Depois (opcional): App Check com reCAPTCHA, só em modo "monitorar" antes de exigir.
