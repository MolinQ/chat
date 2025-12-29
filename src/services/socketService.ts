import { io, Socket } from "socket.io-client";
import type {
  TypingEvent,
  MessageNewEvent,
  MessageReadEvent,
  CallOffer,
  CallAnswer,
  CallIceCandidate,
  CallEnd,
} from "../types";
import { useChatStore } from "../stores/chatStore";
import { usePresenceStore } from "../stores/presenceStore";
import { useCallStore } from "../stores/callStore";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

class SocketService {
  private socket: Socket | null = null;

  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    this.socket = io(API_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    this.setupEventHandlers();
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on("connect", () => {
      console.log("Socket connected");
    });

    this.socket.on("disconnect", () => {
      console.log("Socket disconnected");
      usePresenceStore.setState({ socketSynced: false });
    });

    // Presence
    this.socket.on(
      "presence:update",
      (data: { userId: string; status: string; lastSeen?: string }) => {
        usePresenceStore
          .getState()
          .updatePresence(
            data.userId,
            data.status === "online" ? "online" : "offline",
            data.lastSeen
          );
      }
    );

    this.socket.on(
      "presence:sync",
      (data: { onlineUsers: Array<{ userId: string; status: string }> }) => {
        const users = (data.onlineUsers || []).map((u) => ({
          id: u.userId,
          status: (u.status === "online" ? "online" : "offline") as
            | "online"
            | "offline",
        }));
        usePresenceStore.getState().syncUsersStatus(users, true);
      }
    );

    // Typing
    this.socket.on("typing:start", (data: TypingEvent) => {
      useChatStore.getState().setTyping(data.chatId, data.userId, true);
    });

    this.socket.on("typing:stop", (data: TypingEvent) => {
      useChatStore.getState().setTyping(data.chatId, data.userId, false);
    });

    // Messages
    this.socket.on("message:new", (data: MessageNewEvent) => {
      useChatStore.getState().addMessage(data);
    });

    this.socket.on("message:read", (data: MessageReadEvent) => {
      const { messages } = useChatStore.getState();
      const chatMessages = messages[data.chatId] || [];
      const message = chatMessages.find((m) => m.id === data.messageId);
      if (message && !message.readBy.includes(data.userId)) {
        useChatStore.setState((state) => ({
          messages: {
            ...state.messages,
            [data.chatId]: chatMessages.map((m) =>
              m.id === data.messageId
                ? { ...m, readBy: [...m.readBy, data.userId] }
                : m
            ),
          },
        }));
      }
    });

    // Calls
    this.socket.on("call:offer", (data: CallOffer) => {
      const callerId = data.callerId || data.receiverId;
      useCallStore.getState().setCallState({
        callId: data.callId || `${data.chatId}-${Date.now()}`,
        chatId: data.chatId,
        remoteUserId: callerId,
        callType: data.callType || "audio",
        status: "ringing",
        isVideoEnabled: false,
      });
      window.dispatchEvent(
        new CustomEvent("call:incoming", {
          detail: { ...data, senderId: callerId },
        })
      );
    });

    this.socket.on("call:answer", (data: CallAnswer) => {
      window.dispatchEvent(new CustomEvent("call:answered", { detail: data }));
    });

    this.socket.on("call:iceCandidate", (data: CallIceCandidate) => {
      window.dispatchEvent(
        new CustomEvent("call:iceCandidate", { detail: data })
      );
    });

    this.socket.on("call:end", (data: CallEnd) => {
      window.dispatchEvent(new CustomEvent("call:ended", { detail: data }));
    });
  }

  // Emit methods
  startTyping(chatId: string): void {
    this.socket?.emit("typing:start", { chatId });
  }

  stopTyping(chatId: string): void {
    this.socket?.emit("typing:stop", { chatId });
  }

  sendCallOffer(data: CallOffer): void {
    this.socket?.emit("call:offer", data);
  }

  sendCallAnswer(data: {
    callId: string;
    chatId: string;
    answer: unknown;
    callerId: string;
  }): void {
    this.socket?.emit("call:answer", data);
  }

  sendIceCandidate(data: { targetUserId: string; candidate: unknown }): void {
    this.socket?.emit("call:iceCandidate", data);
  }

  endCall(data: { targetUserId: string }): void {
    this.socket?.emit("call:end", data);
  }

  // Убрали markMessageRead - теперь используется REST API напрямую
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export const socketService = new SocketService();
