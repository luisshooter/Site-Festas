"use client";

import { useState, type FormEvent } from "react";
import { LogIn, Loader2, AlertCircle, Lock, Mail } from "lucide-react";
import { createBrowserSupabaseClient } from "@sitefestas/shared/supabase/client";
import { Button } from "@/components/ui/button";

/**
 * Login do admin. Não há cadastro público — contas são criadas via convite
 * direto no Supabase Auth (ver `docs/DEPLOY.md`), então esta tela é só o
 * formulário de e-mail/senha, sem link de "criar conta".
 *
 * `proxy.ts` já protege todas as rotas `/admin/**` e redireciona pra cá sem
 * sessão válida — depois do login bem-sucedido, uma navegação completa
 * (`window.location.href`, não `router.push`) garante que o proxy reavalie
 * a sessão a partir dos cookies recém-gravados pelo `@supabase/ssr` no
 * browser antes de renderizar `/admin`.
 */
export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(
          signInError.message.toLowerCase().includes("invalid")
            ? "E-mail ou senha inválidos."
            : "Não foi possível entrar. Tente novamente."
        );
        setLoading(false);
        return;
      }

      // Navegação completa (não `router.push`) de propósito: precisa de um
      // request novo pro `proxy.ts` reavaliar a sessão a partir dos cookies
      // que o `@supabase/ssr` acabou de gravar no browser.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/admin";
    } catch (err) {
      console.error("LoginForm: falha inesperada no login", err);
      setError("Erro inesperado ao entrar. Verifique sua conexão e tente novamente.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <span className="font-display text-xl font-black tracking-wide text-foreground uppercase">
            Site<span className="text-primary">Festas</span>
          </span>
          <p className="text-sm text-muted-foreground">Painel administrativo</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-sm font-medium text-foreground">
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-input bg-input/10 py-2.5 pr-4 pl-10 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
                placeholder="voce@exemplo.com"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-sm font-medium text-foreground">
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-input bg-input/10 py-2.5 pr-4 pl-10 text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={loading} className="mt-2 font-display tracking-wide uppercase">
            {loading ? (
              <>
                <Loader2 className="animate-spin" /> Entrando...
              </>
            ) : (
              <>
                <LogIn /> Entrar
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
