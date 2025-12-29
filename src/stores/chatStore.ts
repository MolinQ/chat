import { create } from "zustand";
import type { Chat, Message } from "../types";
import { api } from "../api/client";

interface ChatState {
  chats: Chat[];
  currentChatId: string | null;
  messages: Record<string, Message[]>;
  typingUsers: Record<string, Set<string>>;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  nextCursor: string | null;
  hasMore: boolean;

  loadChats: (limit?: number) => Promise<void>;
  loadMoreChats: () => Promise<void>;
  loadMessages: (
    chatId: string,
    limit?: number,
    cursor?: string
  ) => Promise<void>;
  createOrGetChat: (peerId: string) => Promise<Chat>;
  sendMessage: (chatId: string, content: string, file?: File) => Promise<void>;
  addMessage: (message: Message) => void;
  setTyping: (chatId: string, userId: string, isTyping: boolean) => void;
  markMessageRead: (chatId: string, messageId: string) => Promise<void>;
  setCurrentChat: (chatId: string | null) => void;
  clearError: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  currentChatId: null,
  messages: {},
  typingUsers: {},
  isLoading: false,
  isLoadingMore: false,
  error: null,
  nextCursor: null,
  hasMore: false,

  loadChats: async (limit: number = 20) => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.getChats(limit);
      const chatsArray = Array.isArray(response.items) ? response.items : [];

      const { usePresenceStore } = await import("./presenceStore");
      const allParticipants = chatsArray.flatMap((chat) =>
        chat.participants.map((p) => ({ id: p.id, status: p.status }))
      );
      usePresenceStore.getState().syncUsersStatus(allParticipants);

      set({
        chats: chatsArray,
        isLoading: false,
        error: null,
        nextCursor: response.nextCursor,
        hasMore: response.nextCursor !== null,
      });
    } catch (error) {
      console.error("Failed to load chats:", error);
      set({
        chats: [],
        isLoading: false,
        error: error instanceof Error ? error.message : "Failed to load chats",
        nextCursor: null,
        hasMore: false,
      });
    }
  },

  loadMoreChats: async () => {
    const { nextCursor, isLoadingMore, hasMore } = get();
    if (!hasMore || isLoadingMore || !nextCursor) return;

    set({ isLoadingMore: true });
    try {
      const response = await api.getChats(20, nextCursor);
      const newChats = Array.isArray(response.items) ? response.items : [];

      const { usePresenceStore } = await import("./presenceStore");
      const allParticipants = newChats.flatMap((chat) =>
        chat.participants.map((p) => ({ id: p.id, status: p.status }))
      );
      usePresenceStore.getState().syncUsersStatus(allParticipants);

      set((state) => ({
        chats: [...state.chats, ...newChats],
        isLoadingMore: false,
        nextCursor: response.nextCursor,
        hasMore: response.nextCursor !== null,
      }));
    } catch (error) {
      console.error("Failed to load more chats:", error);
      set({
        isLoadingMore: false,
        error:
          error instanceof Error ? error.message : "Failed to load more chats",
      });
    }
  },

  loadMessages: async (chatId: string, limit = 30, cursor?: string) => {
    try {
      const newMessages = await api.getMessages(chatId, limit, cursor);
      set((state) => {
        const existing = state.messages[chatId] || [];
        const existingIds = new Set(existing.map((m) => m.id));
        const uniqueNew = newMessages.filter((m) => !existingIds.has(m.id));
        const allMessages = cursor
          ? [...uniqueNew, ...existing]
          : [...existing, ...uniqueNew];
        allMessages.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        return {
          messages: {
            ...state.messages,
            [chatId]: allMessages,
          },
        };
      });
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : "Failed to load messages",
      });
    }
  },

  createOrGetChat: async (peerId: string) => {
    try {
      const chat = await api.createChat({ peerId });
      set((state) => {
        const exists = state.chats.find((c) => c.id === chat.id);
        if (exists) {
          const otherChats = state.chats.filter((c) => c.id !== chat.id);
          return { chats: [chat, ...otherChats] };
        }
        return { chats: [chat, ...state.chats] };
      });
      return chat;
    } catch (error) {
      throw error;
    }
  },

  sendMessage: async (chatId: string, content: string, file?: File) => {
    try {
      const message = await api.sendMessage(chatId, { content, file });
      get().addMessage(message);
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : "Failed to send message",
      });
      throw error;
    }
  },

  addMessage: (message: Message) => {
    set((state) => {
      const existing = state.messages[message.chatId] || [];
      const exists = existing.some((m) => m.id === message.id);
      if (exists) {
        const updated = existing.map((m) =>
          m.id === message.id ? message : m
        );
        updated.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        return {
          messages: {
            ...state.messages,
            [message.chatId]: updated,
          },
        };
      }
      const allMessages = [...existing, message];
      allMessages.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      return {
        messages: {
          ...state.messages,
          [message.chatId]: allMessages,
        },
      };
    });

    set((state) => {
      const chatExists = state.chats.some((c) => c.id === message.chatId);
      if (chatExists) {
        const updatedChats = state.chats.map((chat) =>
          chat.id === message.chatId
            ? { ...chat, lastMessage: message, updatedAt: message.createdAt }
            : chat
        );
        const updatedChat = updatedChats.find((c) => c.id === message.chatId);
        if (updatedChat) {
          const otherChats = updatedChats.filter(
            (c) => c.id !== message.chatId
          );
          return { chats: [updatedChat, ...otherChats] };
        }
        return { chats: updatedChats };
      } else {
        api
          .getChat(message.chatId)
          .then((chat) => {
            set((state) => {
              if (state.chats.some((c) => c.id === chat.id)) {
                return {};
              }
              return {
                chats: [
                  {
                    ...chat,
                    lastMessage: message,
                    updatedAt: message.createdAt,
                  },
                  ...state.chats,
                ],
              };
            });
          })
          .catch((error) => {
            console.error("Failed to load chat for incoming message:", error);
          });
      }
      return {};
    });
  },

  setTyping: (chatId: string, userId: string, isTyping: boolean) => {
    set((state) => {
      const typing = state.typingUsers[chatId] || new Set();
      if (isTyping) {
        typing.add(userId);
      } else {
        typing.delete(userId);
      }
      return {
        typingUsers: {
          ...state.typingUsers,
          [chatId]: typing,
        },
      };
    });
  },

  markMessageRead: async (chatId: string, messageId: string) => {
    try {
      await api.markMessageRead(chatId, { messageId });
      const { useAuthStore } = await import("./authStore");
      const userId = useAuthStore.getState().user?.id;
      if (userId) {
        set((state) => ({
          messages: {
            ...state.messages,
            [chatId]: (state.messages[chatId] || []).map((msg) =>
              msg.id === messageId
                ? {
                    ...msg,
                    readBy: [...new Set([...msg.readBy, userId])],
                  }
                : msg
            ),
          },
        }));
      }
    } catch (error) {
      console.error("Failed to mark message as read:", error);
    }
  },

  setCurrentChat: (chatId: string | null) => {
    set({ currentChatId: chatId });
  },

  clearError: () => set({ error: null }),
}));
