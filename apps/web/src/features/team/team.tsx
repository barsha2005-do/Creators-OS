"use client";

import { Activity, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/button";
import { EmptyState, PageHeader, Panel } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { formatAgo } from "@/lib/format";
import { useActivity, useTeam } from "@/lib/queries";
import { useNow } from "@/lib/use-now";
import { useSession } from "@/lib/use-session";
import { InviteForm } from "./invite-form";
import { MemberRow } from "./member-row";

function RecentActivity() {
  const now = useNow(30_000);
  return (
    <Panel title="Recent Activity" icon={Activity} className="animate-rise">
      <QueryBoundary query={useActivity()}>
        {(entries) =>
          entries.length === 0 ? (
            <EmptyState title="Nothing yet">What the team posts and changes is listed here.</EmptyState>
          ) : (
            <ol className="border-line ml-1 space-y-4 border-l">
              {entries.map(({ id, actor, summary, createdAt }) => (
                <li key={id} className="relative pl-5 text-sm">
                  <span aria-hidden className="bg-primary absolute top-1.5 -left-[4.5px] size-2 rounded-full" />
                  <p className="wrap-anywhere">
                    <strong className="font-semibold">{actor}</strong> {summary}
                  </p>
                  <p className="text-muted text-xs">{formatAgo(createdAt, now)}</p>
                </li>
              ))}
            </ol>
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

export function Team() {
  const { canManage } = useSession();
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Manage your team and track activity"
        action={
          canManage &&
          !inviting && (
            <Button onClick={() => setInviting(true)}>
              <UserPlus aria-hidden className="size-4" />
              Invite
            </Button>
          )
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Members" icon={Users} className="animate-rise">
          {inviting && <InviteForm onDone={() => setInviting(false)} />}
          <QueryBoundary query={useTeam()}>
            {(members) => (
              <ul className="space-y-3">
                {members.map((member) => (
                  <MemberRow key={member.id} member={member} />
                ))}
              </ul>
            )}
          </QueryBoundary>
        </Panel>
        <RecentActivity />
      </div>
    </>
  );
}
