import { motion } from "framer-motion";
import { Download, RotateCcw, Share2, Play, Film, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
  onReset: () => void;
}

export function SuccessCard({ job, onReset }: Props) {
  const extension = job.fileName.includes(".")
    ? job.fileName.split(".").pop()?.trim().toUpperCase()
    : "MEDIA";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-6"
    >
      {job.downloadUrl ? (
        <div className="mb-5 overflow-hidden rounded-lg border border-[#262B31] bg-[#0B0D10]">
          {job.fileName?.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? (
            <img
              src={job.downloadUrl}
              alt={job.fileName || 'Preview'}
              className="max-h-56 w-full object-contain"
            />
          ) : job.fileName?.match(/\.(mp3|m4a|wav|flac|aac|ogg)$/i) ? (
            <div className="flex aspect-video w-full items-center justify-center p-6 bg-[#0B0D10]">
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
        <div className="mb-5 overflow-hidden rounded-lg border border-[#262B31] bg-[#0B0D10]">
          <div className="relative flex aspect-video items-center justify-center">
            <Film className="h-10 w-10 text-[#8B9299]/40" />
            <div className="absolute bottom-2 right-2 rounded bg-[#14171B] border border-[#262B31] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#F2F3F4]">
              0:32
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0051FC] text-white">
                <Play className="h-4 w-4 ml-0.5" fill="currentColor" />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-5 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0051FC] text-white">
            <Check className="h-4 w-4 stroke-[2.5] text-white" aria-hidden="true" />
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F2F3F4]">Ready to download</h3>
        </div>
        <p className="mt-1.5 text-xs font-medium text-[#8B9299]">
          {[extension, job.fileSize].filter(Boolean).join(" • ")}
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        <Button
          variant="hero"
          size="lg"
          className="h-11 w-full text-sm font-semibold bg-[#0051FC] text-white hover:bg-[#0051FC]/90 rounded-md"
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
          <Download className="h-4 w-4" />
          Download Now
        </Button>
        <Button
          variant="ghost"
          className="h-9 w-full text-xs font-normal text-[#8B9299] hover:bg-transparent hover:text-[#F2F3F4]"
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
          <Share2 className="h-3.5 w-3.5" />
          Share
        </Button>

        <Button
          variant="ghost"
          className="h-9 w-full text-xs font-normal text-[#8B9299] hover:bg-transparent hover:text-[#F2F3F4]"
          onClick={onReset}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Convert another
        </Button>
      </div>
    </motion.div>
  );
}
