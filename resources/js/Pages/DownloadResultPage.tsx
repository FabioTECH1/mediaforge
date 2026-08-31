import { useEffect, useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { route } from "ziggy-js";
import { Navbar } from "@/components/Navbar";
import { ToolProcessingState } from "@/components/ToolProcessingState";
import type { DownloadErrorResponse, DownloadStatusResponse } from "@/types";

interface DownloadResultPageProps {
  jobId: string;
}

interface PageProps {
  [key: string]: unknown;
  ziggy?: unknown;
}

type Phase = "processing" | "success" | "error";
type PreviewType = "audio" | "video" | "file";

const isTerminalStatus = (status: DownloadStatusResponse["status"]) =>
  status === "completed" || status === "failed" || status === "cancelled";

function getPreviewType(filename?: string | null): PreviewType {
  if (!filename) {
    return "file";
  }

  if (/\.(mp3|m4a|wav|flac|aac|ogg)$/i.test(filename)) {
    return "audio";
  }

  if (/\.(mp4|webm|mov|mkv|avi|mpeg|mpg)$/i.test(filename)) {
    return "video";
  }

  return "file";
}

export default function DownloadResultPage({ jobId }: DownloadResultPageProps) {
  const { props } = usePage<PageProps>();
  const ziggyConfig = props.ziggy as any;
  const [phase, setPhase] = useState<Phase>("processing");
  const [progress, setProgress] = useState(0);
  const [processingMessage, setProcessingMessage] = useState(
    "Your link is queued. We will start fetching the media in a moment.",
  );
  const [resultFileName, setResultFileName] = useState("media-download");
  const [resultFileSize, setResultFileSize] = useState<string>();
  const [expiresAt, setExpiresAt] = useState<string>();
  const [downloadUrl, setDownloadUrl] = useState<string>();
  const [previewType, setPreviewType] = useState<PreviewType>("file");
  const [errorTitle, setErrorTitle] = useState("We couldn’t prepare that download");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelToken, setCancelToken] = useState<string>();

  useEffect(() => {
    setCancelToken(window.sessionStorage.getItem(`mediaforge:download-cancel:${jobId}`) || undefined);
  }, [jobId]);

  useEffect(() => {
    let cancelled = false;
    let pollingTimeout: ReturnType<typeof setTimeout> | undefined;

    const showExpiredResult = (message?: string) => {
      setPhase("error");
      setErrorTitle("This download has expired");
      setErrorMessage(message || "Downloads are available for one hour. Start again to prepare a new copy.");
    };

    const poll = async (consecutiveFailures = 0, delay = 1200): Promise<void> => {
      try {
        const response = await fetch(
          route("api.download.status", { jobId }, false, ziggyConfig),
          { headers: { Accept: "application/json" } },
        );
        const responseData = await response.json() as DownloadStatusResponse | DownloadErrorResponse;

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          if (response.status === 404 || response.status === 410) {
            showExpiredResult(responseData.message);
            return;
          }

          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            setPhase("error");
            setErrorMessage(responseData.message || "This download is no longer available.");
            return;
          }

          throw new Error(responseData.message || "Unable to refresh the download status.");
        }

        const statusData = responseData as DownloadStatusResponse;
        const filename = statusData.downloadName || statusData.filename;

        setProgress(statusData.progress);
        setProcessingMessage(statusData.message);
        setResultFileName(filename || "media-download");
        setResultFileSize(statusData.fileSize || undefined);
        setExpiresAt(statusData.expiresAt || undefined);
        setDownloadUrl(statusData.downloadUrl || undefined);
        setPreviewType(getPreviewType(filename));

        if (statusData.status === "completed") {
          setPhase("success");
        } else if (statusData.status === "failed") {
          setPhase("error");
          setErrorMessage(statusData.message || "The media could not be prepared.");
        } else if (statusData.status === "cancelled") {
          setPhase("error");
          setErrorTitle("Download cancelled");
          setErrorMessage(statusData.message || "This download was cancelled. Start again whenever you’re ready.");
        }

        if (isTerminalStatus(statusData.status)) {
          return;
        }

        const nextDelay = Math.min(5000, Math.round(delay * 1.35));
        pollingTimeout = setTimeout(() => void poll(0, nextDelay), delay);
      } catch (error) {
        if (cancelled) {
          return;
        }

        if (consecutiveFailures < 4) {
          const retryDelay = Math.min(8000, 1500 * (2 ** consecutiveFailures));
          pollingTimeout = setTimeout(
            () => void poll(consecutiveFailures + 1, retryDelay),
            retryDelay,
          );
          return;
        }

        setPhase("error");
        setErrorTitle("We lost connection to this download");
        setErrorMessage(
          error instanceof Error
            ? `${error.message} Refresh the page to try again.`
            : "Unable to refresh the download status. Refresh the page to try again.",
        );
      }
    };

    void poll();

    return () => {
      cancelled = true;

      if (pollingTimeout) {
        clearTimeout(pollingTimeout);
      }
    };
  }, [jobId, ziggyConfig]);

  return (
    <div className="min-h-screen">
      <Head title="Download Result" />
      <Navbar />
      <main className="container mx-auto max-w-[86rem] px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <Link
            href={route("home", {}, false, ziggyConfig)}
            className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:mb-7"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to downloader
          </Link>
        </motion.div>

        <ToolProcessingState
          phase={phase}
          progress={progress}
          resultFileName={resultFileName}
          fileSize={resultFileSize}
          expiresAt={expiresAt}
          downloadUrl={downloadUrl}
          previewType={previewType}
          processingLabel="Preparing your download…"
          processingMessage={processingMessage}
          successTitle="Your download is ready"
          downloadLabel="Download media"
          resetLabel="Download another link"
          errorTitle={errorTitle}
          errorMessage={errorMessage}
          errorActionLabel="Try another link"
          isCancelling={isCancelling}
          onCancel={cancelToken ? () => {
            router.post(
              route("download.cancel", { jobId }, false, ziggyConfig),
              { cancelToken },
              {
                replace: true,
                onStart: () => setIsCancelling(true),
                onError: () => setIsCancelling(false),
                onSuccess: () => {
                  window.sessionStorage.removeItem(`mediaforge:download-cancel:${jobId}`);
                },
                onFinish: () => setIsCancelling(false),
              },
            );
          } : undefined}
          onReset={() => router.visit(route("home", {}, false, ziggyConfig))}
        />
      </main>
    </div>
  );
}
