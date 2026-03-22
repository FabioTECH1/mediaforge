import { useState, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Head, Link, useForm } from "@inertiajs/react";
import { ArrowLeft, FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { FileUploadZone, type UploadedFile } from "@/components/FileUploadZone";
import { ToolProcessingState } from "@/components/ToolProcessingState";
import { toolConfigs } from "@/lib/tool-config";

import { CompressorOptions, defaultCompressorOpts, type CompressorOpts } from "@/components/tool-options/CompressorOptions";
import { ConverterOptions, defaultConverterOpts, type ConverterOpts } from "@/components/tool-options/ConverterOptions";
import { MergeSplitOptions, defaultMergeSplitOpts, type MergeSplitOpts } from "@/components/tool-options/MergeSplitOptions";
import { PdfCsvOptions, defaultPdfCsvOpts, type PdfCsvOpts } from "@/components/tool-options/PdfCsvOptions";

const iconMap: Record<string, React.ElementType> = {
  FileStack, Sheet, ScanText, ImageDown, Shrink, AudioLines,
};

const categoryColors: Record<string, string> = {
  pdf: "text-red-400",
  image: "text-sky-400",
  audio: "text-emerald-400",
};

type Phase = "upload" | "processing";

interface ToolPageProps {
  toolId: string;
}

export default function ToolPage({ toolId }: ToolPageProps) {
  const config = toolId ? toolConfigs[toolId] : undefined;

  const [phase, setPhase] = useState<Phase>("upload");

  const { data, setData, post, processing } = useForm({
    files: [] as UploadedFile[],
    compressorOpts: defaultCompressorOpts,
    converterOpts: defaultConverterOpts,
    mergeSplitOpts: defaultMergeSplitOpts,
    pdfCsvOpts: defaultPdfCsvOpts,
  });

  const handleAdd = useCallback((newFiles: UploadedFile[]) => {
    setData("files", [...data.files, ...newFiles]);
  }, [data.files, setData]);

  const handleRemove = useCallback((id: string) => {
    setData("files", data.files.filter((f) => f.id !== id));
  }, [data.files, setData]);

  const handleStart = () => {
    if (data.files.length > 0 && isReady) {
      setPhase("processing");
      
      // Simulate processing (will be replaced with actual API call)
      setTimeout(() => {
        // Mock completion after 3 seconds
        // In real implementation, this would be handled by API response
      }, 3000);

      // Actual API call (commented out for now)
      // post(route('api.tool.process', { toolId }), {
      //   data: {
      //     files: data.files,
      //     options: getOptionsPayload(),
      //   },
      //   onSuccess: () => {
      //     setPhase("success");
      //   },
      // });
    }
  };

  const handleReset = () => {
    setData({
      files: [],
      compressorOpts: defaultCompressorOpts,
      converterOpts: defaultConverterOpts,
      mergeSplitOpts: defaultMergeSplitOpts,
      pdfCsvOpts: defaultPdfCsvOpts,
    });
    setPhase("upload");
  };

  const getOptionsPayload = useCallback(() => {
    switch (toolId) {
      case "img-compress": return { compressor: data.compressorOpts };
      case "img-convert": return { converter: data.converterOpts };
      case "pdf-merge": return { mergeSplit: data.mergeSplitOpts };
      case "pdf-csv": return { pdfCsv: data.pdfCsvOpts };
      default: return {};
    }
  }, [toolId, data]);

  // Readiness check — button only active when params are set
  const isReady = useMemo(() => {
    if (data.files.length === 0) return false;
    switch (toolId) {
      case "img-compress":
        return data.compressorOpts.compressionLevel > 0;
      case "img-convert":
        return data.converterOpts.format !== "";
      case "pdf-merge":
        return data.mergeSplitOpts.mode === "merge"
          ? data.files.length >= 2
          : data.mergeSplitOpts.splitMethod !== "" && (data.mergeSplitOpts.splitMethod === "extract-all" || data.mergeSplitOpts.pageRanges.trim() !== "");
      case "pdf-csv":
        return true; // auto-detect toggle has a default
      case "pdf-text":
      case "vid-mp3":
        return true;
      default:
        return true;
    }
  }, [toolId, data]);

  if (!config) {
    return (
      <div className="min-h-screen">
        <Head title="Tool Not Found - MediaForge" />
        <Navbar />
        <div className="container mx-auto max-w-xl py-20 text-center">
          <p className="text-muted-foreground">Tool not found.</p>
          <Link href={route('home')}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4" /> Back to Home
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const Icon = iconMap[config.icon];

  return (
    <div className="min-h-screen">
      <Head title={`${config.title} - MediaForge`} />
      <Navbar />
      <div className="container mx-auto max-w-xl py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <Link href={route('home')}>
            <button className="mb-8 flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </button>
          </Link>

          <div className="mb-8 flex items-center gap-4">
            <div className={`rounded-xl bg-secondary p-3 ${categoryColors[config.category]}`}>
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{config.title}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{config.description}</p>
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
            />

            {/* Tool-specific options */}
            {toolId === "img-compress" && (
              <CompressorOptions 
                options={data.compressorOpts} 
                onChange={(opts) => setData("compressorOpts", opts)} 
                fileCount={data.files.length} 
              />
            )}
            {toolId === "img-convert" && (
              <ConverterOptions 
                options={data.converterOpts} 
                onChange={(opts) => setData("converterOpts", opts)} 
              />
            )}
            {toolId === "pdf-merge" && (
              <MergeSplitOptions 
                options={data.mergeSplitOpts} 
                onChange={(opts) => setData("mergeSplitOpts", opts)} 
                files={data.files} 
              />
            )}
            {toolId === "pdf-csv" && (
              <PdfCsvOptions 
                options={data.pdfCsvOpts} 
                onChange={(opts) => setData("pdfCsvOpts", opts)} 
                fileCount={data.files.length} 
              />
            )}

            <Button
              variant="hero"
              size="lg"
              className="w-full"
              disabled={!isReady || processing}
              onClick={handleStart}
            >
              {processing ? "Processing..." : config.actionLabel}
            </Button>
          </motion.div>
        ) : (
          <ToolProcessingState
            logs={config.processingLogs}
            resultFileName={config.resultFileName}
            onReset={handleReset}
          />
        )}
      </div>
    </div>
  );
}