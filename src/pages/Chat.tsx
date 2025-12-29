import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { useChatStore } from "../stores/chatStore";
import { usePresenceStore } from "../stores/presenceStore";
import { socketService } from "../services/socketService";
import { webrtcService } from "../services/webrtcService";
import ChatMessages from "../components/ChatMessages";
import MessageInput from "../components/MessageInput";
import TypingIndicator from "../components/TypingIndicator";
import AudioCall from "../components/AudioCall";
import { useCallStore } from "../stores/callStore";

export default function Chat() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    messages,
    typingUsers,
    loadMessages,
    createOrGetChat,
    sendMessage,
    setCurrentChat,
    setTyping,
    markMessageRead,
  } = useChatStore();
  const { isOnline } = usePresenceStore();
  const callState = useCallStore();
  const [peerUser, setPeerUser] = useState<any>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId || !user) return;

    let isMounted = true;

    const initChat = async () => {
      setIsInitializing(true);
      setInitError(null);
      try {
        const chat = await createOrGetChat(userId);
        if (!isMounted) return;

        if (!chat) {
          throw new Error("Chat is null or undefined");
        }

        if (!chat.id) {
          console.error("Chat missing id:", chat);
          throw new Error("Chat data is invalid: missing id");
        }

        if (!chat.participants || !Array.isArray(chat.participants)) {
          console.error("Chat missing participants:", chat);
          throw new Error("Chat data is invalid: missing participants");
        }

        setChatId(chat.id);
        setCurrentChat(chat.id);

        if (!chat.participants || chat.participants.length === 0) {
          throw new Error("Chat has no participants");
        }

        const peer = chat.participants.find((p) => p.id !== user.id);
        if (!peer) {
          console.error(
            "Peer not found. Participants:",
            chat.participants,
            "User ID:",
            user.id
          );
          throw new Error("Peer user not found in chat");
        }
        setPeerUser(peer);

        await loadMessages(chat.id);
        setIsInitializing(false);
      } catch (error) {
        console.error("Failed to initialize chat:", error);
        if (isMounted) {
          setInitError(
            error instanceof Error ? error.message : "Не удалось загрузить чат"
          );
          setIsInitializing(false);
        }
      }
    };

    initChat();

    return () => {
      isMounted = false;
      setCurrentChat(null);
    };
  }, [userId, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatId]);

  useEffect(() => {
    if (!chatId || !user) return;
    const chatMessages = messages[chatId] || [];
    const unreadMessages = chatMessages.filter(
      (msg) => msg.senderId !== user.id && !msg.readBy.includes(user.id)
    );
    unreadMessages.forEach((msg) => {
      markMessageRead(chatId, msg.id);
    });
  }, [chatId, messages, user?.id]);

  const handleSend = async (content: string, file?: File | null) => {
    if (!chatId || (!content.trim() && !file)) return;

    try {
      await sendMessage(chatId, content, file || undefined);
      if (chatId) {
        socketService.stopTyping(chatId);
        setTyping(chatId, user!.id, false);
      }
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const handleTyping = (isTyping: boolean) => {
    if (!chatId) return;

    if (isTyping) {
      socketService.startTyping(chatId);
      setTyping(chatId, user!.id, true);
    } else {
      socketService.stopTyping(chatId);
      setTyping(chatId, user!.id, false);
    }
  };


  const handleStartAudioCall = async () => {
    if (!chatId || !userId) return;
    try {
      await webrtcService.startCall(chatId, userId);
    } catch (error) {
      console.error("Failed to start audio call:", error);
    }
  };

  if (!userId || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
        <div>Загрузка...</div>
      </div>
    );
  }

  if (isInitializing) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="text-center">
          <div>Загрузка чата...</div>
        </div>
      </div>
    );
  }

  if (initError || !chatId) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="text-center">
          <div className="text-red-400 mb-4">
            {initError || "Не удалось загрузить чат"}
          </div>
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 rounded bg-sky-600 hover:bg-sky-700"
          >
            Вернуться к чатам
          </button>
        </div>
      </div>
    );
  }

  const chatMessages = messages[chatId] || [];
  const typingUserIds = Array.from(typingUsers[chatId] || []).filter(
    (id) => id !== user.id
  );
  const typing =
    typingUserIds.length > 0 ? [peerUser?.username || "Пользователь"] : [];

  return (
    <div className="h-screen flex flex-col bg-slate-900 text-white">
      <header className="border-b border-slate-700 bg-slate-800 px-3 sm:px-4 py-2 sm:py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate("/dashboard")}
            className="text-sky-400 hover:text-sky-300 flex-shrink-0"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {peerUser?.avatarUrl && (
              <img
                src={
                  peerUser.avatarUrl.startsWith("http")
                    ? peerUser.avatarUrl
                    : `${
                        import.meta.env.VITE_API_URL || "http://localhost:3000"
                      }${peerUser.avatarUrl}`
                }
                alt={peerUser.username}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex-shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base truncate">
                {peerUser?.username || "Пользователь"}
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-1">
                {isOnline(userId) ? (
                  <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0"></span>
                ) : (
                  <span className="w-2 h-2 bg-slate-500 rounded-full flex-shrink-0"></span>
                )}
                <span className="hidden xs:inline">{isOnline(userId) ? "В сети" : "Не в сети"}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleStartAudioCall}
            className="p-1.5 sm:p-2 rounded-full bg-slate-700 hover:bg-slate-600 transition-colors flex items-center justify-center"
            title="Аудиозвонок"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
            </svg>
          </button>
        </div>
      </header>

      {callState.status !== "idle" && (
        <AudioCall
          callState={callState}
          onAccept={async () => {
            try {
              await webrtcService.acceptCall();
            } catch (error) {
            }
          }}
          onEnd={() => webrtcService.endCall()}
          onToggleMute={() => webrtcService.toggleMute()}
        />
      )}

      <div className="flex-1 overflow-y-auto p-2 sm:p-4">
        <ChatMessages
          messages={chatMessages}
          currentUserId={user.id}
          onLoadMore={() => {
            if (chatMessages.length > 0) {
              const oldestMessage = chatMessages[0];
              loadMessages(chatId, 30, oldestMessage.id);
            }
          }}
        />
        <TypingIndicator users={typing} />
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-slate-700 bg-slate-800 p-2 sm:p-4">
        <MessageInput
          onSend={handleSend}
          onTyping={handleTyping}
          disabled={callState.status === "in-call"}
        />
      </div>
    </div>
  );
}
