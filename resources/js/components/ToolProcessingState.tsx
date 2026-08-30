import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Download, Loader2, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  phase: "processing" | "success" | "error";
  progress: number;
  logs: string[];
  resultFileName: string;
  fileSize?: string;
  downloadUrl?: string;
  errorMessage?: string;
  previewType?: "audio" | "image" | "archive" | "file";
  processingLabel?: string;
  successTitle?: string;
  downloadLabel?: string;
  resetLabel?: string;
  onReset: () => void;
}

export function ToolProcessingState({
  phase,
  progress,
  logs,
  resultFileName,
  fileSize,
  downloadUrl,
  errorMessage,
  previewType,
  processingLabel = "Processing…",
  successTitle = "File Ready",
  downloadLabel = "Download Result",
  resetLabel = "Process Another",
  onReset,
}: Props) {
  return (
    <AnimatePresence mode="wait">
      {phase === "processing" && (
        <motion.div
          key="processing"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-border bg-card p-6 shadow-lg shadow-black/20"
          role="status"
          aria-live="polite"
        >
          <div className="mb-4 flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold">{processingLabel}</span>
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">{progress}%</span>
          </div>
          <div
            className="mb-4 h-1.5 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-label="Audio extraction progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <motion.div
              className="h-full rounded-full bg-primary"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
          <div className="space-y-1 font-mono text-xs text-muted-foreground">
            {logs.map((log) => (
              <motion.p
                key={log}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span className="mr-2 text-primary/60">▸</span>
                {log}
              </motion.p>
            ))}
          </div>
        </motion.div>
      )}

      {phase === "success" && (
        <motion.div
          key="success"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-accent/20 bg-card p-6 shadow-lg shadow-accent/5"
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
          className="rounded-xl border border-destructive/30 bg-card p-6 text-center shadow-lg shadow-destructive/5"
          role="alert"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15">
            <XCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-bold">Processing Failed</h3>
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
