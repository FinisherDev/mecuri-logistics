import React, { useEffect, useState } from 'react';
import {
    Animated,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Sound from 'react-native-sound';
import type { User } from '../services/types';

interface IncomingCallModalProps {
  visible: boolean;
  caller: User | null;
  onAccept: () => void;
  onDecline: () => void;
}

const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
  visible,
  caller,
  onAccept,
  onDecline,
}) => {
  const [pulseAnim] = useState(new Animated.Value(1));
  const [ringtone, setRingtone] = useState<Sound | null>(null);

  useEffect(() => {
    if (visible) {
      // Start pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Play ringtone
      const sound = new Sound('ringtone.mp3', Sound.MAIN_BUNDLE, (error) => {
        if (!error) {
          sound.setNumberOfLoops(-1);
          sound.play();
        }
      });
      setRingtone(sound);
    } else {
      pulseAnim.stopAnimation();
      if (ringtone) {
        ringtone.stop();
        ringtone.release();
        setRingtone(null);
      }
    }

    return () => {
      if (ringtone) {
        ringtone.stop();
        ringtone.release();
      }
    };
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDecline}>
      <View style={styles.container}>
        <View style={styles.content}>
          <Animated.View
            style={[
              styles.avatarContainer,
              {transform: [{scale: pulseAnim}]},
            ]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {caller?.first_name?.[0] || caller?.email?.[0] || '?'}
              </Text>
            </View>
          </Animated.View>

          <Text style={styles.callerName}>
            {caller?.first_name && caller?.last_name
              ? `${caller.first_name} ${caller.last_name}`
              : caller?.email || 'Unknown'}
          </Text>
          <Text style={styles.callText}>Incoming audio call...</Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.declineButton]}
              onPress={onDecline}>
              <Text style={styles.buttonText}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.acceptButton]}
              onPress={onAccept}>
              <Text style={styles.buttonText}>Accept</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    width: '80%',
    backgroundColor: '#2a2a2a',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
  },
  avatarContainer: {
    marginBottom: 20,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 40,
    color: '#fff',
    fontWeight: 'bold',
  },
  callerName: {
    fontSize: 24,
    color: '#fff',
    fontWeight: '600',
    marginBottom: 10,
  },
  callText: {
    fontSize: 16,
    color: '#888',
    marginBottom: 30,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 20,
  },
  button: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  declineButton: {
    backgroundColor: '#f44336',
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default IncomingCallModal;