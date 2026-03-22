import { useState } from "react";
import { GripVertical } from "lucide-react";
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
  fileOrder: string[]; // file ids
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

  const orderedFiles = options.fileOrder.length > 0
    ? options.fileOrder.map((id) => files.find((f) => f.id === id)).filter(Boolean) as UploadedFile[]
    : files;

  const handleDragStart = (idx: number) => setDragIdx(idx);

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const ids = orderedFiles.map((f) => f.id);
    const [moved] = ids.splice(dragIdx, 1);
    ids.splice(targetIdx, 0, moved);
    onChange({ ...options, fileOrder: ids });
    setDragIdx(null);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <Tabs
        value={options.mode}
        onValueChange={(v) => onChange({ ...options, mode: v as "merge" | "split" })}
      >
        <TabsList className="mb-4 w-full">
          <TabsTrigger value="merge" className="flex-1">Merge</TabsTrigger>
          <TabsTrigger value="split" className="flex-1">Split</TabsTrigger>
        </TabsList>

        <TabsContent value="merge" className="space-y-3">
          {orderedFiles.length > 1 && (
            <>
              <Label className="text-sm font-medium text-muted-foreground">
                Drag to reorder files
              </Label>
              <div className="space-y-1.5">
                {orderedFiles.map((file, idx) => (
                  <div
                    key={file.id}
                    draggable
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors cursor-grab active:cursor-grabbing ${
                      dragIdx === idx
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:border-primary/30"
                    }`}
                  >
                    <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="mr-2 text-xs font-bold tabular-nums text-muted-foreground">
                      {idx + 1}
                    </span>
                    <span className="truncate text-foreground">{file.name}</span>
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
              onValueChange={(v) => onChange({ ...options, splitMethod: v })}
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
                value={options.pageRanges}
                onChange={(e) => onChange({ ...options, pageRanges: e.target.value })}
                className="bg-background font-mono text-sm"
              />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
