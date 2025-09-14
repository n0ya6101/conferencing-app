export interface User {
  id: string;
  name: string;
  role: 'student' | 'teacher';
  isAudioMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isWhiteboardActive: boolean;
}

export interface Room {
  id: string;
  users: Map<string, User>;
  messages: ChatMessage[];
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: number;
}

export interface WebSocketMessage {
  type: string;
  data: any;
  userId?: string;
  roomId?: string;
}