import { useState, useCallback, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import { Head, Link, useForm, router } from "@inertiajs/react";
import { Navbar } from "@/components/Navbar";
import { HeroDownloader } from "@/components/HeroDownloader";
import { UtilityGrid } from "@/components/UtilityGrid";
import { ActiveJobCard } from "@/components/ActiveJobCard";
import { SuccessCard } from "@/components/SuccessCard";
import { detectPlatform, type Platform, type JobState } from "@/lib/mock";

const initialJob: JobState = {
  status: "idle",
  progress: 0,
  logs: [],
  fileName: "",
  fileSize: "",
};

export default function Index() {
  const [job, setJob] = useState<JobState>(initialJob);
  const cancelRef = useRef<(() => void) | null>(null);

  const { data, setData, post, processing, errors } = useForm({
    url: "",
    platform: null as Platform | null,
  });

  const handleSubmit = useCallback(() => {
    const platform = detectPlatform(data.url);
    if (!platform) return;

    const fileName = `mediaforge_${platform}_${Date.now().toString(36)}.mp4`;
    setJob({ ...initialJob, status: "processing", fileName });

    // Start mock simulation (will be replaced with actual API call)
    const logs = [
      "Connecting to platform...",
      "Fetching metadata...",
      "Processing stream...",
      "Finalizing download...",
    ];

    let i = 0;
    const interval = setInterval(() => {
      if (i < logs.length) {
        const progress = Math.round(((i + 1) / logs.length) * 100);
        const estimatedSize = `${(3.2 + i * 1.8).toFixed(1)} MB`;
        setJob(prev => ({
          ...prev,
          progress,
          logs: logs.slice(0, i + 1),
          fileSize: estimatedSize,
        }));
        i++;
      } else {
        clearInterval(interval);
        setJob(prev => ({ ...prev, status: "success", progress: 100 }));
      }
    }, 900);

    cancelRef.current = () => clearInterval(interval);

    // Actual API call (commented out for now)
    // post(route('api.download'), {
    //   data: { url: data.url, platform },
    //   onSuccess: (page) => {
    //     // Handle response from backend
    //   },
    // });
  }, [data.url]);

  const handleReset = useCallback(() => {
    cancelRef.current?.();
    setJob(initialJob);
    setData("url", "");
  }, []);

  const isProcessing = job.status === "processing";
  const isSuccess = job.status === "success";

  return (
    <>
      <Head title="MediaForge - Download · Convert · Extract" />
      <div className="min-h-screen">
        <Navbar />
        <HeroDownloader 
          onSubmit={handleSubmit} 
          isProcessing={isProcessing}
          url={data.url}
          setUrl={(url) => setData("url", url)}
        />

        {/* Job state area */}
        <div className="container mx-auto max-w-xl pb-8">
          <AnimatePresence mode="wait">
            {isProcessing && <ActiveJobCard key="processing" job={job} />}
            {isSuccess && <SuccessCard key="success" job={job} onReset={handleReset} />}
          </AnimatePresence>
        </div>

        <UtilityGrid />

        <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} MediaForge. Built for speed.
        </footer>
      </div>
    </>
  );
}