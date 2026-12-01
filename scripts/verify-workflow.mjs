// Run after npm run build with the SQLite Prisma client generated.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

const temp = await mkdtemp(path.join(tmpdir(), "hrms-workflow-"));
const database = path.join(temp, "test.db");
await writeFile(database, "");
const env = { ...process.env, DATABASE_URL: "file:" + database.replaceAll("\\", "/"),
  JWT_SECRET: randomUUID(), SEED_DEMO_DATA: "false", DISABLE_GMAIL_BG_SYNC: "true",
  ALLOW_SIGNUP: "false", NEXT_TELEMETRY_DISABLED: "1", HOSTNAME: "127.0.0.1" };
const socket = createServer().listen(0, env.HOSTNAME);
await once(socket, "listening");
env.PORT = String(socket.address().port);
await new Promise(resolve => socket.close(resolve));
const origin = "http://127.0.0.1:" + env.PORT;
env.NEXT_PUBLIC_APP_URL = origin;
let server;
let cookie = "";
async function request(url, method = "GET", body, { auth = true, status, headers = {} } = {}) {
  const form = body instanceof FormData;
  const res = await fetch(origin + url, { method, redirect: "manual", headers: {
    ...(auth && cookie ? { Cookie: cookie } : {}), ...(!form && body ? { "Content-Type": "application/json" } : {}), ...headers,
  }, body: form ? body : JSON.stringify(body) });
  if (url === "/api/auth/register") cookie = res.headers.get("set-cookie")?.split(";")[0] || "";
  const data = res.headers.get("content-type")?.includes("application/json") ? await res.json() : await res.text();
  assert.ok(status ? res.status === status : res.ok, method + " " + url + " returned " + res.status + " " + JSON.stringify(data).slice(0, 400));
  return data;
}
try {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "db", "push", "--skip-generate"], { env, stdio: "inherit" });
  const fixtures = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
  try {
    await fixtures.gmailAccount.create({ data: { email: "hr@example.invalid", accessToken: "fixture", expiresAt: new Date(Date.now() + 3600000) } });
  } finally {
    await fixtures.$disconnect();
  }
  server = spawn(process.execPath, ["--import", "./scripts/fixtures/review-gmail.mjs", ".next/standalone/server.js"], { env, stdio: "inherit", windowsHide: true });
  for (let i = 0; ; i++) {
    if (server.exitCode !== null) throw Error("Standalone server exited during startup");
    if (await fetch(origin + "/api/health").then(r => r.ok, () => false)) break;
    if (i >= 120) throw Error("Standalone server startup timed out");
    await delay(500);
  }
  await request("/api/candidates", "GET", undefined, { status: 401 });
  await request("/api/auth/register", "POST", { name: "Review HR", email: "hr@example.invalid", password: randomUUID() });
  const candidate = await request("/api/candidates", "POST", { name: "Review Candidate", email: "applicant@example.invalid", notes: "HR only", skills: "Electrical" });
  const job = await request("/api/jobs", "POST", { title: "Review Engineer", sendDispatchEmail: false });
  const inbox = await request("/api/gmail/sync", "POST");
  assert.equal(inbox.scanned, 2);
  assert.equal(inbox.imported, 1);
  assert.equal((await request("/api/gmail/sync", "POST")).imported, 0);
  assert.ok((await request("/api/candidates")).some(c => c.email === "inbox@example.invalid"));
  const app = await request("/api/applications", "POST", { candidateId: candidate.id, jobId: job.id });
  const approve = data => request("/api/candidates/" + candidate.id + "/approve", "POST", { sendEmail: false, ...data });
  const publicPath = invite => "/api/public" + new URL(invite.generatedLink).pathname;
  const field = { id: "document", label: "Upload", type: "FILE", required: true, options: [] };
  const intro = await request("/api/tests", "POST", { title: "Intro", purpose: "INFO_FORM", questions: [{ question: "Attachment", type: "FIELDS", options: [field] }] });
  const exam = await request("/api/tests", "POST", { title: "Assessment", questions: [{ question: "Choose", type: "MCQ", options: ["A", "B"], correctOption: "A", marks: 3 }] });
  const introInvite = await approve({ formType: "INTRO", testId: intro.id });
  const examInvite = await approve({ formType: "TEST", testId: exam.id, sendEmail: true });
  assert.equal(examInvite.emailSent, true);
  assert.match(introInvite.generatedLink, /\/test\//);
  const introUrl = publicPath(introInvite);
  const content = await request(introUrl);
  const answer = value => ({ answers: { [content.questions[0].id]: { document: value } } });
  await request(introUrl, "POST", answer(""), { status: 400 });
  await request(introUrl, "POST", answer("invalid file"), { status: 400 });
  const upload = JSON.stringify({ name: "sample.txt", data: "data:text/plain;base64,dGVzdA==" });
  const introReceipt = await request(introUrl, "POST", answer(upload), { auth: false });
  assert.ok(!("score" in introReceipt));
  const summary = await request("/api/submissions/" + introInvite.submissionId);
  const attachment = JSON.parse(JSON.parse(summary.answers[0].answerText)[0].value);
  assert.equal(await request("/api/resumes?key=" + encodeURIComponent(attachment.storageKey)), "test");
  const profile = await request("/api/candidates/" + candidate.id);
  assert.equal(profile.introStatus, "Submitted");
  assert.equal(profile.assignedTestName, exam.title);
  const examUrl = publicPath(examInvite);
  assert.equal((await request(examUrl, "PATCH")).deadlineAt, (await request(examUrl, "PATCH")).deadlineAt);
  const paper = await request(examUrl);
  assert.ok(!("correctOption" in paper.questions[0]));
  const responses = await Promise.all([1, 2].map(() => fetch(origin + examUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: { [paper.questions[0].id]: "A" } }) })));
  assert.equal(responses.filter(r => r.ok).length, 1);
  assert.ok(responses.every(r => [200, 400, 409].includes(r.status)));
  assert.ok(!("score" in await responses.find(r => r.ok).json()));
  assert.equal((await request("/api/submissions/" + examInvite.submissionId)).score, 3);
  await request("/api/tests/" + exam.id, "PUT", { showScore: true });
  const kiosk = await approve({ formType: "TEST", testId: exam.id, mode: "WALKIN" });
  const visible = await request(publicPath(kiosk), "POST", { answers: { [paper.questions[0].id]: "B" } });
  assert.equal(visible.score, 0);
  assert.equal(visible.breakdown[0].isCorrect, false);
  const legacy = await approve({ formType: "INTRO", googleFormId: "__BUILTIN_EUPL__" });
  const legacyUrl = publicPath(legacy);
  const prefill = await request(legacyUrl);
  assert.ok(!JSON.stringify(prefill).includes("HR only"));
  const form = new FormData();
  form.set("structuredJson", JSON.stringify(prefill.eupl));
  await request(legacyUrl, "POST", form);
  await request(legacyUrl, "POST", form, { status: 409 });
  assert.equal((await request("/api/candidates/" + candidate.id)).notes, "HR only");
  assert.equal((await request("/api/submissions/" + legacy.submissionId)).status, "Submitted");
  const settings = await request("/api/settings");
  const webhook = await request("/api/webhooks/google-form", "POST", { candidateEmail: candidate.email, formType: "INFO_FORM", answers: [{ question: "Current company", answer: "Example" }] }, { auth: false, headers: { "x-webhook-secret": settings.webhookSecret } });
  assert.equal(webhook.candidateId, candidate.id);
  await request("/api/interviews", "POST", { applicationId: app.id, interviewer: "Review HR", date: "2026-12-05", time: "09:00" });
  const offer = await request("/api/offers", "POST", { candidateId: candidate.id, applicationId: app.id, designation: job.title, joiningDate: "2027-01-04" });
  const manual = new FormData();
  manual.set("file", new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" }), "manual.pdf");
  await request("/api/settings/manual", "POST", manual);
  const { manualUrl } = await request("/api/candidates/" + candidate.id + "/send-manual", "POST", { sendEmail: false });
  const ackUrl = "/api/public" + new URL(manualUrl).pathname;
  const ack = { enteredEmail: candidate.email, totalPages: 2, lastPageViewed: 2, agreed: true };
  await request(ackUrl, "POST", ack, { auth: false });
  await request(ackUrl, "POST", ack, { auth: false, status: 410 });
  for (const url of ["/", "/print/test/" + exam.id, "/print/submission/" + introInvite.submissionId, "/print/offer/" + offer.id, new URL(legacy.generatedLink).pathname, new URL(examInvite.generatedLink).pathname]) await request(url);
  console.log("Workflow checks passed on the standalone production server.");
} finally {
  if (server && server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  await rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 });
}
