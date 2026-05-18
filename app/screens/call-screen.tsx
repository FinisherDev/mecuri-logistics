import { useLocalSearchParams, useNavigation } from "expo-router";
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
import { Room } from '@livekit/react-native';
import Sound from 'react-native-sound';
import {
  destroy,
  enableSpeakerphone,
  initialize,
  joinRoom,
  muteLocalAudio,
} from '../services/livekitService';
import CallService from '../services/callService';

const AudioCallScreen: React.FC = () => {
  const params = useLocalSearchParams();
  const callId = typeof params.callId === "string" ? parseInt(params.callId) : 0;
  const callData = typeof params.callData === "string" ? JSON.parse(params.callData) : null;
  const isIncoming = params.isIncoming === "false" ? false : true;
  const navigation = useNavigation();

  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [callStatus, setCallStatus] = useState<string>(isIncoming ? 'connecting' : 'calling');
  const [callDuration, setCallDuration] = useState(0);

  const callTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialToneRef = useRef<Sound | null>(null);
  const livekitInitialized = useRef(false);
  const roomRef = useRef<Room | null>(null);   // replaces agoraEngineRef + eventHandlerRef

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

    return () => {
      CallService.removeListener(listenerId);
    };
  }, [callId]);

  useEffect(() => {
    if (isConnected && callStatus === 'connected') {
      callTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }

    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [isConnected, callStatus]);

  const handleCallNotification = (data: any): void => {
    switch (data.action) {
      case 'call_accepted':
        console.log('Call accepted');
        if (data.call_id === callId) {
          setCallStatus('accepted');
          initializeLiveKit();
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

        if (
          granted['android.permission.RECORD_AUDIO'] ===
          PermissionsAndroid.RESULTS.GRANTED
        ) {
          if (isIncoming) {
            initializeLiveKit();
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
        initializeLiveKit();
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

  const initializeLiveKit = async (): Promise<void> => {
    if (livekitInitialized.current) return;

    try {
      stopDialTone();

      // Fetch LiveKit token from backend — replaces getAgoraToken
      const tokenData = await CallService.getLiveKitToken(callId);
      console.log('LiveKit token received');

      const initialized = initialize(roomRef, {
        onConnected: () => {
          console.log('LiveKit connected');
          setIsConnected(true);
          setCallStatus('connected');
        },
        onParticipantJoined: (identity) => {
          console.log('Remote participant joined:', identity);
          setCallStatus('connected');
        },
        onParticipantLeft: (identity) => {
          console.log('Remote participant left:', identity);
          handleEndCall();
        },
        onDisconnected: () => {
          console.log('LiveKit disconnected');
          setIsConnected(false);
        },
        onError: (error) => {
          console.error('LiveKit error:', error);
        },
      });

      if (!initialized) {
        Alert.alert('Error', 'Failed to initialize audio call');
        return;
      }

      livekitInitialized.current = true;

      // joinRoom takes (roomRef, token, serverUrl) — replaces joinChannel
      const joined = await joinRoom(
        roomRef,
        tokenData.token,
        tokenData.serverUrl
      );

      console.log('Join room result:', joined);

      if (!joined) {
        Alert.alert('Error', 'Failed to join call');
      } else {
        console.log('LiveKit room joined successfully');
      }
    } catch (error) {
      console.error('Error initializing LiveKit:', error);
      Alert.alert('Error', 'Failed to connect to call');
    }
  };

  const toggleMute = async (): Promise<void> => {
    const newMuteState = !isMuted;
    await muteLocalAudio(roomRef, newMuteState);
    setIsMuted(newMuteState);
  };

  const toggleSpeaker = async (): Promise<void> => {
    const newSpeakerState = !isSpeakerOn;
    await enableSpeakerphone(roomRef, newSpeakerState);
    setIsSpeakerOn(newSpeakerState);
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
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }
    await destroy(roomRef);
    livekitInitialized.current = false;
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

      <View style={styles.controlsContainer}>
        <TouchableOpacity
          style={[styles.controlButton, isMuted && styles.controlButtonActive]}
          onPress={toggleMute}
          disabled={!isConnected}>
          <Text style={styles.controlIcon}>🎤</Text>
          <Text style={styles.controlLabel}>
            {isMuted ? 'Unmute' : 'Mute'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlButton, isSpeakerOn && styles.controlButtonActive]}
          onPress={toggleSpeaker}
          disabled={!isConnected}>
          <Text style={styles.controlIcon}>🔊</Text>
          <Text style={styles.controlLabel}>Speaker</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.endCallButton} onPress={handleEndCall}>
        <Text style={styles.endCallIcon}>📞</Text>
      </TouchableOpacity>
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
    transform: [{rotate: '135deg'}],
  },
});

export default AudioCallScreen;