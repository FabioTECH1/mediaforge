export type Platform = "tiktok" | "youtube" | "twitter" | "instagram" | "generic";
export type JobStatus = "idle" | "processing" | "success" | "error";

export interface JobState {
  status: JobStatus;
  progress: number;
  logs: string[];
  fileName: string;
  fileSize: string;
  error?: string;
}

export interface UtilityTool {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "pdf" | "image" | "audio";
}

export interface ToolConfig {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "pdf" | "image" | "audio";
  actionLabel: string;
  acceptedFiles: string;
  processingLogs: string[];
  resultFileName: string;
}

export interface UploadedFile {
  id: string;
  name: string;
  size: string;
  type: string;
  preview?: string;
}

// Tool-specific options
export interface CompressorOpts {
  compressionLevel: number;
  targetSizeMB: string;
}

export interface ConverterOpts {
  format: string;
}

export interface MergeSplitOpts {
  mode: "merge" | "split";
  splitMethod: string;
  pageRanges: string;
}

export interface PdfCsvOpts {
  autoDetect: boolean;
  delimiter: string;
}

export type ToolOptions = {
  compressor?: CompressorOpts;
  converter?: ConverterOpts;
  mergeSplit?: MergeSplitOpts;
  pdfCsv?: PdfCsvOpts;
};