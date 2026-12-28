import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { homeFor } from "@/lib/home";
import { getSession } from "@/lib/session";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session) redirect(homeFor(session));
  return (
    <main className="grid min-h-dvh content-center gap-8 px-4 py-10">
      <Logo className="mx-auto" />
      <div className="card animate-rise mx-auto w-full max-w-md sm:p-8">{children}</div>
      <p className="text-muted mx-auto max-w-md text-center text-sm text-balance">
        Schedule to nine platforms, follow your numbers, and answer everyone from one inbox.
      </p>
    </main>
  );
}
