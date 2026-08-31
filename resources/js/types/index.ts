export type Platform = "tiktok" | "youtube" | "twitter" | "instagram";
export type DownloadStatus = "queued" | "processing" | "downloading" | "processing_video" | "moving_file" | "generating_url" | "completed" | "failed" | "cancelled";
export type JobStatus = "idle" | "processing" | "success" | "error";

export interface JobState {
  status: JobStatus;
  progress: number;
  logs: string[];
  fileName: string;
  fileSize: string;
  error?: string;
  downloadUrl?: string;
}

export interface DownloadJobResponse {
  jobId: string;
  cancelToken: string;
  status: DownloadStatus;
  message: string;
  platform: string;
}

export interface DownloadStatusResponse {
  status: DownloadStatus;
  progress: number;
  message: string;
  platform: string;
  downloadUrl?: string | null;
  filename?: string | null;
  downloadName?: string | null;
  fileSize?: string | null;
  expiresAt?: string | null;
  timestamp: string;
  error?: string | null;
  logs: Array<{
    message: string;
    timestamp: string;
    level: 'info' | 'warning' | 'error';
  }>;
}

export interface DownloadProgressResponse {
  status: DownloadStatus;
  progress: number;
  message: string;
  logs: Array<{
    message: string;
    timestamp: string;
    level: 'info' | 'warning' | 'error';
  }>;
  timestamp: string;
  error?: string;
}

export interface DownloadErrorResponse {
  status: 'failed';
  message: string;
  error: string;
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
