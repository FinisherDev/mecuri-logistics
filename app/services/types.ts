export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
}

export interface Message {
  id: number;
  room: number;
  sender: User;
  message_type: 'text' | 'image' | 'audio' | 'file';
  content: string;
  file_url: string;
  created_at: string;
  edited_at: string | null;
  is_deleted: boolean;
  is_read: boolean;
  read_at: string | null;
}

export interface ChatRoom {
  id: number;
  other_participant: User;
  created_at: string;
  updated_at: string;
  last_message: Message | null;
  unread_count: number;
}

export interface ChatNotification {
  type: string;
  message?: Message;
  message_id?: number;
  room_id?: number;
  user_id?: number;
  username?: string;
  is_typing?: boolean;
}

export interface Call {
  id: number;
  caller: User;
  receiver: User;
  channel_name: string;
  status: 'initiated' | 'ringing' | 'accepted' | 'declined' | 'ended' | 'missed';
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  duration: number;
}

export interface LiveKitTokenData {
  token: string;
  serverUrl: string;
  roomName: string;
  participantIdentity: string;
}
 
// Replaces Agora-specific event handler types
export interface CallEventHandlers {
  onConnected?: () => void;
  onParticipantJoined?: (participantIdentity: string) => void;
  onParticipantLeft?: (participantIdentity: string) => void;
  onDisconnected?: () => void;
  onError?: (error: Error) => void;
}
 

export interface Location {
  latitude: number;
  longitude: number;
  address: string;
}

export interface DeliveryOffer {
  id: string;
  customer: User;
  rider: User | null;
  //pickup_location: Location;
  //delivery_location: Location;
  //distance: number;
  price: number;
  customer_fee: number ;
  driver_counter_fee: number | null;
  current_fee: number;
  //status: 'pending' | 'negotiating' | 'accepted' | 'declined' | 'cancelled' | 'completed';
  negotiation_count: number;
  max_negotiations: number;
  created_at: string;
  //updated_at: string;
  expires_at: string;
  package_description?: string;
  package_weight?: string | "Depends on category";
  //delivery_notes?: string;
}

 export interface OfferAcceptance {
  id: string;
  rider: User | null;
  amount: number;
}

export interface OfferNotification {
  type: 'new_offer' | 'offer_countered' | 'offer_accepted' | 'offer_declined' | 'offer_expired';
  offer: DeliveryOffer;
}

export interface LocationCoords {
  latitude: number;
  longitude: number;
  heading?: number;
  speed?: number;
  accuracy?: number;
}