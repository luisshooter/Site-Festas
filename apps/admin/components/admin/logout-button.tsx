"use client";

import { useState } from "react";
import { LogOut, Loader2 } from "lucide-react";
import { createBrowserSupabaseClient } from "@sitefestas/shared/supabase/client";
import { cn } from "@/lib/utils";

export function LogoutButton({ className }: { className?: string }) {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error("LogoutButton: falha ao encerrar sessão", err);
    } finally {
      // Recarga completa (não router.push): garante que o proxy.ts reavalie
      // a sessão a partir dos cookies já limpos, mesmo se o signOut acima
      // tiver falhado silenciosamente por algum motivo de rede.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/admin/login";
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60",
        className
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
      Sair
    </button>
  );
}
