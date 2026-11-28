import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { ApiError, handle, json, readJson, requireAuth, str } from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** GET /api/users — list HR team accounts */
export async function GET(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const users = await db.user.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    return json(users);
  });
}

/** POST /api/users — HR admin creates a teammate account */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const body = await readJson<{ name?: string; email?: string; password?: string }>(req);
    const name = str(body.name).trim();
    const email = str(body.email).trim().toLowerCase();
    const password = str(body.password);

    if (!name || name.length < 2) throw new ApiError(400, "Name is required");
    if (!email || !EMAIL_RE.test(email)) throw new ApiError(400, "Valid email is required");
    if (!password || password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");

    const dup = await db.user.findUnique({ where: { email } });
    if (dup) throw new ApiError(409, "An account with this email already exists");

    const passwordHash = await hashPassword(password);
    const created = await db.user.create({
      data: { name, email, password: passwordHash },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    return json(created, 201);
  });
}

/** DELETE /api/users?id=... — remove teammate account (cannot delete self) */
export async function DELETE(req: Request) {
  return handle(async () => {
    const me = await requireAuth(req);
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id) throw new ApiError(400, "User ID is required");
    if (id === me.id) throw new ApiError(400, "You cannot delete your own active account");
    await db.user.delete({ where: { id } });
    return json({ ok: true });
  });
}
