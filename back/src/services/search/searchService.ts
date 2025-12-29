import type { Prisma } from "@prisma/client";
import prisma from "../../libs/prisma";
import { mapUser } from "../../utils/serializers";

export class SearchService {
  async getAllUsers(options: { cursor?: string; limit: number }) {
    const userQuery: Prisma.UserFindManyArgs = {
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.limit + 1,
    };

    if (options.cursor) {
      const cursorUser = await prisma.user.findUnique({
        where: { id: options.cursor },
        select: { createdAt: true, id: true },
      });

      if (cursorUser) {
        userQuery.where = {
          OR: [
            {
              createdAt: { lt: cursorUser.createdAt },
            },
            {
              createdAt: cursorUser.createdAt,
              id: { lt: cursorUser.id },
            },
          ],
        };
      }
    }

    const users = await prisma.user.findMany(userQuery);

    let nextCursor: string | null = null;
    if (users.length > options.limit) {
      const next = users.pop();
      nextCursor = next?.id ?? null;
    }

    return {
      items: users.map(mapUser),
      nextCursor,
    };
  }

  async searchUsers(query: string, options: { cursor?: string; limit: number }) {
    const userQuery: Prisma.UserFindManyArgs = {
      where: {
        OR: [
          { username: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.limit + 1,
    };

    if (options.cursor) {
      const cursorUser = await prisma.user.findUnique({
        where: { id: options.cursor },
        select: { createdAt: true, id: true },
      });

      if (cursorUser) {
        userQuery.where = {
          AND: [
            {
              OR: [
                { username: { contains: query, mode: "insensitive" } },
                { email: { contains: query, mode: "insensitive" } },
              ],
            },
            {
              OR: [
                {
                  createdAt: { lt: cursorUser.createdAt },
                },
                {
                  createdAt: cursorUser.createdAt,
                  id: { lt: cursorUser.id },
                },
              ],
            },
          ],
        };
      }
    }

    const users = await prisma.user.findMany(userQuery);

    let nextCursor: string | null = null;
    if (users.length > options.limit) {
      const next = users.pop();
      nextCursor = next?.id ?? null;
    }

    return {
      items: users.map(mapUser),
      nextCursor,
    };
  }
}

export const searchService = new SearchService();

