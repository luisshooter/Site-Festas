import { cn } from "@/lib/utils";
import type { OrderStatus, TicketStatus } from "@sitefestas/shared/types/database";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pendente",
  paid: "Pago",
  expired: "Expirado",
  cancelled: "Cancelado",
};

const ORDER_STATUS_CLASS: Record<OrderStatus, string> = {
  pending: "bg-accent/15 text-accent",
  paid: "bg-primary/15 text-primary",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/15 text-destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        ORDER_STATUS_CLASS[status]
      )}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  valid: "Válido",
  used: "Usado",
  cancelled: "Cancelado",
};

const TICKET_STATUS_CLASS: Record<TicketStatus, string> = {
  valid: "bg-primary/15 text-primary",
  used: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/15 text-destructive",
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        TICKET_STATUS_CLASS[status]
      )}
    >
      {TICKET_STATUS_LABEL[status]}
    </span>
  );
}
