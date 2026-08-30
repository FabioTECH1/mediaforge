import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Head, useForm, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import { Navbar } from "@/components/Navbar";
import { HeroDownloader } from "@/components/HeroDownloader";
import { UtilityGrid } from "@/components/UtilityGrid";
import { ActiveJobCard } from "@/components/ActiveJobCard";
import { SuccessCard } from "@/components/SuccessCard";
import { ProcessingOverlay } from "@/components/ProcessingOverlay";
import { defaultVideoDownloadOpts, type VideoDownloadOpts } from "@/components/tool-options/VideoDownloadOptions";
import { detectPlatform, type JobState, type Platform } from "@/lib/mock";
import { scrollToResult } from "@/lib/resultNavigation";
import type { DownloadErrorResponse, DownloadJobResponse, DownloadStatusResponse } from "@/types";

const initialJob: JobState = {
  status: "idle",
  progress: 0,
  logs: [],
  fileName: "",
  fileSize: "",
};

const terminalStatus = (status: DownloadStatusResponse["status"]) =>
  status === "completed" || status === "failed";

export default function Index() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;
  const pollingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollingRunRef = useRef(0);
  const resultSectionRef = useRef<HTMLDivElement>(null);
  const [job, setJob] = useState<JobState>(initialJob);
  const [videoOpts, setVideoOpts] = useState<VideoDownloadOpts>(defaultVideoDownloadOpts);
  const { data, setData } = useForm({
    url: "",
    platform: null as Platform | null,
  });

  const stopPolling = useCallback(() => {
    pollingRunRef.current += 1;

    if (pollingTimeoutRef.current !== null) {
      clearTimeout(pollingTimeoutRef.current);
      pollingTimeoutRef.current = null;
    }
  }, []);

  const startPolling = useCallback((jobId: string) => {
    stopPolling();
    const pollingRun = pollingRunRef.current;

    const poll = async (consecutiveFailures = 0, delay = 1200): Promise<void> => {
      try {
        const statusUrl = route("api.download.status", { jobId }, false, ziggyConfig);
        const response = await fetch(statusUrl, {
          headers: { Accept: "application/json" },
        });
        const responseData = await response.json() as DownloadStatusResponse | DownloadErrorResponse;

        if (pollingRun !== pollingRunRef.current) {
          return;
        }

        if (!response.ok) {
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            setJob((previous) => ({
              ...previous,
              status: "error",
              error: responseData.message || "This download is no longer available.",
            }));
            return;
          }

          throw new Error(responseData.message || "Unable to refresh download status.");
        }

        const statusData = responseData as DownloadStatusResponse;
        setJob((previous) => ({
          ...previous,
          status: statusData.status === "completed"
            ? "success"
            : statusData.status === "failed"
              ? "error"
              : "processing",
          progress: statusData.progress,
          logs: statusData.logs.map((log) => log.message),
          fileName: statusData.downloadName || statusData.filename || previous.fileName,
          fileSize: statusData.fileSize || previous.fileSize,
          downloadUrl: statusData.downloadUrl || previous.downloadUrl,
          error: statusData.status === "failed" ? statusData.message : undefined,
        }));

        if (terminalStatus(statusData.status)) {
          pollingTimeoutRef.current = null;
          return;
        }

        const nextDelay = Math.min(5000, Math.round(delay * 1.35));
        pollingTimeoutRef.current = setTimeout(() => void poll(0, nextDelay), delay);
      } catch (error) {
        if (pollingRun !== pollingRunRef.current) {
          return;
        }

        if (consecutiveFailures < 4) {
          const retryDelay = Math.min(8000, 1500 * (2 ** consecutiveFailures));
          pollingTimeoutRef.current = setTimeout(
            () => void poll(consecutiveFailures + 1, retryDelay),
            retryDelay,
          );
          return;
        }

        setJob((previous) => ({
          ...previous,
          status: "error",
          error: error instanceof Error
            ? `${error.message} Please try again.`
            : "Unable to refresh download status. Please try again.",
        }));
      }
    };

    void poll();
  }, [stopPolling, ziggyConfig]);

  const handleSubmit = useCallback(async () => {
    const platform = detectPlatform(data.url);

    if (!platform) {
      setJob({
        ...initialJob,
        status: "error",
        error: "Enter a valid HTTPS video link from TikTok, YouTube, Instagram, or X.",
      });
      return;
    }

    stopPolling();
    setJob({ ...initialJob, status: "processing", logs: ["Submitting download…"] });

    try {
      const storeUrl = route("api.download.store", {}, false, ziggyConfig);
      const response = await fetch(storeUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          url: data.url.trim(),
          quality: videoOpts.audioOnly ? "audio" : videoOpts.quality,
        }),
      });
      const responseData = await response.json() as DownloadJobResponse | DownloadErrorResponse;

      if (!response.ok || !("jobId" in responseData)) {
        throw new Error(responseData.message || "Failed to start download.");
      }

      setJob((previous) => ({
        ...previous,
        logs: [responseData.message],
      }));
      startPolling(responseData.jobId);
    } catch (error) {
      setJob((previous) => ({
        ...previous,
        status: "error",
        error: error instanceof Error ? error.message : "Failed to start download.",
      }));
    }
  }, [data.url, startPolling, stopPolling, videoOpts, ziggyConfig]);

  const handleReset = useCallback(() => {
    stopPolling();
    setJob(initialJob);
    setData("url", "");
  }, [setData, stopPolling]);

  const handleUrlChange = useCallback((url: string) => {
    setData("url", url);

    if (job.status === "error") {
      setJob(initialJob);
    }
  }, [job.status, setData]);

  useEffect(() => stopPolling, [stopPolling]);

  useEffect(() => {
    if (job.status !== "success") {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      scrollToResult(
        resultSectionRef.current,
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, [job.status]);

  const isProcessing = job.status === "processing";
  const processingMessage = job.progress >= 90
    ? "Almost done — we are preparing your file for download."
    : job.progress > 0
      ? "We are fetching and preparing your media now."
      : "We are starting your download. This usually takes only a moment.";

  return (
    <>
      <Head title="Download · Convert · Extract" />
      <div className="min-h-screen">
        <Navbar />
        <HeroDownloader
          onSubmit={handleSubmit}
          isProcessing={isProcessing}
          url={data.url}
          setUrl={handleUrlChange}
          videoOpts={videoOpts}
          setVideoOpts={setVideoOpts}
        />

        <div ref={resultSectionRef} className="container mx-auto max-w-xl scroll-m-6 px-4 pb-8 sm:px-6">
          <AnimatePresence mode="wait">
            {job.status === "error" && <ActiveJobCard key="error" job={job} onReset={handleReset} />}
            {job.status === "success" && <SuccessCard key="success" job={job} onReset={handleReset} />}
          </AnimatePresence>
        </div>

        <ProcessingOverlay
          open={isProcessing}
          progress={job.progress}
          title="Preparing your download"
          message={processingMessage}
        />

        <UtilityGrid />

        <footer className="border-t border-border px-4 py-8 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} MediaForge. Built for speed.
        </footer>
      </div>
    </>
  );
}
