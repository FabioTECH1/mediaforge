import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UploadedFile } from "@/components/FileUploadZone";

export interface MergeSplitOpts {
  mode: "merge" | "split";
  fileOrder: string[];
  splitMethod: string;
  pageRanges: string;
}

export const defaultMergeSplitOpts: MergeSplitOpts = {
  mode: "merge",
  fileOrder: [],
  splitMethod: "",
  pageRanges: "",
};

interface Props {
  options: MergeSplitOpts;
  onChange: (opts: MergeSplitOpts) => void;
  files: UploadedFile[];
}

const splitMethods = [
  { value: "range", label: "Split by Range" },
  { value: "every-x", label: "Split Every X Pages" },
  { value: "extract-all", label: "Extract All Pages" },
];

export function MergeSplitOptions({ options, onChange, files }: Props) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const explicitlyOrderedFiles = options.fileOrder
    .map((id) => files.find((file) => file.id === id))
    .filter(Boolean) as UploadedFile[];
  const orderedFileIds = new Set(explicitlyOrderedFiles.map((file) => file.id));
  const orderedFiles = [
    ...explicitlyOrderedFiles,
    ...files.filter((file) => !orderedFileIds.has(file.id)),
  ];

  const handleDragStart = (idx: number) => setDragIdx(idx);

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      return;
    }

    const ids = orderedFiles.map((f) => f.id);
    const [moved] = ids.splice(dragIdx, 1);
    ids.splice(targetIdx, 0, moved);
    onChange({ ...options, fileOrder: ids });
    setDragIdx(null);
  };

  const moveFile = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= orderedFiles.length) {
      return;
    }

    const ids = orderedFiles.map((file) => file.id);
    const [moved] = ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, moved);
    onChange({ ...options, fileOrder: ids });
  };

  return (
    <div className="rounded-lg border border-[#262B31] bg-[#14171B] p-4 sm:p-5">
      <Tabs
        value={options.mode}
        onValueChange={(value) => onChange({
          ...options,
          mode: value as "merge" | "split",
          fileOrder: value === "merge" ? options.fileOrder : [],
          splitMethod: value === "split" ? options.splitMethod : "",
          pageRanges: value === "split" ? options.pageRanges : "",
        })}
      >
        <TabsList className="mb-4 w-full bg-[#0B0D10] border border-[#262B31]">
          <TabsTrigger value="merge" className="flex-1 data-[state=active]:bg-[#1B1F24] data-[state=active]:text-[#F2F3F4] text-[#8B9299]">Merge</TabsTrigger>
          <TabsTrigger value="split" className="flex-1 data-[state=active]:bg-[#1B1F24] data-[state=active]:text-[#F2F3F4] text-[#8B9299]">Split</TabsTrigger>
        </TabsList>

        <TabsContent value="merge" className="space-y-3">
          <p className="text-xs text-[#8B9299]">
            Upload 2–10 PDFs (100MB combined), then arrange their merge order.
          </p>
          {orderedFiles.length > 1 && (
            <>
              <Label className="text-sm font-medium text-[#F2F3F4]">
                Set the merge order
              </Label>
              <div className="space-y-1.5">
                {orderedFiles.map((file, idx) => (
                  <div
                    key={file.id}
                    draggable
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    className={`flex items-center gap-2 rounded border px-2 py-2 text-sm transition-colors sm:cursor-grab sm:px-3 sm:active:cursor-grabbing ${
                      dragIdx === idx
                        ? "border-[#00F5FC] bg-[#00F5FC]/5"
                        : "border-[#262B31] bg-[#0B0D10] hover:border-[#3A414A]"
                    }`}
                  >
                    <GripVertical className="hidden h-4 w-4 shrink-0 text-[#8B9299] sm:block" aria-hidden="true" />
                    <span className="mr-2 text-xs font-semibold tabular-nums text-[#00F5FC]">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[#F2F3F4]">{file.name}</span>
                    <div className="flex shrink-0 gap-1 sm:hidden">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-[#8B9299]"
                        disabled={idx === 0}
                        aria-label={`Move ${file.name} up`}
                        onClick={() => moveFile(idx, idx - 1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-[#8B9299]"
                        disabled={idx === orderedFiles.length - 1}
                        aria-label={`Move ${file.name} down`}
                        onClick={() => moveFile(idx, idx + 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="split" className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-[#F2F3F4]">Split Method</Label>
            <Select
              value={options.splitMethod}
              onValueChange={(value) => onChange({ ...options, splitMethod: value, pageRanges: "" })}
            >
              <SelectTrigger className="bg-[#0B0D10] border-[#262B31] text-[#F2F3F4] focus:ring-[#00F5FC]">
                <SelectValue placeholder="Select method…" />
              </SelectTrigger>
              <SelectContent className="bg-[#14171B] border-[#262B31] text-[#F2F3F4]">
                {splitMethods.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="focus:bg-[#1B1F24] focus:text-[#F2F3F4]">
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(options.splitMethod === "range" || options.splitMethod === "every-x") && (
            <div className="space-y-2">
              <Label className="text-sm font-medium text-[#F2F3F4]">
                {options.splitMethod === "range" ? "Page Ranges" : "Pages per split"}
              </Label>
              <Input
                placeholder={options.splitMethod === "range" ? "e.g. 1-5, 8, 10-12" : "e.g. 5"}
                type={options.splitMethod === "every-x" ? "number" : "text"}
                min={options.splitMethod === "every-x" ? 1 : undefined}
                max={options.splitMethod === "every-x" ? 1000 : undefined}
                inputMode={options.splitMethod === "every-x" ? "numeric" : "text"}
                value={options.pageRanges}
                onChange={(e) => onChange({ ...options, pageRanges: e.target.value })}
                className="bg-[#0B0D10] border-[#262B31] text-[#F2F3F4] font-mono text-sm placeholder:text-[#8B9299] focus-visible:ring-[#00F5FC]"
              />
            </div>
          )}

          {options.splitMethod !== "" && (
            <p className="text-xs text-[#8B9299]">
              Split files are packaged into one ZIP download.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
