export type User = {
  id: string;
  username: string;
  email: string;
  bio?: string;
  avatarUrl?: string;
  status: "online" | "offline";
  lastSeen?: string;
  createdAt: string;
  updatedAt: string;
};

export type UserProfile = {
  id: string;
  username: string;
  email: string;
  bio?: string;
  avatarUrl?: string;
  status: "online" | "offline";
  lastSeen?: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  username: string;
  password: string;
  bio?: string;
};

export type AuthResponse = {
  user: User;
};

export type SessionResponse = {
  user: User;
};

export type Chat = {
  id: string;
  type: "direct";
  participants: User[];
  lastMessage?: Message;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ChatsResponse = {
  items: Chat[];
  nextCursor: string | null;
};

export type MessagesResponse = {
  items: Message[];
  nextCursor: string | null;
};

export type UsersResponse = {
  items: UserProfile[];
  nextCursor: string | null;
};

export type Message = {
  id: string;
  chatId: string;
  senderId: string;
  content: string | null;
  fileId?: string;
  file?: FileAsset;
  attachments?: Array<{
    id: string;
    file: FileAsset;
  }>;
  readBy: string[];
  createdAt: string;
  updatedAt: string;
  sender?: User;
};

export type FileAsset = {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

export type CreateChatRequest = {
  peerId: string;
};

export type SendMessageRequest = {
  content: string;
  file?: File;
};

export type MarkReadRequest = {
  messageId: string;
};

export type PresenceUpdateEvent = {
  userId: string;
  status: "online" | "offline";
  lastSeen?: string;
};

export type TypingEvent = {
  chatId: string;
  userId: string;
};

export type MessageNewEvent = Message;

export type MessageReadEvent = {
  chatId: string;
  messageId: string;
  userId: string;
};

export type CallType = "audio" | "video";

export type CallOffer = {
  callId?: string;
  chatId: string;
  receiverId: string;
  callerId?: string;
  offer: RTCSessionDescriptionInit;
  callType?: CallType;
};

export type CallAnswer = {
  callId: string;
  answer: RTCSessionDescriptionInit;
};

export type CallIceCandidate = {
  candidate: RTCIceCandidateInit;
};

export type CallEnd = {};

export type CallState = {
  callId: string | null;
  chatId: string | null;
  remoteUserId: string | null;
  callType: CallType;
  status: "idle" | "calling" | "ringing" | "in-call" | "ended";
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoEnabled: boolean;
};
