import type { MediaDto } from "@postroom/shared";

export function MediaPreview({ media, className = "" }: { media: MediaDto; className?: string }) {
  const classes = `bg-sunken max-h-80 w-full rounded-lg object-contain ${className}`;
  return media.kind === "video" ? (
    <video src={media.url} controls preload="metadata" aria-label={media.name} className={classes} />
  ) : (
    // Uploads need the session cookie, which the image optimizer does not send.
    <img src={media.url} alt={media.name} className={classes} />
  );
}
