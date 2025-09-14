import {WebSocket,WebSocketServer} from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { Room, User, WebSocketMessage } from './types';


const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: Number(PORT) });

// Store rooms and connections
const rooms = new Map<string, Room>();
const connections = new Map<WebSocket, { userId: string; roomId: string }>();

console.log(`WebSocket server running on port ${PORT}`);

wss.on('connection', (ws: WebSocket) => {
  console.log('New WebSocket connection');

  ws.on('message', (message: Buffer) => {
    try {
      const parsedMessage: WebSocketMessage = JSON.parse(message.toString());
      handleMessage(ws, parsedMessage);
    } catch (error) {
      console.error('Failed to parse message:', error);
    }
  });

  ws.on('close', () => {
    handleDisconnection(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

function handleMessage(ws: WebSocket, message: WebSocketMessage) {
  switch (message.type) {
    case 'join-room':
      handleJoinRoom(ws, message);
      break;
    case 'leave-room':
      handleLeaveRoom(ws, message);
      break;
    case 'offer':
    case 'answer':
    case 'ice-candidate':
      handleSignalingMessage(ws, message);
      break;
    case 'chat-message':
      handleChatMessage(ws, message);
      break;
    case 'user-update':
      handleUserUpdate(ws, message);
      break;
    default:
      console.log('Unknown message type:', message.type);
  }
}

function handleJoinRoom(ws: WebSocket, message: WebSocketMessage) {
  const { roomId, userInfo } = message.data;
  
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      users: new Map(),
      messages: [],
    });
  }

  const room = rooms.get(roomId)!;
  const userId = uuidv4();
  
  const user: User = {
    id: userId,
    name: userInfo.name,
    role: userInfo.role,
    isAudioMuted: false,
    isVideoOn: true,
    isScreenSharing: false,
    isWhiteboardActive: false,
  };

  room.users.set(userId, user);
  connections.set(ws, { userId, roomId });

  // Send current room state to the new user
  const roomUsers = Array.from(room.users.values()).filter(u => u.id !== userId);
  ws.send(JSON.stringify({
    type: 'room-joined',
    data: {
      roomId,
      currentUser: user,
      users: roomUsers,
      messages: room.messages,
    },
  }));

  // Notify other users about the new user
  broadcastToRoom(roomId, {
    type: 'user-joined',
    data: user,
  }, userId);

  console.log(`User ${user.name} joined room ${roomId}`);
}

function handleLeaveRoom(ws: WebSocket, message: WebSocketMessage) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { userId, roomId } = connection;
  const room = rooms.get(roomId);
  
  if (room) {
    room.users.delete(userId);
    
    // Clean up empty rooms
    if (room.users.size === 0) {
      rooms.delete(roomId);
    }

    // Notify other users
    broadcastToRoom(roomId, {
      type: 'user-left',
      data: { userId },
    });
  }

  connections.delete(ws);
  console.log(`User left room ${roomId}`);
}

function handleSignalingMessage(ws: WebSocket, message: WebSocketMessage) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { roomId } = connection;
  const { targetUserId } = message.data;

  // Forward signaling message to target user
  const targetConnection = Array.from(connections.entries())
    .find(([_, conn]) => conn.roomId === roomId && conn.userId === targetUserId);

  if (targetConnection) {
    const [targetWs] = targetConnection;
    targetWs.send(JSON.stringify({
      ...message,
      data: {
        ...message.data,
        fromUserId: connection.userId,
      },
    }));
  }
}

function handleChatMessage(ws: WebSocket, message: WebSocketMessage) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { userId, roomId } = connection;
  const room = rooms.get(roomId);
  
  if (!room) return;

  const user = room.users.get(userId);
  if (!user) return;

  const chatMessage = {
    id: uuidv4(),
    userId,
    userName: user.name,
    message: message.data.message,
    timestamp: Date.now(),
  };

  room.messages.push(chatMessage);

  // Broadcast to all users in the room
  broadcastToRoom(roomId, {
    type: 'chat-message',
    data: chatMessage,
  });
}

function handleUserUpdate(ws: WebSocket, message: WebSocketMessage) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { userId, roomId } = connection;
  const room = rooms.get(roomId);
  
  if (!room) return;

  const user = room.users.get(userId);
  if (!user) return;

  // Update user properties
  Object.assign(user, message.data);

  // Broadcast update to other users
  broadcastToRoom(roomId, {
    type: 'user-updated',
    data: user,
  }, userId);
}

function handleDisconnection(ws: WebSocket) {
  const connection = connections.get(ws);
  if (!connection) return;

  handleLeaveRoom(ws, { type: 'leave-room', data: {} });
}

function broadcastToRoom(roomId: string, message: any, excludeUserId?: string) {
  const room = rooms.get(roomId);
  if (!room) return;

  connections.forEach((connection, ws) => {
    if (connection.roomId === roomId && connection.userId !== excludeUserId) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    }
  });
}

// Cleanup function for graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  wss.close();
  process.exit(0);
});