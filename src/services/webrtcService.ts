import { socketService } from "./socketService";
import { useCallStore } from "../stores/callStore";

class WebRTCService {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingOffer: {
    chatId: string;
    senderId: string;
    offer: RTCSessionDescriptionInit;
    callType: "audio" | "video";
    callId: string;
  } | null = null;

  async initializePeerConnection(): Promise<RTCPeerConnection> {
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    const configuration: RTCConfiguration = {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
      ],
    };

    this.peerConnection = new RTCPeerConnection(configuration);

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        const callState = useCallStore.getState();
        if (callState.remoteUserId) {
          socketService.sendIceCandidate({
            targetUserId: callState.remoteUserId,
            candidate: event.candidate.toJSON(),
          });
        }
      }
    };

    this.peerConnection.ontrack = (event) => {
      console.log("Received remote track:", {
        kind: event.track.kind,
        id: event.track.id,
        enabled: event.track.enabled,
        streams: event.streams.length,
      });
      this.remoteStream = event.streams[0];
      useCallStore.getState().setRemoteStream(this.remoteStream);
    };

    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection?.connectionState;
      const callState = useCallStore.getState();
      console.log(
        "Peer connection state:",
        state,
        "Call status:",
        callState.status
      );

      if (state === "failed") {
        if (callState.status === "in-call" || callState.status === "calling") {
          console.warn(
            "Peer connection failed, waiting before ending call (might recover)"
          );
          setTimeout(() => {
            const currentState = this.peerConnection?.connectionState;
            const currentCallState = useCallStore.getState();
            if (
              currentState === "failed" &&
              (currentCallState.status === "in-call" ||
                currentCallState.status === "calling")
            ) {
              console.error(
                "Peer connection still failed after wait, ending call"
              );
              this.endCall();
            } else {
              console.log(
                "Peer connection recovered or call ended, not ending"
              );
            }
          }, 3000);
        }
      }
    };

    return this.peerConnection;
  }

  async getLocalStream(
    video: boolean = true,
    audio: boolean = true
  ): Promise<MediaStream> {
    try {
      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => track.stop());
      }

      const constraints: MediaStreamConstraints = {
        video: video ? { facingMode: "user" } : false,
        audio: audio,
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);

      console.log("Local stream obtained:", {
        videoTracks: this.localStream.getVideoTracks().length,
        audioTracks: this.localStream.getAudioTracks().length,
      });

      useCallStore.getState().setLocalStream(this.localStream);

      if (this.peerConnection) {
        const senders = this.peerConnection.getSenders();
        console.log("Removing existing senders:", senders.length);
        senders.forEach((sender) => {
          if (sender.track) {
            this.peerConnection?.removeTrack(sender);
          }
        });

        const tracks = this.localStream.getTracks();
        console.log("Adding tracks to peer connection:", tracks.length);
        tracks.forEach((track) => {
          console.log(
            "Adding track:",
            track.kind,
            track.id,
            track.enabled,
            "to stream:",
            this.localStream?.id
          );
          const sender = this.peerConnection?.addTrack(
            track,
            this.localStream!
          );
          console.log("Track added, sender:", sender ? "created" : "failed");
        });

        // Verify tracks were added
        const updatedSenders = this.peerConnection.getSenders();
        console.log("Senders after adding tracks:", updatedSenders.length);
        updatedSenders.forEach((sender) => {
          console.log(
            "Sender track:",
            sender.track?.kind,
            sender.track?.id,
            sender.track?.enabled
          );
        });
      }

      return this.localStream;
    } catch (error: any) {
      console.error("Error getting user media:", error);

      // Provide user-friendly error message
      if (
        error.name === "NotAllowedError" ||
        error.name === "PermissionDeniedError"
      ) {
        const device =
          video && audio
            ? "камере и микрофону"
            : video
            ? "камере"
            : "микрофону";
        const friendlyError = new Error(
          `Доступ к ${device} запрещен. Пожалуйста, разрешите доступ к медиа устройствам в настройках браузера и попробуйте снова.`
        );
        friendlyError.name = error.name;
        throw friendlyError;
      } else if (
        error.name === "NotFoundError" ||
        error.name === "DevicesNotFoundError"
      ) {
        const device =
          video && audio
            ? "камера или микрофон"
            : video
            ? "камера"
            : "микрофон";
        const friendlyError = new Error(
          `${
            device.charAt(0).toUpperCase() + device.slice(1)
          } не найдены. Убедитесь, что устройства подключены и доступны.`
        );
        friendlyError.name = error.name;
        throw friendlyError;
      }

      throw error;
    }
  }

  async startCall(chatId: string, receiverId: string): Promise<void> {
    try {
      await this.initializePeerConnection();

      await this.getLocalStream(false, true); // Audio only

      // Verify tracks are added before creating offer
      const sendersBeforeOffer = this.peerConnection!.getSenders();
      console.log("Senders before creating offer:", sendersBeforeOffer.length);
      sendersBeforeOffer.forEach((sender) => {
        console.log(
          "Sender track before offer:",
          sender.track?.kind,
          sender.track?.id,
          sender.track?.enabled
        );
      });

      const offer = await this.peerConnection!.createOffer();
      console.log("Offer created, SDP length:", offer.sdp?.length);
      console.log("Offer SDP includes audio:", offer.sdp?.includes("m=audio"));
      await this.peerConnection!.setLocalDescription(offer);

      const callId = `${chatId}-${Date.now()}`;
      useCallStore.getState().setCallState({
        callId,
        chatId,
        remoteUserId: receiverId,
        callType: "audio",
        status: "calling",
        isVideoEnabled: false,
      });

      socketService.sendCallOffer({
        chatId,
        receiverId,
        offer: offer as RTCSessionDescriptionInit,
        callType: "audio",
        callId,
      });
    } catch (error) {
      console.error("Error starting call:", error);
      this.endCall();
      throw error;
    }
  }

  storeIncomingOffer(
    chatId: string,
    senderId: string,
    offer: RTCSessionDescriptionInit,
    callType: "audio" | "video",
    callId: string
  ): void {
    this.pendingOffer = {
      chatId,
      senderId,
      offer,
      callType,
      callId,
    };
  }

  async handleIncomingOffer(
    _chatId: string,
    _senderId: string,
    _offer: RTCSessionDescriptionInit,
    _callType: "audio" | "video" = "video"
  ): Promise<void> {
    // This method is no longer used - offer is stored and processed in acceptCall
    // Keeping for backward compatibility but it shouldn't be called
    console.warn("handleIncomingOffer should not be called directly");
  }

  async handleAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    try {
      if (!this.peerConnection) {
        console.error("Cannot handle answer: peer connection not initialized");
        // Don't end call if peer connection is not initialized - this might be normal
        // if the call was accepted from the other side
        return;
      }

      const signalingState = this.peerConnection.signalingState;
      console.log("Handling answer, current signaling state:", signalingState);

      // Only set remote description if we're in the correct state
      // We should be in "have-local-offer" state to accept an answer
      if (signalingState !== "have-local-offer") {
        console.warn(
          `Cannot set remote description: wrong signaling state "${signalingState}". Expected "have-local-offer"`
        );
        // If we're already in stable state, the connection is established, ignore duplicate answer
        if (signalingState === "stable") {
          console.log(
            "Answer received but connection already established (stable state), ignoring duplicate"
          );
          return;
        }
        // For other unexpected states, log but don't throw error
        console.warn("Unexpected signaling state, ignoring answer");
        return;
      }

      console.log("Setting remote description from answer");
      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription(answer)
      );

      const currentState = useCallStore.getState();
      // Only update status if we're in a valid state to accept answer
      if (
        currentState.status === "calling" ||
        currentState.status === "ringing"
      ) {
        useCallStore.getState().setCallState({ status: "in-call" });
        console.log("Call state updated to in-call after receiving answer");
      } else {
        console.log("Received answer, call state is:", currentState.status);
      }
    } catch (error: any) {
      console.error("Error handling answer:", error);

      // Check signaling state before deciding what to do
      const signalingState = this.peerConnection?.signalingState;
      const isStable = signalingState === "stable";

      // Don't end call if connection is already stable - it means answer was already processed
      if (isStable) {
        console.log(
          "Error occurred but connection is stable, ignoring - answer was likely already processed"
        );
        return;
      }

      // Don't end call on InvalidStateError - connection might already be established
      if (
        error instanceof Error &&
        (error.message.includes("InvalidStateError") ||
          error.name === "InvalidStateError")
      ) {
        console.warn(
          "InvalidStateError when handling answer, but connection might be established"
        );
        // Check if we're in stable state, if so, just return
        if (isStable) {
          console.log(
            "Connection is stable despite InvalidStateError, ignoring"
          );
          return;
        }
        console.warn(
          "Invalid state error when handling answer, but continuing"
        );
        return;
      }

      // Only end call if we're actually in an active call state and it's not a state-related error
      const callState = useCallStore.getState();
      if (
        (callState.status === "in-call" || callState.status === "calling") &&
        !isStable
      ) {
        console.error(
          "Error handling answer and connection not stable, ending call"
        );
        this.endCall();
      } else {
        console.warn(
          "Error handling answer but not ending call due to state:",
          {
            callStatus: callState.status,
            signalingState: signalingState,
          }
        );
      }
      // Don't throw error - it will cause unhandled promise rejection
    }
  }

  async handleIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    try {
      if (!this.peerConnection) {
        throw new Error("Peer connection not initialized");
      }
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error("Error handling ICE candidate:", error);
    }
  }

  async acceptCall(): Promise<void> {
    const callState = useCallStore.getState();
    if (callState.status !== "ringing" || !this.pendingOffer) {
      console.warn(
        "Cannot accept call: not in ringing state or no pending offer"
      );
      return;
    }

    try {
      const { chatId, senderId, offer, callId } = this.pendingOffer;
      console.log("Accepting call with callId:", callId);

      await this.initializePeerConnection();

      // Get local audio stream
      await this.getLocalStream(false, true); // Audio only

      // Update state after successful stream acquisition
      useCallStore.getState().setCallState({
        callId,
        chatId,
        remoteUserId: senderId,
        callType: "audio",
        status: "in-call",
        isVideoEnabled: false,
      });

      // Verify tracks are added before setting remote description
      const senders = this.peerConnection!.getSenders();
      console.log("Senders before setting remote description:", senders.length);
      senders.forEach((sender) => {
        console.log(
          "Sender track before remote description:",
          sender.track?.kind,
          sender.track?.id
        );
      });

      await this.peerConnection!.setRemoteDescription(
        new RTCSessionDescription(offer)
      );

      const answer = await this.peerConnection!.createAnswer();
      console.log(
        "Answer created, SDP includes tracks:",
        answer.sdp?.includes("m=video") || answer.sdp?.includes("m=audio")
      );
      await this.peerConnection!.setLocalDescription(answer);

      console.log("Call answer created, sending answer");

      const callState = useCallStore.getState();
      if (callState.remoteUserId) {
        socketService.sendCallAnswer({
          callId,
          chatId: callState.chatId!,
          answer: answer as RTCSessionDescriptionInit,
          callerId: callState.remoteUserId,
        });
      }

      this.pendingOffer = null;
      console.log("Call accepted successfully");
    } catch (error: any) {
      console.error("Error accepting call:", error);

      // Show user-friendly error message
      if (
        error.name === "NotAllowedError" ||
        error.name === "PermissionDeniedError"
      ) {
        alert(
          "Не удалось получить доступ к медиа устройствам.\n\n" +
            "Пожалуйста:\n" +
            "1. Разрешите доступ к камере и микрофону в настройках браузера\n" +
            "2. Обновите страницу и попробуйте снова\n\n" +
            "В Chrome: нажмите на иконку замка слева от адресной строки и разрешите доступ"
        );
      }

      this.endCall();
      throw error;
    }
  }

  private isEndingCall = false;

  endCall(): void {
    const callState = useCallStore.getState();
    console.log("endCall called, current call state:", callState.status);

    // Prevent multiple calls to endCall
    if (this.isEndingCall) {
      console.log("Call already being ended, ignoring duplicate call");
      return;
    }

    // If already idle, don't do anything
    if (callState.status === "idle") {
      console.log("Call already idle, nothing to do");
      return;
    }

    this.isEndingCall = true;

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    // Only send end call signal if we have an active call
    if (callState.remoteUserId) {
      socketService.endCall({ targetUserId: callState.remoteUserId });
    }

    this.pendingOffer = null;
    useCallStore.getState().resetCall();

    // Reset flag after cleanup
    setTimeout(() => {
      this.isEndingCall = false;
    }, 500);
  }

  toggleMute(): void {
    useCallStore.getState().toggleMute();
  }
}

export const webrtcService = new WebRTCService();
if (typeof window !== "undefined") {
  window.addEventListener("call:incoming", ((event: CustomEvent) => {
    const { chatId, senderId, offer, callType, callId } = event.detail;
    // Store the offer instead of processing it immediately
    // It will be processed when the user accepts the call
    webrtcService.storeIncomingOffer(
      chatId,
      senderId,
      offer,
      callType || "audio",
      callId || `${chatId}-${Date.now()}`
    );
  }) as EventListener);

  window.addEventListener("call:answered", ((event: CustomEvent) => {
    const { answer } = event.detail;
    webrtcService.handleAnswer(answer);
  }) as EventListener);

  window.addEventListener("call:iceCandidate", ((event: CustomEvent) => {
    const { candidate } = event.detail;
    webrtcService.handleIceCandidate(candidate);
  }) as EventListener);

  let isEndingCall = false;
  window.addEventListener("call:ended", (() => {
    const callState = useCallStore.getState();
    // Prevent multiple calls to endCall
    if (isEndingCall || callState.status === "idle") {
      console.log("Call already ending or idle, ignoring call:ended event");
      return;
    }
    console.log("call:ended event received, ending call");
    isEndingCall = true;
    webrtcService.endCall();
    // Reset flag after a short delay
    setTimeout(() => {
      isEndingCall = false;
    }, 1000);
  }) as EventListener);
}
