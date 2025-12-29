import type { FastifyInstance } from "fastify";
import type { MultipartFile } from "@fastify/multipart";
import { z } from "zod";
import { chatService } from "../services/chat/chatService";
import { messageService } from "../services/chat/messageService";

const chatIdParams = z.object({
  chatId: z.string().uuid(),
});

const createChatBody = z.object({
  peerId: z.string().uuid(),
});

const chatsQuery = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
});

const messagesQuery = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().min(1).max(100).default(30),
});

const readBody = z.object({
  messageId: z.string().uuid(),
});

export default async function chatRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/", async (request) => {
    const query = chatsQuery.parse(request.query);
    return await chatService.getChats(request.user.sub, {
      ...(query.cursor && { cursor: query.cursor }),
      limit: query.limit,
    });
  });

  app.post("/", async (request, reply) => {
    try {
      const body = createChatBody.parse(request.body);
      return await chatService.createOrGetDirectChat(
        request.user.sub,
        body.peerId
      );
    } catch (error: any) {
      if (
        error.message === "Cannot create chat with yourself" ||
        error.message === "Peer not found"
      ) {
        reply.badRequest(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to create chat");
      return;
    }
  });

  app.get("/:chatId", async (request, reply) => {
    try {
      const params = chatIdParams.parse(request.params);
      return await chatService.getChat(params.chatId, request.user.sub);
    } catch (error: any) {
      if (error.message === "Chat not found") {
        reply.notFound(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to get chat");
      return;
    }
  });

  app.get("/:chatId/messages", async (request, reply) => {
    try {
      const params = chatIdParams.parse(request.params);
      const query = messagesQuery.parse(request.query);
      return await messageService.getMessages(params.chatId, request.user.sub, {
        ...(query.cursor && { cursor: query.cursor }),
        limit: query.limit,
      });
    } catch (error: any) {
      if (error.message === "Access denied") {
        reply.forbidden(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to get messages");
      return;
    }
  });

  app.post("/:chatId/messages", async (request, reply) => {
    try {
      const params = chatIdParams.parse(request.params);
      let content: string | undefined;
      const files: MultipartFile[] = [];

      if (request.isMultipart()) {
        for await (const part of request.parts()) {
          if (part.type === "file") {
            files.push(part as MultipartFile);
          } else if (part.type === "field" && part.fieldname === "content") {
            content = String(part.value);
          }
        }
      } else {
        const body = z
          .object({
            content: z.string().min(1),
          })
          .parse(request.body);
        content = body.content;
      }

      const messageData: { content?: string; files?: MultipartFile[] } = {};
      if (content) {
        messageData.content = content;
      }
      if (files.length > 0) {
        messageData.files = files;
      }

      const message = await messageService.createMessage(
        params.chatId,
        request.user.sub,
        messageData
      );

      app.io.to(`chat:${params.chatId}`).emit("message:new", message);

      reply.code(201);
      return { message };
    } catch (error: any) {
      if (
        error.message === "Access denied" ||
        error.message === "Message content or attachments required"
      ) {
        reply.badRequest(error.message);
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to create message");
      return;
    }
  });

  app.post("/:chatId/read", async (request, reply) => {
    try {
      const params = chatIdParams.parse(request.params);
      const body = readBody.parse(request.body);

      const result = await messageService.markAsRead(
        params.chatId,
        body.messageId,
        request.user.sub
      );

      app.io.to(`chat:${params.chatId}`).emit("message:read", result);

      return { success: true };
    } catch (error: any) {
      if (
        error.message === "Access denied" ||
        error.message === "Message not found"
      ) {
        if (error.message === "Access denied") {
          reply.forbidden(error.message);
        } else {
          reply.notFound(error.message);
        }
        return;
      }
      request.log.error(error);
      reply.internalServerError("Failed to mark message as read");
      return;
    }
  });
}
