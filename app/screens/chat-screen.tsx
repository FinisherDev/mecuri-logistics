import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ChatService from '../services/chatServices';
import type { ChatNotification, Message, User } from '../services/types';


const ChatRoomScreen: React.FC = () => {
  const params = useLocalSearchParams();
  const roomId = typeof params.roomId === "string" ? parseInt(params.roomId) : 0;
  const roomName = params.roomName;
  const otherUser = typeof params.otherUser === "string" ? JSON.parse(params.otherUser) : null;
  const navigation = useNavigation();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  
  const flatListRef = useRef<FlatList>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    navigation.setOptions({title: roomName});
    loadCurrentUser();
    loadMessages();
    
    ChatService.markRoomAsRead(roomId);

    const listenerId = `chat_room_${roomId}`;
    ChatService.addListener(listenerId, handleChatUpdate);

    return () => {
      ChatService.removeListener(listenerId);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [roomId]);

  const loadCurrentUser = async (): Promise<void> => {
    // TODO: Get stored user info from AsyncStorage after login
    // For now using placeholder
    const user: User = {
      id: '1',
      email: '',
      first_name: '',
      last_name: '', 
      phone: ''
    };
    setCurrentUser(user);
  };

  const loadMessages = async (): Promise<void> => {
    try {
      setLoading(true);
      const data = await ChatService.getMessages(roomId);
      setMessages(data.reverse());
      
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({animated: false});
      }, 100);
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChatUpdate = (data: ChatNotification): void => {
    switch (data.type) {
      case 'chat_message':
        if (data.message && data.message.room === roomId) {
          setMessages(prev => [...prev, data.message!]);
          
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({animated: true});
          }, 100);
          
          ChatService.markRoomAsRead(roomId);
        }
        break;
        
      case 'user_typing':
        if (data.user_id !== currentUser?.id) {
          setIsTyping(data.is_typing || false);
          
          if (data.is_typing) {
            setTimeout(() => setIsTyping(false), 3000);
          }
        }
        break;
        
      case 'message_deleted':
        if (data.message_id) {
          setMessages(prev =>
            prev.map(msg =>
              msg.id === data.message_id
                ? {...msg, is_deleted: true, content: 'This message was deleted'}
                : msg
            )
          );
        }
        break;
        
      case 'message_read':
        if (data.message_id) {
          setMessages(prev =>
            prev.map(msg =>
              msg.id === data.message_id
                ? {...msg, is_read: true}
                : msg
            )
          );
        }
        break;
    }
  };

  const handleInputChange = (text: string): void => {
    setInputText(text);
    
    if (text.length > 0) {
      ChatService.sendTypingStatus(roomId, true);
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        ChatService.sendTypingStatus(roomId, false);
      }, 2000);
    } else {
      ChatService.sendTypingStatus(roomId, false);
    }
  };

  const sendMessage = async (): Promise<void> => {
    if (!inputText.trim() || sending) return;

    const messageText = inputText.trim();
    setInputText('');
    setSending(true);
    ChatService.sendTypingStatus(roomId, false);

    try {
      await ChatService.sendMessage(roomId, messageText);
    } catch (error) {
      console.error('Error sending message:', error);
      // Optionally restore the message text on error
      setInputText(messageText);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  };

  const renderMessage = ({item}: {item: Message}) => {
    const isOwnMessage = item.sender.id === currentUser?.id;

    return (
      <View
        style={[
          styles.messageContainer,
          isOwnMessage ? styles.ownMessage : styles.otherMessage,
        ]}>
        <View
          style={[
            styles.messageBubble,
            isOwnMessage ? styles.ownBubble : styles.otherBubble,
          ]}>
          <Text
            style={[
              styles.messageText,
              isOwnMessage ? styles.ownText : styles.otherText,
              item.is_deleted && styles.deletedText,
            ]}>
            {item.content}
          </Text>
          <View style={styles.messageFooter}>
            <Text
              style={[
                styles.messageTime,
                isOwnMessage ? styles.ownTime : styles.otherTime,
              ]}>
              {formatTime(item.created_at)}
            </Text>
            {isOwnMessage && (
              <Text style={styles.readStatus}>
                {item.is_read ? '✓✓' : '✓'}
              </Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading messages...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({animated: true})}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No messages yet</Text>
            <Text style={styles.emptySubtext}>Say hi to {roomName}!</Text>
          </View>
        }
      />

      {isTyping && (
        <View style={styles.typingIndicator}>
          <Text style={styles.typingText}>{roomName} is typing...</Text>
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={handleInputChange}
          placeholder="Type a message..."
          placeholderTextColor="#888"
          multiline
          maxLength={1000}
          editable={!sending}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            (!inputText.trim() || sending) && styles.sendButtonDisabled
          ]}
          onPress={sendMessage}
          disabled={!inputText.trim() || sending}>
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.sendButtonText}>Send</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  messagesList: {
    padding: 15,
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    color: '#888',
    marginBottom: 5,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#aaa',
  },
  messageContainer: {
    marginBottom: 15,
    maxWidth: '75%',
  },
  ownMessage: {
    alignSelf: 'flex-end',
  },
  otherMessage: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    padding: 12,
    borderRadius: 16,
  },
  ownBubble: {
    backgroundColor: '#4CAF50',
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    marginBottom: 4,
  },
  ownText: {
    color: '#fff',
  },
  otherText: {
    color: '#000',
  },
  deletedText: {
    fontStyle: 'italic',
    color: '#888',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  messageTime: {
    fontSize: 10,
  },
  ownTime: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  otherTime: {
    color: '#888',
  },
  readStatus: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  typingIndicator: {
    padding: 10,
    paddingLeft: 20,
    backgroundColor: '#f5f5f5',
  },
  typingText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    maxHeight: 100,
    fontSize: 16,
    color: '#000',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 70,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ChatRoomScreen;

