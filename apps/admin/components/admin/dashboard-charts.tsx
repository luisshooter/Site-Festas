"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCents, formatDayLabel } from "@/components/admin/format";

// Paleta usada nos gráficos: sempre o hue primário da marca (laranja
// elétrico, mesmo `--chart-1`/`--primary` do `globals.css`), nunca uma
// segunda cor "decorativa" — os dois gráficos abaixo são de série única
// (vendas por dia) ou nominal-mesma-cor (barras por lote, ver
// `color-formula.md` da skill de dataviz: "nunca colorir barra nominal pelo
// valor" — cada lote é uma categoria, não uma série própria, então todas as
// barras usam o mesmo hue em vez de uma cor por lote/"rainbow chart").
const PRIMARY = "#f5720f";
const GRID = "rgba(248, 240, 227, 0.08)";
const AXIS_TEXT = "#b7a894";

const tooltipStyle = {
  background: "#171310",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 12,
  color: "#f8f0e3",
  fontSize: 13,
  padding: "8px 12px",
};

interface SalesLineChartProps {
  data: { day: string; revenueCents: number; orders: number }[];
}

/** Vendas (pedidos pagos) agrupadas por dia — série única, então sem legenda
 * (o título do card já diz o que é plotado). Eixo único (nunca dois eixos Y
 * pra métricas de escalas diferentes, ver `color-formula.md`/anti-patterns). */
export function SalesLineChart({ data }: SalesLineChartProps) {
  if (data.length === 0) {
    return <EmptyState message="Nenhuma venda paga registrada ainda." />;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
        <XAxis
          dataKey="day"
          tickFormatter={formatDayLabel}
          stroke={AXIS_TEXT}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          axisLine={{ stroke: GRID }}
          tickLine={false}
        />
        <YAxis
          stroke={AXIS_TEXT}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => formatCents(v).replace("R$", "R$ ")}
          width={90}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(label) => formatDayLabel(String(label ?? ""))}
          formatter={(value, name) => {
            if (name === "revenueCents") return [formatCents(Number(value)), "Faturamento"];
            return [String(value), String(name)];
          }}
        />
        <Line
          type="monotone"
          dataKey="revenueCents"
          stroke={PRIMARY}
          strokeWidth={2}
          dot={{ r: 4, fill: PRIMARY, stroke: "#0b0906", strokeWidth: 2 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

interface TicketTypeBarChartProps {
  data: { name: string; sold: number }[];
}

/** Distribuição de ingressos emitidos por lote — barras horizontais (melhor
 * pra nomes de lote mais longos que não cabem sem rotacionar rótulo), todas
 * na mesma cor (categoria nominal, não série). */
export function TicketTypeBarChart({ data }: TicketTypeBarChartProps) {
  if (data.length === 0) {
    return <EmptyState message="Nenhum ingresso emitido ainda." />;
  }

  const height = Math.max(120, data.length * 44);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
        barCategoryGap={12}
      >
        <CartesianGrid stroke={GRID} strokeDasharray="0" horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          stroke={AXIS_TEXT}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          axisLine={{ stroke: GRID }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          stroke={AXIS_TEXT}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={140}
        />
        <Tooltip
          cursor={{ fill: "rgba(245,114,15,0.08)" }}
          contentStyle={tooltipStyle}
          formatter={(value) => [String(value), "Ingressos emitidos"]}
        />
        <Bar dataKey="sold" fill={PRIMARY} radius={[0, 4, 4, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
