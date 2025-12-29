import { useState, useEffect, useRef } from "react";
import { api } from "../api/client";
import type { UserProfile } from "../types";
import { usePresenceStore } from "../stores/presenceStore";
import { useChatStore } from "../stores/chatStore";

interface UserSearchProps {
  onSelectUser: (userId: string) => void;
}

export default function UserSearch({ onSelectUser }: UserSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isOnline } = usePresenceStore();
  const { createOrGetChat } = useChatStore();

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (!query.trim()) {
      setResults([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      const currentQuery = query.trim();
      if (!currentQuery) {
        setResults([]);
        setNextCursor(null);
        setHasMore(false);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setNextCursor(null);
      setHasMore(false);
      try {
        const response = await api.searchUsers(currentQuery, 20);
        if (query.trim() === currentQuery) {
          const items = response.items || [];
          usePresenceStore
            .getState()
            .syncUsersStatus(
              items.map((u) => ({ id: u.id, status: u.status }))
            );
          setResults(items);
          setNextCursor(response.nextCursor);
          setHasMore(response.nextCursor !== null);
        }
      } catch (error) {
        console.error("Failed to search users:", error);
        if (query.trim() === currentQuery) {
          setResults([]);
          setNextCursor(null);
          setHasMore(false);
        }
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  const loadMoreUsers = async () => {
    if (!hasMore || isLoadingMore || !nextCursor || !query.trim()) return;

    setIsLoadingMore(true);
    try {
      const response = await api.searchUsers(query.trim(), 20, nextCursor);
      const items = response.items || [];
      usePresenceStore
        .getState()
        .syncUsersStatus(items.map((u) => ({ id: u.id, status: u.status })));
      setResults((prev) => [...prev, ...items]);
      setNextCursor(response.nextCursor);
      setHasMore(response.nextCursor !== null);
    } catch (error) {
      console.error("Failed to load more users:", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !hasMore || isLoadingMore) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      if (scrollTop + clientHeight >= scrollHeight * 0.8) {
        loadMoreUsers();
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hasMore, isLoadingMore, nextCursor, query]);

  const handleSelectUser = async (userId: string) => {
    try {
      await createOrGetChat(userId);
      onSelectUser(userId);
    } catch (error) {
      console.error("Failed to create chat:", error);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <input
          type="text"
          placeholder="Поиск по имени или email..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full px-3 py-2 rounded border border-white/10 bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white placeholder-slate-400"
        />
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="p-4 text-center text-slate-400">Поиск...</div>
        )}
        {!isLoading && query.trim() && results.length === 0 && (
          <div className="p-4 text-center text-slate-400">
            Пользователи не найдены
          </div>
        )}
        {!isLoading && !query.trim() && (
          <div className="p-4 text-center text-slate-400">
            Введите запрос для поиска
          </div>
        )}
        {Array.isArray(results) &&
          results.map((user) => (
            <button
              key={user.id}
              onClick={() => handleSelectUser(user.id)}
              className="w-full p-4 border-b border-slate-700 hover:bg-slate-800 transition-colors text-left flex items-center gap-3"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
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
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {user.bio}
                  </p>
                )}
              </div>
            </button>
          ))}
        {isLoadingMore && (
          <div className="p-4 text-center text-slate-400">Загрузка...</div>
        )}
        {!hasMore && results.length > 0 && (
          <div className="p-4 text-center text-slate-400 text-sm">
            Все результаты загружены
          </div>
        )}
      </div>
    </div>
  );
}
