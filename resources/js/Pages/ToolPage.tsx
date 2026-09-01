import { useCallback, useMemo, useRef, useState } from "react";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { motion } from "framer-motion";
import { ArrowLeft, AudioLines, FileStack, ImageDown, ScanText, Sheet, Shrink } from "lucide-react";
import { route } from "ziggy-js";
import { FileUploadZone, type UploadedFile } from "@/components/FileUploadZone";
import { Navbar } from "@/components/Navbar";
import { ProcessingOverlay } from "@/components/ProcessingOverlay";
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
import { cn } from "@/lib/utils";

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

interface ToolPageProps {
  toolId: string;
}

interface FlashProps {
  [key: string]: unknown;
  ziggy?: unknown;
}

export default function ToolPage({ toolId }: ToolPageProps) {
  const { props } = usePage<FlashProps>();
  const ziggyConfig = props.ziggy as any;
  const config = toolConfigs[toolId];
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const uploadCancelTokenRef = useRef<{ cancel: () => void } | null>(null);
  const { toast } = useToast();

  const { data, setData } = useForm({
    files: [] as UploadedFile[],
    compressorOpts: defaultCompressorOpts,
    converterOpts: defaultConverterOpts,
    mergeSplitOpts: defaultMergeSplitOpts,
  });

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

    setIsSubmitting(true);
    setProgress(1);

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
      onCancelToken: (cancelToken) => {
        uploadCancelTokenRef.current = cancelToken;
      },
      onProgress: (event) => {
        const percentage = event?.percentage ?? 0;
        setProgress(Math.max(1, Math.min(15, Math.round(percentage * 0.15))));
      },
      onError: (errors) => {
        const description = Object.values(errors).join(", ") || "Please try again.";
        toast({
          title: "Upload failed",
          description,
          variant: "destructive",
        });
      },
      onFinish: () => {
        uploadCancelTokenRef.current = null;
        setIsSubmitting(false);
      },
    });
  }, [data.files, getOptionsPayload, isReady, isSubmitting, toast, toolId, ziggyConfig]);

  const handleCancelUpload = useCallback(() => {
    uploadCancelTokenRef.current?.cancel();
    uploadCancelTokenRef.current = null;
    setProgress(0);
    setIsSubmitting(false);
  }, []);

  if (!config) {
    return (
      <div className="min-h-screen bg-[#0B0D10] text-[#F2F3F4]">
        <Head title="Tool Not Found" />
        <Navbar />
        <div className="container mx-auto max-w-xl px-4 py-20 text-center">
          <p className="text-[#8B9299]">Tool not found.</p>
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

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F2F3F4]">
      <Head title={config.title} />
      <Navbar />
      <main className="container mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <Link
            href={route("home", {}, false, ziggyConfig)}
            className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-[#8B9299] transition-colors hover:text-[#F2F3F4] sm:mb-8"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="mb-6 flex items-start gap-3.5 sm:mb-8 sm:items-center sm:gap-4">
            <div className="rounded-lg border border-[#262B31] bg-[#14171B] p-3 text-[#00F5FC]">
              <Icon className="h-6 w-6 stroke-[1.75]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-semibold text-[#F2F3F4] sm:text-2xl">{config.title}</h1>
              <p className="mt-1 text-sm leading-relaxed text-[#8B9299]">{config.description}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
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
            className={cn(
              "h-11 w-full font-semibold",
              !isReady && "border border-[#262B31] bg-[#1B1F24] text-[#8B9299] hover:bg-[#1B1F24] hover:text-[#8B9299] opacity-100",
            )}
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

        <ProcessingOverlay
          open={isSubmitting}
          progress={progress}
          title="Uploading files"
          message="We are securely uploading your files and preparing the processing page."
          cancelLabel="Cancel upload"
          onCancel={handleCancelUpload}
        />
      </main>
    </div>
  );
}
