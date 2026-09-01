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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-lg border border-[#E5484D]/30 bg-[#14171B] p-4 text-center sm:p-6"
      role={isError ? "alert" : "status"}
      aria-live="polite"
    >
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#E5484D]/10">
        <XCircle className="h-5 w-5 text-[#E5484D]" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#F2F3F4]">We couldn’t prepare that download</h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-[#8B9299]">
        {job.error || "Please check the link and try again."}
      </p>

      {isError && (
        <Button type="button" variant="outline" className="mt-4 w-full" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          Try another link
        </Button>
      )}
    </motion.div>
  );
}
