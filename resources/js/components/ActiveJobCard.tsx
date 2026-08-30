import { motion } from "framer-motion";
import { RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobState } from "@/lib/mock";

interface Props {
  job: JobState;
  onReset: () => void;
}

export function ActiveJobCard({ job, onReset }: Props) {
  const isError = job.status === "error";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl border border-destructive/30 bg-card p-4 text-center shadow-lg shadow-destructive/5 sm:p-6"
      role={isError ? "alert" : "status"}
      aria-live="polite"
    >
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15">
        <XCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold">We couldn’t prepare that download</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {job.error || "Please check the link and try again."}
      </p>

      {isError && (
        <Button type="button" variant="outline" className="mt-5 w-full" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          Try another link
        </Button>
      )}
    </motion.div>
  );
}
