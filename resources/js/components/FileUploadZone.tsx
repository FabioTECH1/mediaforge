import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, FileText, Image, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export interface UploadedFile {
  id: string;
  name: string;
  size: string;
  type: string;
  file: File;
}

interface Props {
  accept: string;
  files: UploadedFile[];
  onAdd: (files: UploadedFile[]) => void;
  onRemove: (id: string) => void;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
}

const fileIcon = (type: string) => {
  if (type.includes("pdf") || type.includes("text")) return FileText;
  if (type.includes("image")) return Image;
  return Music;
};

export function FileUploadZone({
  accept,
  files,
  onAdd,
  onRemove,
  multiple = true,
  maxFiles,
  maxSizeMB = 100,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const acceptedFormats = accept
    .split(",")
    .map((extension) => extension.trim().replace(/^\./, "").toUpperCase())
    .filter((extension, index, formats) => extension !== "JPEG" && formats.indexOf(extension) === index)
    .join(", ");

  const processFiles = useCallback(
    (fileList: FileList) => {
      const allowedExtensions = accept.split(",").map((extension) => extension.trim().toLowerCase());
      const candidates = Array.from(fileList);

      if (!multiple && candidates.length > 1) {
        toast({
          title: "One file at a time",
          description: "Only the first selected file was added.",
        });
      }

      const validFiles: UploadedFile[] = candidates
        .filter(f => {
          if (accept === "*") return true;
          const extension = "." + f.name.split(".").pop()?.toLowerCase();
          const isAllowedType = allowedExtensions.includes(extension) || allowedExtensions.includes(f.type.toLowerCase());
          const isUnderLimit = f.size <= maxSizeMB * 1024 * 1024;

          if (!isUnderLimit) {
            toast({
              title: "File too large",
              description: `File ${f.name} exceeds the ${maxSizeMB}MB limit.`,
              variant: "destructive",
            });
            return false;
          }

          if (!isAllowedType) {
            toast({
              title: "Unsupported file",
              description: `${f.name} is not one of the accepted formats.`,
              variant: "destructive",
            });
          }

          return isAllowedType;
        })
        .map((f) => ({
          id: `${f.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          size: f.size < 1024 * 1024
            ? `${(f.size / 1024).toFixed(1)} KB`
            : `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
          type: f.type || "application/octet-stream",
          file: f,
        }));

      const availableSlots = maxFiles === undefined
        ? validFiles.length
        : Math.max(0, maxFiles - (multiple ? files.length : 0));
      const newFiles = validFiles.slice(0, multiple ? availableSlots : 1);

      if (newFiles.length < validFiles.length && multiple) {
        toast({
          title: "File limit reached",
          description: `You can upload up to ${maxFiles} file${maxFiles === 1 ? "" : "s"} here.`,
        });
      }

      if (newFiles.length > 0) {
        onAdd(newFiles);
      }
    },
    [accept, files.length, maxFiles, maxSizeMB, multiple, onAdd, toast]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files.length) processFiles(e.dataTransfer.files);
    },
    [processFiles]
  );

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Choose ${multiple ? "files" : "a file"}. Accepted formats: ${acceptedFormats}`}
        className={`group relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00F5FC] sm:p-10 ${
          isDragging
            ? "border-[#00F5FC] bg-[#14171B]"
            : "border-[#262B31] bg-[#14171B] hover:border-[#3A414A] hover:bg-[#181C22]"
        }`}
      >
        <div className="rounded-md bg-[#1B1F24] p-2.5 text-[#8B9299] transition-colors group-hover:text-[#00F5FC]">
          <Upload className="h-5 w-5 stroke-[1.75]" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-[#F2F3F4]">
            Drop {multiple ? "files" : "a file"} here or <span className="text-[#00F5FC]">browse</span>
          </p>
          <p className="mt-1 text-xs text-[#8B9299]">
            {acceptedFormats} · Up to {maxSizeMB} MB per file
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          aria-hidden="true"
          onChange={(event) => {
            if (event.target.files) {
              processFiles(event.target.files);
              event.target.value = "";
            }
          }}
        />
      </div>

      <AnimatePresence>
        {files.map((file) => {
          const Icon = fileIcon(file.type);
          return (
            <motion.div
              key={file.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-3 rounded-lg border border-[#262B31] bg-[#14171B] p-3">
                <div className="rounded-md bg-[#1B1F24] p-2 text-[#00F5FC]">
                  <Icon className="h-4 w-4 stroke-[1.75]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F2F3F4]">{file.name}</p>
                  <p className="text-xs text-[#8B9299]">{file.size}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-[#8B9299] hover:bg-[#1B1F24] hover:text-[#E5484D]"
                  aria-label={`Remove ${file.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(file.id);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
