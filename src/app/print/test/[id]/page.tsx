"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AptitudeTest, WorkspaceSetting, apiClient } from "@/lib/client";
import type { TestField } from "@/lib/test-fields";
import { displayCompanyName } from "@/lib/constants";

export default function PrintTestPaperPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const [test, setTest] = useState<AptitudeTest | null>(null);
  const [company, setCompany] = useState<WorkspaceSetting | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/tests/${id}`).then(async (r) => {
        if (!r.ok) throw new Error("Question paper not found");
        return r.json() as Promise<AptitudeTest>;
      }),
      apiClient.getSettings(),
    ])
      .then(([t, c]) => {
        setTest(t);
        setCompany(c);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load question paper"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Enertech question paper…
      </div>
    );
  }

  if (error || !test) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-red-600">
        {error || "Question paper not found (please sign in as HR first)."}
      </div>
    );
  }

  const totalMarks = test.questions.reduce((s, q) => s + q.marks, 0);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="no-print mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {displayCompanyName(company?.companyName)} — Printable Department Question Paper
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowKey((v) => !v)}>
            {showKey ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
            {showKey ? "Hide Answer Key" : "Show Answer Key"}
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print / Save PDF
          </Button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-4xl rounded-xl border bg-white p-8 shadow-sm text-slate-900">
        <div className="flex items-start justify-between border-b-2 border-[#0A2463] pb-4">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt="EnerTech" className="h-12 w-auto max-w-[200px] object-contain" />
            <div>
              <h1 className="text-lg font-bold text-[#0A2463]">{displayCompanyName(company?.companyName)}</h1>
              <p className="text-xs text-slate-500">{test.roleTag ? `Department / Role: ${test.roleTag}` : "Technical & Aptitude Assessment"}</p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="text-sm font-bold text-slate-900">{test.title}</p>
            <p>Duration: {test.durationMinutes} min · Total Marks: {totalMarks} · Pass: {test.passingPercent}%</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-4 rounded-lg border bg-slate-50 p-3 text-xs">
          <div>Candidate Name: _______________________</div>
          <div>Date: _______________</div>
          <div>Phone / Email: ___________________</div>
        </div>

        {test.description && <p className="mt-3 text-xs text-slate-600">{test.description}</p>}

        <div className="mt-6 space-y-5">
          {test.questions.map((q, idx) => {
            const opts = q.type === "MCQ" ? (JSON.parse(q.optionsJson || "[]") as string[]) : [];
            return (
              <div key={q.id} className="space-y-2 border-b border-slate-200 pb-4 last:border-b-0">
                <div className="flex items-start justify-between gap-2 text-sm">
                  <p className="font-semibold">
                    Q{idx + 1}. {q.question}
                  </p>
                  <Badge variant="outline" className="shrink-0 text-[11px]">
                    {q.marks} {q.marks === 1 ? "Mark" : "Marks"}
                  </Badge>
                </div>
                {q.type === "FIELDS" ? (JSON.parse(q.optionsJson) as TestField[]).map((field) => (
                  <div key={field.id} className="ml-4 space-y-1 text-xs">
                    <p>{field.label}{field.required && " *"}</p>
                    {field.options?.length ? field.options.map((choice) => <span key={choice} className="mr-4">□ {choice}</span>) : <div className="h-8 border-b border-dashed" />}
                    {showKey && field.correctAnswer && <p>Answer key: {field.correctAnswer}</p>}
                  </div>
                )) : q.type === "MCQ" ? (
                  <div className="grid grid-cols-2 gap-1.5 pl-4 text-xs">
                    {opts.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-1.5">
                        <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-500" />
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="ml-4 mt-2 h-16 rounded border border-dashed border-slate-300" />
                )}
                {showKey && q.correctOption && (
                  <p className="pl-4 text-xs font-semibold text-emerald-700">Answer Key: {q.correctOption}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
