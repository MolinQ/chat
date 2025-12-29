import type {
  User,
  Message,
  Chat,
  MessageAttachment,
  FileAsset,
} from "@prisma/client";

export function mapUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    status: user.status,
    lastSeen: user.lastSeen,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

type MessageWithRelations = Message & {
  attachments?: Array<
    MessageAttachment & {
      file: FileAsset;
    }
  >;
  sender?: User;
  reads?: { userId: string }[];
};

export function mapMessage(message: MessageWithRelations) {
  return {
    id: message.id,
    chatId: message.chatId,
    senderId: message.senderId,
    content: message.content,
    metadata: message.metadata,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
    sender: message.sender ? mapUser(message.sender) : undefined,
    attachments: message.attachments?.map(
      (attachment: MessageAttachment & { file: FileAsset }) => ({
      id: attachment.id,
      file: {
        id: attachment.file.id,
        filename: attachment.file.filename,
        mimeType: attachment.file.mimeType,
        size: attachment.file.size,
        url: attachment.file.url,
      },
      }),
    ),
    readBy:
      message.reads?.map((read: { userId: string }) => read.userId) ?? [],
  };
}

type ChatWithMembers = Chat & { members?: { user: User }[] };

export function mapChat(chat: ChatWithMembers) {
  return {
    id: chat.id,
    type: chat.type,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
    members: chat.members?.map((member: { user: User }) =>
      mapUser(member.user),
    ),
  };
}

