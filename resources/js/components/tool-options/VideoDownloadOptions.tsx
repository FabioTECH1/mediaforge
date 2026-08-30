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
  quality: "1080p",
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
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
      {!options.audioOnly && (
        <div className="space-y-2 transition-all">
          <Label className="text-sm font-medium">Quality</Label>
          <Select
            value={options.quality}
            onValueChange={(v) => onChange({ ...options, quality: v })}
            disabled={disabled}
          >
            <SelectTrigger className="bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {qualities.map((q) => (
                <SelectItem key={q.value} value={q.value}>
                  {q.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-4 py-3">
        <Label htmlFor="audio-only" className="text-sm font-medium cursor-pointer">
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
        <p className="text-xs text-muted-foreground">
          Only the audio track will be extracted as a 320kbps MP3 file.
        </p>
      )}
    </div>
  );
}
