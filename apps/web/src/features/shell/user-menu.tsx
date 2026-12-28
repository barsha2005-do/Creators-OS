import { useMutation } from "@tanstack/react-query";
import { Check, LogOut } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import type { Theme } from "@/lib/preferences";
import { useDismiss } from "@/lib/use-dismiss";
import { useSession } from "@/lib/use-session";
import { ThemeChoice } from "./theme-choice";

const ROW = "hover:bg-sunken flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm";

export function UserMenu({ startTheme }: { startTheme: Theme }) {
  const { user, workspace, workspaces } = useSession();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useDismiss(
    container,
    open,
    useCallback(() => setOpen(false), []),
  );
  const onError = (error: Error) => toast(errorMessage(error), "error");
  // Both end in a full page load, which drops everything cached for the old account or workspace.
  const signOut = useMutation({
    mutationFn: () => api("/auth/logout", "POST"),
    onSuccess: () => window.location.assign("/login"),
    onError,
  });
  const switchTo = useMutation({
    mutationFn: (workspaceId: string) => api("/workspace", "PUT", { workspaceId }),
    onSuccess: () => window.location.assign("/"),
    onError,
  });

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen(!open)}
        className="grid size-10 place-items-center rounded-full"
      >
        <Avatar name={user.name} size="small" />
      </button>
      {open && (
        <div className="bg-surface shadow-lift absolute top-12 right-0 z-40 w-72 rounded-xl p-2">
          <div className="px-3 py-2 text-sm">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="text-muted truncate">@{user.handle}</p>
          </div>
          {workspaces.length > 1 && (
            <div role="group" aria-label="Workspace" className="border-line border-t py-2">
              <p aria-hidden className="text-muted px-3 pb-1 text-xs font-medium">
                Workspace
              </p>
              {workspaces.map(({ id, name, role }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={id === workspace?.id ? "true" : undefined}
                  disabled={switchTo.isPending || switchTo.isSuccess || id === workspace?.id}
                  onClick={() => switchTo.mutate(id)}
                  className={ROW}
                >
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="text-muted text-xs">{role}</span>
                  {id === workspace?.id && <Check aria-hidden className="text-primary size-4" />}
                </button>
              ))}
            </div>
          )}
          <div className="border-line border-t px-1 py-3">
            <ThemeChoice start={startTheme} />
          </div>
          <div className="border-line border-t pt-2">
            <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className={ROW}>
              <LogOut aria-hidden className="size-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
