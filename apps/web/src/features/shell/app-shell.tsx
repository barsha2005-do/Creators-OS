"use client";

import { PanelLeft, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { VerifyEmailBanner } from "@/features/auth/verify-email-banner";
import { BrowserAlerts } from "@/features/notifications/browser-alerts";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { rememberSidebar, type Theme } from "@/lib/preferences";
import { useSession } from "@/lib/use-session";
import { Invitations } from "./invitations";
import { Nav } from "./nav";
import { SearchBox } from "./search-box";
import { UserMenu } from "./user-menu";

const ICON_BUTTON = "hover:bg-sunken grid size-10 shrink-0 place-items-center rounded-lg";

export function AppShell({
  startCollapsed,
  startTheme,
  children,
}: {
  startCollapsed: boolean;
  startTheme: Theme;
  children: ReactNode;
}) {
  const { user, workspace, publishingMode } = useSession();
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const sheet = useRef<HTMLDialogElement>(null);
  const closeSheet = () => sheet.current?.close();

  const toggle = useCallback(() => {
    if (window.matchMedia("(width < 48rem)").matches) {
      if (sheet.current?.open) sheet.current.close();
      else sheet.current?.showModal();
      return;
    }
    setCollapsed((current) => !current);
  }, []);
  useEffect(() => rememberSidebar(collapsed), [collapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      toggle();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="bg-surface sr-only z-50 p-3 focus:not-sr-only focus:fixed">
        Skip to content
      </a>
      <aside
        className={`bg-surface border-line sticky top-0 hidden h-dvh shrink-0 flex-col gap-6 overflow-y-auto border-r p-3 transition-[width] motion-reduce:transition-none md:flex ${collapsed ? "w-16" : "w-60"}`}
      >
        <Link href="/" className="mt-1 ml-1 w-fit">
          <Logo compact={collapsed} />
        </Link>
        <Nav collapsed={collapsed} />
      </aside>

      <dialog
        ref={sheet}
        aria-label="Menu"
        // A press on the backdrop lands on the dialog itself.
        onClick={(event) => event.target === event.currentTarget && closeSheet()}
        className="bg-surface text-ink m-0 h-dvh max-h-none w-72 max-w-[85vw] backdrop:bg-black/40"
      >
        <div className="flex h-full flex-col gap-6 p-3">
          <div className="flex items-center justify-between pl-1">
            <Logo />
            <button type="button" aria-label="Close menu" onClick={closeSheet} className={ICON_BUTTON}>
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <Nav onNavigate={closeSheet} />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-surface border-line sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-2 sm:gap-3 sm:px-4">
          <button type="button" aria-label="Toggle menu" onClick={toggle} className={ICON_BUTTON}>
            <PanelLeft aria-hidden className="size-4" />
          </button>
          <SearchBox />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {workspace && workspace.id !== user.id && (
              <p className="text-muted hidden max-w-48 truncate text-sm lg:block">{workspace.name}’s workspace</p>
            )}
            <NotificationBell />
            <UserMenu startTheme={startTheme} />
          </div>
        </header>
        {workspace && publishingMode === "sandbox" && (
          <p className="text-warning bg-warning-wash px-4 py-1.5 text-center text-sm">
            <strong>Practice mode.</strong> Posts, numbers and audience messages are simulated. Nothing goes live.
          </p>
        )}
        {!user.emailVerified && <VerifyEmailBanner email={user.email} />}
        <Invitations />
        <BrowserAlerts />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
