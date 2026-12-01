// Enertech HR & Recruitment OS — Shared domain constants & types

export const APP_NAME = "Enertech HR OS";
export const APP_TAGLINE = "Recruitment & Talent Operating System";
export const APP_BY = "Enertech HR Department";
export const APP_COMPANY = "Enertech";
export const APP_FULL_COMPANY = "EnerTech UPS Pvt. Ltd.";
export const APP_WEBSITE = "enertechups.com";

export function displayCompanyName(name?: string | null): string {
  const trimmed = (name || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "enertech") return APP_FULL_COMPANY;
  return trimmed;
}
export const APP_WEBSITE_URL = "https://enertechups.com";
export const DEFAULT_HR_EMAIL = "hr@enertechups.com";
export const DEFAULT_RECRUITMENT_EMAIL = "recruitment@enertechups.com";
export const DEFAULT_WEBSITE_SENDER_EMAIL = "sales@enertechups.com";

/** Pipeline stages in canonical order. Rejected is a separate terminal status. */
export const STAGES = ["Applied", "Screening", "Aptitude Test", "Interview", "Selected", "Hired"] as const;
export const ALL_STAGES = [...STAGES, "Rejected"] as const;
export type Stage = (typeof ALL_STAGES)[number];

export const REJECTED_STAGE = "Rejected";

export const APPLICATION_STATUSES = ["Active", "Hired", "Rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const INTERVIEW_STATUSES = ["Scheduled", "Completed", "Cancelled"] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const JOB_STATUSES = ["Open", "Closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const APPROVAL_STATUSES = ["Pending", "Approved", "Rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const FORM_STEP_STATUSES = ["Pending", "Link ready", "Approved & Sent", "Submitted"] as const;
export type FormStepStatus = (typeof FORM_STEP_STATUSES)[number];

export const CANDIDATE_SOURCES = ["Website Email", "Gmail", "GoogleForm", "Walk-in", "Manual"] as const;
export type CandidateSource = (typeof CANDIDATE_SOURCES)[number];

export function statusForStage(stage: string): ApplicationStatus {
  if (stage === "Hired") return "Hired";
  if (stage === REJECTED_STAGE) return "Rejected";
  return "Active";
}

export function isValidStage(stage: string): stage is Stage {
  return (ALL_STAGES as readonly string[]).includes(stage);
}

export function isValidInterviewStatus(s: string): s is InterviewStatus {
  return (INTERVIEW_STATUSES as readonly string[]).includes(s);
}

export const STAGE_STYLES: Record<string, string> = {
  Applied: "bg-slate-100 text-slate-700 border-slate-200",
  Screening: "bg-sky-50 text-sky-700 border-sky-200",
  "Aptitude Test": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Interview: "bg-blue-50 text-blue-700 border-blue-200",
  Selected: "bg-teal-50 text-teal-700 border-teal-200",
  Hired: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};

export const INTERVIEW_STATUS_STYLES: Record<string, string> = {
  Scheduled: "bg-sky-50 text-sky-700 border-sky-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Cancelled: "bg-red-50 text-red-700 border-red-200",
};

export const APPROVAL_STATUS_STYLES: Record<string, string> = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Approved & Sent": "bg-sky-50 text-sky-700 border-sky-200",
  "Link ready": "bg-violet-50 text-violet-700 border-violet-200",
  Submitted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
};
