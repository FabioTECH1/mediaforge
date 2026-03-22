import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
}

export const defaultConverterOpts: ConverterOpts = {
  format: "",
  maintainTransparency: false,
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
];

export function ConverterOptions({ options, onChange }: Props) {
  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-5">
      <div className="space-y-2">
        <Label className="text-sm font-medium">Output Format</Label>
        <Select
          value={options.format}
          onValueChange={(v) => onChange({ ...options, format: v })}
        >
          <SelectTrigger className="bg-background">
            <SelectValue placeholder="Select format…" />
          </SelectTrigger>
          <SelectContent>
            {formats.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-4 py-3">
        <Label htmlFor="transparency" className="text-sm font-medium cursor-pointer">
          Maintain Transparency
        </Label>
        <Switch
          id="transparency"
          checked={options.maintainTransparency}
          onCheckedChange={(v) => onChange({ ...options, maintainTransparency: v })}
        />
      </div>

      {options.format === "jpg" && options.maintainTransparency && (
        <p className="text-xs text-destructive/80">
          ⚠ JPG does not support transparency. A white background will be used.
        </p>
      )}
    </div>
  );
}
