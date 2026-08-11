# Arquitetura — Site-Festas

Monorepo com **dois apps Next.js 16 independentes**, publicados como **dois
serviços separados no Railway**, mais um pacote de domínio/infra compartilhado.
O backend de dados é Supabase (Postgres + Auth), e-mails transacionais são
enviados via Resend, pagamentos via Mercado Pago (Pix).

## Visão geral

- **`apps/store`** — o site público de venda de ingressos (landing, escolha de
  lote, checkout Pix, polling de pagamento, webhook do Mercado Pago). Serviço
  Railway #1, domínio principal (ex: `seudominio.com`).
- **`apps/admin`** — o painel administrativo (dashboard, lotes, pedidos,
  check-in via QR Code, configurações). Serviço Railway #2, domínio/subdomínio
  próprio (ex: `admin.seudominio.com`).
- **`packages/shared`** (`@sitefestas/shared`) — camada de domínio/infra usada
  pelos dois apps: clients Supabase, tipos do banco, integração Mercado Pago,
  assinatura/geração de QR Code, envio de e-mail. **Nunca contém UI.**
- **`supabase/`** — um único projeto/banco Supabase, compartilhado pelos dois
  apps (cada um fala direto com o Postgres via `@sitefestas/shared`, não há
  chamada de um app pro outro).

Os dois apps não se chamam um ao outro em nenhum momento: ambos leem/escrevem
nas mesmas tabelas do Supabase e conversam direto com a API do Mercado Pago.
A única coisa que os liga é o banco de dados compartilhado.

## Árvore de pastas e responsabilidades

```
Site-Festas/                       (raiz do workspace npm — sem código de app)
├── package.json                   "workspaces": ["apps/*", "packages/*"]
│                                   + scripts db:migrate/db:reset/db:types
├── .env.example                   Referência mestra de TODAS as env vars e
│                                   qual(is) app(s) precisa(m) de cada uma.
├── supabase/
│   ├── config.toml                Config do projeto Supabase local.
│   └── migrations/*.sql           Schema, RLS policies, functions, triggers.
├── docs/
│   ├── ARCHITECTURE.md            Este arquivo.
│   └── DEPLOY.md                  Passo a passo de deploy dos DOIS serviços.
├── packages/
│   └── shared/                    @sitefestas/shared — domínio/infra, zero UI.
│       ├── package.json           "exports" com um subpath por módulo,
│       │                          ships .ts cru (sem build — cada app
│       │                          compila via `transpilePackages`).
│       └── src/
│           ├── types/database.ts       Tipos gerados do Supabase.
│           ├── supabase/
│           │   ├── server.ts           Client server-side (service role).
│           │   ├── client.ts           Client browser-side (anon key).
│           │   └── middleware.ts       updateSession() usado pelo proxy.ts.
│           ├── auth/getAdminSession.ts Sessão/allowlist do admin.
│           ├── mercadopago/
│           │   ├── client.ts           Cria cobrança Pix (usado por store).
│           │   ├── getPayment.ts       Consulta pagamento (usado por store).
│           │   └── settings.ts         Criptografa/descriptografa o access
│           │                          token (usado por store e admin).
│           ├── qrcode/
│           │   ├── sign.ts             Assina/verifica payload do QR Code.
│           │   └── generate.ts         Gera a imagem do QR Code.
│           └── email/
│               ├── resend.ts           Client da Resend.
│               └── sendTicketEmail.ts  Template + envio do e-mail do ingresso.
└── apps/
    ├── store/                     Site público — Railway serviço #1.
    │   ├── package.json, next.config.ts, tsconfig.json, postcss.config.mjs,
    │   │   eslint.config.mjs, components.json, railway.toml
    │   ├── app/
    │   │   ├── layout.tsx, globals.css   Fontes, tokens visuais, tema escuro.
    │   │   ├── page.tsx                  Landing (hero, lotes, FAQ, footer).
    │   │   ├── favicon.ico
    │   │   └── api/
    │   │       ├── orders/route.ts               Cria pedido + cobrança Pix.
    │   │       ├── payments/[orderId]/route.ts   Polling de status.
    │   │       └── webhooks/mercadopago/route.ts Notificação de pagamento.
    │   └── components/
    │       ├── originkit/ui/thunderstrike.tsx    Efeito WebGL — NÃO TOCAR.
    │       ├── public/                           Seções da landing.
    │       └── ui/{button,expandable,expandable-screen}.tsx
    │   └── lib/utils.ts                          `cn()` — duplicado, não
    │                                              compartilhado (ver decisão
    │                                              abaixo).
    └── admin/                     Painel administrativo — Railway serviço #2.
        ├── package.json, next.config.ts, tsconfig.json, postcss.config.mjs,
        │   eslint.config.mjs, components.json, railway.toml
        ├── proxy.ts                Guarda de autenticação de TODO o app
        │                          (matcher "/admin/:path*" — ver nota
        │                          sobre o prefixo /admin abaixo).
        ├── app/
        │   ├── layout.tsx, globals.css   Fontes + tema escuro (sem o
        │   │                             `@source` do originkit — admin não
        │   │                             usa Thunderstrike).
        │   ├── favicon.ico
        │   ├── admin/**                  Dashboard, lotes, pedidos,
        │   │                             check-in, configurações, login.
        │   └── api/tickets/verify/route.ts  Verifica assinatura do QR Code
        │                                     no check-in (chamado via fetch
        │                                     relativo pelo próprio app, por
        │                                     isso mora aqui e não em store).
        └── components/
            ├── admin/             Cards, gráficos, scanner de QR, tabelas.
            └── ui/button.tsx
        └── lib/utils.ts           `cn()` — duplicado (ver decisão abaixo).
```

## Nota sobre o prefixo `/admin`

O app `apps/admin` já É o painel inteiro, mas as rotas continuam vivendo sob
`/admin/**` (`/admin/login`, `/admin/settings`, ...) em vez de virarem raiz
(`/login`, `/settings`, ...). Foi a escolha de menor risco na migração —
nenhum `href`/`redirect` interno precisou mudar. Um cleanup futuro pode
remover o prefixo se URLs mais curtas no subdomínio do admin (ex:
`admin.seudominio.com/login`) forem desejadas — não é urgente.

## Decisões de arquitetura

- **npm workspaces**, sem Turborepo/pnpm — dois apps + um pacote não precisa
  de orquestração de build extra.
- **`packages/shared` não tem build step.** Publica `.ts` cru; cada app
  declara `transpilePackages: ["@sitefestas/shared"]` no `next.config.ts` e o
  Next compila o pacote junto com o resto do app. Evita manter um processo
  `tsc`/`tsup` em watch separado.
- **`packages/shared` é só domínio/infra — nunca UI.** `components/ui/*` e
  `lib/utils.ts` (`cn()`) são **duplicados** em cada app, não empacotados.
  Compartilhar a camada visual recriaria acoplamento entre os dois apps — o
  oposto do motivo de separá-los. Se um dia os dois precisarem ser
  visualmente idênticos, um pacote de design system é o próximo passo natural
  (não existe hoje porque nada exige isso ainda).
- **Sem chamadas entre os apps.** Store e admin só falam com o Supabase
  (direto, via `@sitefestas/shared`) e com a API do Mercado Pago. Confirmado
  por auditoria: zero `fetch` cruzando a fronteira store/admin.
- **`reactStrictMode: false` só em `apps/store`** — existe por causa do setup
  WebGL cru do Thunderstrike, que quebra com o double-invoke do modo dev do
  React. `apps/admin` usa o default (`true`), que é o comportamento
  recomendado.
- **`proxy.ts` mora em `apps/admin`** e guarda todo o app (matcher
  `/admin/:path*`, que hoje cobre 100% das rotas de página do app, já que o
  prefixo `/admin` foi mantido — ver nota acima). `/api/tickets/verify` não
  passa pelo `proxy.ts` (nunca passou, mesmo no app único) — ele se protege
  sozinho chamando `getAdminSession()` dentro do próprio route handler.
- **`turbopack.root` aponta pra raiz do monorepo**, não pra pasta do app.
  O npm workspaces içar (hoist) as dependências pra `node_modules` da raiz —
  se `turbopack.root` apontar só pra `apps/store` ou `apps/admin`, o Turbopack
  não enxerga `node_modules` da raiz e o build falha ("Could not find the
  Next.js package").

## Ordem de execução dos agentes (histórico)

Este projeto nasceu como um único app Next.js construído por 4 agentes em
sequência (Infra → Backend → Frontend Público → Admin) e depois passou por
uma migração pra monorepo de dois apps. A árvore de pastas documentada acima
já reflete o estado pós-migração; o particionamento por agente não é mais
relevante para onde os arquivos moram.

## Decisões de infraestrutura já tomadas

- **Dois serviços Railway a partir do mesmo repositório**, cada um com seu
  próprio "Root Directory" (`apps/store` e `apps/admin` — ver `docs/DEPLOY.md`).
- **Builder**: Nixpacks. **Build**: `npm run build`. **Start**: `npm run start`
  (rodados a partir do "Root Directory" de cada serviço). **Healthcheck**:
  `/` na store, `/admin/login` no admin (a única rota sempre acessível sem
  sessão).
- **Banco**: Supabase (Postgres gerenciado), um único projeto compartilhado
  pelos dois apps. Migrations versionadas em `supabase/migrations/*.sql`,
  aplicadas a partir da raiz do monorepo com `npm run db:migrate`
  (`supabase db push`).
- **Credencial do Mercado Pago não é env var**: o `mp_access_token` é
  inserido pelo admin na tela de Configurações e persistido **criptografado**
  na tabela `payment_settings`, usando a chave simétrica
  `PAYMENT_SETTINGS_ENCRYPTION_KEY` (a mesma chave configurada nos dois apps).
- **QR Code do ingresso**: o payload é assinado (HMAC) com
  `QR_SIGNING_SECRET` (a mesma chave nos dois apps) — a store assina ao
  emitir o ingresso, o admin verifica no check-in.
- **E-mail transacional**: Resend, com remetente configurado em `EMAIL_FROM`
  a partir de um domínio verificado.

## Não fazer

- Não alterar `apps/store/components/originkit/**` — é uma referência visual
  já funcional e fora do escopo de mudanças de UI.
- Não commitar arquivos `.env*` preenchidos (o `.gitignore` já bloqueia
  `.env*`, exceto o `.env.example`, que é o modelo).
- Não reintroduzir imports cruzando a fronteira store/admin (`@/components/*`
  de um app referenciando o outro) — quebraria o propósito de tê-los como
  apps separados.
