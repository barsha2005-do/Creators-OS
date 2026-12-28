"use client";

import { useSearchParams } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/panel";
import { useSession } from "@/lib/use-session";
import { Composer } from "./composer";

export function CreatePost() {
  const { canEdit } = useSession();
  // Links from the best posting times carry a moment, in milliseconds.
  const startAt = Number(useSearchParams().get("at"));
  return (
    <>
      <PageHeader title="Create Post" subtitle="Publish across multiple platforms" />
      {canEdit ? (
        <Composer startAt={startAt} />
      ) : (
        <div className="card">
          <EmptyState title="You can view, but not post">Ask the workspace owner for the editor role.</EmptyState>
        </div>
      )}
    </>
  );
}
