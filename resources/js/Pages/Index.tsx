import { useCallback, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Head, router, useForm, usePage } from "@inertiajs/react";
import { route } from "ziggy-js";
import { Navbar } from "@/components/Navbar";
import { HeroDownloader } from "@/components/HeroDownloader";
import { UtilityGrid } from "@/components/UtilityGrid";
import { ActiveJobCard } from "@/components/ActiveJobCard";
import { defaultVideoDownloadOpts, type VideoDownloadOpts } from "@/components/tool-options/VideoDownloadOptions";
import { detectPlatform, type JobState, type Platform } from "@/lib/mock";
import type { DownloadErrorResponse, DownloadJobResponse } from "@/types";

const initialJob: JobState = {
  status: "idle",
  progress: 0,
  logs: [],
  fileName: "",
  fileSize: "",
};

export default function Index() {
  const { props } = usePage();
  const ziggyConfig = props.ziggy as any;
  const [job, setJob] = useState<JobState>(initialJob);
  const [videoOpts, setVideoOpts] = useState<VideoDownloadOpts>(defaultVideoDownloadOpts);
  const { data, setData } = useForm({
    url: "",
    platform: null as Platform | null,
  });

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

      window.sessionStorage.setItem(
        `mediaforge:download-cancel:${responseData.jobId}`,
        responseData.cancelToken,
      );
      router.visit(route("download.result", { jobId: responseData.jobId }, false, ziggyConfig));
    } catch (error) {
      setJob((previous) => ({
        ...previous,
        status: "error",
        error: error instanceof Error ? error.message : "Failed to start download.",
      }));
    }
  }, [data.url, videoOpts, ziggyConfig]);

  const handleReset = useCallback(() => {
    setJob(initialJob);
    setData("url", "");
  }, [setData]);

  const handleUrlChange = useCallback((url: string) => {
    setData("url", url);

    if (job.status === "error") {
      setJob(initialJob);
    }
  }, [job.status, setData]);

  const isProcessing = job.status === "processing";

  return (
    <>
      <Head title="Download · Convert · Extract" />
      <div className="min-h-screen bg-[#0B0D10] text-[#F2F3F4]">
        <Navbar />
        <HeroDownloader
          onSubmit={handleSubmit}
          isProcessing={isProcessing}
          url={data.url}
          setUrl={handleUrlChange}
          videoOpts={videoOpts}
          setVideoOpts={setVideoOpts}
        />

        <div className="container mx-auto max-w-xl px-4 pb-8 sm:px-6">
          <AnimatePresence mode="wait">
            {job.status === "error" && <ActiveJobCard key="error" job={job} onReset={handleReset} />}
          </AnimatePresence>
        </div>

        <UtilityGrid />

        <footer className="border-t border-[#262B31] px-4 py-8 text-center text-xs text-[#8B9299]">
          © {new Date().getFullYear()} MediaForge. Built for speed.
        </footer>
      </div>
    </>
  );
}
