import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { searchService } from "../services/search/searchService";

const usersQuery = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
});

const searchUsersQuery = z.object({
  q: z.string().min(1),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
});

export default async function searchRoutes(app: FastifyInstance) {
  app.get("/users", { preHandler: [app.authenticate] }, async (request) => {
    const query = usersQuery.parse(request.query);
    return await searchService.getAllUsers({
      ...(query.cursor && { cursor: query.cursor }),
      limit: query.limit,
    });
  });

  app.get(
    "/users/search",
    { preHandler: [app.authenticate] },
    async (request) => {
      const query = searchUsersQuery.parse(request.query);
      return await searchService.searchUsers(query.q, {
        ...(query.cursor && { cursor: query.cursor }),
        limit: query.limit,
      });
    }
  );
}
