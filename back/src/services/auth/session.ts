import crypto from "node:crypto";
import type { FastifyInstance, FastifyReply } from "fastify";
import env from "../../config/env";
import prisma from "../../libs/prisma";

export const ACCESS_COOKIE = "accessToken";
export const REFRESH_COOKIE = "refreshToken";

const cookieBase = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
};

export const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

export async function issueSession(
  app: FastifyInstance,
  reply: FastifyReply,
  userId: string
) {
  const accessToken = app.jwt.sign(
    { sub: userId },
    { expiresIn: env.ACCESS_TOKEN_TTL }
  );
  const refreshToken = crypto.randomUUID() + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL * 1000);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    },
  });

  reply.setCookie(ACCESS_COOKIE, accessToken, {
    ...cookieBase,
    maxAge: env.REFRESH_TOKEN_TTL,
  });
  reply.setCookie(REFRESH_COOKIE, refreshToken, {
    ...cookieBase,
    maxAge: env.REFRESH_TOKEN_TTL,
  });

  return { accessToken, refreshToken, expiresAt };
}

export async function refreshSession(
  app: FastifyInstance,
  reply: FastifyReply,
  refreshToken: string
) {
  const hashed = hashToken(refreshToken);

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.refreshToken.findUnique({
      where: { tokenHash: hashed },
    });

    if (!existing || existing.expiresAt < new Date()) {
      throw new Error("Invalid refresh token");
    }

    await tx.refreshToken.delete({ where: { id: existing.id } });

    return existing.userId;
  });

  return issueSession(app, reply, result);
}

export async function revokeSession(refreshToken: string | undefined) {
  if (!refreshToken) return;
  const hashed = hashToken(refreshToken);
  await prisma.refreshToken.deleteMany({
    where: {
      tokenHash: hashed,
    },
  });
}

export function clearAuthCookies(reply: FastifyReply) {
  const cookieOptions = {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
  };
  reply.clearCookie(ACCESS_COOKIE, cookieOptions);
  reply.clearCookie(REFRESH_COOKIE, cookieOptions);
}
