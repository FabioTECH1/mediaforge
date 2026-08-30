import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  progress: number;
  title: string;
  message: string;
}

export function ProcessingOverlay({ open, progress, title, message }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="processing-title"
      aria-describedby="processing-description processing-guidance"
      aria-live="polite"
      onCancel={(event) => event.preventDefault()}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md overflow-hidden rounded-2xl border border-border/80 bg-card p-0 text-foreground shadow-2xl shadow-black/20 backdrop:bg-background/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="processing-title" className="text-base font-semibold leading-6 sm:text-lg">{title}</h2>
            <p id="processing-description" className="mt-1 text-sm leading-5 text-muted-foreground">{message}</p>
          </div>
          <span className="shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-primary">
            {safeProgress}%
          </span>
        </div>

        <div
          className="mt-5 h-2 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label={`${title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={safeProgress}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${safeProgress}%` }}
          />
        </div>

        <p id="processing-guidance" className="mt-4 rounded-lg bg-secondary/60 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
          Keep this page open. Your download will appear here as soon as it is ready.
        </p>
      </div>
    </dialog>
  );
}
