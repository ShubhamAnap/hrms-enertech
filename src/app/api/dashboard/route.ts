import { db } from "@/lib/db";
import { handle, json, requireAuth } from "@/lib/api";
import { ALL_STAGES, STAGES } from "@/lib/constants";

/** GET /api/dashboard — Enertech HR overview, pipeline, recent test submissions & activity */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);

    const [
      openJobsList,
      totalJobs,
      totalCandidates,
      totalApplications,
      upcomingInterviews,
      totalInterviews,
      pendingApprovals,
      submittedTests,
      stageGroups,
      history,
      recentSubmissions,
    ] = await Promise.all([
      db.job.findMany({ where: { status: "Open" }, select: { openings: true } }),
      db.job.count(),
      db.candidate.count(),
      db.application.count(),
      db.interview.count({ where: { status: "Scheduled" } }),
      db.interview.count(),
      db.candidate.count({ where: { approvalStatus: "Pending" } }),
      db.testSubmission.count({ where: { status: { in: ["Submitted", "Reviewed"] } } }),
      db.application.groupBy({ by: ["stage"], _count: { _all: true } }),
      db.applicationHistory.findMany({
        orderBy: { changedAt: "desc" },
        take: 10,
        include: {
          application: {
            select: {
              id: true,
              candidate: { select: { name: true } },
              job: { select: { title: true } },
            },
          },
        },
      }),
      db.testSubmission.findMany({
        where: { status: { in: ["Submitted", "Reviewed"] } },
        orderBy: { submittedAt: "desc" },
        take: 6,
        include: {
          candidate: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    const openJobs = openJobsList.length;
    const totalOpenings = openJobsList.reduce((acc, j) => acc + (j.openings || 1), 0);

    const pipeline: Record<string, number> = {};
    for (const s of ALL_STAGES) pipeline[s] = 0;
    for (const g of stageGroups) pipeline[g.stage] = g._count._all;

    const hires = pipeline["Hired"] || 0;
    const rejected = pipeline["Rejected"] || 0;

    const recentActivity = history.map((h) => ({
      id: h.id,
      candidate: h.application.candidate.name,
      job: h.application.job.title,
      previousStage: h.previousStage,
      newStage: h.newStage,
      changedAt: h.changedAt,
    }));

    return json({
      stats: {
        openJobs,
        totalOpenings,
        totalJobs,
        totalCandidates,
        totalApplications,
        upcomingInterviews,
        totalInterviews,
        pendingApprovals,
        submittedTests,
        hires,
        rejected,
      },
      pipelineStages: STAGES,
      pipeline,
      recentActivity,
      recentSubmissions,
    });
  });
}
