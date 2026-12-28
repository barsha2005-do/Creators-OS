import { FileText, MessageSquare, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useRef, useState, type ReactNode } from "react";
import { statusLabel } from "@/features/posts/post-status";
import { useSearch } from "@/lib/queries";
import { useDismiss } from "@/lib/use-dismiss";
import { useSession } from "@/lib/use-session";

const PAGES = [
  { href: "/dashboard", label: "Dashboard", words: "home followers overview" },
  { href: "/analytics", label: "Analytics", words: "views likes comments engagement numbers followers" },
  { href: "/ai-assistant", label: "AI Assistant", words: "captions hashtags tips best time" },
  { href: "/team", label: "Team", words: "members invite roles activity" },
  { href: "/settings", label: "Settings", words: "platforms accounts connect profile theme email" },
];

function Results({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="py-1">
      <h2 className="text-muted px-3 py-1 text-xs font-medium tracking-normal">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

const ROW = "hover:bg-sunken flex min-h-10 items-center gap-3 rounded-lg px-3 py-1.5 text-sm -outline-offset-2";

export function SearchBox() {
  const { workspace } = useSession();
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(term.trim());
  const search = useSearch(query);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(container, open, close);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const choose = () => {
    setOpen(false);
    setTerm("");
  };
  const word = query.toLowerCase();
  const pages = workspace
    ? PAGES.filter(({ label, words }) => `${label} ${words}`.toLowerCase().includes(word)).slice(0, 3)
    : [];
  const { posts = [], conversations = [] } = search.data ?? {};
  const isEmpty = pages.length + posts.length + conversations.length === 0;

  return (
    <div ref={container} className="relative min-w-0 flex-1 sm:max-w-sm">
      <Search aria-hidden className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
      <input
        ref={input}
        type="search"
        autoComplete="off"
        aria-label="Search posts, analytics and messages"
        aria-expanded={open && query.length >= 2}
        role="combobox"
        aria-controls="search-results"
        placeholder="Search posts, analytics, messages…"
        className="bg-sunken w-full rounded-lg py-2 pr-3 pl-9 text-sm text-ellipsis"
        value={term}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setTerm(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== "ArrowDown") return;
          const first = container.current?.querySelector<HTMLAnchorElement>("#search-results a");
          if (!first) return;
          event.preventDefault();
          if (event.key === "Enter") first.click();
          else first.focus();
        }}
      />
      {open && query.length >= 2 && (
        <div
          id="search-results"
          className="bg-surface shadow-lift fixed inset-x-4 top-14 z-40 max-h-[70dvh] overflow-y-auto rounded-xl p-2 sm:absolute sm:inset-x-0 sm:top-11"
        >
          {pages.length > 0 && (
            <Results title="Pages">
              {pages.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} onClick={choose} className={ROW}>
                    {label}
                  </Link>
                </li>
              ))}
            </Results>
          )}
          {posts.length > 0 && (
            <Results title="Posts">
              {posts.map(({ id, label, status }) => (
                <li key={id}>
                  <Link href={`/posts/${id}`} onClick={choose} className={ROW}>
                    <FileText aria-hidden className="text-muted size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="text-muted text-xs">{statusLabel(status)}</span>
                  </Link>
                </li>
              ))}
            </Results>
          )}
          {conversations.length > 0 && (
            <Results title="Messages">
              {conversations.map(({ href, name, preview }) => (
                <li key={href}>
                  <Link href={href} onClick={choose} className={ROW}>
                    <MessageSquare aria-hidden className="text-muted size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      {name} <span className="text-muted">{preview}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </Results>
          )}
          {isEmpty && (
            <p role="status" className="text-muted px-3 py-2 text-sm">
              {search.isFetching ? "Searching…" : search.isError ? "Search is not available right now." : `Nothing found for “${query}”`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
