import { PLATFORMS, type PlatformId } from "@postroom/shared";
import type { IconType } from "react-icons";
import {
  FaFacebookF,
  FaInstagram,
  FaLinkedinIn,
  FaPinterestP,
  FaRedditAlien,
  FaThreads,
  FaTiktok,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";

const ICONS: Record<PlatformId, IconType> = {
  instagram: FaInstagram,
  youtube: FaYoutube,
  x: FaXTwitter,
  linkedin: FaLinkedinIn,
  reddit: FaRedditAlien,
  facebook: FaFacebookF,
  tiktok: FaTiktok,
  threads: FaThreads,
  pinterest: FaPinterestP,
};

/** Decorative: always place it next to the platform's name. */
export function PlatformIcon({ platform, className = "size-4" }: { platform: PlatformId; className?: string }) {
  const Icon = ICONS[platform];
  return <Icon aria-hidden className={`shrink-0 ${className}`} />;
}

export function PlatformIcons({ platforms }: { platforms: PlatformId[] }) {
  return (
    <span className="text-muted inline-flex flex-wrap items-center gap-2">
      <span className="sr-only">{platforms.map((platform) => PLATFORMS[platform].name).join(", ")}</span>
      {platforms.map((platform) => (
        <PlatformIcon key={platform} platform={platform} />
      ))}
    </span>
  );
}
