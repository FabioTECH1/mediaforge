import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  Check,
  Download,
  FileArchive,
  FileText,
  Film,
  ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  phase: "processing" | "success" | "error";
  progress: number;
  resultFileName: string;
  fileSize?: string;
  dimensions?: string;
  duration?: string;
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

  if (downloadUrl && previewType === "pdf") {
    return (
      <div className="relative flex min-h-[20rem] min-w-0 w-full items-center justify-center overflow-hidden rounded-lg bg-[#0B0D10] border-b lg:border-b-0 lg:border-r border-[#262B31] sm:min-h-[26rem] lg:min-h-[34rem]">
        <iframe
          src={downloadUrl}
          title={`Preview of ${resultFileName}`}
          className="h-[28rem] w-full rounded-lg bg-[#14171B] border-0 sm:h-[34rem] lg:h-full lg:min-h-[34rem]"
        />
      </div>
    );
  }

  if (downloadUrl && previewType === "image") {
    return (
      <div className="relative flex min-h-[16rem] min-w-0 w-full items-center justify-center overflow-hidden rounded-lg bg-[#0B0D10] border-b lg:border-b-0 lg:border-r border-[#262B31] sm:min-h-[22rem] lg:min-h-[34rem]">
        <img
          src={downloadUrl}
          alt={`Preview of ${resultFileName}`}
          className="max-h-[26rem] w-full object-contain rounded-lg sm:max-h-[30rem]"
        />
      </div>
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
      <div className="relative flex min-h-[16rem] min-w-0 w-full flex-col items-center justify-center gap-6 overflow-hidden rounded-lg bg-[#0B0D10] border-b lg:border-b-0 lg:border-r border-[#262B31] p-6 sm:min-h-[22rem] sm:p-8 lg:min-h-[34rem]">
        <button
          type="button"
          aria-label={isPlaying ? "Pause audio preview" : "Play audio preview"}
          onClick={() => void togglePlayback()}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0051FC] text-white transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F5FC] active:scale-95 sm:h-20 sm:w-20"
        >
          {isPlaying
            ? <Pause className="h-7 w-7 sm:h-9 sm:w-9" fill="currentColor" aria-hidden="true" />
            : <Play className="ml-1 h-7 w-7 sm:h-9 sm:w-9" fill="currentColor" aria-hidden="true" />}
        </button>
        <audio
          ref={audioRef}
          className="w-full max-w-md"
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
      <div className="relative flex min-h-[16rem] min-w-0 w-full items-center justify-center overflow-hidden rounded-lg bg-black border-b lg:border-b-0 lg:border-r border-[#262B31] sm:min-h-[22rem] lg:min-h-[34rem]">
        <video
          controls
          preload="metadata"
          src={downloadUrl}
          className="max-h-[32rem] w-full bg-black object-contain rounded-lg"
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
    <div className="relative flex min-h-[16rem] min-w-0 w-full flex-col items-center justify-center gap-5 overflow-hidden rounded-lg bg-[#0B0D10] border-b lg:border-b-0 lg:border-r border-[#262B31] p-6 sm:min-h-[22rem] lg:min-h-[34rem]">
      <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-[#262B31] bg-[#14171B] text-[#00F5FC] sm:h-20 sm:w-20">
        <StageIcon className="h-8 w-8 stroke-[1.75]" aria-hidden="true" />
      </div>
      <p className="text-xs text-[#8B9299]">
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
  dimensions,
  duration,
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
  const fileFormat = getFileFormat(resultFileName, previewType);
  const metadataItems = [
    fileFormat,
    dimensions || duration,
    fileSize,
  ].filter(Boolean);
  const metadataLine = metadataItems.join(" • ");

  if (phase === "processing") {
    return (
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto flex min-h-[calc(100dvh-13rem)] w-full max-w-xl items-center justify-center py-8 sm:min-h-[calc(100dvh-15rem)]"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="flex w-full flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00F5FC]/10 text-[#00F5FC] ring-1 ring-[#00F5FC]/20 sm:h-14 sm:w-14">
            <Loader2 className="h-6 w-6 animate-spin sm:h-7 sm:w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-5 font-display text-xl font-semibold tracking-tight text-[#F2F3F4] sm:text-2xl">
            {processingLabel.replace("…", "")}…
          </h1>
          <p className="mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-[#8B9299]">
            {processingMessage}
          </p>

          <div className="mt-7 w-full">
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span className="text-[#8B9299]">Progress</span>
              <span className="tabular-nums text-[#00F5FC]">{Math.max(0, Math.min(100, Math.round(progress)))}%</span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-[#1B1F24]"
              role="progressbar"
              aria-label={`${processingLabel} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.max(0, Math.min(100, Math.round(progress)))}
            >
              <div
                className="h-full rounded-full bg-[#00F5FC] transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, Math.round(progress)))}%` }}
              />
            </div>

            {onCancel && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="mt-6 h-11 w-full text-xs font-medium text-[#8B9299] hover:text-[#F2F3F4]"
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
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="grid min-w-0 overflow-hidden rounded-lg border border-[#262B31] bg-[#14171B] lg:grid-cols-[minmax(0,1.8fr)_minmax(18rem,0.9fr)]"
          role="status"
        >
          <PreviewStage
            downloadUrl={downloadUrl}
            previewType={previewType}
            resultFileName={resultFileName}
          />

          <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-8 lg:p-8">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0051FC] text-white shadow-none sm:h-10 sm:w-10">
                  <Check className="h-5 w-5 stroke-[2.5] text-white" aria-hidden="true" />
                </div>
                <h1 className="font-display text-xl font-semibold tracking-tight text-[#F2F3F4] sm:text-2xl">
                  {successTitle}
                </h1>
              </div>

              {metadataLine && (
                <p className="mt-2 text-xs sm:text-sm font-medium text-[#8B9299]">
                  {metadataLine}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {downloadUrl ? (
                <Button
                  asChild
                  size="lg"
                  className="h-11 w-full text-sm font-semibold bg-[#0051FC] text-white hover:bg-[#0051FC]/90 rounded-md shadow-none"
                >
                  <a href={downloadUrl} download={resultFileName}>
                    <Download className="h-4 w-4" />
                    {downloadLabel}
                  </a>
                </Button>
              ) : (
                <Button size="lg" className="h-11 w-full text-sm font-semibold" disabled>
                  <Download className="h-4 w-4" />
                  Download unavailable
                </Button>
              )}

              <Button
                variant="ghost"
                className="h-10 w-full text-xs sm:text-sm font-normal text-[#8B9299] hover:bg-transparent hover:text-[#F2F3F4]"
                onClick={onReset}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetLabel}
              </Button>
            </div>
          </div>
        </motion.section>
      )}

      {phase === "error" && (
        <motion.section
          key="error"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="grid min-w-0 overflow-hidden rounded-lg border border-[#E5484D]/30 bg-[#14171B] lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.9fr)]"
          role="alert"
        >
          <div className="flex min-h-56 items-center justify-center bg-[#E5484D]/5 p-8 border-b lg:border-b-0 lg:border-r border-[#262B31]">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#14171B] text-[#E5484D] border border-[#E5484D]/30">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>
          </div>

          <div className="flex flex-col justify-center p-6 text-center sm:p-8">
            <h1 className="font-display text-xl font-semibold tracking-tight text-[#F2F3F4] sm:text-2xl">{errorTitle}</h1>
            <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-[#8B9299]">
              {errorMessage || "The files could not be processed. Please try again."}
            </p>
            <Button
              variant="outline"
              size="lg"
              className="mt-6 h-11 w-full text-sm"
              onClick={onReset}
            >
              <RotateCcw className="h-4 w-4" />
              {errorActionLabel}
            </Button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
