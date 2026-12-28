import { TEAM_ROLES, type TeamRole } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { useToast } from "@/components/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { keys } from "@/lib/queries";
import { ROLES } from "./roles";

export function InviteForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("editor");
  const invite = useMutation({
    mutationFn: () => api("/team/invitations", "POST", { email, role }),
    onSuccess: async () => {
      toast(`Invited ${email.trim()}`);
      onDone();
      await queryClient.invalidateQueries({ queryKey: keys.team });
    },
  });
  const error = invite.error
    ? ((invite.error instanceof ApiError && invite.error.fields.email) || errorMessage(invite.error))
    : undefined;
  return (
    <form
      noValidate
      className="border-line mb-4 space-y-4 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        invite.mutate();
      }}
    >
      <Field label="Email" error={error} hint="They join by signing in to Postroom with this address.">
        {(control) => (
          <input
            {...control}
            type="email"
            autoFocus
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
      </Field>
      <Field label="Role" hint={ROLES[role].can}>
        {(control) => (
          <select {...control} className="input" value={role} onChange={(event) => setRole(event.target.value as TeamRole)}>
            {TEAM_ROLES.map((id) => (
              <option key={id} value={id}>
                {ROLES[id].label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={invite.isPending}>
          Send invitation
        </Button>
        <Button variant="quiet" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
