import { db } from "@/lib/db";
import { handle, json, readJson, requireAuth, str } from "@/lib/api";
import { ensureSystemDefaults } from "@/lib/seed";

function sanitizeSetting(setting: Record<string, unknown> | null) {
  if (!setting) return null;
  const { googleClientSecret, ...rest } = setting;
  return {
    ...rest,
    hasGoogleClientSecret: Boolean(
      typeof googleClientSecret === "string" && googleClientSecret.trim().length > 0
    ),
  };
}

/** GET /api/settings — workspace branding & channels config */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await ensureSystemDefaults();
    const setting = await db.workspaceSetting.findUnique({ where: { id: "default" } });
    return json(sanitizeSetting(setting as unknown as Record<string, unknown> | null));
  });
}

/** PUT /api/settings — update Enertech branding, Channels, Google OAuth & webhook config */
export async function PUT(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    await ensureSystemDefaults();
    const body = await readJson<Record<string, unknown>>(req);
    const data: Record<string, string> = {};
    for (const key of [
      "companyName",
      "tagline",
      "website",
      "hrEmail",
      "recruitmentEmail",
      "websiteSenderEmail",
      "vacancyNotifyTo",
      "vacancyNotifyCc",
      "address",
      "signatoryName",
      "signatoryTitle",
      "defaultInfoFormUrl",
      "webhookSecret",
      "logoKey",
      "googleClientId",
      "googleRedirectUri",
    ] as const) {
      if (key in body) data[key] = str(body[key]);
    }

    if (body.clearGoogleOAuth === true) {
      data.googleClientId = "";
      data.googleClientSecret = "";
      data.googleRedirectUri = "";
    } else if ("googleClientSecret" in body) {
      const secret = str(body.googleClientSecret);
      if (secret.length > 0) {
        data.googleClientSecret = secret;
      }
    }

    const updated = await db.workspaceSetting.update({
      where: { id: "default" },
      data,
    });
    return json(sanitizeSetting(updated as unknown as Record<string, unknown>));
  });
}
