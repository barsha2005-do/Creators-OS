import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { keys, useInvitations } from "@/lib/queries";

/** Teams that asked this person to join. */
export function Invitations() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const invitations = useInvitations().data ?? [];
  const onError = (error: Error) => toast(errorMessage(error), "error");
  const accept = useMutation({
    mutationFn: (id: string) => api(`/invitations/${id}/accept`, "POST"),
    // Joining also opens the team's workspace, so everything on screen changes.
    onSuccess: () => window.location.assign("/"),
    onError,
  });
  const decline = useMutation({
    mutationFn: (id: string) => api(`/invitations/${id}`, "DELETE"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.invitations }),
    onError,
  });
  const busy = accept.isPending || accept.isSuccess || decline.isPending;

  return invitations.map(({ id, workspaceName, role }) => (
    <div key={id} role="status" className="bg-primary-wash flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm">
      <p>
        <strong>{workspaceName}</strong> invited you to their team as {role}.
      </p>
      <div className="flex gap-1">
        <Button size="small" disabled={busy} onClick={() => accept.mutate(id)}>
          Join
        </Button>
        <Button size="small" variant="quiet" disabled={busy} onClick={() => decline.mutate(id)}>
          Decline
        </Button>
      </div>
    </div>
  ));
}
