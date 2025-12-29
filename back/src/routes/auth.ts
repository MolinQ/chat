import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  clearAuthCookies,
  refreshSession,
  REFRESH_COOKIE,
} from "../services/auth/session";
import { userService } from "../services/auth/userService";

const registerBody = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(32),
  password: z.string().min(8).max(72),
  bio: z.string().max(200).optional(),
});

const loginBody = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

export default async function authRoutes(app: FastifyInstance) {
  app.post("/auth/register", async (request, reply) => {
    try {
      const body = registerBody.parse(request.body);
      const registerData: {
        email: string;
        username: string;
        password: string;
        bio?: string;
      } = {
        email: body.email,
        username: body.username,
        password: body.password,
      };
      if (body.bio !== undefined) {
        registerData.bio = body.bio;
      }
      return await userService.register(registerData, app, reply);
    } catch (error: any) {
      if (error.message === "Email or username already in use") {
        reply.badRequest(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to register user");
      return;
    }
  });

  app.post("/auth/login", async (request, reply) => {
    try {
      const body = loginBody.parse(request.body);
      return await userService.login(body.email, body.password, app, reply);
    } catch (error: any) {
      if (error.message === "Invalid credentials") {
        reply.unauthorized(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to login");
      return;
    }
  });

  app.post("/auth/logout", async (request, reply) => {
    try {
      return await userService.logout({ cookies: request.cookies }, app, reply);
    } catch (error) {
      request.log.error(error);
      reply.internalServerError("Failed to logout");
      return;
    }
  });

  app.post("/auth/refresh", async (request, reply) => {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) {
      reply.unauthorized("Missing refresh token");
      return;
    }

    try {
      const session = await refreshSession(app, reply, refreshToken);
      return { success: true, expiresAt: session.expiresAt };
    } catch (error) {
      request.log.warn(error, "Refresh token invalid");
      clearAuthCookies(reply);
      reply.unauthorized("Invalid refresh token");
      return;
    }
  });

  app.get(
    "/auth/session",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const refreshToken = request.cookies?.[REFRESH_COOKIE];
      if (!refreshToken) {
        reply.unauthorized("Missing refresh token");
        return;
      }

      const existing = await userService.validateRefreshToken(refreshToken);
      if (!existing) {
        clearAuthCookies(reply);
        reply.unauthorized("Invalid or expired refresh token");
        return;
      }

      try {
        return await userService.getSession(request.user.sub);
      } catch (error: any) {
        if (error.message === "User not found") {
          reply.notFound(error.message);
          return;
        }
        request.log.error(error);
        reply.internalServerError("Failed to get session");
        return;
      }
    }
  );
}
