import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  CheckCircle2,
  Clock3,
  Download,
  FileArchive,
  FileText,
  Film,
  ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  phase: "processing" | "success" | "error";
  progress: number;
  resultFileName: string;
  fileSize?: string;
  expiresAt?: string;
  downloadUrl?: string;
  errorMessage?: string;
  previewType?: "audio" | "image" | "pdf" | "archive" | "video" | "file";
  processingLabel?: string;
  processingMessage?: string;
  successTitle?: string;
  downloadLabel?: string;
  resetLabel?: string;
  errorTitle?: string;
  errorActionLabel?: string;
  isCancelling?: boolean;
  onCancel?: () => void;
  onReset: () => void;
}

const fallbackFormats: Record<NonNullable<Props["previewType"]>, string> = {
  archive: "ZIP",
  audio: "MP3",
  file: "FILE",
  image: "IMAGE",
  pdf: "PDF",
  video: "VIDEO",
};

function getFileFormat(resultFileName: string, previewType?: Props["previewType"]): string {
  const extension = resultFileName.includes(".")
    ? resultFileName.split(".").pop()?.trim().toUpperCase()
    : undefined;

  if (extension) {
    return extension;
  }

  return previewType ? fallbackFormats[previewType] : "FILE";
}

function PreviewStage({
  downloadUrl,
  previewType,
  resultFileName,
}: Pick<Props, "downloadUrl" | "previewType" | "resultFileName">) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const sharedStageClass = "relative flex min-h-[20rem] min-w-0 items-center justify-center overflow-hidden bg-primary px-5 py-8 text-white sm:min-h-[26rem] sm:px-8 lg:min-h-[44rem]";
  const stageStyle = {
    backgroundImage: "url('/brand/result-stage-texture.webp')",
    backgroundPosition: "center",
    backgroundSize: "cover",
  };

  if (downloadUrl && previewType === "pdf") {
    return (
      <div className={`${sharedStageClass} p-2 sm:p-3`} style={stageStyle}>
        <iframe
          src={downloadUrl}
          title={`Preview of ${resultFileName}`}
          className="h-[32rem] w-full rounded-xl bg-background shadow-2xl sm:h-[38rem] lg:h-full lg:min-h-[40rem]"
        />
      </div>
    );
  }

  if (downloadUrl && previewType === "image") {
    return (
      <figure className={`${sharedStageClass} flex-col gap-5`} style={stageStyle}>
        <img
          src={downloadUrl}
          alt={`Preview of ${resultFileName}`}
          className="max-h-[16rem] max-w-full rounded-xl object-contain shadow-2xl sm:max-h-[21rem] lg:max-h-[30rem]"
        />
        <figcaption className="max-w-full break-all text-center text-sm font-medium text-white/90 sm:text-base">
          {resultFileName}
        </figcaption>
      </figure>
    );
  }

  if (downloadUrl && previewType === "audio") {
    const togglePlayback = async () => {
      const audio = audioRef.current;

      if (!audio) {
        return;
      }

      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
    };

    return (
      <div className={`${sharedStageClass} flex-col gap-6 sm:gap-8`} style={stageStyle}>
        <button
          type="button"
          aria-label={isPlaying ? "Pause audio preview" : "Play audio preview"}
          onClick={() => void togglePlayback()}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-primary shadow-2xl shadow-blue-950/20 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/60 active:scale-95 sm:h-24 sm:w-24"
        >
          {isPlaying
            ? <Pause className="h-9 w-9 sm:h-11 sm:w-11" fill="currentColor" aria-hidden="true" />
            : <Play className="ml-1 h-9 w-9 sm:h-11 sm:w-11" fill="currentColor" aria-hidden="true" />}
        </button>
        <p className="max-w-full break-all text-center text-lg font-semibold tracking-tight sm:text-xl">
          {resultFileName}
        </p>
        <audio
          ref={audioRef}
          className="w-full max-w-xl"
          controls
          preload="metadata"
          src={downloadUrl}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
        >
          Your browser does not support audio playback.
        </audio>
      </div>
    );
  }

  if (downloadUrl && previewType === "video") {
    return (
      <div className={`${sharedStageClass} p-3 sm:p-5`} style={stageStyle}>
        <video
          controls
          preload="metadata"
          src={downloadUrl}
          className="max-h-[32rem] w-full rounded-xl bg-black shadow-2xl lg:max-h-[40rem]"
        >
          Your browser does not support video playback.
        </video>
      </div>
    );
  }

  const StageIcon = previewType === "archive"
    ? FileArchive
    : previewType === "image"
      ? ImageIcon
      : previewType === "audio"
        ? AudioLines
        : previewType === "video"
          ? Film
          : FileText;

  return (
    <div className={`${sharedStageClass} flex-col gap-6`} style={stageStyle}>
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-primary shadow-2xl shadow-blue-950/20 sm:h-24 sm:w-24">
        <StageIcon className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true" />
      </div>
      <p className="max-w-full break-all text-center text-lg font-semibold tracking-tight sm:text-xl">
        {resultFileName}
      </p>
      <p className="text-sm text-white/75">
        {downloadUrl ? "Your file is ready to download." : "Preview unavailable"}
      </p>
    </div>
  );
}

export function ToolProcessingState({
  phase,
  progress,
  resultFileName,
  fileSize,
  expiresAt,
  downloadUrl,
  errorMessage,
  previewType,
  processingLabel = "Processing…",
  processingMessage = "We are preparing your file. This usually takes only a moment.",
  successTitle = "File Ready",
  downloadLabel = "Download Result",
  resetLabel = "Process Another",
  errorTitle = "We couldn’t process your files",
  errorActionLabel = "Choose Different Files",
  isCancelling = false,
  onCancel,
  onReset,
}: Props) {
  const formattedExpiry = expiresAt
    ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(expiresAt))
    : undefined;
  const fileFormat = getFileFormat(resultFileName, previewType);

  if (phase === "processing") {
    return (
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto flex min-h-[calc(100dvh-13rem)] w-full max-w-xl items-center justify-center py-8 sm:min-h-[calc(100dvh-15rem)]"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="flex w-full flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/10 sm:h-20 sm:w-20">
            <Loader2 className="h-8 w-8 animate-spin sm:h-10 sm:w-10" aria-hidden="true" />
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Please keep this page open
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            {processingLabel.replace("…", "")}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground sm:text-base">
            {processingMessage}
          </p>

          <div className="mt-8 w-full">
            <div className="mb-2 flex items-center justify-between text-sm font-semibold">
              <span className="text-muted-foreground">Progress</span>
              <span className="tabular-nums text-primary">{Math.max(0, Math.min(100, Math.round(progress)))}%</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-label={`${processingLabel} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.max(0, Math.min(100, Math.round(progress)))}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, Math.round(progress)))}%` }}
              />
            </div>

            {onCancel && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="mt-5 h-12 w-full text-muted-foreground hover:text-foreground"
                disabled={isCancelling}
                onClick={onCancel}
              >
                {isCancelling
                  ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  : <X className="h-4 w-4" aria-hidden="true" />}
                {isCancelling ? "Cancelling…" : "Cancel processing"}
              </Button>
            )}
          </div>
        </div>
      </motion.section>
    );
  }

  return (
    <AnimatePresence mode="wait">
      {phase === "success" && (
        <motion.section
          key="success"
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="grid min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xl shadow-primary/5 lg:grid-cols-[minmax(0,1.9fr)_minmax(19rem,0.9fr)]"
          role="status"
        >
          <PreviewStage
            downloadUrl={downloadUrl}
            previewType={previewType}
            resultFileName={resultFileName}
          />

          <div className="flex min-w-0 flex-col justify-center gap-6 p-5 sm:p-8 lg:p-10">
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 sm:h-20 sm:w-20">
                <CheckCircle2 className="h-8 w-8 sm:h-10 sm:w-10" aria-hidden="true" />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
                {successTitle}
              </h1>
              {previewType === "pdf" && (
                <p
                  className="mx-auto mt-2 max-w-sm break-all text-sm leading-6 text-muted-foreground"
                  title={resultFileName}
                >
                  {resultFileName}
                </p>
              )}
              <p className="mt-2 text-sm font-medium text-muted-foreground">
                {[fileSize, fileFormat].filter(Boolean).join(" • ")}
              </p>
            </div>

            {downloadUrl ? (
              <Button asChild size="lg" className="h-13 w-full text-base font-semibold shadow-lg shadow-primary/15">
                <a href={downloadUrl} download={resultFileName}>
                  <Download className="h-5 w-5" />
                  {downloadLabel}
                </a>
              </Button>
            ) : (
              <Button size="lg" className="h-13 w-full text-base font-semibold" disabled>
                <Download className="h-5 w-5" />
                Download unavailable
              </Button>
            )}

            <div className="space-y-3 text-center">
              {formattedExpiry && (
                <p className="flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
                  <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
                  Available until {formattedExpiry}
                </p>
              )}
              <p className="flex items-start justify-center gap-2 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>Access to this result ends automatically when it expires.</span>
              </p>
            </div>

            <Button variant="outline" size="lg" className="h-12 w-full text-base" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              {resetLabel}
            </Button>
          </div>
        </motion.section>
      )}

      {phase === "error" && (
        <motion.section
          key="error"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="grid min-w-0 overflow-hidden rounded-2xl border border-destructive/20 bg-card shadow-xl shadow-destructive/5 lg:grid-cols-[minmax(0,1.3fr)_minmax(19rem,0.9fr)]"
          role="alert"
        >
          <div className="flex min-h-64 items-center justify-center bg-destructive/5 p-8 sm:min-h-80">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-card text-destructive shadow-lg ring-1 ring-destructive/10">
              <XCircle className="h-12 w-12" aria-hidden="true" />
            </div>
          </div>

          <div className="flex flex-col justify-center p-6 text-center sm:p-8 lg:p-10">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{errorTitle}</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              {errorMessage || "The files could not be processed. Please try again."}
            </p>
            <Button variant="outline" size="lg" className="mt-7 h-12 w-full text-base" onClick={onReset}>
              <RotateCcw className="h-4 w-4" />
              {errorActionLabel}
            </Button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
