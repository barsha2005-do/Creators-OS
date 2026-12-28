import { ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function Panel({
  title,
  icon: Icon,
  action,
  children,
  className = "",
}: {
  title?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="flex items-center gap-2">
            {Icon && <Icon aria-hidden className="size-4" />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} className="text-primary flex items-center gap-1 text-sm hover:underline">
      View all <ArrowUpRight aria-hidden className="size-3.5" />
    </Link>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="text-muted mt-1 text-sm">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <div className="text-muted mx-auto mt-1 max-w-sm text-sm">{children}</div>
    </div>
  );
}
