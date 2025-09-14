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

// Add the new 'whiteboard-draw' type
export interface SignalingMessage {
  type: 'offer' | 'answer' | 'chat-message' | 'ice-candidate' | 'join-room' | 'leave-room' | 'user-joined' | 'user-left' | 'room-joined' | 'whiteboard-draw';
  data: any;
  userId?: string;
  roomId?: string;
}

// Define the structure for whiteboard drawing data
export interface DrawData {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    color: string;
    lineWidth: number;
    tool: 'pen' | 'eraser';
}