// Enertech HR OS — Account registration (restricted to first-run setup unless ALLOW_SIGNUP=true)

import { db } from "@/lib/db";
import { buildSessionCookieHeader, createSessionToken, hashPassword } from "@/lib/auth";
import { ApiError, handle, json, readJson, str } from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

export async function POST(req: Request) {
  return handle(async () => {
    const userCount = await db.user.count();
    const allowOpenSignup = userCount === 0 || process.env.ALLOW_SIGNUP === "true";
    if (!allowOpenSignup) {
      throw new ApiError(403, "Public sign-up is disabled. Ask an existing Enertech HR admin to add your account in Settings.");
    }

    const body = await readJson<{ name?: string; email?: string; password?: string }>(req);
    const name = str(body.name).trim();
    const email = str(body.email).trim().toLowerCase();
    const password = str(body.password);

    if (!name || name.length < 2 || name.length > 100) {
      throw new ApiError(400, "Please enter your full name (2–100 characters)");
    }
    if (!email || !EMAIL_RE.test(email) || email.length > 254) {
      throw new ApiError(400, "Please enter a valid email address");
    }
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      throw new ApiError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists. Try signing in instead.");
    }

    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: { name, email, password: passwordHash },
      select: { id: true, name: true, email: true },
    });

    const token = await createSessionToken(user.id);
    const res = json(user);
    res.headers.append("Set-Cookie", buildSessionCookieHeader(req, token));
    return res;
  });
}
