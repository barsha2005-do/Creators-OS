import type { MediaDto, PlatformId } from "@postroom/shared";
import { ImageIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PlatformBadge } from "@/components/badge";
import { useSession } from "@/lib/use-session";

/** Roughly how the post reads. Every platform lays it out a little differently. */
export function LivePreview({
  title,
  body,
  media,
  platforms,
}: {
  title: string;
  body: string;
  media: MediaDto[];
  platforms: PlatformId[];
}) {
  const name = useSession().workspace?.name ?? "";
  const [first] = media;
  return (
    <>
      <div className="well space-y-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Avatar name={name} size="small" />
          {name}
        </p>
        <div className="bg-line/60 relative grid aspect-video place-items-center overflow-hidden rounded-lg">
          {!first && <ImageIcon aria-hidden className="text-muted size-8" />}
          {first?.kind === "image" && <img src={first.url} alt={first.name} className="size-full object-cover" />}
          {first?.kind === "video" && (
            <video src={first.url} muted preload="metadata" aria-label={first.name} className="size-full object-cover" />
          )}
          {media.length > 1 && (
            <span className="absolute right-2 bottom-2 rounded-full bg-black/70 px-2 text-xs font-medium text-white">
              1 of {media.length}
            </span>
          )}
        </div>
        {title && <p className="text-sm font-semibold wrap-anywhere">{title}</p>}
        <p className={`line-clamp-6 text-sm wrap-anywhere whitespace-pre-wrap ${body ? "" : "text-muted"}`}>
          {body || "Your caption will appear here…"}
        </p>
      </div>
      {platforms.length > 0 && (
        <p className="mt-3 flex flex-wrap gap-1.5">
          {platforms.map((platform) => (
            <PlatformBadge key={platform} platform={platform} />
          ))}
        </p>
      )}
    </>
  );
}
