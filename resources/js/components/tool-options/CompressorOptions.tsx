import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface CompressorOpts {
  compressionLevel: number;
  targetSizeMB: string;
}

interface Props {
  options: CompressorOpts;
  onChange: (opts: CompressorOpts) => void;
  fileCount: number;
}

export const defaultCompressorOpts: CompressorOpts = {
  compressionLevel: 75,
  targetSizeMB: "",
};

export function CompressorOptions({ options, onChange, fileCount }: Props) {
  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Compression Strength</Label>
          <span className="text-xs font-semibold tabular-nums text-primary">{options.compressionLevel}%</span>
        </div>
        <Slider
          min={1}
          max={100}
          step={1}
          value={[options.compressionLevel]}
          onValueChange={([v]) => onChange({ ...options, compressionLevel: v })}
        />
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>Gentle</span>
          <span>Maximum</span>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium">Target File Size (MB)</Label>
        <Input
          type="number"
          min={0.1}
          step={0.1}
          placeholder="Optional — e.g. 0.5"
          value={options.targetSizeMB}
          onChange={(e) => onChange({ ...options, targetSizeMB: e.target.value })}
          className="bg-background"
        />
      </div>

      {fileCount > 0 && (
        <div className="rounded-lg bg-secondary/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          {fileCount} image{fileCount === 1 ? "" : "s"} selected. Target size is approximate. PNG
          savings may be small; use WebP or JPG for smaller files.
        </div>
      )}
    </div>
  );
}
