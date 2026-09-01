import type { Platform } from "@/lib/mock";

const config: Record<Platform, { label: string }> = {
  tiktok: { label: "TikTok" },
  youtube: { label: "YouTube" },
  twitter: { label: "X" },
  instagram: { label: "Instagram" },
};

export function PlatformBadge({ platform }: { platform: Platform }) {
  const c = config[platform];
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[#262B31] bg-[#1B1F24] px-2 py-0.5 text-xs font-medium text-[#F2F3F4]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#00F5FC]" />
      {c.label}
    </span>
  );
}
