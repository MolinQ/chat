import { useEffect, useRef } from "react";
import type { CallState } from "../types";

interface AudioCallProps {
  callState: CallState;
  onAccept: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
}

function createRingtone(): { context: AudioContext; stop: () => void } {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  const audioContext = new AudioContextClass();
  const oscillator1 = audioContext.createOscillator();
  const oscillator2 = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator1.type = "sine";
  oscillator1.frequency.value = 800;
  oscillator2.type = "sine";
  oscillator2.frequency.value = 1000;

  gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);

  oscillator1.connect(gainNode);
  oscillator2.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator1.start(audioContext.currentTime);
  oscillator2.start(audioContext.currentTime);
  oscillator1.stop(audioContext.currentTime + 0.4);
  oscillator2.stop(audioContext.currentTime + 0.4);

  return {
    context: audioContext,
    stop: () => {
      try {
        oscillator1.stop();
        oscillator2.stop();
        audioContext.close();
      } catch (error) {
      }
    },
  };
}

export default function AudioCall({
  callState,
  onAccept,
  onEnd,
  onToggleMute,
}: AudioCallProps) {
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const ringtoneIntervalRef = useRef<number | null>(null);
  const ringtoneHandlesRef = useRef<Array<{ context: AudioContext; stop: () => void }>>([]);

  useEffect(() => {
    if (callState.remoteStream) {
      if (!remoteAudioRef.current) {
        remoteAudioRef.current = new Audio();
        remoteAudioRef.current.autoplay = true;
      }
      
      const audio = remoteAudioRef.current;
      audio.srcObject = callState.remoteStream;
      audio.muted = false;
      audio.autoplay = true;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (err.name === "NotAllowedError" || err.name === "NotSupportedError") {
            setTimeout(() => {
              if (audio.srcObject) {
                audio.play().catch(() => {});
              }
            }, 500);
          }
        });
      }
    } else {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.pause();
        remoteAudioRef.current.srcObject = null;
      }
    }

    return () => {
      if (remoteAudioRef.current) {
        const audio = remoteAudioRef.current;
        if (!audio.paused) {
          try {
            audio.pause();
          } catch (error) {
          }
        }
        setTimeout(() => {
          try {
            if (audio) {
              audio.srcObject = null;
            }
          } catch (error) {
          }
        }, 100);
      }
    };
  }, [callState.remoteStream]);

  useEffect(() => {
    if (callState.status === "ringing") {
      const playRingtone = () => {
        try {
          const handle = createRingtone();
          ringtoneHandlesRef.current.push(handle);
          setTimeout(() => {
            const index = ringtoneHandlesRef.current.indexOf(handle);
            if (index > -1) {
              ringtoneHandlesRef.current.splice(index, 1);
            }
          }, 500);
        } catch (error) {
        }
      };

      playRingtone();
      ringtoneIntervalRef.current = window.setInterval(playRingtone, 2000);

      return () => {
        if (ringtoneIntervalRef.current !== null) {
          clearInterval(ringtoneIntervalRef.current);
          ringtoneIntervalRef.current = null;
        }
        ringtoneHandlesRef.current.forEach((handle) => {
          try {
            handle.stop();
          } catch (error) {
          }
        });
        ringtoneHandlesRef.current = [];
      };
    } else {
      if (ringtoneIntervalRef.current !== null) {
        clearInterval(ringtoneIntervalRef.current);
        ringtoneIntervalRef.current = null;
      }
      ringtoneHandlesRef.current.forEach((handle) => {
        try {
          handle.stop();
        } catch (error) {
        }
      });
      ringtoneHandlesRef.current = [];
    }
  }, [callState.status]);

  if (callState.status === "idle") return null;

  return (
    <div className="fixed inset-0 bg-slate-900 z-50 flex flex-col">
      <div className="flex-1 relative bg-slate-900">
        <div className="w-full h-full flex items-center justify-center bg-slate-900">
          <div className="text-center text-white px-4">
            <div className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4 sm:mb-6 border-2 sm:border-4 border-slate-700">
              <svg
                className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 text-slate-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                />
              </svg>
            </div>
            <div className="text-lg sm:text-xl md:text-2xl font-semibold mb-1 sm:mb-2 text-slate-100">
              {callState.status === "ringing"
                ? "Входящий звонок"
                : callState.status === "calling"
                ? "Звонок..."
                : callState.status === "in-call"
                ? "Разговор"
                : "Ожидание подключения..."}
            </div>
            {callState.status === "in-call" && (
              <div className="text-slate-400 mb-4 sm:mb-6 md:mb-8 text-sm sm:text-base">Аудиозвонок</div>
            )}
          </div>
        </div>

        {callState.status === "ringing" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/95 backdrop-blur-sm">
            <div className="text-center text-white px-4 sm:px-6">
              <div className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4 sm:mb-6 border-2 sm:border-4 border-slate-700">
                <svg
                  className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 text-slate-300"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
                </svg>
              </div>
              <div className="text-lg sm:text-xl md:text-2xl font-semibold mb-1 sm:mb-2 text-slate-100">
                Входящий звонок
              </div>
              <div className="text-slate-400 mb-6 sm:mb-8 text-sm sm:text-base">Аудиозвонок</div>
              <div className="flex gap-4 sm:gap-6 justify-center">
                <button
                  onClick={onAccept}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-green-500 hover:bg-green-600 active:bg-green-700 flex items-center justify-center shadow-lg transition-all transform hover:scale-105"
                >
                  <svg
                    className="w-7 h-7 sm:w-8 sm:h-8 text-white"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 00-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
                  </svg>
                </button>
                <button
                  onClick={onEnd}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-red-500 hover:bg-red-600 active:bg-red-700 flex items-center justify-center shadow-lg transition-all transform hover:scale-105"
                  title="Отклонить звонок"
                >
                  <svg
                    className="w-7 h-7 sm:w-8 sm:h-8 text-white"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 00-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {(callState.status === "calling" || callState.status === "in-call") && (
        <div className="absolute bottom-4 sm:bottom-6 md:bottom-8 left-0 right-0 flex justify-center gap-4 sm:gap-6 z-50 px-4">
          <button
            onClick={onToggleMute}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all transform hover:scale-110 active:scale-95 ${
              callState.isMuted
                ? "bg-red-500 hover:bg-red-600"
                : "bg-slate-700/80 hover:bg-slate-600/80 backdrop-blur-sm"
            }`}
            title={callState.isMuted ? "Включить микрофон" : "Выключить микрофон"}
          >
            {callState.isMuted ? (
              <svg
                className="w-6 h-6 sm:w-7 sm:h-7 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 5l14 14"
                />
              </svg>
            ) : (
              <svg
                className="w-6 h-6 sm:w-7 sm:h-7 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                />
              </svg>
            )}
          </button>

          <button
            onClick={onEnd}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-red-500 hover:bg-red-600 active:bg-red-700 flex items-center justify-center shadow-lg transition-all transform hover:scale-110 active:scale-95"
            title={callState.status === "calling" ? "Отменить звонок" : "Завершить звонок"}
          >
            <svg
              className="w-6 h-6 sm:w-7 sm:h-7 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 00-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
