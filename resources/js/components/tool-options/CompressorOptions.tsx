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
    <div className="space-y-5 rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium text-[#F2F3F4]">Compression Strength</Label>
          <span className="text-xs font-semibold tabular-nums text-[#00F5FC]">{options.compressionLevel}%</span>
        </div>
        <Slider
          min={1}
          max={100}
          step={1}
          value={[options.compressionLevel]}
          onValueChange={([v]) => onChange({ ...options, compressionLevel: v })}
        />
        <div className="flex justify-between text-[11px] text-[#8B9299]">
          <span>Gentle</span>
          <span>Maximum</span>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium text-[#F2F3F4]">Target File Size (MB)</Label>
        <Input
          type="number"
          min={0.1}
          step={0.1}
          placeholder="Optional — e.g. 0.5"
          value={options.targetSizeMB}
          onChange={(e) => onChange({ ...options, targetSizeMB: e.target.value })}
          className="bg-[#0B0D10] border-[#262B31] text-[#F2F3F4] placeholder:text-[#8B9299] focus-visible:ring-[#00F5FC]"
        />
      </div>

      {fileCount > 0 && (
        <div className="rounded-md border border-[#262B31] bg-[#1B1F24] px-3.5 py-2.5 text-xs leading-relaxed text-[#8B9299]">
          {fileCount} image{fileCount === 1 ? "" : "s"} selected. Target size is approximate. PNG
          savings may be small; use WebP or JPG for smaller files.
        </div>
      )}
    </div>
  );
}
