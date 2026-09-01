import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export interface PdfCsvOpts {
  autoDetectTables: boolean;
}

export const defaultPdfCsvOpts: PdfCsvOpts = {
  autoDetectTables: true,
};

interface Props {
  options: PdfCsvOpts;
  onChange: (opts: PdfCsvOpts) => void;
  fileCount: number;
}

const mockPreview = [
  ["Invoice #", "Date", "Amount", "Status"],
  ["INV-1042", "2024-11-03", "$1,847.00", "Paid"],
  ["INV-1043", "2024-11-05", "$632.50", "Pending"],
  ["INV-1044", "2024-11-08", "$2,190.00", "Paid"],
  ["INV-1045", "2024-11-12", "$475.25", "Overdue"],
  ["INV-1046", "2024-11-15", "$1,320.00", "Paid"],
];

export function PdfCsvOptions({ options, onChange, fileCount }: Props) {
  return (
    <div className="space-y-5 rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-5">
      <div className="flex items-center justify-between rounded-lg border border-[#262B31] bg-[#1B1F24] px-4 py-3">
        <Label htmlFor="auto-detect" className="text-sm font-medium text-[#F2F3F4] cursor-pointer">
          Detect Tables Automatically
        </Label>
        <Switch
          id="auto-detect"
          checked={options.autoDetectTables}
          onCheckedChange={(v) => onChange({ ...options, autoDetectTables: v })}
        />
      </div>

      {fileCount > 0 && (
        <div className="space-y-2">
          <Label className="text-sm font-medium text-[#8B9299]">Preview (first 5 rows)</Label>
          <div className="overflow-x-auto rounded-lg border border-[#262B31] bg-[#0B0D10]">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#262B31] bg-[#14171B]">
                  {mockPreview[0].map((h, i) => (
                    <th key={i} className="px-3 py-2 text-left font-medium text-[#F2F3F4]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mockPreview.slice(1).map((row, ri) => (
                  <tr key={ri} className="border-b border-[#262B31]/50 last:border-0">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 tabular-nums text-[#8B9299]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
