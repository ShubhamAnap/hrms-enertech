"use client";

import { FormEvent, useEffect, useState } from "react";
import { FileCheck2, Loader2, Mail, Printer } from "lucide-react";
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
import { apiClient, Candidate, OfferLetter } from "@/lib/client";
import { EmailComposerDialog } from "@/components/email-composer-dialog";

export function OfferLetterDialog({
  open,
  onOpenChange,
  candidate,
  applicationId,
  defaultDesignation = "",
  defaultDepartment = "",
  defaultLocation = "Pune, Maharashtra",
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidate: Pick<Candidate, "id" | "name" | "email">;
  applicationId?: string;
  defaultDesignation?: string;
  defaultDepartment?: string;
  defaultLocation?: string;
  onCreated?: () => void;
}) {
  const [designation, setDesignation] = useState(defaultDesignation);
  const [department, setDepartment] = useState(defaultDepartment);
  const [workLocation, setWorkLocation] = useState(defaultLocation);
  const [joiningDate, setJoiningDate] = useState("");
  const [reportingManager, setReportingManager] = useState("");
  const [probationMonths, setProbationMonths] = useState("6");
  const [ctc, setCtc] = useState("");
  const [basicSalary, setBasicSalary] = useState("");
  const [hra, setHra] = useState("");
  const [allowances, setAllowances] = useState("");
  const [acceptanceDeadline, setAcceptanceDeadline] = useState("");
  const [customTerms, setCustomTerms] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdOffer, setCreatedOffer] = useState<OfferLetter | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCreatedOffer(null);
    setDesignation(defaultDesignation);
    setDepartment(defaultDepartment);
    setWorkLocation(defaultLocation);
  }, [open, defaultDesignation, defaultDepartment, defaultLocation]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!designation.trim() || !joiningDate) {
      toast.error("Designation and joining date are required");
      return;
    }
    setBusy(true);
    try {
      const salaryBreakup: Record<string, string> = {};
      if (basicSalary.trim()) salaryBreakup["Basic Salary"] = basicSalary.trim();
      if (hra.trim()) salaryBreakup["HRA"] = hra.trim();
      if (allowances.trim()) salaryBreakup["Special & Conveyance Allowances"] = allowances.trim();
      if (ctc.trim()) salaryBreakup["Total Annual CTC"] = ctc.trim();

      const offer = await apiClient.createOffer({
        candidateId: candidate.id,
        applicationId,
        designation: designation.trim(),
        department: department.trim(),
        workLocation: workLocation.trim(),
        joiningDate,
        reportingManager: reportingManager.trim(),
        probationMonths: Number(probationMonths) || 6,
        ctc: ctc.trim(),
        salaryBreakupJson: JSON.stringify(salaryBreakup),
        acceptanceDeadline,
        customTerms: customTerms.trim(),
      });
      setCreatedOffer(offer);
      toast.success("Offer & Joining Letter generated!");
      onCreated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate offer letter");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl thin-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-emerald-600" /> Enertech Offer & Joining Letter — {candidate.name}
            </DialogTitle>
            <DialogDescription>
              Generate an Enertech-letterhead offer & joining letter to View, Print PDF, or Email via Gmail.
            </DialogDescription>
          </DialogHeader>

          {createdOffer ? (
            <div className="space-y-4 py-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <p className="font-semibold">Offer / Joining Letter Ready for {candidate.name}</p>
                <p className="text-xs mt-1">
                  {createdOffer.designation} · Joining {createdOffer.joiningDate} · {createdOffer.ctc || "CTC as specified"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <a href={`/print/offer/${createdOffer.id}`} target="_blank" rel="noopener noreferrer">
                    <Printer className="mr-2 h-4 w-4" /> View & Print / Save PDF
                  </a>
                </Button>
                <Button onClick={() => setEmailOpen(true)} disabled={!candidate.email}>
                  <Mail className="mr-2 h-4 w-4" /> Send via Gmail
                </Button>
                <Button variant="ghost" className="ml-auto" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Designation *</Label>
                <Input required value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. UPS Service Engineer" />
              </div>
              <div className="space-y-1.5">
                <Label>Department</Label>
                <Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Field Service" />
              </div>
              <div className="space-y-1.5">
                <Label>Joining Date *</Label>
                <Input type="date" required value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Work Location</Label>
                <Input value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Reporting Manager</Label>
                <Input value={reportingManager} onChange={(e) => setReportingManager(e.target.value)} placeholder="e.g. Service Head" />
              </div>
              <div className="space-y-1.5">
                <Label>Probation (Months)</Label>
                <Input type="number" min={0} value={probationMonths} onChange={(e) => setProbationMonths(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Annual CTC</Label>
                <Input value={ctc} onChange={(e) => setCtc(e.target.value)} placeholder="e.g. ₹4,80,000 per annum" />
              </div>
              <div className="space-y-1.5">
                <Label>Acceptance Deadline</Label>
                <Input type="date" value={acceptanceDeadline} onChange={(e) => setAcceptanceDeadline(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Basic Salary (Optional Breakup)</Label>
                <Input value={basicSalary} onChange={(e) => setBasicSalary(e.target.value)} placeholder="e.g. ₹20,000 / month" />
              </div>
              <div className="space-y-1.5">
                <Label>HRA (Optional)</Label>
                <Input value={hra} onChange={(e) => setHra(e.target.value)} placeholder="e.g. ₹8,000 / month" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Other Allowances (Optional)</Label>
                <Input value={allowances} onChange={(e) => setAllowances(e.target.value)} placeholder="e.g. ₹12,000 / month" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Additional Terms / Notes</Label>
                <Textarea rows={3} value={customTerms} onChange={(e) => setCustomTerms(e.target.value)} placeholder="Optional Enertech joining instructions or terms…" />
              </div>
              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Generate Joining Letter
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {createdOffer && candidate.email && (
        <EmailComposerDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          toEmail={candidate.email}
          candidateId={candidate.id}
          offerId={createdOffer.id}
          defaultTemplateSlug="offer-joining-letter"
          vars={{
            candidate_name: candidate.name,
            candidate_email: candidate.email,
            job_title: createdOffer.designation,
            joining_date: createdOffer.joiningDate,
            ctc: createdOffer.ctc,
          }}
          onSent={onCreated}
        />
      )}
    </>
  );
}
