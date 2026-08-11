-- =============================================================================
-- Site-Festas — schema inicial + RLS
-- =============================================================================
--
-- DECISÃO DE ACESSO (documentada aqui conforme pedido no escopo do agente de
-- Backend): todo o acesso do painel administrativo (/admin) passa pelas API
-- routes / Server Actions do Next.js, que usam o client `service_role`
-- (`lib/supabase/server.ts` → `createServiceRoleClient`). O `service_role`
-- ignora RLS por definição. Por isso, NENHUMA policy é criada para o role
-- `authenticated` neste arquivo — a autorização do admin é feita em código
-- (`lib/auth/getAdminSession.ts` + `middleware`/`proxy` na raiz do projeto),
-- não via RLS. As únicas policies abaixo são para o role `anon`, cobrindo
-- exatamente as operações que o site público precisa fazer diretamente
-- (leitura de evento/lotes publicados) ou que fazem sentido permitir mesmo
-- que, na prática, a criação de pedidos também aconteça via API route com
-- service_role (a policy de INSERT em orders/order_items é mantida como
-- defesa em profundidade, caso algum client público insira diretamente).
--
-- `payment_settings`, `payment_webhooks_log`, `checkins` e `tickets` não têm
-- NENHUMA policy para `anon` — só `service_role` os acessa.
-- =============================================================================

-- gen_random_uuid() já é nativo a partir do Postgres 13, mas mantemos a
-- extensão explícita por robustez/compatibilidade.
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Função utilitária: mantém updated_at em dia em UPDATEs.
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- Tabelas
-- =============================================================================

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date timestamptz,
  location text,
  logo_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now()
);

create table public.payment_settings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  -- NUNCA texto puro: string cifrada (AES-256-GCM) com PAYMENT_SETTINGS_ENCRYPTION_KEY,
  -- feita na aplicação (lib/mercadopago/settings.ts). O Postgres nunca vê o token em claro.
  mp_access_token_encrypted text,
  mp_public_key text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  unique (event_id)
);

create table public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null default 0 check (price_cents >= 0),
  -- jsonb: lista de benefícios inclusos no lote (ex: ["Open bar", "Camarote"]).
  benefits jsonb not null default '[]'::jsonb,
  refund_policy text,
  quantity_total integer not null check (quantity_total >= 0),
  quantity_sold integer not null default 0 check (quantity_sold >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  buyer_name text not null,
  buyer_email text not null,
  buyer_phone text,
  buyer_document text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'cancelled')),
  total_cents integer not null default 0 check (total_cents >= 0),
  mp_payment_id text,
  mp_pix_qr_code text,
  mp_pix_qr_code_base64 text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tabela auxiliar não citada explicitamente no spec original, mas necessária
-- para suportar um pedido com múltiplos lotes/quantidades.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0)
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete restrict,
  code text not null unique,
  qr_payload text not null,
  status text not null default 'valid' check (status in ('valid', 'used', 'cancelled')),
  checked_in_at timestamptz,
  buyer_name text not null,
  created_at timestamptz not null default now()
);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  -- Nullable: um scan com assinatura inválida/adulterada ou que não resolve a
  -- nenhum ticket real ainda precisa ser logado (result = 'invalid'), mas não
  -- há um ticket_id válido para referenciar via FK nesse caso.
  ticket_id uuid references public.tickets (id) on delete set null,
  validated_by uuid references auth.users (id),
  validated_at timestamptz not null default now(),
  location text,
  result text not null check (result in ('valid', 'duplicate', 'invalid'))
);

create table public.payment_webhooks_log (
  id uuid primary key default gen_random_uuid(),
  -- Constraint UNIQUE usada para idempotência: INSERT com
  -- ON CONFLICT (mp_notification_id) DO NOTHING antes de processar.
  mp_notification_id text not null unique,
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- Índices
-- =============================================================================

create index idx_ticket_types_event_id on public.ticket_types (event_id);
create index idx_orders_event_id on public.orders (event_id);
create index idx_orders_mp_payment_id on public.orders (mp_payment_id);
create index idx_order_items_order_id on public.order_items (order_id);
create index idx_order_items_ticket_type_id on public.order_items (ticket_type_id);
create index idx_tickets_order_id on public.tickets (order_id);
create index idx_tickets_code on public.tickets (code);
create index idx_checkins_ticket_id on public.checkins (ticket_id);

-- =============================================================================
-- Triggers
-- =============================================================================

create trigger set_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

create trigger set_payment_settings_updated_at
  before update on public.payment_settings
  for each row
  execute function public.set_updated_at();

-- =============================================================================
-- Função de apoio: incremento atômico de quantity_sold.
--
-- Usada pelo webhook do Mercado Pago (app/api/webhooks/mercadopago/route.ts)
-- ao confirmar pagamento e emitir tickets. Um UPDATE ... SET x = x + n é
-- atômico por linha no Postgres (lock implícito da linha durante o UPDATE),
-- então isso evita "lost updates" mesmo sob concorrência — mas não há
-- reserva de estoque no momento da criação do pedido (ver comentário em
-- app/api/orders/route.ts): a checagem de disponibilidade feita no POST
-- /api/orders é best-effort e não bloqueia o lote, então em tese dois
-- pedidos podem ser criados para o mesmo último ingresso disponível; apenas
-- o(s) que realmente forem pagos primeiro consomem o estoque de fato aqui.
-- Isso é uma limitação conhecida e aceitável para o escopo deste projeto.
-- =============================================================================

create or replace function public.increment_ticket_type_sold(p_ticket_type_id uuid, p_quantity integer)
returns void
language sql
security definer
set search_path = public
as $$
  update public.ticket_types
  set quantity_sold = quantity_sold + p_quantity
  where id = p_ticket_type_id;
$$;

-- SECURITY DEFINER + só o service_role pode chamar: evita que `anon`/
-- `authenticated` inflem quantity_sold diretamente via PostgREST RPC.
revoke execute on function public.increment_ticket_type_sold(uuid, integer) from public;
revoke execute on function public.increment_ticket_type_sold(uuid, integer) from anon;
revoke execute on function public.increment_ticket_type_sold(uuid, integer) from authenticated;
grant execute on function public.increment_ticket_type_sold(uuid, integer) to service_role;

-- =============================================================================
-- RLS
-- =============================================================================

alter table public.events enable row level security;
alter table public.payment_settings enable row level security;
alter table public.ticket_types enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.tickets enable row level security;
alter table public.checkins enable row level security;
alter table public.payment_webhooks_log enable row level security;

-- --- events -------------------------------------------------------------
-- Público só enxerga eventos publicados. Sem UPDATE/DELETE/INSERT para anon.
create policy "anon can read published events"
  on public.events
  for select
  to anon
  using (status = 'published');

-- --- ticket_types ---------------------------------------------------------
-- Público só enxerga lotes de eventos publicados.
create policy "anon can read ticket types of published events"
  on public.ticket_types
  for select
  to anon
  using (
    exists (
      select 1 from public.events e
      where e.id = ticket_types.event_id
        and e.status = 'published'
    )
  );

-- --- orders -----------------------------------------------------------
-- Público pode CRIAR pedidos (checkout), mas NUNCA ler pedidos livremente:
-- a consulta de status (polling) é feita via app/api/payments/[orderId]
-- (service_role), que retorna só os campos necessários. Não existe policy
-- de SELECT para anon aqui de propósito.
create policy "anon can create pending orders"
  on public.orders
  for insert
  to anon
  with check (
    status = 'pending'
    and exists (
      select 1 from public.events e
      where e.id = orders.event_id
        and e.status = 'published'
    )
  );

-- --- order_items --------------------------------------------------------
-- Acompanha a criação do pedido acima (INSERT junto do order).
create policy "anon can create order items for its own pending order"
  on public.order_items
  for insert
  to anon
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.status = 'pending'
    )
  );

-- --- tickets / checkins / payment_settings / payment_webhooks_log -------
-- Nenhuma policy para anon (nem authenticated): só service_role acessa.
-- Ver comentário de "DECISÃO DE ACESSO" no topo deste arquivo.
