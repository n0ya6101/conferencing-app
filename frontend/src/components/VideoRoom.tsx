'use client';

import { useEffect, useState } from 'react';
import { useRoom } from '@/context/RoomContext';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useWebSocket } from '@/hooks/useWebSocket';
import VideoGrid from './VideoGrid';
import Chat from './Chat';
import Whiteboard from './Whiteboard';
import Controls from './Controls';
import BandwidthMonitor from './BandwidthMonitor';
import { User } from '@/types';

export default function VideoRoom() {
  const { state, dispatch } = useRoom();
  const [showChat, setShowChat] = useState(false);
  const [userInfo, setUserInfo] = useState<{ name: string; role: 'student' | 'teacher' } | null>(null);
  
  useEffect(() => {
    const stored = sessionStorage.getItem('userInfo');
    if (stored) {
      const info = JSON.parse(stored);
      setUserInfo(info);
      
      const currentUser: User = {
        id: crypto.randomUUID(),
        name: info.name,
        role: info.role,
        isAudioMuted: false,
        isVideoOn: true,
        isScreenSharing: false,
        isWhiteboardActive: false,
      };
      
      dispatch({ type: 'SET_CURRENT_USER', payload: currentUser });
    }
  }, [dispatch]);

  const socket = useWebSocket(state.roomId, userInfo);
  const {
    localVideoRef,
    remoteVideos,
    localStream,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    startWhiteboard,
    stopWhiteboard,
  } = useWebRTC(socket, state.currentUser);

  if (!userInfo || !state.currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Setting up room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-white">Room: {state.roomId}</h1>
            <p className="text-gray-400">
              {state.currentUser.name} ({state.currentUser.role})
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-400">
              {state.users.length + 1} participant{state.users.length !== 0 ? 's' : ''}
            </div>
            <button
              onClick={() => setShowChat(!showChat)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                showChat 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              Chat
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Video Area */}
        <div className="flex-1 p-4">
          {state.activeStream === 'whiteboard' && state.currentUser.role === 'teacher' ? (
            <Whiteboard />
          ) : (
            <VideoGrid
              localVideoRef={localVideoRef}
              remoteVideos={remoteVideos}
              users={[state.currentUser, ...state.users]}
              activeStream={state.activeStream}
            />
          )}
        </div>

        {/* Chat Panel */}
        {showChat && (
          <div className="w-80 bg-gray-800 border-l border-gray-700">
            <Chat />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-800 border-t border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <BandwidthMonitor />
          <Controls
            currentUser={state.currentUser}
            activeStream={state.activeStream}
            onToggleAudio={toggleAudio}
            onToggleVideo={toggleVideo}
            onStartScreenShare={startScreenShare}
            onStopScreenShare={stopScreenShare}
            onStartWhiteboard={startWhiteboard}
            onStopWhiteboard={stopWhiteboard}
            onSetActiveStream={(stream) => dispatch({ type: 'SET_ACTIVE_STREAM', payload: stream })}
          />
          <div className="text-sm text-gray-400">
            {state.isConnected ? '🟢 Connected' : '🔴 Disconnected'}
          </div>
        </div>
      </div>
    </div>
  );
}