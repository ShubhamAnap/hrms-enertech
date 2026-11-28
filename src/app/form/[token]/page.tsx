"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { emptyEuplFormData, EuplFormData, normalizeEuplFormData } from "@/lib/eupl-form";

const ABOUT_QUESTIONS: [string, keyof EuplFormData["aboutYou"]][] = [
  ["Strengths", "strengths"],
  ["Weaknesses", "weaknesses"],
  ["Hobbies & Interests", "hobbies"],
  ["Ideal Person", "idealPerson"],
  ["Favourite Leader", "favouriteLeader"],
  ["Dream", "dream"],
  ["Favourite Movie", "favouriteMovie"],
  ["Favourite Colour", "favouriteColour"],
  ["Major Challenges Faced in Previous Job", "previousJobChallenges"],
  ["Success / Accomplishments in Previous Job", "previousJobSuccess"],
  ["Failure / Mistakes in Previous Job", "previousJobFailure"],
  ["What did you Like about previous/current job?", "previousJobLikes"],
  ["What did you Dislike about previous/current job?", "previousJobDislikes"],
  ["What Motivates you to do a good job? (Money, Career, Exposure)", "motivation"],
  ["Why should we hire you?", "whyHireYou"],
  ["What is your plan for next five years?", "fiveYearPlan"],
  ["Job Vacancy information received from", "vacancySource"],
  ["Signature & Date", "signatureAndDate"],
];

export default function PublicCandidateFormPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [alreadyDone, setAlreadyDone] = useState(false);
  const [companyName, setCompanyName] = useState("Enertech");
  const [jobTitle, setJobTitle] = useState("");
  const [data, setData] = useState<EuplFormData>(() => emptyEuplFormData());
  const [resume, setResume] = useState<File | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/public/form/${token}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Invalid");
        return r.json();
      })
      .then((d) => {
        if (d.company?.companyName) setCompanyName(d.company.companyName);
        if (d.job?.title) setJobTitle(d.job.title);
        if (d.status === "Submitted") setAlreadyDone(true);
        const norm = normalizeEuplFormData(d.eupl);
        if (norm) setData(norm);
      })
      .catch(() => setInvalid(true))
      .finally(() => setLoading(false));
  }, [token]);

  function setPersonal<K extends keyof EuplFormData["personal"]>(k: K, val: EuplFormData["personal"][K]) {
    setData((prev) => ({ ...prev, personal: { ...prev.personal, [k]: val } }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!data.personal.name.trim()) {
      setError("Applicant full name is required");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("name", data.personal.name.trim());
      fd.append("structuredJson", JSON.stringify(data));
      if (resume) fd.append("resume", resume);
      if (photo) fd.append("photo", photo);
      const res = await fetch(`/api/public/form/${token}`, { method: "POST", body: fd });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Submit failed");
      setAlreadyDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit form");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Candidate Information Form…
      </div>
    );
  }

  if (invalid) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-bold">Form Link Invalid or Expired</h1>
        <p className="mt-2 text-sm text-muted-foreground">Please contact Enertech HR for a fresh link.</p>
      </div>
    );
  }

  if (alreadyDone) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sky-50/40 px-4">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
          <h1 className="text-xl font-bold">Candidate Information Submitted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Thank you! Your complete EUPL/HR/FR/01 form &amp; resume have been saved directly in {companyName} HR&apos;s system.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm border-t-4 border-t-[#0A2463]">
          <div className="flex items-center gap-3">
            <img src="/api/settings/logo" alt={companyName} className="h-12 w-auto max-w-[190px] object-contain" />
            <div>
              <h1 className="text-lg font-bold text-[#0A2463]">{companyName} — Candidate Information Form</h1>
              <p className="text-xs text-muted-foreground">
                {jobTitle ? `Position: ${jobTitle} · ` : ""}
                {data.docNo}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Personal & Contact Details */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A2463] border-b pb-2">
              1. Applicant Personal &amp; Contact Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label>Name of the Applicant *</Label>
                <Input required value={data.personal.name} onChange={(e) => setPersonal("name", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Position Applied For</Label>
                <Input value={data.personal.position} onChange={(e) => setPersonal("position", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Expected Date of Joining</Label>
                <Input value={data.personal.dateOfJoining} onChange={(e) => setPersonal("dateOfJoining", e.target.value)} placeholder="DD/MM/YYYY or Notice Period" />
              </div>
              <div className="space-y-1">
                <Label>Date of Birth</Label>
                <Input type="date" value={data.personal.dob} onChange={(e) => setPersonal("dob", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Age</Label>
                <Input value={data.personal.age} onChange={(e) => setPersonal("age", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Contact No. 1 *</Label>
                <Input required value={data.personal.contact1} onChange={(e) => setPersonal("contact1", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Tel. No. 1</Label>
                <Input value={data.personal.tel1} onChange={(e) => setPersonal("tel1", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>E-mail *</Label>
                <Input type="email" value={data.personal.email} onChange={(e) => setPersonal("email", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Contact No. 2</Label>
                <Input value={data.personal.contact2} onChange={(e) => setPersonal("contact2", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Tel. No. 2</Label>
                <Input value={data.personal.tel2} onChange={(e) => setPersonal("tel2", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Blood Group</Label>
                <Input value={data.personal.bloodGroup} onChange={(e) => setPersonal("bloodGroup", e.target.value)} placeholder="e.g. O+" />
              </div>
              <div className="space-y-1">
                <Label>Own Vehicle?</Label>
                <Select value={data.personal.ownVehicle || "NONE"} onValueChange={(v) => setPersonal("ownVehicle", v === "NONE" ? "" : (v as "Yes" | "No"))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Select</SelectItem>
                    <SelectItem value="Yes">Yes</SelectItem>
                    <SelectItem value="No">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Driving License No.</Label>
                <Input value={data.personal.drivingLicenseNo} onChange={(e) => setPersonal("drivingLicenseNo", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Salary Expectations</Label>
                <Input value={data.personal.salaryExpectations} onChange={(e) => setPersonal("salaryExpectations", e.target.value)} placeholder="e.g. 6.5 LPA" />
              </div>
              <div className="space-y-1">
                <Label>Salary Negotiable?</Label>
                <Select value={data.personal.salaryNegotiable || "NONE"} onValueChange={(v) => setPersonal("salaryNegotiable", v === "NONE" ? "" : (v as "Negotiable" | "Not-negotiable"))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Select</SelectItem>
                    <SelectItem value="Negotiable">Negotiable</SelectItem>
                    <SelectItem value="Not-negotiable">Not-negotiable</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-3">
                <Label>Address 1 (Permanent)</Label>
                <Textarea rows={2} value={data.personal.permanentAddress} onChange={(e) => setPersonal("permanentAddress", e.target.value)} />
              </div>
              <div className="space-y-1 sm:col-span-3">
                <Label>Address 2 (Temporary / Current)</Label>
                <Textarea rows={2} value={data.personal.temporaryAddress} onChange={(e) => setPersonal("temporaryAddress", e.target.value)} />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label>Passport Photo (Optional)</Label>
                <Input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Upload / Update Resume (PDF / DOCX)</Label>
                <div className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5">
                  <Upload className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setResume(e.target.files?.[0] || null)} className="border-0 p-0 shadow-none" />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Academic Details */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A2463] border-b pb-2">
              2. Academic Details
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="border px-2 py-1.5">Degree</th>
                    <th className="border px-2 py-1.5">Course Name</th>
                    <th className="border px-2 py-1.5">Specialisation</th>
                    <th className="border px-2 py-1.5">Year</th>
                    <th className="border px-2 py-1.5">University / Board</th>
                    <th className="border px-2 py-1.5">School / College</th>
                    <th className="border px-2 py-1.5">% Secured</th>
                  </tr>
                </thead>
                <tbody>
                  {data.academics.map((row, idx) => (
                    <tr key={row.level}>
                      <td className="border px-2 py-1 font-semibold whitespace-nowrap">{row.level}</td>
                      {(["course", "specialization", "yearOfPassing", "boardUniversity", "schoolCollege", "percentage"] as const).map((field) => (
                        <td key={field} className="border p-1">
                          <Input
                            className="h-7 min-w-[90px] px-1.5 text-xs"
                            value={row[field]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setData((prev) => ({
                                ...prev,
                                academics: prev.academics.map((a, i) => (i === idx ? { ...a, [field]: val } : a)),
                              }));
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Professional Experience */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A2463]">3. Professional Experience</h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    experience: [
                      ...prev.experience,
                      { organization: "", from: "", to: "", totalExp: "", currentCtc: "", designation: "", rolesResponsibilities: "", reasonForLeaving: "", employerContact: "" },
                    ],
                  }))
                }
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Row
              </Button>
            </div>
            {data.experience.map((exp, idx) => (
              <div key={idx} className="rounded-xl border bg-slate-50/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Organisation #{idx + 1}</span>
                  {data.experience.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6"
                      onClick={() => setData((p) => ({ ...p, experience: p.experience.filter((_, i) => i !== idx) }))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Input placeholder="Organisation Name" value={exp.organization} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, organization: e.target.value } : r) }))} />
                  <Input placeholder="From (MM/YY)" value={exp.from} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, from: e.target.value } : r) }))} />
                  <Input placeholder="To (MM/YY)" value={exp.to} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, to: e.target.value } : r) }))} />
                  <Input placeholder="Total Exp (YY/MM)" value={exp.totalExp} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, totalExp: e.target.value } : r) }))} />
                  <Input placeholder="Designation" value={exp.designation} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, designation: e.target.value } : r) }))} />
                  <Input placeholder="CTC / Salary" value={exp.currentCtc} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, currentCtc: e.target.value } : r) }))} />
                  <Input placeholder="Reason for Leaving" value={exp.reasonForLeaving} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, reasonForLeaving: e.target.value } : r) }))} />
                  <Input placeholder="Employer Contact" value={exp.employerContact} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, employerContact: e.target.value } : r) }))} />
                  <Textarea rows={2} className="sm:col-span-4" placeholder="Roles & Responsibilities" value={exp.rolesResponsibilities} onChange={(e) => setData((p) => ({ ...p, experience: p.experience.map((r, i) => i === idx ? { ...r, rolesResponsibilities: e.target.value } : r) }))} />
                </div>
              </div>
            ))}
          </section>

          {/* 4. Family Details */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A2463]">4. Family Details</h2>
              <div className="flex items-center gap-2">
                <Select
                  value={data.family.maritalStatus || "NONE"}
                  onValueChange={(v) => setData((p) => ({ ...p, family: { ...p.family, maritalStatus: v === "NONE" ? "" : (v as "Married" | "Unmarried") } }))}
                >
                  <SelectTrigger className="h-8 w-36 text-xs"><SelectValue placeholder="Marital Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Marital Status</SelectItem>
                    <SelectItem value="Married">Married</SelectItem>
                    <SelectItem value="Unmarried">Unmarried</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setData((p) => ({
                      ...p,
                      family: { ...p.family, members: [...p.family.members, { name: "", relationship: "", age: "", occupation: "", organization: "", dependent: "", contactNo: "" }] },
                    }))
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Member
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="border px-2 py-1.5">Name</th>
                    <th className="border px-2 py-1.5">Relationship</th>
                    <th className="border px-2 py-1.5">Age</th>
                    <th className="border px-2 py-1.5">Occupation</th>
                    <th className="border px-2 py-1.5">Organisation</th>
                    <th className="border px-2 py-1.5">Dependent (Y/N)</th>
                    <th className="border px-2 py-1.5">Contact No.</th>
                    <th className="border px-2 py-1.5" />
                  </tr>
                </thead>
                <tbody>
                  {data.family.members.map((m, idx) => (
                    <tr key={idx}>
                      {(["name", "relationship", "age", "occupation", "organization", "dependent", "contactNo"] as const).map((field) => (
                        <td key={field} className="border p-1">
                          <Input
                            className="h-7 min-w-[85px] px-1.5 text-xs"
                            value={m[field]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setData((p) => ({
                                ...p,
                                family: {
                                  ...p.family,
                                  members: p.family.members.map((row, i) => (i === idx ? { ...row, [field]: val } : row)),
                                },
                              }));
                            }}
                          />
                        </td>
                      ))}
                      <td className="border p-1 text-center">
                        <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => setData((p) => ({ ...p, family: { ...p.family, members: p.family.members.filter((_, i) => i !== idx) } }))}>
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. About You */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0A2463] border-b pb-2">
              5. About You
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {ABOUT_QUESTIONS.map(([label, key]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{label}</Label>
                  <Input
                    value={data.aboutYou[key]}
                    onChange={(e) => setData((p) => ({ ...p, aboutYou: { ...p.aboutYou, [key]: e.target.value } }))}
                  />
                </div>
              ))}
            </div>
          </section>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Candidate Information Form
          </Button>
        </form>
      </div>
    </div>
  );
}
