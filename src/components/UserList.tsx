import { useEffect, useState, useCallback } from "react";
import { api } from "../api/client";
import type { UserProfile } from "../types";
import { usePresenceStore } from "../stores/presenceStore";
import { useChatStore } from "../stores/chatStore";
import { useAuthStore } from "../stores/authStore";

interface UserListProps {
  onSelectUser: (userId: string) => void;
}

export default function UserList({ onSelectUser }: UserListProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isOnline } = usePresenceStore();
  const { createOrGetChat } = useChatStore();
  const { user: currentUser } = useAuthStore();

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.searchUsers(undefined, 20);
      const users = response.items || [];
      const filteredUsers = users.filter((u) => u.id !== currentUser?.id);

      usePresenceStore
        .getState()
        .syncUsersStatus(
          filteredUsers.map((u) => ({ id: u.id, status: u.status }))
        );

      setUsers(filteredUsers);
    } catch (err) {
      console.error("Failed to load users:", err);
      setError(
        "Не удалось загрузить пользователей. Попробуйте использовать поиск."
      );
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSelectUser = async (userId: string) => {
    try {
      await createOrGetChat(userId);
      onSelectUser(userId);
    } catch (error) {
      console.error("Failed to create chat:", error);
    }
  };

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <div className="text-center text-slate-400">
          Загрузка пользователей...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <div className="text-center text-red-400">{error}</div>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <div className="text-center text-slate-400">
          <p>Нет пользователей</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col">
      <div className="p-3 border-b border-slate-700 bg-slate-800 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-300">
          Все пользователи
        </h2>
        <button
          onClick={loadUsers}
          className="text-xs text-sky-400 hover:text-sky-300 px-2 py-1 rounded hover:bg-slate-700"
          title="Обновить список"
        >
          ↻
        </button>
      </div>
      {users.map((user) => (
        <button
          key={user.id}
          onClick={() => handleSelectUser(user.id)}
          className="w-full p-4 border-b border-slate-700 hover:bg-slate-800 transition-colors text-left flex items-center gap-3"
        >
          {user.avatarUrl ? (
            <img
              src={
                user.avatarUrl.startsWith("http")
                  ? user.avatarUrl
                  : `${API_URL}${user.avatarUrl}`
              }
              alt={user.username}
              className="w-12 h-12 rounded-full flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
              <span className="text-lg text-white">
                {user.username.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-white truncate">
                {user.username}
              </h3>
              {isOnline(user.id) && (
                <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0"></span>
              )}
            </div>
            <p className="text-sm text-slate-400 truncate">{user.email}</p>
            {user.bio && (
              <p className="text-xs text-slate-500 truncate mt-1">{user.bio}</p>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
