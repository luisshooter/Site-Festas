import { NextResponse } from "next/server";
import { getAdminSession } from "@sitefestas/shared/auth/getAdminSession";
import { getCurrentEvent, getPaidGuestRows } from "@/components/admin/queries";
import { csvField, formatDateTime } from "@/components/admin/format";

// Fora de `app/api/` de propósito: é território do Backend
// (`docs/ARCHITECTURE.md`). Este Route Handler é uma ferramenta de admin
// (export de convidados pagos), não uma API pública/de integração — por
// isso vive sob `app/admin/orders/export/route.ts`, protegido pela mesma
// checagem de sessão usada no resto do painel.
export const runtime = "nodejs";

const HEADER = [
  "Nome",
  "E-mail",
  "Telefone",
  "Lote",
  "Código do ingresso",
  "Status do ingresso",
  "Check-in em",
];

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const event = await getCurrentEvent();
  if (!event) {
    return NextResponse.json({ error: "Nenhum evento configurado." }, { status: 404 });
  }

  const rows = await getPaidGuestRows(event.id);

  const ticketStatusLabel: Record<string, string> = {
    valid: "Válido",
    used: "Usado",
    cancelled: "Cancelado",
  };

  const lines = [
    HEADER.map(csvField).join(","),
    ...rows.map((row) =>
      [
        csvField(row.buyerName),
        csvField(row.buyerEmail),
        csvField(row.buyerPhone),
        csvField(row.ticketTypeName),
        csvField(row.ticketCode),
        csvField(ticketStatusLabel[row.ticketStatus] ?? row.ticketStatus),
        csvField(row.checkedInAt ? formatDateTime(row.checkedInAt) : ""),
      ].join(",")
    ),
  ];

  // BOM (U+FEFF) no início: garante acentuação correta ao abrir o CSV
  // direto no Excel (que assume Latin-1 sem o BOM em arquivos UTF-8).
  const csv = "﻿" + lines.join("\r\n") + "\r\n";
  const filename = `convidados-${event.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
