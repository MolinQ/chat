import type { Prisma } from "@prisma/client";
import prisma from "../../libs/prisma";
import { hashPassword, verifyPassword } from "../../libs/password";
import { mapUser } from "../../utils/serializers";
import type { FastifyInstance, FastifyReply } from "fastify";
import { issueSession, revokeSession, clearAuthCookies, hashToken, REFRESH_COOKIE, ACCESS_COOKIE } from "./session";

export class UserService {
  async register(
    data: { email: string; username: string; password: string; bio?: string | undefined },
    app: FastifyInstance,
    reply: FastifyReply
  ) {
    const passwordHash = await hashPassword(data.password);

    try {
      const user = await prisma.user.create({
        data: {
          email: data.email,
          username: data.username,
          passwordHash,
          bio: data.bio ?? null,
          status: "ONLINE",
          lastSeen: new Date(),
        },
      });

      await issueSession(app, reply, user.id);
      return { user: mapUser(user) };
    } catch (error) {
      if (this.isPrismaKnownRequestError(error) && error.code === "P2002") {
        throw new Error("Email or username already in use");
      }
      throw error;
    }
  }

  async login(
    email: string,
    password: string,
    app: FastifyInstance,
    reply: FastifyReply
  ) {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new Error("Invalid credentials");
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      throw new Error("Invalid credentials");
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { status: "ONLINE", lastSeen: new Date() },
    });

    await issueSession(app, reply, user.id);
    return { user: mapUser(updatedUser) };
  }

  async logout(
    request: { cookies?: Record<string, string | undefined> },
    app: FastifyInstance,
    reply: FastifyReply
  ) {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    let userId: string | null = null;

    try {
      const accessToken = request.cookies?.[ACCESS_COOKIE];
      if (accessToken) {
        const payload = await app.jwt.verify<{ sub: string }>(accessToken);
        userId = payload.sub;
      }
    } catch (_) {
      // Ignore invalid access token
    }

    if (!userId && refreshToken) {
      const hashed = hashToken(refreshToken);
      const existing = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashed },
        select: { userId: true },
      });
      if (existing) {
        userId = existing.userId;
      }
    }

    await revokeSession(refreshToken);
    clearAuthCookies(reply);

    if (userId) {
      const lastSeen = new Date();
      await prisma.user.update({
        where: { id: userId },
        data: { status: "OFFLINE", lastSeen },
      });

      if (app.io) {
        const updateEvent = {
          userId,
          status: "offline" as const,
          lastSeen: lastSeen.toISOString(),
        };
        app.io.emit("presence:update", updateEvent);
        const sockets = await app.io.fetchSockets();
        sockets
          .filter((s) => (s.data as { userId?: string }).userId === userId)
          .forEach((s) => s.disconnect(true));
      }
    }

    return { success: true };
  }

  async getSession(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User not found");
    }

    return { user: mapUser(user) };
  }

  async validateRefreshToken(refreshToken: string | undefined) {
    if (!refreshToken) {
      return null;
    }

    const hashed = hashToken(refreshToken);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashed },
    });

    if (!existing || existing.expiresAt < new Date()) {
      return null;
    }

    return existing;
  }

  private isPrismaKnownRequestError(
    error: unknown
  ): error is Prisma.PrismaClientKnownRequestError {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      "clientVersion" in error
    );
  }
}

export const userService = new UserService();

