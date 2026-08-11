# Deploy — Site-Festas

Guia passo a passo para colocar o Site-Festas em produção, do zero. O projeto
é um monorepo com **dois apps Next.js** (`apps/store` e `apps/admin`) que
viram **dois serviços Railway separados**, a partir do mesmo repositório.
Siga a ordem — cada etapa depende da anterior.

## 0. Pré-requisitos

- Node.js 20+ e npm instalados localmente.
- Conta no [Supabase](https://supabase.com).
- Conta no [Mercado Pago](https://www.mercadopago.com.br) (para criar uma
  aplicação/credenciais de Pix).
- Conta na [Resend](https://resend.com) e um domínio que você controle (para
  verificar o remetente de e-mail).
- Conta no [Railway](https://railway.app), com o repositório do projeto
  disponível no GitHub (ou outro provedor suportado pelo Railway).
- CLI do Supabase disponível via `npx supabase <comando>` (não precisa
  instalar nada globalmente, mas se preferir: `npm install -g supabase`).

## 1. Criar o projeto no Supabase

Um único projeto Supabase serve os dois apps (store + admin) — não há
duplicação de banco.

1. Acesse [app.supabase.com](https://app.supabase.com) → **New Project**.
2. Escolha organização, nome (ex: `site-festas`), senha do banco (guarde-a
   — você vai precisar dela na connection string) e região (escolha a mais
   próxima do público do evento, ex: `South America (São Paulo)`).
3. Aguarde o provisionamento do projeto.
4. Em **Project Settings → API**, copie:
   - `Project URL` → vai virar `NEXT_PUBLIC_SUPABASE_URL` (nos dois apps).
   - `anon public` key → vai virar `NEXT_PUBLIC_SUPABASE_ANON_KEY` (nos dois
     apps).
   - `service_role` key → vai virar `SUPABASE_SERVICE_ROLE_KEY` (**secreta**,
     nos dois apps, nunca exponha no client).
5. Em **Project Settings → Database**, copie a **Connection string** (modo
   `URI`, com a senha do banco preenchida) → vai virar `SUPABASE_DB_URL` e
   `DATABASE_URL`. Estas duas só são usadas **localmente, a partir da raiz do
   monorepo**, pelos scripts de migration — não são env vars de nenhum dos
   dois serviços Railway.

## 2. Rodar as migrations (schema do banco)

Os arquivos `.sql` ficam em `supabase/migrations/` (raiz do monorepo, pasta
compartilhada — não pertence a nenhum dos dois apps).

1. A partir da **raiz do monorepo** (não de dentro de `apps/store` ou
   `apps/admin`), faça login na CLI: `npx supabase login`.
2. Linke o projeto local ao projeto remoto criado no passo 1:
   ```bash
   npx supabase link --project-ref <PROJECT_REF>
   ```
   (`PROJECT_REF` é o identificador do projeto, visível na URL do dashboard
   Supabase ou em Project Settings → General.)
3. Aplique as migrations no banco remoto:
   ```bash
   npm run db:migrate
   ```
   (equivalente a `supabase db push`).
4. Opcional, para desenvolvimento local com Supabase rodando via Docker:
   `npm run db:reset` recria o banco local do zero a partir das migrations.
5. Sempre que o schema mudar, regenere os tipos TypeScript compartilhados:
   ```bash
   npm run db:types
   ```
   Isso escreve em `packages/shared/src/types/database.ts` — usado pelos dois
   apps via `@sitefestas/shared/types/database`.

## 3. Configurar autenticação de admin no Supabase

1. No dashboard Supabase, vá em **Authentication → Users** → **Add user** →
   **Invite user**, e convide o(s) e-mail(s) que devem ter acesso ao painel
   admin. O usuário recebe um e-mail para definir senha/fazer login.
2. Adicione esses mesmos e-mails na env var `ADMIN_ALLOWED_EMAILS` do serviço
   **admin** (separados por vírgula, só existe nesse serviço) — é essa lista
   que `apps/admin/proxy.ts` usa para liberar acesso após o login.

## 4. Mercado Pago — criar aplicação e obter credenciais

**Isso é feito depois, dentro do painel admin do próprio Site-Festas —
não é uma env var.**

1. Crie/acesse sua conta em [Mercado Pago Developers](https://www.mercadopago.com.br/developers).
2. Crie uma aplicação (**Suas integrações → Criar aplicação**), modelo
   "Pagamentos online" (Checkout Transparente/Pix via API).
3. Copie o **Access Token** de produção da aplicação.
4. Depois que os dois serviços estiverem no ar, faça login no admin com um
   usuário convidado no passo 3, vá em **Configurações → Pagamentos** e cole
   o Access Token ali. O sistema criptografa esse token com a chave
   `PAYMENT_SETTINGS_ENCRYPTION_KEY` (definida no passo 6, **precisa ser a
   mesma nos dois serviços**) e salva na tabela `payment_settings` — assim
   ele pode ser trocado sem redeploy.
5. Se a API do Mercado Pago fornecer um segredo de assinatura de webhook
   (visível na configuração do webhook, veja passo 9), guarde-o para usar
   como `MERCADOPAGO_WEBHOOK_SECRET` — **só no serviço store**, é o único que
   expõe `/api/webhooks/mercadopago`.

## 5. Resend — conta e domínio de e-mail

1. Crie uma conta em [resend.com](https://resend.com).
2. Vá em **Domains → Add Domain**, adicione o domínio que vai enviar os
   e-mails de confirmação de compra (ex: `seudominio.com`).
3. Configure os registros DNS (SPF/DKIM) indicados pela Resend no provedor
   do seu domínio, e aguarde a verificação ficar com status "Verified".
4. Em **API Keys**, crie uma chave → vai virar `RESEND_API_KEY` (nos dois
   serviços — store envia o e-mail de confirmação, admin reenvia
   manualmente na tela de Pedidos).
5. Defina `EMAIL_FROM` (nos dois serviços) com um remetente do domínio
   verificado, ex: `Site Festas <ingressos@seudominio.com>`.

## 6. Gerar os segredos da aplicação

Gere dois segredos aleatórios fortes (32 bytes em base64). **Cada um precisa
ser IDÊNTICO nos dois serviços Railway** (store e admin) — são chaves
simétricas usadas por ambos:

```bash
openssl rand -base64 32   # use o resultado como PAYMENT_SETTINGS_ENCRYPTION_KEY
openssl rand -base64 32   # use o resultado como QR_SIGNING_SECRET
```

Se não tiver `openssl` disponível, qualquer gerador criptográfico de 32
bytes em base64 serve (ex: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`).

Guarde os dois valores — eles vão para as env vars dos dois serviços Railway
no passo 8. **Nunca reaproveite esses dois segredos entre ambientes
diferentes (dev vs. produção), e nunca os commite no repositório.**

## 7. Criar os dois serviços no Railway

Os dois apps saem do **mesmo repositório**, cada um como um serviço Railway
separado, diferenciados pelo campo **Root Directory**.

1. Acesse [railway.app](https://railway.app) → **New Project** →
   **Deploy from GitHub repo**, selecione o repositório do Site-Festas.
   Isso cria o primeiro serviço.
2. No serviço criado, vá em **Settings → Service → Root Directory** e
   defina `apps/store`. Renomeie o serviço para algo como `site-festas-store`.
   O Railway detecta o `railway.toml` dentro de `apps/store/` (builder
   Nixpacks, build `npm run build`, start `npm run start`, healthcheck `/`).
3. No mesmo projeto Railway, clique em **New** → **GitHub Repo** de novo,
   selecionando o **mesmo repositório**, criando um segundo serviço.
4. Nesse segundo serviço, vá em **Settings → Service → Root Directory** e
   defina `apps/admin`. Renomeie o serviço para algo como `site-festas-admin`.
   O Railway detecta o `railway.toml` dentro de `apps/admin/` (mesmo builder/
   build/start, healthcheck `/admin/login`).
5. **Importante**: com `Root Directory` configurado, o Railway builda a
   partir daquela subpasta, mas o npm workspace (raiz do repo) ainda
   resolve `@sitefestas/shared` corretamente — o Nixpacks/Railway detecta o
   `package-lock.json` na raiz do monorepo automaticamente. Se o build falhar
   procurando `@sitefestas/shared`, confirme que o **Root Directory** está
   configurado (não copie só a subpasta pra outro repo).

## 8. Configurar as variáveis de ambiente no Railway

Cada serviço tem seu **próprio** conjunto de env vars — veja `.env.example`
na raiz do repo, que documenta qual variável vai em qual serviço.

**Serviço `site-festas-store`** (`apps/store/.env.local` localmente):

| Variável | Origem |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Passo 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Passo 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | Passo 1 |
| `PAYMENT_SETTINGS_ENCRYPTION_KEY` | Passo 6 (idêntica ao serviço admin) |
| `MERCADOPAGO_WEBHOOK_SECRET` | Passo 4/9 (se aplicável) |
| `QR_SIGNING_SECRET` | Passo 6 (idêntica ao serviço admin) |
| `RESEND_API_KEY` | Passo 5 |
| `EMAIL_FROM` | Passo 5 |
| `NEXT_PUBLIC_APP_URL` | Passo 9 (domínio final da store) |

**Serviço `site-festas-admin`** (`apps/admin/.env.local` localmente):

| Variável | Origem |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Passo 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Passo 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | Passo 1 |
| `PAYMENT_SETTINGS_ENCRYPTION_KEY` | Passo 6 (idêntica ao serviço store) |
| `QR_SIGNING_SECRET` | Passo 6 (idêntica ao serviço store) |
| `RESEND_API_KEY` | Passo 5 |
| `EMAIL_FROM` | Passo 5 |
| `ADMIN_ALLOWED_EMAILS` | Passo 3 |
| `NEXT_PUBLIC_APP_URL` | Passo 9 (domínio final do admin) |

`SUPABASE_DB_URL`/`DATABASE_URL` **não vão em nenhum dos dois serviços** —
só são usadas localmente, a partir da raiz do monorepo, pelos scripts de
migration (passo 2).

Não é preciso colar o Access Token do Mercado Pago em nenhum serviço — ele é
configurado depois, dentro do próprio admin (passo 4.4).

## 9. Configurar domínios

Recomendado: um domínio para a store e um **subdomínio** para o admin.

1. No Railway, vá em **Settings → Networking → Domains** de **cada serviço**
   separadamente.
2. **Store**: use o domínio gerado automaticamente (`*.up.railway.app`) para
   testes, ou adicione o domínio principal (**Custom Domain**, ex:
   `seudominio.com`) e aponte o DNS (CNAME) conforme instruído.
3. **Admin**: adicione um subdomínio dedicado (ex: `admin.seudominio.com`) —
   mantém o painel fora do domínio público, mais fácil de restringir acesso
   de rede/CDN no futuro se quiser, e deixa claro pros usuários qual URL é
   qual.
4. Atualize `NEXT_PUBLIC_APP_URL` em **cada serviço** com a URL final
   correspondente (store aponta pro domínio da store, admin aponta pro
   subdomínio do admin) e redeploy os dois.

## 10. Deploy

1. Faça push para a branch conectada ao Railway (ou use o deploy manual pelo
   dashboard). O Railway builda os **dois serviços** com Nixpacks e sobe
   ambos.
2. Acompanhe os logs de build/deploy de cada serviço no dashboard do Railway
   até os healthchecks responderem OK (`/` na store, `/admin/login` no
   admin).

## 11. Configurar o webhook do Mercado Pago

1. Com a **store** já publicada e a URL final definida, volte ao painel de
   desenvolvedor do Mercado Pago, na aplicação criada no passo 4.
2. Vá em **Webhooks** (ou **Notificações**) e configure a URL:
   ```
   https://<seu-dominio-da-store>/api/webhooks/mercadopago
   ```
   (sempre no domínio da **store**, nunca no do admin — é lá que a rota
   existe).
3. Selecione os eventos de pagamento (`payment`) relevantes para Pix.
4. Se o Mercado Pago exibir um segredo de assinatura para esse webhook,
   copie-o e defina como `MERCADOPAGO_WEBHOOK_SECRET` no serviço **store** do
   Railway, depois redeploy.
5. Faça uma compra de teste (ambiente de sandbox do Mercado Pago, se
   disponível, ou um Pix de valor baixo em produção) para validar que o
   webhook chega e o pedido muda de status corretamente.

## 12. Criar o primeiro usuário admin

Já coberto no passo 3, resumindo:

1. Supabase Dashboard → **Authentication → Users → Invite user** → informe o
   e-mail da pessoa que vai administrar o sistema.
2. A pessoa recebe um e-mail do Supabase para definir a senha e concluir o
   cadastro.
3. Garanta que esse e-mail está na env var `ADMIN_ALLOWED_EMAILS` do serviço
   **admin** no Railway.
4. Acesse `https://<seu-subdominio-admin>/admin/login`, faça login com o
   e-mail convidado, e configure o Access Token do Mercado Pago em
   **Configurações → Pagamentos** (passo 4.4).

## Checklist final

- [ ] Projeto Supabase criado, URL/anon key/service role/DB URL coletados.
- [ ] Migrations aplicadas a partir da raiz do monorepo (`npm run db:migrate`).
- [ ] Usuário admin convidado via Supabase Auth.
- [ ] Aplicação Mercado Pago criada (Access Token será colado no admin depois).
- [ ] Domínio Resend verificado, `RESEND_API_KEY` e `EMAIL_FROM` prontos.
- [ ] `PAYMENT_SETTINGS_ENCRYPTION_KEY` e `QR_SIGNING_SECRET` gerados e
      configurados **idênticos** nos dois serviços Railway.
- [ ] Dois serviços Railway criados a partir do mesmo repositório, cada um
      com seu `Root Directory` (`apps/store` / `apps/admin`).
- [ ] Todas as env vars coladas em cada serviço (ver tabelas do passo 8).
- [ ] Domínio da store e subdomínio do admin configurados,
      `NEXT_PUBLIC_APP_URL` atualizado em cada serviço.
- [ ] Deploy concluído nos dois serviços, healthchecks OK (`/` e
      `/admin/login`).
- [ ] Webhook do Mercado Pago apontando para
      `https://<dominio-da-store>/api/webhooks/mercadopago`.
- [ ] Login no admin testado e Access Token do Mercado Pago configurado.
