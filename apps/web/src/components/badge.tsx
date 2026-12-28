import { PLATFORMS, type PlatformId } from "@postroom/shared";
import type { ReactNode } from "react";
import { PlatformIcon } from "./platform-icon";

const TONES = {
  neutral: "bg-line/70 text-ink",
  primary: "bg-primary text-on-primary",
  accent: "bg-accent-wash text-accent",
};

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PlatformBadge({ platform }: { platform: PlatformId }) {
  return (
    <Badge>
      <PlatformIcon platform={platform} className="size-3" />
      {PLATFORMS[platform].name}
    </Badge>
  );
}

const SHOWN = 2;

/** The first platforms by name, the rest as a count. */
export function PlatformBadges({ platforms }: { platforms: PlatformId[] }) {
  const rest = platforms.slice(SHOWN);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {platforms.slice(0, SHOWN).map((platform) => (
        <PlatformBadge key={platform} platform={platform} />
      ))}
      {rest.length > 0 && (
        <Badge>
          <span aria-hidden>+{rest.length}</span>
          <span className="sr-only">and {rest.map((platform) => PLATFORMS[platform].name).join(", ")}</span>
        </Badge>
      )}
    </span>
  );
}
