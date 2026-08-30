import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { motion } from "framer-motion";
import { ArrowLeft, AudioLines, FileStack, ImageDown, ScanText, Sheet, Shrink } from "lucide-react";
import { route } from "ziggy-js";
import { FileUploadZone, type UploadedFile } from "@/components/FileUploadZone";
import { Navbar } from "@/components/Navbar";
import { ToolProcessingState } from "@/components/ToolProcessingState";
import {
  CompressorOptions,
  defaultCompressorOpts,
} from "@/components/tool-options/CompressorOptions";
import {
  ConverterOptions,
  defaultConverterOpts,
} from "@/components/tool-options/ConverterOptions";
import {
  defaultMergeSplitOpts,
  MergeSplitOptions,
} from "@/components/tool-options/MergeSplitOptions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { toolConfigs } from "@/lib/tool-config";

const iconMap: Record<string, React.ElementType> = {
  FileStack,
  Sheet,
  ScanText,
  ImageDown,
  Shrink,
  AudioLines,
};

const categoryColors: Record<string, string> = {
  pdf: "text-red-400",
  image: "text-sky-400",
  audio: "text-emerald-400",
};

type Phase = "upload" | "processing" | "success" | "error";

interface ToolPageProps {
  toolId: string;
}

interface ToolStatusResponse {
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  logs: string[];
  error?: string;
  message?: string;
  filename?: string;
  fileSize?: string;
  downloadUrl?: string | null;
  previewType?: "audio" | "image" | "archive" | "file";
}

interface FlashProps {
  [key: string]: unknown;
  flash?: {
    jobId?: string;
  };
  ziggy?: unknown;
}

const isTerminalStatus = (status: ToolStatusResponse["status"]) =>
  status === "completed" || status === "failed";

export default function ToolPage({ toolId }: ToolPageProps) {
  const { props } = usePage<FlashProps>();
  const ziggyConfig = props.ziggy as any;
  const config = toolConfigs[toolId];
  const pollingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollingRunRef = useRef(0);
  const [phase, setPhase] = useState<Phase>("upload");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string>();
  const [resultFileName, setResultFileName] = useState<string>();
  const [resultFileSize, setResultFileSize] = useState<string>();
  const [resultPreviewType, setResultPreviewType] = useState<ToolStatusResponse["previewType"]>();
  const [errorMessage, setErrorMessage] = useState<string>();
  const { toast } = useToast();

  const { data, setData } = useForm({
    files: [] as UploadedFile[],
    compressorOpts: defaultCompressorOpts,
    converterOpts: defaultConverterOpts,
    mergeSplitOpts: defaultMergeSplitOpts,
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
        const statusUrl = route("tools.status", { jobId }, false, ziggyConfig);
        const response = await fetch(statusUrl, {
          headers: { Accept: "application/json" },
        });
        const statusData = await response.json() as ToolStatusResponse;

        if (pollingRun !== pollingRunRef.current) {
          return;
        }

        if (!response.ok) {
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            setPhase("error");
            setErrorMessage(statusData.message || "This conversion is no longer available.");
            return;
          }

          throw new Error(statusData.message || "Unable to refresh the conversion status.");
        }

        setProgress(statusData.progress);
        if (statusData.filename) {
          setResultFileName(statusData.filename);
        }

        if (statusData.fileSize) {
          setResultFileSize(statusData.fileSize);
        }

        if (statusData.downloadUrl) {
          setDownloadUrl(statusData.downloadUrl);
        }

        if (statusData.previewType) {
          setResultPreviewType(statusData.previewType);
        }

        if (statusData.status === "completed") {
          setPhase("success");
        } else if (statusData.status === "failed") {
          setPhase("error");
          setErrorMessage(statusData.message || "The files could not be processed.");
        }

        if (isTerminalStatus(statusData.status)) {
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

        setPhase("error");
        setErrorMessage(
          error instanceof Error
            ? `${error.message} Please try again.`
            : "Unable to refresh the conversion status. Please try again.",
        );
      }
    };

    void poll();
  }, [stopPolling, ziggyConfig]);

  useEffect(() => stopPolling, [stopPolling]);

  const handleAdd = useCallback((newFiles: UploadedFile[]) => {
    const acceptsOneFile = toolId === "vid-mp3"
      || (toolId === "pdf-merge" && data.mergeSplitOpts.mode === "split");
    setData("files", acceptsOneFile ? newFiles.slice(0, 1) : [...data.files, ...newFiles]);
  }, [data.files, data.mergeSplitOpts.mode, setData, toolId]);

  const handleRemove = useCallback((id: string) => {
    setData("files", data.files.filter((file) => file.id !== id));
  }, [data.files, setData]);

  const getOptionsPayload = useCallback(() => {
    switch (toolId) {
      case "img-compress":
        return { compressor: data.compressorOpts };
      case "img-convert":
        return { converter: data.converterOpts };
      case "pdf-merge":
        return {
          mergeSplit: {
            mode: data.mergeSplitOpts.mode,
            splitMethod: data.mergeSplitOpts.mode === "split" ? data.mergeSplitOpts.splitMethod : null,
            pageRanges: data.mergeSplitOpts.mode === "split"
              && data.mergeSplitOpts.splitMethod !== "extract-all"
              ? data.mergeSplitOpts.pageRanges.trim()
              : null,
          },
        };
      default:
        return {};
    }
  }, [data, toolId]);

  const isReady = useMemo(() => {
    if (data.files.length === 0) {
      return false;
    }

    switch (toolId) {
      case "img-compress":
        return data.compressorOpts.compressionLevel > 0;
      case "img-convert":
        return data.converterOpts.format !== ""
          && (data.converterOpts.format !== "ico" || data.converterOpts.icoSizes.length > 0);
      case "pdf-merge":
        return data.mergeSplitOpts.mode === "merge"
          ? data.files.length >= 2
          : data.mergeSplitOpts.splitMethod !== ""
            && (data.mergeSplitOpts.splitMethod === "extract-all" || data.mergeSplitOpts.pageRanges.trim() !== "");
      case "vid-mp3":
        return data.files.length === 1;
      default:
        return true;
    }
  }, [data, toolId]);

  const handleStart = useCallback(() => {
    if (!isReady || isSubmitting) {
      return;
    }

    stopPolling();
    setPhase("processing");
    setIsSubmitting(true);
    setProgress(1);
    setErrorMessage(undefined);
    setDownloadUrl(undefined);

    const formData = new FormData();
    const filesToUpload = toolId === "pdf-merge"
      && data.mergeSplitOpts.mode === "merge"
      && data.mergeSplitOpts.fileOrder.length > 0
      ? [
          ...data.mergeSplitOpts.fileOrder
            .map((id) => data.files.find((file) => file.id === id))
            .filter(Boolean) as UploadedFile[],
          ...data.files.filter((file) => !data.mergeSplitOpts.fileOrder.includes(file.id)),
        ]
      : data.files;

    filesToUpload.forEach((uploadedFile, index) => {
      formData.append(`files[${index}]`, uploadedFile.file);
    });
    formData.append("options", JSON.stringify(getOptionsPayload()));

    router.post(route("api.tool.process", { toolId }, false, ziggyConfig), formData, {
      forceFormData: true,
      preserveState: true,
      preserveScroll: true,
      onProgress: (event) => {
        const percentage = event?.percentage ?? 0;
        setProgress(Math.max(1, Math.min(15, Math.round(percentage * 0.15))));
      },
      onSuccess: (page) => {
        const jobId = (page.props as FlashProps).flash?.jobId;

        if (!jobId) {
          setPhase("error");
          setErrorMessage("The conversion could not be started. Please try again.");
          return;
        }

        startPolling(jobId);
      },
      onError: (errors) => {
        setPhase("upload");
        const description = Object.values(errors).join(", ") || "Please try again.";
        toast({
          title: "Upload failed",
          description,
          variant: "destructive",
        });
      },
      onFinish: () => setIsSubmitting(false),
    });
  }, [data.files, getOptionsPayload, isReady, isSubmitting, startPolling, stopPolling, toast, toolId, ziggyConfig]);

  const handleReset = useCallback(() => {
    stopPolling();
    setData({
      files: [],
      compressorOpts: defaultCompressorOpts,
      converterOpts: defaultConverterOpts,
      mergeSplitOpts: defaultMergeSplitOpts,
    });
    setPhase("upload");
    setIsSubmitting(false);
    setProgress(0);
    setDownloadUrl(undefined);
    setResultFileName(undefined);
    setResultFileSize(undefined);
    setResultPreviewType(undefined);
    setErrorMessage(undefined);
  }, [setData, stopPolling]);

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

  const Icon = iconMap[config.icon];
  const isSingleFileTool = toolId === "vid-mp3"
    || (toolId === "pdf-merge" && data.mergeSplitOpts.mode === "split");
  const isImageTool = toolId === "img-convert" || toolId === "img-compress";
  const previewType = resultPreviewType || (toolId === "vid-mp3" ? "audio" : undefined);
  const isArchive = previewType === "archive";
  const processingLabel = toolId === "img-convert"
    ? "Converting images…"
    : toolId === "img-compress"
      ? "Compressing images…"
      : toolId === "pdf-merge"
        ? data.mergeSplitOpts.mode === "merge" ? "Merging PDFs…" : "Splitting PDF…"
        : "Extracting audio…";
  const successTitle = toolId === "img-convert"
    ? "Conversion Complete"
    : toolId === "img-compress"
      ? "Compression Complete"
      : toolId === "pdf-merge"
        ? data.mergeSplitOpts.mode === "merge" ? "PDFs Merged" : "PDF Split Complete"
        : "Audio Ready";
  const downloadLabel = isArchive
    ? "Download ZIP"
    : toolId === "img-convert"
      ? "Download Image"
      : toolId === "img-compress"
        ? "Download Compressed Image"
        : toolId === "pdf-merge"
          ? data.mergeSplitOpts.mode === "merge" ? "Download Merged PDF" : "Download ZIP"
          : "Download MP3";
  const activeProcessingMessage = toolId === "img-convert"
    ? "We are converting your images now. Your download will be ready shortly."
    : toolId === "img-compress"
      ? "We are reducing the image sizes while preserving their quality."
      : toolId === "pdf-merge"
        ? data.mergeSplitOpts.mode === "merge"
          ? "We are combining your PDFs in the order you selected."
          : "We are separating your PDF into the requested files."
        : "We are extracting the audio and preparing your MP3.";
  const processingMessage = isSubmitting
    ? "We are securely uploading your files and getting them ready."
    : progress >= 90
      ? "Almost done — we are packaging your file for download."
      : progress > 15
        ? activeProcessingMessage
        : "Your files are ready. Processing will begin in a moment.";

  return (
    <div className="min-h-screen">
      <Head title={config.title} />
      <Navbar />
      <main className="container mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <Link
            href={route("home", {}, false, ziggyConfig)}
            className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:mb-8"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="mb-6 flex items-start gap-3 sm:mb-8 sm:items-center sm:gap-4">
            <div className={`rounded-xl bg-secondary p-3 ${categoryColors[config.category]}`}>
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold sm:text-2xl">{config.title}</h1>
              <p className="mt-1 text-sm leading-5 text-muted-foreground">{config.description}</p>
            </div>
          </div>
        </motion.div>

        {phase === "upload" ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <FileUploadZone
              accept={config.acceptedFiles}
              files={data.files}
              onAdd={handleAdd}
              onRemove={handleRemove}
              multiple={!isSingleFileTool}
              maxFiles={isSingleFileTool ? 1 : isImageTool ? 5 : toolId === "pdf-merge" ? 10 : undefined}
              maxSizeMB={isImageTool ? 25 : 100}
            />

            {toolId === "img-compress" && (
              <CompressorOptions
                options={data.compressorOpts}
                onChange={(options) => setData("compressorOpts", options)}
                fileCount={data.files.length}
              />
            )}
            {toolId === "img-convert" && (
              <ConverterOptions
                options={data.converterOpts}
                onChange={(options) => setData("converterOpts", options)}
              />
            )}
            {toolId === "pdf-merge" && (
              <MergeSplitOptions
                options={data.mergeSplitOpts}
                onChange={(options) => {
                  setData("mergeSplitOpts", options);

                  if (options.mode === "split" && data.files.length > 1) {
                    setData("files", data.files.slice(0, 1));
                  }
                }}
                files={data.files}
              />
            )}

            <Button
              variant="hero"
              size="lg"
              className="w-full"
              disabled={!isReady || isSubmitting}
              onClick={handleStart}
            >
              {isSubmitting
                ? "Uploading..."
                : toolId === "pdf-merge"
                  ? data.mergeSplitOpts.mode === "merge" ? "Merge PDFs" : "Split PDF"
                  : config.actionLabel}
            </Button>
          </motion.div>
        ) : (
          <ToolProcessingState
            phase={phase}
            progress={progress}
            resultFileName={resultFileName || config.resultFileName}
            fileSize={resultFileSize}
            downloadUrl={downloadUrl}
            errorMessage={errorMessage}
            previewType={previewType}
            processingLabel={processingLabel}
            processingMessage={processingMessage}
            successTitle={successTitle}
            downloadLabel={downloadLabel}
            resetLabel={isImageTool
              ? "Process More Images"
              : toolId === "pdf-merge" ? "Process More PDFs" : "Convert Another"}
            onReset={handleReset}
          />
        )}
      </main>
    </div>
  );
}
