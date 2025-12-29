import type { Prisma } from "@prisma/client";
import type { MultipartFile } from "@fastify/multipart";
import prisma from "../../libs/prisma";
import { mapMessage } from "../../utils/serializers";
import { persistMultipartFile } from "../../libs/storage";
import { chatService } from "./chatService";

export class MessageService {
  async getMessages(
    chatId: string,
    userId: string,
    options: { cursor?: string; limit: number }
  ) {
    // Check membership first
    await chatService.checkMembership(chatId, userId);

    const messageQuery: Prisma.MessageFindManyArgs = {
      where: { chatId },
      orderBy: { createdAt: "desc" },
      take: options.limit + 1,
      include: {
        attachments: { include: { file: true } },
        sender: true,
        reads: true,
      },
    };

    if (options.cursor) {
      messageQuery.cursor = { id: options.cursor };
      messageQuery.skip = 1;
    }

    const messages = await prisma.message.findMany(messageQuery);

    let nextCursor: string | null = null;
    if (messages.length > options.limit) {
      const next = messages.pop();
      nextCursor = next?.id ?? null;
    }

    return {
      items: messages.reverse().map(mapMessage),
      nextCursor,
    };
  }

  async createMessage(
    chatId: string,
    userId: string,
    data: {
      content?: string;
      files?: MultipartFile[];
    }
  ) {
    // Check membership first
    const membership = await chatService.checkMembership(chatId, userId);

    if (!data.content && (!data.files || data.files.length === 0)) {
      throw new Error("Message content or attachments required");
    }

    const storedFiles = data.files
      ? await Promise.all(data.files.map((file) => persistMultipartFile(file)))
      : [];

    const messageData: Prisma.MessageCreateInput = {
      chat: { connect: { id: chatId } },
      sender: { connect: { id: userId } },
      content: data.content ?? null,
      reads: {
        create: {
          user: { connect: { id: userId } },
        },
      },
    };

    if (storedFiles.length) {
      messageData.attachments = {
        create: storedFiles.map((file) => ({
          file: {
            create: {
              filename: file.originalName,
              mimeType: file.mimeType,
              size: file.size,
              url: file.url,
            },
          },
        })),
      };
    }

    const message = await prisma.message.create({
      data: messageData,
      include: {
        attachments: { include: { file: true } },
        sender: true,
        reads: true,
      },
    });

    return mapMessage(message);
  }

  async markAsRead(
    chatId: string,
    messageId: string,
    userId: string
  ) {
    // Check membership first
    const membership = await chatService.checkMembership(chatId, userId);

    const message = await prisma.message.findFirst({
      where: { id: messageId, chatId },
    });

    if (!message) {
      throw new Error("Message not found");
    }

    await prisma.messageReadReceipt.upsert({
      where: {
        messageId_userId: {
          messageId,
          userId,
        },
      },
      update: { readAt: new Date() },
      create: {
        messageId,
        userId,
      },
    });

    await prisma.chatMember.update({
      where: { id: membership.id },
      data: { lastReadAt: new Date() },
    });

    return {
      chatId,
      messageId,
      userId,
    };
  }
}

export const messageService = new MessageService();

