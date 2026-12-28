import { PLATFORMS, type ConnectError, type PlatformId } from "@postroom/shared";

function explain(platform: PlatformId, error: string): string {
  const { name } = PLATFORMS[platform];
  const messages: Record<ConnectError, string> = {
    denied: `${name} was not connected because the sign-in was cancelled.`,
    expired: `The ${name} sign-in took too long or was opened twice. Connect it again.`,
    no_destination:
      platform === "facebook"
        ? "Facebook only allows posting to Pages, and this account has none. Create a Page, or allow Postroom to use it."
        : "Create a board on Pinterest first, then connect again.",
    failed: `${name} did not complete the sign-in. Try again in a few minutes.`,
  };
  return messages[error as ConnectError] ?? messages.failed;
}

/** Tells the creator how the trip to the platform's sign-in page ended. */
export function ConnectResult({ platform, error }: { platform: PlatformId; error: string | undefined }) {
  return error ? (
    <p role="alert" className="bg-danger-wash text-danger rounded-lg px-4 py-3">
      {explain(platform, error)}
    </p>
  ) : (
    <p role="status" className="bg-primary-wash text-primary rounded-lg px-4 py-3 font-semibold">
      {PLATFORMS[platform].name} connected
    </p>
  );
}
