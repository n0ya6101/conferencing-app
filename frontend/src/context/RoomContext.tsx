'use client';

import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { User, ChatMessage, StreamType } from '@/types';

interface RoomState {
  roomId: string;
  currentUser: User | null;
  users: User[];
  messages: ChatMessage[];
  activeStream: StreamType | null;
  isConnected: boolean;
}

type RoomAction =
  | { type: 'SET_CURRENT_USER'; payload: User }
  | { type: 'ADD_USER'; payload: User }
  | { type: 'REMOVE_USER'; payload: string }
  | { type: 'UPDATE_USER'; payload: Partial<User> & { id: string } }
  | { type: 'ADD_MESSAGE'; payload: ChatMessage }
  | { type: 'SET_ACTIVE_STREAM'; payload: StreamType | null }
  | { type: 'SET_CONNECTED'; payload: boolean };

const initialState: RoomState = {
  roomId: '',
  currentUser: null,
  users: [],
  messages: [],
  activeStream: null,
  isConnected: false,
};

const roomReducer = (state: RoomState, action: RoomAction): RoomState => {
  switch (action.type) {
    case 'SET_CURRENT_USER':
      return { ...state, currentUser: action.payload };
    case 'ADD_USER':
      // Prevent adding duplicate users
      if (state.users.some(u => u.id === action.payload.id)) {
        return state;
      }
      return { ...state, users: [...state.users, action.payload] };
    case 'REMOVE_USER':
      return { ...state, users: state.users.filter(user => user.id !== action.payload) };
    case 'UPDATE_USER':
      const isUpdatingCurrentUser = state.currentUser?.id === action.payload.id;
      return {
        ...state,
        currentUser: (isUpdatingCurrentUser && state.currentUser)
          ? { ...state.currentUser, ...action.payload }
          : state.currentUser,
        users: state.users.map(user =>
          user.id === action.payload.id ? { ...user, ...action.payload } : user
        )
      };
    case 'ADD_MESSAGE':
      return { ...state, messages: [...state.messages, action.payload] };
    case 'SET_ACTIVE_STREAM':
      return { ...state, activeStream: action.payload };
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload };
    default:
      return state;
  }
};

const RoomContext = createContext<{
  state: RoomState;
  dispatch: React.Dispatch<RoomAction>;
} | null>(null);

export const RoomProvider = ({ children, roomId }: { children: ReactNode; roomId: string }) => {
  const [state, dispatch] = useReducer(roomReducer, { ...initialState, roomId });

  return (
    <RoomContext.Provider value={{ state, dispatch }}>
      {children}
    </RoomContext.Provider>
  );
};

export const useRoom = () => {
  const context = useContext(RoomContext);
  if (!context) {
    throw new Error('useRoom must be used within RoomProvider');
  }
  return context;
};