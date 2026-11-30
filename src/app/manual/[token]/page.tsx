"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { BookOpenCheck, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ManualMeta = {
  alreadyAccepted: boolean;
  acceptedAt?: string | null;
  enteredEmail?: string;
  stageAtSend?: string;
  candidate?: { id: string; name: string; email: string; appliedPosition?: string };
  company?: { companyName: string; website: string; hrManualName?: string };
};

export default function PublicHrManualPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";

  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [meta, setMeta] = useState<ManualMeta | null>(null);

  const [emailInput, setEmailInput] = useState("");
  const [started, setStarted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<{ numPages: number; getPage: (n: number) => Promise<unknown> } | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [maxPageReached, setMaxPageReached] = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/public/manual/${token}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Invalid link");
        return data as ManualMeta;
      })
      .then((d) => {
        setMeta(d);
        if (d.candidate?.email) setEmailInput(d.candidate.email);
      })
      .catch((err) => setInvalid(err instanceof Error ? err.message : "Invalid or expired link"))
      .finally(() => setLoading(false));
  }, [token]);

  const renderPage = useCallback(async (pageNum: number) => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    const page = (await doc.getPage(pageNum)) as {
      getViewport: (opts: { scale: number }) => { width: number; height: number };
      render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
    };
    const baseViewport = page.getViewport({ scale: 1 });
    const containerWidth = canvas.parentElement?.clientWidth || 760;
    const scale = Math.min(2, Math.max(0.8, (containerWidth - 24) / baseViewport.width));
    const viewport = page.getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport }).promise;
  }, []);

  async function handleStartReading(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const cleaned = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setSubmitError("Please enter a valid Enertech or personal email address.");
      return;
    }
    setStarted(true);
    setPdfLoading(true);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const res = await fetch(`/api/settings/manual?token=${encodeURIComponent(token)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not load HR Policy Manual PDF");
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      const loadedDoc = await pdfjs.getDocument({ data: bytes }).promise;
      pdfDocRef.current = loadedDoc as unknown as { numPages: number; getPage: (n: number) => Promise<unknown> };
      setTotalPages(loadedDoc.numPages);
      setCurrentPage(1);
      setMaxPageReached(1);
      setTimeout(() => {
        renderPage(1);
      }, 50);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not load HR Manual PDF");
      setStarted(false);
    } finally {
      setPdfLoading(false);
    }
  }

  async function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    setCurrentPage(nextPage);
    setMaxPageReached((prev) => Math.max(prev, nextPage));
    await renderPage(nextPage);
  }

  async function handleAgreeAndSubmit(e: FormEvent) {
    e.preventDefault();
    if (maxPageReached < totalPages) {
      setSubmitError(`Please read through to page ${totalPages} first.`);
      return;
    }
    if (!agreed) {
      setSubmitError("Please tick 'I Agree' before submitting.");
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/manual/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enteredEmail: emailInput.trim(),
          totalPages,
          lastPageViewed: maxPageReached,
          agreed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");
      setMeta((prev) =>
        prev
          ? { ...prev, alreadyAccepted: true, acceptedAt: data.acceptedAt, enteredEmail: data.enteredEmail }
          : { alreadyAccepted: true, acceptedAt: data.acceptedAt, enteredEmail: data.enteredEmail }
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit acknowledgement");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Enertech HR Policy Manual…
      </div>
    );
  }

  if (invalid || !meta) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-bold">HR Manual Link Invalid or Expired</h1>
        <p className="mt-2 text-sm text-muted-foreground">{invalid || "Please contact Enertech HR for assistance."}</p>
      </div>
    );
  }

  if (meta.alreadyAccepted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm space-y-3">
          <img src="/api/settings/logo" alt="EnerTech" className="mx-auto h-12 w-auto object-contain" />
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="text-xl font-bold text-[#0A2463]">HR Policy Manual Acknowledged</h1>
          <p className="text-sm text-muted-foreground">
            Thank you{meta.candidate?.name ? `, ${meta.candidate.name}` : ""}. Your single-use acknowledgement has been recorded
            {meta.enteredEmail ? ` for ${meta.enteredEmail}` : ""}.
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
            <Lock className="h-3.5 w-3.5" /> This single-use link is now completed and closed.
          </div>
        </div>
      </div>
    );
  }

  const reachedEnd = maxPageReached >= totalPages;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm border-t-4 border-t-[#0A2463]">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt="EnerTech" className="h-11 w-auto max-w-[180px] object-contain" />
            <div>
              <h1 className="text-lg font-bold text-[#0A2463]">
                {meta.company?.companyName || "Enertech"} — HR Policy Manual
              </h1>
              <p className="text-xs text-muted-foreground">
                Candidate: {meta.candidate?.name} {meta.stageAtSend ? `· Stage: ${meta.stageAtSend}` : ""}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs">
            Single-Use Document Link
          </Badge>
        </div>

        {!started ? (
          <form onSubmit={handleStartReading} className="mx-auto max-w-lg rounded-2xl border bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-[#0A2463]">
              <BookOpenCheck className="h-5 w-5" />
              <h2 className="font-semibold">Verify Your Email to Begin Reading</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter your Enertech email (or registered candidate email) to open the HR Policy Manual. Once you read through to the last page, you can click <strong>I Agree</strong> and submit.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="manual-email">Email Address *</Label>
              <Input
                id="manual-email"
                type="email"
                required
                placeholder="name@enertechups.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
              />
            </div>
            {submitError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{submitError}</p>
            )}
            <Button type="submit" className="w-full" size="lg">
              Start Reading HR Manual
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Page Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-4 py-3 shadow-sm">
              <div className="text-xs text-muted-foreground">
                Reading as <span className="font-semibold text-foreground">{emailInput}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={currentPage <= 1 || pdfLoading} onClick={() => goToPage(currentPage - 1)}>
                  <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                </Button>
                <span className="min-w-24 text-center text-xs font-semibold">
                  Page {currentPage} of {totalPages}
                </span>
                <Button type="button" size="sm" variant={currentPage < totalPages ? "default" : "outline"} disabled={currentPage >= totalPages || pdfLoading} onClick={() => goToPage(currentPage + 1)}>
                  Next <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* PDF Canvas */}
            <div className="flex min-h-[420px] items-center justify-center rounded-2xl border bg-white p-3 shadow-sm overflow-x-auto">
              {pdfLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-20">
                  <Loader2 className="h-5 w-5 animate-spin" /> Rendering HR Manual pages…
                </div>
              ) : (
                <canvas ref={canvasRef} className="max-w-full rounded border shadow-xs" />
              )}
            </div>

            {/* Agreement & Submit Box (Unlocked ONLY on reaching last page) */}
            <form onSubmit={handleAgreeAndSubmit} className="rounded-2xl border bg-white p-5 shadow-sm space-y-4">
              {!reachedEnd ? (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Please read through to the last page (<strong>Page {totalPages}</strong>) using Next to unlock the agreement checkbox.
                  </span>
                </div>
              ) : (
                <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded"
                  />
                  <span>
                    I confirm that I have read the entire <strong>{meta.company?.companyName || "Enertech"} HR Policy Manual</strong> ({totalPages} pages) and I agree to abide by all company policies.
                  </span>
                </label>
              )}

              {submitError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{submitError}</p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={!reachedEnd || !agreed || submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                I Agree &amp; Submit Acknowledgement
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
