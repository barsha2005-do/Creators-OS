import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/features/shell/app-shell";
import { parseTheme, SIDEBAR_COOKIE, THEME_COOKIE } from "@/lib/preferences";
import { requireSession } from "@/lib/session";
import { SessionProvider } from "@/lib/use-session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [session, jar] = await Promise.all([requireSession(), cookies()]);
  return (
    <SessionProvider session={session}>
      <AppShell
        startCollapsed={jar.get(SIDEBAR_COOKIE)?.value === "collapsed"}
        startTheme={parseTheme(jar.get(THEME_COOKIE)?.value)}
      >
        {children}
      </AppShell>
    </SessionProvider>
  );
}
