// Enertech HR OS — Unified Database Storage Driver (PostgreSQL BYTEA / SQLite BLOB via Prisma)
// Stores all resumes, JDs, and uploaded logos inside the single database for atomic backups & zero extra storage services.

import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export interface StorageDriver {
  /** Persist bytes and return the storage key. */
  save(scope: string, filename: string, data: Buffer, tx?: Prisma.TransactionClient): Promise<string>;
  /** Read bytes for a storage key. Returns null when not found. */
  read(key: string): Promise<Buffer | null>;
  /** Delete a stored object. Safe to call for missing keys. */
  delete(key: string): Promise<void>;
  /** Normalize an original filename into a safe on-disk/storage name. */
  sanitize(filename: string): string;
}

function guessMime(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop() || "";
  const map: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    svg: "image/svg+xml",
    webp: "image/webp",
  };
  return map[ext] || "application/octet-stream";
}

class DatabaseStorage implements StorageDriver {
  private legacyLocalDir: string;

  constructor() {
    this.legacyLocalDir = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
  }

  sanitize(filename: string): string {
    return (
      filename
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(-80) || "file"
    );
  }

  async save(scope: string, filename: string, data: Buffer, tx: Prisma.TransactionClient = db): Promise<string> {
    const safeName = this.sanitize(filename);
    const key = `${scope}/${randomUUID()}-${safeName}`;
    await tx.storedFile.create({
      data: {
        key,
        scope,
        filename: safeName,
        mimeType: guessMime(safeName),
        size: data.length,
        data: new Uint8Array(data),
      },
    });
    return key;
  }

  async read(key: string): Promise<Buffer | null> {
    const record = await db.storedFile.findUnique({
      where: { key },
      select: { data: true },
    });
    if (record?.data) {
      return Buffer.from(record.data);
    }
    // Fallback to legacy local filesystem if file existed prior to DB storage migration
    try {
      const abs = path.resolve(this.legacyLocalDir, key);
      if (!abs.startsWith(path.resolve(this.legacyLocalDir) + path.sep)) return null;
      return await fs.readFile(abs);
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    await db.storedFile.deleteMany({ where: { key } }).catch(() => {});
    try {
      const abs = path.resolve(this.legacyLocalDir, key);
      if (abs.startsWith(path.resolve(this.legacyLocalDir) + path.sep)) {
        await fs.unlink(abs);
      }
    } catch {
      // ignore missing local files
    }
  }
}

let driver: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  if (!driver) {
    driver = new DatabaseStorage();
  }
  return driver;
}
