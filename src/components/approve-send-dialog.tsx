"use client";

import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Loader2, Send } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, AptitudeTest, Candidate, GoogleFormConfig } from "@/lib/client";

export function ApproveAndSendDialog({
  open,
  onOpenChange,
  candidate,
  defaultJobId,
  defaultFormType = "INTRO",
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidate: Pick<Candidate, "id" | "name" | "email">;
  defaultJobId?: string;
  defaultFormType?: "INTRO" | "TEST";
  onDone: () => void;
}) {
  const [formType, setFormType] = useState<"INTRO" | "TEST">(defaultFormType);
  const [googleForms, setGoogleForms] = useState<GoogleFormConfig[]>([]);
  const [builtinTests, setBuiltinTests] = useState<AptitudeTest[]>([]);
  const [selectedIntroId, setSelectedIntroId] = useState("");
  const [selectedTestChoice, setSelectedTestChoice] = useState(""); // "gf:<id>" or "bi:<id>"
  const [mode, setMode] = useState<"EMAIL" | "WALKIN">("EMAIL");
  const [sendEmail, setSendEmail] = useState(true);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultLink, setResultLink] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setResultLink(null);
    setFormType(defaultFormType);
    setSendEmail(Boolean(candidate.email));

    Promise.all([apiClient.listGoogleForms(), apiClient.listTests()])
      .then(([gfs, ts]) => {
        const activeGfs = gfs.filter((g) => g.active);
        const activeTs = ts.filter((t) => t.active);
        setGoogleForms(activeGfs);
        setBuiltinTests(activeTs);

        const firstIntro = ts.find((t) => t.active && t.purpose === "INFO_FORM");
        const legacyIntro = activeGfs.find((g) => g.purpose === "INFO_FORM");
        setSelectedIntroId(firstIntro ? `bi:${firstIntro.id}` : legacyIntro?.id || "__BUILTIN_EUPL__");

        const firstTestGf = activeGfs.find((g) => g.purpose === "APTITUDE_TEST");
        const firstBuiltinTest = activeTs.find((t) => t.purpose !== "INFO_FORM");
        if (firstTestGf) {
          setSelectedTestChoice(`gf:${firstTestGf.id}`);
        } else if (firstBuiltinTest) {
          setSelectedTestChoice(`bi:${firstBuiltinTest.id}`);
        }
      })
      .catch(() => {});
  }, [open, defaultFormType, candidate.email]);

  const introForms = googleForms.filter((g) => g.purpose === "INFO_FORM");
  const builtinIntroForms = builtinTests.filter((t) => t.purpose === "INFO_FORM");
  const testGoogleForms = googleForms.filter((g) => g.purpose === "APTITUDE_TEST");
  const builtinAptitudeTests = builtinTests.filter((t) => t.purpose !== "INFO_FORM");

  useEffect(() => {
    if (!open) return;
    if (formType === "INTRO") {
      const selectedIntro = selectedIntroId.startsWith("bi:")
        ? builtinIntroForms.find((t) => t.id === selectedIntroId.slice(3))?.title
        : introForms.find((g) => g.id === selectedIntroId)?.name;
      setEmailSubject(`Enertech Recruitment — Please Complete Your ${selectedIntro || "Intro Form"}`);
      setEmailBody(
        `Dear ${candidate.name},\n\nYour application has been approved by Enertech HR. Please complete the Intro & PDF Resume Upload form using the link below:\n\n{{form_link}}\n\nWarm regards,\nEnertech HR Department\nenertechups.com`
      );
    } else {
      const testLabel = selectedTestChoice.startsWith("gf:")
        ? testGoogleForms.find((g) => g.id === selectedTestChoice.slice(3))?.name
        : builtinAptitudeTests.find((t) => t.id === selectedTestChoice.slice(3))?.title;
      setEmailSubject(`Enertech Aptitude Assessment — ${testLabel || "Role Test"}`);
      setEmailBody(
        `Dear ${candidate.name},\n\nYou have been approved for the ${testLabel || "Aptitude Assessment"} at Enertech.\n\nPlease complete your test using the link below:\n\n{{test_link}}\n\nBest wishes,\nEnertech HR Department\nenertechups.com`
      );
    }
  }, [open, formType, selectedIntroId, selectedTestChoice, candidate.name, introForms.length, testGoogleForms.length, builtinTests.length]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (formType === "TEST" && !selectedTestChoice) {
      toast.error("Please choose which Aptitude Test to send");
      return;
    }

    setBusy(true);
    try {
      const isBuiltIn = formType === "TEST" && selectedTestChoice.startsWith("bi:");
      const isBuiltInIntro = formType === "INTRO" && selectedIntroId.startsWith("bi:");
      const gfId =
        formType === "INTRO"
          ? selectedIntroId && !selectedIntroId.startsWith("bi:") ? selectedIntroId : undefined
          : selectedTestChoice.startsWith("gf:")
            ? selectedTestChoice.slice(3)
            : undefined;
      const testId = isBuiltIn ? selectedTestChoice.slice(3) : isBuiltInIntro ? selectedIntroId.slice(3) : undefined;

      const res = await apiClient.approveCandidate(candidate.id, {
        formType,
        googleFormId: gfId,
        testId,
        jobId: defaultJobId,
        mode,
        sendEmail: sendEmail && !(isBuiltIn && mode === "WALKIN"),
        emailSubject,
        emailBody,
      });

      if (res.emailSent) {
        toast.success(`Approved & ${res.selectedFormName || formType} link emailed to ${candidate.email}`);
      } else if (res.emailError) {
        toast.warning(`Approved, but email failed: ${res.emailError}`);
      } else {
        toast.success("Candidate approved!");
      }

      if (res.generatedLink) {
        setResultLink(res.generatedLink);
      } else {
        onOpenChange(false);
      }
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl thin-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Approve &amp; Fire Form Email — {candidate.name}
          </DialogTitle>
          <DialogDescription>
            Choose <strong>Intro</strong> (Intro + PDF Resume Google Form) or <strong>Test</strong> (then pick which Role Aptitude Test).
          </DialogDescription>
        </DialogHeader>

        {resultLink ? (
          <div className="space-y-4 py-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">Approved! Form Link:</p>
              <p className="mt-1 break-all font-mono text-xs">{resultLink}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(resultLink);
                  toast.success("Link copied");
                }}
              >
                <Copy className="mr-2 h-4 w-4" /> Copy Link
              </Button>
              <Button asChild>
                <a href={resultLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" /> Open Form
                </a>
              </Button>
              <Button variant="ghost" className="ml-auto" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Select Form Type *</Label>
                <Select value={formType} onValueChange={(v) => setFormType(v as "INTRO" | "TEST")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INTRO">Intro (Intro + PDF Resume)</SelectItem>
                    <SelectItem value="TEST">Test (Aptitude Assessment)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formType === "INTRO" ? (
                <div className="space-y-1.5">
                  <Label>Select Intro Form</Label>
                  <Select value={selectedIntroId} onValueChange={setSelectedIntroId}>
                    <SelectTrigger><SelectValue placeholder="Built-in Enertech Form (EUPL/HR/FR/01)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__BUILTIN_EUPL__">[Built-in] Enertech Candidate Info Form (EUPL/HR/FR/01)</SelectItem>
                      {builtinIntroForms.map((form) => <SelectItem key={`intro:${form.id}`} value={`bi:${form.id}`}>{form.title}</SelectItem>)}
                      {introForms.map((g) => (
                        <SelectItem key={g.id} value={g.id}>[Google Form] {g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Choose Which Test *</Label>
                  <Select value={selectedTestChoice} onValueChange={setSelectedTestChoice}>
                    <SelectTrigger><SelectValue placeholder="Choose role test" /></SelectTrigger>
                    <SelectContent>
                      {testGoogleForms.map((g) => (
                        <SelectItem key={`gf:${g.id}`} value={`gf:${g.id}`}>
                          [Google Form] {g.name}
                        </SelectItem>
                      ))}
                      {builtinAptitudeTests.map((t) => (
                        <SelectItem key={`bi:${t.id}`} value={`bi:${t.id}`}>
                          [Built-in] {t.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {formType === "TEST" && selectedTestChoice.startsWith("bi:") && (
              <div className="space-y-1.5">
                <Label>Test Mode</Label>
                <Select value={mode} onValueChange={(v) => setMode(v as "EMAIL" | "WALKIN")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EMAIL">Send Link via Email</SelectItem>
                    <SelectItem value="WALKIN">In-Office Walk-in Kiosk</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {!(formType === "TEST" && selectedTestChoice.startsWith("bi:") && mode === "WALKIN") && (
              <div className="space-y-3 rounded-lg border p-3">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    disabled={!candidate.email}
                  />
                  <span>Auto-fire email to {candidate.email || "(no email)"} via connected Gmail</span>
                </label>
                {sendEmail && candidate.email && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Subject</Label>
                      <Input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Email Body</Label>
                      <Textarea rows={4} value={emailBody} onChange={(e) => setEmailBody(e.target.value)} />
                    </div>
                  </>
                )}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Approve &amp; Fire Email
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
