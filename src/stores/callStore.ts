import { create } from "zustand";
import type { CallState } from "../types";

interface CallStoreState extends CallState {
  setCallState: (state: Partial<CallState>) => void;
  resetCall: () => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setRemoteStream: (stream: MediaStream | null) => void;
  toggleMute: () => void;
}

const initialState: CallState = {
  callId: null,
  chatId: null,
  remoteUserId: null,
  callType: "audio",
  status: "idle",
  localStream: null,
  remoteStream: null,
  isMuted: false,
  isVideoEnabled: false,
};

export const useCallStore = create<CallStoreState>((set) => ({
  ...initialState,

  setCallState: (newState) => {
    set((state) => ({ ...state, ...newState }));
  },

  resetCall: () => {
    set((state) => {
      state.localStream?.getTracks().forEach((track) => track.stop());
      state.remoteStream?.getTracks().forEach((track) => track.stop());
      return initialState;
    });
  },

  setLocalStream: (stream: MediaStream | null) => {
    set((state) => {
      if (
        stream === null ||
        (state.localStream && stream !== state.localStream)
      ) {
        state.localStream?.getTracks().forEach((oldTrack) => {
          const stillExists = stream
            ?.getTracks()
            .some((newTrack) => newTrack.id === oldTrack.id);
          if (!stillExists) {
            oldTrack.stop();
          }
        });
      }
      return { localStream: stream };
    });
  },

  setRemoteStream: (stream: MediaStream | null) => {
    set((state) => {
      state.remoteStream?.getTracks().forEach((track) => track.stop());
      return { remoteStream: stream };
    });
  },

  toggleMute: () => {
    set((state) => {
      const newMuted = !state.isMuted;
      // Безопасное переключение mute - не выбрасываем ошибки
      try {
        state.localStream?.getAudioTracks().forEach((track) => {
          if (track.readyState === "live") {
            track.enabled = !newMuted;
          }
        });
      } catch (error) {
        console.error("Error toggling mute:", error);
      }
      return { isMuted: newMuted };
    });
  },

}));
