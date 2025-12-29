import { config } from "dotenv";
import path from "node:path";
import fs from "node:fs";

config();

const rootUploadDir =
  process.env.FILE_UPLOAD_DIR ?? path.join(process.cwd(), "uploads");

if (!fs.existsSync(rootUploadDir)) {
  fs.mkdirSync(rootUploadDir, { recursive: true });
}

const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PORT: Number(process.env.PORT ?? 3000),
  HOST: process.env.HOST ?? "0.0.0.0",
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? "dev-access-token-secret",
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ?? "dev-refresh-token-secret",
  ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL ?? "15m",
  REFRESH_TOKEN_TTL: Number(process.env.REFRESH_TOKEN_TTL ?? 60 * 60 * 24 * 7),
  COOKIE_SECRET: process.env.COOKIE_SECRET ?? "dev-cookie-secret",
  CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:5173",
  FILE_UPLOAD_DIR: rootUploadDir,
};

export default env;
