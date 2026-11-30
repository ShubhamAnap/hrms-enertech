"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ALL_STAGES, APPROVAL_STATUS_STYLES } from "@/lib/constants";
import { apiClient, AptitudeTest, Candidate, CandidateDetail, GoogleFormConfig, Interview, TestSubmission } from "@/lib/client";
import { NavState } from "@/components/app-shell";
import { CandidateFormDialog } from "@/components/candidate-form-dialog";
import { ImportEuplDialog } from "@/components/import-eupl-dialog";
import { AddApplicationDialog } from "@/components/add-application-dialog";
import { ApproveAndSendDialog } from "@/components/approve-send-dialog";
import { EmailComposerDialog } from "@/components/email-composer-dialog";
import { OfferLetterDialog } from "@/components/offer-letter-dialog";
import { SubmissionDetailDialog } from "@/components/submission-detail-dialog";
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  formatDate,
  formatDateTime,
  InterviewStatusBadge,
  PageHeader,
  splitList,
  StageBadge,
  TableSkeleton,
  TagBadge,
  useLoadEffect,
} from "@/components/shared";
import { cn } from "@/lib/utils";

/* ---------------------- Per-Candidate Inline Form Action ---------------------- */

function CandidateInlineApproveBar({
  candidate,
  googleForms,
  builtinTests,
  onDone,
}: {
  candidate: Candidate;
  googleForms: GoogleFormConfig[];
  builtinTests: AptitudeTest[];
  onDone: () => void;
}) {
  const introForms = googleForms.filter((g) => g.purpose === "INFO_FORM" && g.active);
  const testForms = googleForms.filter((g) => g.purpose === "APTITUDE_TEST" && g.active);
  const activeBuiltin = builtinTests.filter((t) => t.active);

  const defaultFormType = candidate.introStatus === "Submitted" ? "TEST" : "INTRO";
  const [formType, setFormType] = useState<"INTRO" | "TEST">(defaultFormType);
  const [selectedTest, setSelectedTest] = useState<string>(() =>
    testForms[0] ? `gf:${testForms[0].id}` : activeBuiltin[0] ? `bi:${activeBuiltin[0].id}` : ""
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedTest) {
      if (testForms[0]) setSelectedTest(`gf:${testForms[0].id}`);
      else if (activeBuiltin[0]) setSelectedTest(`bi:${activeBuiltin[0].id}`);
    }
  }, [testForms.length, activeBuiltin.length, selectedTest]);

  async function handleQuickApprove() {
    if (formType === "TEST" && !selectedTest) {
      toast.error("Setup an Aptitude Test in Forms & Aptitude Tests first");
      return;
    }
    setBusy(true);
    try {
      const gfId =
        formType === "INTRO"
          ? introForms[0]?.id
          : selectedTest.startsWith("gf:")
            ? selectedTest.slice(3)
            : undefined;
      const testId = formType === "TEST" && selectedTest.startsWith("bi:") ? selectedTest.slice(3) : undefined;

      const res = await apiClient.approveCandidate(candidate.id, {
        formType,
        googleFormId: gfId,
        testId,
        sendEmail: true,
      });

      if (res.emailSent) {
        toast.success(`Approved! ${res.selectedFormName || formType} link emailed to ${candidate.email}`);
      } else if (res.emailError) {
        toast.warning(`Approved (${res.selectedFormName}), email pending: ${res.emailError}`);
      } else {
        toast.success(`Approved (${res.selectedFormName || formType})`);
      }
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      <Select value={formType} onValueChange={(v) => setFormType(v as "INTRO" | "TEST")}>
        <SelectTrigger className="h-8 w-24 text-xs" aria-label="Select form type">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="INTRO">Intro</SelectItem>
          <SelectItem value="TEST">Test</SelectItem>
        </SelectContent>
      </Select>

      {formType === "TEST" && (
        <Select value={selectedTest} onValueChange={setSelectedTest}>
          <SelectTrigger className="h-8 w-44 text-xs" aria-label="Choose which test">
            <SelectValue placeholder="Choose test…" />
          </SelectTrigger>
          <SelectContent>
            {testForms.map((g) => (
              <SelectItem key={`gf:${g.id}`} value={`gf:${g.id}`}>{g.name}</SelectItem>
            ))}
            {activeBuiltin.map((t) => (
              <SelectItem key={`bi:${t.id}`} value={`bi:${t.id}`}>{t.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Button size="sm" className="h-8 text-xs" onClick={handleQuickApprove} disabled={busy}>
        {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1 h-3.5 w-3.5" />}
        Approve
      </Button>
    </div>
  );
}

/* ------------------------------- Candidates list ------------------------------ */

export function CandidatesView({ onNavigate }: { onNavigate: (state: NavState) => void }) {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [googleForms, setGoogleForms] = useState<GoogleFormConfig[]>([]);
  const [builtinTests, setBuiltinTests] = useState<AptitudeTest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Candidate | null>(null);
  const [deleting, setDeleting] = useState<Candidate | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [approving, setApproving] = useState<Candidate | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cands, gfs, ts] = await Promise.all([
        apiClient.listCandidates(query.trim() || undefined),
        apiClient.listGoogleForms(),
        apiClient.listTests(),
      ]);
      setCandidates(cands);
      setGoogleForms(gfs);
      setBuiltinTests(ts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load candidates");
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(load, query ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, query]);

  async function handleSyncGmail() {
    setSyncBusy(true);
    try {
      const res = await apiClient.syncGmail();
      toast.success(`Synced from ${res.websiteSenderEmail}: ${res.imported} new applicant(s)`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gmail sync failed");
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiClient.deleteCandidate(deleting.id);
      toast.success("Candidate deleted");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete candidate");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Candidates"
        description="Manage applications, select Intro or Test per candidate, and view staged Enertech dossiers."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleSyncGmail} disabled={syncBusy}>
              {syncBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Sync Website Emails
            </Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Add Candidate
            </Button>
          </div>
        }
      />

      <div className="relative sm:max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search candidates…"
          className="pl-8"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search candidates"
        />
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!candidates && !error && <TableSkeleton rows={5} />}

      {candidates && candidates.length === 0 && !error && (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No candidates found"
          action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="mr-2 h-4 w-4" /> Add Candidate</Button>}
        />
      )}

      {candidates && candidates.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Candidate</th>
                  <th className="px-4 py-3 font-medium">Stage 1: Intro</th>
                  <th className="px-4 py-3 font-medium">Stage 2: Test</th>
                  <th className="px-4 py-3 text-center font-medium">Outputs</th>
                  <th className="px-4 py-3 text-right font-medium">Select Form &amp; Approve</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((c) => (
                  <tr
                    key={c.id}
                    className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/30"
                    onClick={() => onNavigate({ view: "candidate-detail", candidateId: c.id })}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-medium">{c.name}</p>
                            <Badge variant="outline" className="text-[10px] font-normal">{c.source}</Badge>
                            {(c.applications?.[0]?.job?.title || c.appliedPosition) && (
                              <Badge className="bg-blue-50 text-[#0A2463] border-blue-200 hover:bg-blue-50 text-[10px] font-medium">
                                {c.applications?.[0]?.job?.title || c.appliedPosition}
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{c.email || c.phone || "No contact"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={cn("text-xs", APPROVAL_STATUS_STYLES[c.introStatus] || "")}>
                        {c.introStatus || "Pending"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        <Badge variant="outline" className={cn("text-xs", APPROVAL_STATUS_STYLES[c.testStatus] || "")}>
                          {c.testStatus || "Pending"}
                        </Badge>
                        {c.assignedTestName && (
                          <p className="max-w-36 truncate text-[10px] text-muted-foreground">{c.assignedTestName}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate({ view: "candidate-detail", candidateId: c.id });
                        }}
                      >
                        <Eye className="mr-1 h-3.5 w-3.5" /> View ({c._count?.testSubmissions ?? 0})
                      </Button>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <CandidateInlineApproveBar
                          candidate={c}
                          googleForms={googleForms}
                          builtinTests={builtinTests}
                          onDone={load}
                        />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => onNavigate({ view: "candidate-detail", candidateId: c.id })}>
                              View Stage Dossier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setApproving(c)}>
                              <CheckCircle2 className="mr-2 h-4 w-4" /> Custom Approve…
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { setEditing(c); setFormOpen(true); }}>
                              <Pencil className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={() => setDeleting(c)}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {candidates.map((c) => (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                className="rounded-xl border bg-card p-4 shadow-sm space-y-3"
                onClick={() => onNavigate({ view: "candidate-detail", candidateId: c.id })}
                onKeyDown={(e) => e.key === "Enter" && onNavigate({ view: "candidate-detail", candidateId: c.id })}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={c.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.email || c.phone || "No contact"}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="outline" className={APPROVAL_STATUS_STYLES[c.introStatus]}>Intro: {c.introStatus}</Badge>
                  <Badge variant="outline" className={APPROVAL_STATUS_STYLES[c.testStatus]}>Test: {c.testStatus}</Badge>
                </div>
                <CandidateInlineApproveBar candidate={c} googleForms={googleForms} builtinTests={builtinTests} onDone={load} />
              </div>
            ))}
          </div>
        </>
      )}

      <CandidateFormDialog open={formOpen} onOpenChange={setFormOpen} candidate={editing} onSaved={load} />
      {approving && (
        <ApproveAndSendDialog
          open={Boolean(approving)}
          onOpenChange={(o) => !o && setApproving(null)}
          candidate={approving}
          onDone={load}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete “${deleting?.name ?? ""}”?`}
        onConfirm={handleDelete}
        busy={deleteBusy}
      />
    </div>
  );
}

/* --------------------- Candidate Staged Dossier Detail --------------------- */

export function CandidateDetailView({
  candidateId,
  onNavigate,
}: {
  candidateId: string;
  onNavigate: (state: NavState) => void;
}) {
  const [candidate, setCandidate] = useState<CandidateDetail | null>(null);
  const [googleForms, setGoogleForms] = useState<GoogleFormConfig[]>([]);
  const [builtinTests, setBuiltinTests] = useState<AptitudeTest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [addJobOpen, setAddJobOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveDefaultType, setApproveDefaultType] = useState<"INTRO" | "TEST">("INTRO");
  const [emailOpen, setEmailOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [viewSubId, setViewSubId] = useState<string | null>(null);
  const [importEuplOpen, setImportEuplOpen] = useState(false);
  const [emailSub, setEmailSub] = useState<TestSubmission | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [extractBusy, setExtractBusy] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, gfs, ts] = await Promise.all([
        apiClient.getCandidate(candidateId),
        apiClient.listGoogleForms(),
        apiClient.listTests(),
      ]);
      setCandidate(c);
      setGoogleForms(gfs);
      setBuiltinTests(ts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load candidate");
    }
  }, [candidateId]);

  useLoadEffect(load);

  async function handleDelete() {
    setDeleteBusy(true);
    try {
      await apiClient.deleteCandidate(candidateId);
      toast.success("Candidate deleted");
      onNavigate({ view: "candidates" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete candidate");
      setDeleteBusy(false);
    }
  }

  async function moveStage(applicationId: string, stage: string) {
    try {
      await apiClient.moveApplication(applicationId, stage);
      toast.success(`Moved to ${stage}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not move candidate");
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "candidates" })}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Candidates
        </Button>
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    );
  }

  const interviews: Interview[] = candidate.applications.flatMap((a) => a.interviews ?? []);
  const primaryApp = candidate.applications[0];
  const introSubmissions = candidate.testSubmissions.filter((s) => s.formType === "INFO_FORM");
  const testSubmissions = candidate.testSubmissions.filter((s) => s.formType !== "INFO_FORM");
  const manualAcks = candidate.hrManualAcks ?? [];
  const latestAcceptedManual = manualAcks.find((m) => m.status === "Accepted");

  const scrollToStage = (stageId: string) => {
    document.getElementById(stageId)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const firstSubmittedIntro = introSubmissions.find((s) => s.status !== "Pending");
  const firstSubmittedTest = testSubmissions.find((s) => s.status !== "Pending");

  const stageSteps = [
    { label: "1. Applied", targetId: "stage-1", state: "done" as const },
    {
      label: "2. Intro Form",
      targetId: "stage-2",
      submissionId: firstSubmittedIntro?.id,
      state:
        candidate.introStatus === "Submitted" || Boolean(firstSubmittedIntro)
          ? ("done" as const)
          : candidate.introStatus === "Approved & Sent" || introSubmissions.length > 0
            ? ("active" as const)
            : ("pending" as const),
    },
    {
      label: "3. Aptitude Test",
      targetId: "stage-3",
      submissionId: firstSubmittedTest?.id,
      state:
        candidate.testStatus === "Submitted" || Boolean(firstSubmittedTest)
          ? ("done" as const)
          : candidate.testStatus === "Approved & Sent" || testSubmissions.length > 0
            ? ("active" as const)
            : ("pending" as const),
    },
    {
      label: "4. Interview",
      targetId: "stage-4",
      state: interviews.some((i) => i.status === "Completed")
        ? ("done" as const)
        : interviews.length > 0
          ? ("active" as const)
          : ("pending" as const),
    },
    {
      label: "5. Joining Letter",
      targetId: "stage-5",
      state: candidate.offerLetters.some((o) => o.status === "Sent" || o.status === "Accepted")
        ? ("done" as const)
        : candidate.offerLetters.length > 0
          ? ("active" as const)
          : ("pending" as const),
    },
    {
      label: "6. HR Manual",
      targetId: "stage-6",
      state: latestAcceptedManual
        ? ("done" as const)
        : manualAcks.length > 0
          ? ("active" as const)
          : ("pending" as const),
    },
  ];

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "candidates" })}>
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Candidates
      </Button>

      {/* Candidate Header + Visual Stage Stepper */}
      <div className="rounded-xl border bg-card p-5 shadow-sm space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar name={candidate.name} className="h-14 w-14 rounded-2xl text-lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{candidate.name}</h1>
                <Badge variant="secondary">{candidate.source}</Badge>
                {(primaryApp?.job?.title || candidate.appliedPosition) && (
                  <Badge className="bg-[#0A2463] text-white hover:bg-[#0A2463] gap-1">
                    <Briefcase className="h-3 w-3" />
                    {primaryApp?.job?.title || candidate.appliedPosition}
                  </Badge>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {candidate.email && (
                  <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {candidate.email}</span>
                )}
                {candidate.phone && (
                  <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {candidate.phone}</span>
                )}
                {candidate.location && (
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {candidate.location}</span>
                )}
              </div>
              {splitList(candidate.tags).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {splitList(candidate.tags).map((t) => <TagBadge key={t} tag={t} />)}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap shrink-0 gap-2">
            <CandidateInlineApproveBar
              candidate={candidate}
              googleForms={googleForms}
              builtinTests={builtinTests}
              onDone={load}
            />
            <Button variant="outline" size="sm" onClick={() => setEmailOpen(true)} disabled={!candidate.email}>
              <Mail className="mr-1.5 h-4 w-4" /> Email
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 text-red-600 hover:bg-red-50" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Clickable 6-Stage Progress Strip */}
        <div className="grid grid-cols-2 gap-2 border-t pt-4 sm:grid-cols-3 lg:grid-cols-6">
          {stageSteps.map((st) => (
            <button
              key={st.label}
              type="button"
              onClick={() => {
                scrollToStage(st.targetId);
                if (st.submissionId) setViewSubId(st.submissionId);
              }}
              className={cn(
                "flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-all hover:shadow-xs cursor-pointer",
                st.state === "done"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70"
                  : st.state === "active"
                    ? "border-blue-200 bg-blue-50 text-primary hover:bg-blue-100/70"
                    : "bg-muted/40 text-muted-foreground hover:bg-muted/70"
              )}
            >
              <span>{st.label}</span>
              {st.state === "done" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left column: Candidate Snapshot & Resumes */}
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Candidate Snapshot</h2>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs text-primary"
                disabled={extractBusy}
                onClick={async () => {
                  setExtractBusy(true);
                  try {
                    const updated = await apiClient.extractCandidateSnapshot(candidate.id);
                    setCandidate(updated);
                    toast.success("Synced Snapshot & Resume from Notes / PDF");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not extract snapshot");
                  } finally {
                    setExtractBusy(false);
                  }
                }}
              >
                {extractBusy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <RefreshCw className="mr-1 h-3 w-3" />}
                Sync Snapshot
              </Button>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Qualification</dt>
                <dd className="text-right font-medium">{candidate.qualification || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Experience</dt>
                <dd className="text-right font-medium">{candidate.experience || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Current Company</dt>
                <dd className="text-right font-medium">{candidate.currentCompany || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Current / Expected CTC</dt>
                <dd className="text-right font-medium">
                  {candidate.currentCtc || candidate.salary || "—"} / {candidate.expectedCtc || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Notice Period</dt>
                <dd className="text-right font-medium">{candidate.noticePeriod || "—"}</dd>
              </div>
            </dl>
            <Separator className="my-4" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Skills</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {splitList(candidate.skills).length ? (
                splitList(candidate.skills).map((s) => <Badge key={s} variant="secondary" className="font-normal">{s}</Badge>)
              ) : (
                <span className="text-sm text-muted-foreground">No skills listed</span>
              )}
            </div>
            <Separator className="my-4" />
            <h3 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <GraduationCap className="h-4 w-4" /> Education
            </h3>
            <p className="mt-1.5 text-sm">{candidate.education || "No education details"}</p>
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Resume (PDF)</h2>
            {candidate.resume && (
              <div className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{candidate.resumeName || "Resume"}</p>
                </div>
                <a
                  href={apiClient.resumeUrl(candidate.resume)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-accent"
                >
                  <Download className="h-3.5 w-3.5" /> View
                </a>
              </div>
            )}
            {candidate.externalResumeUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/40 px-3 py-2.5">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">Intro Form PDF Resume</p>
                </div>
                <a
                  href={candidate.externalResumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-white px-2.5 text-xs font-medium text-primary hover:bg-accent"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open PDF
                </a>
              </div>
            )}
            {!candidate.resume && !candidate.externalResumeUrl && (
              <p className="text-sm text-muted-foreground">No resume attached yet.</p>
            )}
          </div>

          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Notes / Email Log</h2>
            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
              {candidate.notes || "No notes."}
            </p>
          </div>
        </div>

        {/* Right column: Sequential Stage-by-Stage Output Dossier */}
        <div className="space-y-4 lg:col-span-2">
          {/* STAGE 1: Application & Vacancy */}
          <div id="stage-1" className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Stage 1</Badge>
                <h2 className="font-semibold">Application &amp; Vacancy</h2>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setAddJobOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Link Vacancy
              </Button>
            </div>
            {candidate.applications.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                {candidate.appliedPosition ? (
                  <>
                    Applied Position: <span className="font-semibold text-foreground">{candidate.appliedPosition}</span> · Click{" "}
                    <strong>+ Link Vacancy</strong> to attach a matching Vacancy and track pipeline stages.
                  </>
                ) : (
                  "Not linked to a vacancy yet."
                )}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {candidate.applications.map((app) => (
                  <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                    <div>
                      <button
                        className="text-left text-sm font-medium hover:underline"
                        onClick={() => onNavigate({ view: "job-detail", jobId: app.job.id })}
                      >
                        {app.job.title}
                      </button>
                      <p className="text-xs text-muted-foreground">
                        {app.job.location || "—"} · Applied {formatDate(app.appliedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StageBadge stage={app.stage} />
                      <Select value={app.stage} onValueChange={(s) => moveStage(app.id, s)}>
                        <SelectTrigger className="h-7 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALL_STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* STAGE 2: Intro Form Output */}
          <div id="stage-2" className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Stage 2</Badge>
                <h2 className="font-semibold">Intro + PDF Resume Form Output</h2>
                <Badge variant="outline" className={APPROVAL_STATUS_STYLES[candidate.introStatus]}>
                  {candidate.introStatus}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setImportEuplOpen(true)}>
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Import CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setApproveDefaultType("INTRO");
                    setApproveOpen(true);
                  }}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" /> Send Intro
                </Button>
              </div>
            </div>

            {introSubmissions.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                {candidate.introStatus === "Approved & Sent"
                  ? "Intro form sent — awaiting candidate submission (or click Import CSV to upload response)."
                  : "Not sent yet. Click Send Intro above."}
              </p>
            ) : (
              introSubmissions.map((s) => {
                const pendingUrl =
                  s.source === "BUILTIN"
                    ? `${typeof window !== "undefined" ? window.location.origin : ""}/form/${s.token}`
                    : s.googleForm?.formUrl || "";
                if (s.status === "Pending") {
                  return (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/40 px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium">{s.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Pending candidate submission · {s.source === "GOOGLE_FORM" ? "Google Form (requires Apps Script webhook on live HTTPS)" : "Built-in EUPL/HR/FR/01"}
                        </p>
                      </div>
                      {pendingUrl && (
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              navigator.clipboard.writeText(pendingUrl);
                              toast.success("Intro form link copied");
                            }}
                          >
                            <Copy className="mr-1 h-3.5 w-3.5" /> Copy Link
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={pendingUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open Form
                            </a>
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={s.id}
                    className="cursor-pointer rounded-xl border border-blue-100 bg-blue-50/20 p-4 space-y-2.5 transition-colors hover:border-blue-300"
                    onClick={() => setViewSubId(s.id)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <img src="/api/settings/logo" alt="EnerTech" className="h-7 w-auto max-w-[110px] object-contain" />
                        <div>
                          <p className="font-semibold text-sm">{s.title}</p>
                          <p className="text-xs text-muted-foreground">Submitted {formatDateTime(s.submittedAt)}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {s.externalResumeUrl && (
                          <Button asChild size="sm" variant="outline">
                            <a href={s.externalResumeUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="mr-1 h-3.5 w-3.5" /> PDF Resume
                            </a>
                          </Button>
                        )}
                        <Button size="sm" onClick={() => setViewSubId(s.id)}>
                          <Eye className="mr-1 h-3.5 w-3.5" /> View Output
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <a href={`/print/submission/${s.id}`} target="_blank" rel="noopener noreferrer">
                            <Printer className="mr-1 h-3.5 w-3.5" /> Print
                          </a>
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEmailSub(s)} disabled={!candidate.email}>
                          <Mail className="mr-1 h-3.5 w-3.5" /> Email
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* STAGE 3: Aptitude Test Output */}
          <div id="stage-3" className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Stage 3</Badge>
                <h2 className="font-semibold">Role Aptitude Test Output</h2>
                <Badge variant="outline" className={APPROVAL_STATUS_STYLES[candidate.testStatus]}>
                  {candidate.testStatus}
                </Badge>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setApproveDefaultType("TEST");
                  setApproveOpen(true);
                }}
              >
                <Send className="mr-1.5 h-3.5 w-3.5" /> Choose Test &amp; Send
              </Button>
            </div>

            {testSubmissions.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                {candidate.testStatus === "Approved & Sent"
                  ? `Test (${candidate.assignedTestName || "Assigned"}) sent — awaiting candidate submission.`
                  : "No test assigned yet. Click Choose Test & Send above."}
              </p>
            ) : (
              <div className="space-y-3">
                {testSubmissions.map((s) => {
                  const pendingUrl =
                    s.source === "BUILTIN"
                      ? `${typeof window !== "undefined" ? window.location.origin : ""}/test/${s.token}`
                      : s.googleForm?.formUrl || "";
                  if (s.status === "Pending") {
                    return (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/40 px-4 py-3 text-sm">
                        <div>
                          <p className="font-medium">{s.title}</p>
                          <p className="text-xs text-muted-foreground">
                            Waiting for candidate test submission · {s.source === "GOOGLE_FORM" ? "Google Form" : `Built-in (${s.mode})`}
                          </p>
                        </div>
                        {pendingUrl && (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                navigator.clipboard.writeText(pendingUrl);
                                toast.success("Test link copied");
                              }}
                            >
                              <Copy className="mr-1 h-3.5 w-3.5" /> Copy Link
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <a href={pendingUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open Test
                              </a>
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={s.id}
                      className="cursor-pointer rounded-xl border border-blue-100 bg-blue-50/20 p-4 space-y-2.5 transition-colors hover:border-blue-300"
                      onClick={() => setViewSubId(s.id)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <img src="/api/settings/logo" alt="EnerTech" className="h-7 w-auto max-w-[110px] object-contain" />
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold">{s.title}</p>
                              <Badge variant="outline" className="bg-white">
                                {s.score}/{s.maxScore} ({s.percentage}%)
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Submitted {formatDateTime(s.submittedAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" onClick={() => setViewSubId(s.id)}>
                            <Eye className="mr-1 h-3.5 w-3.5" /> View Output
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={`/print/submission/${s.id}`} target="_blank" rel="noopener noreferrer">
                              <Printer className="mr-1 h-3.5 w-3.5" /> Print
                            </a>
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEmailSub(s)} disabled={!candidate.email}>
                            <Mail className="mr-1 h-3.5 w-3.5" /> Email
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* STAGE 4, STAGE 5 & STAGE 6: Interviews, Joining Letter & HR Manual */}
          <div className="grid gap-4 md:grid-cols-2">
            <div id="stage-4" className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Stage 4</Badge>
                <h2 className="font-semibold text-sm">Interviews ({interviews.length})</h2>
              </div>
              {interviews.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No interviews scheduled.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {interviews.map((iv) => (
                    <div key={iv.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs">
                      <div>
                        <p className="font-medium">{iv.interviewer}</p>
                        <p className="text-muted-foreground flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" /> {formatDate(iv.date)} {iv.time}
                        </p>
                      </div>
                      <InterviewStatusBadge status={iv.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div id="stage-5" className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge className="bg-primary text-primary-foreground">Stage 5</Badge>
                  <h2 className="font-semibold text-sm">Joining Letter</h2>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setOfferOpen(true)}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Generate
                </Button>
              </div>
              {candidate.offerLetters.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No joining letter generated yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {candidate.offerLetters.map((ol) => (
                    <div key={ol.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs">
                      <div>
                        <p className="font-medium">{ol.designation}</p>
                        <p className="text-muted-foreground">Joining: {formatDate(ol.joiningDate)} · {ol.status}</p>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <a href={`/print/offer/${ol.id}`} target="_blank" rel="noopener noreferrer">
                          <Printer className="mr-1 h-3 w-3" /> Print PDF
                        </a>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* STAGE 6: HR Policy Manual Single-Use Acknowledgement */}
          <div id="stage-6" className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge className="bg-primary text-primary-foreground">Stage 6</Badge>
                <h2 className="font-semibold flex items-center gap-1.5">
                  <BookOpenCheck className="h-4 w-4 text-primary" /> HR Policy Manual Acknowledgement
                </h2>
                {latestAcceptedManual && (
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Accepted</Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={manualBusy}
                  onClick={async () => {
                    setManualBusy(true);
                    try {
                      const res = await apiClient.sendHrManual(candidate.id, {
                        stageAtSend: primaryApp?.stage || candidate.approvalStatus,
                        sendEmail: false,
                      });
                      await navigator.clipboard.writeText(res.manualUrl);
                      toast.success("Single-use HR Manual link generated & copied");
                      load();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Could not generate HR Manual link");
                    } finally {
                      setManualBusy(false);
                    }
                  }}
                >
                  {manualBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                  Copy Single-Use Link
                </Button>
                <Button
                  size="sm"
                  disabled={manualBusy || !candidate.email}
                  onClick={async () => {
                    setManualBusy(true);
                    try {
                      const res = await apiClient.sendHrManual(candidate.id, {
                        stageAtSend: primaryApp?.stage || candidate.approvalStatus,
                        sendEmail: true,
                      });
                      if (res.emailSent) toast.success(`HR Manual link emailed to ${candidate.email}`);
                      else toast.warning(res.emailError || "Link created, but email failed");
                      load();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Could not send HR Manual link");
                    } finally {
                      setManualBusy(false);
                    }
                  }}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" /> Email HR Manual
                </Button>
              </div>
            </div>

            {manualAcks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Upload your HR Manual PDF once in <strong>Settings &amp; Channels → Branding &amp; HR Manual</strong>, then email or copy a single-use read &amp; agree link here.
              </p>
            ) : (
              <div className="space-y-2">
                {manualAcks.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                    {m.status === "Accepted" ? (
                      <>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            Accepted by <strong>{m.enteredEmail}</strong> ({m.lastPageViewed}/{m.totalPages} pages read) · {formatDateTime(m.acceptedAt)}
                          </span>
                        </div>
                        <Badge variant="outline" className="gap-1 text-[11px] bg-slate-50">
                          <Lock className="h-3 w-3" /> Link Used
                        </Badge>
                      </>
                    ) : (
                      <>
                        <div>
                          <span className="font-medium">Pending acknowledgement</span>
                          <span className="ml-2 text-muted-foreground">Stage: {m.stageAtSend} · Sent {formatDateTime(m.createdAt)}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const url = `${window.location.origin}/manual/${m.token}`;
                            navigator.clipboard.writeText(url);
                            toast.success("Single-use HR Manual link copied");
                          }}
                        >
                          <Copy className="mr-1 h-3 w-3" /> Copy Link
                        </Button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Email Activity */}
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Email Activity ({candidate.emailLogs.length})
            </h2>
            {candidate.emailLogs.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No emails logged yet.</p>
            ) : (
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1 thin-scrollbar">
                {candidate.emailLogs.map((log) => (
                  <div key={log.id} className="rounded-lg border p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{log.subject}</span>
                      <Badge variant={log.status === "FAILED" ? "destructive" : "outline"} className="text-[10px]">
                        {log.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">
                      {log.direction} · {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <CandidateFormDialog open={editOpen} onOpenChange={setEditOpen} candidate={candidate} onSaved={load} />
      <AddApplicationDialog open={addJobOpen} onOpenChange={setAddJobOpen} defaultCandidateId={candidate.id} onCreated={load} />
      <ApproveAndSendDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        candidate={candidate}
        defaultJobId={primaryApp?.job.id}
        defaultFormType={approveDefaultType}
        onDone={load}
      />
      {candidate.email && (
        <EmailComposerDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          toEmail={candidate.email}
          candidateId={candidate.id}
          vars={{
            candidate_name: candidate.name,
            candidate_email: candidate.email,
            job_title: primaryApp?.job.title || "Enertech Position",
          }}
          onSent={load}
        />
      )}
      {emailSub && candidate.email && (
        <EmailComposerDialog
          open={Boolean(emailSub)}
          onOpenChange={(o) => !o && setEmailSub(null)}
          toEmail={candidate.email}
          candidateId={candidate.id}
          defaultTemplateSlug={emailSub.formType === "INFO_FORM" ? "aptitude-test-invite" : emailSub.passed ? "post-test-shortlist" : "application-rejected"}
          vars={{
            candidate_name: candidate.name,
            candidate_email: candidate.email,
            job_title: primaryApp?.job.title || "Enertech Position",
            test_title: emailSub.title,
            test_score: `${emailSub.score}/${emailSub.maxScore} (${emailSub.percentage}%)`,
          }}
          onSent={load}
        />
      )}
      <SubmissionDetailDialog
        open={Boolean(viewSubId)}
        onOpenChange={(o) => !o && setViewSubId(null)}
        submissionId={viewSubId}
        onUpdated={load}
      />
      <ImportEuplDialog
        open={importEuplOpen}
        onOpenChange={setImportEuplOpen}
        candidateId={candidate.id}
        onImported={(sub) => {
          load();
          setViewSubId(sub.id);
        }}
      />
      <OfferLetterDialog
        open={offerOpen}
        onOpenChange={setOfferOpen}
        candidate={candidate}
        applicationId={primaryApp?.id}
        defaultDesignation={primaryApp?.job.title || ""}
        defaultDepartment={primaryApp?.job.department || ""}
        onCreated={load}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${candidate.name}”?`}
        onConfirm={handleDelete}
        busy={deleteBusy}
      />
    </div>
  );
}
