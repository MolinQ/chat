import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { profileService } from "../services/profile/profileService";

const profileBody = z
  .object({
    username: z.string().min(3).max(32).optional(),
    bio: z.string().max(200).optional(),
  })
  .refine((data) => data.username || data.bio, {
    message: "Provide at least one field to update",
  });

export default async function profileRoutes(app: FastifyInstance) {
  app.get(
    "/me",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      try {
        return await profileService.getProfile(request.user.sub);
      } catch (error: any) {
        if (error.message === "User not found") {
          reply.notFound(error.message);
          return;
        }
        request.log.error(error);
        reply.internalServerError("Failed to get profile");
        return;
      }
    }
  );

  app.get(
    "/:userId",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const params = z
        .object({
          userId: z.string().uuid(),
        })
        .parse(request.params);

      try {
        return await profileService.getProfile(params.userId);
      } catch (error: any) {
        if (error.message === "User not found") {
          reply.notFound(error.message);
          return;
        }
        request.log.error(error);
        reply.internalServerError("Failed to get profile");
        return;
      }
    }
  );

  app.patch(
    "/me",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      try {
        const body = profileBody.parse(request.body);
        const updateData: { username?: string; bio?: string } = {};
        if (body.username !== undefined) {
          updateData.username = body.username;
        }
        if (body.bio !== undefined) {
          updateData.bio = body.bio;
        }
        return await profileService.updateProfile(request.user.sub, updateData);
      } catch (error: any) {
        if (error.name === "ZodError") {
          reply.badRequest(error.message);
          return;
        }
        request.log.error(error);
        reply.internalServerError("Failed to update profile");
        return;
      }
    }
  );

  app.post(
    "/me/avatar",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      try {
        const file = await request.file();
        if (!file) {
          reply.badRequest("Avatar file is required");
          return;
        }

        return await profileService.uploadAvatar(request.user.sub, file);
      } catch (error) {
        request.log.error(error);
        reply.internalServerError("Failed to upload avatar");
        return;
      }
    }
  );
}
