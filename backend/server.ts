import { WebSocket, WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';

interface User {
  id: string;
  name: string;
  role: 'student' | 'teacher';
  isAudioMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isWhiteboardActive: boolean;
}

interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: number;
}

interface Room {
  id: string;
  users: Map<string, User>;
  messages: ChatMessage[];
}

interface WebSocketMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join-room' | 'leave-room' | 'user-joined' | 'user-left' | 'room-joined' | 'whiteboard-draw' | 'chat-message';
  data: any;
  userId?: string;
  roomId?: string;
}

const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: Number(PORT) });

const rooms = new Map<string, Room>();
const connections = new Map<WebSocket, { userId: string; roomId: string }>();

console.log(`WebSocket server running on port ${PORT}`);

wss.on('connection', (ws: WebSocket) => {
  console.log('New client connected');

  ws.on('message', (message: Buffer) => {
    try {
      const parsedMessage: WebSocketMessage = JSON.parse(message.toString());
      handleMessage(ws, parsedMessage);
    } catch (error) {
      console.error('Failed to parse message:', error);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    handleDisconnection(ws);
  });
  
  ws.on('error', (error) => console.error('WebSocket error:', error));
});

function handleMessage(ws: WebSocket, message: WebSocketMessage) {
  const connection = connections.get(ws);

  switch (message.type) {
    case 'join-room':
      handleJoinRoom(ws, message);
      break;
    case 'offer':
    case 'answer':
    case 'ice-candidate':
      if (connection) handleSignalingMessage(ws, message, connection);
      break;
    case 'chat-message':
      if (connection) handleChatMessage(connection, message);
      break;
    case 'whiteboard-draw':
      if (connection) broadcastToRoom(connection.roomId, message, connection.userId);
      break;
    default:
      console.log('Unknown message type:', message.type);
  }
}

function handleJoinRoom(ws: WebSocket, message: WebSocketMessage) {
  const { roomId, userInfo } = message.data;
  if (!roomId || !userInfo) return;

  if (!rooms.has(roomId)) {
    rooms.set(roomId, { id: roomId, users: new Map(), messages: [] });
  }

  const room = rooms.get(roomId)!;
  const userId = uuidv4();
  const newUser: User = { 
    id: userId, 
    ...userInfo, 
    isAudioMuted: false, 
    isVideoOn: true, 
    isScreenSharing: false, 
    isWhiteboardActive: false 
  };

  room.users.set(userId, newUser);
  connections.set(ws, { userId, roomId });

  // Convert Map to array for sending to client
  const otherUsers = Array.from(room.users.values()).filter(u => u.id !== userId);
  
  ws.send(JSON.stringify({
    type: 'room-joined',
    data: { 
      currentUser: newUser, 
      users: otherUsers, 
      messages: room.messages 
    },
  }));

  // Notify all other users about the new user
  broadcastToRoom(roomId, { type: 'user-joined', data: newUser }, userId);
}

function handleSignalingMessage(ws: WebSocket, message: WebSocketMessage, connection: { userId: string; roomId: string }) {
  const targetUserId = message.data.targetUserId;
  if (!targetUserId) return;

  const targetWs = [...connections.entries()].find(
    ([_, conn]) => conn.userId === targetUserId && conn.roomId === connection.roomId
  )?.[0];

  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    // Add the sender's userId to the message
    message.data.fromUserId = connection.userId;
    targetWs.send(JSON.stringify(message));
  }
}

function handleChatMessage(connection: { userId: string; roomId: string }, message: WebSocketMessage) {
  const room = rooms.get(connection.roomId);
  const user = room?.users.get(connection.userId);
  if (!room || !user) return;

  const chatMessage = {
    id: uuidv4(),
    userId: user.id,
    userName: user.name,
    message: message.data.message,
    timestamp: Date.now(),
  };

  room.messages.push(chatMessage);
  
  // Broadcast to all users in the room
  broadcastToRoom(connection.roomId, { type: 'chat-message', data: chatMessage });
}

function handleDisconnection(ws: WebSocket) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { userId, roomId } = connection;
  connections.delete(ws);

  const room = rooms.get(roomId);
  if (room) {
    room.users.delete(userId);
    broadcastToRoom(roomId, { type: 'user-left', data: { userId } });
    if (room.users.size === 0) {
      rooms.delete(roomId);
    }
  }
}

function broadcastToRoom(roomId: string, message: any, excludeUserId?: string) {
  connections.forEach((conn, ws) => {
    if (conn.roomId === roomId && conn.userId !== excludeUserId && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  });
}