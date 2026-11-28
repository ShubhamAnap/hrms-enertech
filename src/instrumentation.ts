// Enertech HR OS — Next.js instrumentation hook (runs once on server boot)

declare global {
  var __enertechGmailSyncStarted: boolean | undefined;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  try {
    const { ensureSystemDefaults, seedDemoData } = await import("@/lib/seed");

    // Always ensure WorkspaceSetting & EmailTemplates exist in production & dev
    await ensureSystemDefaults();

    const mode = process.env.SEED_DEMO_DATA;
    const allowSeed =
      mode === "false" ? false : mode === "true" ? true : process.env.NODE_ENV !== "production";

    if (allowSeed) {
      const messages: string[] = [];
      const result = await seedDemoData((msg) => messages.push(msg));
      if (result.seeded) {
        console.log("[boot] " + messages.join("\n[boot] "));
      }
    }

    // Background Gmail intake sync every 10 minutes if a Gmail account is connected
    if (!globalThis.__enertechGmailSyncStarted && process.env.DISABLE_GMAIL_BG_SYNC !== "true") {
      globalThis.__enertechGmailSyncStarted = true;
      setInterval(async () => {
        try {
          const { db } = await import("@/lib/db");
          const count = await db.gmailAccount.count();
          if (count === 0) return;
          const { syncInboxFromGmail } = await import("@/lib/gmail");
          const res = await syncInboxFromGmail(15);
          if (res.imported > 0) {
            console.log(`[gmail-sync] Imported ${res.imported} candidate(s) from ${res.websiteSenderEmail}`);
          }
        } catch (err) {
          console.error("[gmail-sync] Background sync error:", err instanceof Error ? err.message : err);
        }
      }, 10 * 60 * 1000);
    }
  } catch (err) {
    console.error("[boot] Startup hook error:", err);
  }
}
