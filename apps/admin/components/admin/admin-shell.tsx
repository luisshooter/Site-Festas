"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Ticket,
  ClipboardList,
  ScanLine,
  Settings,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/admin/logout-button";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/lots", label: "Lotes", icon: Ticket },
  { href: "/admin/orders", label: "Pedidos", icon: ClipboardList },
  { href: "/admin/checkin", label: "Check-in", icon: ScanLine },
  { href: "/admin/settings", label: "Configurações", icon: Settings },
] as const;

interface AdminShellProps {
  email: string;
  children: ReactNode;
}

/**
 * Casca visual do painel (sidebar + topbar). `print:hidden` em toda a chrome
 * garante que a impressão de comprovante (`/admin/orders/[orderId]`) some a
 * navegação e deixe só o conteúdo do ingresso, sem precisar de um arquivo
 * CSS de impressão separado (Tailwind v4 já traz o variant `print:` pronto).
 */
export function AdminShell({ email, children }: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform lg:static lg:translate-x-0 print:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center gap-2 px-6 py-6">
          <span className="font-display text-lg font-black tracking-wide text-foreground uppercase">
            Site<span className="text-primary">Festas</span>
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary/15 text-sidebar-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border px-3 py-4">
          <p className="truncate px-3 pb-2 text-xs text-sidebar-foreground/60" title={email}>
            {email}
          </p>
          <LogoutButton className="w-full justify-start" />
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden print:hidden"
        />
      ) : null}

      <div className="flex min-h-screen w-full flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden print:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            className="flex size-9 items-center justify-center rounded-lg border border-border text-foreground"
          >
            <Menu className="size-5" />
          </button>
          <span className="font-display text-sm font-black tracking-wide text-foreground uppercase">
            Site<span className="text-primary">Festas</span> Admin
          </span>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMobileOpen(false)}
          className="fixed top-4 right-4 z-50 flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground lg:hidden print:hidden"
        >
          <X className="size-5" />
        </button>
      ) : null}
    </div>
  );
}
