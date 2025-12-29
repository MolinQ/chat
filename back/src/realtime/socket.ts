import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";
import env from "../config/env";
import prisma from "../libs/prisma";
import { ACCESS_COOKIE } from "../services/auth/session";

type SocketData = {
  userId?: string;
};

export function createSocketServer(app: FastifyInstance) {
  const io = new Server(app.server, {
    cors: {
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
    },
  });

  const onlineUsers = new Set<string>();

  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie;
      const cookieToken = cookieHeader
        ?.split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${ACCESS_COOKIE}=`))
        ?.split("=")[1];
      
      if (!cookieToken) {
        next(new Error("Unauthorized"));
        return;
      }

      const payload = app.jwt.verify<{ sub: string }>(cookieToken);
      (socket.data as SocketData).userId = payload.sub;
      next();
    } catch (error) {
      next(error as Error);
    }
  });

  io.on("connection", async (socket) => {
    const userId = (socket.data as SocketData).userId;
    if (!userId) {
      socket.disconnect(true);
      return;
    }

    const wasOffline = !onlineUsers.has(userId);
    onlineUsers.add(userId);

    if (wasOffline) {
      await prisma.user.update({
        where: { id: userId },
        data: { status: "ONLINE", lastSeen: new Date() },
      });
      io.emit("presence:update", { userId, status: "online" });
    }

    socket.emit("presence:sync", {
      onlineUsers: Array.from(onlineUsers).map((id) => ({
        userId: id,
        status: "online" as const,
      })),
    });

    socket.join(`user:${userId}`);

    const memberships = await prisma.chatMember.findMany({
      where: { userId },
      select: { chatId: true },
    });
    memberships.forEach(({ chatId }) => socket.join(`chat:${chatId}`));

    socket.on("typing:start", ({ chatId }: { chatId: string }) => {
      socket.to(`chat:${chatId}`).emit("typing:start", { chatId, userId });
    });

    socket.on("typing:stop", ({ chatId }: { chatId: string }) => {
      socket.to(`chat:${chatId}`).emit("typing:stop", { chatId, userId });
    });

    socket.on("call:offer", async ({
      chatId,
      receiverId,
      offer,
      callType,
      callId,
    }: {
      chatId: string;
      receiverId: string;
      offer: unknown;
      callType?: "audio" | "video";
      callId?: string;
    }) => {
      const [callerMember, receiverMember] = await Promise.all([
        prisma.chatMember.findFirst({ where: { chatId, userId } }),
        prisma.chatMember.findFirst({ where: { chatId, userId: receiverId } }),
      ]);
      
      if (!callerMember || !receiverMember) {
        return;
      }

      const finalCallId = callId || `${chatId}-${Date.now()}`;
      io.to(`user:${receiverId}`).emit("call:offer", {
        callId: finalCallId,
        chatId,
        receiverId,
        callerId: userId,
        offer,
        callType: callType || "audio",
      });
    });

    socket.on("call:answer", ({
      callerId,
      answer,
      callId,
    }: {
      callId: string;
      chatId?: string;
      callerId: string;
      answer: unknown;
    }) => {
      io.to(`user:${callerId}`).emit("call:answer", {
        callId,
        answer,
      });
    });

    socket.on("call:iceCandidate", ({
      targetUserId,
      candidate,
    }: {
      targetUserId: string;
      candidate: unknown;
    }) => {
      io.to(`user:${targetUserId}`).emit("call:iceCandidate", {
        candidate,
      });
    });

    socket.on("call:end", ({ targetUserId }: { targetUserId: string }) => {
      io.to(`user:${targetUserId}`).emit("call:end", {});
    });

    socket.on("disconnect", async () => {
      onlineUsers.delete(userId);

      if (!onlineUsers.has(userId)) {
        const lastSeen = new Date();
        await prisma.user.update({
          where: { id: userId },
          data: { status: "OFFLINE", lastSeen },
        });
        io.emit("presence:update", {
          userId,
          status: "offline",
          lastSeen: lastSeen.toISOString(),
        });
      }
    });
  });

  app.decorate("io", io);
  return io;
}
