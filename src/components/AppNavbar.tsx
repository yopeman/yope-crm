"use client";

import {
  Bell,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface AppNavbarProps {
  userName?: string | null;
}

export function AppNavbar({ userName }: AppNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!userName) return;
    let cancelled = false;
    fetch("/api/notifications?filter=unread")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userName, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
    { href: "/projects", label: "Projects", Icon: FolderKanban },
    { href: "/invitations", label: "Invitations", Icon: Mail },
    {
      href: "/notifications",
      label: "Notifications",
      Icon: Bell,
      badge: unreadCount,
    },
    { href: "/profile", label: "Profile", Icon: User },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={userName ? "/dashboard" : "/"}
            className="flex items-center gap-2 font-bold text-lg text-ink"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-ink text-sm font-extrabold">
              Y
            </span>
            <span>Yope CRM</span>
          </Link>

          {userName && (
            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {navLinks.map(({ href, label, Icon, badge }) => {
                const active =
                  pathname === href ||
                  (href !== "/dashboard" && pathname.startsWith(`${href}/`));
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                    {typeof badge === "number" && badge > 0 && (
                      <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-bold text-brand-ink">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeSwitcher />

          {userName ? (
            <>
              <span className="hidden lg:inline text-sm text-ink-muted">
                {userName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-brand px-3.5 py-1.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover"
              >
                Get started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-border p-2 text-ink cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-border bg-surface px-4 py-3 md:hidden"
        >
          {userName ? (
            <div className="flex flex-col gap-1">
              {navLinks.map(({ href, label, Icon, badge }) => {
                const active =
                  pathname === href ||
                  (href !== "/dashboard" && pathname.startsWith(`${href}/`));
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {label}
                    </span>
                    {typeof badge === "number" && badge > 0 && (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-ink">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-ink hover:bg-surface-muted"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-brand px-3 py-2 text-center text-sm font-semibold text-brand-ink hover:bg-brand-hover"
              >
                Get started
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
