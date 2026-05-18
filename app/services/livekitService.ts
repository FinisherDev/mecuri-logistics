import {
  Room,
  RoomEvent,
  RoomOptions,
  RemoteParticipant,
} from '@livekit/react-native';
import type { CallEventHandlers } from './types';

// Mirrors the ref-based pattern of agoraService.ts so call-screen.tsx changes are minimal

export const initialize = (
  roomRef: React.MutableRefObject<Room | null>,
  handlers: CallEventHandlers
): boolean => {
  try {
    const options: RoomOptions = {
      adaptiveStream: false,
      dynacast: false,
    };

    roomRef.current = new Room(options);

    roomRef.current
      .on(RoomEvent.Connected, () => {
        console.log('LiveKit room connected');
        handlers.onConnected?.();
      })
      .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
        console.log(`Remote participant joined: ${participant.identity}`);
        handlers.onParticipantJoined?.(participant.identity);
      })
      .on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
        console.log(`Remote participant left: ${participant.identity}`);
        handlers.onParticipantLeft?.(participant.identity);
      })
      .on(RoomEvent.Disconnected, () => {
        console.log('LiveKit room disconnected');
        handlers.onDisconnected?.();
      })
      .on(RoomEvent.MediaDevicesError, (error: Error) => {
        console.error('LiveKit media device error:', error);
        handlers.onError?.(error);
      });

    console.log('LiveKit room initialized');
    return true;
  } catch (error) {
    console.error('Error initializing LiveKit room:', error);
    return false;
  }
};

export const joinRoom = async (
  roomRef: React.MutableRefObject<Room | null>,
  token: string,
  serverUrl: string
): Promise<boolean> => {
  if (!roomRef.current) {
    throw new Error('Room not initialized');
  }

  try {
    await roomRef.current.connect(serverUrl, token);

    // Publish microphone — audio only
    await roomRef.current.localParticipant.setMicrophoneEnabled(true);

    console.log('Joined LiveKit room and mic enabled');
    return true;
  } catch (error) {
    console.error('Error joining LiveKit room:', error);
    return false;
  }
};

export const leaveRoom = async (
  roomRef: React.MutableRefObject<Room | null>
): Promise<boolean> => {
  if (!roomRef.current) return false;

  try {
    await roomRef.current.disconnect();
    return true;
  } catch (error) {
    console.error('Error leaving LiveKit room:', error);
    return false;
  }
};

export const muteLocalAudio = async (
  roomRef: React.MutableRefObject<Room | null>,
  muted: boolean
): Promise<void> => {
  if (!roomRef.current) return;
  await roomRef.current.localParticipant.setMicrophoneEnabled(!muted);
};

export const enableSpeakerphone = async (
  roomRef: React.MutableRefObject<Room | null>,
  enabled: boolean
): Promise<void> => {
  // Wire up react-native-incall-manager here if needed:
  // InCallManager.setSpeakerphoneOn(enabled);
  console.log('Speakerphone toggled:', enabled);
};

export const destroy = async (
  roomRef: React.MutableRefObject<Room | null>
): Promise<void> => {
  if (!roomRef.current) return;

  await leaveRoom(roomRef);
  roomRef.current = null;
};