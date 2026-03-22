export type Platform = "tiktok" | "youtube" | "twitter" | "instagram" | "generic";
export type JobStatus = "idle" | "processing" | "success" | "error";

export interface JobState {
  status: JobStatus;
  progress: number;
  logs: string[];
  fileName: string;
  fileSize: string;
  error?: string;
}

export interface UtilityTool {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "pdf" | "image" | "audio";
}

export const tools: UtilityTool[] = [
  { id: "pdf-merge", title: "Merge / Split PDF", description: "Combine or separate PDF pages", icon: "FileStack", category: "pdf" },
  { id: "pdf-csv", title: "PDF → CSV", description: "Extract tables to spreadsheet", icon: "Sheet", category: "pdf" },
  { id: "pdf-text", title: "PDF → Text (OCR)", description: "Extract text from scanned docs", icon: "ScanText", category: "pdf" },
  { id: "img-convert", title: "Image Converter", description: "WebP, PNG, JPG — any direction", icon: "ImageDown", category: "image" },
  { id: "img-compress", title: "Image Compressor", description: "Reduce file size, keep quality", icon: "Shrink", category: "image" },
  { id: "vid-mp3", title: "Video → MP3", description: "Extract audio from any video", icon: "AudioLines", category: "audio" },
];

export function detectPlatform(url: string): Platform | null {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube";
  if (lower.includes("twitter.com") || lower.includes("x.com")) return "twitter";
  if (lower.includes("instagram.com")) return "instagram";
  if (lower.startsWith("http")) return "generic";
  return null;
}

const platformLogs: Record<Platform, string[]> = {
  tiktok: [
    "Connecting to TikTok API…",
    "Fetching video metadata…",
    "Stripping watermark…",
    "Encoding HD stream…",
    "Finalizing download…",
  ],
  youtube: [
    "Resolving YouTube player…",
    "Extracting stream URLs…",
    "Selecting best quality (1080p)…",
    "Downloading segments…",
    "Merging audio + video…",
  ],
  twitter: [
    "Authenticating with X API…",
    "Fetching media variants…",
    "Selecting highest bitrate…",
    "Downloading media…",
    "Processing complete…",
  ],
  instagram: [
    "Connecting to Instagram CDN…",
    "Resolving media endpoint…",
    "Downloading content…",
    "Stripping metadata…",
    "Packaging file…",
  ],
  generic: [
    "Analyzing URL…",
    "Detecting media type…",
    "Initiating download…",
    "Buffering stream…",
    "Finalizing…",
  ],
};

export function simulateDownload(
  platform: Platform,
  onUpdate: (state: Partial<JobState>) => void,
  onComplete: () => void
) {
  const logs = platformLogs[platform];
  let i = 0;

  const interval = setInterval(() => {
    if (i < logs.length) {
      const progress = Math.round(((i + 1) / logs.length) * 100);
      const estimatedSize = `${(3.2 + i * 1.8).toFixed(1)} MB`;
      onUpdate({
        progress,
        logs: logs.slice(0, i + 1),
        fileSize: estimatedSize,
      });
      i++;
    } else {
      clearInterval(interval);
      onUpdate({ status: "success", progress: 100 });
      onComplete();
    }
  }, 900);

  return () => clearInterval(interval);
}
