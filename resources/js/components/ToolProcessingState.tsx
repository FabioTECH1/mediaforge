import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Download, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProcessingOverlay } from "@/components/ProcessingOverlay";

interface Props {
  phase: "processing" | "success" | "error";
  progress: number;
  resultFileName: string;
  fileSize?: string;
  downloadUrl?: string;
  errorMessage?: string;
  previewType?: "audio" | "image" | "archive" | "file";
  processingLabel?: string;
  processingMessage?: string;
  successTitle?: string;
  downloadLabel?: string;
  resetLabel?: string;
  onReset: () => void;
}

export function ToolProcessingState({
  phase,
  progress,
  resultFileName,
  fileSize,
  downloadUrl,
  errorMessage,
  previewType,
  processingLabel = "Processing…",
  processingMessage = "We are preparing your file. This usually takes only a moment.",
  successTitle = "File Ready",
  downloadLabel = "Download Result",
  resetLabel = "Process Another",
  onReset,
}: Props) {
  if (phase === "processing") {
    return (
      <ProcessingOverlay
        open
        progress={progress}
        title={processingLabel.replace("…", "")}
        message={processingMessage}
      />
    );
  }

  return (
    <AnimatePresence mode="wait">
      {phase === "success" && (
        <motion.div
          key="success"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-accent/20 bg-card p-4 shadow-lg shadow-accent/5 sm:p-6"
          role="status"
        >
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent/15">
              <CheckCircle2 className="h-6 w-6 text-accent" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold">{successTitle}</h3>
            <p className="mt-1 break-all text-sm text-muted-foreground">
              {resultFileName}{fileSize ? ` · ${fileSize}` : ""}
            </p>
          </div>

          {downloadUrl && previewType === "audio" && (
            <audio className="mb-5 w-full" controls preload="metadata" src={downloadUrl}>
              Your browser does not support audio playback.
            </audio>
          )}

          {downloadUrl && previewType === "image" && (
            <div className="mb-5 flex max-h-80 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/40 p-3">
              <img
                src={downloadUrl}
                alt={`Preview of ${resultFileName}`}
                className="max-h-72 max-w-full rounded object-contain"
              />
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            {downloadUrl ? (
              <Button asChild variant="accent" size="lg" className="flex-1">
                <a href={downloadUrl} download={resultFileName}>
                  <Download className="h-4 w-4" />
                  {downloadLabel}
                </a>
              </Button>
            ) : (
              <Button variant="accent" size="lg" className="flex-1" disabled>
                <Download className="h-4 w-4" />
                Download unavailable
              </Button>
            )}
            <Button variant="outline" size="lg" className="flex-1" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              {resetLabel}
            </Button>
          </div>
        </motion.div>
      )}

      {phase === "error" && (
        <motion.div
          key="error"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-destructive/30 bg-card p-4 text-center shadow-lg shadow-destructive/5 sm:p-6"
          role="alert"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15">
            <XCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-bold">We couldn’t process your files</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {errorMessage || "The files could not be processed. Please try again."}
          </p>
          <Button variant="outline" size="lg" className="mt-5 w-full" onClick={onReset}>
            <RotateCcw className="h-4 w-4" />
            Choose Different Files
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
