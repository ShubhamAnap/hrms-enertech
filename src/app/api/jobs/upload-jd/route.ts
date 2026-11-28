import { getStorage } from "@/lib/storage";
import { ApiError, handle, json, requireAuth } from "@/lib/api";

const MAX_SIZE = 15 * 1024 * 1024;
const ALLOWED = [".pdf", ".doc", ".docx"];

/** POST /api/jobs/upload-jd — upload Job Description PDF/DOC/DOCX for vacancy dispatch */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAuth(req);
    const form = await req.formData().catch(() => null);
    if (!form) throw new ApiError(400, "Expected multipart/form-data");
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "JD file is required");
    if (file.size === 0 || file.size > MAX_SIZE) {
      throw new ApiError(400, "JD file must be under 15 MB");
    }
    const filename = file.name || "jd.pdf";
    const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));
    if (!ALLOWED.includes(ext)) {
      throw new ApiError(400, "JD must be PDF, DOC, or DOCX");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const key = await getStorage().save("jds", filename, buffer);
    return json({ jdFileKey: key, jdFileName: filename }, 201);
  });
}
