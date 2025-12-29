import type { MultipartFile } from "@fastify/multipart";
import path from "node:path";
import crypto from "node:crypto";
import { writeFile } from "node:fs/promises";
import env from "../config/env";

export type StoredFile = {
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  path: string;
};

export async function persistMultipartFile(
  part: MultipartFile
): Promise<StoredFile> {
  const originalName = part.filename ?? "file";
  const storedName = `${Date.now()}-${crypto.randomUUID()}-${originalName}`;
  const mimeType = part.mimetype ?? "application/octet-stream";

  let size = 0;
  const chunks: Buffer[] = [];

  for await (const chunk of part.file) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    chunks.push(buffer);
    size += buffer.length;
  }

  const fileBuffer = Buffer.concat(chunks);

  const diskPath = path.join(env.FILE_UPLOAD_DIR, storedName);
  await writeFile(diskPath, fileBuffer);

  return {
    originalName,
    mimeType,
    size,
    url: `/uploads/${storedName}`,
    path: diskPath,
  };
}
