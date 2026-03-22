import { useState } from "react";
import { motion } from "framer-motion";
import { Download, RotateCcw, Share2, Play, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideoDownloadOptions, defaultVideoDownloadOpts, type VideoDownloadOpts } from "@/components/tool-options/VideoDownloadOptions";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
  onReset: () => void;
}

export function SuccessCard({ job, onReset }: Props) {
  const [videoOpts, setVideoOpts] = useState<VideoDownloadOpts>(defaultVideoDownloadOpts);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-accent/20 bg-card p-6 shadow-lg shadow-accent/5"
    >
      {/* Mock thumbnail */}
      <div className="mb-5 overflow-hidden rounded-lg border border-border bg-secondary">
        <div className="relative flex aspect-video items-center justify-center">
          <Film className="h-10 w-10 text-muted-foreground/40" />
          <div className="absolute bottom-2 right-2 rounded bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
            0:32
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/90 shadow-lg">
              <Play className="h-4 w-4 text-primary-foreground" fill="currentColor" />
            </div>
          </div>
        </div>
      </div>

      <div className="mb-5">
        <h3 className="text-lg font-bold">Ready to download</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {job.fileName} · {job.fileSize}
        </p>
      </div>

      {/* Quality & audio-only options */}
      <div className="mb-5">
        <VideoDownloadOptions options={videoOpts} onChange={setVideoOpts} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="accent" size="lg" className="h-12 flex-1 text-base font-semibold">
          <Download className="h-5 w-5" />
          {videoOpts.audioOnly ? "Download MP3" : `Download ${videoOpts.quality}`}
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="h-12 flex-1 text-base font-semibold"
          onClick={async () => {
            try {
              if (navigator.share) {
                await navigator.share({ title: job.fileName, text: `Check out this media: ${job.fileName}` });
              } else {
                await navigator.clipboard.writeText(job.fileName);
              }
            } catch {
              // user cancelled share dialog
            }
          }}
        >
          <Share2 className="h-5 w-5" />
          Share
        </Button>
      </div>

      <button
        onClick={onReset}
        className="mt-4 flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <RotateCcw className="h-3 w-3" />
        Convert another
      </button>
    </motion.div>
  );
}
