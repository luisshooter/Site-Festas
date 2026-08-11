-- Dados de teste pra rodar/ver o site local (não usar em produção).
insert into public.events (id, name, event_date, location, logo_url, status)
values (
  '00000000-0000-0000-0000-000000000001',
  'Festa de Teste — Réveillon',
  now() + interval '45 days',
  'Chácara Aurora, São Paulo - SP',
  null,
  'published'
);

insert into public.ticket_types (event_id, name, description, price_cents, benefits, refund_policy, quantity_total, quantity_sold, sort_order)
values
  (
    '00000000-0000-0000-0000-000000000001',
    '1º Lote',
    'Entrada antecipada com preço promocional.',
    8000,
    '["Entrada", "1 drink de boas-vindas", "Open bar até 1h"]'::jsonb,
    'Reembolso integral até 7 dias antes do evento.',
    100,
    12,
    1
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    '2º Lote',
    'Lote intermediário.',
    12000,
    '["Entrada", "Open bar até 2h"]'::jsonb,
    'Reembolso de 50% até 7 dias antes do evento.',
    150,
    0,
    2
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'VIP',
    'Área exclusiva com open bar completo.',
    25000,
    '["Entrada", "Open bar completo", "Camarote", "Estacionamento"]'::jsonb,
    'Sem reembolso.',
    40,
    5,
    3
  );
