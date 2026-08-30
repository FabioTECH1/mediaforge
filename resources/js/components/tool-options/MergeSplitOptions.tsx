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
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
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
        <TabsList className="mb-4 w-full">
          <TabsTrigger value="merge" className="flex-1">Merge</TabsTrigger>
          <TabsTrigger value="split" className="flex-1">Split</TabsTrigger>
        </TabsList>

        <TabsContent value="merge" className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Upload up to 10 PDFs, with a 100MB combined limit.
          </p>
          {orderedFiles.length > 1 && (
            <>
              <Label className="text-sm font-medium text-muted-foreground">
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
                    className={`flex items-center gap-2 rounded-lg border px-2 py-2 text-sm transition-colors sm:cursor-grab sm:px-3 sm:active:cursor-grabbing ${
                      dragIdx === idx
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-primary/30"
                    }`}
                  >
                    <GripVertical className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
                    <span className="mr-2 text-xs font-bold tabular-nums text-muted-foreground">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-foreground">{file.name}</span>
                    <div className="flex shrink-0 gap-1 sm:hidden">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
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
                        className="h-9 w-9"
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
          {orderedFiles.length <= 1 && (
            <p className="text-sm text-muted-foreground">Upload 2+ PDFs to enable merge ordering.</p>
          )}
        </TabsContent>

        <TabsContent value="split" className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Split Method</Label>
            <Select
              value={options.splitMethod}
              onValueChange={(value) => onChange({ ...options, splitMethod: value, pageRanges: "" })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Select method…" />
              </SelectTrigger>
              <SelectContent>
                {splitMethods.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(options.splitMethod === "range" || options.splitMethod === "every-x") && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">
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
                className="bg-background font-mono text-sm"
              />
            </div>
          )}

          {options.splitMethod !== "" && (
            <p className="text-xs text-muted-foreground">
              Split files are packaged into one ZIP download.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
