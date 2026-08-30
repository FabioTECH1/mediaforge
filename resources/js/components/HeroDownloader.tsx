import { useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Clipboard, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectPlatform, type Platform } from "@/lib/mock";
import { PlatformBadge } from "./PlatformBadge";
import { VideoDownloadOptions, type VideoDownloadOpts } from "@/components/tool-options/VideoDownloadOptions";

interface Props {
  onSubmit: () => void;
  isProcessing: boolean;
  url: string;
  setUrl: (url: string) => void;
  videoOpts: VideoDownloadOpts;
  setVideoOpts: (opts: VideoDownloadOpts) => void;
}

export function HeroDownloader({ onSubmit, isProcessing, url, setUrl, videoOpts, setVideoOpts }: Props) {
  const detected = detectPlatform(url);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch {
      // clipboard denied
    }
  }, [setUrl]);

  const handleSubmit = () => {
    if (detected && !isProcessing) {
      onSubmit();
    }
  };

  return (
    <section className="relative overflow-hidden px-4 py-14 sm:px-6 sm:py-20 md:py-28">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[340px] w-[340px] rounded-full bg-primary/8 blur-[100px]" />
      </div>

      <div className="container relative z-10 mx-auto max-w-2xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Download · Convert · Extract
          </p>
          <h1 className="text-3xl font-extrabold leading-[1.08] sm:text-4xl md:text-5xl lg:text-6xl">
            Media tools that
            <br />
            <span className="text-primary">just work.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted-foreground sm:text-base md:text-lg">
            Paste any link from TikTok, YouTube, X, or Instagram.
            We handle the rest.
          </p>
        </motion.div>

        <motion.div
          className="mt-8 sm:mt-10"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="relative rounded-xl border border-border bg-card p-2 shadow-lg shadow-black/20 transition-shadow focus-within:shadow-primary/10 focus-within:ring-1 focus-within:ring-primary/40">
            <div className="flex items-center gap-1.5">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                placeholder="Paste a video or media URL…"
                className="h-12 min-w-0 flex-1 bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none md:text-base"
              />

              <Button variant="ghost" size="icon" onClick={handlePaste} className="shrink-0" aria-label="Paste from clipboard">
                <Clipboard className="h-4 w-4" />
              </Button>

              <Button
                variant="hero"
                size="lg"
                onClick={handleSubmit}
                disabled={!detected || isProcessing}
                className="shrink-0"
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">{isProcessing ? "Processing" : "Download"}</span>
              </Button>
            </div>

            <AnimatePresence mode="wait">
              {detected && (
                <motion.div
                  key={detected}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-2 px-3 pt-2 pb-2">
                    <PlatformBadge platform={detected} />
                    <span className="text-xs text-muted-foreground">Detected</span>
                  </div>
                  <div className="pb-2 text-left">
                    <VideoDownloadOptions options={videoOpts} onChange={setVideoOpts} disabled={isProcessing} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
