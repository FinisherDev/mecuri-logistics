// livekitService.ts
// LiveKit v2.x uses a component-based approach with hooks
// This service handles AudioSession management only
// Room connection is handled via LiveKitRoom component in call-screen.tsx

import { AndroidAudioTypePresets, AudioSession } from '@livekit/react-native';

export const startAudioSession = async (): Promise<void> => {
  try {
    await AudioSession.startAudioSession();
    console.log('Audio session started');
  } catch (error) {
    console.error('Error starting audio session:', error);
  }
};

export const stopAudioSession = async (): Promise<void> => {
  try {
    await AudioSession.stopAudioSession();
    console.log('Audio session stopped');
  } catch (error) {
    console.error('Error stopping audio session:', error);
  }
};

export const configureSpeakerphone = async (enabled: boolean): Promise<void> => {
  try {
    await AudioSession.configureAudio({
      android: {
        audioTypeOptions: AndroidAudioTypePresets.communication,
        preferredOutputList: enabled ? ['speaker'] : ['earpiece'],
      },
      ios: {
        defaultOutput: enabled ? 'speaker' : 'earpiece',
      },
    });
  } catch (error) {
    console.error('Error configuring speakerphone:', error);
  }
};