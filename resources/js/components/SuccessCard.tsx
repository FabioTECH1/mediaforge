import { motion } from "framer-motion";
import { Download, RotateCcw, Share2, Play, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
  onReset: () => void;
}

export function SuccessCard({ job, onReset }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-accent/20 bg-card p-4 shadow-lg shadow-accent/5 sm:p-6"
    >
      {job.downloadUrl ? (
        <div className="mb-5 overflow-hidden rounded-lg border border-border bg-black">
          {job.fileName?.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? (
            <img
              src={job.downloadUrl}
              alt={job.fileName || 'Preview'}
              className="h-40 w-full object-contain sm:h-48"
            />
          ) : job.fileName?.match(/\.(mp3|m4a|wav|flac|aac|ogg)$/i) ? (
            <div className="flex aspect-video w-full items-center justify-center p-6 bg-secondary/20">
              <audio
                controls
                className="w-full max-w-md"
                src={job.downloadUrl}
                preload="metadata"
              >
                Your browser does not support the audio element.
              </audio>
            </div>
          ) : (
            <video
              controls
              className="aspect-video w-full"
              src={job.downloadUrl}
              preload="metadata"
            >
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      ) : (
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
      )}

      <div className="mb-5 flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold">Ready to download</h3>
          <p
            className="mt-1 truncate text-sm text-muted-foreground"
            title={job.fileName}
          >
            {job.fileName || "Your media is ready"}
          </p>
        </div>
        {job.fileSize && (
          <span className="mt-1 shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
            {job.fileSize}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant="accent"
          size="lg"
          className="h-12 flex-1 text-base font-semibold"
          onClick={() => {
            if (job.downloadUrl) {
              const a = document.createElement('a');
              a.href = job.downloadUrl;
              a.download = job.fileName || 'download';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }
          }}
          disabled={!job.downloadUrl}
        >
          <Download className="h-5 w-5" />
          Download Now
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="h-12 flex-1 text-base font-semibold"
          onClick={async () => {
            try {
              const shareUrl = job.downloadUrl
                ? new URL(job.downloadUrl, window.location.origin).toString()
                : undefined;

              if (navigator.share) {
                await navigator.share({
                  title: job.fileName,
                  text: `Check out this media: ${job.fileName}`,
                  url: shareUrl,
                });
              } else if (shareUrl) {
                await navigator.clipboard.writeText(shareUrl);
                alert('Download link copied to clipboard!');
              }
            } catch {
              // user cancelled share dialog
            }
          }}
          disabled={!job.downloadUrl}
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
