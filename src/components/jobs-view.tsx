"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  formatDate,
  formatDateTime,
  JobStatusBadge,
  PageHeader,
  splitList,
  StageBadge,
  TableSkeleton,
  useLoadEffect,
} from "@/components/shared";
import { apiClient, Job, JobDetail } from "@/lib/client";
import { NavState } from "@/components/app-shell";
import { EMPLOYMENT_TYPES, JOB_STATUSES } from "@/lib/constants";

/* ------------------------------ Job form dialog ----------------------------- */

export function JobFormDialog({
  open,
  onOpenChange,
  job,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job?: Job | null;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<{
    title: string;
    department: string;
    openings: number;
    description: string;
    jdFileKey: string;
    jdFileName: string;
    skills: string;
    experience: string;
    location: string;
    salary: string;
    employmentType: string;
    status: Job["status"];
    notifyTo: string;
    notifyCc: string;
    sendDispatchEmail: boolean;
  }>({
    title: "",
    department: "",
    openings: 1,
    description: "",
    jdFileKey: "",
    jdFileName: "",
    skills: "",
    experience: "",
    location: "",
    salary: "",
    employmentType: "Full-time",
    status: "Open",
    notifyTo: "",
    notifyCc: "",
    sendDispatchEmail: true,
  });
  const [uploadingJd, setUploadingJd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jdInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    apiClient
      .getSettings()
      .then((s) => {
        setForm({
          title: job?.title ?? "",
          department: job?.department ?? "",
          openings: job?.openings ?? 1,
          description: job?.description ?? "",
          jdFileKey: job?.jdFileKey ?? "",
          jdFileName: job?.jdFileName ?? "",
          skills: job?.skills ?? "",
          experience: job?.experience ?? "",
          location: job?.location ?? "",
          salary: job?.salary ?? "",
          employmentType: job?.employmentType ?? "Full-time",
          status: job?.status ?? "Open",
          notifyTo: job?.notifyTo || s.vacancyNotifyTo || "",
          notifyCc: job?.notifyCc || s.vacancyNotifyCc || "",
          sendDispatchEmail: !job,
        });
      })
      .catch(() => {
        setForm((f) => ({
          ...f,
          title: job?.title ?? "",
          department: job?.department ?? "",
          openings: job?.openings ?? 1,
          description: job?.description ?? "",
          jdFileKey: job?.jdFileKey ?? "",
          jdFileName: job?.jdFileName ?? "",
          skills: job?.skills ?? "",
          experience: job?.experience ?? "",
          location: job?.location ?? "",
          salary: job?.salary ?? "",
          employmentType: job?.employmentType ?? "Full-time",
          status: job?.status ?? "Open",
          notifyTo: job?.notifyTo ?? "",
          notifyCc: job?.notifyCc ?? "",
          sendDispatchEmail: !job,
        }));
      });
  }, [open, job]);

  async function handleJdUpload(file: File | undefined) {
    if (!file) return;
    setUploadingJd(true);
    try {
      const res = await apiClient.uploadJd(file);
      setForm((f) => ({ ...f, jdFileKey: res.jdFileKey, jdFileName: res.jdFileName }));
      toast.success(`JD attached: ${res.jdFileName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "JD upload failed");
    } finally {
      setUploadingJd(false);
      if (jdInputRef.current) jdInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.title.trim()) {
      setError("Job title is required");
      return;
    }
    setBusy(true);
    try {
      if (job) {
        const res = await apiClient.updateJob(job.id, form);
        if (form.sendDispatchEmail && res.dispatchSent) {
          toast.success(`Vacancy updated & emailed to ${form.notifyTo}`);
        } else if (form.sendDispatchEmail && res.dispatchError) {
          toast.warning(`Vacancy saved, but email failed: ${res.dispatchError}`);
        } else {
          toast.success("Vacancy updated");
        }
      } else {
        const res = await apiClient.createJob(form);
        if (form.sendDispatchEmail && form.notifyTo) {
          if (res.dispatchSent) {
            toast.success(`Vacancy submitted & emailed to ${form.notifyTo}`);
          } else if (res.dispatchError) {
            toast.warning(`Vacancy saved, but auto-email failed: ${res.dispatchError}`);
          }
        } else {
          toast.success("Vacancy created");
        }
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl thin-scrollbar">
        <DialogHeader>
          <DialogTitle>{job ? "Edit Vacancy" : "Submit New Vacancy"}</DialogTitle>
          <DialogDescription>
            Submit vacancy details &amp; JD to automatically fire an email to Braninmine / Website Team and internal CCs.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="job-title">Job Title *</Label>
            <Input
              id="job-title"
              placeholder="e.g. UPS Service & Field Engineer"
              value={form.title}
              onChange={(e) => set("title")(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-dept">Department</Label>
            <Input
              id="job-dept"
              placeholder="e.g. Field Service / R&D / Sales"
              value={form.department}
              onChange={(e) => set("department")(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-openings">Number of Vacancies *</Label>
            <Input
              id="job-openings"
              type="number"
              min={1}
              value={form.openings}
              onChange={(e) => setForm((f) => ({ ...f, openings: Math.max(1, Number(e.target.value) || 1) }))}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="job-description">Job Description (JD Text)</Label>
            <Textarea
              id="job-description"
              rows={4}
              placeholder="Role summary, responsibilities, and requirements…"
              value={form.description}
              onChange={(e) => set("description")(e.target.value)}
            />
          </div>

          {/* JD File Upload */}
          <div className="space-y-1.5 sm:col-span-2 rounded-xl border bg-muted/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Upload JD Document (PDF / DOC / DOCX — attached to auto-email)
              </Label>
              {form.jdFileKey && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 text-xs text-red-600"
                  onClick={() => setForm((f) => ({ ...f, jdFileKey: "", jdFileName: "" }))}
                >
                  <X className="mr-1 h-3 w-3" /> Remove
                </Button>
              )}
            </div>
            {form.jdFileKey ? (
              <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
                <FileText className="h-4 w-4 text-primary" />
                <span className="truncate flex-1 font-medium">{form.jdFileName}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => jdInputRef.current?.click()}>
                  Replace
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => jdInputRef.current?.click()}
                disabled={uploadingJd}
              >
                {uploadingJd ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                {uploadingJd ? "Uploading JD…" : "Upload JD PDF / Word File"}
              </Button>
            )}
            <input
              ref={jdInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => handleJdUpload(e.target.files?.[0])}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-skills">Skills (comma-separated)</Label>
            <Input id="job-skills" value={form.skills} onChange={(e) => set("skills")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-experience">Experience Required</Label>
            <Input id="job-experience" value={form.experience} onChange={(e) => set("experience")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-location">Location</Label>
            <Input id="job-location" value={form.location} onChange={(e) => set("location")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-salary">Salary / CTC Range</Label>
            <Input id="job-salary" value={form.salary} onChange={(e) => set("salary")(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Employment Type</Label>
            <Select value={form.employmentType} onValueChange={set("employmentType")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {EMPLOYMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as Job["status"] }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {JOB_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Auto-fire email to Braninmine + CC Internal Teams */}
          <div className="space-y-3 sm:col-span-2 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.sendDispatchEmail}
                onChange={(e) => setForm((f) => ({ ...f, sendDispatchEmail: e.target.checked }))}
              />
              <span>Auto-send Vacancy &amp; JD Email via Gmail on Submit</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">To (e.g. Braninmine Email)</Label>
                <Input
                  value={form.notifyTo}
                  onChange={(e) => set("notifyTo")(e.target.value)}
                  placeholder="Configured in Settings → Channels"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">CC (Internal Teams)</Label>
                <Input
                  value={form.notifyCc}
                  onChange={(e) => set("notifyCc")(e.target.value)}
                  placeholder="hr@enertechups.com, ..."
                />
              </div>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">
              {error}
            </div>
          )}

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || uploadingJd}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              {job ? "Save Changes" : form.sendDispatchEmail ? "Submit & Send Vacancy Email" : "Create Vacancy"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Jobs list -------------------------------- */

type JobFilter = "all" | "Open" | "Closed";

export function JobsView({ onNavigate }: { onNavigate: (state: NavState) => void }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<JobFilter>("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Job | null>(null);
  const [deleting, setDeleting] = useState<Job | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setJobs(await apiClient.listJobs());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load jobs");
    }
  }, []);

  useLoadEffect(load);

  async function toggleStatus(job: Job) {
    const next = job.status === "Open" ? "Closed" : "Open";
    try {
      await apiClient.updateJob(job.id, { status: next });
      toast.success(`Vacancy marked ${next}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update job status");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiClient.deleteJob(deleting.id);
      toast.success("Vacancy deleted");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete job");
    } finally {
      setDeleteBusy(false);
    }
  }

  const filtered = (jobs ?? [])
    .filter((j) => (filter === "all" ? true : j.status === filter))
    .filter((j) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q) ||
        j.skills.toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vacancies"
        description="Submit Enertech vacancies (Title, JD upload, Openings) to automatically notify Braninmine & internal teams."
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Submit New Vacancy
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search vacancies…"
            className="pl-8"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search jobs"
          />
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as JobFilter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="Open">Open</TabsTrigger>
            <TabsTrigger value="Closed">Closed</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!jobs && !error && <TableSkeleton rows={4} />}

      {jobs && filtered.length === 0 && !error && (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No vacancies found"
          description="Submit a vacancy to dispatch it to your website agency and internal teams."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" /> Submit Vacancy
            </Button>
          }
        />
      )}

      {jobs && filtered.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Vacancy</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 text-center font-medium">Openings</th>
                  <th className="px-4 py-3 font-medium">JD / Mail Dispatch</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-center font-medium">Applicants</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((job) => (
                  <tr
                    key={job.id}
                    className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/30"
                    onClick={() => onNavigate({ view: "job-detail", jobId: job.id })}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{job.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {job.location || "—"} · {job.employmentType}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{job.department || "—"}</td>
                    <td className="px-4 py-3 text-center font-semibold tabular-nums">{job.openings ?? 1}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="flex flex-col gap-0.5">
                        {job.jdFileName ? (
                          <span className="text-primary font-medium truncate max-w-44">{job.jdFileName}</span>
                        ) : (
                          <span className="text-muted-foreground">Text JD</span>
                        )}
                        {job.notifiedAt ? (
                          <span className="text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Sent {formatDate(job.notifiedAt)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Not emailed yet</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3"><JobStatusBadge status={job.status} /></td>
                    <td className="px-4 py-3 text-center font-medium tabular-nums">{job._count?.applications ?? 0}</td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => onNavigate({ view: "job-detail", jobId: job.id })}>
                            <ExternalLink className="mr-2 h-4 w-4" /> View details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setEditing(job); setFormOpen(true); }}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit / Re-send Email
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleStatus(job)}>
                            {job.status === "Open" ? "Mark Closed" : "Reopen (Open)"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-red-600" onClick={() => setDeleting(job)}>
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {filtered.map((job) => (
              <div
                key={job.id}
                role="button"
                tabIndex={0}
                className="rounded-xl border bg-card p-4 shadow-sm"
                onClick={() => onNavigate({ view: "job-detail", jobId: job.id })}
                onKeyDown={(e) => e.key === "Enter" && onNavigate({ view: "job-detail", jobId: job.id })}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{job.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {job.department || "Enertech"} · {job.openings ?? 1} vacancies · {job.location || "—"}
                    </p>
                  </div>
                  <JobStatusBadge status={job.status} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <JobFormDialog open={formOpen} onOpenChange={setFormOpen} job={editing} onSaved={load} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete “${deleting?.title ?? ""}”?`}
        description="This permanently deletes the vacancy along with its applications and stage history."
        onConfirm={handleDelete}
        busy={deleteBusy}
      />
    </div>
  );
}

/* -------------------------------- Job detail -------------------------------- */

export function JobDetailView({
  jobId,
  onNavigate,
}: {
  jobId: string;
  onNavigate: (state: NavState) => void;
}) {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setJob(await apiClient.getJob(jobId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load job");
    }
  }, [jobId]);

  useLoadEffect(load);

  async function toggleStatus() {
    if (!job) return;
    setStatusBusy(true);
    try {
      const next = job.status === "Open" ? "Closed" : "Open";
      await apiClient.updateJob(job.id, { status: next });
      toast.success(`Vacancy marked ${next}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status");
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleDelete() {
    setDeleteBusy(true);
    try {
      await apiClient.deleteJob(jobId);
      toast.success("Vacancy deleted");
      onNavigate({ view: "jobs" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete job");
      setDeleteBusy(false);
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "jobs" })}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Vacancies
        </Button>
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => onNavigate({ view: "jobs" })}>
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Vacancies
      </Button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{job.title}</h1>
            <JobStatusBadge status={job.status} />
            <Badge variant="secondary">{job.openings ?? 1} Openings</Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {job.department && (
              <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {job.department}</span>
            )}
            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location || "—"}</span>
            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {job.employmentType}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {job.applications.length} applicants</span>
            <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> Posted {formatDate(job.createdAt)}</span>
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 gap-2">
          <Button variant="outline" onClick={toggleStatus} disabled={statusBusy}>
            {statusBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {job.status === "Open" ? "Close" : "Reopen"}
          </Button>
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" /> Edit / Dispatch
          </Button>
          <Button variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Vacancy Details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Experience</dt>
                <dd className="mt-0.5 font-medium">{job.experience || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Salary / CTC</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-medium">
                  <Banknote className="h-3.5 w-3.5 text-primary" /> {job.salary || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Website Dispatch (Braninmine)</dt>
                <dd className="mt-0.5 text-xs">
                  {job.notifiedAt ? (
                    <span className="text-emerald-700 flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> Sent to {job.notifyTo} on {formatDateTime(job.notifiedAt)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{job.notifyTo || "Not dispatched yet"}</span>
                  )}
                </dd>
              </div>
              {job.jdFileKey && (
                <div>
                  <dt className="text-muted-foreground">Attached JD Document</dt>
                  <dd className="mt-1">
                    <a
                      href={apiClient.resumeUrl(job.jdFileKey)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> {job.jdFileName || "Download JD"}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            <Separator className="my-4" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Skills Required</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {splitList(job.skills).length ? (
                splitList(job.skills).map((s) => <Badge key={s} variant="secondary" className="font-normal">{s}</Badge>)
              ) : (
                <span className="text-sm text-muted-foreground">No skills listed</span>
              )}
            </div>
            {job.description && (
              <>
                <Separator className="my-4" />
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Job Description</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{job.description}</p>
              </>
            )}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Applicants ({job.applications.length})
          </h2>
          {job.applications.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No applicants yet"
              description="Sync website application emails from sales@enertechups.com or add candidates manually."
            />
          ) : (
            <div className="space-y-2">
              {job.applications.map((app) => (
                <div
                  key={app.id}
                  role="button"
                  tabIndex={0}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
                  onClick={() => onNavigate({ view: "candidate-detail", candidateId: app.candidate.id })}
                  onKeyDown={(e) => e.key === "Enter" && onNavigate({ view: "candidate-detail", candidateId: app.candidate.id })}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={app.candidate.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{app.candidate.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {app.candidate.email || "No email"} {app.candidate.location ? `· ${app.candidate.location}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StageBadge stage={app.stage} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <JobFormDialog open={editOpen} onOpenChange={setEditOpen} job={job} onSaved={load} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${job.title}”?`}
        description="This permanently deletes the vacancy along with its applications and history."
        onConfirm={handleDelete}
        busy={deleteBusy}
      />
    </div>
  );
}
