import { useEffect, useRef } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  progress: number;
  title: string;
  message: string;
  cancelLabel?: string;
  isCancelling?: boolean;
  onCancel?: () => void;
}

export function ProcessingOverlay({
  open,
  progress,
  title,
  message,
  cancelLabel = "Cancel processing",
  isCancelling = false,
  onCancel,
}: Props) {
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
      aria-describedby="processing-description"
      aria-live="polite"
      aria-busy="true"
      onCancel={(event) => {
        event.preventDefault();

        if (!isCancelling) {
          onCancel?.();
        }
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-background/95 p-0 text-foreground outline-none backdrop:bg-transparent"
    >
      <div className="flex min-h-full w-full items-center justify-center px-5 py-8 sm:px-6">
        <div className="flex w-full max-w-xl flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary sm:h-14 sm:w-14">
            <Loader2 className="h-6 w-6 animate-spin sm:h-7 sm:w-7" aria-hidden="true" />
          </div>

          <h2 id="processing-title" className="mt-4 text-lg font-semibold leading-7 sm:text-xl">
            {title}
          </h2>
          <p id="processing-description" className="mt-1 max-w-sm text-sm leading-5 text-muted-foreground">
            {message}
          </p>

          <div className="mt-6 flex w-full items-center gap-3">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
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
            <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-primary">
              {safeProgress}%
            </span>
          </div>

          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-5 min-h-11 w-full gap-1.5 bg-background px-4 text-muted-foreground hover:bg-secondary hover:text-foreground"
              disabled={isCancelling}
              onClick={onCancel}
            >
              {isCancelling
                ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                : <X className="h-4 w-4" aria-hidden="true" />}
              {isCancelling ? "Cancelling…" : cancelLabel}
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
