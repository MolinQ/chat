import type { Prisma } from "@prisma/client";
import prisma from "../../libs/prisma";
import { mapChat, mapMessage } from "../../utils/serializers";

type ChatWithRelations = Prisma.ChatGetPayload<{
  include: {
    members: { include: { user: true } };
    messages: {
      take: 1;
      orderBy: { createdAt: "desc" };
      include: {
        attachments: { include: { file: true } };
        sender: true;
        reads: true;
      };
    };
  };
}>;

export class ChatService {
  async getChats(
    userId: string,
    options: { cursor?: string; limit: number }
  ) {
    const chatQuery: Prisma.ChatFindManyArgs = {
      where: {
        members: { some: { userId } },
      },
      include: {
        members: {
          include: { user: true },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: {
            attachments: { include: { file: true } },
            sender: true,
            reads: true,
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: options.limit + 1,
    };

    if (options.cursor) {
      const cursorChat = await prisma.chat.findFirst({
        where: {
          id: options.cursor,
          members: { some: { userId } },
        },
        select: { updatedAt: true, id: true },
      });

      if (cursorChat) {
        chatQuery.where = {
          ...chatQuery.where,
          OR: [
            {
              updatedAt: { lt: cursorChat.updatedAt },
            },
            {
              updatedAt: cursorChat.updatedAt,
              id: { lt: cursorChat.id },
            },
          ],
        };
      }
    }

    const chats = (await prisma.chat.findMany(chatQuery)) as ChatWithRelations[];

    let nextCursor: string | null = null;
    if (chats.length > options.limit) {
      const next = chats.pop();
      nextCursor = next?.id ?? null;
    }

    return {
      items: chats.map((chat) => ({
        ...mapChat(chat),
        lastMessage: chat.messages[0] ? mapMessage(chat.messages[0]) : undefined,
      })),
      nextCursor,
    };
  }

  async getChat(chatId: string, userId: string) {
    const chat = await prisma.chat.findFirst({
      where: {
        id: chatId,
        members: { some: { userId } },
      },
      include: {
        members: { include: { user: true } },
      },
    });

    if (!chat) {
      throw new Error("Chat not found");
    }

    return { chat: mapChat(chat) };
  }

  async createOrGetDirectChat(userId: string, peerId: string) {
    if (peerId === userId) {
      throw new Error("Cannot create chat with yourself");
    }

    const peer = await prisma.user.findUnique({ where: { id: peerId } });
    if (!peer) {
      throw new Error("Peer not found");
    }

    const existing = await prisma.chat.findFirst({
      where: {
        type: "DIRECT",
        members: {
          some: { userId },
        },
        AND: [
          {
            members: {
              some: { userId: peerId },
            },
          },
        ],
      },
      include: {
        members: { include: { user: true } },
      },
    });

    if (existing) {
      return { chat: mapChat(existing) };
    }

    const chat = await prisma.chat.create({
      data: {
        type: "DIRECT",
        members: {
          createMany: {
            data: [{ userId }, { userId: peerId }],
          },
        },
      },
      include: {
        members: { include: { user: true } },
      },
    });

    return { chat: mapChat(chat) };
  }

  async checkMembership(chatId: string, userId: string) {
    const membership = await prisma.chatMember.findFirst({
      where: {
        chatId,
        userId,
      },
    });

    if (!membership) {
      throw new Error("Access denied");
    }

    return membership;
  }
}

export const chatService = new ChatService();

