import { platformSchema } from "@postroom/shared";
import type { Metadata } from "next";
import { ConnectResult } from "@/features/channels/connect-result";
import { Settings } from "@/features/settings/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function Page({ searchParams }: PageProps<"/settings">) {
  const query = await searchParams;
  const platform = platformSchema.safeParse(query.platform);
  return (
    <Settings
      notice={
        platform.success && (
          <ConnectResult platform={platform.data} error={query.error === undefined ? undefined : String(query.error)} />
        )
      }
    />
  );
}
