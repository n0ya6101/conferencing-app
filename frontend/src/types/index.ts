export interface User {
  id: string;
  name: string;
  role: 'student' | 'teacher';
  isAudioMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isWhiteboardActive: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: number;
}

export interface Room {
  id: string;
  users: User[];
  messages: ChatMessage[];
}

export interface BandwidthStats {
  download: {
    bytesReceived: number;
    speed: number; // bytes per second
  };
  upload: {
    bytesSent: number;
    speed: number; // bytes per second
  };
}

export type StreamType = 'video' | 'screen' | 'whiteboard';

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join-room' | 'leave-room' | 'user-joined' | 'user-left';
  data: any;
  userId?: string;
  roomId?: string;
}
