import type { Metadata } from "next";
import { CheckinScanner } from "@/components/admin/checkin-scanner";

export const metadata: Metadata = { title: "Check-in — Site Festas Admin" };

/**
 * Tela mais crítica de UX do painel (ver escopo do agente): feedback tem
 * que ser imediato e inequívoco pro operador na entrada, então toda a
 * lógica de câmera/leitura/veredito vive em `CheckinScanner` (Client
 * Component — câmera só funciona no browser). Este page.tsx só monta a
 * casca da rota; nenhum dado do Supabase é buscado aqui.
 */
export default function AdminCheckinPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.3em] text-accent uppercase">
          Check-in
        </p>
        <h1 className="font-display text-2xl font-black text-foreground uppercase sm:text-3xl">
          Validar ingressos
        </h1>
      </div>

      <CheckinScanner />
    </div>
  );
}
