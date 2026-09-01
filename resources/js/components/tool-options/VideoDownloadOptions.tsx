import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface VideoDownloadOpts {
  quality: string;
  audioOnly: boolean;
}

export const defaultVideoDownloadOpts: VideoDownloadOpts = {
  quality: "720p",
  audioOnly: false,
};

interface Props {
  options: VideoDownloadOpts;
  onChange: (opts: VideoDownloadOpts) => void;
  disabled?: boolean;
}

const qualities = [
  { value: "360p", label: "360p — SD" },
  { value: "720p", label: "720p — HD" },
  { value: "1080p", label: "1080p — Full HD" },
];

export function VideoDownloadOptions({ options, onChange, disabled }: Props) {
  return (
    <div className="space-y-4 rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-5">
      {!options.audioOnly && (
        <div className="space-y-2 transition-all">
          <Label className="text-sm font-medium text-[#F2F3F4]">Quality</Label>
          <Select
            value={options.quality}
            onValueChange={(v) => onChange({ ...options, quality: v })}
            disabled={disabled}
          >
            <SelectTrigger className="bg-[#0B0D10] border-[#262B31] text-[#F2F3F4] focus:ring-[#00F5FC]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#14171B] border-[#262B31] text-[#F2F3F4]">
              {qualities.map((q) => (
                <SelectItem key={q.value} value={q.value} className="focus:bg-[#1B1F24] focus:text-[#F2F3F4]">
                  {q.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg border border-[#262B31] bg-[#1B1F24] px-4 py-3">
        <Label htmlFor="audio-only" className="text-sm font-medium text-[#F2F3F4] cursor-pointer">
          Audio Only (MP3)
        </Label>
        <Switch
          id="audio-only"
          checked={options.audioOnly}
          onCheckedChange={(v) => onChange({ ...options, audioOnly: v })}
          disabled={disabled}
        />
      </div>

      {options.audioOnly && (
        <p className="text-xs text-[#8B9299]">
          Only the audio track will be extracted as a 320kbps MP3 file.
        </p>
      )}
    </div>
  );
}
