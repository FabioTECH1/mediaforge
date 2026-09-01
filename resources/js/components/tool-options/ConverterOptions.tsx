import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AlertTriangle } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface ConverterOpts {
  format: string;
  maintainTransparency: boolean;
  icoSizes: number[];
}

export const defaultConverterOpts: ConverterOpts = {
  format: "",
  maintainTransparency: true,
  icoSizes: [16, 24, 32, 48, 64],
};

interface Props {
  options: ConverterOpts;
  onChange: (opts: ConverterOpts) => void;
}

const formats = [
  { value: "webp", label: "WebP" },
  { value: "png", label: "PNG" },
  { value: "jpg", label: "JPG" },
  { value: "avif", label: "AVIF" },
  { value: "ico", label: "ICO" },
];

const iconSizes = [16, 24, 32, 48, 64];

export function ConverterOptions({ options, onChange }: Props) {
  return (
    <div className="space-y-5 rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-5">
      <div className="space-y-2">
        <Label className="text-sm font-medium text-[#F2F3F4]">Output Format</Label>
        <Select
          value={options.format}
          onValueChange={(format) => onChange({ ...options, format })}
        >
          <SelectTrigger className="bg-[#0B0D10] border-[#262B31] text-[#F2F3F4] focus:ring-[#00F5FC]">
            <SelectValue placeholder="Select format…" />
          </SelectTrigger>
          <SelectContent className="bg-[#14171B] border-[#262B31] text-[#F2F3F4]">
            {formats.map((f) => (
              <SelectItem key={f.value} value={f.value} className="focus:bg-[#1B1F24] focus:text-[#F2F3F4]">
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {options.format === "ico" && (
        <div className="space-y-3 rounded-lg border border-[#262B31] bg-[#0B0D10] p-4">
          <div>
            <Label className="text-sm font-medium text-[#F2F3F4]">Icon Sizes</Label>
            <p className="mt-1 text-xs text-[#8B9299]">
              Select the resolutions to include in the multi-size ICO file.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {iconSizes.map((size) => {
              const isSelected = options.icoSizes.includes(size);

              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    const icoSizes = isSelected
                      ? options.icoSizes.length === 1
                        ? options.icoSizes
                        : options.icoSizes.filter((value) => value !== size)
                      : [...options.icoSizes, size].sort((a, b) => a - b);
                    onChange({ ...options, icoSizes });
                  }}
                  className={`rounded border px-2 py-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00F5FC] ${
                    isSelected
                      ? "border-[#00F5FC] bg-[#00F5FC]/10 text-[#00F5FC]"
                      : "border-[#262B31] bg-[#14171B] text-[#8B9299] hover:border-[#3A414A] hover:text-[#F2F3F4]"
                  }`}
                >
                  {size} × {size}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#8B9299]">
            The largest available icon is 64 × 64 pixels.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg border border-[#262B31] bg-[#1B1F24] px-4 py-3">
        <Label htmlFor="transparency" className="text-sm font-medium text-[#F2F3F4] cursor-pointer">
          Maintain Transparency
        </Label>
        <Switch
          id="transparency"
          checked={options.maintainTransparency}
          onCheckedChange={(v) => onChange({ ...options, maintainTransparency: v })}
        />
      </div>

      {options.format === "jpg" && options.maintainTransparency && (
        <p className="flex items-start gap-2 text-xs leading-5 text-[#E5484D]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          JPG does not support transparency. A white background will be used.
        </p>
      )}
    </div>
  );
}
