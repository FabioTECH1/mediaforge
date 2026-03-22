import type { Platform } from "@/lib/mock";

const config: Record<Platform, { label: string; color: string }> = {
  tiktok: { label: "TikTok", color: "bg-pink-500/15 text-pink-400 border-pink-500/20" },
  youtube: { label: "YouTube", color: "bg-red-500/15 text-red-400 border-red-500/20" },
  twitter: { label: "X / Twitter", color: "bg-sky-500/15 text-sky-400 border-sky-500/20" },
  instagram: { label: "Instagram", color: "bg-amber-500/15 text-amber-400 border-amber-500/20" },
  generic: { label: "Link", color: "bg-muted text-muted-foreground border-border" },
};

export function PlatformBadge({ platform }: { platform: Platform }) {
  const c = config[platform];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${c.color}`}>
      {c.label}
    </span>
  );
}
