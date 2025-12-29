import type { Prisma } from "@prisma/client";
import prisma from "../../libs/prisma";
import { mapUser } from "../../utils/serializers";
import { persistMultipartFile } from "../../libs/storage";

export class ProfileService {
  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User not found");
    }

    return { user: mapUser(user) };
  }

  async updateProfile(
    userId: string,
    data: { username?: string | undefined; bio?: string | undefined }
  ) {
    const updateData: Prisma.UserUpdateInput = {};

    if (typeof data.username !== "undefined") {
      updateData.username = data.username;
    }
    if (typeof data.bio !== "undefined") {
      updateData.bio = data.bio ?? null;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    return { user: mapUser(user) };
  }

  async uploadAvatar(userId: string, file: any) {
    const stored = await persistMultipartFile(file);

    const asset = await prisma.fileAsset.create({
      data: {
        filename: stored.originalName,
        mimeType: stored.mimeType,
        size: stored.size,
        url: stored.url,
      },
    });

    await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: asset.url },
    });

    return { avatarUrl: asset.url };
  }
}

export const profileService = new ProfileService();

