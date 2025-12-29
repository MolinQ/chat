import fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyCookie from "@fastify/cookie";
import fastifyMultipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import fastifyJwt from "@fastify/jwt";
import path from "node:path";
import env from "./config/env";
import authRoutes from "./routes/auth";
import profileRoutes from "./routes/profile";
import chatRoutes from "./routes/chats";
import searchRoutes from "./routes/search";
import { createSocketServer } from "./realtime/socket";
import httpErrors from "./plugins/httpErrors";
import { ACCESS_COOKIE } from "./services/auth/session";

export async function buildApp() {
  const app = fastify({
    logger: true,
  });

  await app.register(fastifyCors, {
    origin: (origin, callback) => {
      const allowedOrigins = [
        env.CLIENT_URL,
        ...(process.env.ALLOWED_ORIGINS ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
        "http://localhost",
        "http://localhost:80",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1",
        "http://127.0.0.1:80",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
      ];

      const localNetworkPattern =
        /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/;

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        localNetworkPattern.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  });

  await app.register(fastifyCookie, {
    secret: env.COOKIE_SECRET,
  });

  await app.register(httpErrors);

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 25 * 1024 * 1024,
    },
  });

  await app.register(fastifyStatic, {
    root: path.resolve(env.FILE_UPLOAD_DIR),
    prefix: "/uploads/",
    decorateReply: false,
  });

  await app.register(fastifyJwt, {
    secret: env.JWT_ACCESS_SECRET,
    cookie: {
      cookieName: ACCESS_COOKIE,
      signed: false,
    },
  });

  app.decorate("authenticate", async (request, _reply) => {
    await request.jwtVerify();
  });

  createSocketServer(app);

  app.register(authRoutes);
  app.register(profileRoutes, { prefix: "/profiles" });
  app.register(chatRoutes, { prefix: "/chats" });
  app.register(searchRoutes, { prefix: "/search" });

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}
