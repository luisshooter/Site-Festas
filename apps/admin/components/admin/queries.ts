import { createServiceRoleClient } from "@sitefestas/shared/supabase/server";
import { dayKey } from "@/components/admin/format";
import type {
  Event,
  Order,
  OrderItem,
  OrderStatus,
  Ticket,
  TicketType,
} from "@sitefestas/shared/types/database";

/**
 * Camada de leitura de dados do Admin — equivalente ao
 * `components/public/queries.ts` do Frontend Público, mas para as telas sob
 * `/admin`. Usa sempre `createServiceRoleClient()` (ignora RLS, conforme o
 * contrato do Backend em `lib/supabase/server.ts`) já que todo acesso aqui
 * passa por Server Components/Actions que já checaram `getAdminSession()`
 * (direto ou via `proxy.ts`).
 *
 * Toda função aqui NUNCA lança: se o Supabase não estiver configurado (sem
 * projeto real conectado) ou a query falhar, degrada para um valor de
 * fallback seguro (`null`/lista vazia/zeros) em vez de derrubar a página —
 * mesmo padrão usado por `getLandingData` no Frontend Público, pra
 * `npm run build` não quebrar sem credenciais reais.
 */

// -----------------------------------------------------------------------------
// Evento
// -----------------------------------------------------------------------------

/**
 * O projeto assume um único evento "ativo" por vez (não há seletor de
 * evento na UI, só uma tela de Configurações). Pega o evento mais recente,
 * independente do status (rascunho/publicado/arquivado) — o admin precisa
 * conseguir configurar um evento em rascunho antes de publicá-lo.
 */
export async function getCurrentEvent(): Promise<Event | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("getCurrentEvent: falha ao buscar evento", error);
      return null;
    }
    return data;
  } catch (err) {
    console.error("getCurrentEvent: falha inesperada", err);
    return null;
  }
}

// -----------------------------------------------------------------------------
// Dashboard
// -----------------------------------------------------------------------------

export interface DashboardMetrics {
  totalRevenueCents: number;
  ticketsSold: number;
  capacity: number;
  salesByDay: { day: string; revenueCents: number; orders: number }[];
  ticketTypeDistribution: { name: string; sold: number }[];
  checkin: { used: number; total: number };
  conversion: { paid: number; total: number };
}

const EMPTY_METRICS: DashboardMetrics = {
  totalRevenueCents: 0,
  ticketsSold: 0,
  capacity: 0,
  salesByDay: [],
  ticketTypeDistribution: [],
  checkin: { used: 0, total: 0 },
  conversion: { paid: 0, total: 0 },
};

export async function getDashboardMetrics(
  eventId: string
): Promise<DashboardMetrics> {
  try {
    const supabase = createServiceRoleClient();

    const [ordersRes, ticketTypesRes] = await Promise.all([
      supabase
        .from("orders")
        .select("id, status, total_cents, created_at")
        .eq("event_id", eventId),
      supabase
        .from("ticket_types")
        .select("id, name, quantity_total, quantity_sold")
        .eq("event_id", eventId),
    ]);

    if (ordersRes.error || ticketTypesRes.error) {
      console.error(
        "getDashboardMetrics: falha ao buscar orders/ticket_types",
        ordersRes.error ?? ticketTypesRes.error
      );
      return EMPTY_METRICS;
    }

    const orders = ordersRes.data ?? [];
    const ticketTypes = ticketTypesRes.data ?? [];
    const ticketTypeIds = ticketTypes.map((t) => t.id);

    const { data: tickets, error: ticketsError } = ticketTypeIds.length
      ? await supabase
          .from("tickets")
          .select("id, status, ticket_type_id")
          .in("ticket_type_id", ticketTypeIds)
      : { data: [] as Pick<Ticket, "id" | "status" | "ticket_type_id">[], error: null };

    if (ticketsError) {
      console.error("getDashboardMetrics: falha ao buscar tickets", ticketsError);
      return EMPTY_METRICS;
    }

    const paidOrders = orders.filter((o) => o.status === "paid");
    const totalRevenueCents = paidOrders.reduce((sum, o) => sum + o.total_cents, 0);
    const capacity = ticketTypes.reduce((sum, t) => sum + t.quantity_total, 0);

    // Vendas por dia (só pedidos pagos), agrupadas pelo fuso de São Paulo.
    const salesByDayMap = new Map<string, { revenueCents: number; orders: number }>();
    for (const order of paidOrders) {
      const key = dayKey(order.created_at);
      const entry = salesByDayMap.get(key) ?? { revenueCents: 0, orders: 0 };
      entry.revenueCents += order.total_cents;
      entry.orders += 1;
      salesByDayMap.set(key, entry);
    }
    const salesByDay = Array.from(salesByDayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, v]) => ({ day, ...v }));

    // Distribuição por lote.
    const soldByType = new Map<string, number>();
    for (const ticket of tickets ?? []) {
      soldByType.set(ticket.ticket_type_id, (soldByType.get(ticket.ticket_type_id) ?? 0) + 1);
    }
    const ticketTypeDistribution = ticketTypes
      .map((t) => ({ name: t.name, sold: soldByType.get(t.id) ?? 0 }))
      .sort((a, b) => b.sold - a.sold);

    // Check-in: usados vs total de ingressos válidos (valid + used, exclui cancelled).
    const relevantTickets = (tickets ?? []).filter((t) => t.status !== "cancelled");
    const usedTickets = relevantTickets.filter((t) => t.status === "used");

    return {
      totalRevenueCents,
      ticketsSold: (tickets ?? []).length,
      capacity,
      salesByDay,
      ticketTypeDistribution,
      checkin: { used: usedTickets.length, total: relevantTickets.length },
      conversion: { paid: paidOrders.length, total: orders.length },
    };
  } catch (err) {
    console.error("getDashboardMetrics: falha inesperada", err);
    return EMPTY_METRICS;
  }
}

// -----------------------------------------------------------------------------
// Lotes (ticket_types)
// -----------------------------------------------------------------------------

export async function getLots(eventId: string): Promise<TicketType[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("ticket_types")
      .select("*")
      .eq("event_id", eventId)
      .order("sort_order", { ascending: true });

    if (error) {
      console.error("getLots: falha ao buscar lotes", error);
      return [];
    }
    return data ?? [];
  } catch (err) {
    console.error("getLots: falha inesperada", err);
    return [];
  }
}

// -----------------------------------------------------------------------------
// Pedidos
// -----------------------------------------------------------------------------

export interface OrdersFilter {
  status?: OrderStatus | "all";
  search?: string;
}

export async function getOrders(
  eventId: string,
  filter: OrdersFilter = {}
): Promise<Order[]> {
  try {
    const supabase = createServiceRoleClient();
    let query = supabase
      .from("orders")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false });

    if (filter.status && filter.status !== "all") {
      query = query.eq("status", filter.status);
    }

    if (filter.search && filter.search.trim().length > 0) {
      const term = filter.search.trim().replace(/[%_]/g, "");
      query = query.or(
        `buyer_name.ilike.%${term}%,buyer_email.ilike.%${term}%,buyer_document.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("getOrders: falha ao buscar pedidos", error);
      return [];
    }
    return data ?? [];
  } catch (err) {
    console.error("getOrders: falha inesperada", err);
    return [];
  }
}

export interface OrderDetail {
  order: Order;
  eventName: string;
  items: (OrderItem & { ticketTypeName: string })[];
  tickets: (Ticket & { ticketTypeName: string })[];
}

export async function getOrderDetail(orderId: string): Promise<OrderDetail | null> {
  try {
    const supabase = createServiceRoleClient();

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (orderError || !order) return null;

    const [itemsRes, ticketsRes, ticketTypesRes, eventRes] = await Promise.all([
      supabase.from("order_items").select("*").eq("order_id", orderId),
      supabase.from("tickets").select("*").eq("order_id", orderId),
      supabase.from("ticket_types").select("id, name").eq("event_id", order.event_id),
      supabase.from("events").select("name").eq("id", order.event_id).maybeSingle(),
    ]);

    const typeNameById = new Map(
      (ticketTypesRes.data ?? []).map((t) => [t.id, t.name] as const)
    );

    const items = (itemsRes.data ?? []).map((item) => ({
      ...item,
      ticketTypeName: typeNameById.get(item.ticket_type_id) ?? "Lote removido",
    }));

    const tickets = (ticketsRes.data ?? []).map((ticket) => ({
      ...ticket,
      ticketTypeName: typeNameById.get(ticket.ticket_type_id) ?? "Lote removido",
    }));

    return { order, eventName: eventRes.data?.name ?? "Evento", items, tickets };
  } catch (err) {
    console.error("getOrderDetail: falha inesperada", err);
    return null;
  }
}

// -----------------------------------------------------------------------------
// Export CSV (convidados pagos)
// -----------------------------------------------------------------------------

export interface GuestRow {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  ticketTypeName: string;
  ticketCode: string;
  ticketStatus: string;
  checkedInAt: string | null;
}

export async function getPaidGuestRows(eventId: string): Promise<GuestRow[]> {
  try {
    const supabase = createServiceRoleClient();

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, buyer_email, buyer_phone")
      .eq("event_id", eventId)
      .eq("status", "paid");

    if (ordersError || !orders || orders.length === 0) return [];

    const orderIds = orders.map((o) => o.id);
    const emailByOrder = new Map(orders.map((o) => [o.id, o.buyer_email] as const));
    const phoneByOrder = new Map(orders.map((o) => [o.id, o.buyer_phone] as const));

    const [ticketsRes, ticketTypesRes] = await Promise.all([
      supabase.from("tickets").select("*").in("order_id", orderIds),
      supabase.from("ticket_types").select("id, name").eq("event_id", eventId),
    ]);

    if (ticketsRes.error) return [];

    const typeNameById = new Map(
      (ticketTypesRes.data ?? []).map((t) => [t.id, t.name] as const)
    );

    return (ticketsRes.data ?? []).map((ticket) => ({
      buyerName: ticket.buyer_name,
      buyerEmail: emailByOrder.get(ticket.order_id) ?? "",
      buyerPhone: phoneByOrder.get(ticket.order_id) ?? null,
      ticketTypeName: typeNameById.get(ticket.ticket_type_id) ?? "Lote removido",
      ticketCode: ticket.code,
      ticketStatus: ticket.status,
      checkedInAt: ticket.checked_in_at,
    }));
  } catch (err) {
    console.error("getPaidGuestRows: falha inesperada", err);
    return [];
  }
}
