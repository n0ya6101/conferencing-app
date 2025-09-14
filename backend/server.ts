import { WebSocket, WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { Room, User, WebSocketMessage } from './types';

const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: Number(PORT) });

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
  const connection = connections.get(ws);

  switch (message.type) {
    case 'join-room':
      handleJoinRoom(ws, message);
      break;
    case 'leave-room':
      handleLeaveRoom(ws);
      break;
    case 'offer':
    case 'answer':
    case 'ice-candidate':
      handleSignalingMessage(ws, message);
      break;
    case 'chat-message':
      if (connection) handleChatMessage(connection, message);
      break;
    case 'user-update':
      if (connection) handleUserUpdate(connection, message);
      break;
    // Add new case for whiteboard drawing
    case 'whiteboard-draw':
      if (connection) {
        broadcastToRoom(connection.roomId, message, connection.userId);
      }
      break;
    default:
      console.log('Unknown message type:', message.type);
  }
}

function handleJoinRoom(ws: WebSocket, message: WebSocketMessage) {
    const { roomId, userInfo } = message.data;
    if (!roomId || !userInfo) return;

    if (!rooms.has(roomId)) {
        rooms.set(roomId, {
            id: roomId,
            users: new Map(),
            messages: [],
        });
    }

    const room = rooms.get(roomId)!;
    const userId = uuidv4();

    const newUser: User = {
        id: userId,
        name: userInfo.name,
        role: userInfo.role,
        isAudioMuted: false,
        isVideoOn: true,
        isScreenSharing: false,
        isWhiteboardActive: false,
    };

    room.users.set(userId, newUser);
    connections.set(ws, { userId, roomId });

    const otherUsers = Array.from(room.users.values()).filter(u => u.id !== userId);

    // Notify the new user about everyone else
    ws.send(JSON.stringify({
        type: 'room-joined',
        data: {
            currentUser: newUser,
            users: otherUsers,
            messages: room.messages,
        },
    }));

    // Notify everyone else about the new user
    broadcastToRoom(roomId, {
        type: 'user-joined',
        data: newUser,
    }, userId);

    console.log(`User ${newUser.name} (${userId}) joined room ${roomId}`);
}


function handleLeaveRoom(ws: WebSocket) {
  const connection = connections.get(ws);
  if (!connection) return;

  const { userId, roomId } = connection;
  const room = rooms.get(roomId);

  if (room?.users.has(userId)) {
    console.log(`User ${room.users.get(userId)?.name} (${userId}) left room ${roomId}`);
    room.users.delete(userId);
    connections.delete(ws);

    broadcastToRoom(roomId, {
      type: 'user-left',
      data: { userId },
    });

    if (room.users.size === 0) {
      console.log(`Room ${roomId} is empty, deleting.`);
      rooms.delete(roomId);
    }
  }
}

function handleSignalingMessage(ws: WebSocket, message: WebSocketMessage) {
    const connection = connections.get(ws);
    if (!connection) return;

    const { targetUserId } = message.data;
    const targetWs = [...connections.entries()].find(
        ([_, conn]) => conn.userId === targetUserId && conn.roomId === connection.roomId
    )?.[0];

    if (targetWs) {
        message.data.fromUserId = connection.userId;
        targetWs.send(JSON.stringify(message));
    }
}

function handleChatMessage(connection: { userId: string; roomId: string }, message: WebSocketMessage) {
  const { userId, roomId } = connection;
  const room = rooms.get(roomId);
  const user = room?.users.get(userId);
  if (!room || !user) return;

  const chatMessage = {
    id: uuidv4(),
    userId,
    userName: user.name,
    message: message.data.message,
    timestamp: Date.now(),
  };

  room.messages.push(chatMessage);
  broadcastToRoom(roomId, {
    type: 'chat-message',
    data: chatMessage,
  });
}

function handleUserUpdate(connection: { userId: string; roomId: string }, message: WebSocketMessage) {
  const { userId, roomId } = connection;
  const room = rooms.get(roomId);
  const user = room?.users.get(userId);
  if (!room || !user) return;

  Object.assign(user, message.data.updates);
  broadcastToRoom(roomId, {
    type: 'user-updated',
    data: { userId, updates: message.data.updates },
  }, userId);
}


function handleDisconnection(ws: WebSocket) {
  console.log('WebSocket connection closed');
  handleLeaveRoom(ws);
}

function broadcastToRoom(roomId: string, message: any, excludeUserId?: string) {
  connections.forEach((connection, ws) => {
    if (connection.roomId === roomId && connection.userId !== excludeUserId) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    }
  });
}

process.on('SIGINT', () => {
  console.log('Shutting down server...');
  wss.close();
  process.exit(0);
});