import { create } from "zustand";

interface PresenceState {
  onlineUsers: Set<string>;
  lastSeen: Record<string, string>;
  socketSynced: boolean;
  updatePresence: (
    userId: string,
    status: "online" | "offline",
    lastSeen?: string
  ) => void;
  syncUserStatus: (userId: string, status: "online" | "offline") => void;
  syncUsersStatus: (
    users: Array<{ id: string; status: "online" | "offline" }>,
    replace?: boolean
  ) => void;
  isOnline: (userId: string) => boolean;
}

export const usePresenceStore = create<PresenceState>((set, get) => ({
  onlineUsers: new Set(),
  lastSeen: {},
  socketSynced: false,

  updatePresence: (
    userId: string,
    status: "online" | "offline",
    lastSeen?: string
  ) => {
    set((state) => {
      const onlineUsers = new Set(state.onlineUsers);
      console.log("updatePresence:", {
        userId,
        status,
        currentSet: Array.from(state.onlineUsers),
      });
      if (status === "online") {
        onlineUsers.add(userId);
      } else {
        onlineUsers.delete(userId);
      }

      const updates: Partial<PresenceState> = { onlineUsers };
      if (lastSeen) {
        updates.lastSeen = { ...state.lastSeen, [userId]: lastSeen };
      }
      return updates;
    });
  },

  syncUserStatus: (userId: string, status: "online" | "offline") => {
    set((state) => {
      const onlineUsers = new Set(state.onlineUsers);
      if (status === "online") {
        onlineUsers.add(userId);
      } else {
        onlineUsers.delete(userId);
      }
      return { onlineUsers };
    });
  },

  syncUsersStatus: (
    users: Array<{ id: string; status: "online" | "offline" }>,
    replace?: boolean
  ) => {
    set((state) => {
      console.log("syncUsersStatus:", {
        users,
        replace,
        socketSynced: state.socketSynced,
        currentSet: Array.from(state.onlineUsers),
      });
      if (replace) {
        const onlineUsers = new Set<string>();
        users.forEach((user) => {
          if (user.status === "online") {
            onlineUsers.add(user.id);
          }
        });
        return { onlineUsers, socketSynced: true };
      }

      if (state.socketSynced) {
        return {};
      }

      const onlineUsers = new Set(state.onlineUsers);
      users.forEach((user) => {
        if (user.status === "online") {
          onlineUsers.add(user.id);
        }
      });
      return { onlineUsers };
    });
  },

  isOnline: (userId: string) => {
    return get().onlineUsers.has(userId);
  },
}));
