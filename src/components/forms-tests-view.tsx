"use client";

import { FormEvent, useCallback, useState } from "react";
import { CheckCircle2, ClipboardCheck, Copy, ExternalLink, FileSpreadsheet, Loader2, Pencil, Plus, Printer, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiClient, AptitudeTest, GoogleFormConfig } from "@/lib/client";
import { parseBulkQuestionsText } from "@/lib/eupl-form";
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, TableSkeleton, useLoadEffect } from "@/components/shared";

type DraftQuestion = {
  question: string;
  type: "MCQ" | "TEXT";
  optionsText: string;
  correctOption: string;
  marks: number;
};

export function FormsTestsView() {
  const [googleForms, setGoogleForms] = useState<GoogleFormConfig[] | null>(null);
  const [tests, setTests] = useState<AptitudeTest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Inline Setup Form (Choose Type, Title, Role, Google Form URL, Submit)
  const [editingGfId, setEditingGfId] = useState<string | null>(null);
  const [purpose, setPurpose] = useState<"INFO_FORM" | "APTITUDE_TEST">("APTITUDE_TEST");
  const [formTitle, setFormTitle] = useState("");
  const [roleTag, setRoleTag] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [gfBusy, setGfBusy] = useState(false);
  const [deletingGf, setDeletingGf] = useState<GoogleFormConfig | null>(null);

  // Built-in Test builder dialog
  const [testOpen, setTestOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<AptitudeTest | null>(null);
  const [testTitle, setTestTitle] = useState("");
  const [testRole, setTestRole] = useState("");
  const [testDesc, setTestDesc] = useState("");
  const [testDuration, setTestDuration] = useState("30");
  const [testPassing, setTestPassing] = useState("60");
  const [questions, setQuestions] = useState<DraftQuestion[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [testBusy, setTestBusy] = useState(false);
  const [deletingTest, setDeletingTest] = useState<AptitudeTest | null>(null);

  const load = useCallback(async () => {
    try {
      const [gfs, ts] = await Promise.all([apiClient.listGoogleForms(), apiClient.listTests()]);
      setGoogleForms(gfs);
      setTests(ts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load forms & tests");
    }
  }, []);

  useLoadEffect(load);

  function resetSetupForm() {
    setEditingGfId(null);
    setPurpose("APTITUDE_TEST");
    setFormTitle("");
    setRoleTag("");
    setFormUrl("");
  }

  function startEditGf(g: GoogleFormConfig) {
    setEditingGfId(g.id);
    setPurpose(g.purpose);
    setFormTitle(g.name);
    setRoleTag(g.roleTag);
    setFormUrl(g.formUrl);
  }

  async function handleSetupSubmit(e: FormEvent) {
    e.preventDefault();
    if (!formTitle.trim() || !formUrl.trim()) {
      toast.error("Test / Form Title and Google Form URL are required");
      return;
    }
    setGfBusy(true);
    try {
      if (editingGfId) {
        await apiClient.updateGoogleForm({
          id: editingGfId,
          name: formTitle.trim(),
          purpose,
          roleTag: roleTag.trim(),
          formUrl: formUrl.trim(),
        });
        toast.success("Form / Test updated");
      } else {
        await apiClient.createGoogleForm({
          name: formTitle.trim(),
          purpose,
          roleTag: roleTag.trim(),
          formUrl: formUrl.trim(),
          active: true,
        });
        toast.success("New Form / Test added");
      }
      resetSetupForm();
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save form");
    } finally {
      setGfBusy(false);
    }
  }

  async function toggleActive(g: GoogleFormConfig) {
    try {
      await apiClient.updateGoogleForm({ id: g.id, active: !g.active });
      toast.success(g.active ? "Form paused" : "Form activated");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status");
    }
  }

  function openNewTest() {
    setEditingTest(null);
    setTestTitle("");
    setTestRole("");
    setTestDesc("");
    setTestDuration("30");
    setTestPassing("60");
    setQuestions([
      { question: "", type: "MCQ", optionsText: "Option A\nOption B\nOption C\nOption D", correctOption: "Option A", marks: 2 },
    ]);
    setTestOpen(true);
  }

  function openEditTest(t: AptitudeTest) {
    setEditingTest(t);
    setTestTitle(t.title);
    setTestRole(t.roleTag);
    setTestDesc(t.description);
    setTestDuration(String(t.durationMinutes));
    setTestPassing(String(t.passingPercent));
    setQuestions(
      t.questions.map((q) => ({
        question: q.question,
        type: q.type,
        optionsText: (JSON.parse(q.optionsJson || "[]") as string[]).join("\n"),
        correctOption: q.correctOption,
        marks: q.marks,
      }))
    );
    setTestOpen(true);
  }

  async function saveTest(e: FormEvent) {
    e.preventDefault();
    if (!testTitle.trim()) {
      toast.error("Test title is required");
      return;
    }
    setTestBusy(true);
    try {
      const payload = {
        title: testTitle.trim(),
        roleTag: testRole.trim(),
        description: testDesc.trim(),
        durationMinutes: Number(testDuration) || 30,
        passingPercent: Number(testPassing) || 60,
        questions: questions
          .filter((q) => q.question.trim())
          .map((q) => ({
            question: q.question.trim(),
            type: q.type,
            options: q.type === "MCQ" ? q.optionsText.split("\n").map((s) => s.trim()).filter(Boolean) : [],
            correctOption: q.type === "MCQ" ? q.correctOption.trim() : "",
            marks: Math.max(1, Number(q.marks) || 1),
          })),
      };
      if (editingTest) {
        await apiClient.updateTest(editingTest.id, payload);
        toast.success("Test updated");
      } else {
        await apiClient.createTest(payload);
        toast.success("Built-in test created");
      }
      setTestOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save test");
    } finally {
      setTestBusy(false);
    }
  }

  async function cloneTest(t: AptitudeTest) {
    try {
      await apiClient.createTest({
        title: `${t.title} (Copy)`,
        roleTag: t.roleTag,
        description: t.description,
        durationMinutes: t.durationMinutes,
        passingPercent: t.passingPercent,
        active: t.active,
        questions: t.questions.map((q) => ({
          question: q.question,
          type: q.type,
          options: q.type === "MCQ" ? (JSON.parse(q.optionsJson || "[]") as string[]) : [],
          correctOption: q.correctOption,
          marks: q.marks,
        })),
      });
      toast.success(`Cloned "${t.title}"`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not clone question paper");
    }
  }

  function applyBulkQuestions(mode: "append" | "replace") {
    const parsed = parseBulkQuestionsText(bulkText);
    if (parsed.length === 0) {
      toast.error("No valid questions found. Check the format.");
      return;
    }
    const drafted: DraftQuestion[] = parsed.map((q) => ({
      question: q.question,
      type: q.type,
      optionsText: q.options.join("\n"),
      correctOption: q.correctOption,
      marks: q.marks,
    }));
    setQuestions((prev) => (mode === "replace" ? drafted : [...prev.filter((p) => p.question.trim()), ...drafted]));
    setBulkText("");
    setBulkOpen(false);
    toast.success(`Imported ${drafted.length} question(s) into paper`);
  }

  const departments = Array.from(
    new Set((tests || []).map((t) => t.roleTag.trim()).filter(Boolean))
  );
  const filteredTests = (tests || []).filter((t) =>
    deptFilter === "ALL" ? true : t.roleTag.trim().toLowerCase() === deptFilter.toLowerCase()
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Forms & Department Question Papers"
        description="Configure Intro Forms, Google Form links, and department-wise Question Papers directly from the UI."
      />

      {error && <ErrorState message={error} onRetry={load} />}

      <Tabs defaultValue="google-forms">
        <TabsList>
          <TabsTrigger value="google-forms">Google Forms &amp; Links ({googleForms?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="builtin-tests">Department Question Papers ({tests?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="google-forms" className="mt-4 space-y-5">
          {/* Direct Inline Setup Form */}
          <form onSubmit={handleSetupSubmit} className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-primary uppercase tracking-wide">
                {editingGfId ? "Edit Test / Form" : "Setup New Test / Form"}
              </h2>
              {editingGfId && (
                <Button type="button" size="sm" variant="ghost" onClick={resetSetupForm}>
                  Cancel Edit
                </Button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Select Type *</Label>
                <Select value={purpose} onValueChange={(v) => setPurpose(v as "INFO_FORM" | "APTITUDE_TEST")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APTITUDE_TEST">Test (Aptitude Test)</SelectItem>
                    <SelectItem value="INFO_FORM">Intro (Intro + PDF Resume)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-title">Test / Form Title *</Label>
                <Input
                  id="setup-title"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Service Engineer Test"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-role">Role / Department</Label>
                <Input
                  id="setup-role"
                  value={roleTag}
                  onChange={(e) => setRoleTag(e.target.value)}
                  placeholder="e.g. Field Service"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="setup-url">Google Form URL *</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="setup-url"
                    required
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://docs.google.com/forms/d/e/.../viewform"
                    className="flex-1"
                  />
                  <Button type="submit" disabled={gfBusy} className="shrink-0">
                    {gfBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                    {editingGfId ? "Update Form" : "Submit & Save Test"}
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* Configured Forms & Tests List */}
          {!googleForms ? (
            <TableSkeleton rows={3} />
          ) : googleForms.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="h-5 w-5" />}
              title="No forms or tests configured"
              description="Use the setup form above to add your Intro Form or Role Aptitude Test URL."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Test / Form Title</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Google Form Link</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {googleForms.map((g) => (
                    <tr key={g.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Badge variant={g.purpose === "INFO_FORM" ? "default" : "secondary"} className="text-xs">
                          {g.purpose === "INFO_FORM" ? "Intro" : "Test"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">{g.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{g.roleTag || "—"}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-mono text-xs text-muted-foreground">{g.formUrl}</span>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6 shrink-0"
                            onClick={() => {
                              navigator.clipboard.writeText(g.formUrl);
                              toast.success("Link copied");
                            }}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                          <a href={g.formUrl} target="_blank" rel="noopener noreferrer" className="text-primary">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleActive(g)}>
                          <Badge variant={g.active ? "outline" : "secondary"} className={g.active ? "border-emerald-300 bg-emerald-50 text-emerald-700" : ""}>
                            {g.active ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => startEditGf(g)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeletingGf(g)} aria-label="Delete">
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
        </TabsContent>

        <TabsContent value="builtin-tests" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={deptFilter === "ALL" ? "default" : "outline"}
                onClick={() => setDeptFilter("ALL")}
              >
                All ({tests?.length ?? 0})
              </Button>
              {departments.map((dept) => (
                <Button
                  key={dept}
                  size="sm"
                  variant={deptFilter === dept ? "default" : "outline"}
                  onClick={() => setDeptFilter(dept)}
                >
                  {dept}
                </Button>
              ))}
            </div>
            <Button onClick={openNewTest}>
              <Plus className="mr-2 h-4 w-4" /> Create Department Question Paper
            </Button>
          </div>

          {!tests ? (
            <TableSkeleton rows={3} />
          ) : filteredTests.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title="No department question papers yet"
              description="Create a question paper for any department (R&D, Service, Production, Sales, Accounts) or import questions from CSV."
              action={<Button onClick={openNewTest}>Create Department Question Paper</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredTests.map((t) => (
                <div key={t.id} className="rounded-xl border bg-card p-5 shadow-sm space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{t.title}</h3>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {t.roleTag && <Badge variant="secondary">{t.roleTag}</Badge>}
                        <span>{t.questions.length} Qs · {t.durationMinutes} min · Pass {t.passingPercent}%</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button asChild variant="ghost" size="icon" title="Print Question Paper">
                        <a href={`/print/test/${t.id}`} target="_blank" rel="noopener noreferrer">
                          <Printer className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button variant="ghost" size="icon" title="Clone Question Paper" onClick={() => cloneTest(t)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" title="Edit Paper" onClick={() => openEditTest(t)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" title="Delete Paper" onClick={() => setDeletingTest(t)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl thin-scrollbar">
          <DialogHeader>
            <DialogTitle>{editingTest ? "Edit Department Question Paper" : "Create Department Question Paper"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTest} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Question Paper Title *</Label>
                <Input required placeholder="e.g. Service Engineer Technical Test" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Department / Role</Label>
                <Input placeholder="e.g. R&D, Service, Production, Sales, Accounts" value={testRole} onChange={(e) => setTestRole(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Duration (min)</Label>
                  <Input type="number" min={5} value={testDuration} onChange={(e) => setTestDuration(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Pass %</Label>
                  <Input type="number" min={1} max={100} value={testPassing} onChange={(e) => setTestPassing(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Description</Label>
                <Textarea rows={2} value={testDesc} onChange={(e) => setTestDesc(e.target.value)} />
              </div>
            </div>

            <div className="space-y-3 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-sm font-semibold">Questions ({questions.length})</Label>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={() => setBulkOpen((v) => !v)}>
                    <Upload className="mr-1.5 h-3.5 w-3.5" /> Bulk Import CSV / Paste
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setQuestions((q) => [
                        ...q,
                        { question: "", type: "MCQ", optionsText: "Option A\nOption B\nOption C\nOption D", correctOption: "Option A", marks: 2 },
                      ])
                    }
                  >
                    + Add MCQ
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setQuestions((q) => [...q, { question: "", type: "TEXT", optionsText: "", correctOption: "", marks: 4 }])
                    }
                  >
                    + Add Text
                  </Button>
                </div>
              </div>

              {bulkOpen && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-blue-950">
                      Bulk Import Questions (1 per line: Question | MCQ or TEXT | Opt1;Opt2;Opt3;Opt4 | Correct Opt | Marks)
                    </p>
                    <Input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      className="h-7 w-52 text-xs bg-white"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setBulkText(await f.text());
                      }}
                    />
                  </div>
                  <Textarea
                    rows={5}
                    className="bg-white font-mono text-xs"
                    placeholder={"What is Ohm's Law? | MCQ | V=IR;P=IV;V=I/R;R=VI | V=IR | 2\nExplain IGBT working in UPS inverter | TEXT | | | 5"}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => applyBulkQuestions("append")}>
                      Append to Paper
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => applyBulkQuestions("replace")}>
                      Replace All Questions
                    </Button>
                  </div>
                </div>
              )}

              {questions.map((q, idx) => (
                <div key={idx} className="rounded-xl border bg-muted/20 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">Q{idx + 1} · {q.type}</Badge>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        className="h-7 w-16 text-center text-xs"
                        value={q.marks}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1;
                          setQuestions((list) => list.map((item, i) => (i === idx ? { ...item, marks: val } : item)));
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setQuestions((list) => list.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    rows={2}
                    placeholder="Question…"
                    value={q.question}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuestions((list) => list.map((item, i) => (i === idx ? { ...item, question: val } : item)));
                    }}
                  />
                  {q.type === "MCQ" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Textarea
                        rows={4}
                        value={q.optionsText}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((list) => list.map((item, i) => (i === idx ? { ...item, optionsText: val } : item)));
                        }}
                      />
                      <Input
                        value={q.correctOption}
                        placeholder="Exact correct option"
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((list) => list.map((item, i) => (i === idx ? { ...item, correctOption: val } : item)));
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTestOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={testBusy}>
                {testBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save Test
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingGf)}
        onOpenChange={(o) => !o && setDeletingGf(null)}
        title={`Delete "${deletingGf?.name}"?`}
        onConfirm={async () => {
          if (!deletingGf) return;
          await apiClient.deleteGoogleForm(deletingGf.id);
          toast.success("Form removed");
          setDeletingGf(null);
          load();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingTest)}
        onOpenChange={(o) => !o && setDeletingTest(null)}
        title={`Delete "${deletingTest?.title}"?`}
        onConfirm={async () => {
          if (!deletingTest) return;
          await apiClient.deleteTest(deletingTest.id);
          toast.success("Test deleted");
          setDeletingTest(null);
          load();
        }}
      />
    </div>
  );
}
