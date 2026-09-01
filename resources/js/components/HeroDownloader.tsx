import { useCallback, useEffect, useState, type ClipboardEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CircleAlert, Clipboard, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { detectPlatform, getLinkValidationMessage, type Platform } from "@/lib/mock";
import { PlatformBadge } from "./PlatformBadge";
import { VideoDownloadOptions, type VideoDownloadOpts } from "@/components/tool-options/VideoDownloadOptions";

interface Props {
  onSubmit: () => void;
  isProcessing: boolean;
  url: string;
  setUrl: (url: string) => void;
  videoOpts: VideoDownloadOpts;
  setVideoOpts: (opts: VideoDownloadOpts) => void;
}

export function HeroDownloader({ onSubmit, isProcessing, url, setUrl, videoOpts, setVideoOpts }: Props) {
  const [shouldValidate, setShouldValidate] = useState(false);
  const detected = detectPlatform(url);
  const validationMessage = getLinkValidationMessage(url, shouldValidate);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text.trim());
      setShouldValidate(true);
    } catch {
      // clipboard denied
    }
  }, [setUrl]);

  const handleInputPaste = useCallback((event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text").trim();

    event.preventDefault();
    setUrl(text);
    setShouldValidate(true);
  }, [setUrl]);

  const handleSubmit = () => {
    if (detected && !isProcessing) {
      onSubmit();

      return;
    }

    setShouldValidate(true);
  };

  useEffect(() => {
    if (url.trim() === "") {
      setShouldValidate(false);
    }
  }, [url]);

  return (
    <section className="relative px-4 py-16 sm:px-6 sm:py-24 md:py-28">
      <div className="container relative z-10 mx-auto max-w-2xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F2F3F4] sm:text-5xl md:text-6xl">
            Media tools that just work.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#8B9299] sm:text-base md:text-lg">
            Paste any link from TikTok, YouTube, X, or Instagram. We handle the rest.
          </p>
        </motion.div>

        <motion.div
          className="mt-8 sm:mt-10"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <div
            className={cn(
              "rounded-lg border border-[#262B31] bg-[#14171B] p-1.5 transition-colors focus-within:border-[#00F5FC]/60 focus-within:ring-1 focus-within:ring-[#00F5FC]/30",
              validationMessage && "border-[#E5484D]/60 focus-within:border-[#E5484D] focus-within:ring-[#E5484D]/30",
            )}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-1.5">
              <div className="flex flex-1 items-center gap-1.5 px-2">
                <input
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  onBlur={() => url.trim() !== "" && setShouldValidate(true)}
                  onPaste={handleInputPaste}
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                  placeholder="Paste a link…"
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm text-[#F2F3F4] placeholder:text-[#8B9299] focus:outline-none md:text-base"
                  aria-invalid={Boolean(validationMessage)}
                  aria-describedby={validationMessage ? "download-url-error" : undefined}
                />

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handlePaste}
                  className="h-9 w-9 shrink-0 text-[#8B9299] hover:bg-[#1B1F24] hover:text-[#F2F3F4]"
                  aria-label="Paste from clipboard"
                >
                  <Clipboard className="h-4 w-4" />
                </Button>
              </div>

              <Button
                variant="hero"
                size="lg"
                onClick={handleSubmit}
                disabled={!detected || isProcessing}
                className={cn(
                  "h-11 w-full shrink-0 justify-center rounded-md px-6 text-sm font-semibold sm:w-auto",
                  !detected && "border border-[#262B31] bg-[#1B1F24] text-[#8B9299] hover:bg-[#1B1F24] hover:text-[#8B9299] opacity-100",
                )}
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{isProcessing ? "Processing" : "Download"}</span>
              </Button>
            </div>

            <AnimatePresence mode="wait">
              {detected ? (
                <motion.div
                  key={detected}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-t border-[#262B31] mt-2 pt-2"
                >
                  <div className="flex items-center gap-2 px-2.5 py-1.5">
                    <PlatformBadge platform={detected} />
                    <span className="text-xs text-[#8B9299]">Detected</span>
                  </div>
                  <div className="pb-1 text-left">
                    <VideoDownloadOptions options={videoOpts} onChange={setVideoOpts} disabled={isProcessing} />
                  </div>
                </motion.div>
              ) : validationMessage ? (
                <motion.div
                  key="invalid-link"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-t border-[#262B31] mt-2 pt-2"
                >
                  <div
                    id="download-url-error"
                    role="alert"
                    className="flex items-start gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#E5484D] sm:text-sm"
                  >
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{validationMessage}</span>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
