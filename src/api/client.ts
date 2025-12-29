import type {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  SessionResponse,
  UserProfile,
  Chat,
  Message,
  CreateChatRequest,
  SendMessageRequest,
  MarkReadRequest,
  ChatsResponse,
  UsersResponse,
  MessagesResponse,
} from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

let isRefreshing = false;
let refreshPromise: Promise<void> | null = null;

async function refreshToken(): Promise<void> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
  retryCount = 0
): Promise<Response> {
  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (response.status === 401 && retryCount === 0) {
    try {
      await refreshToken();
      return fetchWithAuth(url, options, 1);
    } catch (error) {
      if (typeof window !== "undefined") {
        const { useAuthStore } = await import("../stores/authStore");
        useAuthStore.getState().logout();
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
      throw error;
    }
  }

  return response;
}

async function fetchWithAuthMultipart(
  url: string,
  formData: FormData,
  options: RequestInit = {},
  retryCount = 0
): Promise<Response> {
  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    method: options.method || "POST",
    credentials: "include",
    body: formData,
  });

  if (response.status === 401 && retryCount === 0) {
    try {
      await refreshToken();
      return fetchWithAuthMultipart(url, formData, options, 1);
    } catch (error) {
      if (typeof window !== "undefined") {
        const { useAuthStore } = await import("../stores/authStore");
        useAuthStore.getState().logout();
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
      throw error;
    }
  }

  return response;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const error = await response.json();
      errorMessage = error.message || error.error || errorMessage;
    } catch {}
    throw new Error(errorMessage);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new Error("Failed to parse response");
  }
}

export const api = {
  async login(body: LoginRequest): Promise<AuthResponse> {
    const response = await fetchWithAuth("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const data = await handleResponse<{ user: any }>(response);
    const user = data.user;
    return {
      user: {
        ...user,
        status:
          user.status === "ONLINE"
            ? "online"
            : user.status === "OFFLINE"
            ? "offline"
            : user.status?.toLowerCase() || "offline",
      },
    };
  },

  async register(body: RegisterRequest): Promise<AuthResponse> {
    const response = await fetchWithAuth("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const data = await handleResponse<{ user: any }>(response);
    const user = data.user;
    return {
      user: {
        ...user,
        status:
          user.status === "ONLINE"
            ? "online"
            : user.status === "OFFLINE"
            ? "offline"
            : user.status?.toLowerCase() || "offline",
      },
    };
  },

  async logout(): Promise<void> {
    await fetchWithAuth("/auth/logout", {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async refresh(): Promise<void> {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error("Failed to refresh token");
    }
  },

  async getSession(): Promise<SessionResponse> {
    const response = await fetchWithAuth("/auth/session");
    const data = await handleResponse<{ user: any }>(response);
    const user = data.user;
    return {
      user: {
        ...user,
        status:
          user.status === "ONLINE"
            ? "online"
            : user.status === "OFFLINE"
            ? "offline"
            : user.status?.toLowerCase() || "offline",
      },
    };
  },

  async getMyProfile(): Promise<UserProfile> {
    const response = await fetchWithAuth("/profiles/me");
    const data = await handleResponse<{ user: any }>(response);
    const user = data.user;
    return {
      ...user,
      status:
        user.status === "ONLINE"
          ? "online"
          : user.status === "OFFLINE"
          ? "offline"
          : user.status?.toLowerCase() || "offline",
    };
  },

  async updateProfile(data: {
    username?: string;
    bio?: string;
  }): Promise<UserProfile> {
    const response = await fetchWithAuth("/profiles/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    const responseData = await handleResponse<{ user: any }>(response);
    const user = responseData.user;
    return {
      ...user,
      status:
        user.status === "ONLINE"
          ? "online"
          : user.status === "OFFLINE"
          ? "offline"
          : user.status?.toLowerCase() || "offline",
    };
  },

  async uploadAvatar(file: File): Promise<UserProfile> {
    const formData = new FormData();
    formData.append("avatar", file);
    const response = await fetchWithAuthMultipart(
      "/profiles/me/avatar",
      formData,
      { method: "POST" }
    );
    const data = await handleResponse<{ avatarUrl: string }>(response);
    const profile = await this.getMyProfile();
    return { ...profile, avatarUrl: data.avatarUrl };
  },

  async getUserProfile(userId: string): Promise<UserProfile> {
    const response = await fetchWithAuth(`/profiles/${userId}`);
    const data = await handleResponse<{ user: any }>(response);
    const user = data.user;
    return {
      ...user,
      status:
        user.status === "ONLINE"
          ? "online"
          : user.status === "OFFLINE"
          ? "offline"
          : user.status?.toLowerCase() || "offline",
    };
  },

  async searchUsers(
    query?: string,
    limit: number = 20,
    cursor?: string
  ): Promise<UsersResponse> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (cursor) params.append("cursor", cursor);

    let url: string;
    if (query && query.trim()) {
      params.append("q", query.trim());
      url = `/search/users/search?${params.toString()}`;
    } else {
      url = `/search/users?${params.toString()}`;
    }

    const response = await fetchWithAuth(url);
    const data = await handleResponse<{
      items: any[];
      nextCursor: string | null;
    }>(response);

    const users = (data.items || []).map((user: any) => ({
      ...user,
      status:
        user.status === "ONLINE"
          ? "online"
          : user.status === "OFFLINE"
          ? "offline"
          : user.status?.toLowerCase() || "offline",
    }));

    return {
      items: users,
      nextCursor: data.nextCursor || null,
    };
  },

  async getChats(limit: number = 20, cursor?: string): Promise<ChatsResponse> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (cursor) params.append("cursor", cursor);
    const response = await fetchWithAuth(`/chats?${params.toString()}`);
    const data = await handleResponse<{
      items: any[];
      nextCursor: string | null;
    }>(response);

    const chats = (data.items || []).map((chatData: any) => {
      const participants = Array.isArray(chatData.members)
        ? chatData.members.map((m: any) => ({
            ...m,
            status:
              m.status === "ONLINE"
                ? "online"
                : m.status === "OFFLINE"
                ? "offline"
                : m.status?.toLowerCase() || "offline",
          }))
        : Array.isArray(chatData.participants)
        ? chatData.participants.map((p: any) => ({
            ...p,
            status:
              p.status === "ONLINE"
                ? "online"
                : p.status === "OFFLINE"
                ? "offline"
                : p.status?.toLowerCase() || "offline",
          }))
        : [];

      return {
        id: chatData.id,
        type: "direct" as const,
        participants: participants,
        lastMessage: chatData.lastMessage,
        unreadCount: chatData.unreadCount || 0,
        createdAt: chatData.createdAt,
        updatedAt: chatData.updatedAt,
      };
    });

    return {
      items: chats,
      nextCursor: data.nextCursor || null,
    };
  },

  async createChat(body: CreateChatRequest): Promise<Chat> {
    const response = await fetchWithAuth("/chats", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const data = await handleResponse<any>(response);

    console.log("createChat raw response:", data);

    let chatData: any = null;
    if (data && typeof data === "object") {
      if ("chat" in data && data.chat) {
        chatData = data.chat;
      } else if ("data" in data && data.data) {
        chatData = data.data;
      } else if ("id" in data) {
        chatData = data;
      }
    }

    if (!chatData) {
      console.error("Invalid chat response structure:", data);
      throw new Error("Chat response is invalid or missing chat data");
    }

    if (!chatData.id) {
      console.error("Chat missing id field:", chatData);
      throw new Error("Chat response missing id field");
    }

    const participants = Array.isArray(chatData.members)
      ? chatData.members.map((m: any) => ({
          ...m,
          status:
            m.status === "ONLINE"
              ? "online"
              : m.status === "OFFLINE"
              ? "offline"
              : m.status?.toLowerCase() || "offline",
        }))
      : Array.isArray(chatData.participants)
      ? chatData.participants.map((p: any) => ({
          ...p,
          status:
            p.status === "ONLINE"
              ? "online"
              : p.status === "OFFLINE"
              ? "offline"
              : p.status?.toLowerCase() || "offline",
        }))
      : [];

    const chat: Chat = {
      id: chatData.id,
      type: "direct" as const,
      participants: participants,
      lastMessage: chatData.lastMessage,
      unreadCount: chatData.unreadCount || 0,
      createdAt: chatData.createdAt,
      updatedAt: chatData.updatedAt,
    };

    return chat;
  },

  async getChat(chatId: string): Promise<Chat> {
    const response = await fetchWithAuth(`/chats/${chatId}`);
    const chatData = await handleResponse<any>(response);

    const participants = Array.isArray(chatData.members)
      ? chatData.members.map((m: any) => ({
          ...m,
          status:
            m.status === "ONLINE"
              ? "online"
              : m.status === "OFFLINE"
              ? "offline"
              : m.status?.toLowerCase() || "offline",
        }))
      : Array.isArray(chatData.participants)
      ? chatData.participants.map((p: any) => ({
          ...p,
          status:
            p.status === "ONLINE"
              ? "online"
              : p.status === "OFFLINE"
              ? "offline"
              : p.status?.toLowerCase() || "offline",
        }))
      : [];

    const chat: Chat = {
      id: chatData.id,
      type: chatData.type === "DIRECT" ? "direct" : "direct",
      participants: participants,
      lastMessage: chatData.lastMessage,
      unreadCount: chatData.unreadCount || 0,
      createdAt: chatData.createdAt,
      updatedAt: chatData.updatedAt,
    };

    return chat;
  },

  async getMessages(
    chatId: string,
    limit: number = 30,
    cursor?: string
  ): Promise<Message[]> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (cursor) params.append("cursor", cursor);
    const response = await fetchWithAuth(
      `/chats/${chatId}/messages?${params.toString()}`
    );
    const data = await handleResponse<MessagesResponse>(response);
    const messages = (data.items || []).map((msg: any) => {
      const sender = msg.sender
        ? {
            ...msg.sender,
            status:
              msg.sender.status === "ONLINE"
                ? "online"
                : msg.sender.status === "OFFLINE"
                ? "offline"
                : msg.sender.status?.toLowerCase() || "offline",
          }
        : undefined;

      if (
        msg.attachments &&
        Array.isArray(msg.attachments) &&
        msg.attachments.length > 0
      ) {
        return {
          ...msg,
          sender,
          file: msg.attachments[0].file,
          content: msg.content || null,
        };
      }
      return {
        ...msg,
        sender,
        content: msg.content || null,
      };
    });
    return messages;
  },

  async sendMessage(
    chatId: string,
    body: SendMessageRequest
  ): Promise<Message> {
    let data: { message: any };
    if (body.file) {
      const formData = new FormData();
      formData.append("content", body.content || "");
      formData.append("file", body.file);
      const response = await fetchWithAuthMultipart(
        `/chats/${chatId}/messages`,
        formData,
        { method: "POST" }
      );
      data = await handleResponse<{ message: any }>(response);
    } else {
      const response = await fetchWithAuth(`/chats/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: body.content }),
      });
      data = await handleResponse<{ message: any }>(response);
    }
    const msg = data.message;
    const sender = msg.sender
      ? {
          ...msg.sender,
          status:
            msg.sender.status === "ONLINE"
              ? "online"
              : msg.sender.status === "OFFLINE"
              ? "offline"
              : msg.sender.status?.toLowerCase() || "offline",
        }
      : undefined;
    if (
      msg.attachments &&
      Array.isArray(msg.attachments) &&
      msg.attachments.length > 0
    ) {
      return {
        ...msg,
        sender,
        file: msg.attachments[0].file,
        content: msg.content || null,
      };
    }
    return {
      ...msg,
      sender,
      content: msg.content || null,
    };
  },

  async markMessageRead(chatId: string, body: MarkReadRequest): Promise<void> {
    await fetchWithAuth(`/chats/${chatId}/read`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
};
