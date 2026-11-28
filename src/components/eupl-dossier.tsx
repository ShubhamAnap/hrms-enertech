"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { computeOfficeRoundTotal, EuplFormData, EuplOfficeRound } from "@/lib/eupl-form";

function Cell({ label, value }: { label: string; value?: string }) {
  return (
    <div className="border-b border-r border-slate-300 px-2.5 py-1.5 text-xs last:border-r-0">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 font-medium text-slate-900 whitespace-pre-line">{value || "—"}</p>
    </div>
  );
}

const ABOUT_FIELDS: [string, keyof EuplFormData["aboutYou"]][] = [
  ["Strengths", "strengths"],
  ["Weaknesses", "weaknesses"],
  ["Hobbies & Interests", "hobbies"],
  ["Ideal Person", "idealPerson"],
  ["Favourite Leader", "favouriteLeader"],
  ["Dream", "dream"],
  ["Favourite Movie", "favouriteMovie"],
  ["Favourite Colour", "favouriteColour"],
  ["Major Challenges in Previous Job", "previousJobChallenges"],
  ["Success / Accomplishments in Previous Job", "previousJobSuccess"],
  ["Failure / Mistakes in Previous Job", "previousJobFailure"],
  ["What did you Like about previous/current job?", "previousJobLikes"],
  ["What did you Dislike about previous/current job?", "previousJobDislikes"],
  ["What Motivates you (Money, Career, Exposure)", "motivation"],
  ["Why should we hire you?", "whyHireYou"],
  ["Plan for next five years", "fiveYearPlan"],
  ["Job Vacancy information received from", "vacancySource"],
  ["Signature & Date", "signatureAndDate"],
];

export function EuplDossierView({
  data,
  printMode = false,
  onSaveOfficeUse,
}: {
  data: EuplFormData;
  printMode?: boolean;
  onSaveOfficeUse?: (updated: EuplFormData) => Promise<void>;
}) {
  const [rounds, setRounds] = useState<EuplOfficeRound[]>(data.officeUse);
  const [savingEval, setSavingEval] = useState(false);

  function updateRound(idx: number, key: keyof EuplOfficeRound, val: string) {
    setRounds((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  }

  async function saveEvaluation() {
    if (!onSaveOfficeUse) return;
    setSavingEval(true);
    try {
      await onSaveOfficeUse({ ...data, officeUse: rounds });
    } finally {
      setSavingEval(false);
    }
  }

  return (
    <div className="space-y-4 text-slate-900">
      {/* Document Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-[#0A2463] bg-[#0A2463]/5 px-3 py-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0A2463]">
            Candidate Information Form
          </p>
          <p className="text-[11px] text-slate-600">{data.docNo || "EUPL/HR/FR/01 · Rev-02"}</p>
        </div>
        {data.personal.salaryExpectations && (
          <div className="text-right text-xs">
            <span className="font-semibold text-slate-600">Salary Expected: </span>
            <span className="font-bold text-[#0A2463]">{data.personal.salaryExpectations}</span>
            {data.personal.salaryNegotiable && (
              <Badge variant="outline" className="ml-1.5 bg-white text-[10px]">
                {data.personal.salaryNegotiable}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* 1. Personal & Contact Details + Photo */}
      <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
        <div className="flex items-stretch">
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3">
            <Cell label="Name of the Applicant" value={data.personal.name} />
            <Cell label="Position Applied For" value={data.personal.position} />
            <Cell label="Date of Joining" value={data.personal.dateOfJoining} />
            <Cell label="Date of Birth / Age" value={[data.personal.dob, data.personal.age ? `Age ${data.personal.age}` : ""].filter(Boolean).join(" · ")} />
            <Cell label="Contact No. 1 / Tel. 1" value={[data.personal.contact1, data.personal.tel1].filter(Boolean).join(" / ")} />
            <Cell label="Contact No. 2 / Tel. 2" value={[data.personal.contact2, data.personal.tel2].filter(Boolean).join(" / ")} />
            <Cell label="E-mail" value={data.personal.email} />
            <Cell label="Own Vehicle & License" value={[data.personal.ownVehicle ? `Own Vehicle: ${data.personal.ownVehicle}` : "", data.personal.drivingLicenseNo ? `DL: ${data.personal.drivingLicenseNo}` : ""].filter(Boolean).join(" · ")} />
            <Cell label="Blood Group" value={data.personal.bloodGroup} />
          </div>
          <div className="w-24 sm:w-28 shrink-0 border-l border-slate-300 flex flex-col items-center justify-center bg-slate-50 p-2 text-center">
            {data.personal.photoKey ? (
              <img
                src={`/api/resumes?key=${encodeURIComponent(data.personal.photoKey)}`}
                alt="Candidate Photo"
                className="h-24 w-20 rounded object-cover border"
              />
            ) : (
              <span className="text-[10px] font-semibold uppercase text-slate-400">Photo</span>
            )}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 border-t border-slate-300">
          <Cell label="Address 1 (Permanent)" value={data.personal.permanentAddress} />
          <Cell label="Address 2 (Temporary)" value={data.personal.temporaryAddress} />
        </div>
      </div>

      {/* 2. Academic Details */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A2463]">Academic Details</h3>
        <div className="overflow-x-auto rounded-lg border border-slate-300">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-left text-[10px] uppercase text-slate-600">
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Degree</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Course / Degree</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Specialisation</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Year</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">University / Board</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">School / College</th>
                <th className="border-b border-slate-300 px-2.5 py-1.5 text-right">% Secured</th>
              </tr>
            </thead>
            <tbody>
              {data.academics.map((a) => (
                <tr key={a.level} className="border-b border-slate-200 last:border-b-0">
                  <td className="border-r border-slate-200 px-2.5 py-1.5 font-semibold">{a.level}</td>
                  <td className="border-r border-slate-200 px-2.5 py-1.5">{a.course || "—"}</td>
                  <td className="border-r border-slate-200 px-2.5 py-1.5">{a.specialization || "—"}</td>
                  <td className="border-r border-slate-200 px-2.5 py-1.5">{a.yearOfPassing || "—"}</td>
                  <td className="border-r border-slate-200 px-2.5 py-1.5">{a.boardUniversity || "—"}</td>
                  <td className="border-r border-slate-200 px-2.5 py-1.5">{a.schoolCollege || "—"}</td>
                  <td className="px-2.5 py-1.5 text-right tabular-nums">{a.percentage || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Professional Experience */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A2463]">Professional Experience</h3>
        <div className="overflow-x-auto rounded-lg border border-slate-300">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-left text-[10px] uppercase text-slate-600">
                <th className="border-b border-r border-slate-300 px-2 py-1.5">Organisation</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">From – To</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">Total Exp</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">CTC / Salary</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">Designation</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">Roles &amp; Responsibilities</th>
                <th className="border-b border-r border-slate-300 px-2 py-1.5">Reason for Leaving</th>
                <th className="border-b border-slate-300 px-2 py-1.5">Employer Contact</th>
              </tr>
            </thead>
            <tbody>
              {data.experience.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-2 text-center text-slate-400">
                    No prior experience rows provided
                  </td>
                </tr>
              ) : (
                data.experience.map((e, idx) => (
                  <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                    <td className="border-r border-slate-200 px-2 py-1.5 font-medium">{e.organization || "—"}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 whitespace-nowrap">
                      {[e.from, e.to].filter(Boolean).join(" – ") || "—"}
                    </td>
                    <td className="border-r border-slate-200 px-2 py-1.5">{e.totalExp || "—"}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5">{e.currentCtc || "—"}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5">{e.designation || "—"}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 whitespace-pre-line">{e.rolesResponsibilities || "—"}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5">{e.reasonForLeaving || "—"}</td>
                    <td className="px-2 py-1.5">{e.employerContact || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Family Details */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A2463]">Family Details</h3>
          {data.family.maritalStatus && (
            <Badge variant="outline" className="text-[11px] bg-white">
              Marital Status: {data.family.maritalStatus}
            </Badge>
          )}
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-300">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-left text-[10px] uppercase text-slate-600">
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Name</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Relationship</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Age</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Occupation</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Organisation Name</th>
                <th className="border-b border-r border-slate-300 px-2.5 py-1.5">Dependent?</th>
                <th className="border-b border-slate-300 px-2.5 py-1.5">Contact No.</th>
              </tr>
            </thead>
            <tbody>
              {data.family.members.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-2 text-center text-slate-400">
                    No family rows provided
                  </td>
                </tr>
              ) : (
                data.family.members.map((m, idx) => (
                  <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                    <td className="border-r border-slate-200 px-2.5 py-1.5 font-medium">{m.name || "—"}</td>
                    <td className="border-r border-slate-200 px-2.5 py-1.5">{m.relationship || "—"}</td>
                    <td className="border-r border-slate-200 px-2.5 py-1.5">{m.age || "—"}</td>
                    <td className="border-r border-slate-200 px-2.5 py-1.5">{m.occupation || "—"}</td>
                    <td className="border-r border-slate-200 px-2.5 py-1.5">{m.organization || "—"}</td>
                    <td className="border-r border-slate-200 px-2.5 py-1.5">{m.dependent || "—"}</td>
                    <td className="px-2.5 py-1.5">{m.contactNo || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. About You */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A2463]">About You</h3>
        <div className="overflow-hidden rounded-lg border border-slate-300">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {ABOUT_FIELDS.map(([label, key]) => (
                <tr key={key} className="border-b border-slate-200 last:border-b-0">
                  <td className="w-2/5 border-r border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700 align-top">
                    {label}
                  </td>
                  <td className="px-2.5 py-1.5 whitespace-pre-line align-top">{data.aboutYou[key] || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. FOR OFFICE USE ONLY — Round 1–4 Evaluation Matrix */}
      <div className="space-y-2 rounded-lg border-2 border-slate-800 p-3 bg-slate-50/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              *** For Office Use Only *** — Interview Evaluation Matrix (10 Points Each · Max 80)
            </h3>
            <p className="text-[10px] text-slate-500">
              PRESENTN · CONFIDCE · COMMUN · TRUST · ATTITUDE · TCH KNW · FT 4 EUPL · COSISTNC
            </p>
          </div>
          {!printMode && onSaveOfficeUse && (
            <Button type="button" size="sm" onClick={saveEvaluation} disabled={savingEval}>
              {savingEval ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
              Save Evaluation
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 bg-white text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-center font-semibold uppercase text-slate-700">
                <th className="border border-slate-300 px-1.5 py-1">RD</th>
                <th className="border border-slate-300 px-1.5 py-1">Date</th>
                <th className="border border-slate-300 px-1.5 py-1">Time</th>
                <th className="border border-slate-300 px-1.5 py-1">PRESENTN</th>
                <th className="border border-slate-300 px-1.5 py-1">CONFIDCE</th>
                <th className="border border-slate-300 px-1.5 py-1">COMMUN</th>
                <th className="border border-slate-300 px-1.5 py-1">TRUST</th>
                <th className="border border-slate-300 px-1.5 py-1">ATTITUDE</th>
                <th className="border border-slate-300 px-1.5 py-1">TCH KNW</th>
                <th className="border border-slate-300 px-1.5 py-1">FT 4 EUPL</th>
                <th className="border border-slate-300 px-1.5 py-1">COSISTNC</th>
                <th className="border border-slate-300 px-1.5 py-1">TOTAL</th>
                <th className="border border-slate-300 px-1.5 py-1">Remark</th>
              </tr>
            </thead>
            <tbody>
              {rounds.map((r, idx) => {
                const total = computeOfficeRoundTotal(r);
                const scoreKeys: (keyof EuplOfficeRound)[] = [
                  "presentn",
                  "confidence",
                  "commun",
                  "trust",
                  "attitude",
                  "tchKnw",
                  "ft4Eupl",
                  "consistency",
                ];
                return (
                  <tr key={r.round}>
                    <td className="border border-slate-300 px-1.5 py-1 text-center font-bold">{r.round}</td>
                    {printMode || !onSaveOfficeUse ? (
                      <>
                        <td className="border border-slate-300 px-1.5 py-1 text-center">{r.date || ""}</td>
                        <td className="border border-slate-300 px-1.5 py-1 text-center">{r.time || ""}</td>
                        {scoreKeys.map((k) => (
                          <td key={k} className="border border-slate-300 px-1.5 py-1 text-center tabular-nums">
                            {r[k] || ""}
                          </td>
                        ))}
                        <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">
                          {total > 0 ? total : ""}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1">{r.remark || ""}</td>
                      </>
                    ) : (
                      <>
                        <td className="border border-slate-300 p-1">
                          <Input
                            className="h-7 w-24 px-1.5 text-[11px]"
                            placeholder="DD/MM/YY"
                            value={r.date}
                            onChange={(e) => updateRound(idx, "date", e.target.value)}
                          />
                        </td>
                        <td className="border border-slate-300 p-1">
                          <Input
                            className="h-7 w-16 px-1.5 text-[11px]"
                            placeholder="Time"
                            value={r.time}
                            onChange={(e) => updateRound(idx, "time", e.target.value)}
                          />
                        </td>
                        {scoreKeys.map((k) => (
                          <td key={k} className="border border-slate-300 p-1">
                            <Input
                              type="number"
                              min={0}
                              max={10}
                              step="0.5"
                              className="h-7 w-12 px-1 text-center text-[11px]"
                              value={r[k]}
                              onChange={(e) => updateRound(idx, k, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="border border-slate-300 px-2 py-1 text-center font-bold tabular-nums text-[#0A2463]">
                          {total}
                        </td>
                        <td className="border border-slate-300 p-1">
                          <Input
                            className="h-7 w-28 px-1.5 text-[11px]"
                            placeholder="Remark"
                            value={r.remark}
                            onChange={(e) => updateRound(idx, "remark", e.target.value)}
                          />
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
