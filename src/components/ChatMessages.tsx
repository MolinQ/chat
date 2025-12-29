import type { Message } from "../types";
import { useRef, useEffect } from "react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

interface ChatMessagesProps {
  messages: Message[];
  currentUserId: string;
  onLoadMore?: () => void;
  chatId?: string;
}

export default function ChatMessages({
  messages,
  currentUserId,
  onLoadMore,
  chatId,
}: ChatMessagesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevMessagesLengthRef = useRef(0);
  const shouldScrollToBottomRef = useRef(true);
  const prevChatIdRef = useRef<string | undefined>(undefined);

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

  useEffect(() => {
    if (chatId !== prevChatIdRef.current && messages.length > 0) {
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: "auto" });
        }
      }, 100);
      prevChatIdRef.current = chatId;
    }
  }, [chatId, messages.length]);

  useEffect(() => {
    if (messages.length > prevMessagesLengthRef.current) {
      if (shouldScrollToBottomRef.current && messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
      }
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
      shouldScrollToBottomRef.current = isAtBottom;
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !onLoadMore) return;

    const handleScroll = () => {
      if (container.scrollTop === 0) {
        onLoadMore();
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [onLoadMore]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <p>Нет сообщений. Начните общение!</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto">
      <div className="space-y-2 p-1 sm:p-2">
        {messages.map((message, index) => {
          const isMine = message.senderId === currentUserId;
          const isFirstInGroup =
            index === 0 || messages[index - 1]?.senderId !== message.senderId;
          const showAvatar = !isMine && isFirstInGroup;

          return (
            <div
              key={message.id}
              className={`flex ${isMine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`flex gap-1 sm:gap-2 max-w-[85%] sm:max-w-[75%] md:max-w-[70%] ${
                  isMine ? "flex-row-reverse" : "flex-row"
                }`}
              >
                {showAvatar && (
                  <div className="flex-shrink-0">
                    {message.sender?.avatarUrl ? (
                      <img
                        src={
                          message.sender.avatarUrl.startsWith("http")
                            ? message.sender.avatarUrl
                            : `${API_URL}${message.sender.avatarUrl}`
                        }
                        alt={message.sender.username}
                        className="w-6 h-6 sm:w-8 sm:h-8 rounded-full"
                      />
                    ) : (
                      <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-slate-700 flex items-center justify-center">
                        <span className="text-xs text-white">
                          {message.sender?.username?.charAt(0).toUpperCase() ||
                            "?"}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {!showAvatar && !isMine && <div className="w-6 sm:w-8" />}
                <div
                  className={`rounded-lg border border-white/10 p-2 sm:p-3 whitespace-pre-wrap ${
                    isMine ? "bg-sky-600" : "bg-slate-700"
                  }`}
                >
                  {!isMine && isFirstInGroup && (
                    <div className="text-xs font-semibold mb-1 text-slate-300">
                      {message.sender?.username || "Пользователь"}
                    </div>
                  )}
                  {message.content && (
                    <div
                      className={`${
                        message.file ? "mb-1 sm:mb-2" : ""
                      } break-words text-white text-sm sm:text-base`}
                    >
                      {message.content}
                    </div>
                  )}
                  {message.file && (
                    <div className="mb-2">
                      {message.file.mimeType?.startsWith("image/") ? (
                        <img
                          src={`${API_URL}${message.file.url}`}
                          alt={message.file.filename}
                          className="max-w-full max-h-64 rounded"
                        />
                      ) : (
                        <a
                          className="text-sky-300 hover:underline flex items-center gap-2"
                          href={`${API_URL}${message.file.url}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                            />
                          </svg>
                          {message.file.filename}
                        </a>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-1 sm:gap-2 mt-0.5 sm:mt-1">
                    <div className="opacity-60 text-xs text-slate-300">
                      {format(new Date(message.createdAt), "HH:mm", {
                        locale: ru,
                      })}
                    </div>
                    {isMine && (
                      <div className="opacity-60 text-xs text-slate-300">
                        {message.readBy.length > 1 ? "✓✓" : "✓"}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
