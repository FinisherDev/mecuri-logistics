import {
  LiveKitRoom,
  useLocalParticipant,
  useRoomContext,
  useTracks,
} from '@livekit/react-native';
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { Track } from 'livekit-client';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Sound from 'react-native-sound';
import CallService from '../services/callService';
import { configureSpeakerphone, startAudioSession, stopAudioSession } from '../services/livekitService';
import type { LiveKitTokenData } from '../services/types';

// ─── Inner component that uses LiveKit hooks (must be inside LiveKitRoom) ───
const CallControls: React.FC<{
  onEndCall: () => void;
  onParticipantJoined: () => void;
  onParticipantLeft: () => void;
}> = ({ onEndCall, onParticipantJoined, onParticipantLeft }) => {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  // Watch for remote participants
  const tracks = useTracks([Track.Source.Microphone]);

  useEffect(() => {
    const remoteTracks = tracks.filter(
      t => t.participant.identity !== localParticipant?.identity
    );
    if (remoteTracks.length > 0) {
      onParticipantJoined();
    }
  }, [tracks]);

  useEffect(() => {
    const handleParticipantLeft = () => {
      onParticipantLeft();
    };

    room.on('participantDisconnected', handleParticipantLeft);
    return () => {
      room.off('participantDisconnected', handleParticipantLeft);
    };
  }, [room]);

  const toggleMute = async (): Promise<void> => {
    const newMuteState = !isMuted;
    await localParticipant?.setMicrophoneEnabled(!newMuteState);
    setIsMuted(newMuteState);
  };

  const toggleSpeaker = async (): Promise<void> => {
    const newSpeakerState = !isSpeakerOn;
    await configureSpeakerphone(newSpeakerState);
    setIsSpeakerOn(newSpeakerState);
  };

  return (
    <View style={styles.controlsContainer}>
      <TouchableOpacity
        style={[styles.controlButton, isMuted && styles.controlButtonActive]}
        onPress={toggleMute}>
        <Text style={styles.controlIcon}>🎤</Text>
        <Text style={styles.controlLabel}>{isMuted ? 'Unmute' : 'Mute'}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlButton, isSpeakerOn && styles.controlButtonActive]}
        onPress={toggleSpeaker}>
        <Text style={styles.controlIcon}>🔊</Text>
        <Text style={styles.controlLabel}>Speaker</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.endCallButton} onPress={onEndCall}>
        <Text style={styles.endCallIcon}>📞</Text>
      </TouchableOpacity>
    </View>
  );
};

interface AudioCallScreenProps {
  callId: number;
  callData: any;
  isIncoming: boolean;
}

// ─── Main screen ────────────────────────────────────────────────────────────
const AudioCallScreen: React.FC<AudioCallScreenProps> = ({ callId, callData, isIncoming }) => {
  const navigation = useNavigation();

  const [tokenData, setTokenData] = useState<LiveKitTokenData | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [callStatus, setCallStatus] = useState<string>(isIncoming ? 'connecting' : 'calling');
  const [callDuration, setCallDuration] = useState(0);
  const [shouldConnect, setShouldConnect] = useState(false);

  const callTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialToneRef = useRef<Sound | null>(null);
  const RING_TIMEOUT_MS = 40_000;

  useEffect(() => {
    requestPermissions();

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true
    );

    return () => {
      cleanup();
      backHandler.remove();
    };
  }, []);

  useEffect(() => {
    CallService.connectWebSocket().catch(console.error);
    const listenerId = `call_screen_${callId}`;
    CallService.addListener(listenerId, handleCallNotification);
    return () => CallService.removeListener(listenerId);
  }, [callId]);

  useEffect(() => {
    if (isConnected && callStatus === 'connected') {
      callTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
  }, [isConnected, callStatus]);

  useEffect(() => {
    if (isIncoming || callStatus !== 'calling') return;

    const t = setTimeout(async () => {
      stopDialTone();
      try { await CallService.endCall(callId); } catch {}
      Alert.alert('No answer', 'They did not pick up.');
      navigation.goBack();
    }, RING_TIMEOUT_MS);

    return () => clearTimeout(t);
  }, [isIncoming, callStatus]);

  const handleCallNotification = (data: any): void => {
    switch (data.action) {
      case 'call_accepted':
        if (data.call_id === callId) {
          setCallStatus('accepted');
          fetchTokenAndConnect();
        }
        break;
      case 'call_declined':
        if (data.call_id === callId) {
          Alert.alert('Call Declined', 'The call was declined');
          navigation.goBack();
        }
        break;
      case 'call_ended':
        if (data.call_id === callId) {
          Alert.alert('Call Ended', 'The call has ended');
          navigation.goBack();
        }
        break;
    }
  };

  const requestPermissions = async (): Promise<void> => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);

        if (granted['android.permission.RECORD_AUDIO'] === PermissionsAndroid.RESULTS.GRANTED) {
          if (isIncoming) {
            fetchTokenAndConnect();
            setCallStatus('ringing');
          } else {
            playDialTone();
          }
        } else {
          Alert.alert('Permission denied', 'Audio permission is required');
          navigation.goBack();
        }
      } catch (err) {
        console.error('Permission error:', err);
      }
    } else {
      if (isIncoming) {
        fetchTokenAndConnect();
        setCallStatus('ringing');
      } else {
        playDialTone();
      }
    }
  };

  const playDialTone = (): void => {
    dialToneRef.current = new Sound('dialtone.mp3', Sound.MAIN_BUNDLE, (error) => {
      if (!error && dialToneRef.current) {
        dialToneRef.current.setNumberOfLoops(-1);
        dialToneRef.current.play();
      }
    });
  };

  const stopDialTone = (): void => {
    if (dialToneRef.current) {
      dialToneRef.current.stop();
      dialToneRef.current.release();
      dialToneRef.current = null;
    }
  };

  const fetchTokenAndConnect = async (): Promise<void> => {
    try {
      stopDialTone();
      await startAudioSession();
      const data = await CallService.getLiveKitToken(callId);
      setTokenData(data);
      setShouldConnect(true);
      console.log('LiveKit token received, connecting...');
    } catch (error) {
      console.error('Error fetching LiveKit token:', error);
      Alert.alert('Error', 'Failed to connect to call');
    }
  };

  const handleEndCall = async (): Promise<void> => {
    try {
      await CallService.endCall(callId);
      await cleanup();
      navigation.goBack();
    } catch (error) {
      console.error('Error ending call:', error);
      navigation.goBack();
    }
  };

  const cleanup = async (): Promise<void> => {
    stopDialTone();
    if (callTimerRef.current) clearInterval(callTimerRef.current);
    setShouldConnect(false);
    await stopAudioSession();
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusText = (): string => {
    switch (callStatus) {
      case 'calling':    return 'Calling...';
      case 'ringing':    return 'Ringing...';
      case 'connecting': return 'Connecting...';
      case 'accepted':   return 'Connecting...';
      case 'connected':  return formatDuration(callDuration);
      default:           return 'Call';
    }
  };

  const otherUser = isIncoming ? callData.caller : callData.receiver;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {otherUser?.first_name?.[0] || otherUser?.email?.[0] || '?'}
          </Text>
        </View>

        <Text style={styles.userName}>
          {otherUser?.first_name && otherUser?.last_name
            ? `${otherUser.first_name} ${otherUser.last_name}`
            : otherUser?.email || 'Unknown'}
        </Text>

        <Text style={styles.statusText}>{getStatusText()}</Text>
      </View>

      {/* LiveKitRoom wraps controls so hooks work inside */}
      {shouldConnect && tokenData ? (
        <LiveKitRoom
          serverUrl={tokenData.serverUrl}
          token={tokenData.token}
          connect={shouldConnect}
          audio={true}
          video={false}
          onConnected={() => {
            console.log('LiveKit room connected');
            setIsConnected(true);
            setCallStatus('connected');
          }}
          onDisconnected={() => {
            console.log('LiveKit room disconnected');
            setIsConnected(false);
          }}
          onError={(error) => {
            console.error('LiveKit error:', error);
          }}
        >
          <CallControls
            onEndCall={handleEndCall}
            onParticipantJoined={() => setCallStatus('connected')}
            onParticipantLeft={handleEndCall}
          />
        </LiveKitRoom>
      ) : (
        // Show controls without LiveKit when not yet connected
        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.endCallButton} onPress={handleEndCall}>
            <Text style={styles.endCallIcon}>📞</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 20,
  },
  header: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarText: {
    fontSize: 50,
    color: '#fff',
    fontWeight: 'bold',
  },
  userName: {
    fontSize: 28,
    color: '#fff',
    fontWeight: '600',
    marginBottom: 10,
  },
  statusText: {
    fontSize: 18,
    color: '#888',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 40,
    marginBottom: 60,
  },
  controlButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonActive: {
    backgroundColor: '#4CAF50',
  },
  controlIcon: {
    fontSize: 30,
    marginBottom: 5,
  },
  controlLabel: {
    fontSize: 12,
    color: '#fff',
  },
  endCallButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#f44336',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 40,
  },
  endCallIcon: {
    fontSize: 35,
    transform: [{ rotate: '135deg' }],
  },
});

export default function CallRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ callId?: string; callData?: string; isIncoming?: string }>();

  let callData: any = null;
  try {
    callData = params.callData ? JSON.parse(params.callData) : null;
  } catch {}
  const callId = Number(params.callId);

  if (!callData || !callId) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1a1a1a', justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: '#fff', marginBottom: 16 }}>No active call</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: '#4CAF50' }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <AudioCallScreen
      callId={callId}
      callData={callData}
      isIncoming={params.isIncoming !== 'false'}
    />
  );
};