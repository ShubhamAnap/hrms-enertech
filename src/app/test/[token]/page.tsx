"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type TestPayload = {
  id: string;
  token: string;
  title: string;
  mode: "EMAIL" | "WALKIN";
  status: string;
  durationMinutes: number;
  description: string;
  candidate: { id: string; name: string; email: string };
  job: { id: string; title: string; department?: string } | null;
  company: { companyName: string; website: string } | null;
  questions: {
    id: string;
    orderIndex: number;
    question: string;
    type: "MCQ" | "TEXT";
    options: string[];
    marks: number;
  }[];
};

export default function PublicAptitudeTestPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [test, setTest] = useState<TestPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [started, setStarted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{ score: number; maxScore: number; percentage: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/public/test/${token}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Invalid");
        return r.json();
      })
      .then((d: TestPayload) => {
        setTest(d);
        setSecondsLeft((d.durationMinutes || 30) * 60);
      })
      .catch(() => setInvalid(true))
      .finally(() => setLoading(false));
  }, [token]);

  const submitTest = useCallback(async () => {
    if (!token || submitting || submittedResult) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/test/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");
      setSubmittedResult({ score: data.score, maxScore: data.maxScore, percentage: data.percentage });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit test");
    } finally {
      setSubmitting(false);
    }
  }, [token, answers, submitting, submittedResult]);

  useEffect(() => {
    if (!started || submittedResult || test?.status !== "Pending") return;
    if (secondsLeft <= 0) {
      const t = setTimeout(() => {
        submitTest();
      }, 0);
      return () => clearTimeout(t);
    }
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [started, secondsLeft, submittedResult, test?.status, submitTest]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitTest();
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading assessment…
      </div>
    );
  }

  if (invalid || !test) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-bold">Assessment Link Invalid or Expired</h1>
        <p className="mt-2 text-sm text-muted-foreground">Please contact Enertech HR for assistance.</p>
      </div>
    );
  }

  if (test.status !== "Pending" || submittedResult) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sky-50/40 px-4">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
          <h1 className="text-2xl font-bold">Assessment Submitted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Thank you, <span className="font-medium text-foreground">{test.candidate.name}</span>. Your answers for{" "}
            <span className="font-medium text-foreground">{test.title}</span> have been sent automatically to{" "}
            {test.company?.companyName || "Enertech"} HR.
          </p>
          {submittedResult && (
            <div className="mt-4 rounded-xl border bg-muted/40 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Objective (MCQ) Auto-Score</p>
              <p className="text-lg font-bold">
                {submittedResult.score} / {submittedResult.maxScore} ({submittedResult.percentage}%)
              </p>
              <p className="text-[11px] text-muted-foreground">Descriptive answers will be reviewed by HR/Technical panel.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  if (!started) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-sky-50/60 via-background to-background px-4 py-10">
        <div className="w-full max-w-xl rounded-2xl border bg-card p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt="EnerTech" className="h-12 w-auto max-w-[190px] object-contain" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                {test.company?.companyName || "Enertech"} Assessment Portal
              </p>
              <h1 className="text-xl font-bold">{test.title}</h1>
            </div>
          </div>

          <div className="rounded-xl border bg-muted/30 p-4 text-sm space-y-1.5">
            <p><span className="text-muted-foreground">Candidate:</span> <span className="font-medium">{test.candidate.name}</span></p>
            {test.job && <p><span className="text-muted-foreground">Role:</span> <span className="font-medium">{test.job.title}</span></p>}
            <p><span className="text-muted-foreground">Mode:</span> <Badge variant="outline">{test.mode === "WALKIN" ? "In-Office Walk-in" : "Online Email Link"}</Badge></p>
            <p><span className="text-muted-foreground">Duration:</span> <span className="font-medium">{test.durationMinutes} minutes</span> · {test.questions.length} questions</p>
          </div>

          {test.description && <p className="text-sm text-muted-foreground">{test.description}</p>}

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>Once started, the countdown timer begins. When you submit (or if time expires), your answers are immediately recorded for Enertech HR review.</p>
          </div>

          <Button size="lg" className="w-full" onClick={() => setStarted(true)}>
            Start Assessment
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sky-50/30 pb-12">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/api/settings/logo" alt="EnerTech" className="h-8 w-auto max-w-[140px] shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{test.title}</p>
              <p className="truncate text-xs text-muted-foreground">{test.candidate.name}</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-mono font-semibold ${secondsLeft < 120 ? "border-red-300 bg-red-50 text-red-700" : "bg-muted/40"}`}>
            <Clock className="h-4 w-4" />
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="mx-auto mt-6 max-w-3xl space-y-5 px-4">
        {test.questions.map((q, idx) => (
          <div key={q.id} className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium leading-snug">
                <span className="mr-1.5 text-primary">Q{idx + 1}.</span>
                {q.question}
              </p>
              <Badge variant="outline" className="shrink-0 text-xs">
                {q.marks} {q.marks === 1 ? "mark" : "marks"}
              </Badge>
            </div>

            {q.type === "MCQ" ? (
              <div className="space-y-2 pt-1">
                {q.options.map((opt) => {
                  const checked = answers[q.id] === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${checked ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted/40"}`}
                    >
                      <input
                        type="radio"
                        name={`q_${q.id}`}
                        value={opt}
                        checked={checked}
                        onChange={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                        className="accent-primary"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <Textarea
                rows={4}
                placeholder="Write your detailed answer here…"
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
              />
            )}
          </div>
        ))}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit Assessment
        </Button>
      </form>
    </div>
  );
}
