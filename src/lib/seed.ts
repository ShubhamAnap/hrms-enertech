/**
 * Enertech HR & Recruitment OS — Initial Data Seeder
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { DEFAULT_EMAIL_TEMPLATES } from "./templates";

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const dateOffset = (n: number) => {
  const d = new Date(Date.now() + n * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

export type SeedResult = { seeded: boolean; reason?: string };

export async function ensureSystemDefaults() {
  await db.workspaceSetting.upsert({
      where: { id: "default" }, update: {},
      create: {
        id: "default",
        companyName: "EnerTech UPS Pvt. Ltd.",
        tagline: "Recruitment & Talent Operating System",
        website: "enertechups.com",
        hrEmail: "hr@enertechups.com",
        recruitmentEmail: "recruitment@enertechups.com",
        websiteSenderEmail: "sales@enertechups.com",
        address: "EnerTech UPS Pvt. Ltd., Pune, Maharashtra, India",
        signatoryName: "HR Department",
        signatoryTitle: "Head - Human Resources",
        webhookSecret: randomBytes(32).toString("hex"),
      },
    });
  await db.workspaceSetting.updateMany({ where: { id: "default", companyName: "Enertech" }, data: { companyName: "EnerTech UPS Pvt. Ltd." } });
  await db.workspaceSetting.updateMany({ where: { id: "default", webhookSecret: "enertech-hr-webhook-2026" }, data: { webhookSecret: randomBytes(32).toString("hex") } });

  for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
    await db.emailTemplate.upsert({
      where: { slug: tpl.slug },
      update: {},
      create: tpl,
    });
  }
}

export async function seedDemoData(log: (msg: string) => void = console.log): Promise<SeedResult> {
  await ensureSystemDefaults();

  const [users, jobs] = [await db.user.count(), await db.job.count()];
  if (users > 0 || jobs > 0) {
    return { seeded: false, reason: `database already has data (${users} users, ${jobs} jobs)` };
  }

  log("Seeding Enertech HR OS initial data...");

  const passwordHash = await bcrypt.hash("admin123", 10);
  const admin = await db.user.upsert({
    where: { email: "hr@enertechups.com" },
    update: {},
    create: { name: "Enertech HR Admin", email: "hr@enertechups.com", password: passwordHash },
  });
  log(`✓ HR Admin user: ${admin.email} (password: admin123)`);

  // ---------------- Google Forms (Channels) ----------------
  await db.googleFormConfig.createMany({
    data: [
      {
        name: "Candidate Intro + PDF Resume Form",
        purpose: "INFO_FORM",
        roleTag: "All Roles",
        formUrl: "https://docs.google.com/forms/d/e/REPLACE_WITH_INTRO_FORM_ID/viewform",
        description: "First Google Form sent after HR approves website application (includes PDF resume upload).",
        active: true,
      },
      {
        name: "Service Engineer Aptitude Test",
        purpose: "APTITUDE_TEST",
        roleTag: "Service Engineer",
        formUrl: "https://docs.google.com/forms/d/e/REPLACE_WITH_SERVICE_TEST_ID/viewform",
        description: "Role-specific aptitude Google Form for UPS Service & Field Engineers.",
        active: true,
      },
      {
        name: "R&D Embedded Engineer Aptitude Test",
        purpose: "APTITUDE_TEST",
        roleTag: "R&D Engineer",
        formUrl: "https://docs.google.com/forms/d/e/REPLACE_WITH_RND_TEST_ID/viewform",
        description: "Role-specific aptitude Google Form for Embedded / Power Electronics R&D.",
        active: true,
      },
      {
        name: "B2B Sales Executive Aptitude Test",
        purpose: "APTITUDE_TEST",
        roleTag: "Sales",
        formUrl: "https://docs.google.com/forms/d/e/REPLACE_WITH_SALES_TEST_ID/viewform",
        description: "Role-specific aptitude Google Form for Industrial B2B Sales candidates.",
        active: true,
      },
    ],
  });

  // ---------------- Vacancies ----------------
  const jobSpecs = [
    {
      title: "UPS Service & Field Engineer",
      department: "Field Service & Support",
      openings: 4,
      description:
        "Install, commission, and maintain Online UPS, Servo Stabilizers, and Industrial Inverters at client sites. Perform preventive maintenance and root-cause diagnostics.",
      skills: "Online UPS, Power Electronics, 3-Phase Systems, Multimeter, Customer Support",
      experience: "1-4 years",
      location: "Pune / Mumbai, India",
      salary: "₹3,50,000 - ₹5,50,000 per year",
      employmentType: "Full-time",
      status: "Open",
    },
    {
      title: "Embedded Power Electronics R&D Engineer",
      department: "R&D Engineering",
      openings: 2,
      description:
        "Design DSP/MCU firmware and power stages for high-efficiency industrial UPS, solar inverters, and battery chargers.",
      skills: "Embedded C, DSP, STM32, Power Electronics, PCB Design",
      experience: "2-5 years",
      location: "Pune, India",
      salary: "₹6,00,000 - ₹10,00,000 per year",
      employmentType: "Full-time",
      status: "Open",
    },
    {
      title: "B2B Industrial Sales Executive",
      department: "Sales & Business Development",
      openings: 3,
      description:
        "Drive B2B sales of Enertech UPS systems, solar hybrid solutions, and industrial stabilizers across factories, hospitals, and data centers.",
      skills: "B2B Sales, Industrial Equipment, Quotation, Negotiation",
      experience: "2-5 years",
      location: "Pune / Bengaluru / Delhi NCR",
      salary: "₹4,50,000 - ₹7,50,000 + Incentives",
      employmentType: "Full-time",
      status: "Open",
    },
  ];

  const createdJobs: { id: string; title: string }[] = [];
  for (let i = 0; i < jobSpecs.length; i++) {
    const job = await db.job.create({ data: { ...jobSpecs[i], createdAt: daysAgo(10 - i * 2) } });
    createdJobs.push({ id: job.id, title: job.title });
  }
  log(`✓ ${createdJobs.length} Enertech vacancies created`);

  // ---------------- Sample Candidates & Formatted Submissions ----------------
  const c1 = await db.candidate.create({
    data: {
      name: "Rohan Kulkarni",
      email: "rohan.kulkarni@example.com",
      phone: "+91 98230 11223",
      qualification: "B.E. Electrical Engineering",
      currentCompany: "Apex Power Solutions",
      currentCtc: "₹3.8 LPA",
      expectedCtc: "₹4.8 LPA",
      skills: "Online UPS, 3-Phase Systems, Battery Banks, Field Diagnostics",
      experience: "3 years",
      education: "B.E. Electrical, Pune University (2022)",
      location: "Pune",
      noticePeriod: "30 days",
      source: "Website Email",
      approvalStatus: "Approved",
      introStatus: "Submitted",
      testStatus: "Submitted",
      assignedTestName: "Service Engineer Aptitude Test",
      approvedAt: daysAgo(3),
      infoFormSubmittedAt: daysAgo(2),
      tags: "service,pune",
    },
  });

  const c2 = await db.candidate.create({
    data: {
      name: "Sneha Deshmukh",
      email: "sneha.deshmukh@example.com",
      phone: "+91 97654 33210",
      qualification: "M.Tech Power Electronics",
      currentCompany: "VoltEdge Systems",
      currentCtc: "₹7.0 LPA",
      expectedCtc: "₹9.0 LPA",
      skills: "Embedded C, STM32, Power Electronics, PWM, PCB Design",
      experience: "4 years",
      education: "M.Tech Power Electronics, COEP Pune (2021)",
      location: "Pune",
      noticePeriod: "45 days",
      source: "Website Email",
      approvalStatus: "Pending",
      introStatus: "Pending",
      testStatus: "Pending",
      tags: "rnd,firmware",
    },
  });

  const app1 = await db.application.create({
    data: {
      candidateId: c1.id,
      jobId: createdJobs[0].id,
      stage: "Interview",
      status: "Active",
      appliedAt: daysAgo(4),
      history: {
        create: [
          { previousStage: "", newStage: "Applied", changedAt: daysAgo(4) },
          { previousStage: "Applied", newStage: "Aptitude Test", changedAt: daysAgo(2) },
          { previousStage: "Aptitude Test", newStage: "Interview", changedAt: daysAgo(1) },
        ],
      },
    },
  });

  await db.application.create({
    data: {
      candidateId: c2.id,
      jobId: createdJobs[1].id,
      stage: "Applied",
      status: "Active",
      appliedAt: daysAgo(1),
      history: { create: [{ previousStage: "", newStage: "Applied", changedAt: daysAgo(1) }] },
    },
  });

  // Sample Intro Form submission + Aptitude Test submission in proper Enertech format
  await db.testSubmission.create({
    data: {
      token: "demo-rohan-intro",
      candidateId: c1.id,
      applicationId: app1.id,
      formType: "INFO_FORM",
      source: "GOOGLE_FORM",
      mode: "EMAIL",
      title: "Candidate Intro + PDF Resume Form",
      status: "Submitted",
      submittedAt: daysAgo(2),
      answers: {
        create: [
          { questionText: "Full Name", questionType: "TEXT", answerText: "Rohan Kulkarni", marksAwarded: 0, maxMarks: 0 },
          { questionText: "Qualification", questionType: "TEXT", answerText: "B.E. Electrical Engineering (2022)", marksAwarded: 0, maxMarks: 0 },
          { questionText: "Total Experience", questionType: "TEXT", answerText: "3 Years in Industrial Online UPS Commissioning", marksAwarded: 0, maxMarks: 0 },
          { questionText: "Current CTC / Expected CTC", questionType: "TEXT", answerText: "₹3.8 LPA / ₹4.8 LPA", marksAwarded: 0, maxMarks: 0 },
          { questionText: "Notice Period", questionType: "TEXT", answerText: "30 Days", marksAwarded: 0, maxMarks: 0 },
        ],
      },
    },
  });

  await db.testSubmission.create({
    data: {
      token: "demo-rohan-test",
      candidateId: c1.id,
      applicationId: app1.id,
      formType: "APTITUDE_TEST",
      source: "GOOGLE_FORM",
      mode: "WALKIN",
      title: "Service Engineer Aptitude Test",
      status: "Submitted",
      score: 8,
      maxScore: 10,
      percentage: 80,
      passed: true,
      submittedAt: daysAgo(1),
      answers: {
        create: [
          {
            questionText: "Primary purpose of an Online Double-Conversion UPS?",
            questionType: "MCQ",
            answerText: "Continuous AC-DC-AC conversion with zero transfer time",
            correctOption: "Continuous AC-DC-AC conversion with zero transfer time",
            isCorrect: true,
            marksAwarded: 4,
            maxMarks: 4,
          },
          {
            questionText: "Describe your diagnostic steps when a 20 kVA UPS trips to bypass under load.",
            questionType: "TEXT",
            answerText: "Check load percentage, DC bus capacitor & battery bank voltage, IGBT heatsink temperature, and static switch fault log.",
            marksAwarded: 4,
            maxMarks: 6,
          },
        ],
      },
    },
  });

  await db.interview.create({
    data: {
      applicationId: app1.id,
      interviewer: "Rajesh Joshi (Service Head)",
      date: dateOffset(2),
      time: "11:00",
      status: "Scheduled",
      feedback: "Technical round",
    },
  });

  log("✅ Enertech HR OS seed complete! Login with hr@enertechups.com / admin123");
  return { seeded: true };
}
