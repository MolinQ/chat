import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { useAuthStore } from "../stores/authStore";
import { usePresenceStore } from "../stores/presenceStore";
import { useChatStore } from "../stores/chatStore";
import { api } from "../api/client";
import type { Chat, UserProfile } from "../types";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";

interface ChatListProps {
  chats: Chat[];
  isLoading: boolean;
  error?: string | null;
}

export default function ChatList({ chats, isLoading, error }: ChatListProps) {
  const { user } = useAuthStore();
  const { isOnline } = usePresenceStore();
  const { createOrGetChat } = useChatStore();
  const navigate = useNavigate();
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatListRef = useRef<HTMLDivElement>(null);
  const { loadMoreChats, isLoadingMore, hasMore } = useChatStore();

  // Handle search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const response = await api.searchUsers(searchQuery.trim(), 20);
        const users = response.items || [];
        const filteredUsers = users.filter((u) => u.id !== user?.id);

        usePresenceStore
          .getState()
          .syncUsersStatus(
            filteredUsers.map((u) => ({ id: u.id, status: u.status }))
          );

        setSearchResults(filteredUsers);
      } catch (err) {
        console.error("Failed to search users:", err);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, user?.id]);

  useEffect(() => {
    const container = chatListRef.current;
    if (!container || !hasMore || isLoadingMore) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      if (scrollTop + clientHeight >= scrollHeight * 0.8) {
        loadMoreChats();
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hasMore, isLoadingMore, loadMoreChats]);

  const handleSelectUser = async (userId: string, e: React.MouseEvent) => {
    e.preventDefault();
    try {
      await createOrGetChat(userId);
      navigate(`/chat/${userId}`);
      setSearchQuery(""); // Clear search after selection
      setSearchResults([]);
    } catch (error) {
      console.error("Failed to create chat:", error);
    }
  };

  const handleSelectChat = (peerId: string, e: React.MouseEvent) => {
    e.preventDefault();
    navigate(`/chat/${peerId}`);
    setSearchQuery(""); // Clear search after selection
    setSearchResults([]);
  };

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        <div className="text-center text-slate-400 text-sm sm:text-base">Загрузка чатов...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        <div className="text-center text-red-400 mt-4 sm:mt-8">
          <p className="text-sm sm:text-base">Ошибка загрузки чатов</p>
          <p className="text-xs sm:text-sm mt-2 text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col">
      {/* Search input */}
      <div className="p-2 sm:p-3 border-b border-slate-700 bg-slate-800 flex-shrink-0">
        <input
          type="text"
          placeholder="Поиск пользователей..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-2 sm:px-3 py-1.5 sm:py-2 rounded border border-white/10 bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white placeholder-slate-400 text-sm sm:text-base"
        />
      </div>

      {/* Search results */}
      {searchQuery.trim() && (
        <div className="border-b border-slate-700 bg-slate-800/50 flex-shrink-0">
          {isSearching ? (
            <div className="p-3 sm:p-4 text-center text-slate-400 text-xs sm:text-sm">
              Поиск...
            </div>
          ) : searchResults.length === 0 ? (
            <div className="p-3 sm:p-4 text-center text-slate-400 text-xs sm:text-sm">
              Пользователи не найдены
            </div>
          ) : (
            <>
              <div className="p-2 px-3 border-b border-slate-700">
                <h3 className="text-xs font-semibold text-slate-400">
                  Результаты поиска
                </h3>
              </div>
              {searchResults.map((userProfile) => (
                <Link
                  key={userProfile.id}
                  to={`/chat/${userProfile.id}`}
                  onClick={(e) => handleSelectUser(userProfile.id, e)}
                  className="block border-b border-slate-700 hover:bg-slate-800 transition-colors"
                >
                  <div className="p-2 sm:p-3 flex items-start gap-2 sm:gap-3">
                    {userProfile.avatarUrl ? (
                      <img
                        src={
                          userProfile.avatarUrl.startsWith("http")
                            ? userProfile.avatarUrl
                            : `${API_URL}${userProfile.avatarUrl}`
                        }
                        alt={userProfile.username}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex-shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs sm:text-sm">
                          {userProfile.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="font-medium text-white text-sm truncate">
                          {userProfile.username}
                        </h3>
                        {isOnline(userProfile.id) && (
                          <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0"></span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate">
                        {userProfile.email}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </>
          )}
        </div>
      )}

      {/* Chats section */}
      {!searchQuery.trim() && chats.length === 0 && (
        <div className="flex-1 flex items-center justify-center p-3 sm:p-4">
          <div className="text-center text-slate-400">
            <p className="text-xs sm:text-sm">Нет чатов</p>
            <p className="text-xs mt-1">Найдите пользователя для начала общения</p>
          </div>
        </div>
      )}

      {!searchQuery.trim() && chats.length > 0 && (
        <>
          <div ref={chatListRef} className="flex-1 overflow-y-auto">
            {chats.map((chat) => {
              if (!chat.participants || !Array.isArray(chat.participants)) {
                return null;
              }
              const peer = chat.participants.find((p) => p.id !== user?.id);
              if (!peer) return null;

              const lastMessage = chat.lastMessage;
              const lastMessageTime = lastMessage
                ? formatDistanceToNow(new Date(lastMessage.createdAt), {
                    addSuffix: true,
                    locale: ru,
                  })
                : null;

              return (
                <Link
                  key={chat.id}
                  to={`/chat/${peer.id}`}
                  onClick={(e) => handleSelectChat(peer.id, e)}
                  className="block border-b border-slate-700 hover:bg-slate-800 transition-colors"
                >
                  <div className="p-3 sm:p-4 flex items-start gap-2 sm:gap-3">
                    {peer.avatarUrl ? (
                      <img
                        src={
                          peer.avatarUrl.startsWith("http")
                            ? peer.avatarUrl
                            : `${API_URL}${peer.avatarUrl}`
                        }
                        alt={peer.username}
                        className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0">
                        <span className="text-base sm:text-lg">
                          {peer.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                        <h3 className="font-semibold text-white truncate text-sm sm:text-base">
                          {peer.username}
                        </h3>
                        {lastMessageTime && (
                          <span className="text-xs text-slate-400 flex-shrink-0 ml-1 sm:ml-2">
                            {lastMessageTime}
                          </span>
                        )}
                      </div>
                      {lastMessage && (
                        <p className="text-xs sm:text-sm text-slate-400 truncate">
                          {lastMessage.content || "Вложение"}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
                        {isOnline(peer.id) && (
                          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                        )}
                        {chat.unreadCount > 0 && (
                          <span className="text-xs bg-sky-600 text-white px-1.5 sm:px-2 py-0.5 rounded-full">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
            {isLoadingMore && (
              <div className="p-3 sm:p-4 text-center text-slate-400 text-sm">Загрузка...</div>
            )}
            {!hasMore && chats.length > 0 && (
              <div className="p-3 sm:p-4 text-center text-slate-400 text-xs sm:text-sm">
                Все чаты загружены
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
