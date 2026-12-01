// Enertech HR & Recruitment OS — shared client-side types & typed API client

export type SessionUser = { id: string; name: string; email: string };
export type TeamUser = SessionUser & { createdAt: string };
export type AuthStatus = { users: number; firstRun: boolean; allowSignup: boolean };

export type WorkspaceSetting = {
  id: string;
  companyName: string;
  tagline: string;
  website: string;
  hrEmail: string;
  recruitmentEmail: string;
  websiteSenderEmail: string;
  vacancyNotifyTo: string;
  vacancyNotifyCc: string;
  address: string;
  logoKey: string;
  hrManualKey?: string;
  hrManualName?: string;
  signatoryName: string;
  signatoryTitle: string;
  defaultInfoFormUrl: string;
  webhookSecret: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleRedirectUri?: string;
  hasGoogleClientSecret?: boolean;
  clearGoogleOAuth?: boolean;
};

export type Job = {
  id: string;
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
  status: "Open" | "Closed";
  published: boolean;
  notifyTo: string;
  notifyCc: string;
  notifiedAt: string | null;
  infoFormUrl: string;
  aptitudeFormUrl: string;
  defaultTestId: string | null;
  defaultTest?: { id: string; title: string } | null;
  createdAt: string;
  updatedAt: string;
  _count?: { applications: number };
};

export type Candidate = {
  id: string;
  name: string;
  email: string;
  phone: string;
  dob: string;
  address: string;
  qualification: string;
  currentCompany: string;
  currentCtc: string;
  expectedCtc: string;
  resume: string;
  resumeName: string;
  externalResumeUrl: string;
  skills: string;
  experience: string;
  education: string;
  location: string;
  salary: string;
  noticePeriod: string;
  notes: string;
  tags: string;
  appliedPosition?: string;
  source: string;
  approvalStatus: "Pending" | "Approved" | "Rejected";
  introStatus: "Pending" | "Link ready" | "Approved & Sent" | "Submitted";
  testStatus: "Pending" | "Link ready" | "Approved & Sent" | "Submitted";
  assignedTestName: string;
  approvedAt: string | null;
  infoFormSubmittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applications?: { id: string; stage: string; job: { id: string; title: string } }[];
  _count?: { applications: number; testSubmissions?: number; offerLetters?: number };
};

export type ApplicationHistoryEntry = {
  id: string;
  applicationId: string;
  previousStage: string;
  newStage: string;
  changedAt: string;
};

export type Interview = {
  id: string;
  applicationId: string;
  interviewer: string;
  date: string;
  time: string;
  status: "Scheduled" | "Completed" | "Cancelled";
  feedback: string;
  createdAt: string;
  updatedAt: string;
  application?: {
    id: string;
    stage: string;
    candidate: { id: string; name: string; email: string };
    job: { id: string; title: string; location: string };
  };
};

export type Application = {
  id: string;
  candidateId: string;
  jobId: string;
  stage: string;
  status: "Active" | "Hired" | "Rejected";
  appliedAt: string;
  updatedAt: string;
  candidate?: Pick<Candidate, "id" | "name" | "email" | "phone" | "skills" | "experience" | "location" | "resume" | "resumeName" | "approvalStatus">;
  job?: Pick<Job, "id" | "title" | "department" | "location" | "employmentType" | "status">;
  history?: ApplicationHistoryEntry[];
  interviews?: Interview[];
};

export type GoogleFormConfig = {
  id: string;
  name: string;
  purpose: "INFO_FORM" | "APTITUDE_TEST";
  roleTag: string;
  formUrl: string;
  description: string;
  active: boolean;
  createdAt: string;
};

export type TestQuestion = {
  id: string;
  testId: string;
  orderIndex: number;
  question: string;
  type: string;
  optionsJson: string;
  correctOption: string;
  marks: number;
};

export type AptitudeTest = {
  id: string;
  title: string;
  purpose?: "INFO_FORM" | "APTITUDE_TEST";
  showScore?: boolean;
  roleTag: string;
  description: string;
  durationMinutes: number;
  passingPercent: number;
  active: boolean;
  questions: TestQuestion[];
  _count?: { submissions: number };
  createdAt: string;
};

export type TestAnswer = {
  id: string;
  submissionId: string;
  questionId: string | null;
  questionText: string;
  questionType: string;
  answerText: string;
  correctOption: string;
  isCorrect: boolean | null;
  marksAwarded: number;
  maxMarks: number;
};

export type TestSubmission = {
  id: string;
  token: string;
  candidateId: string;
  applicationId: string | null;
  testId: string | null;
  googleFormId: string | null;
  formType: "INFO_FORM" | "APTITUDE_TEST";
  source: "BUILTIN" | "GOOGLE_FORM";
  mode: "EMAIL" | "WALKIN";
  title: string;
  externalResumeUrl: string;
  status: "Pending" | "Submitted" | "Reviewed";
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  needsManualReview: boolean;
  hrRemarks: string;
  structuredFormJson?: string;
  submittedAt: string | null;
  createdAt: string;
  candidate?: Candidate;
  application?: {
    id: string;
    stage: string;
    job: { id: string; title: string; department?: string; location?: string };
  } | null;
  test?: { id: string; title: string; passingPercent: number; durationMinutes?: number } | null;
  googleForm?: { id: string; name: string; formUrl: string } | null;
  answers?: TestAnswer[];
};

export type EmailTemplate = {
  id: string;
  slug: string;
  name: string;
  category: string;
  subject: string;
  body: string;
};

export type EmailLog = {
  id: string;
  candidateId: string | null;
  toEmail: string;
  ccEmail: string;
  fromEmail: string;
  subject: string;
  body: string;
  templateSlug: string;
  direction: "OUTBOUND" | "INBOUND";
  status: "SENT" | "RECEIVED" | "FAILED";
  error: string;
  createdAt: string;
  candidate?: { id: string; name: string } | null;
};

export type GmailStatus = {
  configured: boolean;
  clientId?: string;
  hasClientSecret?: boolean;
  redirectUri: string;
  connected: boolean;
  account: {
    id: string;
    email: string;
    lastSyncAt: string | null;
    lastSyncCount: number;
    connectedAt: string;
  } | null;
  recentLogs: EmailLog[];
};

export type OfferLetter = {
  id: string;
  candidateId: string;
  applicationId: string | null;
  designation: string;
  department: string;
  workLocation: string;
  joiningDate: string;
  reportingManager: string;
  probationMonths: number;
  ctc: string;
  salaryBreakupJson: string;
  acceptanceDeadline: string;
  customTerms: string;
  status: "Draft" | "Sent" | "Accepted";
  sentAt: string | null;
  createdAt: string;
  candidate?: Candidate;
  application?: { job: { id: string; title: string } } | null;
};

export type JobDetail = Job & {
  applications: (Application & {
    candidate: Pick<Candidate, "id" | "name" | "email" | "phone" | "skills" | "experience" | "location" | "approvalStatus" | "introStatus" | "testStatus">;
    interviews: Interview[];
  })[];
};

export type HrManualAck = {
  id: string;
  token: string;
  candidateId: string;
  stageAtSend: string;
  enteredEmail: string;
  agreed: boolean;
  totalPages: number;
  lastPageViewed: number;
  status: "Pending" | "Accepted";
  acceptedAt: string | null;
  createdAt: string;
};

export type CandidateDetail = Omit<Candidate, "applications"> & {
  applications: (Application & {
    job: Pick<Job, "id" | "title" | "department" | "location" | "status" | "employmentType" | "aptitudeFormUrl" | "defaultTestId">;
    history: ApplicationHistoryEntry[];
    interviews: Interview[];
  })[];
  testSubmissions: TestSubmission[];
  emailLogs: EmailLog[];
  offerLetters: OfferLetter[];
  formTokens: { id: string; token: string; status: string; submittedAt: string | null; createdAt: string }[];
  hrManualAcks?: HrManualAck[];
};

export type DashboardData = {
  stats: {
    openJobs: number;
    totalOpenings: number;
    totalJobs: number;
    totalCandidates: number;
    totalApplications: number;
    upcomingInterviews: number;
    totalInterviews: number;
    pendingApprovals: number;
    submittedTests: number;
    hires: number;
    rejected: number;
  };
  pipelineStages: string[];
  pipeline: Record<string, number>;
  recentActivity: {
    id: string;
    candidate: string;
    job: string;
    previousStage: string;
    newStage: string;
    changedAt: string;
  }[];
  recentSubmissions: (TestSubmission & { candidate: { id: string; name: string; email: string } })[];
};

export type ParsedResume = {
  name: string;
  email: string;
  phone: string;
  skills: string;
  experience: string;
  education: string;
  qualification?: string;
  currentCompany?: string;
  location?: string;
  currentCtc?: string;
  expectedCtc?: string;
  noticePeriod?: string;
};

export type ParseResumeResult = {
  resume: string;
  resumeName: string;
  parsed: ParsedResume;
  parseError: string | null;
};

export class ApiClientError extends Error {}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers:
      init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json", ...init?.headers }
        : init?.headers,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new ApiClientError(message);
  }
  return res.json() as Promise<T>;
}

const qs = (params: Record<string, string | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export const apiClient = {
  /* auth */
  login: (email: string, password: string) =>
    api<SessionUser>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (name: string, email: string, password: string) =>
    api<SessionUser>("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) }),
  authStatus: () => api<AuthStatus>("/api/auth/status"),
  logout: () => api<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  me: () => api<SessionUser>("/api/auth/me"),
  updateProfile: (name: string) =>
    api<SessionUser>("/api/auth/me", { method: "PUT", body: JSON.stringify({ name }) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<{ ok: boolean }>("/api/auth/password", { method: "PUT", body: JSON.stringify({ currentPassword, newPassword }) }),

  /* hr team users */
  listUsers: () => api<TeamUser[]>("/api/users"),
  createUser: (data: { name: string; email: string; password: string }) =>
    api<TeamUser>("/api/users", { method: "POST", body: JSON.stringify(data) }),
  deleteUser: (id: string) => api<{ ok: boolean }>(`/api/users?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  /* settings & channels */
  getSettings: () => api<WorkspaceSetting>("/api/settings"),
  updateSettings: (data: Partial<WorkspaceSetting>) =>
    api<WorkspaceSetting>("/api/settings", { method: "PUT", body: JSON.stringify(data) }),
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ logoKey: string; url: string }>("/api/settings/logo", { method: "POST", body: form });
  },
  resetLogo: () => api<{ ok: boolean }>("/api/settings/logo", { method: "DELETE" }),
  uploadHrManual: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ hrManualKey: string; hrManualName: string }>("/api/settings/manual", { method: "POST", body: form });
  },
  deleteHrManual: () => api<{ ok: boolean }>("/api/settings/manual", { method: "DELETE" }),

  /* jobs */
  listJobs: (status?: string) => api<Job[]>(`/api/jobs${qs({ status })}`),
  getJob: (id: string) => api<JobDetail>(`/api/jobs/${id}`),
  uploadJd: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ jdFileKey: string; jdFileName: string }>("/api/jobs/upload-jd", { method: "POST", body: form });
  },
  createJob: (data: Partial<Job> & { sendDispatchEmail?: boolean; dispatchSubject?: string; dispatchBody?: string }) =>
    api<Job & { dispatchSent?: boolean; dispatchError?: string | null }>("/api/jobs", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateJob: (id: string, data: Partial<Job> & { sendDispatchEmail?: boolean; dispatchSubject?: string; dispatchBody?: string }) =>
    api<Job & { dispatchSent?: boolean; dispatchError?: string | null }>(`/api/jobs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteJob: (id: string) => api<{ ok: boolean }>(`/api/jobs/${id}`, { method: "DELETE" }),

  /* candidates */
  listCandidates: (q?: string) => api<Candidate[]>(`/api/candidates${qs({ q })}`),
  getCandidate: (id: string) => api<CandidateDetail>(`/api/candidates/${id}`),
  createCandidate: (data: Partial<Candidate>) =>
    api<Candidate>("/api/candidates", { method: "POST", body: JSON.stringify(data) }),
  updateCandidate: (id: string, data: Partial<Candidate>) =>
    api<Candidate>(`/api/candidates/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCandidate: (id: string) => api<{ ok: boolean }>(`/api/candidates/${id}`, { method: "DELETE" }),
  approveCandidate: (
    id: string,
    data: {
      formType: "INTRO" | "TEST" | "NONE";
      googleFormId?: string;
      googleFormUrl?: string;
      testId?: string;
      jobId?: string;
      mode?: "EMAIL" | "WALKIN";
      sendEmail?: boolean;
      emailSubject?: string;
      emailBody?: string;
    }
  ) =>
    api<{
      ok: boolean;
      formType: string;
      selectedFormName: string;
      generatedLink: string;
      submissionId: string | null;
      emailSent: boolean;
      emailError: string | null;
    }>(`/api/candidates/${id}/approve`, { method: "POST", body: JSON.stringify(data) }),
  extractCandidateSnapshot: (id: string) =>
    api<CandidateDetail>(`/api/candidates/${id}/extract-snapshot`, { method: "POST" }),
  sendHrManual: (id: string, data?: { stageAtSend?: string; sendEmail?: boolean; emailSubject?: string; emailBody?: string }) =>
    api<{ ok: boolean; ack: HrManualAck; manualUrl: string; emailSent: boolean; emailError: string | null }>(
      `/api/candidates/${id}/send-manual`,
      { method: "POST", body: JSON.stringify(data || {}) }
    ),
  parseResume: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<ParseResumeResult>("/api/candidates/parse-resume", { method: "POST", body: form });
  },
  resumeUrl: (key: string) => `/api/resumes?key=${encodeURIComponent(key)}`,

  /* applications */
  listApplications: (filters?: { jobId?: string; candidateId?: string; stage?: string }) =>
    api<Application[]>(`/api/applications${qs({ ...filters })}`),
  createApplication: (candidateId: string, jobId: string) =>
    api<Application>("/api/applications", { method: "POST", body: JSON.stringify({ candidateId, jobId }) }),
  moveApplication: (id: string, stage: string) =>
    api<Application>(`/api/applications/${id}`, { method: "PUT", body: JSON.stringify({ stage }) }),
  deleteApplication: (id: string) => api<{ ok: boolean }>(`/api/applications/${id}`, { method: "DELETE" }),

  /* interviews */
  listInterviews: (status?: string) => api<Interview[]>(`/api/interviews${qs({ status })}`),
  createInterview: (data: { applicationId: string; interviewer: string; date: string; time: string; feedback?: string }) =>
    api<Interview>("/api/interviews", { method: "POST", body: JSON.stringify(data) }),
  updateInterview: (id: string, data: Partial<{ interviewer: string; date: string; time: string; status: string; feedback: string }>) =>
    api<Interview>(`/api/interviews/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteInterview: (id: string) => api<{ ok: boolean }>(`/api/interviews/${id}`, { method: "DELETE" }),

  /* google forms */
  listGoogleForms: () => api<GoogleFormConfig[]>("/api/google-forms"),
  createGoogleForm: (data: Partial<GoogleFormConfig>) =>
    api<GoogleFormConfig>("/api/google-forms", { method: "POST", body: JSON.stringify(data) }),
  updateGoogleForm: (data: Partial<GoogleFormConfig> & { id: string }) =>
    api<GoogleFormConfig>("/api/google-forms", { method: "PUT", body: JSON.stringify(data) }),
  deleteGoogleForm: (id: string) => api<{ ok: boolean }>(`/api/google-forms?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  /* aptitude tests & submissions */
  listTests: () => api<AptitudeTest[]>("/api/tests"),
  createTest: (data: {
    title: string;
    purpose?: "INFO_FORM" | "APTITUDE_TEST";
    showScore?: boolean;
    roleTag?: string;
    description?: string;
    durationMinutes?: number;
    passingPercent?: number;
    active?: boolean;
    questions: { question: string; type: string; options?: unknown[]; correctOption?: string; marks?: number }[];
  }) => api<AptitudeTest>("/api/tests", { method: "POST", body: JSON.stringify(data) }),
  updateTest: (
    id: string,
    data: {
      title?: string;
      purpose?: "INFO_FORM" | "APTITUDE_TEST";
      showScore?: boolean;
      roleTag?: string;
      description?: string;
      durationMinutes?: number;
      passingPercent?: number;
      active?: boolean;
      questions?: { question: string; type: string; options?: unknown[]; correctOption?: string; marks?: number }[];
    }
  ) => api<AptitudeTest>(`/api/tests/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTest: (id: string) => api<{ ok: boolean }>(`/api/tests/${id}`, { method: "DELETE" }),
  createTestInvite: (data: { candidateId: string; testId: string; applicationId?: string; mode?: "EMAIL" | "WALKIN" }) =>
    api<TestSubmission & { testPath: string }>("/api/test-invites", { method: "POST", body: JSON.stringify(data) }),

  listSubmissions: (status?: string) => api<TestSubmission[]>(`/api/submissions${qs({ status })}`),
  getSubmission: (id: string) => api<TestSubmission>(`/api/submissions/${id}`),
  gradeSubmission: (
    id: string,
    data: { answerScores?: Record<string, number>; hrRemarks?: string; passed?: boolean; structuredFormJson?: string }
  ) => api<TestSubmission>(`/api/submissions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  importEuplCsv: (data: { csvText: string; candidateId?: string; title?: string }) =>
    api<TestSubmission>("/api/submissions/import-eupl", { method: "POST", body: JSON.stringify(data) }),
  deleteSubmission: (id: string) => api<{ ok: boolean }>(`/api/submissions/${id}`, { method: "DELETE" }),

  /* gmail & email templates */
  gmailStatus: () => api<GmailStatus>("/api/gmail/status"),
  disconnectGmail: () => api<{ ok: boolean }>("/api/gmail/status", { method: "DELETE" }),
  sendEmail: (data: { to: string; cc?: string; subject: string; body: string; bodyHtml?: string; candidateId?: string; templateSlug?: string; offerId?: string }) =>
    api<{ ok: boolean; log: EmailLog }>("/api/gmail/send", { method: "POST", body: JSON.stringify(data) }),
  syncGmail: () => api<{ scanned: number; imported: number; accountEmail: string; websiteSenderEmail: string }>("/api/gmail/sync", { method: "POST" }),
  listEmailTemplates: () => api<EmailTemplate[]>("/api/email-templates"),
  createEmailTemplate: (data: Partial<EmailTemplate>) =>
    api<EmailTemplate>("/api/email-templates", { method: "POST", body: JSON.stringify(data) }),
  updateEmailTemplate: (data: Partial<EmailTemplate> & { id: string }) =>
    api<EmailTemplate>("/api/email-templates", { method: "PUT", body: JSON.stringify(data) }),
  deleteEmailTemplate: (id: string) => api<{ ok: boolean }>(`/api/email-templates?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  /* offer / joining letters */
  listOffers: (candidateId?: string) => api<OfferLetter[]>(`/api/offers${qs({ candidateId })}`),
  getOffer: (id: string) => api<{ offer: OfferLetter; company: WorkspaceSetting }>(`/api/offers/${id}`),
  createOffer: (data: Partial<OfferLetter> & { candidateId: string; designation: string; joiningDate: string }) =>
    api<OfferLetter>("/api/offers", { method: "POST", body: JSON.stringify(data) }),
  updateOffer: (data: Partial<OfferLetter> & { id: string }) =>
    api<OfferLetter>("/api/offers", { method: "PUT", body: JSON.stringify(data) }),
  deleteOffer: (id: string) => api<{ ok: boolean }>(`/api/offers?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  /* dashboard */
  dashboard: () => api<DashboardData>("/api/dashboard"),
};
