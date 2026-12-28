import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Pages opened from an email. They work whether or not the person is signed in. */
export default function LinkLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-16">
      <Link href="/" className="w-fit">
        <Logo />
      </Link>
      <div className="card sm:p-8">{children}</div>
    </main>
  );
}
