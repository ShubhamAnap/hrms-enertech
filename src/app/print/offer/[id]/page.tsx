"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiClient, OfferLetter, WorkspaceSetting } from "@/lib/client";
import { formatDate } from "@/components/shared";

export default function PrintOfferLetterPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const [offer, setOffer] = useState<OfferLetter | null>(null);
  const [company, setCompany] = useState<WorkspaceSetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .getOffer(id)
      .then((res) => {
        setOffer(res.offer);
        setCompany(res.company);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load offer letter"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Preparing Enertech Offer / Joining Letter…
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-red-600">
        {error || "Offer letter not found (please sign in as HR first)."}
      </div>
    );
  }

  let breakup: Record<string, string> = {};
  try {
    breakup = JSON.parse(offer.salaryBreakupJson || "{}");
  } catch {
    breakup = {};
  }
  const breakupEntries = Object.entries(breakup).filter(([, v]) => String(v).trim());

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="no-print mx-auto mb-4 flex max-w-3xl items-center justify-between">
        <p className="text-sm text-muted-foreground">Enertech Offer & Joining Letter</p>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" /> Print / Save as PDF
        </Button>
      </div>

      <div className="print-sheet mx-auto max-w-3xl rounded-xl border bg-white p-10 shadow-sm text-slate-900">
        {/* Letterhead */}
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt="EnerTech" className="h-14 w-auto max-w-[220px] object-contain" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{company?.companyName || "Enertech"}</h1>
              <p className="text-xs text-slate-600">{company?.address || "Pune, Maharashtra, India"}</p>
              <p className="text-xs text-slate-500">
                {company?.website || "enertechups.com"} · {company?.hrEmail || "hr@enertechups.com"}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p className="font-semibold uppercase tracking-wider text-slate-700">Offer & Joining Letter</p>
            <p>Date: {formatDate(offer.createdAt)}</p>
            <p>Ref: ET/HR/{offer.id.slice(-6).toUpperCase()}</p>
          </div>
        </div>

        {/* Recipient */}
        <div className="mt-6 text-sm leading-relaxed">
          <p className="font-semibold">To,</p>
          <p className="font-semibold text-base">{offer.candidate?.name}</p>
          {offer.candidate?.address && <p className="text-slate-600">{offer.candidate.address}</p>}
          {offer.candidate?.email && <p className="text-slate-600">{offer.candidate.email}</p>}
          {offer.candidate?.phone && <p className="text-slate-600">{offer.candidate.phone}</p>}
        </div>

        <p className="mt-5 text-sm font-semibold underline underline-offset-4">
          Subject: Offer of Appointment — {offer.designation}
        </p>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-800">
          <p>Dear {offer.candidate?.name},</p>
          <p>
            With reference to your application and subsequent interviews with us, we are pleased to offer you the
            position of <span className="font-semibold">{offer.designation}</span>
            {offer.department ? ` in the ${offer.department} department` : ""} at{" "}
            <span className="font-semibold">{company?.companyName || "Enertech"}</span>.
          </p>

          <div className="my-4 grid grid-cols-2 gap-3 rounded-lg border bg-slate-50 p-4 text-sm">
            <div>
              <span className="text-xs text-slate-500">Designation</span>
              <p className="font-semibold">{offer.designation}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Date of Joining</span>
              <p className="font-semibold">{formatDate(offer.joiningDate)}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Work Location</span>
              <p className="font-semibold">{offer.workLocation || "Enertech Office / Plant"}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Reporting Manager</span>
              <p className="font-semibold">{offer.reportingManager || "Department Head"}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Total Compensation (CTC)</span>
              <p className="font-semibold">{offer.ctc || "As discussed"}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Probation Period</span>
              <p className="font-semibold">{offer.probationMonths} Months</p>
            </div>
          </div>

          {breakupEntries.length > 0 && (
            <div className="my-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">Compensation Breakup</p>
              <table className="w-full border text-sm">
                <tbody>
                  {breakupEntries.map(([k, v]) => (
                    <tr key={k} className="border-b">
                      <td className="px-3 py-2 font-medium">{k}</td>
                      <td className="px-3 py-2 text-right">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p>
            Your appointment is subject to verification of your educational certificates, prior employment documents,
            and standard company policies. Please carry original documents and 2 passport-size photographs on your date
            of joining.
          </p>

          {offer.customTerms && (
            <div className="rounded-lg border p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
              {offer.customTerms}
            </div>
          )}

          {offer.acceptanceDeadline && (
            <p>
              Kindly confirm your acceptance of this offer on or before{" "}
              <span className="font-semibold">{formatDate(offer.acceptanceDeadline)}</span>.
            </p>
          )}
        </div>

        <div className="mt-10 flex items-end justify-between border-t pt-6 text-sm">
          <div>
            <p className="font-semibold">For {company?.companyName || "Enertech"}</p>
            <div className="mt-10">
              <p className="font-semibold">{company?.signatoryName || "HR Department"}</p>
              <p className="text-xs text-slate-500">{company?.signatoryTitle || "Head - Human Resources"}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold">Candidate Acceptance</p>
            <div className="mt-10 border-t border-slate-400 pt-1 text-xs text-slate-500">
              Signature & Date ({offer.candidate?.name})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
