"use client";

import { FormEvent, useState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, TestSubmission } from "@/lib/client";

export function ImportEuplDialog({
  open,
  onOpenChange,
  candidateId,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateId?: string;
  onImported: (sub: TestSubmission) => void;
}) {
  const [csvText, setCsvText] = useState("");
  const [title, setTitle] = useState("Candidate Information Form (EUPL/HR/FR/01)");
  const [busy, setBusy] = useState(false);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    toast.success(`Loaded ${file.name}`);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!csvText.trim()) {
      toast.error("Please paste CSV text or upload a .csv file");
      return;
    }
    setBusy(true);
    try {
      const sub = await apiClient.importEuplCsv({ csvText, candidateId, title: title.trim() });
      toast.success("EUPL/HR/FR/01 form imported in structured layout");
      setCsvText("");
      onOpenChange(false);
      onImported(sub);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not import CSV");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" /> Import EUPL/HR/FR/01 Intro Form CSV
          </DialogTitle>
          <DialogDescription>
            Upload or paste Enertech&apos;s CSV output (FAMILY DETAILS, ABOUT YOU, FOR OFFICE USE ONLY, ACADEMIC DETAILS, PROFESSIONAL EXPERIENCE) to render it in the structured dossier &amp; printable PDF view.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Form Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Upload `.csv` File (Optional)</Label>
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-2.5">
              <Upload className="h-4 w-4 text-muted-foreground" />
              <Input
                type="file"
                accept=".csv,.txt"
                className="border-0 p-0 shadow-none"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Or Paste CSV Output</Label>
            <Textarea
              rows={8}
              className="font-mono text-xs"
              placeholder="FAMILY DETAILS:,,,,Married:,,Ummarried:,,&#10;..."
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Parse &amp; Save Structured Dossier
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
