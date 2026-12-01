"use client";

import { useCallback, useState } from "react";
import { ClipboardList, Copy, Eye, FileSpreadsheet, Mail, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient, TestSubmission } from "@/lib/client";
import { NavState } from "@/components/app-shell";
import { ConfirmDialog, EmptyState, ErrorState, formatDateTime, PageHeader, TableSkeleton, useLoadEffect } from "@/components/shared";
import { SubmissionDetailDialog } from "@/components/submission-detail-dialog";
import { EmailComposerDialog } from "@/components/email-composer-dialog";
import { ImportEuplDialog } from "@/components/import-eupl-dialog";

export function SubmissionsView({ onNavigate }: { onNavigate: (state: NavState) => void }) {
  const [items, setItems] = useState<TestSubmission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "Submitted" | "Reviewed" | "Pending">("ALL");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [emailSub, setEmailSub] = useState<TestSubmission | null>(null);
  const [deleting, setDeleting] = useState<TestSubmission | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiClient.listSubmissions());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load submissions");
    }
  }, []);

  useLoadEffect(load);

  const filtered = (items ?? []).filter((s) => (filter === "ALL" ? true : s.status === filter));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Test & Form Submissions"
        description="Every submitted Aptitude Test & EUPL/HR/FR/01 Intro Form appears here — View, Import CSV, Print PDF, or Email."
        action={
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="mr-2 h-4 w-4" /> Import EUPL CSV
          </Button>
        }
      />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="ALL">All ({items?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="Submitted">Submitted</TabsTrigger>
          <TabsTrigger value="Reviewed">Reviewed</TabsTrigger>
          <TabsTrigger value="Pending">Pending Links</TabsTrigger>
        </TabsList>
      </Tabs>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <TableSkeleton rows={5} />}

      {items && filtered.length === 0 && !error && (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No submissions in this view"
          description="Send a test link or connect your Google Form webhook to receive candidate responses automatically."
        />
      )}

      {items && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 font-medium">Candidate</th>
                <th className="px-4 py-3 font-medium">Assessment / Form</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Submitted</th>
                <th className="px-4 py-3 text-right font-medium">Actions (View · Print · Email)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <button
                      className="font-medium hover:underline text-left"
                      onClick={() => s.candidate && onNavigate({ view: "candidate-detail", candidateId: s.candidate.id })}
                    >
                      {s.candidate?.name || "Unknown"}
                    </button>
                    <p className="text-xs text-muted-foreground">{s.candidate?.email || s.candidate?.phone || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{s.title}</p>
                    {s.application?.job && <p className="text-xs text-muted-foreground">{s.application.job.title}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">
                      {s.formType === "INFO_FORM" ? "Intro + Resume" : s.source === "GOOGLE_FORM" ? "Test · Google Form" : `Test · ${s.mode}`}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-medium tabular-nums">
                    {s.formType === "INFO_FORM" ? (
                      <span className="text-xs text-muted-foreground">Dossier</span>
                    ) : s.status === "Pending" ? (
                      <span className="text-xs text-muted-foreground">Waiting</span>
                    ) : (
                      <span>
                        {s.score}/{s.maxScore} ({s.percentage}%)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant="outline"
                      className={
                        s.status === "Pending"
                          ? "bg-slate-100 text-slate-600"
                          : s.passed
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                      }
                    >
                      {s.status === "Pending" ? "Pending" : s.passed ? "Passed" : s.needsManualReview ? "Review Text" : "Submitted"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {s.submittedAt ? formatDateTime(s.submittedAt) : "Not yet"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {s.status === "Pending" ? (
                        (() => {
                          const pendingUrl =
                            s.source === "BUILTIN"
                              ? `${window.location.origin}${s.formType === "INFO_FORM" && !s.testId ? `/form/${s.token}` : `/test/${s.token}`}`
                              : s.googleForm?.formUrl || "";
                          return pendingUrl ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                navigator.clipboard.writeText(pendingUrl);
                                toast.success("Form / test link copied");
                              }}
                            >
                              <Copy className="mr-1 h-3.5 w-3.5" /> Copy Link
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Awaiting response</span>
                          );
                        })()
                      ) : (
                        <>
                          <Button size="sm" variant="outline" onClick={() => setViewingId(s.id)}>
                            <Eye className="mr-1 h-3.5 w-3.5" /> View
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={`/print/submission/${s.id}`} target="_blank" rel="noopener noreferrer">
                              <Printer className="mr-1 h-3.5 w-3.5" /> Print
                            </a>
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setEmailSub(s)}
                            disabled={!s.candidate?.email}
                          >
                            <Mail className="mr-1 h-3.5 w-3.5" /> Email
                          </Button>
                        </>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => setDeleting(s)} aria-label="Delete submission">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SubmissionDetailDialog
        open={Boolean(viewingId)}
        onOpenChange={(o) => !o && setViewingId(null)}
        submissionId={viewingId}
        onUpdated={load}
      />
      <ImportEuplDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={(sub) => {
          load();
          setViewingId(sub.id);
        }}
      />

      {emailSub?.candidate?.email && (
        <EmailComposerDialog
          open={Boolean(emailSub)}
          onOpenChange={(o) => !o && setEmailSub(null)}
          toEmail={emailSub.candidate.email}
          candidateId={emailSub.candidate.id}
          defaultTemplateSlug={emailSub.passed ? "post-test-shortlist" : "application-rejected"}
          vars={{
            candidate_name: emailSub.candidate.name,
            candidate_email: emailSub.candidate.email,
            job_title: emailSub.application?.job?.title || "Enertech Position",
            test_title: emailSub.title,
            test_score: `${emailSub.score}/${emailSub.maxScore} (${emailSub.percentage}%)`,
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this submission?"
        onConfirm={async () => {
          if (!deleting) return;
          await apiClient.deleteSubmission(deleting.id);
          toast.success("Submission deleted");
          setDeleting(null);
          load();
        }}
      />
    </div>
  );
}
