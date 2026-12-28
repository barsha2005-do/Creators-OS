import {
  findPlatformIssues,
  PLATFORM_IDS,
  PLATFORMS,
  type ChannelDto,
  type PlatformId,
  type PostContent,
} from "@postroom/shared";
import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { PlatformIcon } from "@/components/platform-icon";

export function PlatformPicker({
  channels,
  selected,
  content,
  error,
  onChange,
}: {
  channels: ChannelDto[];
  selected: PlatformId[];
  content: PostContent;
  error: string | undefined;
  onChange: (platforms: PlatformId[]) => void;
}) {
  const noteId = useId();
  const handles = new Map(
    channels.filter(({ status }) => status === "connected").map((channel) => [channel.platform, channel.handle]),
  );
  const connected = PLATFORM_IDS.filter((platform) => handles.has(platform));
  // A draft can still name a platform that was disconnected later.
  const listed = PLATFORM_IDS.filter((platform) => handles.has(platform) || selected.includes(platform));
  const allSelected = connected.length > 0 && connected.every((platform) => selected.includes(platform));

  return (
    <fieldset>
      <legend className="sr-only">Platforms</legend>
      {connected.length > 1 && (
        <button
          type="button"
          onClick={() => onChange(allSelected ? [] : connected)}
          className="text-primary mb-2 text-sm font-medium"
        >
          {allSelected ? "Clear all" : "Select all"}
        </button>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {listed.map((platform) => {
          const isSelected = selected.includes(platform);
          const handle = handles.get(platform);
          const issues = handle ? findPlatformIssues(platform, content) : ["Connect this account first"];
          return (
            <label
              key={platform}
              className="border-line has-checked:border-primary has-checked:bg-primary-wash hover:border-primary flex cursor-pointer items-start gap-3 rounded-lg border p-3"
            >
              <input
                type="checkbox"
                aria-label={PLATFORMS[platform].name}
                aria-describedby={`${noteId}-${platform}`}
                className="accent-primary mt-1 size-4"
                checked={isSelected}
                onChange={() =>
                  onChange(isSelected ? selected.filter((id) => id !== platform) : [...selected, platform])
                }
              />
              <span className="min-w-0 flex-1 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <PlatformIcon platform={platform} />
                  {PLATFORMS[platform].name}
                </span>
                <span id={`${noteId}-${platform}`} className="block">
                  {!isSelected && handle && <span className="text-muted block truncate">@{handle}</span>}
                  {isSelected && issues.length === 0 && (
                    <span className="text-primary flex items-center gap-1">
                      <CircleCheck aria-hidden className="size-3.5" /> Ready
                    </span>
                  )}
                  {isSelected &&
                    issues.map((issue) => (
                      <span key={issue} className="text-danger flex items-start gap-1">
                        <CircleAlert aria-hidden className="mt-1 size-3.5 shrink-0" /> {issue}
                      </span>
                    ))}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      <p className="text-muted mt-3 text-sm">
        {connected.length === 0 ? "No accounts connected yet. " : "Missing one? "}
        <Link href="/settings" className="text-primary font-medium underline">
          Connect an account
        </Link>
      </p>
    </fieldset>
  );
}
