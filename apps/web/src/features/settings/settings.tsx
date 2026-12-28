"use client";

import type { ReactNode } from "react";
import { PageHeader } from "@/components/panel";
import { ConnectedPlatforms } from "@/features/channels/connected-platforms";
import { useSession } from "@/lib/use-session";
import { NotificationSettings } from "./notification-settings";
import { ProfileForm } from "./profile-form";

export function Settings({ notice }: { notice: ReactNode }) {
  const { workspace } = useSession();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Settings" subtitle="Manage your account and preferences" />
      <div className="space-y-5">
        {notice}
        <ProfileForm />
        {workspace && <ConnectedPlatforms />}
        <NotificationSettings />
      </div>
    </div>
  );
}
