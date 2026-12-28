import { TEAM_ROLES, type MemberDto, type TeamRole } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { keys } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { ROLES } from "./roles";

export function MemberRow({ member }: { member: MemberDto }) {
  const { canManage } = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const name = member.name ?? member.email;
  const onError = (error: Error) => toast(errorMessage(error), "error");

  const changeRole = useMutation({
    mutationFn: (role: TeamRole) => api(`/team/${member.id}`, "PUT", { role }),
    onSuccess: async (_, role) => {
      await queryClient.invalidateQueries({ queryKey: keys.team });
      toast(`${name} is now ${ROLES[role].label.toLowerCase()}`);
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: () => api(`/team/${member.id}`, "DELETE"),
    onSuccess: async () => {
      // Leaving closes the workspace, so start again from the home page.
      if (member.isYou) return window.location.assign("/");
      await queryClient.invalidateQueries({ queryKey: keys.team });
      toast(member.joined ? `${name} removed` : "Invitation withdrawn");
    },
    onError,
  });

  const isOwner = member.role === "owner";
  const verb = member.isYou ? "Leave team" : member.joined ? "Remove" : "Withdraw";
  return (
    <li className="well">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={name} />
        <div className="min-w-0 flex-1 basis-40 text-sm">
          <p className="truncate font-medium">
            {name}
            {member.isYou && <span className="text-muted font-normal"> (you)</span>}
          </p>
          <p className="text-muted truncate">
            {member.joined
              ? `${member.email} · ${member.posts} ${member.posts === 1 ? "post" : "posts"}`
              : "Invitation sent"}
          </p>
        </div>
        {canManage && !isOwner && !member.isYou ? (
          <select
            aria-label={`Role of ${name}`}
            className="input w-auto! py-1! text-sm"
            value={changeRole.isPending ? changeRole.variables : member.role}
            disabled={changeRole.isPending}
            onChange={(event) => changeRole.mutate(event.target.value as TeamRole)}
          >
            {TEAM_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLES[role].label}
              </option>
            ))}
          </select>
        ) : (
          <Badge tone={isOwner ? "primary" : "neutral"}>{ROLES[member.role].label}</Badge>
        )}
        {!isOwner && (canManage || member.isYou) && (
          <Button
            variant="danger"
            size="small"
            className="px-2!"
            aria-label={`${verb}: ${name}`}
            title={verb}
            onClick={() => setConfirming(true)}
          >
            <X aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      {confirming && (
        <div className="mt-3">
          <Confirm
            question={member.isYou ? "Leave this team? You lose access at once." : `${verb} ${name}?`}
            action={verb}
            busy={remove.isPending}
            onConfirm={() => remove.mutate()}
            onCancel={() => setConfirming(false)}
          />
        </div>
      )}
    </li>
  );
}
