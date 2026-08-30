export type Platform = "tiktok" | "youtube" | "twitter" | "instagram";
export type JobStatus = "idle" | "processing" | "success" | "error";

export interface JobState {
  status: JobStatus;
  progress: number;
  logs: string[];
  fileName: string;
  fileSize: string;
  error?: string;
  downloadUrl?: string;
}

export interface UtilityTool {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "pdf" | "image" | "audio";
  availability?: "available" | "coming-soon";
}

export const tools: UtilityTool[] = [
  { id: "vid-mp3", title: "Video → MP3", description: "Extract audio from any video", icon: "AudioLines", category: "audio" },
  { id: "img-convert", title: "Image Converter", description: "WebP, PNG, JPG — any direction", icon: "ImageDown", category: "image" },
  { id: "img-compress", title: "Image Compressor", description: "Reduce file size, keep quality", icon: "Shrink", category: "image" },
  { id: "pdf-merge", title: "Merge / Split PDF", description: "Combine or separate PDF pages", icon: "FileStack", category: "pdf" },
  { id: "pdf-csv", title: "PDF → CSV", description: "Extract tables to spreadsheet", icon: "Sheet", category: "pdf", availability: "coming-soon" },
  { id: "pdf-text", title: "PDF → Text (OCR)", description: "Extract text from scanned docs", icon: "ScanText", category: "pdf", availability: "coming-soon" },
];

export function detectPlatform(url: string): Platform | null {
  if (!url.trim()) {
    return null;
  }

  try {
    const parsed = new URL(url.trim());

    if (
      parsed.protocol !== "https:" ||
      parsed.username !== "" ||
      parsed.password !== "" ||
      (parsed.port !== "" && parsed.port !== "443")
    ) {
      return null;
    }

    const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
    const path = parsed.pathname;
    const mediaId = (value: string | null) => value !== null && /^[A-Za-z0-9_-]{6,64}$/.test(value);
    const numericId = (value: string | null) => value !== null && /^\d+$/.test(value);

    if (host === "youtu.be") {
      return /^\/[A-Za-z0-9_-]{6,64}\/?$/.test(path) ? "youtube" : null;
    }

    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      const isWatch = path === "/watch" && mediaId(parsed.searchParams.get("v"));
      const isShortOrEmbed = /^\/(?:shorts|embed)\/[A-Za-z0-9_-]{6,64}\/?$/.test(path);
      return isWatch || isShortOrEmbed ? "youtube" : null;
    }

    if (["vm.tiktok.com", "vt.tiktok.com"].includes(host)) {
      return /^\/[A-Za-z0-9_-]+\/?$/.test(path) ? "tiktok" : null;
    }

    if (["tiktok.com", "www.tiktok.com", "m.tiktok.com"].includes(host)) {
      const isVideo = /^\/@[A-Za-z0-9_.-]+\/video\/\d+\/?$/.test(path);
      const isVideoQuery = /^\/@[A-Za-z0-9_.-]+\/video\/?$/.test(path) && numericId(parsed.searchParams.get("id"));
      const isLegacy = /^\/t\/[A-Za-z0-9_-]+\/\d+\/?$/.test(path);
      return isVideo || isVideoQuery || isLegacy ? "tiktok" : null;
    }

    if (["instagram.com", "www.instagram.com"].includes(host)) {
      return /^\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?$/.test(path) ? "instagram" : null;
    }

    if (["twitter.com", "www.twitter.com", "mobile.twitter.com", "x.com", "www.x.com", "mobile.x.com"].includes(host)) {
      const isStatus = /^\/[A-Za-z0-9_]+\/status\/\d+\/?$/.test(path);
      const isStatusQuery = /^\/[A-Za-z0-9_]+\/status\/?$/.test(path) && numericId(parsed.searchParams.get("id"));
      return isStatus || isStatusQuery ? "twitter" : null;
    }

    return null;
  } catch {
    return null;
  }
}

export function getLinkValidationMessage(url: string, shouldValidate: boolean): string | null {
  const normalizedUrl = url.trim();

  if (!shouldValidate || normalizedUrl === "" || detectPlatform(normalizedUrl)) {
    return null;
  }

  try {
    const parsed = new URL(normalizedUrl);

    if (parsed.protocol !== "https:") {
      return "Use a secure HTTPS link.";
    }
  } catch {
    return "That doesn’t look like a valid link.";
  }

  return "Paste a public TikTok, YouTube, Instagram, or X video link.";
}
