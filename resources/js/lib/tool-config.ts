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

export const toolConfigs: Record<string, ToolConfig> = {
  "pdf-merge": {
    id: "pdf-merge",
    title: "Merge / Split PDF",
    description: "Combine multiple PDFs into one or split a PDF into separate pages.",
    icon: "FileStack",
    category: "pdf",
    actionLabel: "Start Merging",
    acceptedFiles: ".pdf",
    processingLogs: [
      "Analyzing PDF structure…",
      "Reading page metadata…",
      "Reordering pages…",
      "Rebuilding document tree…",
      "Compressing output…",
      "Finalizing merged PDF…",
    ],
    resultFileName: "merged_document.pdf",
  },
  "pdf-csv": {
    id: "pdf-csv",
    title: "PDF → CSV",
    description: "Extract tables from PDF documents into clean spreadsheet format.",
    icon: "Sheet",
    category: "pdf",
    actionLabel: "Convert to CSV",
    acceptedFiles: ".pdf",
    processingLogs: [
      "Parsing PDF layout…",
      "Detecting table boundaries…",
      "Extracting cell values…",
      "Normalizing column headers…",
      "Generating CSV output…",
    ],
    resultFileName: "extracted_data.csv",
  },
  "pdf-text": {
    id: "pdf-text",
    title: "PDF → Text (OCR)",
    description: "Extract text from scanned documents using optical character recognition.",
    icon: "ScanText",
    category: "pdf",
    actionLabel: "Extract Text",
    acceptedFiles: ".pdf,.png,.jpg,.jpeg",
    processingLogs: [
      "Loading document pages…",
      "Running OCR engine…",
      "Detecting text regions…",
      "Recognizing characters…",
      "Assembling text output…",
    ],
    resultFileName: "extracted_text.txt",
  },
  "img-convert": {
    id: "img-convert",
    title: "Image Converter",
    description: "Convert images to WebP, PNG, JPG, AVIF, or a multi-size ICO file.",
    icon: "ImageDown",
    category: "image",
    actionLabel: "Convert Images",
    acceptedFiles: ".png,.jpg,.jpeg,.webp,.bmp,.gif,.avif",
    processingLogs: [
      "Reading image metadata…",
      "Decoding source format…",
      "Applying color profile…",
      "Encoding target format…",
      "Optimizing file size…",
    ],
    resultFileName: "converted_image.webp",
  },
  "img-compress": {
    id: "img-compress",
    title: "Image Compressor",
    description: "Compress up to five JPG, PNG, or WebP images while controlling output size.",
    icon: "Shrink",
    category: "image",
    actionLabel: "Compress Images",
    acceptedFiles: ".png,.jpg,.jpeg,.webp",
    processingLogs: [
      "Analyzing image quality…",
      "Calculating optimal compression…",
      "Applying lossy reduction…",
      "Stripping EXIF metadata…",
      "Finalizing compressed output…",
    ],
    resultFileName: "compressed_image.jpg",
  },
  "vid-mp3": {
    id: "vid-mp3",
    title: "Video → MP3",
    description: "Extract a high-quality 320 kbps MP3 from a supported video file.",
    icon: "AudioLines",
    category: "audio",
    actionLabel: "Extract Audio",
    acceptedFiles: ".mp4,.mov,.avi,.mkv,.webm,.mpeg,.mpg",
    processingLogs: [
      "Demuxing video container…",
      "Isolating audio stream…",
      "Detecting codec (AAC)…",
      "Transcoding to MP3 320kbps…",
      "Writing ID3 tags…",
      "Finalizing audio file…",
    ],
    resultFileName: "extracted_audio.mp3",
  },
};
