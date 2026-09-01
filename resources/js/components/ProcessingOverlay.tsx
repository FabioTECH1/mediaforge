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
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-[#0B0D10]/95 p-0 text-[#F2F3F4] outline-none backdrop:bg-transparent"
    >
      <div className="flex min-h-full w-full items-center justify-center px-5 py-8 sm:px-6">
        <div className="flex w-full max-w-md flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00F5FC]/10 text-[#00F5FC] ring-1 ring-[#00F5FC]/20 sm:h-14 sm:w-14">
            <Loader2 className="h-6 w-6 animate-spin sm:h-7 sm:w-7" aria-hidden="true" />
          </div>

          <h2 id="processing-title" className="mt-4 font-display text-lg font-semibold leading-7 text-[#F2F3F4] sm:text-xl">
            {title}
          </h2>
          <p id="processing-description" className="mt-1 max-w-sm text-sm leading-5 text-[#8B9299]">
            {message}
          </p>

          <div className="mt-6 flex w-full items-center gap-3">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1B1F24]"
              role="progressbar"
              aria-label={`${title} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={safeProgress}
            >
              <div
                className="h-full rounded-full bg-[#00F5FC] transition-[width] duration-300 ease-out"
                style={{ width: `${safeProgress}%` }}
              />
            </div>
            <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-[#00F5FC]">
              {safeProgress}%
            </span>
          </div>

          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-6 min-h-11 w-full gap-1.5 border-[#262B31] bg-[#14171B] px-4 text-xs font-medium text-[#8B9299] hover:bg-[#1B1F24] hover:text-[#F2F3F4]"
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
