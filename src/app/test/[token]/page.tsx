"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { displayCompanyName } from "@/lib/constants";

type TestPayload = {
  id: string;
  token: string;
  title: string;
  purpose: "INFO_FORM" | "APTITUDE_TEST";
  showScore: boolean;
  mode: "EMAIL" | "WALKIN";
  status: string;
  deadlineAt: string | null;
  durationMinutes: number;
  description: string;
  candidate: { id: string; name: string; email: string };
  job: { id: string; title: string; department?: string } | null;
  company: { companyName: string; website: string } | null;
  questions: {
    id: string;
    orderIndex: number;
    question: string;
    type: string;
    options: string[] | {id:string;label:string;type:string;required:boolean;options:string[]}[];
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
  const autoSubmitted = useRef(false);
  const [readingFiles, setReadingFiles] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | Record<string,string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    score: number;
    maxScore: number;
    percentage: number;
    showScore: boolean;
    breakdown?: { question: string; isCorrect: boolean | null; marksAwarded: number; maxMarks: number }[];
  } | null>(null);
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
        setStarted(Boolean(d.deadlineAt));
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
      setSubmittedResult({
        score: data.score,
        maxScore: data.maxScore,
        percentage: data.percentage,
        showScore: data.showScore,
        breakdown: Array.isArray(data.breakdown) ? data.breakdown : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit test");
    } finally {
      setSubmitting(false);
    }
  }, [token, answers, submitting, submittedResult]);

  useEffect(() => {
    if (!started || !test?.deadlineAt || submittedResult || test?.status !== "Pending" || test?.purpose === "INFO_FORM") return;
    const deadline = Date.parse(test.deadlineAt);
    function tick() {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining && !autoSubmitted.current && !readingFiles) {
        autoSubmitted.current = true;
        void submitTest();
      }
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [started, submittedResult, test, submitTest, readingFiles]);

  async function start() {
    if (test?.purpose === "INFO_FORM") { setStarted(true); return; }
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/test/" + token, { method: "PATCH" });
      if (!res.ok) throw new Error("Could not start this assessment. Reload to check its status.");
      const { deadlineAt } = await res.json();
      setTest((current) => current && { ...current, deadlineAt });
      setStarted(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start assessment"); }
    finally { setSubmitting(false); }
  }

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

  const orgName = displayCompanyName(test.company?.companyName);

  if (test.status !== "Pending" || submittedResult) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sky-50/40 px-4 py-8">
        <div className="w-full max-w-lg rounded-2xl border bg-card p-8 text-center shadow-sm">
          <div className="mb-5 flex items-center justify-center gap-2.5 border-b pb-4">
            <img src="/api/settings/logo" alt="EnerTech" className="h-9 w-auto max-w-[160px] object-contain" />
            <span className="text-sm font-bold text-primary">{orgName}</span>
          </div>
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
          <h1 className="text-2xl font-bold">{test.purpose === "INFO_FORM" ? "Form Submitted" : "Assessment Submitted"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Thank you, <span className="font-medium text-foreground">{test.candidate.name}</span>. Your answers for{" "}
            <span className="font-medium text-foreground">{test.title}</span> have been sent automatically to{" "}
            {orgName} HR.
          </p>
          {submittedResult?.showScore && submittedResult.maxScore > 0 && (
            <div className="mt-5 space-y-3 text-left">
              <div className="rounded-xl border bg-muted/40 p-3 text-center text-sm">
                <p className="text-xs text-muted-foreground">Objective Auto-Score</p>
                <p className="text-lg font-bold">
                  {submittedResult.score} / {submittedResult.maxScore} ({submittedResult.percentage}%)
                </p>
                <p className="text-[11px] text-muted-foreground">Descriptive answers (if any) will be reviewed by HR/Technical panel.</p>
              </div>
              {submittedResult.breakdown && submittedResult.breakdown.length > 0 && (
                <div className="rounded-xl border bg-background divide-y text-xs">
                  {submittedResult.breakdown.map((row, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="min-w-0 truncate font-medium">
                        {i + 1}. {row.question}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium">
                        {row.isCorrect === true ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : row.isCorrect === false ? (
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                        ) : null}
                        {row.maxMarks > 0 ? `${row.marksAwarded}/${row.maxMarks}` : "Review"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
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
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {orgName}
              </p>
              <h1 className="text-xl font-bold">{test.title}</h1>
            </div>
          </div>

          <div className="rounded-xl border bg-muted/30 p-4 text-sm space-y-1.5">
            <p><span className="text-muted-foreground">Candidate:</span> <span className="font-medium">{test.candidate.name}</span></p>
            {test.job && <p><span className="text-muted-foreground">Role:</span> <span className="font-medium">{test.job.title}</span></p>}
            <p><span className="text-muted-foreground">Mode:</span> <Badge variant="outline">{test.mode === "WALKIN" ? "In-Office Walk-in" : "Online Email Link"}</Badge></p>
        {test.purpose !== "INFO_FORM" && <p><span className="text-muted-foreground">Duration:</span> <span className="font-medium">{test.durationMinutes} minutes</span> · {test.questions.length} questions</p>}
          </div>

          {test.description && <p className="text-sm text-muted-foreground">{test.description}</p>}

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>{test.purpose === "INFO_FORM" ? "Submit your answers when you are ready." : "The timer starts when you open the assessment. Your current answers are submitted when time expires."}</p>
          </div>

          {error && <p role="alert">{error}</p>}
          <Button size="lg" className="w-full" disabled={submitting} onClick={start}>
            {test.purpose === "INFO_FORM" ? "Open Form" : "Start Assessment"}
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
              <p className="truncate text-xs font-semibold text-primary">{orgName}</p>
              <p className="truncate text-sm font-bold">{test.title} <span className="font-normal text-muted-foreground">· {test.candidate.name}</span></p>
            </div>
          </div>
          {test.purpose !== "INFO_FORM" && <div className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-mono font-semibold ${secondsLeft < 120 ? "border-red-300 bg-red-50 text-red-700" : "bg-muted/40"}`}>
            <Clock className="h-4 w-4" />
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </div>}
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

            {q.type === "FIELDS" ? (
              <div className="space-y-4 pt-1">
                {(q.options as {id:string;label:string;type:string;required:boolean;options:string[]}[]).map((field) => {
                  const value = (answers[q.id] as Record<string,string> | undefined)?.[field.id] || "";
                  const update = (next: string) => setAnswers((previous) => ({...previous,[q.id]:{...(previous[q.id] as Record<string,string> || {}),[field.id]:next}}));
                  return <div key={field.id} className="space-y-2">
                    <label htmlFor={q.id + field.id} className="text-sm font-medium">{field.label}{field.required ? " *" : ""}</label>
                    {field.type === "LONG_TEXT" ? <Textarea id={q.id + field.id} required={field.required} rows={4} value={value} onChange={(e)=>update(e.target.value)} /> :
                    ["MCQ","DROPDOWN"].includes(field.type) ? <select id={q.id + field.id} required={field.required} className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={value} onChange={(e)=>update(e.target.value)}><option value="">Choose an option</option>{field.options.map((option)=><option key={option}>{option}</option>)}</select> :
                    field.type === "CHECKBOX" ? <div className="space-y-2">{field.options.map((option)=><label key={option} className="flex items-center gap-2 text-sm"><input type="checkbox" id={option === field.options[0] ? q.id + field.id : undefined} checked={value.split("\n").includes(option)} onChange={(e)=>update(e.target.checked?[...value.split("\n").filter(Boolean),option].join("\n"):value.split("\n").filter((item)=>item!==option).join("\n"))}/>{option}</label>)}</div> :
                    field.type === "FILE" || field.type === "IMAGE" ? <input id={q.id + field.id} required={field.required} type="file" accept={field.type === "IMAGE" ? "image/*" : undefined} className="file-input w-full" onChange={(e)=>{const file=e.target.files?.[0];update("");if(!file)return;if(file.size>10*1024*1024){e.target.value="";setError("Uploads must be smaller than 10 MB");return}setReadingFiles(n=>n+1);const reader=new FileReader();reader.onloadend=()=>setReadingFiles(n=>n-1);reader.onerror=()=>setError("Could not read file. Please choose it again.");reader.onload=()=>update(JSON.stringify({name:file.name,type:file.type,data:reader.result}));reader.readAsDataURL(file)}}/> :
                    <input id={q.id + field.id} required={field.required} className="w-full rounded-md border bg-background px-3 py-2 text-sm" type={field.type === "SHORT_TEXT" ? "text" : field.type === "EMAIL" ? "email" : field.type === "NUMBER" ? "number" : field.type.toLowerCase()} value={value} onChange={(e)=>update(e.target.value)}/>
                    }</div>
                })}
              </div>
            ) : q.type === "MCQ" ? (
              <div className="space-y-2 pt-1">
                {(q.options as string[]).map((opt) => {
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
                value={typeof answers[q.id] === "string" ? answers[q.id] as string : ""}
                onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
              />
            )}
          </div>
        ))}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={submitting || readingFiles > 0}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {test.purpose === "INFO_FORM" ? "Submit Form" : "Submit Assessment"}
        </Button>
      </form>
    </div>
  );
}
