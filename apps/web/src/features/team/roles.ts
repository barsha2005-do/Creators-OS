import type { WorkspaceRole } from "@postroom/shared";

export const ROLES: Record<WorkspaceRole, { label: string; can: string }> = {
  owner: { label: "Owner", can: "Can do everything." },
  admin: { label: "Admin", can: "Can post, connect accounts and manage the team." },
  editor: { label: "Editor", can: "Can write, schedule and delete posts, and answer the audience." },
  viewer: { label: "Viewer", can: "Can look at posts, messages and numbers." },
};
