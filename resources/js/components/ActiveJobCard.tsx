import { motion } from "framer-motion";
import { Loader2, CheckCircle2, XCircle, HardDrive } from "lucide-react";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
}

export function ActiveJobCard({ job }: Props) {
  const isSuccess = job.status === "success";
  const isError = job.status === "error";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-border bg-card p-6 shadow-lg shadow-black/20"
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
            {isSuccess ? "Download Ready" : isError ? "Error" : "Processing…"}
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
      </div>
    </motion.div>
  );
}
