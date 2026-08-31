import { useEffect, useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { route } from "ziggy-js";
import { Navbar } from "@/components/Navbar";
import { ToolProcessingState } from "@/components/ToolProcessingState";
import { Button } from "@/components/ui/button";
import { toolConfigs } from "@/lib/tool-config";

type Phase = "processing" | "success" | "error";
type PreviewType = "audio" | "image" | "pdf" | "archive" | "file";

interface ToolResultPageProps {
  toolId: string;
  jobId: string;
}

interface ToolStatusResponse {
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  progress: number;
  logs: string[];
  error?: string;
  message?: string;
  filename?: string;
  displayFilename?: string;
  fileSize?: string;
  expiresAt?: string;
  downloadUrl?: string | null;
  previewType?: PreviewType;
}

interface PageProps {
  [key: string]: unknown;
  ziggy?: unknown;
}

const isTerminalStatus = (status: ToolStatusResponse["status"]) =>
  status === "completed" || status === "failed" || status === "cancelled";

export default function ToolResultPage({ toolId, jobId }: ToolResultPageProps) {
  const { props } = usePage<PageProps>();
  const ziggyConfig = props.ziggy as any;
  const config = toolConfigs[toolId];
  const [phase, setPhase] = useState<Phase>("processing");
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string>();
  const [resultFileName, setResultFileName] = useState<string>();
  const [resultFileSize, setResultFileSize] = useState<string>();
  const [expiresAt, setExpiresAt] = useState<string>();
  const [previewType, setPreviewType] = useState<PreviewType | undefined>(
    toolId === "vid-mp3" ? "audio" : undefined,
  );
  const [errorTitle, setErrorTitle] = useState("We couldn’t process your files");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let pollingTimeout: ReturnType<typeof setTimeout> | undefined;

    const showExpiredResult = (message?: string) => {
      setPhase("error");
      setErrorTitle("This result has expired");
      setErrorMessage(message || "Results are available for one hour. Start again to create a new result.");
    };

    const poll = async (consecutiveFailures = 0, delay = 1200): Promise<void> => {
      try {
        const statusUrl = route("tools.status", { jobId }, false, ziggyConfig);
        const response = await fetch(statusUrl, {
          headers: { Accept: "application/json" },
        });
        const statusData = await response.json() as ToolStatusResponse;

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          if (response.status === 404 || response.status === 410) {
            showExpiredResult(statusData.message);
            return;
          }

          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            setPhase("error");
            setErrorMessage(statusData.message || "This result is no longer available.");
            return;
          }

          throw new Error(statusData.message || "Unable to refresh the processing status.");
        }

        if (statusData.expiresAt && new Date(statusData.expiresAt).getTime() <= Date.now()) {
          showExpiredResult();
          return;
        }

        setProgress(statusData.progress);
        setResultFileName(statusData.displayFilename || statusData.filename);
        setResultFileSize(statusData.fileSize);
        setExpiresAt(statusData.expiresAt);
        setDownloadUrl(statusData.downloadUrl || undefined);

        if (statusData.previewType) {
          setPreviewType(statusData.previewType);
        }

        if (statusData.status === "completed") {
          setPhase("success");
        } else if (statusData.status === "failed") {
          setPhase("error");
          setErrorMessage(statusData.message || "The files could not be processed.");
        } else if (statusData.status === "cancelled") {
          setPhase("error");
          setErrorTitle("Processing cancelled");
          setErrorMessage(statusData.message || "This job was cancelled. Start again whenever you’re ready.");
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
        setErrorTitle("We lost connection to this job");
        setErrorMessage(
          error instanceof Error
            ? `${error.message} Refresh the page to try again.`
            : "Unable to refresh the processing status. Refresh the page to try again.",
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

  if (!config) {
    return (
      <div className="min-h-screen">
        <Head title="Tool Not Found" />
        <Navbar />
        <div className="container mx-auto max-w-xl px-4 py-20 text-center">
          <p className="text-muted-foreground">Tool not found.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href={route("home", {}, false, ziggyConfig)}>
              <ArrowLeft className="h-4 w-4" /> Back to Home
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const isImageTool = toolId === "img-convert" || toolId === "img-compress";
  const isArchive = previewType === "archive";
  const processingLabel = toolId === "img-convert"
    ? "Converting images…"
    : toolId === "img-compress"
      ? "Compressing images…"
      : toolId === "pdf-merge"
        ? "Processing PDFs…"
        : "Extracting audio…";
  const successTitle = toolId === "img-convert"
    ? "Conversion Complete"
    : toolId === "img-compress"
      ? "Compression Complete"
      : toolId === "pdf-merge"
        ? isArchive ? "PDF Split Complete" : "PDFs Merged"
        : "Audio Ready";
  const downloadLabel = isArchive
    ? "Download ZIP"
    : toolId === "img-convert"
      ? "Download Image"
      : toolId === "img-compress"
        ? "Download Compressed Image"
        : toolId === "pdf-merge"
          ? "Download Merged PDF"
          : "Download MP3";
  const activeProcessingMessage = toolId === "img-convert"
    ? "We are converting your images now. Your download will be ready shortly."
    : toolId === "img-compress"
      ? "We are reducing the image sizes while preserving their quality."
      : toolId === "pdf-merge"
        ? "We are processing your PDF files now."
        : "We are extracting the audio and preparing your MP3.";
  const processingMessage = progress >= 90
    ? "Almost done — we are packaging your file for download."
    : progress > 15
      ? activeProcessingMessage
      : "Your files are uploaded. Processing will begin in a moment.";

  return (
    <div className="min-h-screen">
      <Head title={`${config.title} Result`} />
      <Navbar />
      <main className="container mx-auto max-w-[86rem] px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <Link
            href={route("tool.show", { toolId }, false, ziggyConfig)}
            className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:mb-7"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {config.title}
          </Link>
        </motion.div>

        <ToolProcessingState
          phase={phase}
          progress={progress}
          resultFileName={resultFileName || config.resultFileName}
          fileSize={resultFileSize}
          expiresAt={expiresAt}
          downloadUrl={downloadUrl}
          errorMessage={errorMessage}
          errorTitle={errorTitle}
          errorActionLabel="Start Again"
          isCancelling={isCancelling}
          previewType={previewType}
          processingLabel={processingLabel}
          processingMessage={processingMessage}
          successTitle={successTitle}
          downloadLabel={downloadLabel}
          resetLabel={isImageTool
            ? "Process More Images"
            : toolId === "pdf-merge" ? "Process More PDFs" : "Convert Another"}
          onCancel={() => {
            router.post(
              route("tools.cancel", { toolId, jobId }, false, ziggyConfig),
              {},
              {
                replace: true,
                onStart: () => setIsCancelling(true),
                onError: () => setIsCancelling(false),
                onFinish: () => setIsCancelling(false),
              },
            );
          }}
          onReset={() => router.visit(route("tool.show", { toolId }, false, ziggyConfig))}
        />
      </main>
    </div>
  );
}
