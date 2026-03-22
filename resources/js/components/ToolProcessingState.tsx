import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, CheckCircle2, Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  logs: string[];
  resultFileName: string;
  onReset: () => void;
}

type Phase = "processing" | "success";

export function ToolProcessingState({ logs, resultFileName, onReset }: Props) {
  const [phase, setPhase] = useState<Phase>("processing");
  const [visibleLogs, setVisibleLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = 3000 / logs.length;
    let i = 0;
    const timer = setInterval(() => {
      if (i < logs.length) {
        setVisibleLogs((prev) => [...prev, logs[i]]);
        setProgress(Math.round(((i + 1) / logs.length) * 100));
        i++;
      } else {
        clearInterval(timer);
        setPhase("success");
      }
    }, interval);
    return () => clearInterval(timer);
  }, [logs]);

  return (
    <AnimatePresence mode="wait">
      {phase === "processing" ? (
        <motion.div
          key="processing"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-border bg-card p-6 shadow-lg shadow-black/20"
        >
          <div className="mb-4 flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="text-sm font-semibold">Processing…</span>
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">{progress}%</span>
          </div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-secondary">
            <motion.div
              className="h-full rounded-full bg-primary"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
          <div className="space-y-1 font-mono text-xs text-muted-foreground">
            {visibleLogs.map((log, i) => (
              <motion.p
                key={i}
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
      ) : (
        <motion.div
          key="success"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border border-accent/20 bg-card p-6 shadow-lg shadow-accent/5"
        >
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent/15">
              <CheckCircle2 className="h-6 w-6 text-accent" />
            </div>
            <h3 className="text-lg font-bold">Processing Complete</h3>
            <p className="mt-1 text-sm text-muted-foreground">{resultFileName}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="accent" size="lg" className="flex-1">
              <Download className="h-4 w-4" />
              Download Result
            </Button>
            <Button variant="outline" size="lg" className="flex-1" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              Process Another
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
