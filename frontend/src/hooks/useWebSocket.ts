'use client';

import { useEffect, useRef, useState } from 'react';
import { useRoom } from '@/context/RoomContext';
import { SignalingMessage, User } from '@/types';

export function useWebSocket(
  roomId: string,
  userInfo: { name: string; role: 'student' | 'teacher' } | null,
  onSignal: (message: SignalingMessage) => void // Callback to handle signaling messages in useWebRTC
) {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const { dispatch } = useRoom();
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = () => {
    try {
      const ws = new WebSocket(`ws://localhost:8080`);

      ws.onopen = () => {
        console.log('WebSocket connected');
        dispatch({ type: 'SET_CONNECTED', payload: true });

        if (userInfo) {
          const message: SignalingMessage = {
            type: 'join-room',
            data: { roomId, userInfo },
          };
          ws.send(JSON.stringify(message));
        }

        setSocket(ws);
      };

      ws.onmessage = (event) => {
        try {
          const message: SignalingMessage = JSON.parse(event.data);
          handleMessage(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.onclose = () => {
        console.log('WebSocket disconnected');
        dispatch({ type: 'SET_CONNECTED', payload: false });
        setSocket(null);

        // Attempt to reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (userInfo) {
            connect();
          }
        }, 3000);
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
    }
  };

  const handleMessage = (message: SignalingMessage) => {
    switch (message.type) {
      case 'room-joined':
        dispatch({ type: 'SET_CURRENT_USER', payload: message.data.currentUser });
        message.data.users.forEach((user: User) => {
            dispatch({ type: 'ADD_USER', payload: user });
        });
        break;
      case 'user-joined':
        dispatch({ type: 'ADD_USER', payload: message.data });
        break;
      case 'user-left':
        dispatch({ type: 'REMOVE_USER', payload: message.data.userId });
        break;
      case 'offer':
      case 'answer':
      case 'ice-candidate':
        onSignal(message); // Pass signaling messages to useWebRTC
        break;
      default:
        console.log('Unhandled message type:', message.type);
    }
  };

  useEffect(() => {
    if (userInfo && roomId) {
      connect();
    }

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (socket) {
        socket.close();
      }
    };
  }, [userInfo, roomId]);

  return socket;
}