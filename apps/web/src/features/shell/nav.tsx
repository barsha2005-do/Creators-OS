import {
  BarChart3,
  Bell,
  CalendarClock,
  LayoutDashboard,
  MessageSquare,
  PenSquare,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnreadCounts } from "@/lib/queries";
import { useSession } from "@/lib/use-session";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who sees it. Everyone, if left out. */
  needs?: "workspace" | "editor";
  counts?: "notifications" | "messages";
}

const ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, needs: "workspace" },
  { href: "/create", label: "Create Post", icon: PenSquare, needs: "editor" },
  { href: "/scheduled", label: "Scheduled Posts", icon: CalendarClock, needs: "workspace" },
  { href: "/notifications", label: "Notifications", icon: Bell, counts: "notifications" },
  { href: "/inbox", label: "Unified Inbox", icon: MessageSquare, counts: "messages" },
  { href: "/analytics", label: "Analytics", icon: BarChart3, needs: "workspace" },
  { href: "/ai-assistant", label: "AI Assistant", icon: Sparkles, needs: "workspace" },
  { href: "/team", label: "Team", icon: Users, needs: "workspace" },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { workspace, canEdit } = useSession();
  const unread = useUnreadCounts().data;
  const items = ITEMS.filter(({ needs }) => !needs || (needs === "editor" ? canEdit : workspace));

  return (
    <nav aria-label="Main">
      <p className={`text-muted px-3 pb-2 text-xs font-medium ${collapsed ? "sr-only" : ""}`}>Menu</p>
      <ul className="space-y-1">
        {items.map(({ href, label, icon: Icon, counts }) => {
          const active =
            pathname === href ||
            pathname.startsWith(`${href}/`) ||
            // Single posts are reached from the list.
            (href === "/scheduled" && pathname.startsWith("/posts/"));
          const count = counts ? (unread?.[counts] ?? 0) : 0;
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? label : undefined}
                className={`relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${active ? "bg-primary text-on-primary" : "text-muted hover:bg-sunken hover:text-ink"}`}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
                {count > 0 && (
                  <span
                    className={
                      collapsed
                        ? "bg-accent absolute top-1.5 right-1.5 size-2 rounded-full"
                        : `ml-auto rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-on-primary text-primary" : "bg-accent-wash text-accent"}`
                    }
                  >
                    <span className={collapsed ? "sr-only" : ""}>{count > 99 ? "99+" : count}</span>
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
