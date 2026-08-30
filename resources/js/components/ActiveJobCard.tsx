import { motion } from "framer-motion";
import { Loader2, CheckCircle2, XCircle, HardDrive, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
  onReset: () => void;
}

export function ActiveJobCard({ job, onReset }: Props) {
  const isSuccess = job.status === "success";
  const isError = job.status === "error";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-border bg-card p-6 shadow-lg shadow-black/20"
      role={isError ? "alert" : "status"}
      aria-live="polite"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isSuccess ? (
            <CheckCircle2 className="h-5 w-5 text-accent" />
          ) : isError ? (
            <XCircle className="h-5 w-5 text-destructive" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          )}
          <span className="text-sm font-semibold">
            {isSuccess ? "Download Ready" : isError ? "Error" : `Processing… ${job.progress > 0 ? job.progress + '%' : ''}`}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <HardDrive className="h-3.5 w-3.5" />
          <span>{job.fileSize || "—"}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-secondary">
        <motion.div
          className={`h-full rounded-full ${isSuccess ? "bg-accent" : isError ? "bg-destructive" : "bg-primary"}`}
          initial={{ width: 0 }}
          animate={{ width: `${job.progress}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        />
      </div>

      {/* Log */}
      <div className="space-y-1 font-mono text-xs text-muted-foreground">
        {job.logs.map((log, i) => (
          <motion.p
            key={i}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: i * 0.05 }}
          >
            <span className="mr-2 text-primary/60">▸</span>
            {log}
          </motion.p>
        ))}
        {isError && job.error && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-2 font-semibold text-destructive"
          >
            Download failed: {job.error}
          </motion.p>
        )}
      </div>

      {isError && (
        <Button type="button" variant="outline" className="mt-5 w-full" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          Try another link
        </Button>
      )}
    </motion.div>
  );
}
