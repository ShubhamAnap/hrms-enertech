"use client";

import { useCallback, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  Eye,
  Loader2,
  Mail,
  Printer,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ActivityStageIcon,
  ErrorState,
  formatDateTime,
  PageHeader,
  useLoadEffect,
} from "@/components/shared";
import { apiClient, DashboardData, SessionUser, TestSubmission } from "@/lib/client";
import { NavState } from "@/components/app-shell";
import { REJECTED_STAGE, STAGES, STAGE_STYLES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { SubmissionDetailDialog } from "@/components/submission-detail-dialog";
import { EmailComposerDialog } from "@/components/email-composer-dialog";

export function DashboardView({
  user,
  onNavigate,
}: {
  user: SessionUser;
  onNavigate: (state: NavState) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewSubId, setViewSubId] = useState<string | null>(null);
  const [emailSub, setEmailSub] = useState<TestSubmission | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiClient.dashboard());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    }
  }, []);

  useLoadEffect(load);

  async function handleSync() {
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

  const stats = data?.stats;

  const cards = [
    { label: "Open Vacancies", value: stats?.totalOpenings ?? stats?.openJobs, sub: `${stats?.openJobs ?? 0} active roles`, icon: Briefcase, view: "jobs" as const },
    { label: "Candidates", value: stats?.totalCandidates, sub: `${stats?.pendingApprovals ?? 0} pending approval`, icon: Users, view: "candidates" as const },
    { label: "Form Outputs", value: stats?.submittedTests, sub: "view · print · email", icon: ClipboardCheck, view: "submissions" as const },
    { label: "Interviews", value: stats?.upcomingInterviews, sub: `${stats?.totalInterviews ?? 0} scheduled`, icon: CalendarDays, view: "interviews" as const },
    { label: "Hires", value: stats?.hires, sub: `${stats?.rejected ?? 0} rejected`, icon: UserCheck, view: "applications" as const },
  ];

  const maxPipeline = data ? Math.max(1, ...STAGES.map((s) => data.pipeline[s] ?? 0)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Enertech HR Desk — ${user.name.split(" ")[0]}`}
        description="Vacancies, candidate approvals, Intro & Test outputs, interviews, and joining letters."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleSync} disabled={syncBusy}>
              {syncBusy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
              Sync Website Emails
            </Button>
            <Button size="sm" onClick={() => onNavigate({ view: "settings" })}>
              Channels
            </Button>
          </div>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {!data && !error && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <div className="grid gap-4 lg:grid-cols-5">
            <Skeleton className="h-72 rounded-xl lg:col-span-3" />
            <Skeleton className="h-72 rounded-xl lg:col-span-2" />
          </div>
        </div>
      )}

      {data && stats && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
            {cards.map(({ label, value, sub, icon: Icon, view }) => (
              <button
                key={label}
                onClick={() => onNavigate({ view } as NavState)}
                className="group rounded-xl border bg-card p-4 text-left shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">{label}</span>
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-primary">{value ?? 0}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{sub}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Recruitment Pipeline</CardTitle>
                <CardAction>
                  <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "applications" })}>
                    Open board <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-3">
                {STAGES.map((stage, idx) => {
                  const count = data.pipeline[stage] ?? 0;
                  return (
                    <div key={stage}>
                      <div className="relative flex items-center gap-3">
                        {idx < STAGES.length - 1 && (
                          <span className="absolute left-[11px] top-6 h-5 w-px bg-border" aria-hidden />
                        )}
                        <span
                          className={cn(
                            "z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full border bg-card text-[10px] font-semibold",
                            STAGE_STYLES[stage]
                          )}
                        >
                          {count}
                        </span>
                        <span className="w-28 text-sm font-medium">{stage}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${Math.round((count / maxPipeline) * 100)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-sm tabular-nums text-muted-foreground">{count}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-3 border-t pt-3">
                  <span className="w-28 text-sm text-muted-foreground">Rejected</span>
                  <span className="text-sm font-medium text-red-600">{data.pipeline[REJECTED_STAGE] ?? 0}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recentActivity.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No pipeline activity yet.</p>
                ) : (
                  <ul className="max-h-64 space-y-3 overflow-y-auto pr-1 thin-scrollbar">
                    {data.recentActivity.map((a) => (
                      <li key={a.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                          <ActivityStageIcon newStage={a.newStage} />
                        </span>
                        <div className="min-w-0 text-sm">
                          <p className="truncate">
                            <span className="font-medium">{a.candidate}</span>{" "}
                            {a.previousStage ? (
                              <span className="text-muted-foreground">{a.previousStage} → {a.newStage}</span>
                            ) : (
                              <span className="text-muted-foreground">applied</span>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{a.job} · {formatDateTime(a.changedAt)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Recent Submitted Intro &amp; Test Outputs</CardTitle>
              <CardAction>
                <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "submissions" })}>
                  View all <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {!data.recentSubmissions || data.recentSubmissions.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No submitted forms yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.recentSubmissions.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            className="font-medium text-sm hover:underline"
                            onClick={() => onNavigate({ view: "candidate-detail", candidateId: s.candidate.id })}
                          >
                            {s.candidate.name}
                          </button>
                          <Badge variant="outline" className="text-[11px]">
                            {s.formType === "INFO_FORM" ? "Intro + Resume" : "Aptitude Test"}
                          </Badge>
                          {s.formType !== "INFO_FORM" && (
                            <Badge variant="secondary" className="text-[11px]">{s.score}/{s.maxScore} ({s.percentage}%)</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{s.title} · {formatDateTime(s.submittedAt)}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setViewSubId(s.id)}>
                          <Eye className="mr-1 h-3.5 w-3.5" /> View
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <a href={`/print/submission/${s.id}`} target="_blank" rel="noopener noreferrer">
                            <Printer className="mr-1 h-3.5 w-3.5" /> Print
                          </a>
                        </Button>
                        <Button size="sm" onClick={() => setEmailSub(s)} disabled={!s.candidate.email}>
                          <Mail className="mr-1 h-3.5 w-3.5" /> Email
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <SubmissionDetailDialog
        open={Boolean(viewSubId)}
        onOpenChange={(o) => !o && setViewSubId(null)}
        submissionId={viewSubId}
        onUpdated={load}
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
            test_title: emailSub.title,
            test_score: `${emailSub.score}/${emailSub.maxScore} (${emailSub.percentage}%)`,
          }}
        />
      )}
    </div>
  );
}
