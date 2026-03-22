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
  const estimatedOriginal = fileCount * 2.4;
  const estimatedAfter = estimatedOriginal * ((100 - options.compressionLevel) / 100 + 0.15);

  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Compression Level</Label>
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
          <span>Low (larger file)</span>
          <span>High (smaller file)</span>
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
        <div className="flex items-center gap-4 rounded-lg bg-secondary/60 px-4 py-3">
          <div className="flex-1 text-center">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Before</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
              ~{estimatedOriginal.toFixed(1)} MB
            </p>
          </div>
          <div className="text-lg text-muted-foreground">→</div>
          <div className="flex-1 text-center">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">After</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-accent">
              ~{Math.max(0.1, estimatedAfter).toFixed(1)} MB
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
