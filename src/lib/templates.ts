// Enertech HR OS — Default email templates & placeholder interpolation

export type TemplateVars = {
  candidate_name?: string;
  candidate_email?: string;
  job_title?: string;
  department?: string;
  openings?: string;
  location?: string;
  jd_summary?: string;
  form_link?: string;
  test_link?: string;
  test_title?: string;
  test_score?: string;
  interview_date?: string;
  interview_time?: string;
  interviewer?: string;
  joining_date?: string;
  ctc?: string;
  manual_link?: string;
  company_name?: string;
  hr_email?: string;
};

export function interpolateTemplate(text: string, vars: TemplateVars): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: keyof TemplateVars) => {
    const val = vars[key];
    return val !== undefined && val !== "" ? val : `{{${key}}}`;
  });
}

export const DEFAULT_EMAIL_TEMPLATES = [
  {
    slug: "vacancy-dispatch",
    name: "New Vacancy Dispatch (Braninmine / Website Team)",
    category: "Vacancy",
    subject: "New Vacancy Posting Request — {{job_title}} ({{openings}} Openings) | Enertech",
    body: `Hello Team,

Please publish the following new vacancy on the Enertech website career page (enertechups.com):

Job Title: {{job_title}}
Department: {{department}}
Number of Vacancies: {{openings}}
Location: {{location}}

Job Description:
{{jd_summary}}

(The detailed JD document is attached if uploaded.)

Thanks & Regards,
Enertech HR Department
{{hr_email}}`,
  },
  {
    slug: "candidate-info-form",
    name: "Intro + Resume Upload Form (Google Form #1)",
    category: "Intro Form",
    subject: "Enertech Recruitment — Please Complete Your Intro & Resume Form ({{job_title}})",
    body: `Dear {{candidate_name}},

Thank you for applying for the {{job_title}} position at {{company_name}}.

Your initial application has been approved by our HR team. Please fill out our Candidate Intro & Resume Upload Form using the link below:

{{form_link}}

Note: Please upload your latest PDF resume inside the form before submitting.

Warm regards,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "aptitude-test-invite",
    name: "Aptitude Test Invite (Google Form #2)",
    category: "Aptitude Test",
    subject: "Enertech Aptitude Assessment — {{test_title}} ({{job_title}})",
    body: `Dear {{candidate_name}},

You have been approved for the {{test_title}} assessment for the {{job_title}} role at {{company_name}}.

Please complete your assessment using the link below:

{{test_link}}

Best wishes,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "post-test-shortlist",
    name: "Shortlisted for Interview (Post-Test)",
    category: "Post-Test",
    subject: "Update on Your Enertech Assessment — Shortlisted for Interview ({{job_title}})",
    body: `Dear {{candidate_name}},

Thank you for completing {{test_title}} for the {{job_title}} role at {{company_name}}.

We are pleased to inform you that you have been shortlisted for the next interview round. Our HR team will confirm the interview schedule shortly.

Warm regards,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "interview-invite",
    name: "Interview Schedule Confirmation",
    category: "Interview",
    subject: "Interview Scheduled — {{job_title}} at Enertech",
    body: `Dear {{candidate_name}},

Your interview for the {{job_title}} position at {{company_name}} is scheduled as below:

Date: {{interview_date}}
Time: {{interview_time}}
Interviewer: {{interviewer}}

Please reply to confirm your availability.

Warm regards,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "offer-joining-letter",
    name: "Offer & Joining Letter",
    category: "Offer",
    subject: "Offer & Joining Letter — {{job_title}} at Enertech",
    body: `Dear {{candidate_name}},

We are pleased to offer you the position of {{job_title}} at {{company_name}}!

Joining Date: {{joining_date}}
Compensation (CTC): {{ctc}}

Please confirm your acceptance by replying to {{hr_email}}.

Welcome to Enertech!

Warm regards,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "application-rejected",
    name: "Application Status Update (Not Selected)",
    category: "Rejection",
    subject: "Regarding Your Application for {{job_title}} at Enertech",
    body: `Dear {{candidate_name}},

Thank you for applying and interviewing for {{job_title}} at {{company_name}}.

While we appreciate your time and background, we will not be moving forward with your candidature for this opening at this time.

Wishing you all the best ahead.

Warm regards,
Enertech HR Department
enertechups.com`,
  },
  {
    slug: "hr-manual-share",
    name: "HR Policy Manual Acknowledgement (Single-Use Link)",
    category: "Onboarding",
    subject: "Enertech HR Policy Manual — Please Read & Acknowledge ({{job_title}})",
    body: `Dear {{candidate_name}},

Please read the official Enertech HR Policy Manual carefully using the single-use link below. After entering your email and reading through to the final page, click "I Agree" and submit your acknowledgement:

{{manual_link}}

(Note: This link can only be submitted once.)

Warm regards,
Enertech HR Department
enertechups.com`,
  },
];
