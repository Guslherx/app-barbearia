# Firebase do app Barbearia VIP

O app usa **Firebase Authentication** (login) e **Cloud Firestore** (serviços e horários).
Projeto: `guibarbearia-ec5b8`.

## 1. Configurar no console (uma vez)

Acesse https://console.firebase.google.com e abra o projeto.

1. **Authentication → Sign-in method**: ative **E-mail/senha** e **Google**.
2. **Firestore Database → Criar banco de dados**: modo de produção, região `southamerica-east1` (São Paulo).
3. Publique as regras de segurança (arquivo `firestore.rules`):

   ```bash
   firebase deploy --only firestore:rules
   ```

## 2. Definir o barbeiro (admin)

1. Crie a conta do barbeiro pelo próprio app (tela **Cadastre-se**).
2. No console, abra **Firestore Database → usuarios →** o documento dessa conta.
3. Mude o campo `admin` para `true` (tipo boolean).
4. Saia e entre de novo no app: o barbeiro vai direto para **Gerenciar horários**.

Por segurança, ninguém consegue se tornar admin pelo app: as regras bloqueiam.

## 3. Publicar

```bash
npm run build
firebase deploy
```

O `firebase deploy` publica o site (Hosting) **e** as regras do Firestore.

## Coleções

| Coleção | Conteúdo | Quem escreve |
|---|---|---|
| `usuarios/{uid}` | nome, telefone, e-mail, `admin` | o próprio usuário (sem mudar `admin`) |
| `servicos` | nome, preço, duração, ordem | barbeiro (criados automaticamente no 1º acesso dele) |
| `horarios` | data, início, fim, status e dados do agendamento | barbeiro cria/edita/exclui; cliente só reserva um horário livre |

## Testar sem mexer nos dados reais (opcional)

Com Java instalado:

```bash
firebase emulators:start --only auth,firestore
npx ng serve --configuration emulador
```

## Recursos PWA do checklist

| Recurso | Onde está |
|---|---|
| Ícone próprio | `src/assets/icons/` e `src/manifest.webmanifest` |
| Splash própria | manifest (Android), `src/assets/splash/` + `index.html` (iOS) |
| Lighthouse > 90 | build de produção (`npm run build`) |
| Abre no modo avião | service worker do Angular + cache local do Firestore |
| Contador no ícone | `src/app/core/avisos.service.ts` (`navigator.setAppBadge`) |
| Notificações | `src/app/core/avisos.service.ts` (botão "Ativar notificações") |
| Sincronização em segundo plano | `src/app/core/sincronizacao.service.ts` + `src/sw.js` (evento `sync`) |

Observações:
- O contador aparece no ícone do app **instalado** no computador (Chrome/Edge) e no iPhone (iOS 16.4+).
  No Android o sistema mostra só um ponto quando há notificação.
- As notificações são disparadas pelo próprio app (aberto ou em segundo plano). Push com o app
  totalmente fechado exige Cloud Functions + FCM (plano Blaze do Firebase).
- O evento `sync` (Background Sync) existe no Chrome/Android; nos outros navegadores o envio
  acontece quando o app detecta que a internet voltou.
